const random = () => crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
const b64 = (b) =>
  btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll("+", "-").replaceAll("/", "_").replaceAll(
    "=",
    "",
  );
export const digest = async (s) => b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
function cookie(req, name) {
  return (req.headers.get("cookie") || "").split("; ").find((v) => v.startsWith(name + "="))?.slice(
    name.length + 1,
  ) || "";
}
function setCookie(req, name, value, seconds) {
  return name + "=" + value + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + seconds +
    (new URL(req.url).protocol === "https:" ? "; Secure" : "");
}
export async function current(req, env) {
  const token = cookie(req, "studio_session");
  if (!token) return null;
  return env.DB.prepare("SELECT owner,name FROM sessions WHERE id=? AND expires>?").bind(
    await digest(token),
    Date.now(),
  ).first();
}
function redirect(req, to, name, value, age) {
  return new Response(null, {
    status: 302,
    headers: { location: to, "set-cookie": setCookie(req, name, value, age), "cache-control": "no-store" },
  });
}
function config(env, p) {
  if (p === "github" && env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    return {
      id: env.GITHUB_CLIENT_ID,
      secret: env.GITHUB_CLIENT_SECRET,
      auth: "https://github.com/login/oauth/authorize",
      token: "https://github.com/login/oauth/access_token",
      info: "https://api.github.com/user",
      scope: "read:user",
    };
  }
  if (
    p === "broker" && env.OIDC_CLIENT_ID && env.OIDC_CLIENT_SECRET &&
    [env.OIDC_AUTHORIZE_URL, env.OIDC_TOKEN_URL, env.OIDC_USERINFO_URL].every((v) =>
      v && new URL(v).protocol === "https:"
    )
  ) {
    return {
      id: env.OIDC_CLIENT_ID,
      secret: env.OIDC_CLIENT_SECRET,
      auth: env.OIDC_AUTHORIZE_URL,
      token: env.OIDC_TOKEN_URL,
      info: env.OIDC_USERINFO_URL,
      scope: "openid profile",
    };
  }
}
export function methods(req, env) {
  return ["github", "broker"].filter((p) => config(env, p)).concat(
    env.LOCAL_DEMO === "yes" && ["localhost", "127.0.0.1"].includes(new URL(req.url).hostname)
      ? ["local"]
      : [],
  );
}
async function session(req, env, owner, name) {
  const token = random();
  await env.DB.prepare("INSERT INTO sessions VALUES(?,?,?,?)").bind(
    await digest(token),
    owner,
    name,
    Date.now() + 30 * 86400000,
  ).run();
  return redirect(req, "/#studio", "studio_session", token, 30 * 86400);
}
export async function auth(req, env, path) {
  const url = new URL(req.url), p = path.split("/").pop();
  if (path === "/auth/logout" && req.method === "POST") {
    await env.DB.prepare("DELETE FROM sessions WHERE id=?").bind(await digest(cookie(req, "studio_session")))
      .run();
    return redirect(req, "/", "studio_session", "", 0);
  }
  if (req.method !== "GET") throw Error("Unsupported sign-in request.");
  if (path === "/auth/local" && methods(req, env).includes("local")) {
    return session(req, env, "local:learner", "Local learner");
  }
  const c = config(env, p);
  if (!c) return new Response("This sign-in method is not configured.", { status: 503 });
  const callback = url.origin + "/auth/callback/" + p;
  if (path === "/auth/" + p) {
    const state = random(), verifier = random();
    await env.DB.prepare("INSERT INTO oauth VALUES(?,?,?,?)").bind(
      await digest(state),
      p,
      verifier,
      Date.now() + 600000,
    ).run();
    const target = new URL(c.auth);
    target.search = new URLSearchParams({
      response_type: "code",
      client_id: c.id,
      scope: c.scope,
      redirect_uri: callback,
      state,
      code_challenge: await digest(verifier),
      code_challenge_method: "S256",
    }).toString();
    return redirect(req, target.href, "studio_flow", state, 600);
  }
  if (path !== "/auth/callback/" + p) return new Response("Unknown sign-in path", { status: 404 });
  const state = url.searchParams.get("state"), code = url.searchParams.get("code");
  if (!state || state !== cookie(req, "studio_flow") || !code) throw Error("Sign-in expired. Try again.");
  const flow = await env.DB.prepare(
    "DELETE FROM oauth WHERE id=? AND provider=? AND expires>? RETURNING verifier",
  ).bind(await digest(state), p, Date.now()).first();
  if (!flow) throw Error("Sign-in expired. Try again.");
  const tokenRes = await fetch(c.token, {
    method: "POST",
    headers: { accept: "application/json" },
    body: new URLSearchParams({
      client_id: c.id,
      client_secret: c.secret,
      grant_type: "authorization_code",
      code,
      redirect_uri: callback,
      code_verifier: flow.verifier,
    }),
  });
  const token = await tokenRes.json();
  if (!tokenRes.ok || !token.access_token) throw Error("Identity provider declined the code.");
  const res = await fetch(c.info, {
    headers: {
      authorization: "Bearer " + token.access_token,
      accept: "application/json",
      "user-agent": "Numerical-Studio",
    },
  });
  const user = await res.json();
  if (!res.ok) throw Error("Unable to confirm identity.");
  if (
    p === "github" && Number.isSafeInteger(user.id) &&
    (env.GITHUB_ALLOWLIST || "EricSpencer00").split(",").some((n) =>
      n.trim().toLowerCase() === user.login.toLowerCase() || n.trim() === "*"
    )
  ) return session(req, env, "github:" + user.id, user.login);
  if (
    p === "broker" && typeof user.sub === "string" &&
    (env.OIDC_ALLOWLIST || "").split(",").some((n) => n.trim() === user.sub || n.trim() === "*")
  ) return session(req, env, "oidc:" + user.sub, String(user.name || user.sub));
  return new Response("This account is outside this studio’s enrollment list.", { status: 403 });
}
