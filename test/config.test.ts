import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/load-config.js";

const tempRoot = join(process.cwd(), ".test-tmp", "config");

async function writeProjectFile(path: string, contents: string): Promise<void> {
  const fullPath = join(tempRoot, path);
  await mkdir(join(fullPath, ".."), { recursive: true });
  await writeFile(fullPath, contents);
}

describe("config loading", () => {
  beforeEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempRoot, { recursive: true });
  });

  afterEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
  });

  it("loads safe defaults when no config file exists", async () => {
    const config = await loadConfig({ root: tempRoot, env: {} });

    expect(config.version).toBe(1);
    expect(config.project.name).toBe("auto");
    expect(config.scan.offline).toBe(false);
    expect(config.scan.level).toBe("quick");
    expect(config.scan.maxFileSizeKb).toBe(512);
    expect(config.scan.ignores).toContain("**/node_modules/**");
    expect(config.thresholds.failOn).toBeUndefined();
    expect(config.upload.enabled).toBe(false);
  });

  it("loads .forge/doctor.yml and preserves defaults for omitted fields", async () => {
    await writeProjectFile(
      ".forge/doctor.yml",
      [
        "version: 1",
        "project:",
        "  name: configured-repo",
        "scan:",
        "  maxFileSizeKb: 128",
        "thresholds:",
        "  failOn: high",
        "upload:",
        "  enabled: true",
        "  apiUrl: https://api.example.test",
      ].join("\n"),
    );

    const config = await loadConfig({ root: tempRoot, env: {} });

    expect(config.project.name).toBe("configured-repo");
    expect(config.scan.maxFileSizeKb).toBe(128);
    expect(config.scan.level).toBe("quick");
    expect(config.thresholds.failOn).toBe("high");
    expect(config.upload).toMatchObject({
      enabled: true,
      apiUrl: "https://api.example.test",
    });
  });

  it("applies precedence as CLI overrides env, env overrides config, and config overrides defaults", async () => {
    await writeProjectFile(
      ".forge/custom.yml",
      [
        "version: 1",
        "scan:",
        "  offline: false",
        "  level: deep",
        "thresholds:",
        "  failOn: low",
        "upload:",
        "  enabled: false",
        "  apiUrl: https://config.example.test",
        "  token: config-token",
      ].join("\n"),
    );

    const config = await loadConfig({
      root: tempRoot,
      configPath: join(tempRoot, ".forge", "custom.yml"),
      env: {
        FORGE_API_URL: "https://env.example.test",
        FORGE_TOKEN: "env-token",
      },
      cli: {
        apiUrl: "https://cli.example.test",
        failOn: "medium",
        offline: true,
      },
    });

    expect(config.scan.offline).toBe(true);
    expect(config.scan.level).toBe("deep");
    expect(config.thresholds.failOn).toBe("medium");
    expect(config.upload).toMatchObject({
      enabled: false,
      apiUrl: "https://cli.example.test",
      token: "env-token",
    });
  });

  it("uses FORGE_DOCTOR_CONFIG when no CLI config path is provided", async () => {
    await writeProjectFile(
      ".forge/from-env.yml",
      ["version: 1", "project:", "  name: from-env-config"].join("\n"),
    );

    const config = await loadConfig({
      root: tempRoot,
      env: {
        FORGE_DOCTOR_CONFIG: join(tempRoot, ".forge", "from-env.yml"),
      },
    });

    expect(config.project.name).toBe("from-env-config");
  });

  it("fails explicitly for invalid config", async () => {
    await writeProjectFile(".forge/doctor.yml", ["version: 2"].join("\n"));

    await expect(loadConfig({ root: tempRoot, env: {} })).rejects.toThrow(
      "Invalid forge-doctor config",
    );
  });

  it("does not silently ignore inaccessible config paths", async () => {
    await writeFile(join(tempRoot, ".forge"), "not a directory");

    await expect(
      loadConfig({
        root: tempRoot,
        configPath: join(tempRoot, ".forge", "doctor.yml"),
        env: {},
      }),
    ).rejects.toThrow("Unable to access forge-doctor config");
  });
});
