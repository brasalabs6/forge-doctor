# forge-doctor

`forge-doctor` is a local, read-only repository health-check CLI for JavaScript
and TypeScript projects. It detects practical signals about project readiness,
configuration, package hygiene, TypeScript safety, environment variable
documentation, GitHub Actions setup, and framework-specific gaps.

It is designed for humans first: run it locally, see what matters, fix the
highest-impact issues, and optionally emit JSON for CI, dashboards, or Forge.

MVP 1 is implemented and published as `forge-doctor@0.1.2`.

## Why It Exists

Forge is a governed engineering control plane for AI agents and repository
automation. Before an agent can safely work in a repository, Forge needs a
structured snapshot of that repository's technical health.

`forge-doctor` provides that snapshot without running project code, installing
dependencies, mutating files, or reading secret values.

Use it to answer questions like:

- Is this repository ready for CI?
- Are minimum project files and package scripts present?
- Does TypeScript have a safe baseline?
- Are environment variables documented without exposing values?
- Are GitHub Actions workflows missing risky defaults?
- Does the repository look like React, Vite, NestJS, or Cloudflare Workers?
- Can Forge receive a stable machine-readable health report?

## Quick Start

Run without installing:

```sh
npx forge-doctor scan
```

Install in a project:

```sh
pnpm add -D forge-doctor
```

Add a script:

```json
{
  "scripts": {
    "doctor": "forge-doctor scan"
  }
}
```

Run the scan:

```sh
pnpm doctor
```

Create a baseline config:

```sh
forge-doctor init --yes
```

Emit JSON for automation:

```sh
forge-doctor scan --json --output forge-report.json
```

Fail CI on high-severity findings:

```sh
forge-doctor scan --fail-on high
```

## Installation

### One-off usage

```sh
npx forge-doctor scan
```

### Project-local usage

```sh
pnpm add -D forge-doctor
pnpm exec forge-doctor scan
```

### Global usage

```sh
npm install -g forge-doctor
forge-doctor scan
```

## Commands

### `forge-doctor scan [path]`

Scans the repository at `path`. If `path` is omitted, the current working
directory is scanned.

```sh
forge-doctor scan
forge-doctor scan ../my-app
forge-doctor scan --json
forge-doctor scan --fail-on high
```

Options:

| Option | Description |
| --- | --- |
| `--json` | Print the stable JSON report to stdout. |
| `--output <file>` | Write the JSON report to a file. Terminal output still goes to stdout unless `--json` is used. |
| `--send` | Upload the report to the Forge API. |
| `--api-url <url>` | Forge API URL. Overrides config and environment. |
| `--token <token>` | Forge API token. Overrides config and environment. |
| `--offline` | Disable all upload behavior, even if upload is enabled elsewhere. |
| `--config <file>` | Load a custom config file. |
| `--level <level>` | `quick`, `standard`, or `deep`. In MVP 1, all levels run the quick scan and non-quick levels print a warning. |
| `--fail-on <severity>` | Exit with code `1` when a finding at or above the severity exists. |
| `--include <list>` | Run only matching scanner ids or categories. Comma-separated. |
| `--exclude <list>` | Skip matching scanner ids or categories. Comma-separated. |
| `--no-color` | Disable terminal colors. Reserved for terminal compatibility. |
| `--verbose` | Reserved for future detailed logs. |
| `--debug` | Reserved for future internal debugging logs. |

Examples:

```sh
forge-doctor scan --include typescript,environment
forge-doctor scan --exclude ci
forge-doctor scan --level deep
forge-doctor scan --config .forge/doctor.yml
```

### `forge-doctor init`

Creates `.forge/doctor.yml`.

```sh
forge-doctor init
forge-doctor init --yes
forge-doctor init --profile vite
```

Options:

| Option | Description |
| --- | --- |
| `--yes` | Overwrite an existing config without prompting. |
| `--profile <name>` | Generate a baseline for `default`, `react`, `vite`, `nestjs`, or `workers`. |

If the config already exists and `--yes` is not used, the CLI prompts before
overwriting. Non-file targets such as directories are rejected.

### `forge-doctor version`

Prints the package version.

```sh
forge-doctor version
```

## Configuration

Default config path:

```txt
.forge/doctor.yml
```

Configuration precedence:

1. CLI flags.
2. Environment variables.
3. `.forge/doctor.yml`.
4. Internal defaults.

Minimal example:

```yaml
version: 1

project:
  name: auto

scan:
  maxFileSizeKb: 512
  ignores:
    - '**/.git/**'
    - '**/node_modules/**'
    - '**/dist/**'
    - '**/build/**'
    - '**/.next/**'
    - '**/.turbo/**'
    - '**/coverage/**'
    - '**/.wrangler/**'
    - '**/.cache/**'
    - '**/.test-tmp/**'
  level: quick
  offline: false
  include: []
  exclude: []

compliance:
  requiredFiles:
    - README.md
    - .gitignore
    - .env.example
  package:
    requiredScripts:
      - lint
      - test
      - typecheck
      - build
    requiredFields:
      - packageManager
      - engines.node
  env:
    requireExampleForUsedVars: true

thresholds:
  failOn: high

upload:
  enabled: false
  apiUrl: https://api.example.test
```

