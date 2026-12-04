# Tutoring, assessment and private-repository grading

The academy's reading and browser exercises work before any external integration is configured. The owner enables AI by selecting models and storing provider credentials on the Worker. Private CI uses an operator-controlled runner with Docker and Python 3.10+. It consumes local compute and makes outbound HTTPS requests. It requires no inbound runner port or GitHub Actions minutes.

## Enable a tutor and independent examiner

From the academy project directory, use Wrangler's interactive secret prompt, for example `wrangler secret put OPENROUTER_API_KEY`. Keep provider keys out of browser code, Git, lesson files and learner conversations. A coach request sends the lesson, learner's message and recent conversation to the tutor provider. The timed exam first sends the initial response to the tutor model to select a targeted follow-up question. The final assessment then sends the exam evidence to both models independently. Check both providers' data policies before enabling them for other users.

Access terms reviewed December 4, 2026. A configured key, a successful catalog check, and an actual chat request verify different things. The academy records catalog availability and check time. Account eligibility and inference success require a live account.

| Provider ID | Worker secret | Access | Setup and current terms |
| --- | --- | --- | --- |
| openrouter | OPENROUTER_API_KEY | free tier | Certain :free models have rate-limited free inference. Paid models use credits. [OpenRouter](https://openrouter.ai/settings/keys) · [Terms](https://openrouter.ai/collections/free-models/) |
| anthropic | ANTHROPIC_API_KEY | paid | Claude API input and output tokens are metered. [Anthropic](https://platform.claude.com/settings/keys) · [Terms](https://platform.claude.com/docs/en/about-claude/pricing) |
| openai | OPENAI_API_KEY | paid | API usage is billed separately from ChatGPT subscriptions. [OpenAI](https://platform.openai.com/api-keys) · [Terms](https://openai.com/api/pricing/) |
| groq | GROQ_API_KEY | free tier | Free plan limits vary by model, tokens and request window. [Groq](https://console.groq.com/keys) · [Terms](https://console.groq.com/docs/rate-limits) |
| gemini | GEMINI_API_KEY | free tier | Selected models have a free tier. Check regional eligibility and data terms. [Google Gemini](https://aistudio.google.com/apikey) · [Terms](https://ai.google.dev/gemini-api/docs/pricing) |
| mistral | MISTRAL_API_KEY | paid | API access requires an API allowance or prepaid pay-as-you-go. [Mistral](https://console.mistral.ai) · [Terms](https://docs.mistral.ai/admin/billing-usage) |
| together | TOGETHER_API_KEY | paid | Together requires an initial credit purchase before API access. [Together AI](https://api.together.ai) · [Terms](https://docs.together.ai/docs/billing-credits) |
| fireworks | FIREWORKS_API_KEY | paid | Serverless inference draws down prepaid credits. [Fireworks AI](https://app.fireworks.ai) · [Terms](https://fireworks.ai/pricing) |
| cerebras | CEREBRAS_API_KEY | unknown | Check the current console for account-specific evaluation access and production terms. [Cerebras](https://cloud.cerebras.ai) · [Terms](https://www.cerebras.ai/pricing) |
| deepseek | DEEPSEEK_API_KEY | paid | Model-specific input, cache and output token rates apply. [DeepSeek](https://platform.deepseek.com) · [Terms](https://api-docs.deepseek.com/quick_start/pricing/) |
| xai | XAI_API_KEY | paid | API inference is metered by model and region. [xAI](https://console.x.ai) · [Terms](https://docs.x.ai/developers/pricing) |
| huggingface | HF_TOKEN | credits | A monthly account credit applies to routed requests. Check the balance and overage settings. [Hugging Face Inference Providers](https://huggingface.co/settings/tokens) · [Terms](https://huggingface.co/docs/inference-providers/pricing) |
| nvidia | NVIDIA_API_KEY | unknown | Check hosted evaluation eligibility and limits in the model card and key console. [NVIDIA API Catalog](https://build.nvidia.com) · [Terms](https://docs.nvidia.com/nemo/datadesigner/concepts/models/default-model-settings) |
| sambanova | SAMBANOVA_API_KEY | free tier | A free exploration plan is offered alongside developer plans. [SambaNova Cloud](https://cloud.sambanova.ai) · [Terms](https://cloud.sambanova.ai/plans) |
| cohere | COHERE_API_KEY | trial | Evaluation keys are rate-limited. Production access has separate terms. [Cohere](https://dashboard.cohere.com) · [Terms](https://docs.cohere.com/docs/rate-limits) |
| moonshot | MOONSHOT_API_KEY | paid | Inference is metered by model. Cache pricing depends on the model series. [Kimi (Moonshot AI)](https://platform.kimi.ai) · [Terms](https://platform.kimi.ai/docs/pricing/chat) |
| local | None | local | Self-hosted loopback only. No service key or hosted inference fee. Hardware costs apply. [Local Ollama](https://docs.ollama.com/api/openai-compatibility) · [Terms](https://docs.ollama.com/api/openai-compatibility) |
| custom | CUSTOM_API_KEY | unknown | The operator sets the endpoint, credentials and pricing.  |

Local development can use Ollama on the same host as the Worker development runtime. Start Ollama, pull two distinct chat models, set `ENABLE_LOCAL_LLM=true`, choose provider `local`, and enter the locally installed model tags. This adapter connects only to `http://127.0.0.1:11434/v1` without an Authorization header. A deployed Cloudflare Worker cannot reach Ollama on your personal computer.

For a custom service, set `CUSTOM_BASE_URL` to its full API prefix, for example `https://inference.example.org/v1`. Register it only if you trust the service to receive the custom credential and learner answers.

1. In the authenticated academy, request `POST /api/providers/refresh` from the same origin. The response contains a fresh model inventory for each configured provider. A listing includes model IDs for other modalities. Select two distinct, fixed, instruction-following text model IDs with chat support. An API key can see a model yet lack inference access.
2. Set Worker variables `TUTOR_PROVIDER`, `TUTOR_MODEL`, `GRADER_PROVIDER` and `GRADER_MODEL`. Both roles can use one provider with different models. Choose different model families for independent judgment. Selecting model IDs is an explicit deployment change. Refreshing the catalog never switches a model or enables billing.
3. Send a coaching question. Check that the reply addresses the lesson. Start a timed exam and answer its specific prompt with reasoning, a worked example and a check. Answer the examiner’s follow-up before submitting for credit. The tutor selects an instructor-authored question based on the first answer. The two assessors each score three dimensions, quote evidence from the submission and return feedback. Mastery requires at least 80/100 from each and at least 3/4 on every dimension. This is a model judgment and can be wrong.
4. On 429, inspect the academy's daily allowance and provider quota. On 503, check credentials, model availability, structured-output quality and endpoint compatibility. Rerun model discovery if a model was retired. Set `DAILY_AI_REQUESTS` to control per-owner daily operations. A completed exam makes three inference requests, one follow-up selection and two independent reviews.

For a zero-dollar configuration, keep Workers and D1 on their Free plans and choose **two explicitly free model IDs** from the live OpenRouter catalog, each ending in `:free`. Use a capped key, leave auto-top-up disabled and confirm the selected models' pricing before enabling them. Free model availability and quotas change. Anthropic and OpenAI API access can incur charges independently of consumer chat subscriptions. Paid Workers plans, optional services, runner hardware and electricity have their own costs. [OpenRouter free models](https://openrouter.ai/collections/free-models/) · [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)

## Register a private coding assignment

The included CS 450 exercise grades a Python port of the first browser lab. Read one JSON array `[x]` from stdin and print the numeric value of √(1+x) − 1 as JSON. Submit one standard-library Python source file at `assignments/cs450/error-floating-point.py`. The fixture includes cancellation-sensitive inputs. Keep additional instructor cases in a private directory on the runner.

1. Apply `ci.sql` to the same D1 database bound as `DB`, for example `wrangler d1 execute DB --remote --file=ci.sql`. Generate a random 32-byte shared secret in your password manager and store it as `CI_GRADER_SECRET` on the Worker and in the runner's secret store.
2. Obtain the authenticated owner's exact `user.owner` from `GET /api/me`. Add the private repository and assignment to the Worker variable `CI_REPOSITORIES_JSON`. Use lowercase repository names. For example:

   ```json
   {"your-account/private-numerics":{"owner":"github:12345","assignments":["cs450/error-floating-point"]}}
   ```

3. Create a fine-grained GitHub token with **Contents: read** for only the registered private repository. Set it as `GITHUB_READ_TOKEN` on the runner. Set `ACADEMY_URL` to the academy's HTTPS origin. The Worker never needs the GitHub repository token. [Fine-grained tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)
4. Copy `examples/private-ci/profiles.json` to an operator-controlled directory outside learner repositories. Replace the example repository name with the registered lowercase name. The assignment key, file path and test cases belong to the instructor. Each case specifies a JSON input and expected output, and may set `rtol` and `atol`. Nested lists and objects are compared recursively. To add another assignment, register its real course/module ID in both places and define its entrypoint and cases.
5. Use a dedicated runner with a maintained Docker engine and a trusted Python image. Pull the approved image once, resolve its repository digest and export it as `CI_PYTHON_IMAGE`. An example preparation and fixture check follows.

   ```sh
   docker pull python:3.12-slim
   export CI_PYTHON_IMAGE="$(docker image inspect --format '{{index .RepoDigests 0}}' python:3.12-slim)"
   python3 scripts/grade_private.py examples/private-ci/profiles.json \
     --self-check examples/private-ci/reference.py --assignment cs450/error-floating-point
   ```

   All eight results should be true. Cases run in fresh, memory-limited, read-only containers with networking disabled. The only mounted file is the submitted source. The host retains the expected answers, GitHub token, Docker control socket and signing secret.
6. Commit the learner's solution in the registered private repository and submit its full 40-character commit SHA from the academy. Run the command below once per queue poll. A local scheduler can invoke it every five minutes using the same runner environment.

   ```sh
   python3 scripts/grade_private.py /opt/academy/private/profiles.json
   ```

   The runner checks repository privacy, verifies the exact commit and fetches the assigned source blob at that SHA. It compares each process's stdout to instructor answers and signs the result on the host. Choose **Check submissions** in the lesson to see its abbreviated SHA, status and numeric score. The full SHA and case-count feedback are available in the authenticated submissions API. CI scores are separate from the conversational exam record. A missing entrypoint earns zero. Unavailable GitHub credentials or runner infrastructure require operator attention. After a runner interruption, its 15-minute lease expires and another poll can reclaim the submission.

## Automatically queue assignments on a GitHub push

Manual SHA submissions work without a webhook. To queue on push, add a `push` mapping inside the repository's existing `CI_REPOSITORIES_JSON` entry. Obtain the permanent numeric repository ID from the repository's GitHub API metadata. For example:

```json
{
  "your-account/private-numerics": {
    "owner": "github:12345",
    "assignments": ["cs450/error-floating-point"],
    "push": {
      "repositoryId": "987654321",
      "ref": "refs/heads/main",
      "paths": {"cs450/error-floating-point": "assignments/cs450/error-floating-point.py"}
    }
  }
}
```

Create a separate random secret, store it as `GITHUB_WEBHOOK_SECRET` on the Worker, then use that same value in the private repository's webhook settings. Set the payload URL to your academy origin plus `/api/ci/github-push`, select `application/json`, enable SSL verification and subscribe to push events. The initial signed ping should receive HTTP 200. [GitHub webhook setup](https://docs.github.com/en/webhooks/using-webhooks/creating-webhooks) · [Signature verification](https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries)

Push a change to the exact registered path on the registered branch. The Worker verifies the signature over the original bytes, checks the immutable repository ID, privacy and branch, and queues the push's final SHA for the registered owner. The regular runner must still poll, execute and attest to the grade. Paths are case-sensitive and literal. An unrelated push queues zero jobs. Redelivering a push or manually submitting the same SHA reuses the existing submission. If a webhook exceeds 2 MB or reaches GitHub's 2,048-commit payload boundary, submit the final SHA manually from the lesson. Use a manual submission also when a ref-only update contains no changed-file list. Revoke automatic enrollment by removing `push` and disabling the repository webhook.

## Interface for another CI service

| Endpoint | Identity | Contract |
| --- | --- | --- |
| POST /api/ci/submissions | Signed-in learner, same origin | JSON fields course, module, repo, sha. Repeating the same submission returns its record. |
| GET /api/ci/submissions | Signed-in learner | Up to 100 recent rows for this owner. |
| POST /api/ci/next | Bearer CI_GRADER_SECRET | Receives a leased job or null. Save id, lease, repo, sha, course and module. |
| POST /api/ci/callback | HMAC-SHA256 | Send those six fields, integer score 0–100 and textual feedback. Set X-CI-Time to Unix seconds and X-CI-Signature to lowercase hex HMAC of timestamp, a period and the exact UTF-8 JSON body, keyed by CI_GRADER_SECRET. |

A callback must arrive inside the lease and within five minutes of its signing time. A retry of an already accepted, identical result succeeds. Changed results, old leases and other commits are rejected. The protected signer belongs outside all learner-controlled build steps. A GitHub push webhook alone cannot attest to test results.

## Weekly model discovery

Apply `providers.sql` to the academy D1 database before opening the provider screen. The initial screen shows the access terms and date reviewed for all providers. **Refresh** queries the public OpenRouter inventory without credentials, and queries the inventories of providers the operator configured. For OpenRouter, the response includes a `freeModels` list limited to `:free` entries advertising zero input and output token prices. The inventory is cached per provider, with a last-check time, last successful check and newly seen IDs since the prior successful inventory. A failed refresh preserves the last successful model list and displays the error. A listing can contain non-chat models, and a successful catalog check cannot establish permission to run inference.

To opt into weekly discovery on Cloudflare, set the Worker variable `PROVIDER_WEEKLY_REFRESH` to `true`, add a Cron Trigger with the UTC expression `0 5 * * SUN`, and deploy the Worker including its scheduled handler. This updates the model inventory each Sunday at 05:00 UTC. It makes no inference calls, buys no credits and does not select models. Remove the trigger or disable the variable to stop. Official provider terms in the setup table need a human review when pricing changes. [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
