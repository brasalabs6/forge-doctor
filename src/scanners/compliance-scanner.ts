import { createFinding } from "../core/finding.js";
import type { Finding, Severity } from "../core/types.js";
import type { ScannerContext } from "./context.js";
import { rootPackageJsonPath } from "./package-root.js";
import { readPackageJson, type PackageJson } from "../utils/package-json.js";

const requiredFileSeverity: Record<string, Severity> = {
  "README.md": "medium",
  ".gitignore": "high",
  ".env.example": "medium",
};

const requiredScriptSeverity: Record<string, Severity> = {
  lint: "medium",
  test: "medium",
  typecheck: "medium",
  build: "high",
};

const requiredFieldSeverity: Record<string, Severity> = {
  packageManager: "medium",
  "engines.node": "low",
};

function hasPackageField(packageJson: PackageJson, field: string): boolean {
  if (field === "packageManager") return packageJson.packageManager !== undefined;
  if (field === "engines.node") return packageJson.engines?.node !== undefined;
  return false;
}

export async function runComplianceScanner(context: ScannerContext): Promise<Finding[]> {
  const findings: Finding[] = [];

  for (const file of context.config.compliance.requiredFiles) {
    if (!context.index.byPath.has(file)) {
      findings.push(
        createFinding({
          ruleId: "compliance/required-file-missing",
          scanner: "compliance",
          category: "compliance",
          severity: requiredFileSeverity[file] ?? "medium",
          confidence: "high",
          title: "Required repository file is missing",
          description: `${file} is part of the configured repository compliance baseline but was not found.`,
          file,
          identity: [file],
          recommendation: `Add ${file} with safe, non-secret project guidance.`,
        }),
      );
    }
  }

  const packageJsonPath = rootPackageJsonPath(context.index);
  if (packageJsonPath !== undefined) {
    const packageJson = await readPackageJson(context.root, packageJsonPath);

    for (const script of context.config.compliance.package.requiredScripts) {
      if (packageJson.scripts?.[script] === undefined) {
        findings.push(
          createFinding({
            ruleId: "compliance/missing-package-script",
            scanner: "compliance",
            category: "compliance",
            severity: requiredScriptSeverity[script] ?? "medium",
            confidence: "high",
            title: "Required package script is missing",
            description: `package.json does not define the required ${script} script.`,
            file: packageJsonPath,
            identity: [script],
            recommendation: `Add a ${script} script that matches the repository toolchain.`,
          }),
        );
      }
    }

    for (const field of context.config.compliance.package.requiredFields) {
      if (!hasPackageField(packageJson, field)) {
        findings.push(
          createFinding({
            ruleId: "compliance/missing-package-field",
            scanner: "compliance",
            category: "compliance",
            severity: requiredFieldSeverity[field] ?? "medium",
            confidence: "high",
            title: "Required package field is missing",
            description: `package.json does not define ${field}.`,
            file: packageJsonPath,
            identity: [field],
            recommendation: `Add ${field} to package.json.`,
          }),
        );
      }
    }
  }

  if (!context.index.byPath.has(".forge/doctor.yml")) {
    findings.push(
      createFinding({
        ruleId: "compliance/missing-forge-config",
        scanner: "compliance",
        category: "compliance",
        severity: "info",
        confidence: "high",
        title: "Forge Doctor config is missing",
        description: ".forge/doctor.yml is not present.",
        file: ".forge/doctor.yml",
        recommendation: "Run forge-doctor init to create a baseline config.",
      }),
    );
  }

  return findings;
}
