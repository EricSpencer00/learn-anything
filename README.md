# Learn Anything

An open-source learning platform for any subject. Choose a course, practice what you learn, and explain it in your own words. Your study desk remembers where you stopped and schedules lessons around your goal date.

**[Open the study desk](https://tutor.ericspencer.us/) · [Browse courses](https://tutor.ericspencer.us/#catalog) · [Create a course](https://tutor.ericspencer.us/#workshop)**

## Start locally

With Node 24.12 or later, run the following from this repository. The local app and its SQLite database have no runtime npm dependencies.

```sh
cd app
npm start
```

Open the URL printed in your terminal. No account, API key, or npm install is needed for local reading and practice.

Explore 31 learning tools in **Workshop → Learning tools** or open **Workspace** inside any lesson. The subject menu includes fraction and geometry manipulatives, physical and ecological models, geography, economics, music, animation, language study, and historical analysis.

## Bring a subject

Open **Workshop → Write a course** to build lessons by hand, study them immediately, and download a reusable JSON file. No AI required. You can also import a trusted course file, start from the downloadable example, or use the optional [AI authoring prompt](skills/make-course/SKILL.md). Draft courses and guest notes stay in the current browser; export a course before switching devices. The JSON export contains course material, not notes or grades.

Try **Writing clear instructions**, **Reading primary sources**, or **Digital logic** to see how the same lesson structure works outside the four original numerical computing courses. The catalog is a set of examples, not a complete curriculum.

To publish a new course in your fork or contribute it upstream, see [Contribute a course](docs/CONTRIBUTING.md). Run `npm run check` and `npm test` from `app/` for content validation and app tests.

## Host your own

Follow the [setup guide](docs/SETUP.md) for Cloudflare or a Linux server. The [integration guide](docs/INTEGRATIONS.md) covers model providers, GitHub submissions, and grading. Framework code uses [MIT](LICENSE). Original course material uses [CC BY 4.0](docs/CONTENT-LICENSE.md).
