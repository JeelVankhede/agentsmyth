# Curated Learnings

This file is reserved for human-approved durable learnings.

Do not add to this file during normal Reflect. Reflect should write raw sessions under `workflow/learnings/sessions/` and tag candidates as `propose-only`.

Curated entries should include:

- learning
- source artifact or raw session
- date accepted
- scope
- owner or reviewer

## CL-1: Remove the mechanism that causes a defect before guarding it

- **Learning:** when the mechanism a spec names is itself what makes the result wrong, propose removing it before proposing a guard on it, and ask the user with the removal as the recommendation. A guard fixes one symptom and leaves the rest of the mechanism live.
- **Example:** commands ran "through the shell", so `a | b` and `a || b` decided the exit code. `bash -eo pipefail` covered pipes only. No shell removed pipes, `||`, `;` and quoting from the problem at once.
- **Source:** `workflow/artifacts/briefs/wp-r31l-checks-run-by-code-v1.md` (Q1); `workflow/learnings/sessions/2026-12-28-wp-r31l-checks-run-by-code.md` (LC-1)
- **Date accepted:** 2026-12-28
- **Scope:** Think and Plan, any phase that proposes a fix
- **Reviewer:** user

## CL-2: An exit code alone can pass for the wrong reason

- **Learning:** a check that asserts only an exit code passes for any unrelated failure that shares the code. Assert the output that names the cause as well: a status field, or a specific message.
- **Example:** `RI8-env-in-run` passed while its fixture was broken, because Node's "Cannot find module" exits 1 like the failure it meant to provoke. It now asserts the JSON `status: fail`.
- **Source:** `workflow/artifacts/tasks/wp-r31l-checks-run-by-code-v1.md`; `workflow/learnings/sessions/2026-12-28-wp-r31l-checks-run-by-code.md` (LC-2)
- **Date accepted:** 2026-12-28
- **Scope:** Build and Test, any check or fixture written to prove a failure
- **Reviewer:** user

## CL-3: Gate each plan phase on checks it can pass alone

- **Learning:** each plan phase's exit checks must be passable with only that phase's and earlier phases' work. A new suite is wired into CI and conformance in the phase that adds it. A layer that can only be checked through a later layer is gated on direct probes, and the plan says so up front.
- **Example:** `verify:test` was added in Phase 1 but wired in Phase 7, which left `conformance` r22 and finding-closure F1.2 red for six phases. Phases 4 and 5 were gated on a CLI that Phase 6 built.
- **Source:** `workflow/artifacts/tasks/wp-r31l-checks-run-by-code-v1.md` (Deviations); `workflow/learnings/sessions/2026-12-28-wp-r31l-checks-run-by-code.md` (LC-3). The template change itself is OI-126.
- **Date accepted:** 2026-12-28
- **Scope:** Plan
- **Reviewer:** user
