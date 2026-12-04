import { workspaceNames } from "./workspaces.js";

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const code = /^\p{L}[\p{L}\d .-]*$/u;

export function validWorkspace(m) {
  return (m.workspace === undefined || Object.hasOwn(workspaceNames, m.workspace)) &&
    (m.logicTarget === undefined || (typeof m.logicTarget === "string" && /^[01]{4}$/.test(m.logicTarget)));
}

// Structural validation shared by the browser and CLI. Never executes lab code.
export function courseErrors(course, path = "Course") {
  const errors = [];
  function check(condition, at, message) {
    if (!condition) errors.push(`${at}: ${message}`);
    return condition;
  }

  function record(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function hasFiniteNumbers(value) {
    if (typeof value === 'number') return Number.isFinite(value);
    if (value && typeof value === 'object') return Object.values(value).every(hasFiniteNumbers);
    return true;
  }

  function validateText(value, path) {
    return check(typeof value === 'string' && value.trim().length > 0, path, 'expected nonempty text');
  }

  function validateList(value, path, minimum = 1) {
    if (!check(Array.isArray(value) && value.length >= minimum, path, `expected at least ${minimum} list item(s)`)) return;
    value.forEach((item, index) => validateText(item, `${path}[${index}]`));
  }

  function validateSources(sources, path) {
    const labels = new Set();
    if (!check(Array.isArray(sources) && sources.length > 0, path, 'expected at least one source')) return labels;
    sources.forEach((source, index) => {
      const at = `${path}[${index}]`;
      if (!check(record(source), at, 'expected a source object')) return;
      if (validateText(source.title, `${at}.title`)) {
        check(!labels.has(source.title), at, 'duplicate source title');
        labels.add(source.title);
      }
      try {
        if (typeof source.url !== 'string' || source.url.trim() !== source.url) throw new Error();
        const url = new URL(source.url);
        if (url.protocol !== 'https:' || url.username || url.password) throw new Error();
        labels.add(source.url);
      } catch {
        check(false, `${at}.url`, 'expected an HTTPS URL without credentials');
      }
    });
    return labels;
  }

  function validateLab(lab, path) {
    if (!check(record(lab), path, 'expected a lab object')) return;
    for (const key of ['prompt', 'starter', 'solution']) validateText(lab[key], `${path}.${key}`);
    if (!check(Array.isArray(lab.tests) && lab.tests.length >= 2 && lab.tests.length <= 100, `${path}.tests`, 'expected 2–100 test cases')) return;
    const inputs = new Set();
    lab.tests.forEach((test, index) => {
      const at = `${path}.tests[${index}]`;
      if (!check(record(test), at, 'expected a test case object')) return;
      if (check(Array.isArray(test.args), `${at}.args`, 'expected a JSON array of positional arguments')) {
        check(hasFiniteNumbers(test.args), `${at}.args`, 'expected finite numeric arguments');
        const args = JSON.stringify(test.args);
        check(!inputs.has(args), at, 'duplicate test input');
        inputs.add(args);
      }
      check(Number.isFinite(test.expected), `${at}.expected`, 'expected a finite number');
    });
  }

  function validateCourse(course, file) {
    if (!check(record(course), file, 'expected a course object')) return;
    check(typeof course.id === 'string' && slug.test(course.id), `${file}.id`, 'expected a lowercase URL slug');
    for (const key of ['title', 'summary']) validateText(course[key], `${file}.${key}`);
    check(typeof course.code === 'string' && code.test(course.code), `${file}.code`, 'expected a readable course code');
    const sources = validateSources(course.sources, `${file}.sources`);
    if (!check(Array.isArray(course.modules) && course.modules.length > 0 && course.modules.length <= 200, `${file}.modules`, 'expected 1–200 modules')) return;
    const ids = new Set();
    course.modules.forEach((module, index) => {
      const at = `${file}.modules[${index}]`;
      if (!check(record(module), at, 'expected a module object')) return;
      check(typeof module.id === 'string' && slug.test(module.id), `${at}.id`, 'expected a lowercase URL slug');
      check(!ids.has(module.id), `${at}.id`, 'duplicate module ID');
      ids.add(module.id);
      check(Number.isInteger(module.minutes) && module.minutes > 0, `${at}.minutes`, 'expected a positive integer');
      for (const key of ['title', 'reading', 'example', 'question', 'answer', 'teach']) validateText(module[key], `${at}.${key}`);
      for (const key of ['objectives', 'rubric']) validateList(module[key], `${at}.${key}`);
      check(sources.has(module.source), `${at}.source`, 'must match a declared source title or URL');
      check(validWorkspace(module), at, "invalid workspace or logic target");
      if (module.lab !== undefined) validateLab(module.lab, `${at}.lab`);
    });
  }

  validateCourse(course, path);
  return errors;
}

export function validateDraft(data) {
  const errors = courseErrors(data);
  if (errors.length) throw Error(errors[0]);
  return data;
}

export async function loadAuthorPrompt() {
  const r = await fetch("/make-course.txt");
  if (!r.ok) throw Error("Authoring prompt unavailable.");
  return r.text();
}
