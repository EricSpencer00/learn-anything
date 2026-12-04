import { createServer } from "node:http";
import { openDatabase } from "./sqlite.mjs";
import { mkdir, readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import worker from "./worker.mjs";
const root = fileURLToPath(new URL(".", import.meta.url)), assets = resolve(root, "public");
const host = process.env.BIND_HOST || "127.0.0.1", port = Number(process.env.PORT || 8787);
const local = ["127.0.0.1", "localhost"].includes(host);
const origin = process.env.PUBLIC_ORIGIN || ("http://" + host + ":" + port);
if (!local && !origin.startsWith("https://")) {
  throw Error("Set PUBLIC_ORIGIN to your HTTPS reverse proxy origin.");
}
await mkdir(resolve(root, ".data"), { recursive: true });
const DB = openDatabase(process.env.SQLITE_PATH || resolve(root, ".data/academy.sqlite"));
for (const f of ["schema.sql", "ci.sql", "providers.sql"]) {
  DB.migrate(await readFile(resolve(root, f), "utf8"));
}
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".md": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
};
const ASSETS = {
  async fetch(req) {
    const path = decodeURIComponent(new URL(req.url).pathname);
    const file = resolve(assets, "." + (path === "/" ? "/index.html" : path));
    if (!file.startsWith(assets + sep)) return new Response(null, { status: 404 });
    try {
      if (!(await stat(file)).isFile()) throw Error();
      return new Response(await readFile(file), {
        headers: {
          "content-type": mime[extname(file)] || "application/octet-stream",
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer",
        },
      });
    } catch {
      return new Response("Missing file", { status: 404 });
    }
  },
};
const env = {
  ...process.env,
  DB,
  ASSETS,
  LOCAL_DEMO: local && process.env.LOCAL_DEMO !== "no" ? "yes" : "no",
  SELF_HOSTED: "true",
};
createServer(async (req, res) => {
  try {
    if (local && req.headers.host !== new URL(origin).host) {
      res.writeHead(403).end();
      return;
    }
    const input = new URL(req.url, origin);
    if (input.origin !== new URL(origin).origin) {
      res.writeHead(400).end();
      return;
    }
    let chunks = [], sum = 0;
    for await (const b of req) {
      sum += b.length;
      if (sum > 65536) {
        res.writeHead(413).end();
        return;
      }
      chunks.push(b);
    }
    const r = await worker.fetch(
      new Request(input, {
        method: req.method,
        headers: req.headers,
        body: chunks.length ? Buffer.concat(chunks) : undefined,
      }),
      env,
    );
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch {
    res.writeHead(500).end("Request failed");
  }
}).listen(port, host, () => console.log("Numerical Studio listening at " + origin));
