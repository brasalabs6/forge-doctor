import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../src/config/schema.js";
import { detectStack } from "../src/detectors/stack-detector.js";
import { createFileIndex } from "../src/indexer/create-file-index.js";

const tempRoot = join(process.cwd(), ".test-tmp", "stack-detector");

async function writeProjectFile(path: string, contents: string): Promise<void> {
  const fullPath = join(tempRoot, path);
  await mkdir(join(fullPath, ".."), { recursive: true });
  await writeFile(fullPath, contents);
}

describe("stack detector", () => {
  beforeEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempRoot, { recursive: true });
  });

  afterEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
  });

  it("detects package manager, monorepo signals, languages, frameworks, tools, and config files", async () => {
    await writeProjectFile(
      "package.json",
      JSON.stringify({
        packageManager: "pnpm@10.21.0",
        workspaces: ["apps/*"],
        dependencies: {
          "@nestjs/core": "latest",
          "@cloudflare/workers-types": "latest",
          react: "latest",
          vite: "latest",
        },
        devDependencies: {
          wrangler: "latest",
        },
      }),
    );
    await writeProjectFile("pnpm-lock.yaml", "lockfileVersion: '9.0'\n");
    await writeProjectFile("pnpm-workspace.yaml", "packages:\n  - apps/*\n");
    await writeProjectFile("src/main.tsx", "export const App = () => null;\n");
    await writeProjectFile("vite.config.ts", "export default {};\n");
    await writeProjectFile("wrangler.toml", "name = \"worker\"\n");
    await writeProjectFile("nest-cli.json", "{}");
    await writeProjectFile("tsconfig.json", "{}");
    await writeProjectFile(".github/workflows/ci.yml", "name: CI\n");

    const index = await createFileIndex({
      root: tempRoot,
      ignores: DEFAULT_CONFIG.scan.ignores,
      maxFileSizeKb: DEFAULT_CONFIG.scan.maxFileSizeKb,
    });

    expect(await detectStack({ root: tempRoot, index })).toEqual({
      packageManager: "pnpm",
      monorepo: true,
      frameworks: ["react", "vite", "nestjs", "cloudflare-workers"],
      languages: ["typescript"],
      tools: ["github-actions"],
      packageJsonPaths: ["package.json"],
      lockfiles: ["pnpm-lock.yaml"],
      configFiles: ["nest-cli.json", "pnpm-workspace.yaml", "tsconfig.json", "vite.config.ts", "wrangler.toml"],
    });
  });

  it("falls back to packageManager when no lockfile exists", async () => {
    await writeProjectFile(
      "package.json",
      JSON.stringify({
        packageManager: "bun@1.2.0",
      }),
    );

    const index = await createFileIndex({
      root: tempRoot,
      ignores: DEFAULT_CONFIG.scan.ignores,
      maxFileSizeKb: DEFAULT_CONFIG.scan.maxFileSizeKb,
    });

    const stack = await detectStack({ root: tempRoot, index });

    expect(stack.packageManager).toBe("bun");
    expect(stack.languages).toEqual([]);
  });

  it("prefers the root package manager over nested workspace package manifests", async () => {
    await writeProjectFile(
      "apps/api/package.json",
      JSON.stringify({
        packageManager: "npm@10.0.0",
      }),
    );
    await writeProjectFile(
      "package.json",
      JSON.stringify({
        packageManager: "pnpm@10.21.0",
        workspaces: ["apps/*"],
      }),
    );

    const index = await createFileIndex({
      root: tempRoot,
      ignores: DEFAULT_CONFIG.scan.ignores,
      maxFileSizeKb: DEFAULT_CONFIG.scan.maxFileSizeKb,
    });

    const stack = await detectStack({ root: tempRoot, index });

    expect(stack.packageManager).toBe("pnpm");
  });

  it("reports unknown package manager when rootless package manifests conflict", async () => {
    await writeProjectFile(
      "apps/api/package.json",
      JSON.stringify({
        packageManager: "npm@10.0.0",
      }),
    );
    await writeProjectFile(
      "apps/web/package.json",
      JSON.stringify({
        packageManager: "pnpm@10.21.0",
      }),
    );

    const index = await createFileIndex({
      root: tempRoot,
      ignores: DEFAULT_CONFIG.scan.ignores,
      maxFileSizeKb: DEFAULT_CONFIG.scan.maxFileSizeKb,
    });

    const stack = await detectStack({ root: tempRoot, index });

    expect(stack.packageManager).toBe("unknown");
  });

  it("fails with package path context when package.json is malformed", async () => {
    await writeProjectFile("package.json", "{");

    const index = await createFileIndex({
      root: tempRoot,
      ignores: DEFAULT_CONFIG.scan.ignores,
      maxFileSizeKb: DEFAULT_CONFIG.scan.maxFileSizeKb,
    });

    await expect(detectStack({ root: tempRoot, index })).rejects.toThrow("Invalid package.json at package.json");
  });
});
