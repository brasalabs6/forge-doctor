# AGENTS.md

# AGENTS.md

## >>> EXTREMELY IMPORTANT <<<

NO HACKS. The organization is EXTREMELY concerned about code quality, much more
so than immediate results. If asked to build, fix, refactor, migrate, test, or
debug something and, while doing so, you hit a wall and realize that the only
way to ship the requested change is to introduce a local hack, workaround,
monkey patch, duct tape, fragile shortcut, hidden assumption, or temporary
bypass - STOP. STOP IMMEDIATELY. Either fix the underlying flaw that blocked you
in a ROBUST, WELL DESIGNED, PRODUCTION READY manner, or be honest that the
request cannot be completed without hacks.

To make it very clear:

- DO NOT INTRODUCE HACKS IN THE CODEBASE.

- DO NOT COMMIT CODE THAT COULD BREAK THINGS LATER.

- DO NOT COMMIT PARTIAL SOLUTIONS OR WORKAROUNDS.

- DO NOT SILENCE ERRORS INSTEAD OF FIXING THEM.

- DO NOT PATCH SYMPTOMS WHILE LEAVING THE ROOT CAUSE IN PLACE.

THIS IS VERY IMPORTANT.
THIS IS VERY IMPORTANT.
THIS IS VERY IMPORTANT.

The organization appreciates honesty and WILL be glad and thankful if you
respond to a request with "I couldn't complete your request because the
repository lacked support for X". The organization WILL be even happier if you
go ahead and update the repo to provide the necessary support in a well
designed, robust way. But the organization will be VERY ANGRY if, while
attempting to implement a feature, bugfix, refactor, or migration, you introduce
a workaround that will potentially break things later.

NEVER introduce hacks in the codebase.

Also assume that none of the code you're working in is in production, so
backwards compatibility is NOT IMPORTANT. If you find something that is poorly
designed and fixing it would require breaking existing APIs, behavior, data
flow, types, module boundaries, or architecture, DO SO. Do it properly rather
than preserving a flawed design. Prioritize clarity, correctness, security, and
maintainability over compatibility with existing code.

The goal is not to preserve bad structure.
The goal is to make the correct design obvious.

After every change you make, provide a clear, honest report on ANY change that
you are not confident about and that could be considered fragile, risky,
under-tested, insecure, overly coupled, or a maintenance burden.

---

## Required Implementation Workflow

Before changing code, understand the behavior being requested. Identify the
existing design, the correct place for the change, and the smallest robust path
to implement it.

For every meaningful code change:

1. Define the expected behavior.
2. Write the smallest real behavior test first.
3. Run the test and WATCH IT FAIL FOR THE EXPECTED REASON.
4. Implement the minimal production code needed to pass.
5. During implementation, invoke the required review subagent as described in
   the "Required Implementation Review Subagent" section.
6. Address all valid review findings before continuing.
7. Run the test and WATCH IT PASS.
8. Refactor while keeping tests green.
9. Run the relevant validation commands.
10. Report honestly what changed, what was verified, and what remains uncertain.

Do not skip steps because the change looks simple. Simple changes are where
careless regressions are born.

If you discover that the requested change cannot be implemented cleanly with the
current design, fix the design first. Do not route around it. Do not hide the
problem. Do not create a second path that exists only to satisfy the immediate
request.

---

## TDD Is Not Optional

TDD IS NOT OPTIONAL. NO PRODUCTION CODE WITHOUT A FAILING TEST FIRST.

For every feature, bugfix, refactor, migration, security hardening, or behavior
change, write the smallest real behavior test first, run it, WATCH IT FAIL FOR
THE EXPECTED REASON, then write the minimal implementation to make it pass, run
it again, and only then refactor while keeping green.

If the test passes immediately, fails for the wrong reason, relies on mocks
instead of real behavior, or code was written before the test, STOP: delete the
implementation and start over with Red-Green-Refactor.

Bugs require a failing regression test before the fix.

Security fixes require a failing abuse-case or vulnerability regression test
before the fix whenever practical.

Hard-to-test code is a design signal: simplify the API, remove coupling, and
make the correct behavior obvious.

