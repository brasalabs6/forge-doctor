import { readFileSync } from "node:fs";

type PackageMetadata = {
  version: string;
};

export function readPackageVersion(): string {
  const packageUrl = new URL("../package.json", import.meta.url);
  const packageJson = JSON.parse(readFileSync(packageUrl, "utf8")) as PackageMetadata;
  return packageJson.version;
}
