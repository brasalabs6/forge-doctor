import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "yaml";
import { createFinding } from "../core/finding.js";
import type { Finding } from "../core/types.js";
import type { ScannerContext } from "./context.js";

type WorkflowJob = {
  "timeout-minutes"?: unknown;
  permissions?: unknown;
  steps?: unknown;
};

type Workflow = {
  permissions?: unknown;
  jobs?: Record<string, WorkflowJob>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asWorkflow(value: unknown): Workflow {
  if (!isRecord(value)) return {};
  const workflow: Workflow = {};
  if ("permissions" in value) workflow.permissions = value.permissions;
  if (isRecord(value.jobs)) {
    workflow.jobs = Object.fromEntries(
      Object.entries(value.jobs)
        .filter((entry): entry is [string, WorkflowJob] => isRecord(entry[1]))
        .map(([name, job]) => [name, job]),
    );
  }
  return workflow;
}

async function readWorkflow(root: string, path: string): Promise<{ workflow: Workflow; contents: string }> {
  let contents: string;
  try {
    contents = await readFile(join(root, path), "utf8");
  } catch (error) {
    throw new Error(`Unable to read GitHub Actions workflow at ${path}`, { cause: error });
  }

  try {
    return { workflow: asWorkflow(parse(contents)), contents };
  } catch (error) {
    throw new Error(`Invalid GitHub Actions workflow at ${path}`, { cause: error });
  }
}

function permissionsTooBroad(permissions: unknown): boolean {
  if (permissions === "write-all") return true;
  if (!isRecord(permissions)) return false;
  return Object.values(permissions).some((value) => value === "write-all");
}

function workflowUsesNpmInstall(contents: string): boolean {
  return /(^|\n)\s*-\s*run:\s*npm install(\s|$)/.test(contents) || /(^|\n)\s*run:\s*\|\s*\n(?:.*\n)*?\s*npm install(\s|$)/.test(contents);
}

function stepUsesFloatingAction(step: Record<string, unknown>): string | undefined {
  const uses = step.uses;
  if (typeof uses !== "string") return undefined;
  return /@(main|master)$/.test(uses) ? uses : undefined;
}

function isSetupNodeWithoutCache(step: Record<string, unknown>): boolean {
  if (typeof step.uses !== "string" || !step.uses.startsWith("actions/setup-node@")) return false;
  return !isRecord(step.with) || step.with.cache === undefined;
}

function workflowSteps(workflow: Workflow): Array<Record<string, unknown>> {
  const steps: Array<Record<string, unknown>> = [];
  for (const job of Object.values(workflow.jobs ?? {})) {
    if (!Array.isArray(job.steps)) continue;
    for (const step of job.steps) {
      if (isRecord(step)) steps.push(step);
    }
  }
  return steps;
}

export async function runGitHubActionsScanner(context: ScannerContext): Promise<Finding[]> {
  const findings: Finding[] = [];

  if (context.index.workflows.length === 0) {
    return [
      createFinding({
        ruleId: "ci/no-github-actions",
        scanner: "github-actions",
        category: "ci",
        severity: "medium",
        confidence: "high",
        title: "GitHub Actions workflow is missing",
        description: "No .github/workflows/*.yml or *.yaml files were found.",
        recommendation: "Add a basic CI workflow for tests, typecheck, lint, and build.",
      }),
    ];
  }

  for (const path of context.index.workflows) {
    const { workflow, contents } = await readWorkflow(context.root, path);

    for (const [jobName, job] of Object.entries(workflow.jobs ?? {})) {
      if (job["timeout-minutes"] === undefined) {
        findings.push(
          createFinding({
            ruleId: "ci/missing-timeout-minutes",
            scanner: "github-actions",
            category: "ci",
            severity: "low",
            confidence: "high",
            title: "GitHub Actions job timeout is missing",
            description: `Job ${jobName} does not define timeout-minutes.`,
            file: path,
            identity: [jobName],
            recommendation: "Set timeout-minutes on each job to avoid stuck CI runs.",
          }),
        );
      }
    }

    if (permissionsTooBroad(workflow.permissions) || Object.values(workflow.jobs ?? {}).some((job) => permissionsTooBroad(job.permissions))) {
      findings.push(
        createFinding({
          ruleId: "ci/permissions-too-broad",
          scanner: "github-actions",
          category: "ci",
          severity: "high",
          confidence: "high",
          title: "GitHub Actions permissions are too broad",
          description: "Workflow or job permissions use write-all.",
          file: path,
          recommendation: "Use least-privilege permissions such as contents: read.",
        }),
      );
    }

    if (workflowUsesNpmInstall(contents)) {
      findings.push(
        createFinding({
          ruleId: "ci/uses-npm-install",
          scanner: "github-actions",
          category: "ci",
          severity: "medium",
          confidence: "high",
          title: "Workflow uses npm install",
          description: "Workflow uses npm install instead of npm ci.",
          file: path,
          recommendation: "Use npm ci for reproducible installs when using npm.",
        }),
      );
    }

    const steps = workflowSteps(workflow);
    if (context.stack.packageManager !== undefined && context.stack.packageManager !== "unknown" && steps.some(isSetupNodeWithoutCache)) {
      findings.push(
        createFinding({
          ruleId: "ci/missing-install-cache",
          scanner: "github-actions",
          category: "ci",
          severity: "low",
          confidence: "high",
          title: "setup-node cache is missing",
          description: "actions/setup-node is used without configuring dependency cache.",
          file: path,
          recommendation: `Set cache: ${context.stack.packageManager} on actions/setup-node.`,
        }),
      );
    }

    const floatingAction = steps.map(stepUsesFloatingAction).find((uses) => uses !== undefined);
    if (floatingAction !== undefined) {
      findings.push(
        createFinding({
          ruleId: "ci/action-not-pinned",
          scanner: "github-actions",
          category: "ci",
          severity: "medium",
          confidence: "high",
          title: "Workflow action uses a floating branch",
          description: `${floatingAction} uses a floating branch reference.`,
          file: path,
          identity: [floatingAction],
          recommendation: "Use a version tag instead of main or master for third-party actions.",
        }),
      );
    }
  }

  return findings;
}
