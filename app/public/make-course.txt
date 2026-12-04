---
name: make-course
description: Draft a Learn Anything course from verified public sources and prepare it for a contribution review.
---

Read docs/CONTRIBUTING.md and one published course before generating a draft. Use the filename and ID for stable public links. If the requested course already exists, preserve those links and edit the affected modules.

1. Record the audience, prerequisites, and target skills. Select a public syllabus or primary reference for each topic. Open every source, verify the precise passage or section, and track it in the draft notes. If browsing is unavailable, request the relevant excerpts or report the source checks as pending. Write original explanations, examples, and exercises.
2. For each module, specify what a learner will demonstrate, then write a compact reading, worked example, practice question, reference answer, teach-back prompt, and observable rubric criteria. State assumptions, units, and edge behavior when they affect the result. Keep estimates honest and use accessible explanations for graphical concepts. Give a chart or diagram a text explanation and provide exact values as text or a table when those values matter.
3. For each coding lab, state the complete `solve` contract in the prompt. Give a starter with that signature and a finite scalar number as the result type. Compute each expected value independently of the reference implementation, using an analytic result, hand calculation, or a separate trusted check. Include ordinary and boundary inputs and at least one case that distinguishes a natural but incorrect implementation. Record which incorrect implementation each adversarial case targets.
4. Save the JSON under `app/public/courses/<id>.json`. Run the static validator, inspect the rendered course, and use the review-course workflow. Keep the original source citations and any unanswered checks in the PR description.

## Copy into a web chat

Give the assistant a subject. It should infer scope, audience and a sensible sequence unless you specify them. If the chat cannot open web pages, paste public source excerpts with their titles and URLs before asking for the course.

```text
Draft a course for Learn Anything.

Subject: [any subject]
Choose the title, code, prerequisites, course outline, sources, and pacing. Include coding exercises only where they help teach this subject.

Use original explanations and exercises. Ground each module in a source you
have checked, and include the exact section in the reading or verification
notes. State which checks remain pending if you cannot access a source. Use
plain, readable notation and explain any graph, table, or diagram in words.
For each lab, independently derive expected values and include a test that
detects a plausible wrong algorithm. Report the targeted mistake and the
expected-value derivation in a short note outside the JSON. State any
assumptions that affect the result, including valid inputs and units.

Return a JSON object in a fenced block with these fields:
  id (lowercase kebab-case and matches filename), title, code, subject (a broad discipline), summary,
  sources (array of {title, url}, using public HTTPS URLs),
  modules (array of module objects).

Each module has id (unique lowercase kebab-case), title, minutes (positive
integer), objectives (list of strings), reading, example, question, answer,
teach (teach-back prompt), rubric (list of observable criteria), source
(exact title or URL from sources), and optionally lab. Set workspace to writing, evidence, latex, logic, fractions, inheritance, statistics, palette, rhythm, placevalue, arrays, balance, triangles, probability, slope, motion, lever, waves, density, ecology, quadrat, mapscale, demography, breakeven, tempo, frames, pixels, timeline, concordance, recall, or argument to select the starting tool. Learners can switch tools. A two-input logic exercise may set logicTarget to four binary digits ordered by AB = 00, 01, 10, 11.

Each lab has prompt, starter, tests, and solution. Starter and solution are
JavaScript strings declaring function solve(...). Use pure and deterministic
code, with no imports, network, filesystem, or timers. Specify the argument
order and a finite number return value. Each test is an object with args
(an array of positional JSON values) and expected (a finite number).
Return valid JSON with escaped newlines in JavaScript strings. Put the
verification notes after the JSON block.
```

Copy the JSON contents into the named course file. Include the review notes with the contribution and follow docs/CONTRIBUTING.md.
