import { defineConfig } from "tsup"
import { readPackageVersion } from "./read-package-version.js"

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: true,
  clean: true,
  target: "node20",
  platform: "neutral",
  treeshake: true,
  define: { __SDK_VERSION__: JSON.stringify(readPackageVersion()) },
})
