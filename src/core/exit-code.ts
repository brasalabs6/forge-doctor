import type { Finding, Severity } from "./types.js";
import { isSeverityAtOrAbove } from "./severity.js";

export type ResolveExitCodeOptions = {
  findings?: Finding[];
  failOn?: Severity | undefined;
  usageError?: boolean;
  internalError?: boolean;
  uploadFailed?: boolean;
};

export function resolveExitCode(options: ResolveExitCodeOptions): number {
  if (options.usageError === true) return 2;
  if (options.internalError === true) return 3;
  if (options.uploadFailed === true) return 4;
  const failOn = options.failOn;
  if (failOn !== undefined && (options.findings ?? []).some((finding) => isSeverityAtOrAbove(finding.severity, failOn))) {
    return 1;
  }
  return 0;
}
