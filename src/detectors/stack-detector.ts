import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Framework, Language, PackageManager, StackFingerprint } from "../core/types.js";
import type { FileIndex } from "../indexer/create-file-index.js";

export type DetectStackOptions = {
  root: string;
  index: FileIndex;
};

type PackageJson = {
  packageManager?: string;
  workspaces?: unknown;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

type PackageJsonEntry = {
  path: string;
  packageJson: PackageJson;
};

const lockfileManagers: Record<string, PackageManager> = {
  "pnpm-lock.yaml": "pnpm",
  "package-lock.json": "npm",
  "yarn.lock": "yarn",
  "bun.lockb": "bun",
  "bun.lock": "bun",
};

const knownConfigPatterns = [
  /^nest-cli\.json$/,
  /^pnpm-workspace\.yaml$/,
  /^turbo\.json$/,
  /^nx\.json$/,
  /^lerna\.json$/,
  /^vite\.config\.[cm]?[jt]s$/,
  /^wrangler\.(toml|json|jsonc)$/,
];

async function readPackageJson(root: string, path: string): Promise<PackageJson> {
  const contents = await readFile(join(root, path), "utf8");
  try {
    return JSON.parse(contents) as PackageJson;
  } catch (error) {
    throw new Error(`Invalid package.json at ${path}`, { cause: error });
  }
}

function packageManagerFromPackageJson(value: string | undefined): PackageManager | undefined {
  if (value === undefined) return undefined;
  const manager = value.split("@")[0];
  if (manager === "pnpm" || manager === "npm" || manager === "yarn" || manager === "bun") return manager;
  return "unknown";
}

function dependenciesOf(packageJsons: PackageJson[]): Set<string> {
  const dependencies = new Set<string>();
  for (const packageJson of packageJsons) {
    for (const section of [packageJson.dependencies, packageJson.devDependencies, packageJson.peerDependencies]) {
      for (const name of Object.keys(section ?? {})) {
        dependencies.add(name);
      }
    }
  }
  return dependencies;
}

function hasFile(index: FileIndex, predicate: (path: string) => boolean): boolean {
  return index.files.some((file) => predicate(file.path));
}

function detectPackageManager(lockfiles: string[], packageJsons: PackageJsonEntry[]): PackageManager | undefined {
  if (lockfiles.length === 1) {
    const lockfile = lockfiles[0];
    return lockfile === undefined ? undefined : lockfileManagers[lockfile];
  }

  const rootPackageJson = packageJsons.find((entry) => entry.path === "package.json")?.packageJson;
  const rootManager = packageManagerFromPackageJson(rootPackageJson?.packageManager);
  if (rootManager !== undefined) return rootManager;

  const declaredManagers = new Set(
    packageJsons
      .map((entry) => packageManagerFromPackageJson(entry.packageJson.packageManager))
      .filter((manager): manager is PackageManager => manager !== undefined),
  );
  if (declaredManagers.size > 1) return "unknown";
  const onlyDeclaredManager = [...declaredManagers][0];
  if (onlyDeclaredManager !== undefined) return onlyDeclaredManager;

  if (lockfiles.length > 1) return "unknown";
  return undefined;
}

function detectFrameworks(index: FileIndex, dependencies: Set<string>): Framework[] {
  const frameworks: Framework[] = [];
  if (dependencies.has("react") || hasFile(index, (path) => path.endsWith(".tsx"))) frameworks.push("react");
  if (dependencies.has("vite") || hasFile(index, (path) => /^vite\.config\.[cm]?[jt]s$/.test(path))) frameworks.push("vite");
  if (dependencies.has("@nestjs/core") || index.byPath.has("nest-cli.json")) frameworks.push("nestjs");
  if (
    dependencies.has("wrangler") ||
    dependencies.has("@cloudflare/workers-types") ||
    hasFile(index, (path) => /^wrangler\.(toml|json|jsonc)$/.test(path))
  ) {
    frameworks.push("cloudflare-workers");
  }
  return frameworks;
}

function detectLanguages(index: FileIndex, dependencies: Set<string>): Language[] {
  const languages: Language[] = [];
  if (index.tsconfigs.length > 0 || dependencies.has("typescript") || hasFile(index, (path) => /\.[cm]?tsx?$/.test(path))) {
    languages.push("typescript");
  }
  if (hasFile(index, (path) => /\.[cm]?jsx?$/.test(path))) {
    languages.push("javascript");
  }
  return languages;
}

function detectConfigFiles(index: FileIndex): string[] {
  return index.files
    .map((file) => file.path)
    .filter((path) => index.tsconfigs.includes(path) || knownConfigPatterns.some((pattern) => pattern.test(path)))
    .sort((left, right) => left.localeCompare(right));
}

export async function detectStack(options: DetectStackOptions): Promise<StackFingerprint> {
  const packageJsonEntries = await Promise.all(
    options.index.packageJsons.map(async (path): Promise<PackageJsonEntry> => {
      return {
        path,
        packageJson: await readPackageJson(options.root, path),
      };
    }),
  );
  const packageJsons = packageJsonEntries.map((entry) => entry.packageJson);
  const dependencies = dependenciesOf(packageJsons);
  const lockfiles = options.index.files
    .map((file) => file.path)
    .filter((path) => lockfileManagers[path] !== undefined)
    .sort((left, right) => left.localeCompare(right));

  const configFiles = detectConfigFiles(options.index);
  const monorepo =
    configFiles.some((path) => ["pnpm-workspace.yaml", "turbo.json", "nx.json", "lerna.json"].includes(path)) ||
    packageJsons.some((packageJson) => packageJson.workspaces !== undefined);

  const stack: StackFingerprint = {
    monorepo,
    frameworks: detectFrameworks(options.index, dependencies),
    languages: detectLanguages(options.index, dependencies),
    tools: options.index.workflows.length > 0 ? ["github-actions"] : [],
    packageJsonPaths: options.index.packageJsons,
    lockfiles,
    configFiles,
  };

  const packageManager = detectPackageManager(lockfiles, packageJsonEntries);
  if (packageManager !== undefined) stack.packageManager = packageManager;

  return stack;
}
