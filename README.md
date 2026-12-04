# Learn Anything

An open-source learning platform for any subject. Choose a course, practice what you learn, and explain it in your own words. Your study desk remembers where you stopped and schedules lessons around your goal date.

**[Open the study desk](https://tutor.ericspencer.us/) · [Browse courses](https://tutor.ericspencer.us/#catalog) · [Create a course](https://tutor.ericspencer.us/#workshop)**

## Start locally

With Node 24.12 or later, run the following from this repository. The local app and its SQLite database have no runtime npm dependencies.

```sh
cd app
node --env-file-if-exists=.env server.mjs
```

Explore 31 learning tools in **Workshop → Learning tools** or open **Workspace** inside any lesson. The subject menu includes fraction and geometry manipulatives, physical and ecological models, geography, economics, music, animation, language study, and historical analysis.

## Bring a subject

Give the [course authoring prompt](skills/make-course/SKILL.md) and a topic to a coding agent or chat assistant. It can build a course from sources, examples, practice questions, and teach-back rubrics. Import its JSON in Workshop, or [submit a course](docs/CONTRIBUTING.md) for everyone to use. Courses can add coding labs, simulations, and supplementary readings when they fit the subject.

History and digital logic workshops demonstrate source analysis, writing, and circuit construction. Each lesson can also open a LaTeX editor with a typeset preview. The four original pilot courses are Numerical Analysis, Numerical Methods for PDEs, Iterative & Multigrid Methods, and High-Performance Parallel Computing.

## Host your own

Follow the [setup guide](docs/SETUP.md) for Cloudflare or a Linux server. The [integration guide](docs/INTEGRATIONS.md) covers model providers, GitHub submissions, and grading. Framework code uses [MIT](LICENSE). Original course material uses [CC BY 4.0](docs/CONTENT-LICENSE.md).
