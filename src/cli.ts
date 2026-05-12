#!/usr/bin/env node
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Command, CommanderError } from "commander";
import { ConfigAlreadyExistsError, initConfig, InvalidConfigTargetError, type InitProfile } from "./config/init-config.js";
import type { CliConfigOverrides } from "./config/schema.js";
import { resolveExitCode } from "./core/exit-code.js";
import { runScan, type RunScanOptions, type ScanLevel } from "./core/scan.js";
import type { Severity } from "./core/types.js";
import { readPackageVersion } from "./package-metadata.js";

const initProfiles: readonly InitProfile[] = ["default", "react", "nestjs", "vite", "workers"];
const scanLevels: readonly ScanLevel[] = ["quick", "standard", "deep"];
const severities: readonly Severity[] = ["critical", "high", "medium", "low", "info"];

export function createProgram(): Command {
  const program = new Command();
  const version = readPackageVersion();

  program.name("forge-doctor").description("Forge repository health-check CLI.");

  const scanCommand = program.command("scan");
  scanCommand.exitOverride();
  scanCommand
    .argument("[path]", "Repository path to scan.")
    .description("Scan a repository and report health findings.")
    .option("--json", "Print JSON report to stdout.")
    .option("--output <file>", "Write JSON report to a file.")
    .option("--send", "Send scan report to Forge API.")
    .option("--api-url <url>", "Forge API URL.")
    .option("--token <token>", "Forge API token.")
    .option("--offline", "Disable network upload.")
    .option("--config <file>", "Use a custom config file.")
    .option("--level <level>", "Scan level: quick, standard, or deep.")
    .option("--fail-on <severity>", "Severity threshold for exit code 1.")
    .option("--include <list>", "Comma-separated scanner ids or categories to include.")
    .option("--exclude <list>", "Comma-separated scanner ids or categories to exclude.")
    .option("--no-color", "Disable colors.")
    .option("--verbose", "Enable verbose logs.")
    .option("--debug", "Enable debug logs.")
    .action(async (path: string | undefined, options: ScanCommandOptions) => {
      const scanLevel = options.level;
      const failOn = options.failOn;
      if (scanLevel !== undefined && !isScanLevel(scanLevel)) {
        process.stderr.write("Invalid level. Use quick, standard, or deep.\n");
        process.exitCode = 2;
        return;
      }
      if (failOn !== undefined && !isSeverity(failOn)) {
        process.stderr.write("Invalid fail-on severity. Use critical, high, medium, low, or info.\n");
        process.exitCode = 2;
        return;
      }

      const cliOverrides = createScanCliOverrides(options, scanLevel, failOn);
      const scanOptions: RunScanOptions = {
        cwd: process.cwd(),
        json: options.json ?? false,
        send: options.send ?? false,
        stdout: process.stdout,
        stderr: process.stderr,
        cli: cliOverrides,
      };
      if (path !== undefined) scanOptions.path = path;
      if (options.config !== undefined) scanOptions.configPath = options.config;
      if (options.output !== undefined) scanOptions.output = options.output;

      const exitCode = await runScan({
        ...scanOptions,
      });
      process.exitCode = exitCode;
    });

  const versionCommand = program.command("version");
  versionCommand.exitOverride();
  versionCommand
    .description("Print the forge-doctor version.")
    .action(() => {
      process.stdout.write(`${version}\n`);
    });

  const initCommand = program.command("init");
  initCommand.exitOverride();
  initCommand
    .description("Create an initial .forge/doctor.yml config.")
    .option("--yes", "Overwrite an existing config without prompting.")
    .option("--profile <name>", "Config profile to generate.", "default")
    .action(async (options: { yes?: boolean; profile?: string }) => {
      const profile = options.profile ?? "default";
      if (!isInitProfile(profile)) {
        process.stderr.write("Invalid profile. Use default, react, nestjs, vite, or workers.\n");
        process.exitCode = 2;
        return;
      }

      try {
        const result = await initConfig({
          root: process.cwd(),
          overwrite: options.yes ?? false,
          profile,
        });
        process.stdout.write(`Created ${result.path}\n`);
      } catch (error) {
        if (error instanceof ConfigAlreadyExistsError) {
          if (await confirmOverwrite(".forge/doctor.yml")) {
            const result = await initConfig({
              root: process.cwd(),
              overwrite: true,
              profile,
            });
            process.stdout.write(`Created ${result.path}\n`);
            return;
          }
          process.stderr.write(`Skipped .forge/doctor.yml. ${error.message}\n`);
          process.exitCode = 2;
          return;
        }
        if (error instanceof InvalidConfigTargetError) {
          process.stderr.write(`${error.message}\n`);
          process.exitCode = 2;
          return;
        }
        throw error;
      }
    });

  return program;
}