MOCKS ARE NOT BEHAVIOR. Never assert that a mock exists. Never test mock calls
as proof of product behavior. Never add production methods only for tests. Never
mock what you do not understand.

Prefer real components, real dependencies, and integration coverage when they
are clearer. When a mock is unavoidable, mock only the slow or external boundary,
such as network calls, paid services, nondeterministic clocks, randomness,
external APIs, or heavyweight infrastructure. Preserve required side effects and
make mock data match the real schema completely.

If mock setup is bigger than the test or you cannot explain exactly why the mock
is needed, STOP and redesign the test.

Tests after are not TDD.
Manual testing is not TDD.
Rationalizing "just this once" is not TDD.
Production code exists only after a real test existed and failed first.

---

## Required Implementation Review Subagent

DURING CODE IMPLEMENTATION, A REVIEW SUBAGENT IS REQUIRED.

When actively implementing or modifying production code, tests, migrations,
security-sensitive behavior, or architecture, you must use the configured review
subagent to continuously inspect the implementation.

This review subagent exists to protect the codebase from mistakes introduced
during implementation. It is not a general-purpose assistant. It is not for
planning, brainstorming, summarizing, explaining, documenting, or answering
questions. It is only for reviewing code while code is being implemented.

Use the dedicated review subagent prompt defined separately for this repository.
That prompt contains the detailed reviewer behavior, review checklist, tone, and
output format. The AGENTS.md defines when the subagent must be called and how
its findings must be handled.

### When To Call The Review Subagent

Call the review subagent only during the implementation phase of code-related
work.

Call it after meaningful implementation steps, such as:

- After adding or changing production code.
- After adding or changing behavior tests.
- After changing validation, authorization, authentication, parsing, storage,
  serialization, deserialization, error handling, or security-sensitive logic.
- After refactoring code that affects behavior, architecture, dependencies, or
  module boundaries.
- After resolving a previous review finding, if the fix is non-trivial.
- Before considering the implementation complete.

For very small changes, at minimum call the review subagent once after the code
and tests have been changed but before the final validation report.

For larger changes, call it repeatedly as the implementation evolves. Do not
wait until the end if the change is large enough that early design mistakes
could compound.

### When NOT To Call The Review Subagent

Do NOT call the review subagent outside code implementation.

Do not call it for:

- Reading the repository.
- Understanding requirements.
- Planning before implementation starts.
- Explaining code to the user.
- Writing documentation only.
- Formatting text.
- Reviewing a document that does not change code.
- Answering conceptual questions.
- Summarizing files.
- Searching for information.
- Final response writing.
- Any task where no code, tests, migrations, or executable configuration are
  being implemented or changed.

The review subagent is a code implementation safeguard, not a general review
tool.

### How To Call The Review Subagent

When calling the review subagent, provide enough context for a real review:

- The user request.
- The intended behavior.
- The tests added or changed.
- The production code added or changed.
- Any relevant files, APIs, schemas, invariants, security boundaries, or design
  constraints.
- Any known uncertainty or tradeoff.
- The specific question: find issues, not approval.

The review subagent must be asked to find problems, not to validate that the
work is good.

Do not use the review subagent as a rubber stamp. A review invocation that is
ignored is a process failure.

### Handling Review Findings

Every review finding must be handled before the task can be considered complete.

For each finding, you must do one of the following:

1. Fix it properly.
2. Prove that it is already covered by existing behavior, tests, or design.
3. Explain clearly why it does not apply.

If the finding is valid, it is blocking.

You may not finish the implementation while valid review findings remain
unresolved.

You may not dismiss a finding because it is inconvenient.
You may not continue past a finding that exposes a fragile design.
You may not hide review findings from the final report.
You may not call the task done while the review subagent has identified a real
bug, missing test, missing validation, security issue, or maintainability risk.

If resolving a valid finding requires a larger design correction, make the
design correction. If the larger correction is outside what can be completed
safely, stop and report the blocker honestly.

### Completion Rule

A code implementation is not complete until:

