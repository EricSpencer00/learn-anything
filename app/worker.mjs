import { auth, current, methods } from "./auth.mjs";
import { calendar, schedule } from "./public/plan.mjs";
import {
  cachedProviderCatalog,
  ci,
  refreshProviders,
  tutor,
  weeklyProviderRefresh,
} from "./integrations.mjs";
const json = (v, status = 200) => Response.json(v, { status, headers: { "cache-control": "no-store" } });
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
async function body(req) {
  if (!req.headers.get("content-type")?.includes("application/json")) throw fail("Send JSON.", 415);
  const reader = req.body?.getReader();
  if (!reader) throw fail("Missing request.");
  let chunks = [], size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 64000) {
      await reader.cancel();
      throw fail("Request too large.", 413);
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(await new Blob(chunks).text());
  } catch {
    throw fail("Invalid JSON.");
  }
}
async function getCourse(env, origin, id) {
  if (!/^[a-z0-9-]{1,80}$/.test(id)) throw fail("Unknown course.", 404);
  const res = await env.ASSETS.fetch(new Request(origin + "/courses/" + id + ".json"));
  if (!res.ok) throw fail("Unknown course.", 404);
  return res.json();
}
async function budget(env, owner) {
  const r = await env.DB.prepare(
    "INSERT INTO usage VALUES(?,?,1) ON CONFLICT(owner,day) DO UPDATE SET calls=calls+1 WHERE calls<? RETURNING calls",
  ).bind(owner, new Date().toISOString().slice(0, 10), Number(env.DAILY_AI_REQUESTS || 20)).first();
  if (!r) throw fail("Daily conversation allowance reached. Your draft is saved.", 429);
}
async function handle(req, env) {
  const url = new URL(req.url), p = url.pathname, post = req.method === "POST";
  if (!p.startsWith("/api/") && !p.startsWith("/auth/") && !p.startsWith("/cal/")) {
    return env.ASSETS.fetch(req);
  }
  if (!["GET", "POST"].includes(req.method)) return json({ error: "Method not allowed" }, 405);
  if (
    post && !["/api/ci/callback", "/api/ci/next", "/api/ci/github-push"].includes(p) &&
    req.headers.get("origin") !== url.origin
  ) return json({ error: "Origin mismatch" }, 403);
  if (p.startsWith("/auth/")) return auth(req, env, p);
  const db = env.DB;
  if (p.startsWith("/cal/") && !post) {
    const plan = await db.prepare("SELECT * FROM plans WHERE token=?").bind(p.slice(5).replace(/\.ics$/, ""))
      .first();
    if (!plan) return json({ error: "Calendar unavailable" }, 404);
    const course = await getCourse(env, url.origin, plan.course);
    return new Response(calendar(schedule(course, plan.start, plan.target, url.origin), plan.updated), {
      headers: {
        "content-type": "text/calendar;charset=utf-8",
        "cache-control": "private, no-cache",
        "referrer-policy": "no-referrer",
      },
    });
  }
  const user = await current(req, env);
  if (p === "/api/me") return json({ user, methods: methods(req, env) });
  if (p.startsWith("/api/ci/")) {
    if (p === "/api/ci/submissions" && post && user) {
      const v = await body(req.clone());
      const course = await getCourse(env, url.origin, v.course);
      if (!course.modules.some((m) => m.id === v.module)) throw fail("Unknown assignment.");
    }
    return ci(req, env, p, user?.owner ?? null);
  }
  if (!user) {
    if (!post && req.headers.get("sec-fetch-mode") === "navigate" && req.headers.get("accept")?.includes("text/html")) {
      return new Response(null, { status: 302, headers: { location: "/#host", "cache-control": "no-store" } });
    }
    return json({ error: "Sign in to save progress or take an assessment.", signIn: "/#host" }, 401);
  }
  const owner = user.owner;
  if (p === "/api/providers" && !post) return json(await cachedProviderCatalog(env));
  if (p === "/api/providers/refresh" && post) {
    await budget(env, owner);
    return json(await refreshProviders(env));
  }
  if (p === "/api/state" && !post) {
    const rows = async (table) =>
      (await db.prepare("SELECT * FROM " + table + " WHERE owner=?").bind(owner).all()).results;
    const [notes, grades, plans] = await Promise.all([rows("notes"), rows("grades"), rows("plans")]);
    return json({ notes, grades, plans, plan: plans.sort((a, b) => b.updated - a.updated)[0] || null });
  }
  if (!post) return json({ error: "Unknown endpoint" }, 404);
  const v = await body(req), course = await getCourse(env, url.origin, v.course);
  if (p === "/api/plan") {
    const events = schedule(course, v.start, v.target, url.origin),
      token = crypto.randomUUID() + crypto.randomUUID();
    const plan = await db.prepare(
      "INSERT INTO plans VALUES(?,?,?,?,?,?) ON CONFLICT(owner,course) DO UPDATE SET start=excluded.start,target=excluded.target,updated=excluded.updated RETURNING *",
    ).bind(owner, course.id, v.start, v.target, token, Date.now()).first();
    return json({ plan, events });
  }
  const module = course.modules.find((m) => m.id === v.module);
  if (!module) throw fail("Unknown lesson.", 404);
  const key = [owner, course.id, module.id];
  if (p === "/api/notes") {
    const data = JSON.stringify(v.data);
    if (!data || data.length > 50000) throw fail("Draft too large.");
    const version = Number(v.version || 0), now = Math.max(Date.now(), version + 1);
    const saved = await db.prepare(
      "INSERT INTO notes VALUES(?,?,?,?,?) ON CONFLICT(owner,course,module) DO UPDATE SET body=excluded.body,updated=excluded.updated WHERE notes.updated=? RETURNING updated",
    ).bind(...key, data, now, version).first();
    if (!saved) throw fail("A newer draft exists on another device. Reload to use it.", 409);
    return json(saved);
  }
  if (p === "/api/exam/start") {
    const variant = [
      "Give an example that distinguishes your explanation from a plausible alternative.",
      "Identify one assumption and explain how it affects your answer.",
      "What evidence would lead you to revise your answer?",
    ][crypto.getRandomValues(new Uint8Array(1))[0] % 3];
    const exam = {
      id: crypto.randomUUID(),
      prompt: module.teach + " " + variant,
      expires: Date.now() + 15 * 60000,
    };
    await db.prepare("INSERT INTO exams (id,owner,course,module,prompt,expires) VALUES(?,?,?,?,?,?)").bind(
      exam.id,
      ...key,
      exam.prompt,
      exam.expires,
    ).run();
    return json(exam);
  }
  if (!["/api/coach", "/api/exam/probe", "/api/exam/submit"].includes(p)) {
    return json({ error: "Unknown endpoint" }, 404);
  }
  if (typeof v.answer !== "string" || !v.answer.trim() || v.answer.length > 9000) {
    throw fail("Enter an answer under 9,000 characters.");
  }
  await budget(env, owner);
  if (p === "/api/exam/probe") {
    if (v.answer.length > 5000) throw fail("Keep each exam response under 5,000 characters.");
    const active = await db.prepare(
      "SELECT prompt FROM exams WHERE id=? AND owner=? AND course=? AND module=? AND claimed=0 AND expires>?",
    ).bind(v.exam, ...key, Date.now()).first();
    if (!active) throw fail("Start a fresh assessment.", 409);
    const prior = await db.prepare("SELECT question FROM probes WHERE exam=?").bind(v.exam).first();
    if (prior) return json(prior);
    const result = await tutor(env, {
      course,
      module: { ...module, teach: active.prompt },
      history: [],
      answer: v.answer,
      mode: "probe",
    });
    await db.prepare("INSERT INTO probes VALUES(?,?,?) ON CONFLICT(exam) DO NOTHING").bind(
      v.exam,
      v.answer,
      result.reply,
    ).run();
    return json(await db.prepare("SELECT question FROM probes WHERE exam=?").bind(v.exam).first());
  }
  if (p === "/api/coach") {
    return json(
      await tutor(env, {
        course,
        module,
        history: Array.isArray(v.history) ? v.history.slice(-8) : [],
        answer: v.answer,
        mode: "coach",
      }),
    );
  }
  if (v.answer.length > 5000) throw fail("Keep each exam response under 5,000 characters.");
  const probe = await db.prepare("SELECT first_answer,question FROM probes WHERE exam=?").bind(v.exam)
    .first();
  if (!probe) throw fail("Complete the first exam question.", 409);
  const exam = await db.prepare(
    "UPDATE exams SET claimed=1 WHERE id=? AND owner=? AND course=? AND module=? AND claimed=0 AND expires>? RETURNING prompt",
  ).bind(v.exam, ...key, Date.now()).first();
  if (!exam) throw fail("This assessment has expired or was submitted. Start a new attempt.", 409);
  let result;
  try {
    result = await tutor(env, {
      course,
      module: { ...module, teach: exam.prompt + " Follow-up: " + probe.question },
      history: [],
      answer: probe.first_answer + "\nFollow-up response: " + v.answer,
      mode: "exam",
    });
  } catch (err) {
    await db.prepare("UPDATE exams SET claimed=0 WHERE id=?").bind(v.exam).run();
    throw err;
  }
  const score = result.pass ? result.score : Math.min(79, result.score ?? 0);
  await db.prepare(
    "INSERT INTO grades VALUES(?,?,?,?,?) ON CONFLICT(owner,course,module) DO UPDATE SET score=max(score,excluded.score),updated=excluded.updated",
  ).bind(...key, score, Date.now()).run();
  return json({ ...result, score });
}
export default {
  scheduled(event, env, ctx) {
    ctx.waitUntil(weeklyProviderRefresh(env));
  },
  async fetch(req, env) {
    try {
      return await handle(req, env);
    } catch (e) {
      if (e.status) return json({ error: e.message }, e.status);
      if (/Choose a |Sign-in expired|Identity provider|confirm identity|sign-in request/.test(e.message)) {
        return json({ error: e.message }, 400);
      }
      console.error(
        "Request failed",
        new URL(req.url).pathname.replace(/^\/cal\/.*/, "/cal/[private]"),
        e.name,
      );
      return json({ error: "Service unavailable. Check the host configuration and try again." }, 503);
    }
  },
};
