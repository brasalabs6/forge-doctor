import { REPORT_SCHEMA_VERSION, type FindingCategory, type ScanReport, type ScannerRun, type Severity } from "./types.js";

export { REPORT_SCHEMA_VERSION } from "./types.js";

export type CreateScanReportInput = Omit<ScanReport, "schemaVersion" | "summary">;

function createSeverityCounts(): Record<Severity, number> {
  return {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
  };
}

function countScannerRuns(scanners: ScannerRun[], status: ScannerRun["status"]): number {
  return scanners.filter((scanner) => scanner.status === status).length;
}

export function createScanReport(input: CreateScanReportInput): ScanReport {
  const bySeverity = createSeverityCounts();
  const byCategory: Partial<Record<FindingCategory, number>> = {};

  for (const finding of input.findings) {
    bySeverity[finding.severity] += 1;
    byCategory[finding.category] = (byCategory[finding.category] ?? 0) + 1;
  }

  return {
    schemaVersion: REPORT_SCHEMA_VERSION,
    doctorVersion: input.doctorVersion,
    generatedAt: input.generatedAt,
    repository: input.repository,
    environment: input.environment,
    stack: input.stack,
    summary: {
      totalFindings: input.findings.length,
      bySeverity,
      byCategory,
      passedScanners: countScannerRuns(input.scanners, "passed"),
      failedScanners: countScannerRuns(input.scanners, "failed"),
      skippedScanners: countScannerRuns(input.scanners, "skipped"),
    },
    scores: input.scores,
    findings: input.findings,
    scanners: input.scanners,
    metadata: input.metadata,
  };
}