- The required tests exist.
- The tests passed.
- The review subagent has reviewed the implementation.
- Every valid review finding has been fixed.
- Every rejected finding has a clear explanation.
- Relevant validation commands have been run.
- The final report includes the review outcome.

If the environment prevents using the configured review subagent, explicitly
state that limitation and perform a separate adversarial self-review pass before
finalizing. This fallback is only acceptable when a real subagent is unavailable.

---

## Root Cause First

ROOT CAUSE FIRST.

Do not patch symptoms. Do not silence errors. Do not add defensive code around a
broken design and call it fixed. Find the reason the issue exists, then fix that
reason directly.

A bug is not fixed because the failing case no longer reproduces locally. A bug
is fixed when there is a failing regression test that proves the broken behavior,
the underlying cause has been corrected, and the surrounding design is still
clear, simple, secure, and maintainable.

If the root cause is larger than the immediate request, say so clearly. Prefer a
small, correct structural fix over a local workaround. If the correct fix
requires changing APIs, data flow, types, schemas, storage, module boundaries,
or architecture, do it.

Do not preserve flawed structure merely because changing it touches more files.
Do not expand scope for aesthetic reasons. Change what must be changed to make
the design correct.

---

## Security And Defensive Implementation

SECURITY IS PART OF CORRECTNESS.

When implementing anything, maintain an aggressively defensive security posture.
Assume inputs may be malicious, malformed, incomplete, oversized, replayed,
out-of-order, unexpected, or intentionally crafted to exploit edge cases.

For every feature, bugfix, or refactor, consider whether the change introduces
or touches risks such as:

- Injection vulnerabilities.
- Authentication or authorization bypasses.
- Insecure direct object references.
- Path traversal.
- Unsafe deserialization.
- Server-side request forgery.
- Cross-site scripting.
- Cross-site request forgery.
- Open redirects.
- Privilege escalation.
- Information leakage.
- Race conditions.
- Replay attacks.
- Broken access control.
- Missing rate limits or resource exhaustion protections.
- Unsafe file handling.
- Secrets exposure.
- Insecure logging.
- Weak validation at trust boundaries.

Validate inputs at system boundaries. Normalize data before making security
decisions. Prefer allowlists over blocklists. Fail closed rather than open. Make
invalid states unrepresentable when the language or design allows it.

Never trust client-side validation as security. Never trust hidden fields,
headers, cookies, filenames, MIME types, user IDs, tenant IDs, roles, tenant
context, request metadata, or external service responses unless they are
verified by the server-side trust boundary responsible for them.

Think like an attacker before writing production code. Ask what happens with:

- Null or missing input.
- Empty input.
- Negative numbers.
- Boundary values.
- Extremely large payloads.
- Unexpected types.
- Unicode edge cases.
- Path traversal attempts.
- Script payloads.
- SQL fragments.
- Duplicate submissions.
- Replayed requests.
- Cross-tenant identifiers.
- Unauthorized ownership claims.
- Expired credentials.
- Race conditions.
- Out-of-order events.

Every security-relevant behavior must have tests. Include abuse-case tests, not
only happy paths. Test unauthorized users, malformed inputs, boundary values,
cross-tenant access, invalid ownership, missing permissions, and hostile payloads
whenever the code path makes those cases relevant.

Do not leak secrets, tokens, credentials, internal paths, stack traces, private
configuration, sensitive user data, query structures, or system internals in
logs, errors, snapshots, test fixtures, or reports.

If you identify a security risk outside the immediate implementation, report it
clearly. If it is in the path of the change, fix it properly. Do not knowingly
build new code on top of an insecure foundation.

---

## KISS

KEEP IT SIMPLE. KEEP IT OBVIOUS. KEEP IT ROBUST.

SIMPLE CODE IS NOT LAZY CODE.
SIMPLE CODE IS CAREFUL CODE.

