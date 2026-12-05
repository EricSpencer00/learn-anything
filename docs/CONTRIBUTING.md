# Contribute a course

Courses are JSON files in `app/public/courses/`. Open an issue or draft pull request with the course code, intended audience, prerequisites, and public sources if you want feedback on scope. Use the [web-chat authoring prompt](../skills/make-course/SKILL.md) to generate a first draft or edit an existing course directly.

## Course files

The filename is `<course-id>.json` and the ID is a lowercase slug. Add that ID as a string to the end of `app/public/catalog.json` so the new course appears in the library. The static validator checks that every course file has a catalog entry and every catalog ID resolves to a course file. Use stable, unique module IDs within each course. Follow the structure below and use the [writing course](../app/public/courses/writing-clear-instructions.json) as a small example. For simple courses, use **Workshop → Write a course** and download its JSON. The editor supports one reference per course; add other references or code labs directly in JSON. AI is optional.

| Level | Fields |
| --- | --- |
| Course | `id`, `title`, `code`, `summary`, `sources`, `modules` |
| Source | `title`, public HTTPS `url` |
| Module | `id`, `title`, positive integer `minutes`, `objectives`, `reading`, `example`, `question`, `answer`, `teach`, `rubric`, `source` |
| Optional lab | `prompt`, `starter`, `tests`, `solution` |
| Lab test | `args` as positional JSON values in an array, finite numeric `expected` |

Objectives and rubric criteria are lists of strings. A module’s `source` must match a source title or URL declared by its course. Check the cited section before submitting and write original readings and problems. Give each example enough intermediate reasoning to reproduce the result. Describe graphs or diagrams in text and include exact values in text or tables when the learner needs them.

An optional `app/public/courses/<course-id>/companion.md` can hold supplementary problems. Use Markdown headings, lists, HTTPS links, tables, and fenced code. Inline math uses single dollar delimiters and display math uses double dollars. The reader supports basic formulas, fractions, roots, scripts, and bracketed matrices. Start solutions with a `Worked solution` heading or a bold `**Worked solution.**` label to make them collapsible. Preview new notation in the app before submitting it.

## Labs and checks

State argument types, valid input range, result units, and any boundary conventions. Starter and reference code both declare `function solve(...)`. Keep the function deterministic and independent of browser APIs, dependencies, and external state. Give the learner useful cases spanning ordinary inputs, edge cases, and common implementation mistakes. Derive the expected values independently and include the derivations and targeted mistakes in the PR description. Grading allows a relative error up to 10⁻⁷ for nonzero targets and an absolute error up to 10⁻¹² for zero targets.

From the `app` directory, run the static check using the project's supported Node version.

```sh
node scripts/validate.mjs
```

The Workshop and static check enforce the same structural rules, including 1–200 lessons and 2–100 test cases for an optional lab. The static check reads course JSON and never executes code in a lab. For an unfamiliar PR, use the validator from a trusted revision with copies of the PR’s course JSON. Review the contributor’s changes before launching a preview or running course JavaScript. Avoid running PR code with credentials, private data, or network access.

After inspecting the course references and the mutant sources, run the trusted check and preview the course following the project README.

```sh
node scripts/validate.mjs --review-trusted
```

Trusted review runs every lab reference against its tests and checks the deliberately incorrect pilot implementations in `scripts/mutants.mjs`. Each mutant must complete and return a wrong result on at least one case. The time limit helps catch accidental infinite loops. Use this command only on trusted code. It does not provide a security boundary.

## Pull requests

- Include the course files and catalog entry. Update the pilot mutant checks if you change an affected exercise or replace its test cases.
- Include verified URLs and sections, expected-value derivations, and which cases detect each common mistake.
- Report the validator results and preview checks, including a correct and incorrect lab attempt, keyboard navigation, and readability on narrow screens.
- List any unresolved verification in the PR. Reviewers can use the [course review checklist](../skills/review-course/SKILL.md).
