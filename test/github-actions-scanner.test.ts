import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../src/config/schema.js";
import { detectStack } from "../src/detectors/stack-detector.js";
import { createFileIndex } from "../src/indexer/create-file-index.js";
import { runGitHubActionsScanner } from "../src/scanners/github-actions-scanner.js";

const tempRoot = join(process.cwd(), ".test-tmp", "github-actions-scanner");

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

describe("GitHub Actions scanner", () => {
  beforeEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempRoot, { recursive: true });
  });

  afterEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
  });

  it("reports missing workflows", async () => {
    await writeProjectFile("package.json", "{}");

    expect((await runGitHubActionsScanner(await createContext())).map((finding) => [finding.ruleId, finding.severity])).toEqual([
      ["ci/no-github-actions", "medium"],
    ]);
  });

  it("reports broad permissions, missing timeout, unsafe install, missing setup-node cache, and floating actions", async () => {
    await writeProjectFile("package.json", JSON.stringify({ packageManager: "pnpm@10.21.0" }));
    await writeProjectFile("pnpm-lock.yaml", "lockfileVersion: '9.0'\n");
    await writeProjectFile(
      ".github/workflows/ci.yml",
      [
        "name: CI",
        "permissions: write-all",
        "jobs:",
        "  test:",
        "    runs-on: ubuntu-latest",
        "    steps:",
        "      - uses: actions/checkout@main",
        "      - uses: actions/setup-node@v4",
        "        with:",
        "          node-version: 22",
        "      - run: npm install",
        "      - run: pnpm test",
      ].join("\n"),
    );

    const findings = await runGitHubActionsScanner(await createContext());

    expect(findings.map((finding) => [finding.ruleId, finding.severity, finding.file])).toEqual([
      ["ci/missing-timeout-minutes", "low", ".github/workflows/ci.yml"],
      ["ci/permissions-too-broad", "high", ".github/workflows/ci.yml"],
      ["ci/uses-npm-install", "medium", ".github/workflows/ci.yml"],
      ["ci/missing-install-cache", "low", ".github/workflows/ci.yml"],
      ["ci/action-not-pinned", "medium", ".github/workflows/ci.yml"],
    ]);
  });
});
