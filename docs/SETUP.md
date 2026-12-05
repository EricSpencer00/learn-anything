# Learn Anything

Learn Anything supports courses in any subject. The included numerical courses illustrate optional interactive exercises. Run the commands below from the repository’s `app/` directory.

## Start studying

On macOS double-click **app/Launch-Studio.command**. On any machine with Node 24.12 or newer, run the following from this directory. The app has zero runtime npm dependencies.

```sh
node --env-file-if-exists=.env server.mjs
```

Open the printed localhost URL and select **Local sign-in**. The first lesson, practice problems, browser grading, simulations, calendars, and SQLite progress work immediately. Choose **Practice in another chat** for a ready-to-paste tutoring packet. An API tutor and verified teach-back grades require model configuration. Local sign-in only runs when the server binds to loopback with a loopback public URL. For remote access use an authenticated host.

| Pilot | Lessons | Interactive experiment |
| --- | ---: | --- |
| CS 450 · Numerical Analysis | 14 | Floating-point cancellation and measurement sensitivity |
| CS 555 · Numerical Methods for PDEs | 13 | Heat-equation mode stability and timestep selection |
| CS 556 · Iterative & Multigrid Methods | 13 | Smoothing and coarse-grid correction |
| CS 598 PA · High-Performance Parallel Computing | 13 | Predicting communication costs and strong scaling |

Each of the 53 lessons includes a seeded retrieval exercise. A correct response lengthens its review interval, and a missed answer brings it back sooner. Due reviews appear on the study desk.

In **Calendar**, choose the course and goal date. The app distributes lesson targets by estimated effort and calculates the weekly load. Subscribe once per course with Google Calendar or another calendar client. A subscribed calendar follows subsequent deadline changes on the client's refresh schedule. An imported ICS is a snapshot. Feed URLs grant read access to the course schedule. Each link takes you back to its lesson. Your accountability grade averages best scores on due lessons, counting unassessed work as zero. The 80% mastery threshold also requires both examiners to agree on the rubric.

## Public and account-only features

Guests can read, practice, use local workspaces, and create or import courses. Account-only tools check the tutor’s session cookie. If you’re signed out, they open the self-hosting guide instead of starting a GitHub authorization flow automatically. A configured host offers a plain GitHub sign-in link on that page.

## Deploy your own Cloudflare studio

Give this README to a coding agent with web access. Tell it your Cloudflare zone, intended hostname, allowed GitHub login, desired model provider and monthly ceiling. It can validate content, set up the database, deploy, and test the site. Enter credentials at the provider's secret prompt. Use a hostname you control and an allowlist of your own GitHub logins.

1. Use an active Cloudflare zone, a **Workers Free** account and Wrangler 4 authenticated to that account. This deployment uses one Worker with static assets and one D1 database. No GitHub Actions workflow is required. Avoid enabling paid products. Static lessons run without inference charges. Provider usage, SMS delivery and optional runner compute have separate costs. [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)
2. Validate the project and publish the initial public course library. Replace the hostname and allowlist when deploying a fork. The script looks up or creates the D1 database, writes an ignored config, applies idempotent migrations and deploys the custom domain. It preserves existing local settings on subsequent runs. For a workers.dev deployment omit `TUTOR_DOMAIN`. The initial public course library can be browsed while sign-in is being configured.

   ```sh
   node scripts/validate.mjs
   node --test tests/*.test.mjs
   TUTOR_DOMAIN=tutor.example.org GITHUB_ALLOWLIST=YOUR_GITHUB_LOGIN node scripts/cloudflare.mjs
   ```

