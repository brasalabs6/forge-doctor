import { z } from "zod";
import type { Severity } from "../core/types.js";

const severitySchema = z.enum(["critical", "high", "medium", "low", "info"]);
const levelSchema = z.enum(["quick", "standard", "deep"]);

export const configFileSchema = z
  .object({
    version: z.literal(1),
    project: z
      .object({
        name: z.string().min(1).optional(),
      })
      .optional(),
    scan: z
      .object({
        ignores: z.array(z.string().min(1)).optional(),
        maxFileSizeKb: z.number().int().positive().optional(),
        offline: z.boolean().optional(),
        level: levelSchema.optional(),
        include: z.array(z.string().min(1)).optional(),
        exclude: z.array(z.string().min(1)).optional(),
      })
      .optional(),
    compliance: z
      .object({
        requiredFiles: z.array(z.string().min(1)).optional(),
        package: z
          .object({
            requiredScripts: z.array(z.string().min(1)).optional(),
            requiredFields: z.array(z.string().min(1)).optional(),
          })
          .optional(),
        env: z
          .object({
            requireExampleForUsedVars: z.boolean().optional(),
          })
          .optional(),
      })
      .optional(),
    thresholds: z
      .object({
        failOn: severitySchema.optional(),
      })
      .optional(),
    upload: z
      .object({
        enabled: z.boolean().optional(),
        apiUrl: z.url().optional(),
        token: z.string().min(1).optional(),
      })
      .optional(),
  })
  .strict();

export type ConfigFile = z.infer<typeof configFileSchema>;
export type ScanLevel = z.infer<typeof levelSchema>;

export type DoctorConfig = {
  version: 1;
  project: {
    name: string;
  };
  scan: {
    ignores: string[];
    maxFileSizeKb: number;
    offline: boolean;
    level: ScanLevel;
    include: string[];
    exclude: string[];
  };
  compliance: {
    requiredFiles: string[];
    package: {
      requiredScripts: string[];
      requiredFields: string[];
    };
    env: {
      requireExampleForUsedVars: boolean;
    };
  };
  thresholds: {
    failOn?: Severity;
  };
  upload: {
    enabled: boolean;
    apiUrl?: string;
    token?: string;
  };
};

export type CliConfigOverrides = {
  apiUrl?: string;
  token?: string;
  offline?: boolean;
  level?: ScanLevel;
  failOn?: Severity;
  include?: string[];
  exclude?: string[];
  uploadEnabled?: boolean;
};

export const DEFAULT_CONFIG: DoctorConfig = {
  version: 1,
  project: {
    name: "auto",
  },
  scan: {
    ignores: [
      "**/.git/**",
      "**/node_modules/**",
      "**/dist/**",
      "**/build/**",
      "**/.next/**",
      "**/.turbo/**",
      "**/coverage/**",
      "**/.wrangler/**",
      "**/.cache/**",
      "**/.test-tmp/**",
    ],
    maxFileSizeKb: 512,
    offline: false,
    level: "quick",
    include: [],
    exclude: [],
  },
  compliance: {
    requiredFiles: ["README.md", ".gitignore", ".env.example"],
    package: {
      requiredScripts: ["lint", "test", "typecheck", "build"],
      requiredFields: ["packageManager", "engines.node"],
    },
    env: {
      requireExampleForUsedVars: true,
    },
  },
  thresholds: {},
  upload: {
    enabled: false,
  },
};
