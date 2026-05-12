import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { CliConfigOverrides, DoctorConfig } from "../config/schema.js";
import { loadConfig, type LoadConfigOptions } from "../config/load-config.js";
import { detectEnvironment } from "../detectors/environment-detector.js";
import { detectRepository } from "../detectors/repository-detector.js";
import { detectStack } from "../detectors/stack-detector.js";
import { createFileIndex } from "../indexer/create-file-index.js";
import { renderJsonReport } from "../reporters/json-reporter.js";
import { renderTerminalReport } from "../reporters/terminal-reporter.js";
import { runComplianceScanner } from "../scanners/compliance-scanner.js";
import type { ScannerContext } from "../scanners/context.js";
import { runEnvScanner } from "../scanners/env-scanner.js";
import { runFrameworkHintScanner } from "../scanners/framework-hint-scanner.js";
import { runGitHubActionsScanner } from "../scanners/github-actions-scanner.js";
import { runPackageScanner } from "../scanners/package-scanner.js";
import { runTypeScriptScanner } from "../scanners/typescript-scanner.js";
import { maybeUploadReport, type FetchLike, type MaybeUploadOptions } from "../upload/forge-uploader.js";
import { readPackageVersion } from "../package-metadata.js";
import { resolveExitCode } from "./exit-code.js";
import { createScanReport } from "./report.js";
import { calculateScores } from "./score.js";
import type { Finding, FindingCategory, ScanReport, ScannerRun } from "./types.js";

export type ScanLevel = "quick" | "standard" | "deep";

export type RunScanOptions = {
  cwd: string;
  path?: string;
  configPath?: string;
  json: boolean;
  output?: string;
  send: boolean;
  cli: CliConfigOverrides;
  fetch?: FetchLike;
  stdout: NodeJS.WritableStream;
  stderr: NodeJS.WritableStream;
};

type ScannerDefinition = {
  id: string;
  title: string;
  category: FindingCategory;
  run: (context: ScannerContext) => Promise<Finding[]>;
};

const scannerDefinitions: ScannerDefinition[] = [
  { id: "compliance", title: "Compliance", category: "compliance", run: runComplianceScanner },
  { id: "package", title: "Package", category: "dependencies", run: runPackageScanner },
  { id: "typescript", title: "TypeScript", category: "typescript", run: runTypeScriptScanner },
  { id: "environment", title: "Environment", category: "environment", run: runEnvScanner },
  { id: "github-actions", title: "GitHub Actions", category: "ci", run: runGitHubActionsScanner },
  { id: "framework", title: "Framework", category: "framework", run: runFrameworkHintScanner },
];

function selectedScanners(config: DoctorConfig): ScannerDefinition[] {
  const include = new Set(config.scan.include);
  const exclude = new Set(config.scan.exclude);

  return scannerDefinitions.filter((scanner) => {
    const included = include.size === 0 || include.has(scanner.id) || include.has(scanner.category);
    const excluded = exclude.has(scanner.id) || exclude.has(scanner.category);
    return included && !excluded;
  });
}

async function runScanners(context: ScannerContext, scanners: ScannerDefinition[]): Promise<{ findings: Finding[]; runs: ScannerRun[] }> {
  const findings: Finding[] = [];
  const runs: ScannerRun[] = [];

  for (const scanner of scanners) {
    const startedAt = Date.now();
    try {
      const scannerFindings = await scanner.run(context);
      findings.push(...scannerFindings);
      runs.push({
        id: scanner.id,
        title: scanner.title,
        status: "passed",
        durationMs: Date.now() - startedAt,
        findingsCount: scannerFindings.length,
      });
    } catch (error) {
      runs.push({
        id: scanner.id,
        title: scanner.title,
        status: "failed",
        durationMs: Date.now() - startedAt,
        findingsCount: 0,
        error: error instanceof Error ? error.message : "Scanner failed",
      });
    }
  }

  return { findings, runs };
}

async function buildReport(root: string, config: DoctorConfig): Promise<ScanReport> {
  const index = await createFileIndex({
    root,
    ignores: config.scan.ignores,
    maxFileSizeKb: config.scan.maxFileSizeKb,
  });
  const stack = await detectStack({ root, index });
  const context: ScannerContext = {
    root,
    config,
    index,
    stack,
  };
  const { findings, runs } = await runScanners(context, selectedScanners(config));
  return createScanReport({
    doctorVersion: readPackageVersion(),
    generatedAt: new Date().toISOString(),
    repository: detectRepository({ root }),
    environment: detectEnvironment(),
    stack,
    scores: calculateScores(findings),
    findings,
    scanners: runs,
    metadata: {
      level: config.scan.level,
    },
  });
}

export async function runScan(options: RunScanOptions): Promise<number> {
  const root = resolve(options.cwd, options.path ?? ".");
  const loadOptions: LoadConfigOptions = {
    root,
    cli: options.cli,
  };
  if (options.configPath !== undefined) loadOptions.configPath = options.configPath;
  const config = await loadConfig(loadOptions);

  if (config.scan.level !== "quick") {
    options.stderr.write(`MVP 1 maps ${config.scan.level} scans to quick behavior.\n`);
  }

  const report = await buildReport(root, config);
  const jsonReport = renderJsonReport(report);

  if (options.output !== undefined) {
    await writeFile(resolve(options.cwd, options.output), jsonReport, "utf8");
  }

  options.stdout.write(options.json ? jsonReport : renderTerminalReport(report));

  const failedScanners = report.scanners.filter((scanner) => scanner.status === "failed");
  if (failedScanners.length > 0) {
    for (const scanner of failedScanners) {
      options.stderr.write(`Scanner ${scanner.id} failed: ${scanner.error ?? "unknown scanner failure"}\n`);
    }
    return resolveExitCode({ internalError: true });
  }

  try {
    const uploadOptions: MaybeUploadOptions = {
      report,
      config,
      send: options.send,
      offline: config.scan.offline,
    };
    if (options.fetch !== undefined) uploadOptions.fetch = options.fetch;
    await maybeUploadReport(uploadOptions);
  } catch (error) {
    options.stderr.write(`${error instanceof Error ? error.message : "Forge upload failed."}\n`);
    return resolveExitCode({ uploadFailed: true });
  }

  return resolveExitCode({
    findings: report.findings,
    failOn: config.thresholds.failOn,
  });
}
