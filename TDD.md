# Forge Doctor TDD Plan

Status: planned-mvp1
Created: 2026-05-12

## Iron Rule

No production code without a failing behavior test first.

Documentation-only edits do not require a production TDD cycle. Every CLI,
scanner, reporter, uploader, config, parser, and scoring behavior does.

## Required Cycle

1. Write the smallest real behavior test for the next behavior.
2. Run only that test or the narrowest relevant suite.
3. Confirm it fails for the expected reason.
4. Implement the smallest production code that satisfies the behavior.
5. Run the test again and confirm it passes.
6. Refactor only while tests stay green.
7. Run the relevant broader validation before completing the slice.

If a test passes before implementation, delete or correct the test. If a test
fails for the wrong reason, fix the test setup before writing production code.

## Test Harness Strategy

Use real fixture repositories for scanner behavior. Prefer temporary
directories and fixture files over mocks.

Mocks are acceptable only at slow or external boundaries:

- network upload to Forge API;
- current time;
- process environment;
- process exit handling;
- terminal color capability, when needed.

Mocks must preserve real side effects and real payload shape. Do not assert mock
calls as product behavior when a report, file, exit code, or fixture result can
prove the behavior directly.

## Initial Red Test Sequence

1. CLI smoke test fails until the `forge-doctor` binary can run.
2. `version` test fails until the CLI reports the package version.
3. `scan` fixture test fails until a minimal `ScanReport` is produced.
4. JSON schema test fails until `schemaVersion` is exactly
   `forge.doctor.report.v1`.
5. Config test fails until defaults load without `.forge/doctor.yml`.
6. Config precedence test fails until flags override env, env overrides config,
   and config overrides defaults.
7. File index test fails until default ignored paths are excluded.
8. Stack detector test fails until package manager and framework signals are
   detected from fixture files.
9. Scanner registry test fails until selected scanners can run and skipped
   scanners are reported.
10. Reporter test fails until terminal and JSON outputs expose the same summary
    facts.
11. Exit-code test fails until `--fail-on` maps severities correctly.
12. Offline test fails until `--offline` prevents upload even when upload config
    is enabled.

## Required Unit Tests

- Config loader and config schema.
- CLI argument parsing and usage errors.
- Severity ordering and threshold resolution.
- Finding normalization and deterministic id generation.
- Score engine penalties and category scores.
- Repository and CI environment detection.
- Package manager parsing from lockfiles and `packageManager`.
- Redaction helpers and secret-value avoidance.

## Required Scanner Tests

Each scanner needs isolated tests with real fixture files.

- Stack detector:
  - detects `pnpm`, `npm`, `yarn`, and `bun`;
  - detects monorepo signals;
  - detects React, Vite, NestJS, and Cloudflare Workers;
  - reports multiple lockfile evidence.
- Compliance scanner:
  - reports missing `README.md`, `.gitignore`, and `.env.example`;
  - reports missing `lint`, `test`, `typecheck`, and `build` scripts;
  - reports missing `packageManager` and `engines.node`;
  - reports missing `.forge/doctor.yml` as info.
- Package scanner:
  - reports multiple lockfiles;
  - reports package manager mismatch;
  - reports missing lockfile;
  - reports app package without `private: true`;
  - reports lifecycle scripts as informational findings.
- TypeScript scanner:
  - reports TypeScript project without `tsconfig.json`;
  - reports disabled or missing `strict`;
  - reports explicit `noImplicitAny: false`;
  - reports `allowJs: true`;
  - reports missing `typecheck` script;
  - reports `paths` without `baseUrl`.
- Environment scanner:
  - detects `process.env.NAME`;
  - detects `process.env["NAME"]`;
  - detects `import.meta.env.VITE_NAME`;
  - reports variables missing from example env files;
  - reports secret-like `VITE_` variable names;
  - reports committed `.env` files without reading values.
- GitHub Actions scanner:
  - reports missing workflows;
  - reports missing `timeout-minutes`;
  - reports `permissions: write-all`;
  - reports `npm install`;
  - reports missing setup-node cache;
  - reports branch-floating actions such as `@main` or `@master`.
- Framework hint scanner:
  - reports missing React hooks ESLint signal;
  - reports missing Nest CLI config;
  - reports missing Nest validation libraries;
  - reports missing Workers config;
  - reports missing Workers types.

## Required Fixture Tests

Create fixtures under `test/fixtures` or `fixtures`:

```txt
react-vite-good
react-vite-bad
nestjs-good
nestjs-bad
workers-good
workers-bad
multiple-lockfiles
missing-env-example
```

Each fixture must prove behavior through the generated report. Snapshot tests
are allowed only when they stay readable and stable. Prefer explicit assertions
for rule ids, severities, categories, evidence, and score changes.

## Required CLI Tests

- `forge-doctor scan fixtures/react-vite-good`
- `forge-doctor scan fixtures/react-vite-bad --json`
- `forge-doctor scan fixtures/react-vite-bad --output <file>`
- `forge-doctor scan fixtures/react-vite-bad --fail-on high`
- `forge-doctor scan fixtures/react-vite-bad --offline --send`
- `forge-doctor init --yes`
- `forge-doctor version`

CLI tests must assert observable behavior: stdout, stderr, output files, JSON
shape, and exit codes.

## Upload Tests

- Upload is skipped unless `--send` or explicit config enables it.
- Upload is always skipped with `--offline`.
- Upload sends `POST /v1/doctor/scans`.
- Upload includes `Authorization`, `Content-Type`, and `User-Agent`.
- Upload sends the full safe `ScanReport`.
- Required upload failure returns exit code `4`.
- Payloads never include env values, tokens, private keys, `.env` contents, or
  full source contents.

## Validation Commands

After the package scaffold exists, every implementation slice should run the
narrowest test command first and then the relevant broader command:

```sh
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```

If the repository chooses npm instead of pnpm during scaffold, update this file
and `README.md` in the same change. The package manager must be explicit and
consistent.

## Completion Checklist

- A failing test existed before production code.
- The failure reason was expected and observed.
- The smallest implementation made the test pass.
- Refactoring kept tests green.
- Fixtures prove scanner behavior with real files.
- Upload behavior is covered without contacting the real Forge API.
- Secret and privacy guarantees are covered by tests.
- Relevant validation commands passed.
- Documentation was updated when contracts, commands, flags, or behavior
  changed.
