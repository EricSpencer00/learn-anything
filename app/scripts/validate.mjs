import { validWorkspace } from "../public/workshop.js";
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Script, createContext } from 'node:vm';
import { close } from '../public/numeric.mjs';

const courseDirectory = new URL('../public/courses/', import.meta.url);
const options = process.argv.slice(2);
const trusted = options.length === 1 && options[0] === '--review-trusted';
if (options.length && !trusted) {
  console.error('Usage: node scripts/validate.mjs [--review-trusted]');
  process.exit(2);
}

const errors = [];
const courses = new Map();
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const code = /^\p{L}[\p{L}\d .-]*$/u;

function check(condition, path, message) {
  if (!condition) errors.push(`${path}: ${message}`);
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
  if (!check(Array.isArray(lab.tests) && lab.tests.length >= 2, `${path}.tests`, 'expected at least two test cases')) return;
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
  check(course.id === file.slice(0, -5), `${file}.id`, 'must match the filename');
  for (const key of ['title', 'summary']) validateText(course[key], `${file}.${key}`);
  check(typeof course.code === 'string' && code.test(course.code), `${file}.code`, 'expected a readable course code');
  const sources = validateSources(course.sources, `${file}.sources`);
  if (!check(Array.isArray(course.modules) && course.modules.length > 0, `${file}.modules`, 'expected at least one module')) return;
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

function runCase(source, args) {
  // This mode is for inspected source only. A Node VM is not an isolation boundary.
  const context = createContext(Object.create(null), {
    codeGeneration: { strings: false, wasm: false },
    microtaskMode: 'afterEvaluate',
  });
  const encodedArgs = JSON.stringify(JSON.stringify(args));
  const script = `"use strict";\n(() => {\n${source}\n;return solve;\n})()(...JSON.parse(${encodedArgs}))`;
  return new Script(script)
    .runInContext(context, { timeout: 150 });
}

const entries = await readdir(courseDirectory, { withFileTypes: true });
for (const entry of entries.filter(({ name }) => name.endsWith('.json')).sort((a, b) => a.name.localeCompare(b.name))) {
  if (!check(entry.isFile(), entry.name, 'expected a regular file')) continue;
  try {
    const course = JSON.parse(await readFile(new URL(encodeURIComponent(entry.name), courseDirectory), 'utf8'));
    validateCourse(course, entry.name);
    courses.set(course.id, course);
  } catch (error) {
    errors.push(`${entry.name}: ${error.message}`);
  }
}
check(courses.size > 0, fileURLToPath(courseDirectory), 'no course files found');

try {
  const catalog = JSON.parse(await readFile(new URL('../public/catalog.json', import.meta.url), 'utf8'));
  if (check(Array.isArray(catalog), 'catalog.json', 'expected an array of course IDs')) {
    const listed = new Set();
    for (const [index, id] of catalog.entries()) {
      const at = `catalog.json[${index}]`;
      if (!check(typeof id === 'string' && slug.test(id), at, 'expected a lowercase course ID')) continue;
      check(!listed.has(id), at, `duplicate course ID ${id}`);
      check(courses.has(id), at, `missing public/courses/${id}.json`);
      listed.add(id);
    }
    for (const id of courses.keys()) {
      if (typeof id === 'string') check(listed.has(id), 'catalog.json', `add ID ${id} for its course file`);
    }
  }
} catch (error) {
  check(false, 'catalog.json', error.message);
}

let referenceCases = 0;
let rejectedMutants = 0;
if (trusted && errors.length === 0) {
  const { mutants, pilotCourses } = await import('./mutants.mjs');
  const coveredModules = new Set(mutants.map(({ course, module }) => `${course}/${module}`));

  for (const course of courses.values()) {
    for (const module of course.modules) {
      if (!module.lab) continue;
      const labId = `${course.id}/${module.id}`;
      if (pilotCourses.includes(course.id)) check(coveredModules.has(labId), labId, 'pilot lab needs a mutation check');
      for (const [index, test] of module.lab.tests.entries()) {
        const at = `${labId} reference case ${index + 1}`;
        try {
          const actual = runCase(module.lab.solution, test.args);
          const received = typeof actual === 'number' ? actual : `a value of type ${typeof actual}`;
          check(close(actual, test.expected), at, `expected ${test.expected}, received ${received}`);
          referenceCases++;
        } catch (error) {
          check(false, at, error.message);
        }
      }
    }
  }

  for (const mutant of mutants.filter(m => courses.has(m.course))) {
    const at = `${mutant.course}/${mutant.module} (${mutant.name})`;
    const lab = courses.get(mutant.course)?.modules.find(({ id }) => id === mutant.module)?.lab;
    if (!check(lab, at, 'mutant lab not found')) continue;
    try {
      const source = mutant.transform ? mutant.transform(lab.solution) : mutant.source;
      if (!check(source !== lab.solution, at, 'mutant did not change the implementation')) continue;
      const results = lab.tests.map((test) => runCase(source, test.args));
      if (!check(results.every(Number.isFinite), at, 'mutant must return a finite number for every case')) continue;
      if (check(results.some((result, index) => !close(result, lab.tests[index].expected)), at, 'mutant survived all test cases')) {
        rejectedMutants++;
      }
    } catch (error) {
      check(false, at, `mutant could not finish: ${error.message}`);
    }
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Validated ${courses.size} course(s).`);
  if (trusted) console.log(`Ran ${referenceCases} reference case(s) and rejected ${rejectedMutants} mutant(s).`);
}
