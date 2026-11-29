#!/usr/bin/env node
// npm run release:publish -- --channel alpha|beta|latest [--dry-run]
// Refuses a version that doesn't match the channel, runs release:check, then publishes to that dist-tag.
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import { channelMismatch, tagFor } from "./lib/release-versions.mjs"
import { readCommand, runCommand } from "./lib/run-command.mjs"

const packageDir = fileURLToPath(new URL("..", import.meta.url))

function publishArgs({ channel, dryRun }) {
  const args = ["publish", "--tag", channel, "--access", "public"]
  // Provenance is signed by the CI's OIDC identity and npm accepts it only from a public repo, so the
  // workflow opts in with NPM_PROVENANCE=true when the repo is public; a laptop or private repo skips it.
  if (process.env.GITHUB_ACTIONS === "true" && process.env.NPM_PROVENANCE === "true") args.push("--provenance")
  if (dryRun) args.push("--dry-run")
  return args
}

function main() {
  const { values } = parseArgs({ options: { channel: { type: "string" }, "dry-run": { type: "boolean", default: false }, "skip-check": { type: "boolean", default: false } } })
  const { version, name } = JSON.parse(readFileSync(`${packageDir}package.json`, "utf8"))
  const channel = values.channel
  if (channel === undefined) throw new Error("Pass --channel alpha, beta or latest")
  const mismatch = channelMismatch(version, channel)
  if (mismatch !== null) throw new Error(mismatch)
  const dryRun = values["dry-run"]
  if (!dryRun && readCommand("npm", ["view", `${name}@${version}`, "version"], { cwd: packageDir }) === version) {
    throw new Error(`${name}@${version} is already on npm; bump the version first`)
  }
  if (!values["skip-check"]) runCommand("npm", ["run", "release:check"], { cwd: packageDir })
  const args = publishArgs({ channel, dryRun })
  console.log(`\n${dryRun ? "Dry run: would publish" : "Publishing"} ${name}@${version} to dist-tag "${channel}" (tag ${tagFor(version)})`)
  if (!args.includes("--provenance")) console.log("Note: no --provenance (only signed from a public repo in GitHub Actions).")
  runCommand("npm", args, { cwd: packageDir })
}

try {
  main()
} catch (error) {
  console.error(`release:publish: ${error.message}`)
  process.exit(1)
}
