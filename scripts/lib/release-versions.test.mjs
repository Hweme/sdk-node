import { describe, expect, it } from "vitest"
import { changelogSection, channelMismatch, nextVersion, tagFor } from "./release-versions.mjs"

describe("nextVersion", () => {
  it("bumps stable versions", () => {
    expect(nextVersion("0.1.0", "patch")).toBe("0.1.1")
    expect(nextVersion("0.1.3", "minor")).toBe("0.2.0")
    expect(nextVersion("0.9.1", "major")).toBe("1.0.0")
  })

  it("opens and continues prereleases", () => {
    expect(nextVersion("0.1.0", "prerelease", "alpha")).toBe("0.2.0-alpha.0")
    expect(nextVersion("0.2.0-alpha.0", "prerelease", "alpha")).toBe("0.2.0-alpha.1")
    expect(nextVersion("0.2.0-alpha.1", "prerelease", "beta")).toBe("0.2.0-beta.0")
    expect(nextVersion("0.2.0-beta.0", "prerelease", "beta")).toBe("0.2.0-beta.1")
    expect(() => nextVersion("0.2.0-beta.0", "prerelease", "alpha")).toThrow(/back to alpha/)
    expect(() => nextVersion("0.2.0", "prerelease")).toThrow(/--channel/)
  })

  it("promotes a prerelease to stable", () => {
    expect(nextVersion("0.2.0-beta.3", "promote")).toBe("0.2.0")
    expect(nextVersion("0.2.0-beta.3", "minor")).toBe("0.2.0")
    expect(() => nextVersion("0.2.0", "promote")).toThrow(/already stable/)
  })

  it("refuses unknown forms", () => {
    expect(() => nextVersion("0.2.0-rc.1", "patch")).toThrow(/Unsupported/)
    expect(() => nextVersion("0.2.0", "sideways")).toThrow(/Unknown bump/)
  })
})

describe("channelMismatch", () => {
  it("allows only matching channels", () => {
    expect(channelMismatch("0.2.0", "latest")).toBeNull()
    expect(channelMismatch("0.2.0-alpha.1", "alpha")).toBeNull()
    expect(channelMismatch("0.2.0-beta.1", "beta")).toBeNull()
    expect(channelMismatch("0.2.0-beta.1", "latest")).toMatch(/prerelease/)
    expect(channelMismatch("0.2.0-alpha.1", "beta")).toMatch(/only go to --channel alpha/)
    expect(channelMismatch("0.2.0", "alpha")).toMatch(/stable/)
    expect(channelMismatch("0.2.0", "next")).toMatch(/Unknown channel/)
  })
})

describe("changelog and tags", () => {
  it("groups commits by type", () => {
    const section = changelogSection({ version: "0.2.0", date: "2026-11-29", subjects: ["feat: page tools", "fix(http): retry 502", "docs: readme", "chore: release 0.1.0"] })
    expect(section).toContain("## 0.2.0 (2026-11-29)")
    expect(section).toContain("### Features\n\n- page tools")
    expect(section).toContain("### Fixes\n\n- retry 502")
    expect(section).toContain("### Other\n\n- readme")
    expect(section).not.toContain("release 0.1.0")
    expect(tagFor("0.2.0-beta.1")).toBe("node-v0.2.0-beta.1")
  })
})
