import { readFile } from "node:fs/promises";
import { join } from "node:path";

export type PackageJson = {
  name?: string;
  private?: boolean;
  bin?: unknown;
  packageManager?: string;
  engines?: {
    node?: string;
  };
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

export async function readPackageJson(root: string, path: string): Promise<PackageJson> {
  let contents: string;
  try {
    contents = await readFile(join(root, path), "utf8");
  } catch (error) {
    throw new Error(`Unable to read package.json at ${path}`, { cause: error });
  }

  try {
    return JSON.parse(contents) as PackageJson;
  } catch (error) {
    throw new Error(`Invalid package.json at ${path}`, { cause: error });
  }
}

export function packageManagerName(packageManager: string | undefined): string | undefined {
  return packageManager?.split("@")[0];
}
