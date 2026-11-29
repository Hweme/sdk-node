#!/usr/bin/env node
// Packs the built SDK and checks it the way a customer will get it: publint, are-the-types-wrong, and a real
// install into a fresh ESM project and a fresh CommonJS project. Run after `npm run build`.
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { runCommand } from "./lib/run-command.mjs"

const packageDir = fileURLToPath(new URL("..", import.meta.url))
const bin = (name) => join(packageDir, "node_modules", ".bin", name)

const ESM_SMOKE = `import Hweme, { Hweme as Named, createWidgetSessionHandler, HwemeError, SDK_VERSION } from "@hweme/sdk"
if (Hweme !== Named || typeof createWidgetSessionHandler !== "function" || typeof HwemeError !== "function") throw new Error("bad ESM exports")
const hweme = new Hweme({ apiKey: "hw_test_smoke" })
if (typeof hweme.widgetSessions.create !== "function") throw new Error("no widgetSessions")
console.log("ESM ok", SDK_VERSION)
`
const CJS_SMOKE = `const sdk = require("@hweme/sdk")
const Hweme = sdk.default
if (Hweme !== sdk.Hweme || typeof sdk.createExpressWidgetSessionHandler !== "function") throw new Error("bad CJS exports")
const hweme = new Hweme({ apiKey: "hw_test_smoke" })
if (typeof hweme.widgetSessions.revoke !== "function") throw new Error("no widgetSessions")
console.log("CJS ok", sdk.SDK_VERSION)
`

function smokeInstall({ workDir, tarball, type }) {
  const project = join(workDir, type)
  runCommand("mkdir", ["-p", project])
  writeFileSync(join(project, "package.json"), JSON.stringify({ name: `smoke-${type}`, private: true, type: type === "esm" ? "module" : "commonjs" }))
  runCommand("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error", tarball], { cwd: project })
  const file = type === "esm" ? "smoke.mjs" : "smoke.cjs"
  writeFileSync(join(project, file), type === "esm" ? ESM_SMOKE : CJS_SMOKE)
  runCommand("node", [file], { cwd: project })
}

const workDir = mkdtempSync(join(tmpdir(), "hweme-sdk-pack-"))
try {
  runCommand("npm", ["pack", "--pack-destination", workDir, "--loglevel=error"], { cwd: packageDir })
  const tarball = join(workDir, readdirSync(workDir).find((file) => file.endsWith(".tgz")))
  runCommand(bin("publint"), ["run", "--strict", tarball], { cwd: packageDir })
  runCommand(bin("attw"), [tarball, "--profile", "node16"], { cwd: packageDir })
  smokeInstall({ workDir, tarball, type: "esm" })
  smokeInstall({ workDir, tarball, type: "cjs" })
  console.log("check:package passed")
} catch (error) {
  console.error(`check:package: ${error.message}`)
  process.exitCode = 1
} finally {
  rmSync(workDir, { recursive: true, force: true })
}
