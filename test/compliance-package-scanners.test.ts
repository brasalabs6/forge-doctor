import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../src/config/schema.js";
import { detectStack } from "../src/detectors/stack-detector.js";
import { createFileIndex } from "../src/indexer/create-file-index.js";
import { runComplianceScanner } from "../src/scanners/compliance-scanner.js";
import { runPackageScanner } from "../src/scanners/package-scanner.js";

const tempRoot = join(process.cwd(), ".test-tmp", "compliance-package");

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

describe("compliance scanner", () => {
  beforeEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempRoot, { recursive: true });
  });

  afterEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
  });

  it("reports missing required files, package scripts, package fields, and forge config", async () => {
    await writeProjectFile(
      "package.json",
      JSON.stringify({
        scripts: {
          start: "vite",
        },
      }),
    );

    const findings = await runComplianceScanner(await createContext());

    expect(findings.map((finding) => [finding.ruleId, finding.severity, finding.file])).toEqual([
      ["compliance/required-file-missing", "medium", "README.md"],
      ["compliance/required-file-missing", "high", ".gitignore"],
      ["compliance/required-file-missing", "medium", ".env.example"],
      ["compliance/missing-package-script", "medium", "package.json"],
      ["compliance/missing-package-script", "medium", "package.json"],
      ["compliance/missing-package-script", "medium", "package.json"],
      ["compliance/missing-package-script", "high", "package.json"],
      ["compliance/missing-package-field", "medium", "package.json"],
      ["compliance/missing-package-field", "low", "package.json"],
      ["compliance/missing-forge-config", "info", ".forge/doctor.yml"],
    ]);
    expect(findings.every((finding) => finding.category === "compliance")).toBe(true);
  });

  it("passes when the configured compliance baseline exists", async () => {
    await writeProjectFile("README.md", "# App\n");
    await writeProjectFile(".gitignore", "node_modules/\n");
    await writeProjectFile(".env.example", "DATABASE_URL=\n");
    await writeProjectFile(".forge/doctor.yml", "version: 1\n");
    await writeProjectFile(
      "package.json",
      JSON.stringify({
        packageManager: "pnpm@10.21.0",
        engines: {
          node: ">=20.19.0",
        },
        scripts: {
          lint: "eslint .",
          test: "vitest run",
          typecheck: "tsc --noEmit",
          build: "tsup",
        },
      }),
    );

    expect(await runComplianceScanner(await createContext())).toEqual([]);
  });

  it("uses the root package.json for compliance checks when nested package manifests exist", async () => {
    await writeProjectFile("README.md", "# App\n");
    await writeProjectFile(".gitignore", "node_modules/\n");
    await writeProjectFile(".env.example", "DATABASE_URL=\n");
    await writeProjectFile(".forge/doctor.yml", "version: 1\n");
    await writeProjectFile("apps/api/package.json", JSON.stringify({ scripts: {} }));
    await writeProjectFile(
      "package.json",
      JSON.stringify({
        packageManager: "pnpm@10.21.0",
        engines: {
          node: ">=20.19.0",
        },
        scripts: {
          lint: "eslint .",
          test: "vitest run",
          typecheck: "tsc --noEmit",
          build: "tsup",
        },
      }),
    );

    expect(await runComplianceScanner(await createContext())).toEqual([]);
  });
});

describe("package scanner", () => {
  beforeEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempRoot, { recursive: true });
  });

  afterEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
  });

  it("reports multiple lockfiles, package manager mismatch, app privacy, and lifecycle scripts", async () => {
    await writeProjectFile("pnpm-lock.yaml", "lockfileVersion: '9.0'\n");
    await writeProjectFile("package-lock.json", "{}");
    await writeProjectFile(
      "package.json",
      JSON.stringify({
        packageManager: "pnpm@10.21.0",
        dependencies: {
          vite: "latest",
        },
        scripts: {
          postinstall: "node ./setup.js",
        },
      }),
    );

    const findings = await runPackageScanner(await createContext());

    expect(findings.map((finding) => [finding.ruleId, finding.severity])).toEqual([
      ["package/multiple-lockfiles", "high"],
      ["package/package-manager-mismatch", "high"],
      ["package/private-missing-for-app", "low"],
      ["package/suspicious-script", "info"],
    ]);
    expect(findings.every((finding) => finding.category === "dependencies")).toBe(true);
  });

  it("reports missing lockfile when package.json exists without a lockfile", async () => {
    await writeProjectFile("package.json", JSON.stringify({ packageManager: "npm@10.0.0" }));

    expect((await runPackageScanner(await createContext())).map((finding) => finding.ruleId)).toContain(
      "package/missing-lockfile",
    );
  });

  it("uses the root package.json for package health checks when nested package manifests exist", async () => {
    await writeProjectFile("pnpm-lock.yaml", "lockfileVersion: '9.0'\n");
    await writeProjectFile(
      "apps/api/package.json",
      JSON.stringify({
        scripts: {
          postinstall: "node ./setup.js",
        },
      }),
    );
    await writeProjectFile(
      "package.json",
      JSON.stringify({
        private: true,
        packageManager: "pnpm@10.21.0",
        dependencies: {
          vite: "latest",
        },
      }),
    );

    expect(await runPackageScanner(await createContext())).toEqual([]);
  });
});
