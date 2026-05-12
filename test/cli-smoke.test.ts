import { execFile } from "node:child_process";
import { copyFile, mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);
const root = process.cwd();

describe("forge-doctor package binary", () => {
  it("exposes a runnable forge-doctor binary that reports the package version", async () => {
    const packageJson = JSON.parse(await readFile(join(root, "package.json"), "utf8")) as {
      bin?: Record<string, string>;
      version?: string;
    };

    expect(packageJson.bin?.["forge-doctor"]).toBeDefined();

    const binaryPath = join(root, packageJson.bin?.["forge-doctor"] ?? "");
    const { stdout } = await execFileAsync(process.execPath, [binaryPath, "version"], {
      cwd: root,
      env: { ...process.env, NO_COLOR: "1" },
    });

    expect(stdout.trim()).toBe(packageJson.version);
  });

  it("runs when the installed CLI path contains spaces", async () => {
    const packageJson = JSON.parse(await readFile(join(root, "package.json"), "utf8")) as {
      bin?: Record<string, string>;
      version?: string;
    };
    const tempRoot = join(root, ".test-tmp", "cli smoke path");
    const tempDist = join(tempRoot, "dist with spaces");
    const tempBinary = join(tempDist, "cli.js");

    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempDist, { recursive: true });
    await copyFile(join(root, packageJson.bin?.["forge-doctor"] ?? ""), tempBinary);
    await copyFile(join(root, "package.json"), join(tempRoot, "package.json"));

    try {
      const { stdout } = await execFileAsync(process.execPath, [tempBinary, "version"], {
        cwd: root,
        env: { ...process.env, NO_COLOR: "1" },
      });

      expect(stdout.trim()).toBe(packageJson.version);
    } finally {
      await rm(tempRoot, { force: true, recursive: true });
    }
  });
});