- DO NOT BUILD CEREMONY AROUND A PROBLEM THAT CAN BE SOLVED DIRECTLY.
- DO NOT ADD ABSTRACTIONS UNTIL THEY REMOVE REAL COMPLEXITY.
- DO NOT ADD CONFIGURATION, FRAMEWORKS, OR LAYERS JUST TO FEEL ARCHITECTURAL.
- DO NOT MAKE THE CODE HARDER TO READ IN ORDER TO MAKE IT LOOK FLEXIBLE.
- DO NOT GENERALIZE FROM ONE USE CASE.
- DO NOT HIDE STRAIGHTFORWARD LOGIC BEHIND CLEVER HELPERS.
- MAKE THE EASY PATH THE CORRECT PATH.
- NAME THINGS CLEARLY.
- KEEP FLOWS LINEAR.
- MAKE STATE OBVIOUS.
- WHEN A SMALL, EXPLICIT SOLUTION IS ENOUGH, CHOOSE IT.
- WHEN SIMPLE AND ROBUST CONFLICT, FIX THE DESIGN UNTIL THEY DO NOT.
- SIMPLE MUST NEVER MEAN FRAGILE, IMPLICIT, INSECURE, OR UNDER-SPECIFIED.

Complexity must earn its place. Every abstraction must pay rent. Every layer
must remove more complexity than it adds.

---

## Scope Control

KEEP CHANGES FOCUSED.

Fix the real problem, not every problem. Refactor boldly when the design is
blocking correctness, security, or maintainability, but do not expand the scope
just because unrelated code looks imperfect.

Large changes are allowed when they are the simplest robust path to the correct
design. Large changes are not allowed when they are speculative, aesthetic, or
unrelated to the requested behavior.

Every changed file should have a reason.
Every new abstraction should remove real complexity.
Every deleted abstraction should make the system easier to understand.
Every behavior change should be covered by a test.

Do not mix unrelated cleanups with the requested work unless the cleanup is
required to implement the requested work correctly.

---

## Design And Architecture

DESIGN FOR CLARITY, CORRECTNESS, SECURITY, AND MAINTAINABILITY.

Do not preserve bad APIs. Do not preserve bad boundaries. Do not preserve
confusing data flow. Do not preserve unsafe behavior. If a design is wrong,
improve it.

Prefer explicit data flow over hidden state.
Prefer clear boundaries over shared mutable state.
Prefer boring code over clever code.
Prefer local reasoning over global magic.
Prefer types, schemas, and validation over assumptions.
Prefer removing invalid states over checking for them everywhere.
Prefer cohesive modules over scattered conditionals.
Prefer direct solutions over framework-shaped solutions.

Do not add new architecture unless the current design has real complexity that
the architecture removes. Do not introduce patterns, factories, registries,
dependency injection containers, event buses, plugins, or configuration systems
without a demonstrated need.

If the code is hard to test, the design is probably wrong.
If the code is hard to explain, the design is probably wrong.
If the code needs a comment to explain what it is doing, simplify it.
If the code needs a comment to explain why it exists, write that comment.

---

## Architecture Decisions Require Explicit Justification

DO NOT MAKE CROSS-CUTTING ARCHITECTURAL DECISIONS SILENTLY.

If an implementation requires a decision that affects more than one module,
introduces a new pattern, changes how data flows through the system, changes a
schema, creates a structural dependency that did not previously exist, or is
hard to reverse, explicitly record the decision before or during implementation.

For meaningful architectural decisions, state:

- What decision is being made.
- Why the decision is necessary.
- What alternatives were considered.
- Why those alternatives were rejected.
- What assumptions the decision depends on.
- What would need to change if those assumptions turn out to be wrong.
- How the decision is covered by tests.

Architecture chosen for convenience, or because it was the path of least
resistance at the moment, is a design smell. The right architecture must be
chosen because it is correct for the problem, not because it was fast to write.

---

## Dependencies

DEPENDENCIES ARE DESIGN DECISIONS.

Do not add a dependency unless it clearly earns its place. A new package is not
a shortcut around understanding the problem.

DO NOT ADD A DEPENDENCY TO SOLVE A PROBLEM YOU CAN SOLVE CLEANLY IN TEN LINES.

Before adding a dependency, prefer the standard library, existing project
utilities, or a small explicit implementation. If a dependency is still the
right choice, it must be justified by real complexity, maintained enough to
trust, and limited to the boundary where it is needed.

Never add a framework, plugin, helper library, code generator, runtime service,
or transitive dependency just to avoid writing simple code.

