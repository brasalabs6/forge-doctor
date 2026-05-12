import { describe, expect, it } from "vitest";
import { createFinding } from "../src/core/finding.js";
import { createScanReport } from "../src/core/report.js";
import { resolveExitCode } from "../src/core/exit-code.js";
import { calculateScores } from "../src/core/score.js";
import { renderJsonReport } from "../src/reporters/json-reporter.js";
import { renderTerminalReport } from "../src/reporters/terminal-reporter.js";

const findings = [
  createFinding({
    ruleId: "env/client-secret-exposed",
    scanner: "environment",
    category: "environment",
    severity: "high",
    confidence: "medium",
    title: "Potential client-side secret exposure",
    description: "VITE_API_SECRET appears to expose a sensitive value to the client bundle.",
    file: "src/main.ts",
    startLine: 12,
    identity: ["VITE_API_SECRET"],
  }),
  createFinding({
    ruleId: "package/missing-lockfile",
    scanner: "package",
    category: "dependencies",
    severity: "medium",
    confidence: "high",
    title: "Package lockfile is missing",
    description: "package.json exists but no supported lockfile was found.",
    file: "package.json",
  }),
  createFinding({
    ruleId: "compliance/missing-forge-config",
    scanner: "compliance",
    category: "compliance",
    severity: "info",
    confidence: "high",
    title: "Forge Doctor config is missing",
    description: ".forge/doctor.yml is not present.",
  }),
];

const report = createScanReport({
  doctorVersion: "0.1.0",
  generatedAt: "2026-05-12T12:00:00.000Z",
  repository: { root: "/repo", name: "repo" },
  environment: { ci: false, nodeVersion: "v22.22.0", platform: "linux", arch: "x64" },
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
  scores: calculateScores(findings),
  findings,
  scanners: [{ id: "environment", title: "Environment", status: "passed", durationMs: 3, findingsCount: 1 }],
  metadata: {},
});

describe("score engine", () => {
  it("applies MVP direct penalties overall and by category", () => {
    expect(calculateScores(findings)).toEqual({
      overall: 86,
      categories: {
        compliance: 100,
        ci: 100,
        dependencies: 96,
        environment: 90,
        framework: 100,
        maintainability: 100,
        typescript: 100,
      },
    });
  });
});

describe("reporters", () => {
  it("renders stable JSON output", () => {
    expect(JSON.parse(renderJsonReport(report))).toMatchObject({
      schemaVersion: "forge.doctor.report.v1",
      scores: { overall: 86 },
      summary: {
        totalFindings: 3,
        bySeverity: {
          high: 1,
          medium: 1,
          info: 1,
        },
      },
    });
  });

  it("renders readable terminal output with high-priority findings", () => {
    const output = renderTerminalReport(report);

    expect(output).toContain("forge-doctor v0.1.0");
    expect(output).toContain("Repository: repo");
    expect(output).toContain("Package manager: pnpm");
    expect(output).toContain("Health Score: 86/100");
    expect(output).toContain("[HIGH] env/client-secret-exposed");
    expect(output).toContain("Run with --json for machine-readable output.");
  });
});

describe("exit code resolver", () => {
  it("resolves success, threshold failure, usage, internal, and upload failures", () => {
    expect(resolveExitCode({ findings, failOn: undefined })).toBe(0);
    expect(resolveExitCode({ findings, failOn: "high" })).toBe(1);
    expect(resolveExitCode({ findings, failOn: "critical" })).toBe(0);
    expect(resolveExitCode({ usageError: true })).toBe(2);
    expect(resolveExitCode({ internalError: true })).toBe(3);
    expect(resolveExitCode({ uploadFailed: true })).toBe(4);
  });
});