Glob patterns that start with `*` should be quoted in YAML. `forge-doctor init`
does this automatically.

### Environment Variables

| Variable | Purpose |
| --- | --- |
| `FORGE_API_URL` | Forge API URL for uploads. |
| `FORGE_TOKEN` | Forge API token for uploads. |
| `FORGE_DOCTOR_CONFIG` | Alternative config path when `--config` is not provided. |
| `FORGE_REPOSITORY_ID` | Optional Forge repository id included in safe metadata. |
| `FORGE_INSTALLATION_ID` | Optional Forge installation id included in safe metadata. |
| `CI` | CI detection signal. |
| `GITHUB_ACTIONS` | GitHub Actions detection signal. |
| `GITHUB_REPOSITORY` | Safe GitHub repository metadata. |
| `GITHUB_SHA` | Safe commit metadata. |
| `GITHUB_REF` | Safe branch/ref metadata. |
| `GITHUB_RUN_ID` | Safe CI run metadata. |
| `GITHUB_RUN_ATTEMPT` | Safe CI attempt metadata. |

Secrets such as `FORGE_TOKEN` are used only for upload authorization. They are
not written into report payloads.

## Output Modes

### Terminal Output

Default output is a human-readable summary with:

- overall health score;
- finding counts by severity;
- stack summary;
- high-priority findings;
- scanner run status.

```sh
forge-doctor scan
```

### JSON Output

```sh
forge-doctor scan --json
```

JSON output uses:

```txt
forge.doctor.report.v1
```

The report includes:

- repository metadata;
- runtime environment metadata;
- detected stack fingerprint;
- summary counts;
- category and overall scores;
- normalized findings;
- scanner runs;
- safe metadata.

The JSON report is meant to be stable enough for CI and dashboards. Timestamps
and scanner durations are intentionally runtime-specific.

### Output File

```sh
forge-doctor scan --output forge-report.json
```

`--output` always writes the JSON report. Without `--json`, stdout remains a
terminal report.

## Upload To Forge

Uploads are opt-in.

```sh
FORGE_API_URL=https://api.forge.noagi.cloud \
FORGE_TOKEN=... \
forge-doctor scan --send
```

Or with flags:

```sh
forge-doctor scan \
  --send \
  --api-url https://api.forge.noagi.cloud \
  --token "$FORGE_TOKEN"
```

Upload behavior:

- sends `POST /v1/doctor/scans`;
- includes `Authorization`, `Content-Type`, and `User-Agent` headers;
- sends the safe `ScanReport` JSON body;
- returns exit code `4` if required upload fails;
- never uploads when `--offline` is present.

Local-only mode:

```sh
forge-doctor scan --offline
```

## Exit Codes

| Code | Meaning |
| --- | --- |
| `0` | Scan completed and no finding met the configured failure threshold. |
| `1` | A finding met or exceeded `--fail-on` or `thresholds.failOn`. |
| `2` | CLI usage error, such as an unknown flag or invalid severity. |
| `3` | Internal scan failure, such as a scanner crash or invalid file that blocks scanner execution. |
| `4` | Upload was required but failed. |

Severity order:

```txt
critical > high > medium > low > info
```

Example:

```sh
forge-doctor scan --fail-on medium
```

This exits with `1` if any `critical`, `high`, or `medium` finding exists.

## Scanners

### Stack Detector

Detects high-level repository shape:

- package manager: `pnpm`, `npm`, `yarn`, `bun`, or `unknown`;
- monorepo signals;
- TypeScript and JavaScript;
- React;
- Vite;
- NestJS;
- Cloudflare Workers;
- GitHub Actions;
- package manifests;
- lockfiles;
- common config files.

### Compliance Scanner

Checks for baseline repository files and package metadata:

- required files such as `README.md`, `.gitignore`, and `.env.example`;
- required scripts such as `lint`, `test`, `typecheck`, and `build`;
- required package fields such as `packageManager` and `engines.node`;
- missing `.forge/doctor.yml`.

### Package Scanner

Checks package hygiene:

- multiple lockfiles;
- package manager mismatch;
- missing lockfile;
- app packages missing `private: true`;
- lifecycle scripts such as `postinstall`.

Lifecycle scripts are informational in MVP 1 because they may be legitimate, but
they are useful for human review.

### TypeScript Scanner

Checks TypeScript readiness:

- missing `tsconfig.json`;
- `strict` missing or disabled;
- `noImplicitAny: false`;
- `allowJs: true`;
- missing `typecheck` script;
- `compilerOptions.paths` without `baseUrl`.

The scanner reads config files; it does not run `tsc`.

### Environment Scanner

Checks environment variable documentation and client-side exposure risk:

