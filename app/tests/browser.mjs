// Run with Node 22.13+ and Playwright installed:
//   node --test tests/browser.mjs
// PLAYWRIGHT_MODULE can point to another installation's Playwright index.mjs.
// CHROMIUM_EXECUTABLE can point to an existing browser.
// Set CHROMIUM_SINGLE_PROCESS=1 where subprocess launch is restricted.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import test from 'node:test';
import {openDatabase} from '../sqlite.mjs';
import worker from '../worker.mjs';

const origin = 'http://localhost:8787';
const assetsRoot = new URL('../public/', import.meta.url);
const mime = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript'],
  ['.mjs', 'text/javascript'],
  ['.json', 'application/json'],
  ['.md', 'text/plain; charset=utf-8'],
]);

async function asset(request) {
  const path = new URL(request.url).pathname;
  const url = new URL('.' + (path === '/' ? '/index.html' : path), assetsRoot);
  if (!url.href.startsWith(assetsRoot.href)) return new Response(null, {status: 404});
  try {
    return new Response(await readFile(url), {
      headers: {'content-type': mime.get(extname(url.pathname)) ?? 'application/octet-stream'},
    });
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return new Response('Missing file', {status: 404});
  }
}

async function loadCourse(id) {
  return JSON.parse(await readFile(new URL(`courses/${id}.json`, assetsRoot), 'utf8'));
}

async function fixture(t, viewport, config = {}) {
  const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    args: process.env.CHROMIUM_SINGLE_PROCESS === '1' ? ['--single-process', '--no-zygote'] : [],
  });
  t.after(() => browser.close());
  const DB = openDatabase(':memory:');
  for (const name of ['schema.sql', 'ci.sql', 'providers.sql']) {
    DB.migrate(await readFile(new URL(`../${name}`, import.meta.url), 'utf8'));
  }
  const env = {DB, ASSETS: {fetch: asset}, LOCAL_DEMO: 'yes', SELF_HOSTED: 'true', ...config};
  const context = await browser.newContext({viewport});
  const errors = [];
  await context.route('**/*', async route => {
    const request = route.request();
    if (new URL(request.url()).origin !== origin) {
      errors.push('Unexpected external request');
      await route.abort();
      return;
    }
    const response = await worker.fetch(new Request(request.url(), {
      method: request.method(),
      headers: await request.allHeaders(),
      body: request.postDataBuffer() ?? undefined,
    }), env);
    const headers = Object.fromEntries(response.headers);
    const location = headers.location;
    if (response.status === 302 && (location === '/' || location === '/#studio')) {
      // Chromium does not re-intercept an HTTP redirect from a fulfilled route.
      // Keep the Worker's session cookie and follow its local target as a new navigation.
      delete headers.location;
      await route.fulfill({
        status: 200,
        headers: {...headers, 'content-type': 'text/html; charset=utf-8'},
        body: `<meta http-equiv="refresh" content="0;url=${location}">`,
      });
      return;
    }
    await route.fulfill({
      status: response.status,
      headers,
      body: Buffer.from(await response.arrayBuffer()),
    });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6_000);
  page.on('pageerror', error => errors.push(error.message));
  return {context, page, errors};
}

async function heading(page, name, level = 1) {
  await page.getByRole('heading', {name, level, exact: true}).waitFor();
}

async function signIn(page) {
  await page.getByRole('link', {name: 'Local sign-in'}).click();
  await page.getByRole('button', {name: 'Sign out'}).waitFor();
  assert.equal(await page.locator('#identity > span').textContent(), 'Local learner');
}

