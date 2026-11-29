#!/usr/bin/env node
// npm run version:bump -- patch|minor|major
// npm run version:bump -- prerelease --channel alpha|beta
// npm run version:bump -- promote
// Updates package.json (the only place the version is written) and CHANGELOG.md. Never commits or tags: the release workflow tags.
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import { changelogSection, nextVersion, tagFor } from "./lib/release-versions.mjs"
import { readCommand } from "./lib/run-command.mjs"

const packageDir = fileURLToPath(new URL("..", import.meta.url))
const path = (file) => `${packageDir}${file}`

function commitSubjectsSinceLastTag() {
  const lastTag = readCommand("git", ["describe", "--tags", "--abbrev=0", "--match", "node-v*"], { cwd: packageDir })
  const range = lastTag === undefined ? ["HEAD"] : [`${lastTag}..HEAD`]
  const log = readCommand("git", ["log", ...range, "--no-merges", "--pretty=format:%s", "--", "."], { cwd: packageDir })
  return (log ?? "").split("\n").filter((line) => line.trim() !== "")
}

function writeChangelog(section) {
  const file = path("CHANGELOG.md")
  const header = "# Changelog\n\nAll notable changes to `@hweme/sdk`.\n"
  const existing = existsSync(file) ? readFileSync(file, "utf8") : header
  const body = existing.startsWith("# Changelog") ? existing.slice(existing.indexOf("\n## ") === -1 ? existing.length : existing.indexOf("\n## ") + 1) : existing
  writeFileSync(file, `${header}\n${section}\n${body}`.replace(/\n{3,}/g, "\n\n"))
}

function main() {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { channel: { type: "string" } } })
  const manifest = JSON.parse(readFileSync(path("package.json"), "utf8"))
  const version = nextVersion(manifest.version, positionals[0], values.channel)
  manifest.version = version
  writeFileSync(path("package.json"), `${JSON.stringify(manifest, null, 2)}\n`)
  const date = new Date().toISOString().slice(0, 10)
  writeChangelog(changelogSection({ version, date, subjects: commitSubjectsSinceLastTag() }))
  console.log(`Version ${version} (package.json and CHANGELOG.md updated).`)
  console.log(`Review CHANGELOG.md, then commit and push. The release workflow creates ${tagFor(version)}.`)
}

try {
  main()
} catch (error) {
  console.error(`version:bump: ${error.message}`)
  process.exit(1)
}
