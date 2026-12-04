---
name: configure-providers
description: Configure or refresh the Numerical Mastery academy tutor and independent exam models, add an OpenAI-compatible endpoint, or diagnose a retired model or provider quota error.
---

Read the provider section of ../../docs/INTEGRATIONS.md. Identify the operator's requested provider, maximum spend and whether they need coaching or exam grading. For a zero-spend requirement, verify current free model IDs and quotas with the provider. Configure credentials through Worker secrets. Keep model names and provider selections in the deployment settings. Use the authenticated model inventory refresh before selecting models. Two independently trained text models should review exam submissions.

Verify three outcomes. Coaching produces feedback. An off-topic answer earns no mastery credit. A concrete, correct answer receives feedback tied to its evidence. If you lack live credentials, run the mocked contract tests and report which live calls remain unverified. For an unsupported service, check its chat and model-list protocols before adding an adapter alongside the existing ones in ../../integrations.mjs.
