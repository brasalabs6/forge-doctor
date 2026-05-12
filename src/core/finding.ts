import type { Finding, FindingInput } from "./types.js";

function slug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function createFinding(input: FindingInput): Finding {
  const finding: Finding = {
    id: input.id ?? createFindingId(input),
    ruleId: input.ruleId,
    scanner: input.scanner,
    category: input.category,
    severity: input.severity,
    confidence: input.confidence,
    title: input.title,
    description: input.description,
  };

  if (input.file !== undefined) finding.file = input.file;
  if (input.startLine !== undefined) finding.startLine = input.startLine;
  if (input.endLine !== undefined) finding.endLine = input.endLine;
  if (input.evidence !== undefined) finding.evidence = input.evidence;
  if (input.recommendation !== undefined) finding.recommendation = input.recommendation;
  if (input.fix !== undefined) finding.fix = input.fix;

  return finding;
}

export function createFindingId(input: Pick<FindingInput, "ruleId" | "file" | "startLine" | "title" | "identity">): string {
  const parts = [input.ruleId, input.file, input.startLine?.toString() ?? input.title, ...(input.identity ?? [])].filter(
    (part): part is string => part !== undefined && part.length > 0,
  );
  return parts.map(slug).filter(Boolean).join("-");
}