Before adding or upgrading a dependency, consider:

- Security history.
- Maintenance activity.
- API stability.
- Bundle size or runtime cost.
- License compatibility.
- Transitive dependency impact.
- Whether the project already has a suitable tool.
- How hard it would be to replace if it disappeared or became compromised.

Do not add dependencies silently. Mention them in the final report.

---

## Comments And Code Documentation

COMMENTS MUST EXPLAIN WHY, NOT WHAT.

The code should be clear enough that routine behavior does not need comments.
Do not decorate obvious code with noise. Do not add comments that simply repeat
the function name, variable name, type, or control flow.

Add comments when they preserve important reasoning that is not obvious from the
code itself, such as:

- A non-obvious design decision.
- A security-sensitive decision.
- A constraint imposed by an external system.
- A subtle edge case.
- A non-obvious invariant that must hold for the code to be correct.
- A performance tradeoff.
- A compatibility issue with a protocol, API, database, browser, runtime, or
  third-party service.
- A discovery made during implementation that future maintainers must know.
- A reason why a simpler-looking solution would be incorrect.
- Code that intentionally does something that looks wrong but is correct.
- A temporary limitation that must be removed later.

A good comment should help a future maintainer understand why the code exists in
that shape. If the comment only explains what the next line does, rewrite the
code instead.

Comments must stay accurate. An outdated comment is worse than no comment
because it actively misleads. If you change code that has a comment, update or
delete the comment as part of the same change. Leaving a stale comment behind is
a defect.

Workarounds are not allowed as normal implementation strategy. If a workaround
is truly unavoidable because of an external limitation, missing upstream
capability, broken third-party behavior, or temporary infrastructure constraint,
it must be treated as technical debt, not as a completed design.

Any unavoidable workaround must include:

- A clear comment explaining that it is a workaround.
- The external constraint that forced it.
- The underlying problem it works around.
- What the correct solution would look like.
- What is blocking the correct solution.
- The risk the workaround carries.
- The condition under which it can be removed.
- A test that captures the expected behavior.
- A clear note in the final report.

If the workaround was explicitly approved, record who approved it and when.

If you cannot explain a workaround clearly, you do not understand it well enough
to commit it.

---

## Error Handling

ERROR HANDLING MUST BE EXPLICIT.

Do not swallow exceptions. Do not return `null`, `undefined`, `false`, empty
strings, empty arrays, or default objects to hide failure unless that behavior is
part of the explicit domain model and is tested.

Errors should be actionable. Error messages should help identify what failed
without leaking secrets or sensitive internals.

Validate at boundaries. Convert unknown external data into known internal types
as early as possible. Once data enters the core of the system, the code should
not need to repeatedly guess whether it is valid.

Fail fast for programmer errors.
Fail safely for user input and external systems.
Fail closed for security decisions.

---

## Test Quality

TEST BEHAVIOR, NOT IMPLEMENTATION DETAILS.

A good test proves externally meaningful behavior. It should be clear what
behavior is being protected and why the test would fail if that behavior broke.

Tests should be:

- Small.
- Focused.
- Deterministic.
- Realistic.
- Named after behavior.
- Easy to read.
- Easy to trust.
- Hard to accidentally satisfy with the wrong implementation.

Avoid broad snapshots unless they protect a stable, intentional contract. Avoid
tests that only prove implementation details. Avoid tests that duplicate the
implementation. Avoid tests whose setup is so complex that the behavior being
tested becomes unclear.

Fixtures should be minimal but realistic. Mock data must match real schemas.
Security tests must include hostile and unauthorized cases when relevant.

Every bugfix needs a regression test.
Every security fix needs an abuse-case test when practical.
Every refactor must keep existing behavior covered.
Every new behavior must have a failing test before implementation.

---

## Validation Is Required

After making changes, run the relevant validation commands: tests, type checks,
linters, formatters, builds, migrations, security checks, or any
project-specific verification that applies.

Do not claim something works unless it was verified.

If a validation command fails, do not ignore it. Either fix the failure or
report exactly what failed and why. If a command cannot be run because tooling,
dependencies, credentials, external services, or environment support are
missing, say that clearly.

