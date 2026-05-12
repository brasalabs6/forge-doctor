import { createFinding } from "../core/finding.js";
import type { Finding } from "../core/types.js";
import type { ScannerContext } from "./context.js";
import { rootPackageJsonPath } from "./package-root.js";
import { readPackageJson, type PackageJson } from "../utils/package-json.js";

function dependencySet(packageJsons: PackageJson[]): Set<string> {
  const dependencies = new Set<string>();
  for (const packageJson of packageJsons) {
    for (const section of [packageJson.dependencies, packageJson.devDependencies, packageJson.peerDependencies]) {
      for (const name of Object.keys(section ?? {})) {
        dependencies.add(name);
      }
    }
  }
  return dependencies;
}

export async function runFrameworkHintScanner(context: ScannerContext): Promise<Finding[]> {
  const packageJsonPath = rootPackageJsonPath(context.index);
  const packageJsons = await Promise.all(context.index.packageJsons.map((path) => readPackageJson(context.root, path)));
  const packageFile = packageJsonPath ?? "package.json";
  const dependencies = dependencySet(packageJsons);
  const findings: Finding[] = [];

  if (context.stack.frameworks.includes("react") && !dependencies.has("eslint-plugin-react-hooks")) {
    findings.push(
      createFinding({
        ruleId: "react/missing-react-hooks-eslint",
        scanner: "framework",
        category: "framework",
        severity: "low",
        confidence: "medium",
        title: "React hooks ESLint plugin is missing",
        description: "React is detected but eslint-plugin-react-hooks was not found.",
        file: packageFile,
        recommendation: "Add eslint-plugin-react-hooks if React hooks are used in this project.",
      }),
    );
  }

  if (context.stack.frameworks.includes("nestjs")) {
    if (!context.index.byPath.has("nest-cli.json")) {
      findings.push(
        createFinding({
          ruleId: "nestjs/missing-nest-cli-config",
          scanner: "framework",
          category: "framework",
          severity: "info",
          confidence: "high",
          title: "Nest CLI config is missing",
          description: "NestJS is detected but nest-cli.json was not found.",
          file: "nest-cli.json",
          recommendation: "Add nest-cli.json if this repository uses Nest CLI workflows.",
        }),
      );
    }

    if (!dependencies.has("class-validator") || !dependencies.has("class-transformer")) {
      findings.push(
        createFinding({
          ruleId: "nestjs/missing-validation-lib",
          scanner: "framework",
          category: "framework",
          severity: "low",
          confidence: "medium",
          title: "NestJS validation libraries are missing",
          description: "NestJS is detected but class-validator or class-transformer was not found.",
          file: packageFile,
          recommendation: "Add class-validator and class-transformer if request DTO validation is used.",
        }),
      );
    }
  }

  if (context.stack.frameworks.includes("cloudflare-workers")) {
    const hasWranglerConfig =
      context.index.byPath.has("wrangler.toml") ||
      context.index.byPath.has("wrangler.json") ||
      context.index.byPath.has("wrangler.jsonc");

    if (!hasWranglerConfig) {
      findings.push(
        createFinding({
          ruleId: "workers/missing-wrangler-config",
          scanner: "framework",
          category: "framework",
          severity: "high",
          confidence: "high",
          title: "Wrangler config is missing",
          description: "Cloudflare Workers is detected but no wrangler config file was found.",
          file: "wrangler.toml",
          recommendation: "Add wrangler.toml, wrangler.json, or wrangler.jsonc.",
        }),
      );
    }

    if (!dependencies.has("@cloudflare/workers-types")) {
      findings.push(
        createFinding({
          ruleId: "workers/missing-workers-types",
          scanner: "framework",
          category: "framework",
          severity: "low",
          confidence: "medium",
          title: "Cloudflare Workers types are missing",
          description: "Cloudflare Workers is detected but @cloudflare/workers-types was not found.",
          file: packageFile,
          recommendation: "Add @cloudflare/workers-types for Worker runtime types.",
        }),
      );
    }
  }

  return findings;
}
