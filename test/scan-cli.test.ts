import { execFile } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);
const root = process.cwd();
const binaryPath = join(root, "dist", "cli.js");
const tempRoot = join(root, ".test-tmp", "scan-cli");

async function runDoctor(args: string[]): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync(process.execPath, [binaryPath, ...args], {
    cwd: root,
    env: { ...process.env, NO_COLOR: "1" },
    maxBuffer: 1024 * 1024,
  });
}

async function expectDoctorFailure(args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  try {
    await runDoctor(args);
    throw new Error(`Expected forge-doctor ${args.join(" ")} to fail`);
  } catch (error) {
    return {
      code: (error as { code?: number }).code ?? -1,
      stdout: (error as { stdout?: string }).stdout ?? "",
      stderr: (error as { stderr?: string }).stderr ?? "",
    };
  }
}

describe("forge-doctor scan CLI", () => {
  beforeEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempRoot, { recursive: true });
  });

  afterEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
  });

  it("prints stable JSON for a healthy React/Vite fixture", async () => {
    const result = await runDoctor(["scan", "test/fixtures/react-vite-good", "--json"]);
    const report = JSON.parse(result.stdout) as { schemaVersion: string; summary: { totalFindings: number }; scores: { overall: number } };

    expect(result.stderr).toBe("");
    expect(report.schemaVersion).toBe("forge.doctor.report.v1");
    expect(report.summary.totalFindings).toBe(0);
    expect(report.scores.overall).toBe(100);
  });

  it("fails with code 1 when findings meet --fail-on threshold", async () => {
    const failure = await expectDoctorFailure(["scan", "test/fixtures/react-vite-bad", "--json", "--fail-on", "high"]);

    expect(failure.code).toBe(1);
    expect(failure.stdout).toContain("forge.doctor.report.v1");
  });

  it("writes JSON output to a file while rendering terminal output", async () => {
    const outputPath = join(tempRoot, "forge-report.json");
    const result = await runDoctor(["scan", "test/fixtures/react-vite-bad", "--output", outputPath]);
    const report = JSON.parse(await readFile(outputPath, "utf8")) as { schemaVersion: string; findings: unknown[] };

    expect(result.stdout).toContain("Health Score:");
    expect(report.schemaVersion).toBe("forge.doctor.report.v1");
    expect(report.findings.length).toBeGreaterThan(0);
  });

  it("does not upload or leak token when offline send is requested", async () => {
    const result = await runDoctor([
      "scan",
      "test/fixtures/react-vite-bad",
      "--json",
      "--offline",
      "--send",
      "--api-url",
      "https://api.example.test",
      "--token",
      "secret-token",
    ]);

    expect(result.stdout).toContain("forge.doctor.report.v1");
    expect(result.stdout).not.toContain("secret-token");
  });

  it("warns when deep level maps to MVP quick scan", async () => {
    const result = await runDoctor(["scan", "test/fixtures/react-vite-good", "--json", "--level", "deep"]);

    expect(result.stderr).toContain("MVP 1 maps deep scans to quick behavior.");
  });

  it("honors scan level from config when no CLI level is provided", async () => {
    const configPath = join(tempRoot, "doctor-level.yml");
    await writeFile(configPath, "version: 1\nscan:\n  level: deep\n", "utf8");

    const result = await runDoctor(["scan", "test/fixtures/react-vite-good", "--json", "--config", configPath]);

    expect(result.stderr).toContain("MVP 1 maps deep scans to quick behavior.");
  });

  it("returns code 2 for usage errors", async () => {
    const unknownFlag = await expectDoctorFailure(["scan", "test/fixtures/react-vite-good", "--unknown-flag"]);
    const invalidLevel = await expectDoctorFailure(["scan", "test/fixtures/react-vite-good", "--level", "slow"]);
    const invalidFailOn = await expectDoctorFailure(["scan", "test/fixtures/react-vite-good", "--fail-on", "fatal"]);

    expect(unknownFlag.code).toBe(2);
    expect(unknownFlag.stderr).toContain("unknown option");
    expect(invalidLevel.code).toBe(2);
    expect(invalidLevel.stderr).toContain("Invalid level");
    expect(invalidFailOn.code).toBe(2);
    expect(invalidFailOn.stderr).toContain("Invalid fail-on severity");
  });

  it("honors scanner include filters from config when no CLI include is provided", async () => {
    const configPath = join(tempRoot, "doctor.yml");
    await writeFile(
      configPath,
      [
        "version: 1",
        "scan:",
        "  include:",
        "    - typescript",
        "",
      ].join("\n"),
      "utf8",
    );

    const result = await runDoctor(["scan", "test/fixtures/react-vite-bad", "--json", "--config", configPath]);
    const report = JSON.parse(result.stdout) as { findings: Array<{ category: string }>; scanners: Array<{ id: string }> };

    expect(report.scanners.map((scanner) => scanner.id)).toEqual(["typescript"]);
    expect(report.findings.every((finding) => finding.category === "typescript")).toBe(true);
  });
});
