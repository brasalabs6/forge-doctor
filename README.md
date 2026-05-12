# forge-doctor

Status: MVP 1 implemented locally.

`forge-doctor` is the Forge health-check CLI for repositories. It scans a
project locally, detects basic technical health and compliance signals, renders
a human-readable report, emits stable JSON, and can optionally send the scan
result to the Forge API.

The MVP is intentionally offline-first, read-only, and safe by default. A scan
must not execute repository code, install dependencies, run package scripts,
modify files, read secret values, or upload data unless explicitly configured.

See [SPECS.md](SPECS.md) for the full MVP 1 specification.

## Product Purpose

Forge is a governed engineering control plane for AI agents and repository
automation. `forge-doctor` provides the technical signal layer for that control
plane:

- repository stack detection;
- compliance and configuration findings;
- package manager and TypeScript health checks;
- environment variable documentation checks;
- GitHub Actions safety checks;
- a normalized `forge.doctor.report.v1` payload;
- optional upload to Forge for dashboards, tasks, and agent context.

## MVP 1 Scope

The first implementation targets JavaScript and TypeScript repositories,
especially React, Vite, NestJS, and Cloudflare Workers projects.

Commands:

```sh
forge-doctor scan [path]
forge-doctor init
forge-doctor version
```

Scan flags:

```txt
--json
--output <file>
--send
--api-url <url>
--token <token>
--offline
--config <file>
--level <quick|standard|deep>
--fail-on <critical|high|medium|low|info>
--include <list>
--exclude <list>
--no-color
--verbose
--debug
```

For MVP 1, `quick`, `standard`, and `deep` all map to the same quick scan with
a warning. Deeper analysis belongs to later releases.

## Expected Usage

Run without installation:

```sh
npx forge-doctor scan
```

Install in a project:

```sh
pnpm add -D forge-doctor
```

Add a package script:

```json
{
  "scripts": {
    "doctor": "forge-doctor scan"
  }
}
```

Generate machine-readable output:

```sh
forge-doctor scan --json --output forge-report.json
```

Fail CI on high-severity findings:

```sh
forge-doctor scan --fail-on high
```

Send a scan to Forge:

```sh
FORGE_API_URL=https://api.forge.noagi.cloud \
FORGE_TOKEN=... \
forge-doctor scan --send
```

Force local-only behavior:

```sh
forge-doctor scan --offline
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

Generated configs quote glob patterns so YAML parses `**/...` ignores as
strings. The default scan ignores dependency, build, cache, and temporary
directories at any depth, including `**/node_modules/**`, `**/dist/**`, and
`**/.test-tmp/**`.

Important environment variables:

```txt
FORGE_API_URL
FORGE_TOKEN
FORGE_REPOSITORY_ID
FORGE_INSTALLATION_ID
FORGE_DOCTOR_CONFIG
CI
GITHUB_ACTIONS
GITHUB_REPOSITORY
GITHUB_SHA
GITHUB_REF
GITHUB_RUN_ID
GITHUB_RUN_ATTEMPT
```

## Report Contract

JSON output uses this schema identifier:

```txt
forge.doctor.report.v1
```

The report contains:

- repository and git metadata;
- runtime environment metadata;
- detected stack fingerprint;
- normalized findings;
- scanner run status;
- category and overall scores;
- safe metadata for Forge dashboards and agents.

The CLI may report variable names, file paths, line numbers, hashes, and finding
messages. It must not report full file contents, secret values, tokens, private
keys, or `.env` file contents.

## Scanner Areas

MVP 1 scanners:

- stack detection;
- compliance files and package scripts;
- package manager consistency;
- TypeScript config health;
- environment variable documentation;
- GitHub Actions basics;
- framework hints for React, Vite, NestJS, and Cloudflare Workers.

Out of scope for MVP 1:

- SAST;
- auto-fixes;
- LLM analysis;
- full vulnerability scanning;
- complete secrets scanning;
- SARIF;
- SBOM;
- deep monorepo analysis;
- GitHub issue creation.

## Safety Model

`scan` is observational. It must:

- be read-only;
- work without Forge credentials;
- avoid network calls unless upload is explicitly requested;
- respect `--offline` even if config enables upload;
- avoid executing repository code or scripts;
- avoid collecting secret values;
- return deterministic exit codes.

Exit codes:

| Code | Meaning |
| --- | --- |
| `0` | Scan completed without findings at or above the configured threshold |
| `1` | Findings met or exceeded `--fail-on` / configured threshold |
| `2` | CLI usage error |
| `3` | Unexpected internal error |
| `4` | Upload failure when `--send` makes upload required |

## Project Documents

- [SPECS.md](SPECS.md): complete MVP 1 specification.
- [PDR.md](PDR.md): product decision record.
- [PLAN.md](PLAN.md): implementation plan.
- [TDD.md](TDD.md): test-driven development plan.
