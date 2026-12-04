import { courseErrors } from "../public/workshop.js";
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

function check(condition, path, message) {
  if (!condition) errors.push(`${path}: ${message}`);
  return condition;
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
    errors.push(...courseErrors(course, entry.name));
    check(course?.id === entry.name.slice(0, -5), `${entry.name}.id`, 'must match the filename');
    if (typeof course?.id === "string") courses.set(course.id, course);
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
