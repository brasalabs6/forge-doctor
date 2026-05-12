import { describe, expect, it } from "vitest";
import { createFinding } from "../src/core/finding.js";
import { createScanReport, REPORT_SCHEMA_VERSION } from "../src/core/report.js";
import { createScannerRegistry } from "../src/core/scanner-registry.js";
import { isSeverityAtOrAbove } from "../src/core/severity.js";

describe("core report contract", () => {
  it("creates the stable forge.doctor.report.v1 shape with derived summary counts", () => {
    const finding = createFinding({
      ruleId: "env/client-secret-exposed",
      scanner: "environment",
      category: "environment",
      severity: "high",
      confidence: "medium",
      title: "Potential client-side secret exposure",
      description: "VITE_API_SECRET appears to expose a sensitive value to the client bundle.",
      file: "src/main.ts",
      startLine: 12,
    });

    const report = createScanReport({
      doctorVersion: "0.1.0",
      generatedAt: "2026-05-12T12:00:00.000Z",
      repository: { root: "/repo", name: "repo" },
      environment: {
        ci: false,
        nodeVersion: "v22.22.0",
        platform: "linux",
        arch: "x64",
      },
      stack: {
        packageManager: "pnpm",
        monorepo: false,
        frameworks: ["vite"],
        languages: ["typescript"],
        tools: ["github-actions"],
        packageJsonPaths: ["package.json"],
        lockfiles: ["pnpm-lock.yaml"],
        configFiles: ["tsconfig.json"],
      },
      scores: {
        overall: 90,
        categories: {
          ci: 100,
          compliance: 100,
          dependencies: 100,
          environment: 90,
          framework: 100,
          maintainability: 100,
          typescript: 100,
        },
      },
      findings: [finding],
      scanners: [
        {
          id: "environment",
          title: "Environment",
          status: "passed",
          durationMs: 3,
          findingsCount: 1,
        },
      ],
      metadata: { level: "quick" },
    });

    expect(report.schemaVersion).toBe(REPORT_SCHEMA_VERSION);
    expect(Object.keys(report)).toEqual([
      "schemaVersion",
      "doctorVersion",
      "generatedAt",
      "repository",
      "environment",
      "stack",
      "summary",
      "scores",
      "findings",
      "scanners",
      "metadata",
    ]);
    expect(report.summary).toEqual({
      totalFindings: 1,
      bySeverity: {
        critical: 0,
        high: 1,
        medium: 0,
        low: 0,
        info: 0,
      },
      byCategory: {
        environment: 1,
      },
      passedScanners: 1,
      failedScanners: 0,
      skippedScanners: 0,
    });
  });
});

describe("severity thresholds", () => {
  it("uses critical > high > medium > low > info ordering", () => {
    expect(isSeverityAtOrAbove("critical", "high")).toBe(true);
    expect(isSeverityAtOrAbove("high", "high")).toBe(true);
    expect(isSeverityAtOrAbove("medium", "high")).toBe(false);
    expect(isSeverityAtOrAbove("low", "medium")).toBe(false);
    expect(isSeverityAtOrAbove("info", "info")).toBe(true);
  });
});

describe("finding normalization", () => {
  it("generates deterministic readable ids from rule, file, and line evidence", () => {
    const finding = createFinding({
      ruleId: "env/client-secret-exposed",
      scanner: "environment",
      category: "environment",
      severity: "high",
      confidence: "medium",
      title: "Potential client-side secret exposure",
      description: "VITE_API_SECRET appears to expose a sensitive value to the client bundle.",
      file: "src/main.ts",
      startLine: 12,
    });

    expect(finding.id).toBe("env-client-secret-exposed-src-main-ts-12");
    expect(createFinding({ ...finding, id: undefined }).id).toBe(finding.id);
  });

  it("uses explicit safe identity keys to avoid collisions on the same file and line", () => {
    const databaseFinding = createFinding({
      ruleId: "env/used-var-missing-from-example",
      scanner: "environment",
      category: "environment",
      severity: "medium",
      confidence: "high",
      title: "Environment variable missing from example file",
      description: "DATABASE_URL is used but is not documented in an example env file.",
      file: "src/config.ts",
      startLine: 8,
      identity: ["DATABASE_URL"],
    });
    const apiFinding = createFinding({
      ruleId: "env/used-var-missing-from-example",
      scanner: "environment",
      category: "environment",
      severity: "medium",
      confidence: "high",
      title: "Environment variable missing from example file",
      description: "API_URL is used but is not documented in an example env file.",
      file: "src/config.ts",
      startLine: 8,
      identity: ["API_URL"],
    });

    expect(databaseFinding.id).toBe("env-used-var-missing-from-example-src-config-ts-8-database-url");
    expect(apiFinding.id).toBe("env-used-var-missing-from-example-src-config-ts-8-api-url");
    expect(apiFinding.id).not.toBe(databaseFinding.id);
    expect("identity" in databaseFinding).toBe(false);
  });
});

describe("scanner registry", () => {
  it("selects scanners by category include and exclude filters in registry order", () => {
    const registry = createScannerRegistry([
      {
        id: "compliance",
        title: "Compliance",
        category: "compliance",
        run: () => Promise.resolve([]),
      },
      {
        id: "package",
        title: "Package",
        category: "dependencies",
        run: () => Promise.resolve([]),
      },
      {
        id: "environment",
        title: "Environment",
        category: "environment",
        run: () => Promise.resolve([]),
      },
    ]);

    expect(registry.select({ include: ["environment"], exclude: [] }).map((scanner) => scanner.id)).toEqual([
      "environment",
    ]);
    expect(registry.select({ include: [], exclude: ["dependencies"] }).map((scanner) => scanner.id)).toEqual([
      "compliance",
      "environment",
    ]);
  });
});
