import { workspaceNames } from "./workspaces.js";
export function validWorkspace(m) {
  return (m.workspace === undefined || Object.hasOwn(workspaceNames, m.workspace)) &&
    (m.logicTarget === undefined || (typeof m.logicTarget === "string" && /^[01]{4}$/.test(m.logicTarget)));
}
export function validateDraft(data) {
  const slug = (s) => typeof s === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
  const strings = (a) =>
    Array.isArray(a) && a.length > 0 && a.every((x) => typeof x === "string" && x.trim());
  if (
    !data || !slug(data.id) || !strings([data.title, data.summary, data.code]) ||
    !Array.isArray(data.sources) || !data.sources.length ||
    !data.sources.every((s) => s && strings([s.title, s.url]) && /^https:\/\//.test(s.url))
  ) throw Error("Include a course ID, code, title, summary and HTTPS sources.");
  if (
    !Array.isArray(data.modules) || !data.modules.length || data.modules.length > 200 ||
    new Set(data.modules.map((m) => m.id)).size !== data.modules.length
  ) throw Error("Give each lesson a unique ID.");
  for (const m of data.modules) {
    if (!validWorkspace(m)) throw Error("Invalid workspace or logic target in " + m.id);
    if (
      !slug(m.id) || !Number.isInteger(m.minutes) || m.minutes <= 0 ||
      !strings([m.title, m.reading, m.example, m.question, m.answer, m.teach]) || !strings(m.rubric) ||
      !strings(m.objectives) || !data.sources.some((s) => s.url === m.source || s.title === m.source)
    ) throw Error("Incomplete lesson: " + m.id);
    if (
      m.lab &&
      (!strings([m.lab.prompt, m.lab.starter, m.lab.solution]) || !Array.isArray(m.lab.tests) ||
        m.lab.tests.length === 0 || m.lab.tests.length > 100 || !m.lab.tests.every((t) =>
          Array.isArray(t.args) && Number.isFinite(t.expected)
        ))
    ) throw Error("Invalid code lab in " + m.id);
  }
  return data;
}
export async function loadAuthorPrompt() {
  const r = await fetch("/make-course.txt");
  if (!r.ok) throw Error("Authoring prompt unavailable.");
  return r.text();
}
