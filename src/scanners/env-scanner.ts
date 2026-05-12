import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { createFinding } from "../core/finding.js";
import type { Finding } from "../core/types.js";
import type { IndexedFile } from "../indexer/create-file-index.js";
import type { ScannerContext } from "./context.js";

const sourceFilePattern = /\.(cjs|mjs|js|jsx|ts|tsx)$/;
const allowedEnvExamples = new Set([".env.example", ".env.sample", ".env.template"]);
const committedDotenvFiles = new Set([".env", ".env.local", ".env.production", ".env.development"]);
const viteBuiltInEnvVariables = new Set(["BASE_URL", "DEV", "MODE", "PROD", "SSR"]);

type EnvUsageSource = "node" | "vite";
type EnvUsage = {
  variable: string;
  file: string;
  line: number;
  source: EnvUsageSource;
};

function isSourceFile(file: IndexedFile): boolean {
  return file.readable && sourceFilePattern.test(file.path);
}

async function readText(root: string, path: string): Promise<string> {
  try {
    return await readFile(join(root, path), "utf8");
  } catch (error) {
    throw new Error(`Unable to read source file at ${path}`, { cause: error });
  }
}

function getReadableEnvExampleFiles(context: ScannerContext): string[] {
  return context.index.envExamples.filter((path) => context.index.byPath.get(path)?.readable === true);
}

async function readEnvExampleVariables(context: ScannerContext, paths: string[]): Promise<Set<string>> {
  const variables = new Set<string>();

  for (const path of paths) {
    const contents = await readText(context.root, path);
    for (const line of contents.split(/\r?\n/)) {
      const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
      if (match?.[1] !== undefined) {
        variables.add(match[1]);
      }
    }
  }

  return variables;
}

