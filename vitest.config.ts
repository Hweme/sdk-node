import { defineConfig } from "vitest/config"
import { readPackageVersion } from "./read-package-version.js"

export default defineConfig({
  define: { __SDK_VERSION__: JSON.stringify(readPackageVersion()) },
  test: {
    include: ["test/**/*.test.ts", "scripts/**/*.test.mjs"],
    environment: "node",
  },
})
