import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../src/config/schema.js";
import { detectStack } from "../src/detectors/stack-detector.js";
import { createFileIndex } from "../src/indexer/create-file-index.js";
import { runEnvScanner } from "../src/scanners/env-scanner.js";

const tempRoot = join(process.cwd(), ".test-tmp", "env-scanner");

async function writeProjectFile(path: string, contents: string): Promise<void> {
  const fullPath = join(tempRoot, path);
  await mkdir(join(fullPath, ".."), { recursive: true });
  await writeFile(fullPath, contents);
}

async function createContext(config = DEFAULT_CONFIG) {
  const index = await createFileIndex({
    root: tempRoot,
    ignores: config.scan.ignores,
    maxFileSizeKb: config.scan.maxFileSizeKb,
  });
  const stack = await detectStack({ root: tempRoot, index });
  return {
    root: tempRoot,
    config,
    index,
    stack,
  };
}

describe("environment scanner", () => {
  beforeEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempRoot, { recursive: true });
  });

  afterEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
  });

  it("reports used variables missing from env examples and client-side secret-like names", async () => {
    await writeProjectFile("package.json", JSON.stringify({ dependencies: { vite: "latest" } }));
    await writeProjectFile(".env.example", "DATABASE_URL=\n");
    await writeProjectFile(
      "src/main.ts",
      [
        "process.env.DATABASE_URL;",
        "process.env[\"API_TOKEN\"];",
        "import.meta.env.VITE_PUBLIC_URL;",
        "import.meta.env.VITE_API_SECRET;",
      ].join("\n"),
    );

    const findings = await runEnvScanner(await createContext());

    expect(findings.map((finding) => [finding.ruleId, finding.severity, finding.file, finding.startLine])).toEqual([
      ["env/used-var-missing-from-example", "medium", "src/main.ts", 2],
      ["env/used-var-missing-from-example", "medium", "src/main.ts", 3],
      ["env/used-var-missing-from-example", "medium", "src/main.ts", 4],
      ["env/client-secret-exposed", "high", "src/main.ts", 4],
    ]);
    expect(findings.map((finding) => finding.evidence)).toEqual([
      { variable: "API_TOKEN", exampleFilesChecked: [".env.example"] },
      { variable: "VITE_PUBLIC_URL", exampleFilesChecked: [".env.example"] },
      { variable: "VITE_API_SECRET", exampleFilesChecked: [".env.example"] },
      { variable: "VITE_API_SECRET" },
    ]);
  });

  it("does not require examples for built-in Vite environment constants", async () => {
    await writeProjectFile("package.json", JSON.stringify({ dependencies: { vite: "latest" } }));
    await writeProjectFile(".env.example", "");
    await writeProjectFile(
      "src/main.ts",
      [
        "import.meta.env.BASE_URL;",
        "import.meta.env.DEV;",
        "import.meta.env.MODE;",
        "import.meta.env.PROD;",
        "import.meta.env.SSR;",
      ].join("\n"),
    );

    await expect(runEnvScanner(await createContext())).resolves.toEqual([]);
  });

  it("requires examples for Vite built-in names when they are read from process env", async () => {
    await writeProjectFile("package.json", JSON.stringify({ dependencies: { vite: "latest" } }));
    await writeProjectFile(".env.example", "");
    await writeProjectFile("src/main.ts", ["process.env.DEV;", "process.env[\"MODE\"];"].join("\n"));

    const findings = await runEnvScanner(await createContext());

    expect(findings.map((finding) => [finding.ruleId, finding.evidence])).toEqual([
      ["env/used-var-missing-from-example", { variable: "DEV", exampleFilesChecked: [".env.example"] }],
      ["env/used-var-missing-from-example", { variable: "MODE", exampleFilesChecked: [".env.example"] }],
    ]);
  });

  it("does not report environment references inside string literals", async () => {
    await writeProjectFile("package.json", JSON.stringify({ devDependencies: { typescript: "latest" } }));
    await writeProjectFile(".env.example", "REAL_ENV=\n");
    await writeProjectFile(
      "src/main.ts",
      [
        "const fixture = \"process.env.STRING_ONLY\";",
        "const bracketFixture = 'process.env[\"BRACKET_ONLY\"]';",
        "const viteFixture = `import.meta.env.VITE_STRING_ONLY`;",
        "process.env.REAL_ENV;",
      ].join("\n"),
    );

    expect(await runEnvScanner(await createContext())).toEqual([]);
  });

  it("reports environment references inside template literal interpolation", async () => {
    await writeProjectFile("package.json", JSON.stringify({ devDependencies: { typescript: "latest" } }));
    await writeProjectFile(".env.example", "");
    await writeProjectFile("src/main.ts", "const url = `https://${process.env.API_URL}/v1`;\nvoid url;\n");

    const findings = await runEnvScanner(await createContext());

    expect(findings.map((finding) => [finding.ruleId, finding.evidence])).toEqual([
      ["env/used-var-missing-from-example", { variable: "API_URL", exampleFilesChecked: [".env.example"] }],
    ]);
  });

  it("honors config that disables missing env example findings", async () => {
    await writeProjectFile("package.json", JSON.stringify({ devDependencies: { typescript: "latest" } }));
    await writeProjectFile(".env.example", "");
    await writeProjectFile(
      "src/main.ts",
      ["process.env.API_TOKEN;", "import.meta.env.VITE_API_SECRET;"].join("\n"),
    );

    const findings = await runEnvScanner(
      await createContext({
        ...DEFAULT_CONFIG,
        compliance: {
          ...DEFAULT_CONFIG.compliance,
          env: {
            requireExampleForUsedVars: false,
          },
        },
      }),
    );

    expect(findings.map((finding) => finding.ruleId)).toEqual(["env/client-secret-exposed"]);
  });

  it("does not read env example files when missing env example findings are disabled", async () => {
    await writeProjectFile("package.json", JSON.stringify({ devDependencies: { typescript: "latest" } }));
    await writeProjectFile(".env.example", "API_TOKEN=\n");
    await writeProjectFile("src/main.ts", "process.env.API_TOKEN;\n");

    const context = await createContext({
      ...DEFAULT_CONFIG,
      compliance: {
        ...DEFAULT_CONFIG.compliance,
        env: {
          requireExampleForUsedVars: false,
        },
      },
    });
    await rm(join(tempRoot, ".env.example"), { force: true });

    await expect(runEnvScanner(context)).resolves.toEqual([]);
  });

  it("does not treat over-limit env example files as checked documentation", async () => {
    await writeProjectFile("package.json", JSON.stringify({ devDependencies: { typescript: "latest" } }));
    await writeProjectFile(".env.example", `${"#".repeat(2048)}\nAPI_TOKEN=\n`);
    await writeProjectFile("src/main.ts", "process.env.API_TOKEN;\n");

    const findings = await runEnvScanner(
      await createContext({
        ...DEFAULT_CONFIG,
        scan: {
          ...DEFAULT_CONFIG.scan,
          maxFileSizeKb: 1,
        },
      }),
    );

    expect(findings.map((finding) => [finding.ruleId, finding.evidence])).toEqual([
      ["env/used-var-missing-from-example", { variable: "API_TOKEN", exampleFilesChecked: [] }],
    ]);
  });

  it("ignores string-only environment references inside template literal interpolation", async () => {
    await writeProjectFile("package.json", JSON.stringify({ devDependencies: { typescript: "latest" } }));
    await writeProjectFile(".env.example", "");
    await writeProjectFile(
      "src/main.ts",
      'const url = `${"process.env.NOT_REAL"} ${process.env.REAL_ENV}`;\nvoid url;\n',
    );

    const findings = await runEnvScanner(await createContext());

    expect(findings.map((finding) => finding.evidence)).toEqual([
      { variable: "REAL_ENV", exampleFilesChecked: [".env.example"] },
    ]);
  });

  it("reports committed dotenv files without leaking dotenv values", async () => {
    await writeProjectFile("package.json", "{}");
    await writeProjectFile(".env", "API_SECRET=super-secret-value\n");
    await writeProjectFile(".env.example", "API_SECRET=\n");

    const findings = await runEnvScanner(await createContext());

    expect(findings.map((finding) => [finding.ruleId, finding.severity, finding.file])).toEqual([
      ["env/dotenv-committed", "high", ".env"],
    ]);
    expect(JSON.stringify(findings)).not.toContain("super-secret-value");
  });
});