function extractEnvUsages(file: string, contents: string): EnvUsage[] {
  const usages: EnvUsage[] = [];
  const patterns: Array<{ pattern: RegExp; source: EnvUsageSource }> = [
    { pattern: /process\.env\.([A-Za-z_][A-Za-z0-9_]*)/g, source: "node" },
    { pattern: /process\.env\[['"]([A-Za-z_][A-Za-z0-9_]*)['"]\]/g, source: "node" },
    { pattern: /import\.meta\.env\.([A-Za-z_][A-Za-z0-9_]*)/g, source: "vite" },
  ];

  const lines = contents.split(/\r?\n/);
  let stringDelimiter: "'" | "\"" | "`" | undefined;
  for (const [index, line] of lines.entries()) {
    const searchableLine = maskStringLiteralContents(line, {
      delimiter: stringDelimiter,
      update(delimiter) {
        stringDelimiter = delimiter;
      },
    });
    for (const { pattern, source } of patterns) {
      for (const match of searchableLine.matchAll(pattern)) {
        const variable = match[1];
        if (variable !== undefined) {
          usages.push({
            variable,
            file,
            line: index + 1,
            source,
          });
        }
      }
    }
  }

  return usages;
}

function maskStringLiteralContents(
  line: string,
  state: { delimiter: "'" | "\"" | "`" | undefined; update: (delimiter: "'" | "\"" | "`" | undefined) => void },
): string {
  let delimiter = state.delimiter;
  let escaped = false;
  let masked = "";

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === undefined) continue;

    if (delimiter !== undefined) {
      if (escaped) {
        escaped = false;
        masked += " ";
        continue;
      }
      if (character === "\\") {
        escaped = true;
        masked += " ";
        continue;
      }
      if (delimiter === "`" && character === "$" && line[index + 1] === "{") {
        masked += "${";
        index += 2;
        let expressionDepth = 1;
        let expressionDelimiter: "'" | "\"" | "`" | undefined;
        let expressionEscaped = false;
        for (; index < line.length; index += 1) {
          const expressionCharacter = line[index];
          if (expressionCharacter === undefined) continue;

          if (expressionDelimiter !== undefined) {
            if (expressionEscaped) {
              expressionEscaped = false;
              masked += " ";
              continue;
            }
            if (expressionCharacter === "\\") {
              expressionEscaped = true;
              masked += " ";
              continue;
            }
            if (expressionCharacter === expressionDelimiter) {
              expressionDelimiter = undefined;
              masked += expressionCharacter;
              continue;
            }
            masked += " ";
            continue;
          }

          if (expressionCharacter === "'" || expressionCharacter === "\"" || expressionCharacter === "`") {
            if (line.slice(0, index).endsWith("process.env[")) {
              masked += expressionCharacter;
              for (index += 1; index < line.length; index += 1) {
                const bracketCharacter = line[index];
                if (bracketCharacter === undefined) continue;
                masked += bracketCharacter;
                if (bracketCharacter === expressionCharacter && line[index - 1] !== "\\") break;
              }
              continue;
            }
            expressionDelimiter = expressionCharacter;
            masked += expressionCharacter;
            continue;
          }

          if (expressionCharacter === "{") expressionDepth += 1;
          masked += expressionCharacter;
          if (expressionCharacter === "}") {
            expressionDepth -= 1;
            if (expressionDepth === 0) break;
          }
        }
        continue;
      }
      if (character === delimiter) {
        delimiter = undefined;
        masked += character;
        continue;
      }
      masked += " ";
      continue;
    }

    if (character === "'" || character === "\"" || character === "`") {
      if (line.slice(0, index).endsWith("process.env[")) {
        masked += character;
        for (index += 1; index < line.length; index += 1) {
          const bracketCharacter = line[index];
          if (bracketCharacter === undefined) continue;
          masked += bracketCharacter;
          if (bracketCharacter === character && line[index - 1] !== "\\") break;
        }
        continue;
      }
      delimiter = character;
    }
    masked += character;
  }

  state.update(delimiter);
  return masked;
}

function isClientSideSecretName(variable: string): boolean {
  return /^VITE_.*(SECRET|TOKEN|PRIVATE|KEY)/i.test(variable);
}

function isBuiltInViteEnvUsage(usage: EnvUsage): boolean {
  return usage.source === "vite" && viteBuiltInEnvVariables.has(usage.variable);
}

function isCommittedDotenvPath(path: string): boolean {
  const name = basename(path);
  return committedDotenvFiles.has(name) && !allowedEnvExamples.has(name);
}

export async function runEnvScanner(context: ScannerContext): Promise<Finding[]> {
  const findings: Finding[] = [];
  const shouldCheckMissingExamples = context.config.compliance.env.requireExampleForUsedVars;
  const exampleFilesChecked = shouldCheckMissingExamples ? getReadableEnvExampleFiles(context) : [];
  const documentedVariables = shouldCheckMissingExamples ? await readEnvExampleVariables(context, exampleFilesChecked) : new Set<string>();

  for (const file of context.index.files) {
    if (isCommittedDotenvPath(file.path)) {
      findings.push(
        createFinding({
          ruleId: "env/dotenv-committed",
          scanner: "environment",
          category: "environment",
          severity: "high",
          confidence: "high",
          title: "Dotenv file is committed",
          description: `${file.path} appears to be a real dotenv file and may contain sensitive values.`,
          file: file.path,
          recommendation: "Remove real dotenv files from the repository and keep only safe examples.",
        }),
      );
    }
  }

  for (const file of context.index.files.filter(isSourceFile)) {
    const contents = await readText(context.root, file.path);
    for (const usage of extractEnvUsages(file.path, contents)) {
      if (shouldCheckMissingExamples && !isBuiltInViteEnvUsage(usage) && !documentedVariables.has(usage.variable)) {
        findings.push(
          createFinding({
            ruleId: "env/used-var-missing-from-example",
            scanner: "environment",
            category: "environment",
            severity: "medium",
            confidence: "high",
            title: "Environment variable missing from example file",
            description: `${usage.variable} is used in ${usage.file} but is not documented in an example env file.`,
            file: usage.file,
            startLine: usage.line,
            evidence: {
              variable: usage.variable,
              exampleFilesChecked,
            },
            identity: [usage.variable],
            recommendation: `Add ${usage.variable} to .env.example with a safe placeholder value.`,
          }),
        );
      }

      if (isClientSideSecretName(usage.variable)) {
        findings.push(
          createFinding({
            ruleId: "env/client-secret-exposed",
            scanner: "environment",
            category: "environment",
            severity: "high",
            confidence: "medium",
            title: "Potential client-side secret exposure",
            description: `${usage.variable} appears to expose a sensitive value to the client bundle.`,
            file: usage.file,
            startLine: usage.line,
            evidence: {
              variable: usage.variable,
            },
            identity: [usage.variable],
            recommendation: "Do not expose secrets through VITE_ variables. Move secrets to server-side environment variables.",
          }),
        );
      }
    }
  }

  return findings;
}
