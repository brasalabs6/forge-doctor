# Forge Doctor Implementation Plan

Status: implemented-mvp1-ready-for-0.1.2-release
Created: 2026-05-12
Last updated: 2026-05-12

## Principles

- Keep the MVP as one npm package until real complexity requires splitting it.
- Implement behavior through the smallest real failing test first.
- Keep `scan` read-only, offline-first, and deterministic.
- Share one file index across scanners instead of repeatedly walking the tree.
- Add abstractions only when they make scanner behavior clearer.
- Treat `SPECS.md` as the source of truth for MVP 1 contracts.

## Phase 0 - Documentation Gate

- [x] Create `README.md`.
- [x] Create `PDR.md`.
- [x] Create `PLAN.md`.
- [x] Create `TDD.md`.
- [x] Keep documentation aligned with `SPECS.md` as implementation lands.

## Phase 1 - Package Scaffold

- [x] Add npm package metadata for the `forge-doctor` binary.
- [x] Add TypeScript, test, lint, and build configuration.
- [x] Add source, fixture, and test directories.
- [x] Add scripts for `test`, `typecheck`, `lint`, and `build`.
- [x] Add a minimal CLI entrypoint only after a failing CLI smoke test exists.

Implemented shape:

```txt
src/
  bin.ts
  cli.ts
  index.ts
  config/
  core/
  detectors/
  indexer/
  reporters/
  scanners/
  upload/
test/
  fixtures/
```

## Phase 2 - Core Contracts

- [x] Define `ScanReport`, `Finding`, `ScannerRun`, score, severity, stack, and
      repository metadata types.
- [x] Define stable severity ordering for threshold and exit-code behavior.
- [x] Define scanner interface and registry.
- [x] Define deterministic finding id generation.
- [x] Add tests that lock the `forge.doctor.report.v1` shape before reporters
      or upload exist.

## Phase 3 - Config, Environment, And File Index

- [x] Implement config loading for defaults, `.forge/doctor.yml`, environment
      variables, and CLI overrides.
- [x] Implement `forge-doctor init --yes` for `.forge/doctor.yml`.
- [x] Implement repository and CI environment detection.
- [x] Implement a single file index with default ignores and max file size.
- [x] Ensure file indexing ignores generated, dependency, build, cache, git, and
      binary-like paths.

## Phase 4 - Detectors And Scanners

- [x] Implement stack detector for package manager, monorepo, language,
      framework, tools, package files, lockfiles, and config files.
- [x] Implement compliance scanner for required files, package scripts, package
      fields, and missing `.forge/doctor.yml`.
- [x] Implement package scanner for multiple lockfiles, package manager
      mismatch, missing lockfile, app privacy, and lifecycle scripts.
- [x] Implement TypeScript scanner for missing config, strictness, noImplicitAny,
      allowJs, typecheck script, and path aliases without baseUrl.
- [x] Implement environment scanner for used variables, missing examples,
      client-side secret-like names, and committed `.env` files.
- [x] Implement GitHub Actions scanner for missing workflows, broad
      permissions, missing timeouts, unsafe install commands, missing setup-node
      cache, and floating branch actions.
- [x] Implement framework hint scanner for React, Vite, NestJS, and Cloudflare
      Workers.

## Phase 5 - Reporting, Scoring, And Exit Codes

- [x] Implement score engine with MVP direct penalties and per-category scores.
- [x] Implement terminal reporter with readable summary and high-priority
      findings.
- [x] Implement JSON reporter that emits stable `ScanReport`.
- [x] Implement `--output <file>` writing.
- [x] Implement exit code resolver for success, threshold failure, usage error,
      internal error, and required upload failure.

## Phase 6 - Upload

- [x] Implement Forge uploader for `POST /v1/doctor/scans`.
- [x] Read API URL and token from flags, environment, or config.
- [x] Send `Authorization`, `Content-Type`, and `User-Agent` headers.
- [x] Never upload when `--offline` is set.
- [x] Return exit code `4` when required upload fails.
- [x] Add tests proving upload payloads never include secret values or `.env`
      contents.

## Phase 7 - CLI Integration

- [x] Wire `scan [path]` end to end.
- [x] Wire `init`.
- [x] Wire `version`.
- [x] Validate usage errors and unknown flags.
- [x] Keep `quick`, `standard`, and `deep` mapped to MVP quick behavior with a
      warning for non-quick levels.
- [x] Add CLI tests for terminal, JSON, output file, offline, upload, and
      threshold modes.

## Phase 8 - Fixtures And Dogfooding

- [x] Add fixture repositories for good and bad React/Vite, NestJS, Workers,
      multiple lockfiles, and missing env examples.
- [x] Add expected JSON snapshots or explicit assertions for each fixture.
- [x] Run the CLI against Forge repositories locally.
- [x] Record any false positives as product or scanner design fixes before
      dogfooding.

Dogfooding evidence:

- `forge-doctor` self-scan: 100/100, zero findings.
- `forge-web` scan: report generated successfully with expected repository
  readiness findings.
- Dogfooding found a Vite false positive for `import.meta.env.DEV`; it was fixed
  by tracking env usage source and ignoring only Vite built-in constants
  accessed through `import.meta.env.*`.
- Boundary coverage proves `process.env.DEV` and `process.env["MODE"]` remain
  normal user variables that require `.env.example` entries.

## Phase 9 - Release Readiness

- [x] Run the full validation suite.
- [x] Verify package binary execution through a packed local tarball.
- [x] Verify `npx`-style execution path locally.
- [x] Verify GitHub Actions usage example with no secrets printed.
- [x] Confirm docs match implemented flags, exit codes, schema, and safety
      behavior.
- [x] Publish `0.1.2` only after MVP acceptance criteria are met.

Release evidence:

- Full validation command: `pnpm test && pnpm typecheck && pnpm lint && pnpm build`.
- Current validation result: 17 test files passed, 79 tests passed.
- Packed tarball smoke path: `pnpm pack` and package-manager execution against
  the generated tarball.
- Public execution path: `npx --yes forge-doctor@0.1.2 version` and
  `npx --yes forge-doctor@0.1.2 scan ... --json --offline`.
- The README GitHub Actions example reads `FORGE_TOKEN` from GitHub secrets only
  as an environment variable and does not print it.
- Adversarial implementation review was performed by the required review
  subagent; all valid findings were resolved before release readiness was
  marked complete.

## Non-Negotiables

- No production code before a failing behavior test.
- No scanner may execute repository code.
- No scanner may collect or upload secret values.
- No scan may modify the target repository.
- No upload may happen in `--offline` mode.
- No partial scanner behavior should pretend to be deeper analysis than it is.
- No mocks as proof of scanner behavior when a fixture can prove it directly.
