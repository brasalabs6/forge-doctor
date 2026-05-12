import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../src/config/schema.js";
import { detectEnvironment } from "../src/detectors/environment-detector.js";
import { detectRepository } from "../src/detectors/repository-detector.js";
import { createFileIndex } from "../src/indexer/create-file-index.js";

const tempRoot = join(process.cwd(), ".test-tmp", "environment-indexer");

async function writeProjectFile(path: string, contents: string | Buffer): Promise<void> {
  const fullPath = join(tempRoot, path);
  await mkdir(join(fullPath, ".."), { recursive: true });
  await writeFile(fullPath, contents);
}

describe("environment and repository detection", () => {
  it("detects GitHub Actions environment without exposing tokens", () => {
    const environment = detectEnvironment({
      CI: "true",
      GITHUB_ACTIONS: "true",
    });

    expect(environment).toMatchObject({
      ci: true,
      provider: "github-actions",
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
    });
  });

  it("detects repository metadata from safe CI and Forge environment variables", () => {
    const repository = detectRepository({
      root: tempRoot,
      env: {
        GITHUB_REPOSITORY: "brasalabs6/forge-doctor",
        GITHUB_REF: "refs/heads/main",
        GITHUB_SHA: "abc123",
        FORGE_REPOSITORY_ID: "repo_123",
        FORGE_INSTALLATION_ID: "inst_123",
        FORGE_TOKEN: "secret-token-must-not-appear",
      },
    });

    expect(repository).toEqual({
      root: tempRoot,
      name: "environment-indexer",
      git: {
        provider: "github",
        owner: "brasalabs6",
        repo: "forge-doctor",
        branch: "main",
        sha: "abc123",
      },
      forge: {
        repositoryId: "repo_123",
        installationId: "inst_123",
      },
    });
    expect(JSON.stringify(repository)).not.toContain("secret-token-must-not-appear");
  });
});

describe("file index", () => {
  beforeEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempRoot, { recursive: true });
  });

  afterEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
  });

  it("indexes repository files once with default ignores and typed buckets", async () => {
    await writeProjectFile("package.json", "{}");
    await writeProjectFile("src/main.ts", "process.env.DATABASE_URL;\n");
    await writeProjectFile("tsconfig.json", "{}");
    await writeProjectFile(".env.example", "DATABASE_URL=\n");
    await writeProjectFile(".github/workflows/ci.yml", "name: CI\n");
    await writeProjectFile("node_modules/pkg/index.js", "ignored");
    await writeProjectFile("dist/output.js", "ignored");
    await writeProjectFile("apps/web/node_modules/pkg/index.js", "ignored");
    await writeProjectFile("apps/web/dist/output.js", "ignored");
    await writeProjectFile(".test-tmp/install-smoke/node_modules/pkg/index.js", "ignored");
    await writeProjectFile("image.bin", Buffer.from([0, 1, 2, 3]));
    await writeProjectFile("src/large.ts", "x".repeat(2 * 1024));

    const index = await createFileIndex({
      root: tempRoot,
      ignores: DEFAULT_CONFIG.scan.ignores,
      maxFileSizeKb: 1,
    });

    expect(index.files.map((file) => file.path)).toEqual([
      ".env.example",
      ".github/workflows/ci.yml",
      "package.json",
      "src/large.ts",
      "src/main.ts",
      "tsconfig.json",
    ]);
    expect(index.byPath.get("src/main.ts")?.readable).toBe(true);
    expect(index.byPath.get("src/large.ts")?.readable).toBe(false);
    expect(index.packageJsons).toEqual(["package.json"]);
    expect(index.tsconfigs).toEqual(["tsconfig.json"]);
    expect(index.envExamples).toEqual([".env.example"]);
    expect(index.workflows).toEqual([".github/workflows/ci.yml"]);
    expect(index.byPath.has("node_modules/pkg/index.js")).toBe(false);
    expect(index.byPath.has("dist/output.js")).toBe(false);
    expect(index.byPath.has("apps/web/node_modules/pkg/index.js")).toBe(false);
    expect(index.byPath.has("apps/web/dist/output.js")).toBe(false);
    expect(index.byPath.has(".test-tmp/install-smoke/node_modules/pkg/index.js")).toBe(false);
    expect(index.byPath.has("image.bin")).toBe(false);
  });
});