3. Create a GitHub OAuth app in the hosting account with homepage `https://tutor.example.org` and callback `https://tutor.example.org/auth/callback/github`. Replace that hostname for forks. Configure the client ID and secret with `wrangler secret put GITHUB_CLIENT_ID` and `wrangler secret put GITHUB_CLIENT_SECRET`. Set `GITHUB_ALLOWLIST` to the GitHub logins allowed to join; if it is unset or empty, no GitHub account can sign in. This includes Pages deployments, where you set it in the dashboard. Sign in and confirm that the study desk displays your GitHub login. The app stores the immutable numeric GitHub account ID as the owner of your work. OAuth asks for identity only. Private grading uses a separate repository-scoped credential. [GitHub OAuth application settings](https://github.com/settings/developers)
4. Set up **[tutors and private CI](INTEGRATIONS.md)**. The guide covers Claude credits, OpenRouter, provider inventory, local models, independent examiners, Docker grading and signed push events. Choose the tutor and examiner model IDs explicitly. An AI coaching request sends the lesson and recent conversation to the provider. A typed exam includes a follow-up and two independent reviews. Browser labs give immediate deterministic practice feedback.
5. Save a draft on the deployed site, sign in from a second device, resume the draft, take an exam, subscribe to the calendar, then submit a commit. The host owns billing and secret management. Review course changes before publishing.

### Publish from the Cloudflare dashboard

Run `python3 scripts/pages-bundle.py` from this directory using an installed Wrangler. Upload the generated `.pages-build/learn-anything-pages.zip` to a Pages direct-upload deployment. Verify that the upload list includes **index.html** and **_worker.js**. Bind the D1 database to **DB**, execute the three SQL migrations in its D1 console, and put the OAuth and AI settings in the production environment. Deploy the bundle again after changing Pages bindings or variables. Under **Custom domains**, associate the hostname with this Pages project. The Pages bundle routes only API, authentication, and calendar feed requests through Functions. Assets and course content use static delivery.

### Additional sign-in choices

Configure a hosted identity broker with a confidential authorization-code client, PKCE S256, a UserInfo endpoint, and client-secret-post token authentication. Register `https://YOUR-HOST/auth/callback/broker` as its exact redirect URI. Set `OIDC_AUTHORIZE_URL`, `OIDC_TOKEN_URL`, `OIDC_USERINFO_URL`, `OIDC_CLIENT_ID` and `OIDC_ALLOWLIST` (comma-separated subject IDs, or an explicit `*` for open enrollment). Store `OIDC_CLIENT_SECRET` as a secret. The app fetches identity from the configured UserInfo endpoint with the exchanged access token. Treat the broker and subject namespace as part of the persistent account configuration.

Select Google, Facebook, X, Telegram or phone sign-in in a broker that supports the chosen connection. A phone flow also needs its SMS delivery account. Each provider may require its own app registration. Keep enrollment limited if your API keys fund inference. [Logto connector directory](https://docs.logto.io/connectors) · [X connector](https://docs.logto.io/integrations/x)

### Self-host on a Linux or Oracle VM

Install Node 24.12+, copy this directory to your application directory, and point HTTPS at the server through an existing reverse proxy. A typical environment uses `BIND_HOST=127.0.0.1`, `PORT=8787`, `PUBLIC_ORIGIN=https://YOUR-HOST`, `LOCAL_DEMO=no` and `SQLITE_PATH=/var/lib/numerical-studio/studio.sqlite`. Forward the original Host header from the proxy. Configure the same provider and OAuth settings in a private environment file. Restrict its permissions to the service owner. Run `node --env-file=.env server.mjs` under your service manager with restart-on-failure. SQLite uses WAL. Use SQLite's backup API or a consistent filesystem snapshot to back it up. VM allocation and pricing depend on your own account.

## Create and contribute a course

Open **Workshop** for the copyable authoring prompt. Give a chat assistant a course name, audience and source material. The authoring workflow handles the outline, objectives, examples, original problems, rubrics, labs and source mapping. Paste or upload the course JSON in Workshop to study the draft immediately on this device. Reviewed, published courses get account synchronization, exams and deadlines. [Authoring workflow](../skills/make-course/SKILL.md) · [Independent verification](../skills/review-course/SKILL.md) · [Pull request instructions](CONTRIBUTING.md)

## Verification

```sh
node scripts/validate.mjs
node scripts/validate.mjs --review-trusted
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -p 'test_*.py'
```

Trusted review executes audited reference code and checks that each pilot lab rejects an intentionally wrong algorithm. Use static validation for new, unreviewed course PRs. Browser integration tests in `tests/browser.mjs` use Playwright with Chromium, the real Worker handler and an isolated SQLite database. The exam timer and submission lock enforce timing on the server. This is a personal study system with open references, typed follow-ups and no surveillance. It provides a model-reviewed study grade.

Framework code uses the [MIT license](../LICENSE). Original curriculum uses [CC BY 4.0](CONTENT-LICENSE.md).