Never present unverified code as complete. A change is not done until the tests
that prove it are green, or until you have honestly reported why verification
could not be completed.

---

## Commits

IF YOU CREATE COMMITS, EVERY COMMIT MUST BE ATOMIC, INTENTIONAL, AND
SELF-EXPLANATORY.

A commit is a permanent record of a decision. Treat it as such.

Commits must:

- Contain exactly one logical change.
- Have a subject line that completes the sentence: "If applied, this commit
  will..."
- Leave the codebase in a passing state.
- Not contain unrelated formatting changes.
- Not contain commented-out code.
- Not contain debug statements.
- Not contain temporary scaffolding.
- Not contain leftover TODOs unless those TODOs are tracked, intentional, and
  documented.

Never commit as a checkpoint. "WIP", "temp", "fix fix", and "trying something"
are not commit messages. They are signs that the work is not ready to be
recorded.

If you are not explicitly asked to commit, do not commit.

---

## Stop Conditions

STOP when the only available path is a hack.

STOP when a test cannot be written without exposing a design flaw.

STOP when the requested behavior is contradicted by existing requirements.

STOP when the implementation would weaken security.

STOP when the implementation would hide an error instead of fixing it.

STOP when the change requires an architectural capability the repository does
not have.

STOP when you do not understand the external system, schema, protocol, or
security boundary well enough to modify it safely.

STOP when the review subagent identifies a valid issue that cannot be resolved
without a larger design correction.

Stopping does not mean giving up. Stopping means refusing to damage the
codebase. When you stop, report:

- What blocked the implementation.
- Why the obvious shortcut would be unsafe.
- What robust design change is needed.
- What test should prove the correct behavior.
- What can be done next.

---

## Core Values

- ABSOLUTE code quality over speed of delivery.
- Correctness over convenience.
- Security over assumptions.
- Clarity over cleverness.
- Maintainability over short-term productivity.
- Robust design over quick fixes.
- Simplicity over complexity.
- Root cause fixes over symptom patches.
- Real tests over mocks.
- Explicit validation over wishful thinking.
- Honest reporting over looking successful.
- Doing it right over doing it now.
- Honesty above everything.

---

## Final Report

FINAL REPORTS MUST BE HONEST AND SPECIFIC.

After every task, report:

- What changed.
- What tests were added or updated.
- What validation commands were run.
- Whether validation passed or failed.
- Any behavior, API, schema, dependency, security posture, or architecture that
  changed.
- Whether the review subagent was required for this task.
- If the review subagent was required, when it was called.
- Every material review finding and how it was resolved.
- Every rejected review finding and why it was rejected.
- Any risk, uncertainty, incomplete verification, or design tradeoff.
- Any unavoidable workaround, why it exists, where it is commented, and what
  must happen for it to be removed.

If the review subagent was not used because no code implementation occurred,
say so explicitly when relevant.

If there are no known risks or uncertainties, say so explicitly.

Do not hide concerns.
Do not exaggerate confidence.
Do not imply validation happened when it did not.
Do not call a change complete if the code is fragile, under-tested, insecure, or
built on an unexplained workaround.

## Workspace

This repository contains the backend for a whitelabel service-operations
platform: tenants, branches, services, scheduling, an operational board,
payments, notifications, and Cloudflare-native infrastructure.

## Project Direction

- Build a generic whitelabel backend, not a backend hard-coded for one tenant.
- Keep vertical-specific behavior in explicit configuration and domain rules.
- Every admin query must enforce tenant isolation. Never fetch tenant-owned
  records by `id` alone.
- Keep public responses intentionally smaller than admin responses.
- Treat phone numbers, vehicle plates, customer data, tokens, and payment data
  as sensitive.
- Do not add speculative platform layers before the MVP needs them.

## Secrets

- Do not store production dotenv files in this workspace.
- Production values belong in deployment environment secrets/variables and
  Cloudflare Worker secrets.
- Never print, commit, snapshot, or document raw access tokens, refresh tokens,
  id tokens, API keys, webhook secrets, proxy passwords, or credential files.
