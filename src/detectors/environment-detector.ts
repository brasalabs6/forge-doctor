import type { ScanEnvironment } from "../core/types.js";

export type EnvironmentVariables = Partial<Record<string, string>>;

export function detectEnvironment(env: EnvironmentVariables = process.env): ScanEnvironment {
  const githubActions = env.GITHUB_ACTIONS === "true";

  return {
    ci: env.CI === "true" || githubActions,
    provider: githubActions ? "github-actions" : "unknown",
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
  };
}
