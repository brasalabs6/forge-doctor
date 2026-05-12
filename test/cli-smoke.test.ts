import { execFile } from "node:child_process";
import { copyFile, mkdir, readFile, rm, symlink } from "node:fs/promises";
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

  it("runs through an installed package-manager bin symlink", async () => {
    const packageJson = JSON.parse(await readFile(join(root, "package.json"), "utf8")) as {
      bin?: Record<string, string>;
      version?: string;
    };
    const tempRoot = join(root, ".test-tmp", "cli symlink smoke");
    const tempBinDir = join(tempRoot, "node_modules", ".bin");
    const tempBin = join(tempBinDir, "forge-doctor");

    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempBinDir, { recursive: true });
    await symlink(join(root, packageJson.bin?.["forge-doctor"] ?? ""), tempBin);

    try {
      const { stdout } = await execFileAsync(process.execPath, [tempBin, "version"], {
        cwd: root,
        env: { ...process.env, NO_COLOR: "1" },
      });

      expect(stdout.trim()).toBe(packageJson.version);
    } finally {
      await rm(tempRoot, { force: true, recursive: true });
    }
  });

  it("exposes importable API from a consumer install without executing the CLI", async () => {
    const tempRoot = join(root, ".test-tmp", "cli import smoke");
    const tempNodeModules = join(tempRoot, "node_modules");
    const tempPackage = join(tempNodeModules, "forge-doctor");

    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempNodeModules, { recursive: true });
    await symlink(root, tempPackage);

    try {
      const { stdout } = await execFileAsync(
        process.execPath,
        [
          "--input-type=module",
          "--eval",
          [
            "const mod = await import('forge-doctor');",
            "if (typeof mod.createProgram !== 'function') throw new Error('missing createProgram');",
            "if (typeof mod.runCli !== 'function') throw new Error('missing runCli');",
            "process.stdout.write('import-ok');",
          ].join("\n"),
        ],
        {
          cwd: tempRoot,
          env: { ...process.env, NO_COLOR: "1" },
        },
      );
      expect(stdout).toBe("import-ok");
    } finally {
      await rm(tempRoot, { force: true, recursive: true });
    }
  });
});