- detects `process.env.NAME`;
- detects `process.env["NAME"]`;
- detects `import.meta.env.NAME`;
- reports used variables missing from `.env.example`, `.env.sample`, or `.env.template`;
- reports secret-like `VITE_` variable names such as `VITE_API_SECRET`;
- reports committed dotenv files such as `.env` without reading or reporting values.

The scanner reports variable names, not secret values.

### GitHub Actions Scanner

Checks basic CI safety:

- missing workflows;
- jobs without `timeout-minutes`;
- `permissions: write-all`;
- `npm install` in workflows;
- `actions/setup-node` without dependency cache;
- actions pinned to floating branches such as `@main` or `@master`.

### Framework Hint Scanner

Adds framework-specific hints:

- React projects missing `eslint-plugin-react-hooks`;
- NestJS projects missing `nest-cli.json`;
- NestJS projects missing `class-validator` or `class-transformer`;
- Workers projects missing `wrangler.toml`, `wrangler.json`, or `wrangler.jsonc`;
- Workers projects missing `@cloudflare/workers-types`.

## Include And Exclude

`--include` and `--exclude` accept scanner ids or categories.

Scanner ids:

```txt
compliance
package
typescript
environment
github-actions
framework
```

Categories:

```txt
compliance
dependencies
typescript
environment
ci
framework
maintainability
```

Examples:

```sh
forge-doctor scan --include typescript,environment
forge-doctor scan --exclude ci
```

## CI Example

```yaml
name: Forge Doctor

on:
  pull_request:
  push:
    branches:
      - main

permissions:
  contents: read

jobs:
  doctor:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: corepack enable
      - run: pnpm install --frozen-lockfile
      - run: pnpm exec forge-doctor scan --json --output forge-report.json --fail-on high
```

With upload:

```yaml
      - run: pnpm exec forge-doctor scan --json --output forge-report.json --send --fail-on high
        env:
          FORGE_API_URL: ${{ vars.FORGE_API_URL }}
          FORGE_TOKEN: ${{ secrets.FORGE_TOKEN }}
```

## Safety Model

`forge-doctor scan` is observational. It does not:

- execute repository code;
- run package scripts;
- install dependencies in the scanned repository;
- modify scanned files;
- perform auto-fixes;
- read or upload dotenv values;
- upload anything unless explicitly enabled.

The scanner may read safe project files such as `package.json`, `tsconfig.json`,
workflow YAML, and source files within the configured size limit. Findings may
include paths, line numbers, rule ids, variable names, and recommendations.

## What MVP 1 Does Not Do

MVP 1 intentionally does not include:

- deep SAST;
- full vulnerability scanning;
- full secret scanning;
- dependency graph analysis;
- coverage analysis;
- bundle analysis;
- SARIF output;
- SBOM generation;
- GitHub issue creation;
- auto-fixes;
- LLM analysis.

Those are possible future additions, but the current package focuses on fast,
safe, practical readiness checks.

## Troubleshooting

### `npx forge-doctor scan ...` prints nothing or cannot find the command

Use the explicit published version first:

```sh
npx --yes forge-doctor@0.1.2 scan . --json
```

If that still fails, run from outside this package directory with an isolated
npm cache:

```sh
npm_config_cache="$(mktemp -d)" npx --yes forge-doctor@0.1.2 scan . --json
```

Older cached installs may still point at `0.1.0`, which had an entrypoint bug in
package-manager shim execution.

### `forge-doctor scan` returns code `1`

A finding met your configured threshold. Run without `--fail-on`, or inspect the
terminal/JSON report and fix the findings.

### `forge-doctor scan --send` returns code `4`

Upload was required but failed. Check:

- `FORGE_API_URL` or `--api-url`;
- `FORGE_TOKEN` or `--token`;
- network access;
- Forge API availability.

Use `--offline` to force local-only behavior.

### Config fails to parse

Quote glob patterns that start with `*`:

```yaml
scan:
  ignores:
    - '**/node_modules/**'
```

`forge-doctor init` generates quoted patterns automatically.

### The scan is seeing generated files

Add ignores to `.forge/doctor.yml`:

```yaml
scan:
  ignores:
    - '**/node_modules/**'
    - '**/dist/**'
    - '**/.cache/**'
    - '**/test/fixtures/**'
```

Project-specific fixture ignores should live in project config, not in the
package defaults.

## Development

This repository uses `pnpm`.

```sh
pnpm install
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```

Package smoke:

```sh
pnpm pack --pack-destination .test-tmp/pack-smoke
pnpm dlx "$(pwd)/.test-tmp/pack-smoke/forge-doctor-0.1.2.tgz" version
```

Dogfood:

```sh
node dist/bin.js scan . --json --offline --output .test-tmp/dogfood-report.json
```

## Project Documents

- [SPECS.md](SPECS.md): complete MVP 1 specification.
- [PDR.md](PDR.md): product decision record.
- [PLAN.md](PLAN.md): implementation plan.
- [TDD.md](TDD.md): test-driven development plan.
