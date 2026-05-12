import type { Finding, ScanReport } from "../core/types.js";

const severityLabels: Array<keyof ScanReport["summary"]["bySeverity"]> = ["critical", "high", "medium", "low", "info"];

function titleCase(value: string): string {
  return `${value.slice(0, 1).toUpperCase()}${value.slice(1)}`;
}

function stackLine(report: ScanReport): string {
  const parts = [...report.stack.languages, ...report.stack.frameworks].map(titleCase);
  return parts.length === 0 ? "unknown" : parts.join(", ");
}

function highPriorityFindings(findings: Finding[]): Finding[] {
  return findings.filter((finding) => finding.severity === "critical" || finding.severity === "high").slice(0, 10);
}

export function renderTerminalReport(report: ScanReport): string {
  const lines: string[] = [
    `forge-doctor v${report.doctorVersion}`,
    "",
    `Repository: ${report.repository.name ?? report.repository.root}`,
    `Stack: ${stackLine(report)}`,
    `Package manager: ${report.stack.packageManager ?? "unknown"}`,
    "",
    `Health Score: ${String(report.scores.overall)}/100`,
    "",
    "Findings by severity:",
  ];

  for (const severity of severityLabels) {
    lines.push(`  ${titleCase(severity)}: ${String(report.summary.bySeverity[severity])}`);
  }

  const priority = highPriorityFindings(report.findings);
  if (priority.length > 0) {
    lines.push("", "High priority:");
    for (const finding of priority) {
      lines.push(`  [${finding.severity.toUpperCase()}] ${finding.ruleId}`, `    ${finding.description}`);
    }
  }

  lines.push("", "Scanners:");
  for (const scanner of report.scanners) {
    lines.push(`  ${scanner.status.toUpperCase()} ${scanner.id} ${String(scanner.durationMs)}ms`);
  }

  lines.push("", "Run with --json for machine-readable output.", "");
  return lines.join("\n");
}