test('author a course without AI, study it, and import its export', async workflow => {
  const {page,context,errors} = await fixture(workflow,{width:390,height:844});
  try {
    await page.goto(origin + '/#workshop');
    await page.getByText('Write a course',{exact:true}).click();
    const fields = {
      'Course title': 'Sketch a transit map',
      'Subject': 'Design',
      'Course summary': 'Practice legible transit maps.',
      'Reference title': 'Writing for Web Accessibility',
      'Reference URL (HTTPS)': 'https://www.w3.org/WAI/tips/writing/',
      'Lesson title': 'Label the stations',
      'Learning goals (one per line)': 'Design readable labels.\nCheck their contrast.',
      'Explanation': 'Use text labels in addition to color.',
      'Worked example': 'Give the first stop a name.',
      'Practice question': 'Name three stops.',
      'Answer and reasoning': 'Use names that distinguish the stops.',
      'Teach-back prompt': 'Explain why color is not sufficient.',
      'What a good answer includes (one per line)': 'Three distinct names.',
    };
    for (const [label,value] of Object.entries(fields)) await page.getByLabel(label,{exact:true}).fill(value);
    await page.getByLabel('Lesson workspace',{exact:true}).selectOption('writing');
    await page.getByRole('button',{name:'Add lesson',exact:true}).click();
    assert.equal(await page.locator('#course-editor legend').count(),3);
    await page.getByRole('group',{name:'Lesson 2',exact:true}).getByRole('button',{name:'Remove lesson'}).click();
    const downloaded = page.waitForEvent('download');
    await page.getByRole('button',{name:'Download course JSON'}).click();
    const draftFile = await downloaded;
    assert.equal(draftFile.suggestedFilename(),'sketch-a-transit-map.json');
    const json = JSON.parse(await readFile(await draftFile.path(),'utf8'));
    assert.deepEqual(json.modules[0].objectives,['Design readable labels.','Check their contrast.']);
    assert.equal(json.modules[0].workspace,'writing');
    await page.getByRole('button',{name:'Save and study'}).click();
    await heading(page,'Sketch a transit map');
    await page.getByRole('link',{name:'Study this course'}).click();
    await heading(page,'Label the stations');
    await page.reload();
    await heading(page,'Label the stations');
    await page.getByRole('link',{name:'Workshop',exact:true}).click();
    await page.getByRole('button',{name:'Export Sketch a transit map as JSON'}).waitFor();
    await page.getByText('Import course JSON',{exact:true}).click();
    const demoDownload = page.waitForEvent('download');
    await page.getByRole('button',{name:'Download an example'}).click();
    const demoFile = await demoDownload;
    assert.equal(demoFile.suggestedFilename(),'my-writing-course.json');
    await page.getByLabel('Open a course JSON file').setInputFiles(await demoFile.path());
    await page.getByRole('button',{name:'Preview course',exact:true}).click();
    await heading(page,'My writing course');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),390);
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
});


