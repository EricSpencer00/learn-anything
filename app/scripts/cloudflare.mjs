import { spawnSync } from "node:child_process";
import { access, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const run = (args, capture = false) => {
  const result = spawnSync("wrangler", args, {
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error("Wrangler could not complete " + args.slice(0, 2).join(" "));
  return result.stdout;
};
const flags = process.argv.slice(2), host = process.env.TUTOR_DOMAIN;
if (host && !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(host)) {
  throw Error("Invalid TUTOR_DOMAIN");
}
let config;
try {
  await access("wrangler.json");
  config = JSON.parse(await readFile("wrangler.json", "utf8"));
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
if (!config) {
  config = JSON.parse(await readFile("wrangler.template.json", "utf8"));
  const dbName = config.d1_databases[0].database_name;
  const lookup = () => JSON.parse(run(["d1", "list", "--json"], true)).find((d) => d.name === dbName);
  let db = lookup();
  if (!db) {
    run(["d1", "create", dbName]);
    db = lookup();
  }
  if (!db?.uuid) throw Error("Missing database UUID");
  config.d1_databases[0].database_id = db.uuid;
  config.workers_dev = !host;
  if (host) config.routes = [{ pattern: host, custom_domain: true }];
  config.vars.GITHUB_ALLOWLIST = process.env.GITHUB_ALLOWLIST || "EricSpencer00";
  await writeFile("wrangler.json", JSON.stringify(config, null, 2) + "\n", { flag: "wx" });
}
if (host && !config.routes?.some((r) => r.pattern === host)) {
  throw Error("Set the custom domain in your existing wrangler.json before publishing.");
}
for (const f of ["schema.sql", "ci.sql", "providers.sql"]) {
  run(["d1", "execute", "DB", "--remote", "--file=" + f, "--config", "wrangler.json"]);
}
if (!flags.includes("--prepare-only")) run(["deploy", "--config", "wrangler.json"]);
