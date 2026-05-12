import { access, readFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import { configFileSchema, DEFAULT_CONFIG, type CliConfigOverrides, type ConfigFile, type DoctorConfig } from "./schema.js";
import type { Severity } from "../core/types.js";

export type ConfigEnvironment = Partial<Record<string, string>>;

export type LoadConfigOptions = {
  root: string;
  configPath?: string;
  env?: ConfigEnvironment;
  cli?: CliConfigOverrides;
};

function isErrnoException(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

async function fileExists(path: string, required: boolean): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch (error) {
    if (isErrnoException(error) && error.code === "ENOENT" && !required) {
      return false;
    }
    throw new Error(`Unable to access forge-doctor config at ${path}`, { cause: error });
  }
}

function hasExplicitConfigPath(options: LoadConfigOptions, env: ConfigEnvironment): boolean {
  return options.configPath !== undefined || env.FORGE_DOCTOR_CONFIG !== undefined;
}

async function readConfigFile(path: string, required: boolean): Promise<ConfigFile | undefined> {
  if (!(await fileExists(path, required))) {
    return undefined;
  }

  const contents = await readFile(path, "utf8");
  const parsed = parse(contents) as unknown;

  try {
    return configFileSchema.parse(parsed);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new Error(`Invalid forge-doctor config at ${path}`, { cause: error });
    }
    throw error;
  }
}

function resolveConfigPath(root: string, configPath: string): string {
  return isAbsolute(configPath) ? configPath : join(root, configPath);
}

function createThresholds(failOn: Severity | undefined): DoctorConfig["thresholds"] {
  return failOn === undefined ? {} : { failOn };
}

function createUpload(enabled: boolean, apiUrl: string | undefined, token: string | undefined): DoctorConfig["upload"] {
  const upload: DoctorConfig["upload"] = { enabled };
  if (apiUrl !== undefined) upload.apiUrl = apiUrl;
  if (token !== undefined) upload.token = token;
  return upload;
}

function mergeConfig(base: DoctorConfig, override: ConfigFile): DoctorConfig {
  return {
    version: 1,
    project: {
      name: override.project?.name ?? base.project.name,
    },
    scan: {
      ignores: override.scan?.ignores ?? base.scan.ignores,
      maxFileSizeKb: override.scan?.maxFileSizeKb ?? base.scan.maxFileSizeKb,
      offline: override.scan?.offline ?? base.scan.offline,
      level: override.scan?.level ?? base.scan.level,
      include: override.scan?.include ?? base.scan.include,
      exclude: override.scan?.exclude ?? base.scan.exclude,
    },
    compliance: {
      requiredFiles: override.compliance?.requiredFiles ?? base.compliance.requiredFiles,
      package: {
        requiredScripts: override.compliance?.package?.requiredScripts ?? base.compliance.package.requiredScripts,
        requiredFields: override.compliance?.package?.requiredFields ?? base.compliance.package.requiredFields,
      },
      env: {
        requireExampleForUsedVars:
          override.compliance?.env?.requireExampleForUsedVars ?? base.compliance.env.requireExampleForUsedVars,
      },
    },
    thresholds: createThresholds(override.thresholds?.failOn ?? base.thresholds.failOn),
    upload: createUpload(
      override.upload?.enabled ?? base.upload.enabled,
      override.upload?.apiUrl ?? base.upload.apiUrl,
      override.upload?.token ?? base.upload.token,
    ),
  };
}

function applyEnv(config: DoctorConfig, env: ConfigEnvironment): DoctorConfig {
  return {
    ...config,
    upload: createUpload(
      config.upload.enabled,
      env.FORGE_API_URL ?? config.upload.apiUrl,
      env.FORGE_TOKEN ?? config.upload.token,
    ),
  };
}

function applyCli(config: DoctorConfig, cli: CliConfigOverrides): DoctorConfig {
  return {
    ...config,
    scan: {
      ...config.scan,
      offline: cli.offline ?? config.scan.offline,
      level: cli.level ?? config.scan.level,
      include: cli.include ?? config.scan.include,
      exclude: cli.exclude ?? config.scan.exclude,
    },
    thresholds: createThresholds(cli.failOn ?? config.thresholds.failOn),
    upload: createUpload(
      cli.uploadEnabled ?? config.upload.enabled,
      cli.apiUrl ?? config.upload.apiUrl,
      cli.token ?? config.upload.token,
    ),
  };
}

export async function loadConfig(options: LoadConfigOptions): Promise<DoctorConfig> {
  const env = options.env ?? process.env;
  const selectedConfigPath = options.configPath ?? env.FORGE_DOCTOR_CONFIG ?? ".forge/doctor.yml";
  const configPath = resolveConfigPath(options.root, selectedConfigPath);
  const fileConfig = await readConfigFile(configPath, hasExplicitConfigPath(options, env));
  const withFile = fileConfig === undefined ? DEFAULT_CONFIG : mergeConfig(DEFAULT_CONFIG, fileConfig);
  const withEnv = applyEnv(withFile, env);
  return applyCli(withEnv, options.cli ?? {});
}
