import type { Finding, FindingCategory } from "./types.js";

export type ScanContext = Record<string, unknown>;

export type Scanner = {
  id: string;
  title: string;
  category: FindingCategory;
  run: (context: ScanContext) => Promise<Finding[]>;
};
