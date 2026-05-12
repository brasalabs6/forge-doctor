import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readPackageJson } from "../src/utils/package-json.js";

const tempRoot = join(process.cwd(), ".test-tmp", "package-json");

describe("package.json reader", () => {
  beforeEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
    await mkdir(tempRoot, { recursive: true });
  });

  afterEach(async () => {
    await rm(tempRoot, { force: true, recursive: true });
  });

  it("fails with path context when package.json cannot be read", async () => {
    await expect(readPackageJson(tempRoot, "package.json")).rejects.toThrow(
      "Unable to read package.json at package.json",
    );
  });
});
