# Implement Forge Doctor MVP 1

## Goal Metadata

- Goal type: `implementation-program`
- Version: `20260512-0323`
- Owner/repo: `brasalabs6/forge-doctor`
- Local path: `/home/guilherme/forge/forge-doctor`
- Primary branch: `main`
- Task file: `/home/guilherme/forge/forge-doctor/.llms/tasks/20260512-implement-forge-doctor-mvp1.md`
- Expected duration: `multi-hour / until complete`

## Objective

Implement the `forge-doctor` npm CLI MVP 1 completely and robustly according to `/home/guilherme/forge/forge-doctor/SPECS.md`, with production-quality TypeScript code, small cohesive modules, real behavior tests written before production code, safe scanner behavior, stable JSON output, terminal reporting, config/init/version/scan commands, optional upload, and release-readiness validation.

The work is complete only when `forge-doctor` is implemented as proposed in the specs, relevant tests and validations pass, and no valid adversarial review finding remains unresolved.

## Success Criteria

- `forge-doctor scan [path]` works from the package binary against JavaScript and TypeScript fixture repositories.
- `forge-doctor init --yes` creates `.forge/doctor.yml` deterministically and refuses unsafe overwrite behavior unless explicitly confirmed or forced.
- `forge-doctor version` prints the package version.
- The package has explicit npm metadata, `bin`, `engines.node`, package manager, TypeScript config, test config, lint config, build config, source directories, fixture directories, and scripts for `test`, `typecheck`, `lint`, and `build`.
- The stable JSON report uses `schemaVersion: "forge.doctor.report.v1"` and includes repository, environment, stack, summary, scores, findings, scanner runs, and safe metadata.
- Stack detection identifies package manager, monorepo signals, TypeScript/JavaScript, React, Vite, NestJS, Cloudflare Workers, package files, lockfiles, and config files from real files.
- Compliance scanner reports required files, package scripts, package fields, and missing `.forge/doctor.yml`.
- Package scanner reports multiple lockfiles, package manager mismatch, missing lockfile, app package missing `private: true`, and lifecycle scripts.
- TypeScript scanner reports missing config, disabled or missing `strict`, explicit `noImplicitAny: false`, `allowJs: true`, missing `typecheck` script, and `paths` without `baseUrl`.
- Environment scanner reports used variables missing from example env files, client-side secret-like `VITE_` names, and committed dotenv files without collecting secret values.
- GitHub Actions scanner reports missing workflows, missing job timeouts, broad permissions, unsafe `npm install`, missing setup-node cache, and floating branch actions.
- Framework hint scanner reports React hooks ESLint signal gaps, Nest CLI config gaps, Nest validation-library gaps, Workers config gaps, and Workers types gaps.
- Terminal reporter produces a readable summary and high-priority finding list.
- JSON reporter emits deterministic, machine-readable output suitable for automation.
- `--output <file>` writes the report safely.
- `--fail-on <severity>` returns exit code `1` for findings at or above the configured severity and does not fail by findings when omitted.
- `--offline` prevents all network upload behavior, even if config enables upload.
- `--send` uploads `POST /v1/doctor/scans` with `Authorization`, `Content-Type`, and `User-Agent` when credentials/config are present, and returns exit code `4` on required upload failure.
- Upload payloads never include secret values, raw tokens, private keys, full source contents, or `.env` contents.
- `scan` never modifies the scanned repository, executes repository scripts, installs dependencies in the scanned repository, or runs repository code.
- Fixture tests prove behavior for good and bad React/Vite, NestJS, Workers, multiple lockfiles, and missing env example cases.
- CLI tests prove stdout, stderr, output files, JSON shape, and exit codes.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build` pass.
- A packed local tarball and local binary execution path are verified before completion.
- Documentation remains aligned with implemented flags, commands, exit codes, schema, safety behavior, and known limitations.

## Target And Context

- Repository/path: `/home/guilherme/forge/forge-doctor`
- Relevant specs/contracts:
  - `/home/guilherme/forge/forge-doctor/AGENTS.md`
  - `/home/guilherme/forge/forge-doctor/SPECS.md`
  - `/home/guilherme/forge/forge-doctor/PLAN.md`
  - `/home/guilherme/forge/forge-doctor/TDD.md`
  - `/home/guilherme/forge/forge-doctor/PDR.md`
  - `/home/guilherme/forge/forge-doctor/README.md`
- Existing artifacts to read first:
  - The full `AGENTS.md` repository governance.
  - The full MVP specification in `SPECS.md`.
  - The implementation order in `PLAN.md`.
  - The red-green-refactor workflow in `TDD.md`.
- External systems/checks:
  - npm registry metadata may be checked for dependency/license/engine decisions.
  - Forge API must not be contacted during tests except through a local/fake HTTP boundary.
  - Publishing to npm is forbidden unless the user explicitly authorizes it later.

## Operating Mode

- Continue until a stop condition or blocked condition is reached.
- Prefer the next safe action when the contract is explicit.
- Ask the human only for listed human-decision triggers.
- If this file is missing, unreadable, or internally conflicting, report `BLOCKED`.
- Treat `SPECS.md` as the product source of truth when docs disagree.
- Treat `AGENTS.md` as the process, quality, security, and review source of truth.
- Keep progress moving in small implementation slices. Each slice must be test-first, reviewed, validated, and integrated before moving to the next slice.

## Invariants

- Always obey `/home/guilherme/forge/forge-doctor/AGENTS.md`.
- Never introduce hacks, temporary bypasses, monkey patches, fragile shortcuts, hidden assumptions, or symptom patches.
- No production code may be added or changed before a real behavior test exists, has been run, and has failed for the expected reason.
- Tests must assert real observable behavior. Do not use mock call assertions as proof of product behavior when fixture output, JSON, files, stdout, stderr, or exit codes can prove behavior.
- Keep modules small, cohesive, boring, explicit, and easy to test.
- Do not add abstractions unless they remove real complexity or match an established local pattern.
- Prefer explicit data flow, typed contracts, schema validation at boundaries, and invalid-state prevention.
- No scanner may execute scanned repository code, run package scripts, install dependencies, or modify scanned files.
- No scanner, reporter, upload path, fixture, log, or test artifact may expose secret values, raw tokens, private keys, or dotenv contents.
- Upload is opt-in and must fail closed. `--offline` always wins.
- Public/terminal output must be useful but intentionally safe and smaller than internal evidence.
- Every security-relevant path must include abuse-case tests when practical.
- Every changed file must have a reason tied to the MVP implementation.
- Do not commit, push, publish, create releases, or open PRs unless the user explicitly asks later.

## Allowed Actions

- Read repository files and specs.
- Create and edit implementation files, tests, fixtures, configuration, and docs needed for MVP 1.
- Add necessary npm dependencies only when they clearly earn their place and are justified in the final report.
- Run package manager install commands for this package implementation when needed to create a consistent lockfile.
- Run tests, type checks, linters, build commands, package packing, and local binary smoke tests.
- Use internet lookups for current dependency metadata, engine requirements, security/maintenance facts, and official documentation when that materially affects implementation decisions.
- Use subagents exactly as required below for adversarial review during implementation.

## Forbidden Actions

- Do not use hacks or workaround-driven implementation.
- Do not skip TDD for production behavior.
- Do not implement production code after a passing test unless the test first failed for the expected missing behavior.
- Do not silence errors instead of fixing root causes.
- Do not preserve a flawed API, type, schema, or module boundary for compatibility; this repo is pre-production.
- Do not execute scripts from fixture or scanned repositories as part of scan behavior.
- Do not read, print, upload, snapshot, or fixture raw secret values.
- Do not contact the real Forge API in tests.
- Do not add deep SAST, OSV, Gitleaks, Semgrep, SARIF, SBOM, LLM analysis, auto-fix behavior, dashboard UI, GitHub issue creation, or advanced monorepo analysis to MVP 1.
- Do not commit, push, publish, tag, or release without explicit user approval.

## Mode-Specific Rules

This is an `implementation-program` goal.

- Work in small, coherent slices that can be independently tested and reviewed.
- Start each behavior with the smallest real failing test.
- Prefer fixture-backed integration tests for scanner behavior.
- Keep implementation files short and organized by domain:
  - `src/cli`
  - `src/config`
  - `src/core`
  - `src/detectors`
  - `src/indexer`
  - `src/reporters`
  - `src/scanners`
  - `src/upload`
  - `src/utils`
- Keep fixture data minimal but realistic.
- Record meaningful architecture decisions when they affect multiple modules, schemas, dependencies, or data flow.
- Before adding a dependency, check whether the standard library or a small explicit implementation is enough. If the dependency is still warranted, document why.
- Do not optimize prematurely. The MVP requires one shared file index and safe file-size/ignore behavior; advanced cache is optional and should be skipped unless necessary.
- Do not broaden scope into post-MVP roadmap features.

## Execution Model

### Phase A - Preflight And Decisions

1. Read `AGENTS.md`, `SPECS.md`, `PLAN.md`, `TDD.md`, `PDR.md`, and `README.md`.
2. Inspect current git status and do not overwrite user changes.
3. Confirm package manager choice. Default to `pnpm` because repository docs already use it.
4. Confirm Node engine. Prefer an explicit modern Node baseline compatible with chosen CLI/test/lint tooling.
5. Check current npm metadata for candidate dependencies before adding them.
6. Decide the minimum dependency set and justify each dependency.
7. Create or update a lightweight decision artifact only if a cross-module architecture or dependency decision needs durable explanation.

### Phase B - Required Adversarial Review Subagent

The user explicitly requires a persistent adversarial explorer running on `gpt-5.4-mini`.

1. As soon as implementation begins, spawn one `explorer` subagent with model override `gpt-5.4-mini`.
2. Give it the repository path, this task file, `AGENTS.md`, `SPECS.md`, current implementation plan, and the explicit role: adversarially inspect tests, production code, architecture, security/privacy behavior, and validation evidence.
3. Reuse the same explorer through `send_input` after every meaningful implementation slice.
4. Ask it to find problems, not approve the work.
5. Require it to focus on:
   - tests that do not prove behavior;
   - missing failing-test evidence;
   - scanner safety violations;
   - secret exposure;
   - upload/offline mistakes;
   - brittle parsing;
   - schema drift;
   - excessive or unclear abstractions;
   - gaps against `SPECS.md`;
   - incomplete validation.
6. Treat every valid finding as blocking.
7. Fix valid findings properly, then send the fix back to the same explorer for review.
8. If a finding is rejected, document the evidence proving why it does not apply.
9. Do not finish while the explorer has any unresolved valid finding.
10. If the explorer tool/model is unavailable, report the limitation immediately and perform a separate adversarial self-review pass before finalizing. This fallback is acceptable only when a real subagent is unavailable.

### Phase C - Scaffold With Red Tests First

1. Write the first CLI smoke test that fails because no runnable binary/package exists.
2. Run the narrowest test command and capture the expected failure.
3. Add npm package metadata, TypeScript/test/lint/build config, directory structure, and minimal CLI entrypoint needed to satisfy the smoke test.
4. Run the test and confirm it passes.
5. Add `version` test, watch it fail, implement version behavior, and pass it.
6. Run the adversarial explorer review for this slice.

### Phase D - Core Contracts

1. Add failing tests for `ScanReport`, severity ordering, threshold resolution, scanner run shape, deterministic finding IDs, and report schema.
2. Implement core types and helpers only after the tests fail correctly.
3. Keep types centralized and avoid circular dependencies.
4. Validate deterministic behavior and no unstable ordering.
5. Send the slice to the adversarial explorer and resolve findings.

### Phase E - Config, Environment, Repository, And File Index

1. Add failing tests for default config, `.forge/doctor.yml`, env overrides, CLI overrides, invalid config, and `FORGE_DOCTOR_CONFIG`.
2. Implement schema-backed config loading and explicit errors.
3. Add failing tests for `init --yes`.
4. Implement deterministic config generation.
5. Add failing tests for repository and CI metadata detection.
6. Implement git/CI environment detection without leaking sensitive values.
7. Add failing tests for file indexing ignores, max file size, binary-like exclusions, and single-index reuse.
8. Implement file indexer with default ignores and safe source reading helpers.
9. Send the slice to the adversarial explorer and resolve findings.

### Phase F - Detectors And Scanners

Implement each scanner in this order. For each scanner:

1. Write focused fixture-backed failing tests.
2. Run the narrow test and confirm expected failure.
3. Implement the smallest production code.
4. Run the scanner test and confirm pass.
5. Run adjacent tests.
6. Send the scanner slice to the adversarial explorer and resolve findings.

Scanner order:

1. Stack detector.
2. Compliance scanner.
3. Package scanner.
4. TypeScript scanner.
5. Environment scanner.
6. GitHub Actions scanner.
7. Framework hint scanner.

### Phase G - Scoring, Reporting, Exit Codes

1. Add failing tests for score penalties and per-category scores.
2. Implement score engine.
3. Add failing tests for terminal reporter summary and high-priority findings.
4. Implement terminal reporter with safe output.
5. Add failing tests for JSON reporter deterministic output.
6. Implement JSON reporter.
7. Add failing tests for `--output`.
8. Implement safe output file writing.
9. Add failing tests for exit code resolver.
10. Implement exit behavior for success, threshold failure, usage error, internal error, and upload failure.
11. Send the slice to the adversarial explorer and resolve findings.

### Phase H - Upload

1. Add failing tests proving upload is skipped unless `--send` or explicit config enables it.
2. Add failing tests proving `--offline` always prevents upload.
3. Add failing tests for request method, path, headers, user agent, payload shape, required upload failure, and missing credentials behavior.
4. Add abuse-case tests proving tokens, env values, `.env` contents, private keys, and full source contents are not included.
5. Implement uploader against injectable fetch/HTTP boundary.
6. Use real payload shape assertions rather than mock calls alone.
7. Send the slice to the adversarial explorer and resolve findings.

### Phase I - CLI Integration

1. Add failing CLI tests for:
   - `forge-doctor scan fixtures/react-vite-good`
   - `forge-doctor scan fixtures/react-vite-bad --json`
   - `forge-doctor scan fixtures/react-vite-bad --output <file>`
   - `forge-doctor scan fixtures/react-vite-bad --fail-on high`
   - `forge-doctor scan fixtures/react-vite-bad --offline --send`
   - `forge-doctor init --yes`
   - `forge-doctor version`
   - usage errors and unknown flags
   - `--include` and `--exclude`
   - `--level standard` and `--level deep` warning behavior
2. Wire `scan`, `init`, and `version` end to end.
3. Keep CLI parsing strict and errors actionable.
4. Send the slice to the adversarial explorer and resolve findings.

### Phase J - Fixtures, Dogfooding, And Release Readiness

1. Add or refine fixture repositories:
   - `react-vite-good`
   - `react-vite-bad`
   - `nestjs-good`
   - `nestjs-bad`
   - `workers-good`
   - `workers-bad`
   - `multiple-lockfiles`
   - `missing-env-example`
2. Prefer explicit assertions over broad snapshots.
3. Run the CLI against this repository and, if locally available and safe, other Forge repositories.
4. Record false positives as scanner design fixes and resolve them before dogfooding is considered ready.
5. Verify package binary execution through local build output.
6. Verify a packed local tarball with `pnpm pack` or equivalent.
7. Verify `npx`-style local execution without publishing.
8. Confirm docs match implemented behavior.
9. Run final adversarial explorer review over the complete implementation and validation evidence.
10. Resolve every valid final finding before stopping.

## Issue, Decision, And Blocker Rules

- Classify findings as:
  - confirmed actionable issue
  - decision-needed item
  - duplicate/resolved/non-issue
  - external blocker
- Mark `Human decision required: yes` only when product intent, architecture, ownership, credentials, publishing, npm ownership, or external policy blocks safe progress.
- If a product ambiguity appears, prefer `SPECS.md` over convenience and document the assumption.
- If implementation reveals a spec contradiction, stop that slice and report the exact contradiction with options.
- If a robust implementation requires changing APIs, data flow, types, schemas, module boundaries, or architecture, make the change and cover it with tests.

## Validation Plan

- Run the narrowest test for each red-green slice and record the expected failing reason before production code.
- Run scanner-specific fixture tests after each scanner implementation.
- Run CLI integration tests after wiring commands.
- Run `pnpm test`.
- Run `pnpm typecheck`.
- Run `pnpm lint`.
- Run `pnpm build`.
- Run local package binary smoke tests.
- Run local packed tarball smoke tests.
- Run dogfooding scan against this repository.
- If validation cannot run, record command, reason, risk, and substitute evidence. Do not claim completion while critical validation is unavailable.

## Memory And Artifacts

- Session/log path: `/home/guilherme/forge/forge-doctor/.llms/tasks/20260512-implement-forge-doctor-mvp1.md`
- Reports: create under `/home/guilherme/forge/forge-doctor/.llms/reports/` if durable reports are needed.
- Reviews: summarize adversarial explorer findings in the final report; create files under `/home/guilherme/forge/forge-doctor/.llms/reviews/` only if the review output is too large for the final response.
- Decisions: create under `/home/guilherme/forge/forge-doctor/.llms/decisions/` only for meaningful cross-cutting architecture or dependency decisions.
- Completion report: final assistant response must include implementation, tests, validations, review outcome, unresolved risks, dependency changes, and whether the stop condition is satisfied.

## Stop Conditions

All of these must be true before stopping as complete:

- MVP 1 implementation satisfies `SPECS.md` acceptance criteria that are in scope.
- All behavior changes have prior failing tests and passing final tests.
- Required fixture and CLI tests exist and pass.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build` pass.
- Local binary and packed tarball smoke checks pass.
- Docs are aligned with implemented behavior.
- The persistent adversarial `gpt-5.4-mini` explorer has reviewed the final implementation and validation evidence.
- Every valid adversarial explorer finding is fixed.
- Every rejected explorer finding has a clear evidence-based explanation.
- No known hack, fragile workaround, unresolved security/privacy risk, under-tested behavior, or schema drift remains.

