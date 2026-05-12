import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../src/config/schema.js";
import { detectStack } from "../src/detectors/stack-detector.js";
import { createFileIndex } from "../src/indexer/create-file-index.js";
import { runFrameworkHintScanner } from "../src/scanners/framework-hint-scanner.js";

const tempRoot = join(process.cwd(), ".test-tmp", "framework-hint-scanner");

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

describe("framework hint scanner", () => {
  beforeEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempRoot, { recursive: true });
  });

  afterEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
  });

  it("reports missing React hooks ESLint signal", async () => {
    await writeProjectFile("package.json", JSON.stringify({ dependencies: { react: "latest" } }));

    expect((await runFrameworkHintScanner(await createContext())).map((finding) => [finding.ruleId, finding.severity])).toEqual([
      ["react/missing-react-hooks-eslint", "low"],
    ]);
  });

  it("uses dependency signals from nested workspace packages for framework hints", async () => {
    await writeProjectFile("package.json", JSON.stringify({ workspaces: ["apps/*"] }));
    await writeProjectFile(
      "apps/web/package.json",
      JSON.stringify({
        dependencies: {
          react: "latest",
        },
        devDependencies: {
          "eslint-plugin-react-hooks": "latest",
        },
      }),
    );

    expect(await runFrameworkHintScanner(await createContext())).toEqual([]);
  });

  it("reports missing NestJS CLI config and validation libraries", async () => {
    await writeProjectFile("package.json", JSON.stringify({ dependencies: { "@nestjs/core": "latest" } }));

    expect((await runFrameworkHintScanner(await createContext())).map((finding) => [finding.ruleId, finding.severity])).toEqual([
      ["nestjs/missing-nest-cli-config", "info"],
      ["nestjs/missing-validation-lib", "low"],
    ]);
  });

  it("reports missing Workers config and types", async () => {
    await writeProjectFile("package.json", JSON.stringify({ devDependencies: { wrangler: "latest" } }));

    expect((await runFrameworkHintScanner(await createContext())).map((finding) => [finding.ruleId, finding.severity])).toEqual([
      ["workers/missing-wrangler-config", "high"],
      ["workers/missing-workers-types", "low"],
    ]);
  });
});
