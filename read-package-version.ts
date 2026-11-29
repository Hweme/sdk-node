import { readFileSync } from "node:fs"

/** package.json's `version`: the one source of the SDK's version (build and tests inject it). */
export function readPackageVersion(): string {
  const manifest = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string }
  return manifest.version
}
