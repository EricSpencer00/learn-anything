---
name: register-private-ci
description: Connect a private Numerical Mastery assignment repository, add instructor cases, grade a precise commit, or diagnose stale external CI submissions using a local runner.
---

Use the assignment registration procedure in ../../docs/INTEGRATIONS.md. Match the authenticated owner, exact course/module and approved private repository. Keep the signing secret, read-only repository token and instructor profile on the operator's systems. Adapt the CS 450 fixture to the lesson objectives. Include at least one normal case, a boundary case and a case that distinguishes an incorrect numerical method.

Run the reference implementation through the pinned image and confirm all cases pass. Run a plausible incorrect implementation and confirm the intended cases fail. Submit one exact SHA through the learner flow and check the returned grade and case count against that SHA. Diagnose 403 with the owner mapping, 409 with the lease and commit, and queued jobs with the runner poll. Report which steps were exercised locally and which were verified against the deployed service.
