import { execFile, spawn } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/load-config.js";

const execFileAsync = promisify(execFile);
const root = process.cwd();
const tempRoot = join(root, ".test-tmp", "init-cli");
const binaryPath = join(root, "dist", "bin.js");

async function runDoctor(args: string[], cwd: string = tempRoot): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync(process.execPath, [binaryPath, ...args], {
    cwd,
    env: { ...process.env, NO_COLOR: "1" },
  });
}

async function runDoctorWithInput(
  args: string[],
  input: string,
  cwd: string = tempRoot,
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [binaryPath, ...args], {
      cwd,
      env: { ...process.env, NO_COLOR: "1" },
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ code, stdout, stderr });
    });
    child.stdin.end(input);
  });
}

describe("forge-doctor init", () => {
  beforeEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempRoot, { recursive: true });
  });

  afterEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
  });

  it("creates deterministic initial config with --yes", async () => {
    const result = await runDoctor(["init", "--yes"]);
    const config = await readFile(join(tempRoot, ".forge", "doctor.yml"), "utf8");

    expect(result.stdout).toContain("Created .forge/doctor.yml");
    expect(config).toBe(
      [
        "version: 1",
        "",
        "project:",
        "  name: auto",
        "",
        "scan:",
        "  maxFileSizeKb: 512",
        "  ignores:",
        "    - '**/.git/**'",
        "    - '**/node_modules/**'",
        "    - '**/dist/**'",
        "    - '**/build/**'",
        "    - '**/.next/**'",
        "    - '**/.turbo/**'",
        "    - '**/coverage/**'",
        "    - '**/.wrangler/**'",
        "    - '**/.cache/**'",
        "    - '**/.test-tmp/**'",
        "",
        "compliance:",
        "  requiredFiles:",
        "    - README.md",
        "    - .gitignore",
        "    - .env.example",
        "  package:",
        "    requiredScripts:",
        "      - lint",
        "      - test",
        "      - typecheck",
        "      - build",
        "    requiredFields:",
        "      - packageManager",
        "      - engines.node",
        "  env:",
        "    requireExampleForUsedVars: true",
        "",
        "thresholds: {}",
        "",
        "upload:",
        "  enabled: false",
        "",
      ].join("\n"),
    );
  });

  it("creates a config that can be loaded by forge-doctor", async () => {
    await runDoctor(["init", "--yes"]);

    const config = await loadConfig({ root: tempRoot, env: {} });

    expect(config.version).toBe(1);
    expect(config.scan.ignores).toContain("**/node_modules/**");
  });

  it("does not overwrite an existing config without --yes", async () => {
    await mkdir(join(tempRoot, ".forge"), { recursive: true });
    await writeFile(join(tempRoot, ".forge", "doctor.yml"), "version: 1\nproject:\n  name: keep-me\n");

    const result = await runDoctorWithInput(["init"], "");

    expect(result.code).toBe(2);
    await expect(readFile(join(tempRoot, ".forge", "doctor.yml"), "utf8")).resolves.toContain("keep-me");
  });

  it("prompts before overwriting an existing config without --yes", async () => {
    await mkdir(join(tempRoot, ".forge"), { recursive: true });
    await writeFile(join(tempRoot, ".forge", "doctor.yml"), "version: 1\nproject:\n  name: replace-me\n");

    const result = await runDoctorWithInput(["init"], "y\n");
    const config = await readFile(join(tempRoot, ".forge", "doctor.yml"), "utf8");

    expect(result.code).toBe(0);
    expect(result.stdout).toContain("Overwrite .forge/doctor.yml? [y/N]");
    expect(config).not.toContain("replace-me");
    expect(config).toContain("project:\n  name: auto");
  });

  it("generates a workers-specific config when --profile workers is provided", async () => {
    await runDoctor(["init", "--yes", "--profile", "workers"]);

    const config = await readFile(join(tempRoot, ".forge", "doctor.yml"), "utf8");

    expect(config).toContain("    - wrangler.toml");
    expect(config).not.toContain("profile:");
  });

  it("generates a web-app-specific config when --profile vite is provided", async () => {
    await runDoctor(["init", "--yes", "--profile", "vite"]);

    const config = await readFile(join(tempRoot, ".forge", "doctor.yml"), "utf8");

    expect(config).toContain("    - index.html");
    expect(config).not.toContain("profile:");
  });

  it("fails clearly when the target config path is not a file", async () => {
    await mkdir(join(tempRoot, ".forge", "doctor.yml"), { recursive: true });

    await expect(runDoctor(["init", "--yes"])).rejects.toMatchObject({
      code: 2,
    });
  });
});
