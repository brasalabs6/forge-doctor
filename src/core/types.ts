export const REPORT_SCHEMA_VERSION = "forge.doctor.report.v1" as const;

export type Severity = "critical" | "high" | "medium" | "low" | "info";
export type Confidence = "high" | "medium" | "low";

export type FindingCategory =
  | "compliance"
  | "dependencies"
  | "typescript"
  | "environment"
  | "ci"
  | "framework"
  | "maintainability";

export type FindingFix = {
  kind: "manual" | "agent";
  instructions: string;
  risk: "low" | "medium" | "high";
};

export type Finding = {
  id: string;
  ruleId: string;
  scanner: string;
  category: FindingCategory;
  severity: Severity;
  confidence: Confidence;
  title: string;
  description: string;
  file?: string;
  startLine?: number;
  endLine?: number;
  evidence?: Record<string, unknown>;
  recommendation?: string;
  fix?: FindingFix;
};

export type FindingInput = Omit<Finding, "id"> & {
  id?: string | undefined;
  identity?: readonly string[] | undefined;
};

export type RepositoryInfo = {
  root: string;
  name?: string;
  git?: {
    remoteUrl?: string;
    provider?: "github" | "gitlab" | "bitbucket" | "unknown";
    owner?: string;
    repo?: string;
    branch?: string;
    sha?: string;
    dirty?: boolean;
  };
  forge?: {
    repositoryId?: string;
    installationId?: string;
  };
};

export type ScanEnvironment = {
  ci: boolean;
  provider?: "github-actions" | "unknown";
  nodeVersion: string;
  platform: string;
  arch: string;
};

export type PackageManager = "pnpm" | "npm" | "yarn" | "bun" | "unknown";
export type Framework = "react" | "vite" | "nestjs" | "cloudflare-workers" | "unknown";
export type Language = "typescript" | "javascript";

export type StackFingerprint = {
  packageManager?: PackageManager;
  monorepo: boolean;
  frameworks: Framework[];
  languages: Language[];
  tools: string[];
  packageJsonPaths: string[];
  lockfiles: string[];
  configFiles: string[];
};

export type ScanSummary = {
  totalFindings: number;
  bySeverity: Record<Severity, number>;
  byCategory: Partial<Record<FindingCategory, number>>;
  passedScanners: number;
  failedScanners: number;
  skippedScanners: number;
};

export type ScoreSet = {
  overall: number;
  categories: Record<FindingCategory, number>;
};

export type ScannerRun = {
  id: string;
  title: string;
  status: "passed" | "failed" | "skipped";
  durationMs: number;
  findingsCount: number;
  error?: string;
};

export type ScanReport = {
  schemaVersion: typeof REPORT_SCHEMA_VERSION;
  doctorVersion: string;
  generatedAt: string;
  repository: RepositoryInfo;
  environment: ScanEnvironment;
  stack: StackFingerprint;
  summary: ScanSummary;
  scores: ScoreSet;
  findings: Finding[];
  scanners: ScannerRun[];
  metadata: Record<string, unknown>;
};
