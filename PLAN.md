# Forge Doctor Implementation Plan

Status: planned-mvp1
Created: 2026-05-12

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
- [ ] Keep documentation aligned with `SPECS.md` as implementation lands.

## Phase 1 - Package Scaffold

- [ ] Add npm package metadata for the `forge-doctor` binary.
- [ ] Add TypeScript, test, lint, and build configuration.
- [ ] Add source, fixture, and test directories.
- [ ] Add scripts for `test`, `typecheck`, `lint`, and `build`.
- [ ] Add a minimal CLI entrypoint only after a failing CLI smoke test exists.

Preferred initial shape:

```txt
src/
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

- [ ] Define `ScanReport`, `Finding`, `ScannerRun`, score, severity, stack, and
      repository metadata types.
- [ ] Define stable severity ordering for threshold and exit-code behavior.
- [ ] Define scanner interface and registry.
- [ ] Define deterministic finding id generation.
- [ ] Add tests that lock the `forge.doctor.report.v1` shape before reporters
      or upload exist.

## Phase 3 - Config, Environment, And File Index

- [ ] Implement config loading for defaults, `.forge/doctor.yml`, environment
      variables, and CLI overrides.
- [ ] Implement `forge-doctor init --yes` for `.forge/doctor.yml`.
- [ ] Implement repository and CI environment detection.
- [ ] Implement a single file index with default ignores and max file size.
- [ ] Ensure file indexing ignores generated, dependency, build, cache, git, and
      binary-like paths.

## Phase 4 - Detectors And Scanners

- [ ] Implement stack detector for package manager, monorepo, language,
      framework, tools, package files, lockfiles, and config files.
- [ ] Implement compliance scanner for required files, package scripts, package
      fields, and missing `.forge/doctor.yml`.
- [ ] Implement package scanner for multiple lockfiles, package manager
      mismatch, missing lockfile, app privacy, and lifecycle scripts.
- [ ] Implement TypeScript scanner for missing config, strictness, noImplicitAny,
      allowJs, typecheck script, and path aliases without baseUrl.
- [ ] Implement environment scanner for used variables, missing examples,
      client-side secret-like names, and committed `.env` files.
- [ ] Implement GitHub Actions scanner for missing workflows, broad
      permissions, missing timeouts, unsafe install commands, missing setup-node
      cache, and floating branch actions.
- [ ] Implement framework hint scanner for React, Vite, NestJS, and Cloudflare
      Workers.

## Phase 5 - Reporting, Scoring, And Exit Codes

- [ ] Implement score engine with MVP direct penalties and per-category scores.
- [ ] Implement terminal reporter with readable summary and high-priority
      findings.
- [ ] Implement JSON reporter that emits stable `ScanReport`.
- [ ] Implement `--output <file>` writing.
- [ ] Implement exit code resolver for success, threshold failure, usage error,
      internal error, and required upload failure.

## Phase 6 - Upload

- [ ] Implement Forge uploader for `POST /v1/doctor/scans`.
- [ ] Read API URL and token from flags, environment, or config.
- [ ] Send `Authorization`, `Content-Type`, and `User-Agent` headers.
- [ ] Never upload when `--offline` is set.
- [ ] Return exit code `4` when required upload fails.
- [ ] Add tests proving upload payloads never include secret values or `.env`
      contents.

## Phase 7 - CLI Integration

- [ ] Wire `scan [path]` end to end.
- [ ] Wire `init`.
- [ ] Wire `version`.
- [ ] Validate usage errors and unknown flags.
- [ ] Keep `quick`, `standard`, and `deep` mapped to MVP quick behavior with a
      warning for non-quick levels.
- [ ] Add CLI tests for terminal, JSON, output file, offline, upload, and
      threshold modes.

## Phase 8 - Fixtures And Dogfooding

- [ ] Add fixture repositories for good and bad React/Vite, NestJS, Workers,
      multiple lockfiles, and missing env examples.
- [ ] Add expected JSON snapshots or explicit assertions for each fixture.
- [ ] Run the CLI against Forge repositories locally.
- [ ] Record any false positives as product or scanner design fixes before
      dogfooding.

## Phase 9 - Release Readiness

- [ ] Run the full validation suite.
- [ ] Verify package binary execution through a packed local tarball.
- [ ] Verify `npx`-style execution path locally.
- [ ] Verify GitHub Actions usage example with no secrets printed.
- [ ] Confirm docs match implemented flags, exit codes, schema, and safety
      behavior.
- [ ] Publish `0.1.0` only after MVP acceptance criteria are met.

## Non-Negotiables

- No production code before a failing behavior test.
- No scanner may execute repository code.
- No scanner may collect or upload secret values.
- No scan may modify the target repository.
- No upload may happen in `--offline` mode.
- No partial scanner behavior should pretend to be deeper analysis than it is.
- No mocks as proof of scanner behavior when a fixture can prove it directly.
