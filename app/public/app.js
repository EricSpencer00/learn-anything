import { mountWorkspace } from "./workspaces.js";
import { mountDrill } from "./adaptive.js";
import { loadAuthorPrompt, validateDraft } from "./workshop.js";
import { mountCourseEditor, downloadCourse } from "./course-editor.js";
import { renderCompanion } from "./companion.js";
import { close } from "./numeric.mjs";

const $ = (s) => document.querySelector(s), app = $("#app");
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]),
  );
const safe = (s) => /^https?:\/\//.test(s) ? esc(s) : "#";
const link = (c, m) => "#lesson/" + c.id + "/" + m.id;
let courses = [],
  published = new Set(),
  me = { user: null, methods: [] },
  state = { notes: [], grades: [], plan: null },
  tick,
  noticeTimer,
  serial = Promise.resolve(),
  draftTimer,
  version = 0;
const cache = new Map(), local = () => "studio:" + (me.user?.owner || "guest") + ":";
function say(s) {
  $("#notice").textContent = s;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => $("#notice").textContent = "", 5000);
}
async function api(path, data) {
  const r = await fetch(
    "/api/" + path,
    data === undefined
      ? {}
      : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) },
  );
  const j = await r.json();
  if (!r.ok) {
    if (r.status === 401 && !["me", "state", "notes"].includes(path)) {
      me.user = null;
      identity();
      location.hash = "#host";
    }
    throw Error(j.error || "Request failed");
  }
  return j;
}
const grade = (c, m) => state.grades.find((g) => g.course === c.id && g.module === m.id)?.score;
function draft(c, m) {
  const k = c.id + "/" + m.id;
  if (!cache.has(k)) {
    const saved = state.notes.find((x) => x.course === c.id && x.module === m.id);
    let data = {};
    try {
      data = JSON.parse(
        saved?.body || localStorage.getItem(local() + k) || localStorage.getItem("studio:guest:" + k) || "{}",
      );
    } catch {}
    cache.set(k, { data, version: saved?.updated || 0 });
  }
  return cache.get(k);
}
function save(c, m, values) {
  const d = draft(c, m);
  Object.assign(d.data, values);
  const k = c.id + "/" + m.id;
  localStorage.setItem(local() + k, JSON.stringify(d.data));
  localStorage.setItem(local() + "last", k);
  const seq = ++version;
  clearTimeout(draftTimer);
  const send = () => {
    if (!me.user || !published.has(c.id)) return;
    const snapshot = JSON.stringify(d.data);
    serial = serial.then(async () => {
      if (d.conflict) return;
      try {
        const r = await api("notes", {
          course: c.id,
          module: m.id,
          data: JSON.parse(snapshot),
          version: d.version,
        });
        d.version = r.updated;
        if (seq === version && $("#saved")) $("#saved").textContent = "Saved to your account";
      } catch (e) {
        d.conflict = /newer draft/.test(e.message);
        say(e.message);
      }
    });
  };
  // Queue each lesson independently so switching lessons cannot discard a pending save.
  clearTimeout(d.timer);
  d.timer = setTimeout(send, 350);
  if ($("#saved")) $("#saved").textContent = me.user ? "Saving…" : "Saved on this device";
}
const section = (s, more = "") => `<div class="section-title"><h2>${esc(s)}</h2>${more}</div>`;
function courseVisual(c, dark = false) {
  return published.has(c.id) && c.activities?.illustration
    ? '<img alt="" style="width:100%;height:100%;object-fit:contain" src="/courses/' + c.id + '/cover' + (dark ? '-dark' : '') + '.svg">'  : "";
}
function card(c) {
  return `<a class="card" href="#course/${c.id}">${c.activities?.illustration ? '<div class="tile-plot">' + courseVisual(c) + "</div>" : ""}<div><div class="eyebrow">${esc(c.subject || c.code)}</div><h3>${
    esc(c.title)
  }</h3><span class="meta">${c.modules.length} lessons · ${
    Math.round(c.modules.reduce((n, m) => n + m.minutes, 0) / 60)
  } hours</span></div></a>`;
}
function cards(items = courses) {
  return `<div class="cards">${items.map(card).join("")}</div>`;
}
function next() {
  const saved = localStorage.getItem(local() + "last") ||
    state.notes.toSorted((a, b) => b.updated - a.updated).map((n) => n.course + "/" + n.module)[0];
  let [cid, mid] = (saved || "").split("/");
  const c = courses.find((x) => x.id === (cid || state.plan?.course)) || courses[0];
  const m = c.modules.find((x) => x.id === mid && (grade(c, x) ?? 0) < 80) ||
    c.modules.find((x) => (grade(c, x) ?? 0) < 80) || c.modules[0];
  return [c, m];
}
function desk() {
  if (!localStorage.getItem(local() + "last") && !state.notes.length && !state.plan) {
    app.innerHTML = '<h1>Learn Anything</h1><p class="subtitle">Choose a course or bring a subject of your own.</p><div class="actions"><a class="button" href="#catalog">Browse courses</a><a href="#workshop">Create a course</a></div>' + section("Courses") + cards();
    return;
  }
  const [c, m] = next(), g = state.grades.filter((x) => x.score >= 80).length;
  app.innerHTML = `<div class="eyebrow">Study desk</div><div class="hero"><div><p class="eyebrow">${
    esc(c.code)
  } · ${esc(c.title)}</p><h1>${esc(m.title)}</h1><p>${
    esc(m.objectives[0])
  }</p><div class="actions"><a class="button" href="${link(c, m)}">${
    draft(c, m).version || localStorage.getItem(local() + "last") ? "Resume lesson" : "Start lesson"
  }</a><span class="meta">${m.minutes} min lesson</span></div></div><div class="visual">${
    courseVisual(c, true)
  }</div></div>${
    section("Your course library", '<a href="#catalog">Explore courses</a>')
  }${cards()}${reviews()}${
    section("Progress")
  }<div class="panel"><strong>${g} lessons mastered</strong> · ${state.grades.length} assessed. <a href="#plan">Set your study target</a></div>`;
}
function reviews() {
  const due = [];
  for (const c of courses) {
    for (const m of c.modules) {
      const stats = draft(c, m).data.drill?.stats;
      if (stats?.due <= Date.now()) due.push({ c, m, stats });
    }
  }
  if (!due.length) return "";
  return section("Ready to review") + '<ul class="rows panel">' +
    due.sort((a, b) => a.stats.due - b.stats.due).slice(0, 5).map(({ c, m }) =>
      '<li><a href="' + link(c, m) + '/practice">' + esc(m.title) + "</a><span>" + esc(c.code) +
      "</span></li>"
    ).join("") + "</ul>";
}
function catalog() {
  app.innerHTML =
    '<div class="eyebrow">Course library</div><h1>Browse courses</h1><p class="subtitle">Study a complete sequence or jump directly to the topic you need.</p><label for="search">Find a course or lesson</label><input id="search" type="search" placeholder="Search by subject, course, or skill"><label for="subject">Subject</label><select id="subject"><option value="">All subjects</option></select><div id="hits"></div>';
  const subjects = $("#subject");
  for (const value of [...new Set(courses.map(c => c.subject).filter(Boolean))].sort()) subjects.add(new Option(value,value));
  subjects.onchange = show;
  function show() {
    const pool = courses.filter(c => !subjects.value || c.subject === subjects.value);
    const q = $("#search").value.toLowerCase().trim();
    $("#hits").innerHTML = q
      ? pool.map((c) => {
        const ms = c.modules.filter((m) =>
          [m.title, ...m.objectives, c.code, c.subject, c.title].join(" ").toLowerCase().includes(q)
        );
        return ms.length
          ? `<div class="panel"><h2>${esc(c.title)}</h2>${
            ms.map((m) => `<p><a href="${link(c, m)}">${esc(m.title)}</a></p>`).join("")
          }</div>`
          : "";
      }).join("") || "<p>No matching lessons.</p>"
      : section("Courses") + cards(pool);
  }
  $("#search").oninput = show;
  show();
}
function coursePage(c) {
  app.innerHTML = `<div class="eyebrow">${esc(c.code)}</div><h1>${esc(c.title)}</h1><p class="subtitle">${
    esc(c.summary)
  }</p><div class="actions"><a class="button" href="${
    link(c, c.modules.find((m) => (grade(c, m) ?? 0) < 80) || c.modules[0])
  }">Study this course</a><a href="#plan/${c.id}">Set a finish date</a>${
    published.has(c.id) && c.activities?.companion ? '<a href="#companion/' + c.id + '">Supplementary problems</a>' : ""
  }${
    published.has(c.id) && c.activities?.explorer ? '<a href="#explore/' + c.id + '">Interactive lab</a>' : ""
  }</div>${section("Lessons")}<ul class="rows panel">${
    c.modules.map((m) =>
      `<li><a href="${link(c, m)}">${esc(m.title)}</a><span class="meta">${
        grade(c, m) != null ? grade(c, m) + "% · " : ""
      }${m.minutes} min</span></li>`
    ).join("")
  }</ul>${section("Course sources")}<ul>${
    c.sources.map((s) => `<li><a href="${safe(s.url)}" rel="noreferrer">${esc(s.title)}</a></li>`).join("")
  }</ul>`;
}
async function companion(c) {
  app.innerHTML = `<a href="#course/${c.id}">${
    esc(c.title)
  }</a><article class="panel prose" id="problems"></article>`;
  const r = await fetch("/courses/" + c.id + "/companion.md");
  if (!r.ok) throw Error("Problem set unavailable.");
  const target = $("#problems");
  if (target) renderCompanion(target, await r.text());
}

