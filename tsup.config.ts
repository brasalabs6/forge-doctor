import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/bin.ts", "src/cli.ts", "src/index.ts"],
  format: ["esm"],
  clean: true,
  dts: true,
  shims: false,
  splitting: false,
  sourcemap: true,
  target: "node20",
});
