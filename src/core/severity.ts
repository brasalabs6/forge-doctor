import type { Severity } from "./types.js";

export const SEVERITIES: readonly Severity[] = ["critical", "high", "medium", "low", "info"];

const severityRank: Record<Severity, number> = {
  critical: 5,
  high: 4,
  medium: 3,
  low: 2,
  info: 1,
};

export function isSeverityAtOrAbove(actual: Severity, threshold: Severity): boolean {
  return severityRank[actual] >= severityRank[threshold];
}
