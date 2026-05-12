import type { FileIndex } from "../indexer/create-file-index.js";

export function rootPackageJsonPath(index: FileIndex): string | undefined {
  return index.packageJsons.includes("package.json") ? "package.json" : index.packageJsons[0];
}
