import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Writable } from "node:stream";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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

const tempRoot = join(process.cwd(), ".test-tmp", "scan-failure");

async function writeProjectFile(path: string, contents: string): Promise<void> {
  const fullPath = join(tempRoot, path);
  await mkdir(join(fullPath, ".."), { recursive: true });
  await writeFile(fullPath, contents);
}

describe("scan failure handling", () => {
  beforeEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempRoot, { recursive: true });
  });

  afterEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
  });

  it("returns internal error when a scanner fails instead of masking the failure", async () => {
    await writeProjectFile(
      "package.json",
      JSON.stringify({
        packageManager: "pnpm@10.21.0",
        devDependencies: {
          typescript: "5.9.3",
        },
      }),
    );
    await writeProjectFile("pnpm-lock.yaml", "lockfileVersion: '9.0'\n");
    await writeProjectFile("tsconfig.json", "{");

    const stdout = new CaptureStream();
    const stderr = new CaptureStream();
    const exitCode = await runScan({
      cwd: process.cwd(),
      path: tempRoot,
      json: true,
      send: false,
      stdout,
      stderr,
      cli: {},
    });
    const report = JSON.parse(stdout.text()) as { scanners: Array<{ id: string; status: string; error?: string }> };

    expect(exitCode).toBe(3);
    expect(stderr.text()).toContain("Scanner typescript failed");
    expect(report.scanners).toContainEqual(
      expect.objectContaining({
        id: "typescript",
        status: "failed",
        error: "Invalid tsconfig at tsconfig.json",
      }),
    );
  });
});
