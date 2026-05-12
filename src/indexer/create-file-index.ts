import { open, stat } from "node:fs/promises";
import { join } from "node:path";
import fastGlob from "fast-glob";

export type IndexedFile = {
  path: string;
  absolutePath: string;
  sizeBytes: number;
  readable: boolean;
};

export type FileIndex = {
  root: string;
  files: IndexedFile[];
  byPath: Map<string, IndexedFile>;
  packageJsons: string[];
  tsconfigs: string[];
  envExamples: string[];
  workflows: string[];
};

export type CreateFileIndexOptions = {
  root: string;
  ignores: string[];
  maxFileSizeKb: number;
};

function normalizePath(path: string): string {
  return path.split("\\").join("/");
}

function isTsConfig(path: string): boolean {
  return path === "tsconfig.json" || /^tsconfig\..+\.json$/.test(path);
}

function isEnvExample(path: string): boolean {
  return path === ".env.example" || path === ".env.sample" || path === ".env.template";
}

function isWorkflow(path: string): boolean {
  return /^\.github\/workflows\/.+\.ya?ml$/.test(path);
}

async function isBinaryLike(path: string, sizeBytes: number): Promise<boolean> {
  if (sizeBytes === 0) return false;

  const file = await open(path, "r");
  try {
    const buffer = Buffer.alloc(Math.min(sizeBytes, 8192));
    const result = await file.read(buffer, 0, buffer.length, 0);
    return buffer.subarray(0, result.bytesRead).includes(0);
  } finally {
    await file.close();
  }
}

export async function createFileIndex(options: CreateFileIndexOptions): Promise<FileIndex> {
  const paths = (
    await fastGlob("**/*", {
      cwd: options.root,
      dot: true,
      ignore: options.ignores,
      onlyFiles: true,
      unique: true,
    })
  )
    .map(normalizePath)
    .sort((left, right) => left.localeCompare(right));

  const files: IndexedFile[] = [];
  const maxSizeBytes = options.maxFileSizeKb * 1024;

  for (const path of paths) {
    const absolutePath = join(options.root, path);
    const fileStat = await stat(absolutePath);
    if (await isBinaryLike(absolutePath, fileStat.size)) continue;

    files.push({
      path,
      absolutePath,
      sizeBytes: fileStat.size,
      readable: fileStat.size <= maxSizeBytes,
    });
  }

  const byPath = new Map(files.map((file) => [file.path, file]));

  return {
    root: options.root,
    files,
    byPath,
    packageJsons: files.map((file) => file.path).filter((path) => path.endsWith("package.json")),
    tsconfigs: files.map((file) => file.path).filter(isTsConfig),
    envExamples: files.map((file) => file.path).filter(isEnvExample),
    workflows: files.map((file) => file.path).filter(isWorkflow),
  };
}