function lesson(c, m, requested) {
  const d = draft(c, m);
  save(c, m, {});
  app.innerHTML = `<div class="layout"><aside class="lesson-nav"><a href="#course/${c.id}"><b>${
    esc(c.code)
  } · Overview</b></a>${
    c.modules.map((x) => `<a href="${link(c, x)}" class="${x === m ? "active" : ""}">${esc(x.title)}</a>`)
      .join("")
  }</aside><article class="lesson"><div class="eyebrow">${esc(c.code)} · ${m.minutes} min</div><h1>${
    esc(m.title)
  }</h1><div class="meta" id="saved">${
    me.user ? "Account draft" : "Device draft"
  }</div><div class="tabs" id="tabs"></div><div id="stage"></div></article></div>`;
  const tabs = [
    "Study",
    "Practice",
    "Workspace",
    ...(m.lab ? ["Code lab"] : []),
    ...(published.has(c.id) ? ["Teach back"] : []),
    ...(published.has(c.id) && m.lab ? ["Submit repo"] : []),
  ];
  let active = requested === "practice" ? "Practice" : (d.data.tab || "Study");
  const accountTab = tab => ["Teach back", "Submit repo"].includes(tab);
  if (!me.user && accountTab(active)) active = "Study";
  function stage(tab) {
    clearInterval(tick);
    active = tabs.includes(tab) ? tab : "Study";
    save(c, m, { tab: active });
    $("#tabs").innerHTML = tabs.map((t) =>
      `<button class="secondary" aria-pressed="${t === active}" data-tab="${t}">${t}</button>`
    ).join("");
    $("#tabs").querySelectorAll("button").forEach((b) => b.onclick = () => {
      if (!me.user && accountTab(b.dataset.tab)) location.hash = "#host";
      else stage(b.dataset.tab);
    });
    const s = $("#stage");
    const source = c.sources.find((x) => x.url === m.source || x.title === m.source) || c.sources[0];
    if (active === "Workspace") mountWorkspace(s, m, d.data.workspace, value => save(c, m, {workspace:value}));
    if (active === "Study") {
      s.innerHTML = `<div class="panel"><h2>What you’ll learn</h2><ul>${
        m.objectives.map((o) => "<li>" + esc(o) + "</li>").join("")
      }</ul><p class="prose">${
        esc(m.reading)
      }</p><div class="example"><h3>Worked example</h3><div class="prose">${
        esc(m.example)
      }</div></div><a href="${safe(source.url)}" rel="noreferrer">${
        esc(source.title)
      }</a></div><button id="forward">Try the problem</button>`;
      $("#forward").onclick = () => stage("Practice");
    }
    if (active === "Practice") {
      s.innerHTML = `<div class="panel"><h2>Try it yourself</h2><p>${
        esc(m.question)
      }</p><label for="work">Your reasoning</label><textarea id="work">${
        esc(d.data.work || "")
      }</textarea><details><summary>Compare with the worked solution</summary><p class="prose">${
        esc(m.answer)
      }</p></details></div><div id="adaptive"></div><div class="panel"><h2>Talk it through</h2><div id="chat"></div><label for="ask">Ask the tutor</label><textarea id="ask">${
        esc(d.data.ask || "")
      }</textarea><div class="actions"><button id="coach">Ask a question</button><button id="external" class="secondary">Practice in another chat</button></div><div id="packet"></div></div>`;
      published.has(c.id) && mountDrill($("#adaptive"), c, m, d.data.drill || {}, (value) => save(c, m, { drill: value })).catch(
        (e) => say(e.message),
      );
      $("#work").oninput = (e) => save(c, m, { work: e.target.value });
      $("#ask").oninput = (e) => save(c, m, { ask: e.target.value });
      $("#external").onclick = () => {
        const field = document.createElement("textarea");
        field.readOnly = true;
        field.value =
          "Act as my tutor for this lesson. Ask one question at a time, challenge unsupported claims, and ask me to teach the idea back with an example.\nCourse: " +
          c.title + "\nLesson: " + m.title + "\nReading: " + m.reading + "\nQuestion: " + m.teach +
          "\nRubric: " + m.rubric.join("; ") + "\nMy reasoning: " +
          ($("#work").value || "I am starting here.");
        $("#packet").replaceChildren(field);
        field.focus();
        field.select();
        navigator.clipboard?.writeText(field.value).then(() => say("Prompt copied")).catch(() => {});
      };
      const history = d.data.chat || [];
      const show = () =>
        $("#chat").innerHTML = history.map((h) =>
          `<div class="reply"><b>${h.role === "user" ? "You" : "Tutor"}</b><br>${esc(h.content)}</div>`
        ).join("");
      show();
      $("#coach").onclick = run(async () => {
        if (!me.user) { location.hash = "#host"; return; }
        const answer = $("#ask").value;
        const r = await api("coach", { course: c.id, module: m.id, answer, history });
        history.push({ role: "user", content: answer }, { role: "assistant", content: r.reply });
        while (history.length > 10) history.shift();
        save(c, m, { chat: history, ask: "" });
        if ($("#chat")) {
          show();
          $("#ask").value = "";
        }
      });
    }
    if (active === "Code lab") {
      s.innerHTML = `<div class="panel"><h2>Code lab</h2><p class="prose">${
        esc(m.lab.prompt)
      }</p><label for="code">JavaScript</label><textarea spellcheck="false" class="code" id="code">${
        esc(d.data.code ?? m.lab.starter)
      }</textarea><div class="actions"><button id="run">Run tests</button><span class="meta">Browser practice</span></div><div id="results" class="reply" role="status"></div></div>`;
      $("#code").oninput = (e) => save(c, m, { code: e.target.value });
      $("#run").onclick = run(async () => {
        const vals = await snippet($("#code").value, m.lab.tests.map((t) => t.args));
        $("#results").textContent = m.lab.tests.map((t, i) =>
          `${close(vals?.[i], t.expected) ? "Pass" : "Retry"} · case ${
            i + 1
          }: expected ${t.expected}, returned ${vals?.[i] ?? "no finite result"}`
        ).join("\n");
      });
    }
    if (active === "Teach back") {
      const exam = d.data.exam, live = exam && exam.expires > Date.now();
      s.innerHTML = `<div class="panel"><h2>Teach it back</h2><p>${
        esc(live ? (exam.followup || exam.prompt) : m.teach)
      }</p><p class="meta">15-minute typed assessment. Explain the idea, then answer a follow-up about your reasoning. Two models review the evidence. The study grade is personal.</p>${
        live
          ? `<p id="clock"></p><label for="explain">Your explanation</label><textarea id="explain">${
            esc(d.data.response || "")
          }</textarea><button id="submit">${
            exam.followup ? "Submit for review" : "Answer first question"
          }</button>`
          : '<button id="begin">Begin assessment</button>'
      }<div class="reply" id="verdict">${esc(d.data.feedback || "")}</div></div>`;
      if (live) {
        const update = () => {
          let n = Math.ceil((exam.expires - Date.now()) / 1000);
          if (n <= 0) {
            clearInterval(tick);
            stage(active);
          } else $("#clock").textContent = Math.floor(n / 60) + "m " + (n % 60) + "s remaining";
        };
        update();
        tick = setInterval(update, 1000);
        $("#explain").oninput = (e) => save(c, m, { response: e.target.value });
        $("#submit").onclick = run(async () => {
          if (!exam.followup) {
            const r = await api("exam/probe", {
              course: c.id,
              module: m.id,
              exam: exam.id,
              answer: $("#explain").value,
            });
            save(c, m, {
              exam: { ...exam, followup: r.question },
              firstResponse: $("#explain").value,
              response: "",
            });
            stage(active);
            return;
          }
          const r = await api("exam/submit", {
            course: c.id,
            module: m.id,
            exam: exam.id,
            answer: $("#explain").value,
          });
          save(c, m, { exam: null, feedback: r.score + "% · " + r.reply });
          state = await api("state");
          stage(active);
        });
      } else {$("#begin").onclick = run(async () => {
          const exam = await api("exam/start", { course: c.id, module: m.id });
          save(c, m, { exam, response: "" });
          stage(active);
        });}
    }
    if (active === "Submit repo") {
      s.innerHTML =
        `<div class="panel"><h2>Submit a GitHub commit</h2><p>Use the private repository connected to this assignment by your host.</p><label for="repo">Repository (owner/name)</label><input id="repo"><label for="sha">Full commit SHA</label><input id="sha" maxlength="40"><button id="register">Submit for grading</button><button class="secondary" id="status">Check submissions</button><div id="ci" class="reply"></div></div>`;
      $("#register").onclick = run(async () => {
        const result = await api("ci/submissions", {
          course: c.id,
          module: m.id,
          repo: $("#repo").value,
          sha: $("#sha").value,
        });
        $("#ci").textContent = JSON.stringify(result, null, 2);
      });
      $("#status").onclick = run(async () => {
        const r = await api("ci/submissions");
        $("#ci").textContent = r.submissions.filter((x) =>
          x.course === c.id && x.module === m.id
        ).map((x) => `${x.sha?.slice(0, 10)} · ${x.status} ${x.score ?? ""}`).join("\n") ||
          "No submissions for this lesson.";
      });
    }
  }
  stage(active);
}
function run(fn) {
  return async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      await fn();
    } catch (err) {
      say(err.message);
    } finally {
      b.disabled = false;
    }
  };
}
function snippet(code, cases) {
  return new Promise((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.hidden = true;
    frame.sandbox = "allow-scripts";
    frame.src = "/runner.html";
    const channel = new MessageChannel();
    const clean = () => {
      clearTimeout(timer);
      channel.port1.close();
      frame.remove();
    };
    const timer = setTimeout(() => {
      clean();
      reject(Error("Snippet timed out."));
    }, 5000);
    channel.port1.onmessage = (e) => {
      clean();
      if (e.data.error) reject(Error(e.data.error));
      else resolve(e.data.values);
    };
    frame.onload = () => frame.contentWindow.postMessage({ code, cases }, "*", [channel.port2]);
    document.body.append(frame);
  });
}
function plan(id) {
  const p = state.plan,
    c = courses.find((x) => x.id === (id || p?.course)) || courses[0],
    day = new Date().toLocaleDateString("en-CA"),
    later = new Date(Date.now() + 56 * 86400000).toISOString().slice(0, 10);
  const selected = state.plans?.find((x) => x.course === c.id) || null;
  app.innerHTML =
    `<div class="eyebrow">Calendar</div><h1>Your study target</h1><div class="panel"><label for="course">Active course</label><select id="course">${
      courses.filter((x) => published.has(x.id)).map((x) =>
        `<option value="${x.id}" ${c === x ? "selected" : ""}>${esc(x.code + " · " + x.title)}</option>`
      ).join("")
    }</select><div class="fields"><div><label for="start">Start date</label><input id="start" type="date" value="${
      selected?.start || day
    }"></div><div><label for="target">Finish by</label><input id="target" type="date" value="${
      selected?.target || later
    }"></div></div><p id="pace" class="meta"></p><button id="planbtn">Save study plan</button><div id="calendarlinks"></div></div><div id="deadlines"></div>`;
  const show = () => {
    const days = 1 + (Date.parse($("#target").value) - Date.parse($("#start").value)) / 86400000;
    $("#pace").textContent = days > 0
      ? Math.round(c.modules.reduce((n, m) => n + m.minutes, 0) * 7 / days) +
        " minutes per week at this pace."
      : "";
  };
  const display = async (p) => {
    const path = "/cal/" + p.token + ".ics", feed = location.origin + path;
    $("#calendarlinks").innerHTML = `<div class="linkrow"><a href="${
      esc(path)
    }">Download calendar</a> · <a rel="noreferrer" href="https://calendar.google.com/calendar/render?cid=${
      encodeURIComponent(feed.replace(/^https?:/, "webcal:"))
    }">Subscribe in Google Calendar</a></div><label for="feed">Private subscription URL</label><input id="feed" readonly value="${
      esc(feed)
    }">`;
    const { schedule } = await import("/plan.mjs");
    const events = schedule(c, p.start, p.target, location.origin);
    const today = new Date().toLocaleDateString("en-CA");
    const due = events.filter((x) => x.day <= today);
    const total = due.reduce((sum, x) => sum + (grade(c, { id: x.module }) || 0), 0);
    $("#deadlines").innerHTML = section("Study dates") +
      `<p class="meta">${
        due.length
          ? Math.round(total / due.length) + "% accountability grade across " + due.length + " due lessons"
          : "Your accountability grade starts when the first lesson is due."
      }</p><ul class="rows panel">${
        events.map((x) =>
          `<li><a href="${esc(x.url)}">${esc(x.title)}</a><span>${x.day} · ${x.minutes} min</span></li>`
        ).join("")
      }</ul>`;
  };
  $("#course").onchange = (e) => location.hash = "#plan/" + e.target.value;
  $("#start").oninput = show;
  $("#target").oninput = show;
  show();
  if (selected) display(selected);
  $("#planbtn").onclick = run(async () => {
    const r = await api("plan", { course: c.id, start: $("#start").value, target: $("#target").value });
    state.plan = r.plan;
    state.plans = [...(state.plans || []).filter((x) => x.course !== c.id), r.plan];
    await display(r.plan);
    say("Study dates saved");
  });
}
function identity() {
  const host = $("#identity");
  if (me.user) {
    host.innerHTML = `<span>${
      esc(me.user.name)
    }</span><form action="/auth/logout" method="post"><button class="secondary">Sign out</button></form>`;
    return;
  }
  host.innerHTML = me.methods.includes("local")
    ? '<a class="secondary button" href="/auth/local">Local sign-in</a>'
    : '<a href="#host">Account &amp; self-hosting</a>';
}
function hostPage() {
  const localStart = "git clone https://github.com/EricSpencer00/learn-anything.git\ncd learn-anything/app\nnpm start";
  const badge = me.methods.includes("github") ? '<a href="/auth/github">Sign in with GitHub</a>' :
    '<p class="meta">GitHub sign-in is not configured on this host.</p>';
  app.innerHTML =
    '<h1>Host your own tutor</h1><p class="subtitle">Read, practice, and make courses here without signing in. For synced progress, calendar subscriptions, AI tutoring, or grading, run Learn Anything with your own settings and accounts.</p>' +
    '<div class="actions"><a class="button" href="https://github.com/EricSpencer00/learn-anything/blob/main/docs/SETUP.md">Read the setup guide</a><a href="#catalog">Keep browsing</a></div>' +
    '<section class="panel"><h2>Start locally</h2><p>Use Node 24.12 or newer. No account or API key is needed for local study.</p><pre class="prose"><code>' + esc(localStart) + '</code></pre>' +
    '<a href="https://github.com/EricSpencer00/learn-anything">Get the source on GitHub</a></section>' +
    '<section class="panel"><h2>Already have access?</h2>' + (me.user ? '<a href="#studio">Return to your study desk</a>' : badge +
      (me.methods.includes("local") ? '<p><a href="/auth/local">Local sign-in</a></p>' : "") +
      (me.methods.includes("broker") ? '<p><a href="/auth/broker">More sign-in options</a></p>' : "")) + '</section>';
}
function getImportedCourses() {
  try {
    const stored = JSON.parse(localStorage.getItem("studio:imported") || "[]");
    if (Array.isArray(stored)) return stored;
  } catch {}
  return [];
}
async function workshop() {
  app.innerHTML = '<h1>Bring your own course</h1><p class="subtitle">Write a course here, or open a course file. No account or AI provider required.</p>' +
    '<details class="panel"><summary>Write a course</summary><p>Start with one reference and one lesson. Download the JSON to keep a copy or share it.</p><div id="course-editor"></div></details>' +
    '<details class="panel"><summary>Import course JSON</summary><p>Draft courses stay on this browser. Import only course files you trust.</p><label for="file">Open a course JSON file</label><input type="file" accept=".json,application/json" id="file"><label for="draftjson">Or paste course JSON</label><textarea id="draftjson"></textarea><div class="actions"><button id="import">Preview course</button><button id="example-course" type="button">Download an example</button></div></details>' +
    '<details class="panel"><summary>Optional AI authoring prompt</summary><label for="prompt">Copy the prompt into a chat assistant</label><textarea id="prompt" readonly></textarea></details>';
  function preview(c) {
    if (published.has(c.id)) throw Error("Choose a course ID different from a published course.");
    const mine = getImportedCourses().filter(x => x?.id !== c.id);
    localStorage.setItem("studio:imported", JSON.stringify([...mine, c]));
    courses = courses.filter((x) => x.id !== c.id).concat(c);
    location.hash = "#course/" + c.id;
  }
  mountCourseEditor($("#course-editor"), preview, say);
  const myCourses = getImportedCourses();
  if (myCourses.length) {
    const drafts = document.createElement("section");
    const title = document.createElement("h2");
    title.textContent = "Your drafts";
    drafts.append(title);
    for (const course of myCourses) {
      const row = document.createElement("div");
      row.className = "panel";
      const actions = document.createElement("div"), exportButton = document.createElement("button");
      actions.className = "actions";
      const name = typeof course?.title === "string" && course.title.trim()
        ? course.title : "Untitled saved course";
      let reason;
      try {
        validateDraft(course);
        if (published.has(course.id)) throw Error("A published course uses this ID. Rename your copy before importing it again.");
      } catch (e) { reason = e.message; }
      if (reason) {
        const heading = document.createElement("strong"), notice = document.createElement("p");
        heading.textContent = name;
        notice.textContent = "This draft needs an update before it can open. " + reason;
        row.append(heading, notice);
      } else {
        const open = document.createElement("a");
        open.href = "#course/" + course.id;
        open.textContent = name;
        actions.append(open);
      }
      exportButton.textContent = reason ? "Export original JSON" : "Export JSON";
      exportButton.setAttribute("aria-label", (reason ? "Export original " : "Export ") + name + " as JSON");
      exportButton.onclick = () => downloadCourse(course);
      actions.append(exportButton);
      row.append(actions);
      drafts.append(row);
    }
    app.append(drafts);
  }
  const library = document.createElement("section");
  library.innerHTML = "<h2>Learning tools</h2><div id='tool-library'></div>";
  app.append(library);
  const key = local() + "tool-library";
  mountWorkspace($("#tool-library"), {workspace:"fractions", question:""}, JSON.parse(localStorage.getItem(key) || "{}"),
    draft => localStorage.setItem(key,JSON.stringify(draft)));
  $("#example-course").onclick = run(async () => {
    const example = courses.find(c => c.id === "writing-clear-instructions");
    if (!example) throw Error("The example course is unavailable.");
    downloadCourse({ ...example, id: "my-writing-course", title: "My writing course" });
  });
  $("#file").onchange = run(async () => {
    const file = $("#file").files[0], paste = $("#draftjson"), open = $("#import");
    if (!file || file.size >= 900000) throw Error("Choose a file smaller than 900 KB.");
    open.disabled = true;
    try { paste.value = await file.text(); } finally { open.disabled = false; }
  });
  $("#import").onclick = run(async () => {
    const input = $("#draftjson").value;
    if (new Blob([input]).size >= 900000) throw Error("Choose a file smaller than 900 KB.");
    preview(validateDraft(JSON.parse(input)));
  });
  const prompt = $("#prompt");
  loadAuthorPrompt().then(text => { if (prompt.isConnected) prompt.value = text; })
    .catch(() => { if (prompt.isConnected) prompt.value = "The optional authoring prompt is unavailable."; });
}
async function providers() {
  app.innerHTML =
    '<div class="eyebrow">Integrations</div><h1>Tutor providers</h1><p>Model availability and pricing depend on your provider account. Your host stores API keys.</p><button id="refresh">Refresh model availability</button><div id="providerlist"></div>';
  const show = (xs) => {
    if (!$("#providerlist")) return;
    $("#providerlist").innerHTML = xs.map((x) =>
      '<div class="panel"><h2>' + esc(x.name) + "</h2><p>" + esc(x.access || "") + " · " +
      (x.configured ? "Configured" : "Available to configure") + "</p><p>" + esc(x.detail || "") + "</p>" +
      (x.lastSuccessAt ? "<p>Inventory checked " + esc(x.lastSuccessAt) + "</p>" : "") + (x.freeModels?.length
        ? "<details><summary>Free models in latest inventory</summary><p>" + esc(x.freeModels.join(", ")) +
          "</p></details>"
        : "") +
      (x.setup ? '<a href="' + safe(x.setup) + '" rel="noreferrer">Provider setup</a>' : "") + "</div>"
    ).join("");
  };
  $("#refresh").onclick = run(async () => show(await api("providers/refresh", {})));
  try {
    show(await api("providers"));
  } catch (e) {
    $("#providerlist").textContent = e.message;
  }
}
async function route() {
  clearInterval(tick);
  const [page = "studio", cid, mid, requested] = location.hash.slice(1).split("/");
  const c = courses.find((x) => x.id === cid);
  document.querySelectorAll("nav a").forEach((a) =>
    a.toggleAttribute("aria-current", a.hash === location.hash)
  );
  if (page === "host") hostPage();
  else if (!me.user && ["plan", "providers"].includes(page)) {
    history.replaceState(null, "", "#host");
    hostPage();
  }
  else if (page === "workshop") await workshop();
  else if (page === "providers") await providers();
  else if (page === "catalog") catalog();
  else if (page === "plan") plan(cid);
  else if (page === "course" && c) coursePage(c);
  else if (page === "explore" && published.has(cid) && c?.activities?.explorer) {
    app.innerHTML = '<a href="#course/' + c.id + '">' + esc(c.title) +
      '</a><h1>Interactive lab</h1><div class="panel" id="simulation"></div>';
    const loader = await import("./courses/" + c.id + "/explore.js");
    if ($("#simulation")) loader.mount($("#simulation"));
  } else if (page === "companion" && published.has(cid) && c?.activities?.companion) await companion(c);
  else if (page === "lesson" && c && c.modules.some((x) => x.id === mid)) {
    lesson(
      c,
      c.modules.find((x) => x.id === mid),
      requested,
    );
  } else desk();
  window.scrollTo(0, 0);
  document.title = (app.querySelector("h1")?.textContent || "Study desk") + " · Learn Anything";
}
try {
  const ids = await (await fetch("/catalog.json")).json();
  published = new Set(ids);
  courses = await Promise.all(ids.map(async (id) => (await fetch("/courses/" + id + ".json")).json()));
  for (const draft of getImportedCourses()) {
    try {
      const course = validateDraft(draft);
      if (!published.has(course.id)) courses.push(course);
    } catch {
      // One older incompatible draft must not hide the rest of the library.
    }
  }
  try {
    me = await api("me");
    if (me.user) state = await api("state");
  } catch {}
  identity();
  await route();
  window.onhashchange = () => route().catch((e) => say(e.message));
} catch (e) {
  app.innerHTML = "<h1>Unable to open the course library</h1><p>" + esc(e.message) + "</p>";
}
