import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../src/config/schema.js";
import { detectStack } from "../src/detectors/stack-detector.js";
import { createFileIndex } from "../src/indexer/create-file-index.js";
import { runTypeScriptScanner } from "../src/scanners/typescript-scanner.js";

const tempRoot = join(process.cwd(), ".test-tmp", "typescript-scanner");

async function writeProjectFile(path: string, contents: string): Promise<void> {
  const fullPath = join(tempRoot, path);
  await mkdir(join(fullPath, ".."), { recursive: true });
  await writeFile(fullPath, contents);
}

async function createContext() {
  const index = await createFileIndex({
    root: tempRoot,
    ignores: DEFAULT_CONFIG.scan.ignores,
    maxFileSizeKb: DEFAULT_CONFIG.scan.maxFileSizeKb,
  });
  const stack = await detectStack({ root: tempRoot, index });
  return {
    root: tempRoot,
    config: DEFAULT_CONFIG,
    index,
    stack,
  };
}

describe("TypeScript scanner", () => {
  beforeEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempRoot, { recursive: true });
  });

  afterEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
  });

  it("reports TypeScript project without tsconfig and missing typecheck script", async () => {
    await writeProjectFile("src/main.ts", "export const value: unknown = undefined;\n");
    await writeProjectFile("package.json", JSON.stringify({ scripts: { build: "tsup" } }));

    expect((await runTypeScriptScanner(await createContext())).map((finding) => [finding.ruleId, finding.severity])).toEqual([
      ["typescript/missing-tsconfig", "high"],
      ["typescript/no-noemit-script", "medium"],
    ]);
  });

  it("reports unsafe compiler options from JSONC tsconfig without requiring a typechecker", async () => {
    await writeProjectFile(
      "package.json",
      JSON.stringify({
        scripts: {
          typecheck: "tsc --noEmit",
        },
        devDependencies: {
          typescript: "latest",
        },
      }),
    );
    await writeProjectFile(
      "tsconfig.json",
      [
        "{",
        "  // comments are valid in tsconfig",
        "  \"compilerOptions\": {",
        "    \"strict\": false,",
        "    \"noImplicitAny\": false,",
        "    \"allowJs\": true,",
        "    \"paths\": {",
        "      \"@/*\": [\"src/*\"]",
        "    }",
        "  }",
        "}",
      ].join("\n"),
    );

    expect((await runTypeScriptScanner(await createContext())).map((finding) => [finding.ruleId, finding.severity])).toEqual([
      ["typescript/strict-disabled", "medium"],
      ["typescript/no-implicit-any-disabled", "medium"],
      ["typescript/allow-js-enabled", "info"],
      ["typescript/path-alias-without-base-url", "medium"],
    ]);
  });
});
