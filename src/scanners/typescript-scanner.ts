import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse, type ParseError } from "jsonc-parser";
import { createFinding } from "../core/finding.js";
import type { Finding } from "../core/types.js";
import type { ScannerContext } from "./context.js";
import { rootPackageJsonPath } from "./package-root.js";
import { readPackageJson } from "../utils/package-json.js";

type TypeScriptConfig = {
  compilerOptions?: {
    strict?: boolean;
    noImplicitAny?: boolean;
    allowJs?: boolean;
    baseUrl?: string;
    paths?: Record<string, unknown>;
  };
};

async function readTsConfig(root: string, path: string): Promise<TypeScriptConfig> {
  let contents: string;
  try {
    contents = await readFile(join(root, path), "utf8");
  } catch (error) {
    throw new Error(`Unable to read tsconfig at ${path}`, { cause: error });
  }

  const errors: ParseError[] = [];
  const parsed = parse(contents, errors, { allowTrailingComma: true }) as TypeScriptConfig;
  if (errors.length > 0) {
    throw new Error(`Invalid tsconfig at ${path}`);
  }
  return parsed;
}

function rootTsConfigPath(context: ScannerContext): string | undefined {
  return context.index.tsconfigs.includes("tsconfig.json") ? "tsconfig.json" : context.index.tsconfigs[0];
}

async function hasTypecheckScript(context: ScannerContext): Promise<boolean> {
  const packageJsonPath = rootPackageJsonPath(context.index);
  if (packageJsonPath === undefined) return false;

  const packageJson = await readPackageJson(context.root, packageJsonPath);
  return packageJson.scripts?.typecheck !== undefined;
}

export async function runTypeScriptScanner(context: ScannerContext): Promise<Finding[]> {
  if (!context.stack.languages.includes("typescript")) return [];

  const findings: Finding[] = [];
  const tsconfigPath = rootTsConfigPath(context);

  if (tsconfigPath === undefined) {
    findings.push(
      createFinding({
        ruleId: "typescript/missing-tsconfig",
        scanner: "typescript",
        category: "typescript",
        severity: "high",
        confidence: "high",
        title: "TypeScript config is missing",
        description: "TypeScript files or dependencies were detected, but tsconfig.json was not found.",
        file: "tsconfig.json",
        recommendation: "Add a tsconfig.json with strict compiler settings.",
      }),
    );
  } else {
    const tsconfig = await readTsConfig(context.root, tsconfigPath);
    const compilerOptions = tsconfig.compilerOptions ?? {};

    if (compilerOptions.strict !== true) {
      findings.push(
        createFinding({
          ruleId: "typescript/strict-disabled",
          scanner: "typescript",
          category: "typescript",
          severity: "medium",
          confidence: "high",
          title: "TypeScript strict mode is disabled",
          description: "compilerOptions.strict is false or missing.",
          file: tsconfigPath,
          recommendation: "Set compilerOptions.strict to true.",
        }),
      );
    }

    if (compilerOptions.noImplicitAny === false) {
      findings.push(
        createFinding({
          ruleId: "typescript/no-implicit-any-disabled",
          scanner: "typescript",
          category: "typescript",
          severity: "medium",
          confidence: "high",
          title: "noImplicitAny is disabled",
          description: "compilerOptions.noImplicitAny is explicitly false.",
          file: tsconfigPath,
          recommendation: "Remove the override or set noImplicitAny to true.",
        }),
      );
    }

    if (compilerOptions.allowJs === true) {
      findings.push(
        createFinding({
          ruleId: "typescript/allow-js-enabled",
          scanner: "typescript",
          category: "typescript",
          severity: "info",
          confidence: "high",
          title: "allowJs is enabled",
          description: "compilerOptions.allowJs is true.",
          file: tsconfigPath,
          recommendation: "Keep allowJs only if JavaScript migration is intentional.",
        }),
      );
    }

    if (compilerOptions.paths !== undefined && compilerOptions.baseUrl === undefined) {
      findings.push(
        createFinding({
          ruleId: "typescript/path-alias-without-base-url",
          scanner: "typescript",
          category: "typescript",
          severity: "medium",
          confidence: "high",
          title: "Path aliases are configured without baseUrl",
          description: "compilerOptions.paths exists but compilerOptions.baseUrl is missing.",
          file: tsconfigPath,
          recommendation: "Add compilerOptions.baseUrl or remove paths.",
        }),
      );
    }
  }

  if (!(await hasTypecheckScript(context))) {
    findings.push(
      createFinding({
        ruleId: "typescript/no-noemit-script",
        scanner: "typescript",
        category: "typescript",
        severity: "medium",
        confidence: "high",
        title: "Typecheck script is missing",
        description: "TypeScript is detected but package.json does not define a typecheck script.",
        file: rootPackageJsonPath(context.index) ?? "package.json",
        recommendation: "Add a typecheck script such as tsc --noEmit.",
      }),
    );
  }

  return findings;
}