type ScanCommandOptions = {
  json?: boolean;
  output?: string;
  send?: boolean;
  apiUrl?: string;
  token?: string;
  offline?: boolean;
  config?: string;
  level?: string;
  failOn?: string;
  include?: string;
  exclude?: string;
};

function createScanCliOverrides(
  options: ScanCommandOptions,
  level: ScanLevel | undefined,
  failOn: Severity | undefined,
): CliConfigOverrides {
  const overrides: CliConfigOverrides = {};
  const include = parseList(options.include);
  const exclude = parseList(options.exclude);

  if (options.apiUrl !== undefined) overrides.apiUrl = options.apiUrl;
  if (options.token !== undefined) overrides.token = options.token;
  if (options.offline !== undefined) overrides.offline = options.offline;
  if (level !== undefined) overrides.level = level;
  if (failOn !== undefined) overrides.failOn = failOn;
  if (include !== undefined) overrides.include = include;
  if (exclude !== undefined) overrides.exclude = exclude;
  if (options.send !== undefined) overrides.uploadEnabled = options.send;

  return overrides;
}

function parseList(value: string | undefined): string[] | undefined {
  return value === undefined
    ? undefined
    : value
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
}

function isScanLevel(value: string): value is ScanLevel {
  return scanLevels.includes(value as ScanLevel);
}

function isSeverity(value: string): value is Severity {
  return severities.includes(value as Severity);
}

function isInitProfile(value: string): value is InitProfile {
  return initProfiles.includes(value as InitProfile);
}

function confirmOverwrite(path: string): Promise<boolean> {
  process.stdout.write(`Overwrite ${path}? [y/N] `);

  return new Promise((resolveConfirmation) => {
    let answer = "";

    const cleanup = (): void => {
      process.stdin.off("data", onData);
      process.stdin.off("end", onEnd);
      process.stdin.pause();
    };

    const resolve = (confirmed: boolean): void => {
      cleanup();
      resolveConfirmation(confirmed);
    };

    const onData = (chunk: Buffer | string): void => {
      answer += chunk.toString();
      if (answer.includes("\n")) {
        const normalized = answer.trim().toLowerCase();
        resolve(normalized === "y" || normalized === "yes");
      }
    };

    const onEnd = (): void => {
      resolve(false);
    };

    process.stdin.setEncoding("utf8");
    process.stdin.on("data", onData);
    process.stdin.on("end", onEnd);
    process.stdin.resume();
  });
}

export async function runCli(argv: string[] = process.argv): Promise<void> {
  const program = createProgram();
  program.exitOverride();

  try {
    await program.parseAsync(argv);
  } catch (error) {
    if (error instanceof CommanderError) {
      process.exitCode = error.exitCode === 0 ? 0 : resolveExitCode({ usageError: true });
      return;
    }
    throw error;
  }
}

function isCliEntrypoint(): boolean {
  const invokedPath = process.argv[1];
  return invokedPath !== undefined && fileURLToPath(import.meta.url) === resolve(invokedPath);
}

if (isCliEntrypoint()) {
  runCli().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unexpected internal error";
    process.stderr.write(`${message}\n`);
    process.exitCode = 3;
  });
}
