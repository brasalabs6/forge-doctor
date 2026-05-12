import type { Finding, FindingCategory, ScoreSet, Severity } from "./types.js";

const scoreCategories: readonly FindingCategory[] = [
  "compliance",
  "dependencies",
  "typescript",
  "environment",
  "ci",
  "framework",
  "maintainability",
];

const penalties: Record<Severity, number> = {
  critical: 25,
  high: 10,
  medium: 4,
  low: 1,
  info: 0,
};

function subtractPenalty(score: number, severity: Severity): number {
  return Math.max(0, score - penalties[severity]);
}

export function calculateScores(findings: Finding[]): ScoreSet {
  let overall = 100;
  const categories = Object.fromEntries(scoreCategories.map((category) => [category, 100])) as Record<FindingCategory, number>;

  for (const finding of findings) {
    overall = subtractPenalty(overall, finding.severity);
    categories[finding.category] = subtractPenalty(categories[finding.category], finding.severity);
  }

  return {
    overall,
    categories,
  };
}
