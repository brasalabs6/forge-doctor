import { Writable } from "node:stream";
import { describe, expect, it } from "vitest";
import { runScan } from "../src/core/scan.js";

class CaptureStream extends Writable {
  readonly chunks: Buffer[] = [];

  override _write(chunk: Buffer | string, _encoding: BufferEncoding, callback: (error?: Error | null) => void): void {
    this.chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    callback();
  }

  text(): string {
    return Buffer.concat(this.chunks).toString("utf8");
  }
}

type ReportSummary = {
  summary: {
    totalFindings: number;
  };
  stack: {
    frameworks: string[];
  };
  findings: Array<{
    ruleId: string;
    category: string;
  }>;
};

async function scanFixture(path: string): Promise<{ report: ReportSummary; stderr: string; exitCode: number }> {
  const stdout = new CaptureStream();
  const stderr = new CaptureStream();
  const exitCode = await runScan({
    cwd: process.cwd(),
    path,
    json: true,
    send: false,
    stdout,
    stderr,
    cli: {},
  });

  return {
    report: JSON.parse(stdout.text()) as ReportSummary,
    stderr: stderr.text(),
    exitCode,
  };
}

describe("fixture scan reports", () => {
  it("reports a healthy NestJS fixture without findings", async () => {
    const { report, stderr, exitCode } = await scanFixture("test/fixtures/nestjs-good");

    expect(exitCode).toBe(0);
    expect(stderr).toBe("");
    expect(report.stack.frameworks).toContain("nestjs");
    expect(report.summary.totalFindings).toBe(0);
  });

  it("reports NestJS framework gaps in the bad fixture", async () => {
    const { report } = await scanFixture("test/fixtures/nestjs-bad");

    expect(report.stack.frameworks).toContain("nestjs");
    expect(report.findings.map((finding) => finding.ruleId)).toEqual(
      expect.arrayContaining(["nestjs/missing-nest-cli-config", "nestjs/missing-validation-lib"]),
    );
  });

  it("reports a healthy Cloudflare Workers fixture without findings", async () => {
    const { report, stderr, exitCode } = await scanFixture("test/fixtures/workers-good");

    expect(exitCode).toBe(0);
    expect(stderr).toBe("");
    expect(report.stack.frameworks).toContain("cloudflare-workers");
    expect(report.summary.totalFindings).toBe(0);
  });

  it("reports Workers framework gaps in the bad fixture", async () => {
    const { report } = await scanFixture("test/fixtures/workers-bad");

    expect(report.stack.frameworks).toContain("cloudflare-workers");
    expect(report.findings.map((finding) => finding.ruleId)).toEqual(
      expect.arrayContaining(["workers/missing-wrangler-config", "workers/missing-workers-types"]),
    );
  });

  it("reports multiple lockfiles from a dedicated fixture", async () => {
    const { report } = await scanFixture("test/fixtures/multiple-lockfiles");

    expect(report.findings.map((finding) => finding.ruleId)).toContain("package/multiple-lockfiles");
  });

  it("reports missing env examples from a dedicated fixture without leaking secret values", async () => {
    const { report } = await scanFixture("test/fixtures/missing-env-example");
    const serialized = JSON.stringify(report);

    expect(report.findings.map((finding) => finding.ruleId)).toContain("env/used-var-missing-from-example");
    expect(serialized).not.toContain("real-production-secret");
  });
});