## Blocked Conditions

- `AGENTS.md`, `SPECS.md`, or this task file conflict in a way that prevents safe implementation.
- A required behavior cannot be tested without exposing a design flaw that must first be resolved.
- A robust implementation requires an external product decision not specified in the docs.
- Required tooling is unavailable and cannot be installed safely.
- Dependency choice is blocked by license, engine, maintenance, or security concerns.
- The adversarial explorer identifies a valid issue that cannot be resolved without a larger design correction that is unsafe to complete in the current context.
- Completing the request would require a hack, workaround, monkey patch, fragile shortcut, or weakened security posture.

## Final Report Requirements

- Final state: complete or blocked.
- Files/artifacts created or changed.
- Package/dependency decisions made and why.
- Tests added or updated.
- Red-test evidence summary for meaningful slices.
- Validation commands run and whether each passed or failed.
- CLI smoke/package smoke/dogfooding evidence.
- Behavior, API, schema, dependency, security posture, or architecture changes.
- Whether the review subagent was required and when it was called.
- Every material adversarial explorer finding and how it was resolved.
- Every rejected adversarial explorer finding and why it was rejected.
- Any risk, uncertainty, incomplete verification, or design tradeoff.
- Any unavoidable workaround, why it exists, where it is commented, and what must happen for it to be removed.
- Explicit statement if there are no known risks or uncertainties.
