import { createFinding } from "../core/finding.js";
import type { Finding, PackageManager } from "../core/types.js";
import type { ScannerContext } from "./context.js";
import { rootPackageJsonPath } from "./package-root.js";
import { packageManagerName, readPackageJson, type PackageJson } from "../utils/package-json.js";

const lockfileManagers: Record<string, PackageManager> = {
  "pnpm-lock.yaml": "pnpm",
  "package-lock.json": "npm",
  "yarn.lock": "yarn",
  "bun.lockb": "bun",
  "bun.lock": "bun",
};

const lifecycleScripts = ["postinstall", "preinstall", "prepare"];

function packageLooksLikeApp(context: ScannerContext, packageJson: PackageJson): boolean {
  const appFrameworks = new Set(["vite", "nestjs", "cloudflare-workers"]);
  return context.stack.frameworks.some((framework) => appFrameworks.has(framework)) && packageJson.bin === undefined;
}

function detectedLockfileManagers(lockfiles: string[]): PackageManager[] {
  return [...new Set(lockfiles.map((lockfile) => lockfileManagers[lockfile]).filter((manager): manager is PackageManager => manager !== undefined))];
}

export async function runPackageScanner(context: ScannerContext): Promise<Finding[]> {
  const findings: Finding[] = [];
  const lockfiles = context.stack.lockfiles;
  const packageJsonPath = rootPackageJsonPath(context.index);
  const packageJson = packageJsonPath === undefined ? undefined : await readPackageJson(context.root, packageJsonPath);

  if (lockfiles.length > 1) {
    findings.push(
      createFinding({
        ruleId: "package/multiple-lockfiles",
        scanner: "package",
        category: "dependencies",
        severity: "high",
        confidence: "high",
        title: "Multiple lockfiles detected",
        description: `Multiple lockfiles detected: ${lockfiles.join(", ")}.`,
        evidence: { lockfiles },
        recommendation: "Keep exactly one lockfile for the intended package manager.",
      }),
    );
  }

  if (packageJson !== undefined && packageJsonPath !== undefined) {
    const declaredManager = packageManagerName(packageJson.packageManager);
    const lockfileManagersFound = detectedLockfileManagers(lockfiles);
    if (
      declaredManager !== undefined &&
      lockfileManagersFound.length > 0 &&
      lockfileManagersFound.some((manager) => manager !== declaredManager)
    ) {
      findings.push(
        createFinding({
          ruleId: "package/package-manager-mismatch",
          scanner: "package",
          category: "dependencies",
          severity: "high",
          confidence: "high",
          title: "Package manager does not match lockfile",
          description: `package.json declares ${declaredManager}, but lockfiles indicate ${lockfileManagersFound.join(", ")}.`,
          file: packageJsonPath,
          evidence: {
            declaredManager,
            lockfiles,
          },
          recommendation: "Align packageManager and lockfile to one package manager.",
        }),
      );
    }

    if (lockfiles.length === 0) {
      findings.push(
        createFinding({
          ruleId: "package/missing-lockfile",
          scanner: "package",
          category: "dependencies",
          severity: "medium",
          confidence: "high",
          title: "Package lockfile is missing",
          description: "package.json exists but no supported lockfile was found.",
          file: packageJsonPath,
          recommendation: "Commit the lockfile for the package manager used by this repository.",
        }),
      );
    }

    if (packageLooksLikeApp(context, packageJson) && packageJson.private !== true) {
      findings.push(
        createFinding({
          ruleId: "package/private-missing-for-app",
          scanner: "package",
          category: "dependencies",
          severity: "low",
          confidence: "medium",
          title: "Application package should be private",
          description: "This repository looks like an app but package.json does not set private: true.",
          file: packageJsonPath,
          recommendation: "Set private: true unless this package is intended to be published.",
        }),
      );
    }

    for (const script of lifecycleScripts) {
      if (packageJson.scripts?.[script] !== undefined) {
        findings.push(
          createFinding({
            ruleId: "package/suspicious-script",
            scanner: "package",
            category: "dependencies",
            severity: "info",
            confidence: "high",
            title: "Package lifecycle script is present",
            description: `package.json defines a ${script} lifecycle script.`,
            file: packageJsonPath,
            identity: [script],
            recommendation: "Review lifecycle scripts because they run automatically during installs or publishes.",
          }),
        );
      }
    }
  }

  return findings;
}
