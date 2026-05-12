# Forge Doctor PDR

Status: planned-mvp1
Created: 2026-05-12
Target repo: brasalabs6/forge-doctor

## Product Decision

`forge-doctor` is a standalone npm CLI that scans repositories for technical
health, compliance, configuration, dependency, environment, and CI signals. It
produces a local report first and can optionally upload the normalized scan
result to the Forge API.

The CLI is not a linter replacement. It is the repository diagnostic runtime
for Forge: scanner registry, policy checks, finding normalizer, health score,
dashboard feed, and agent-ready context source.

## Problem

Forge needs reliable repository health signals before agents and automations can
act safely. Today those signals are scattered across package files, CI config,
environment conventions, TypeScript settings, and human review.

Without a local scanner, Forge cannot consistently answer:

- what stack a repository uses;
- whether the repository has minimum operating structure;
- whether package manager state is coherent;
- whether TypeScript and CI are configured safely enough;
- whether environment variables are documented without exposing secrets;
- whether a dashboard or agent can trust structured findings.

## Decision Drivers

- Offline-first behavior so the tool is useful without Forge credentials.
- Read-only scanning so developers can run it safely on any repository.
- Stable JSON contracts for dashboards, automations, and agents.
- Simple npm installation and `npx` execution.
- Small, explicit scanners before deeper security or architecture analysis.
- No repository code execution, script execution, dependency installation, or
  secret collection during scan.
- Clear exit codes for CI quality gates.

## Audience

- Developers running local repository diagnostics.
- Maintainers enforcing minimum standards before merges.
- Platform engineers standardizing compliance across many repositories.
- Forge dashboards displaying health history and findings.
- Forge agents consuming evidence-backed findings and safe fix instructions.

## MVP 1 Scope

The MVP provides:

- `forge-doctor scan [path]`;
- `forge-doctor init`;
- `forge-doctor version`;
- `.forge/doctor.yml` config loading;
- stack detection for JavaScript and TypeScript repositories;
- package manager detection and consistency checks;
- compliance checks for required files and package scripts;
- basic TypeScript config checks;
- environment variable usage checks against example files;
- basic GitHub Actions checks;
- framework hints for React, Vite, NestJS, and Cloudflare Workers;
- terminal report output;
- stable JSON output using `forge.doctor.report.v1`;
- optional `POST /v1/doctor/scans` upload;
- `--offline` and `--fail-on` behavior;
- fixture and CLI tests proving the scanner behavior.

## Out Of Scope

MVP 1 does not include:

- automatic fixes;
- agent execution;
- LLM analysis;
- full SAST;
- full secrets scanning;
- full vulnerability scanning;
- dependency graph analysis;
- SARIF;
- SBOM;
- Lighthouse or bundle analysis;
- advanced monorepo analysis;
- GitHub issue creation;
- dashboard UI implementation.

These are candidates for later releases after the core scan contract is stable.

## Security And Privacy Model

`scan` must be safe by default:

- no file modification;
- no repository script execution;
- no dependency installation;
- no collection of secret values;
- no full code-content upload;
- no `.env` content collection;
- no network calls unless upload is explicitly requested;
- `--offline` always prevents upload.

The CLI may collect paths, line numbers, variable names, hashes, scanner
metadata, and normalized finding messages. Any future scanner that needs richer
evidence must preserve this privacy model or be explicitly excluded from MVP 1.

## Success Criteria

The MVP is successful when:

- `npx forge-doctor scan` works in a JavaScript or TypeScript repository;
- stack, package manager, TypeScript, environment, CI, and framework signals are
  detected from real files;
- terminal output is readable for humans;
- JSON output validates against the `forge.doctor.report.v1` contract;
- `--output`, `--send`, `--offline`, and `--fail-on` behave predictably;
- upload sends the complete safe report to the Forge API and fails closed when
  required upload fails;
- all production behavior is introduced through failing tests first;
- the tool can dogfood the Forge repositories and produce actionable findings.

## Definition Of Ready For Dogfooding

`forge-doctor` is ready for Forge dogfooding when it can run against the Forge
repositories and answer:

1. Which stack does this repository use?
2. Is the minimum operating structure present?
3. Is package manager state consistent?
4. Is TypeScript configured with a safe baseline?
5. Are used environment variables documented?
6. Is there obvious env or secret exposure risk?
7. Does GitHub Actions have basic safety problems?
8. Can the result be rendered in a dashboard and consumed by an agent?
