import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import app from "../worker.mjs";
import { openDatabase } from "../sqlite.mjs";
import { calendar, schedule } from "../public/plan.mjs";
import { validateDraft } from "../public/workshop.js";
const root = new URL("../", import.meta.url);
const text = (path) => readFile(new URL(path, root), "utf8");
const course = JSON.parse(await text("public/courses/cs450.json"));
async function fixture() {
  const DB = openDatabase(":memory:");
  for (const f of ["schema.sql", "ci.sql", "providers.sql"]) DB.migrate(await text(f));
  const env = {
    DB,
    LOCAL_DEMO: "yes",
    ASSETS: { fetch: async (req) => new Response(await text("public" + new URL(req.url).pathname)) },
  };
  let cookie = "";
  const call = async (path, v, options = {}) =>
    app.fetch(
      new Request("http://localhost" + path, {
        method: v ? "POST" : "GET",
        headers: { origin: "http://localhost", cookie, "content-type": "application/json", ...options },
        body: v && JSON.stringify(v),
      }),
      env,
    );
  const signin = async () => {
    const r = await call("/auth/local");
    assert.equal(r.status, 302);
    cookie = r.headers.get("set-cookie").split(";")[0];
  };
  return { env, call, signin };
}
test("account drafts survive sessions, reject stale edits and cross-origin writes", async () => {
  const f = await fixture(), key = { course: course.id, module: course.modules[0].id };
  assert.equal((await f.call("/api/state")).status, 401);
  await f.signin();
  assert.equal((await (await f.call("/api/me")).json()).user.owner, "local:learner");
  assert.equal(
    (await f.call("/api/notes", { ...key, data: { work: "thought" } }, { origin: "https://elsewhere.test" }))
      .status,
    403,
  );
  const a = await (await f.call("/api/notes", { ...key, data: { work: "first" } })).json();
  assert.equal((await f.call("/api/notes", { ...key, data: { work: "stale" } })).status, 409);
  assert.equal(
    (await f.call("/api/notes", { ...key, data: { work: "second" }, version: a.updated })).status,
    200,
  );
  await f.signin();
  const all = await (await f.call("/api/state")).json();
  assert.equal(JSON.parse(all.notes[0].body).work, "second");
});
test("separate course calendars keep stable feed addresses when deadlines change", async () => {
  const f = await fixture();
  await f.signin();
  const plan = async (
    course,
    target,
  ) => (await (await f.call("/api/plan", { course, start: "2026-12-07", target })).json());
  const one = await plan("cs450", "2027-01-15"),
    two = await plan("cs555", "2027-02-01"),
    change = await plan("cs450", "2027-03-01");
  assert.notEqual(one.plan.token, two.plan.token);
  assert.equal(one.plan.token, change.plan.token);
  assert.equal(change.events.at(-1).day, "2027-03-01");
  const feed = await f.call("/cal/" + one.plan.token + ".ics");
  assert.equal(feed.status, 200);
  assert.match(await feed.text(), /BEGIN:VEVENT/);
  assert.equal((await (await f.call("/api/state")).json()).plans.length, 2);
});
test("disabled AI awards no grades and a timed exam requires both responses", async () => {
  const f = await fixture();
  await f.signin();
  const key = { course: course.id, module: course.modules[0].id };
  const exam = await (await f.call("/api/exam/start", key)).json();
  const answer = { ...key, exam: exam.id, answer: "My first explanation" };
  assert.equal((await f.call("/api/exam/submit", answer)).status, 409);
  assert.equal((await f.call("/api/exam/probe", answer)).status, 503);
  assert.equal((await (await f.call("/api/state")).json()).grades.length, 0);
});
test("grade is recorded by two models, cannot be replaced by a client or a replay", async (t) => {
  const f = await fixture();
  await f.signin();
  Object.assign(f.env, {
    TUTOR_PROVIDER: "anthropic",
    TUTOR_MODEL: "teacher",
    ANTHROPIC_API_KEY: "test",
    GRADER_PROVIDER: "groq",
    GRADER_MODEL: "judge",
    GROQ_API_KEY: "test",
  });
  const key = { course: course.id, module: course.modules[0].id };
  const exam = await (await f.call("/api/exam/start", key)).json();
  const answer = { ...key, exam: exam.id, answer: "A sensitivity check uses a relative perturbation." };
  let probing = true;
  t.mock.method(globalThis, "fetch", async (url) => {
    const quote = "relative perturbation";
    const verdict = {
      feedback: "Explain sensitivity under scaling.",
      ...Object.fromEntries(
        ["principle", "workedExample", "validation"].map((k) => [k, { points: 4, evidence: quote }]),
      ),
    };
    const reply = probing ? "0" : JSON.stringify(verdict);
    return Response.json(
      String(url).includes("anthropic.com")
        ? { content: [{ type: "text", text: reply }] }
        : { choices: [{ message: { content: reply } }] },
    );
  });
  assert.equal((await f.call("/api/exam/probe", answer)).status, 200);
  probing = false;
  const complete = await f.call("/api/exam/submit", {
    ...answer,
    answer: "For scaled input use the same relative perturbation.",
  });
  assert.equal(complete.status, 200);
  assert.equal((await complete.json()).score, 100);
  assert.equal((await f.call("/api/exam/submit", answer)).status, 409);
});
test("calendar and import reject malformed input", () => {
  assert.throws(() => schedule(course, "2026-02-30", "2026-04-01", "https://test.local"));
  assert.throws(() => validateDraft({ ...course, id: "../bad" }));
  assert.equal(validateDraft(course), course);
  const events = schedule(course, "2026-12-12", "2026-12-12", "https://test.local");
  assert.equal(events.length, 14);
  assert.ok(calendar(events, 0).split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
});
test("course drafts use the same structural checks as contributions", () => {
  const draft = structuredClone(course);
  const lab = draft.modules.find(m => m.lab).lab;
  lab.tests = lab.tests.slice(0, 1);
  assert.throws(() => validateDraft(draft), /lab.tests: expected 2–100 test cases/);
  const malformed = { ...course, modules: [null] };
  assert.throws(() => validateDraft(malformed), /expected a module object/);
});
test("signed-out document requests lead to hosting but APIs keep their denial", async () => {
  const f = await fixture();
  const doc = await f.call("/api/providers", undefined, {"sec-fetch-mode":"navigate", accept:"text/html"});
  assert.equal(doc.status, 302);
  assert.equal(doc.headers.get("location"), "/#host");
  const api = await f.call("/api/providers");
  assert.equal(api.status, 401);
  assert.equal((await api.json()).signIn, "/#host");
});
test("GitHub OAuth flow binds callback to a browser and restricts enrollment", async (t) => {
  const f = await fixture();
  Object.assign(f.env, { GITHUB_CLIENT_ID: "client", GITHUB_CLIENT_SECRET: "secret" });
  let name = "outsider";
  t.mock.method(
    globalThis,
    "fetch",
    async (url) =>
      Response.json(url.includes("/access_token") ? { access_token: "testing" } : { id: 42, login: name }),
  );
  async function flow() {
    const r = await f.call("/auth/github");
    const state = new URL(r.headers.get("location")).searchParams.get("state");
    return {
      path: "/auth/callback/github?state=" + state + "&code=example",
      cookie: r.headers.get("set-cookie").split(";")[0],
    };
  }
  const a = await flow();
  assert.equal((await f.call(a.path)).status, 400);
  assert.equal((await f.call(a.path, undefined, { cookie: a.cookie })).status, 403);
  name = "EricSpencer00";
  const ownerOnFreshFork = await flow();
  assert.equal((await f.call(ownerOnFreshFork.path, undefined, { cookie: ownerOnFreshFork.cookie })).status, 403);
  f.env.GITHUB_ALLOWLIST = "example-member";
  name = "example-member";
  const b = await flow();
  assert.equal((await f.call(b.path, undefined, { cookie: b.cookie })).status, 302);
  assert.equal((await f.call(b.path, undefined, { cookie: b.cookie })).status, 400);
});