test('older drafts that fail validation still export unchanged', async workflow => {
  const {page,context,errors} = await fixture(workflow,{width:390,height:844});
  try {
    const sample = await loadCourse('cs450');
    const module = sample.modules.find(lesson => lesson.lab);
    const base = {...sample, id:'legacy-course',title:'Old one-case draft',modules:[module]};
    const old = structuredClone(base);
    old.modules[0].lab.tests = old.modules[0].lab.tests.slice(0,1);
    const current = {...base,id:'current-course',title:'Current draft'};
    await page.goto(origin + '/#workshop');
    await page.evaluate(drafts => localStorage.setItem('studio:imported',JSON.stringify(drafts)), [old,current]);
    await page.reload();
    await page.getByText(/draft needs an update.*expected 2–100 test cases/).waitFor();
    assert.equal(await page.getByRole('link',{name:old.title,exact:true}).count(),0);
    await page.getByRole('link',{name:current.title,exact:true}).waitFor();
    const downloaded = page.waitForEvent('download');
    await page.getByRole('button',{name:'Export original Old one-case draft as JSON'}).click();
    assert.deepEqual(JSON.parse(await readFile(await (await downloaded).path(),'utf8')),old);
    await page.getByText('Import course JSON',{exact:true}).click();
    await page.getByLabel('Or paste course JSON').fill(JSON.stringify(old));
    await page.getByRole('button',{name:'Preview course',exact:true}).click();
    await page.getByRole('status').getByText(/expected 2–100 test cases/).waitFor();
    await page.getByRole('link',{name:current.title,exact:true}).click();
    await heading(page,current.title);
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
});

test('public study stays open; account features route through self-hosting', async workflow => {
  const {page,context,errors} = await fixture(workflow,{width:390,height:844}, {
    LOCAL_DEMO: 'no', GITHUB_CLIENT_ID: 'test-id', GITHUB_CLIENT_SECRET: 'test-secret',
  });
  try {
    await page.goto(origin);
    await heading(page,'Learn Anything');
    assert.equal(await page.getByRole('link',{name:'Sign in with GitHub'}).count(),0);
    await page.getByRole('link',{name:'Calendar',exact:true}).click();
    await heading(page,'Host your own tutor');
    assert.equal(await page.getByRole('link',{name:'Sign in with GitHub'}).getAttribute('href'),'/auth/github');
    await page.getByRole('link',{name:'Keep browsing'}).click();
    await heading(page,'Browse courses');
    await page.goto(origin + '/#lesson/writing-clear-instructions/actions-in-order');
    await heading(page,'Put actions in the order they happen');
    await page.getByRole('button',{name:'Practice',exact:true}).click();
    await page.getByRole('button',{name:'Practice in another chat'}).waitFor();
    await page.getByRole('button',{name:'Ask a question',exact:true}).click();
    await heading(page,'Host your own tutor');
    await page.goto(origin + '/#lesson/writing-clear-instructions/actions-in-order');
    await page.getByRole('button',{name:'Teach back',exact:true}).click();
    await heading(page,'Host your own tutor');
    await page.goto(origin + '/#providers');
    await heading(page,'Host your own tutor');
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
});

test('Academy browser workflows', async t => {
  await t.test('study desk, catalog, and course overview', async workflow => {
    const {context, page, errors} = await fixture(workflow, {width: 1200, height: 860});
    try {
      const first = await loadCourse('cs450');
      const multigrid = await loadCourse('cs556');
      await page.goto(origin);
      await heading(page, 'Learn Anything');
      await page.getByRole('link', {name: 'Library', exact: true}).click();
      await heading(page, 'Browse courses');
      assert.equal(await page.locator('.card').count(), 7);
      await page.getByLabel('Subject', {exact:true}).selectOption('History');
      assert.equal(await page.locator('.card').count(), 1);
      await page.getByLabel('Subject', {exact:true}).selectOption('');

      const search = page.getByRole('searchbox', {name: 'Find a course or lesson'});
      await search.fill('zebra-matrix-unknown');
      await page.getByText('No matching lessons.', {exact: true}).waitFor();
      await search.fill('Arnoldi');
      await page.getByRole('link', {name: 'Arnoldi, GMRES, and restarting', exact: true}).waitFor();
      await search.clear();
      await page.getByRole('link', {name: new RegExp(multigrid.title)}).click();
      await heading(page, multigrid.title);
      assert.equal(await page.locator('ul.rows > li').count(), multigrid.modules.length);
      await page.getByRole('link', {name: multigrid.sources[0].title, exact: true}).waitFor();
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  await t.test('two-grid prediction and supplementary solutions on mobile', async workflow => {
    const {context, page, errors} = await fixture(workflow, {width: 390, height: 844});
    try {
      const course = await loadCourse('cs556');
      await page.goto(origin + '/#course/cs556');
      await heading(page, course.title);
      await page.getByRole('link', {name: 'Interactive lab'}).click();
      await heading(page, 'Two-grid error experiment', 2);
      const prediction = page.getByRole('combobox', {name: 'Which removes more squared energy?'});
      const check = page.getByRole('button', {name: 'Check prediction'});
      await prediction.selectOption('smooth');
      await check.press('Enter');
      await page.getByText('Prediction matched.', {exact: false}).waitFor();
      await page.getByRole('combobox', {name: 'Initial error', exact: true}).selectOption('coarse');
      assert.equal(await page.getByRole('table').isVisible(), false);
      await page.getByRole('combobox', {name: 'Sweeps before and after correction'}).selectOption('0');
      await prediction.selectOption('coarse');
      await check.press('Enter');
      assert.deepEqual(await page.getByRole('row', {name: 'After coarse correction'}).getByRole('cell').allTextContents(), ['0', '0', '0', '0']);
      assert.equal(await page.locator('canvas').count(), 4);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);

      await page.getByRole('link', {name: course.title, exact: true}).click();
      await page.getByRole('link', {name: 'Supplementary problems'}).click();
      const solution = page.locator('.companion-solution').first();
      assert.equal(await solution.getAttribute('open'), null);
      await solution.locator('summary').click();
      assert.notEqual(await solution.getAttribute('open'), null);
      assert.ok(await page.locator('#problems math').count() > 0);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  await t.test('guest exercise draft and isolated JavaScript practice', async workflow => {
    const {context, page, errors} = await fixture(workflow, {width: 1200, height: 860});
    try {
      const course = await loadCourse('cs556');
      const lesson = course.modules[0];
      await page.goto(origin + '/#lesson/' + course.id + '/' + lesson.id);
      await heading(page, lesson.title);
      await page.getByRole('button', {name: 'Try the problem'}).click();
      const reasoning = page.getByRole('textbox', {name: 'Your reasoning'});
      const draft = 'A small residual can hide error in a low-eigenvalue direction.';
      await reasoning.fill(draft);
      await page.getByText('Compare with the worked solution').click();
      await page.getByText(lesson.answer, {exact: true}).waitFor();
      await page.reload();
      await reasoning.waitFor();
      assert.equal(await reasoning.inputValue(), draft);

      await page.getByRole('button', {name: 'Code lab'}).click();
      const code = page.getByRole('textbox', {name: 'JavaScript'});
      assert.equal(await code.inputValue(), lesson.lab.starter);
      await code.fill('function solve() { return -1; }');
      const run = page.getByRole('button', {name: 'Run tests'});
      const results = page.locator('#results');
      await run.click();
      await results.filter({hasText: 'Retry · case 1'}).waitFor();
      await code.fill(lesson.lab.solution);
      await run.click();
      await results.filter({hasText: 'Pass · case 1'}).waitFor();
      assert.equal((await results.textContent()).match(/Pass · case/g).length, lesson.lab.tests.length);
      await page.reload();
      await code.waitFor();
      assert.equal(await code.inputValue(), lesson.lab.solution);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  await t.test('workspace selection, circuit simulation, typesetting, and saved evidence', async workflow => {
    const {context,page,errors} = await fixture(workflow,{width:390,height:844});
    try {
      await page.goto(origin + '/#lesson/digital-logic/interlock');
      await page.getByRole('button',{name:'Workspace',exact:true}).click();
      const add = page.getByRole('button',{name:'Add gate'});
      await add.click();
      let gate = page.getByRole('group',{name:'G1',exact:true});
      await gate.getByLabel('Gate',{exact:true}).selectOption('NOT');
      await gate.getByLabel('Input 1').selectOption('B');
      await add.click();
      gate = page.getByRole('group',{name:'G2',exact:true});
      await gate.getByLabel('Input 2').selectOption('A');
      await page.getByText('4 of 4 input combinations match the target.').waitFor();
      const picker = page.getByLabel('Workspace',{exact:true});
      await picker.selectOption('latex');
      await page.getByLabel('Equation source').fill(String.raw`\frac{1}{2}`);
      await page.locator('math mfrac').waitFor({state:'attached'});
      await picker.selectOption('evidence');
      await page.getByLabel('Interpretation and limits').fill('The notice establishes an intention.');
      await page.reload();
      assert.equal(await page.getByLabel('Interpretation and limits').inputValue(),'The notice establishes an intention.');
      await picker.selectOption('logic');
      await page.getByText('4 of 4 input combinations match the target.').waitFor();
      await page.getByRole('button',{name:'Remove last gate'}).click();
      await page.getByText('3 of 4 input combinations match the target.').waitFor();
      assert.deepEqual(errors,[]);
    } finally { await context.close(); }
  });

  await t.test('Workshop tools give feedback and restore practice', async workflow => {
    const {page,context,errors} = await fixture(workflow,{width:390,height:844});
    try {
      await page.goto(origin + '/#workshop');
      const picker = page.getByLabel('Workspace',{exact:true});
      await page.getByText('1/2 = 2/4',{exact:true}).waitFor();
      await page.getByLabel('First shaded').fill('2');
      await page.getByText('2/2 > 2/4',{exact:true}).waitFor();
      await picker.selectOption('inheritance');
      await page.getByLabel('Parent 2').selectOption('yy');
      await page.getByText('Expected yellow: 50%. Expected green: 50%.').waitFor();
      await picker.selectOption('statistics');
      await page.getByLabel('Observations, separated by spaces or commas').fill('1 2 3 10');
      await page.getByText(/Mean 4 · Median 2.5/).waitFor();
      await picker.selectOption('palette');
      await page.getByLabel('Red',{exact:true}).fill('255');
      await page.getByText(/#FF6060/).waitFor();
      await picker.selectOption('rhythm');
      await page.getByRole('button',{name:'1 and',exact:true}).click();
      await page.reload();
      assert.equal(await page.getByRole('button',{name:'1 and',exact:true}).getAttribute('aria-pressed'),'true');
      assert.deepEqual(errors,[]);
    } finally { await context.close(); }
  });

  await t.test('subject library renders every tool and saves lesson-specific input', async workflow => {
    const {page,context,errors} = await fixture(workflow,{width:390,height:844});
    try {
      await page.goto(origin + '/#lesson/reading-primary-sources/observation');
      await page.getByRole('button',{name:'Workspace',exact:true}).click();
      const picker=page.getByLabel('Workspace',{exact:true});
      const choices=await picker.locator('option').evaluateAll(options=>options.map(o=>[o.value,o.textContent]));
      assert.equal(choices.length,31);
      for(const [id,title] of choices) {
        await picker.selectOption(id);
        await heading(page,title,3);
      }
      await picker.selectOption('arrays');
      await page.getByLabel('Rows',{exact:true}).fill('7');
      assert.equal(await page.locator('.dot-array span').count(),28);
      await picker.selectOption('probability');
      assert.equal(await page.locator('meter').count(),11);
      await picker.selectOption('timeline');
      await page.getByLabel('Events',{exact:true}).fill('20 | Second event\n-10 | First event');
      await page.getByText('10 BCE — First event',{exact:true}).waitFor();
      await picker.selectOption('concordance');
      await page.getByText('2 matching occurrences.').waitFor();
      await picker.selectOption('recall');
      await page.getByRole('button',{name:'Reveal answer'}).click();
      await page.getByText('hello',{exact:true}).waitFor();
      await page.reload();
      await page.getByText('hello',{exact:true}).waitFor();
      await picker.selectOption('arrays');
      assert.equal(await page.locator('.dot-array span').count(),28);
      assert.deepEqual(errors,[]);
    } finally { await context.close(); }
  });

  await t.test('signed-in draft, persisted plan, and calendar feed', async workflow => {
    const {context, page, errors} = await fixture(workflow, {width: 1200, height: 860});
    try {
      const course = await loadCourse('cs556');
      const lesson = course.modules[0];
      await page.goto(origin);
      await signIn(page);
      await page.goto(origin + '/#lesson/' + course.id + '/' + lesson.id);
      await page.getByRole('button', {name: 'Practice', exact: true}).click();
      const reasoning = page.getByRole('textbox', {name: 'Your reasoning'});
      const draft = 'Ordinary CG needs a symmetric positive definite operator.';
      await reasoning.fill(draft);
      await page.getByText('Saved to your account', {exact: true}).waitFor();
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await reasoning.waitFor();
      assert.equal(await reasoning.inputValue(), draft);

      await page.goto(origin + '/#plan/cs556');
      await heading(page, 'Your study target');
      const start = page.getByLabel('Start date');
      const finish = page.getByLabel('Finish by');
      await start.fill('2031-01-04');
      await finish.fill('2031-02-01');
      await page.getByRole('button', {name: 'Save study plan'}).click();
      await heading(page, 'Study dates', 2);
      const dates = page.locator('#deadlines li');
      assert.equal(await dates.count(), course.modules.length);
      assert.match(await dates.first().textContent(), /2031-01-04/);
      assert.match(await dates.last().textContent(), /2031-02-01/);

      const feedUrl = await page.getByLabel('Private subscription URL').inputValue();
      const feed = await page.evaluate(async url => {
        const response = await fetch(url);
        return {type: response.headers.get('content-type'), body: await response.text()};
      }, feedUrl);
      assert.match(feed.type, /^text\/calendar/);
      assert.equal((feed.body.match(/BEGIN:VEVENT/g) || []).length, course.modules.length);
      assert.match(feed.body, /DTSTART;VALUE=DATE:20310104/);
      assert.match(feed.body, /DTSTART;VALUE=DATE:20310201/);

      await page.reload();
      await heading(page, 'Study dates', 2);
      assert.equal(await start.inputValue(), '2031-01-04');
      assert.equal(await finish.inputValue(), '2031-02-01');
      assert.equal(await page.getByLabel('Private subscription URL').inputValue(), feedUrl);
      await page.getByRole('button', {name: 'Sign out'}).click();
      await page.getByRole('link', {name: 'Local sign-in'}).waitFor();
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });
});
