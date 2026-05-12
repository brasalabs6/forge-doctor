import type { DoctorConfig } from "../config/schema.js";
import type { StackFingerprint } from "../core/types.js";
import type { FileIndex } from "../indexer/create-file-index.js";

export type ScannerContext = {
  root: string;
  config: DoctorConfig;
  index: FileIndex;
  stack: StackFingerprint;
};
