import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { SDK_VERSION } from "../../src/version.js"
import { buildUserAgent } from "../../src/runtime/build-user-agent.js"

describe("version", () => {
  it("matches package.json", () => {
    const manifest = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string }
    expect(SDK_VERSION).toBe(manifest.version)
  })

  it("is in the user agent with the Node version", () => {
    expect(buildUserAgent()).toBe(`hweme-node/${SDK_VERSION} node/${process.versions.node}`)
  })
})
