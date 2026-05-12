# Initial Package Tooling Decision

Date: 2026-05-12

## Decision

Use a single npm package managed by `pnpm`, targeting Node `>=20.19.0`, with:

- `commander` for CLI parsing;
- `zod` and `yaml` for config validation and `.forge/doctor.yml` parsing;
- `fast-glob` for one shared repository file index;
- `jsonc-parser` for TypeScript and JSONC configuration files such as `tsconfig.json` and `wrangler.jsonc`;
- `vitest` for behavior tests;
- `tsup` for the distributable ESM CLI build;
- `eslint` with `typescript-eslint` for lint validation.
- TypeScript 5.9 for compiler/build tooling compatibility while TypeScript 6 support in the build stack matures.

## Why

The MVP needs a reliable standalone CLI, schema-backed config, safe file indexing, and repeatable tests/builds without adding broad platform layers. These dependencies map directly to those boundaries and avoid custom parsers where correctness matters.

## Alternatives Considered

- Hand-rolled CLI parsing: rejected because strict usage errors and future flags would become brittle.
- Hand-rolled YAML parsing: rejected because config parsing is a boundary where schema/format edge cases matter.
- Hand-rolled JSONC stripping: rejected because comment/trailing-comma parsing is easy to get subtly wrong and config parsing is a scanner boundary.
- Recursive `fs.readdir` only: rejected because ignore semantics and glob classes are central to safe scanner behavior.
- More framework-heavy CLIs/build systems: rejected as unnecessary for the MVP.

## Assumptions

- Node 20+ is acceptable for the initial CLI and matches current CI examples.
- `pnpm` remains the package manager because repository docs already recommend it.
- The dependency set should stay small unless a later scanner proves real complexity.
- TypeScript 6 is not used yet because `tsup` DTS generation currently fails on TS 6 deprecation handling; pinning to the latest TypeScript 5 line keeps validation meaningful without silencing compiler warnings.

## Test Coverage

The initial CLI smoke test verifies package metadata and the built binary. Later config, indexer, scanner, CLI, and upload tests must cover the rest of this decision.
