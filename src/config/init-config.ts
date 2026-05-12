import { lstat, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DEFAULT_CONFIG } from "./schema.js";

export type InitProfile = "default" | "react" | "nestjs" | "vite" | "workers";

function quoteYamlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function requiredFilesForProfile(profile: InitProfile): string[] {
  const requiredFiles = ["README.md", ".gitignore", ".env.example"];
  if (profile === "react" || profile === "vite") {
    requiredFiles.push("index.html");
  }
  if (profile === "nestjs") {
    requiredFiles.push("nest-cli.json");
  }
  if (profile === "workers") {
    requiredFiles.push("wrangler.toml");
  }
  return requiredFiles;
}

export function createInitialConfig(profile: InitProfile): string {
  const requiredFileLines = requiredFilesForProfile(profile).map((file) => `    - ${file}`);
  const ignoreLines = DEFAULT_CONFIG.scan.ignores.map((pattern) => `    - ${quoteYamlString(pattern)}`);

  return [
    "version: 1",
    "",
    "project:",
    "  name: auto",
    "",
    "scan:",
    "  maxFileSizeKb: 512",
    "  ignores:",
    ...ignoreLines,
    "",
    "compliance:",
    "  requiredFiles:",
    ...requiredFileLines,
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
  ].join("\n");
}

export class ConfigAlreadyExistsError extends Error {
  constructor(path: string) {
    super(`Config already exists at ${path}. Re-run with --yes to overwrite.`);
    this.name = "ConfigAlreadyExistsError";
  }
}

export class InvalidConfigTargetError extends Error {
  constructor(path: string) {
    super(`Cannot write ${path} because the target path is not a file.`);
    this.name = "InvalidConfigTargetError";
  }
}

export type InitConfigOptions = {
  root: string;
  overwrite: boolean;
  profile: InitProfile;
};

export type InitConfigResult = {
  path: string;
  created: boolean;
};

type ConfigTargetState = "missing" | "file" | "other";

async function getConfigTargetState(path: string): Promise<ConfigTargetState> {
  try {
    const stat = await lstat(path);
    return stat.isFile() ? "file" : "other";
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return "missing";
    }
    throw error;
  }
}

export async function initConfig(options: InitConfigOptions): Promise<InitConfigResult> {
  const configDirectory = join(options.root, ".forge");
  const configPath = join(configDirectory, "doctor.yml");
  const state = await getConfigTargetState(configPath);

  if (state === "other") {
    throw new InvalidConfigTargetError(".forge/doctor.yml");
  }

  if (state === "file" && !options.overwrite) {
    throw new ConfigAlreadyExistsError(".forge/doctor.yml");
  }

  await mkdir(configDirectory, { recursive: true });
  await writeFile(configPath, createInitialConfig(options.profile), "utf8");

  return {
    path: ".forge/doctor.yml",
    created: true,
  };
}
