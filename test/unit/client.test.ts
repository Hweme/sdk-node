import { afterEach, describe, expect, it, vi } from "vitest"
import Hweme, { HwemeConfigurationError } from "../../src/index.js"
import { assertServerRuntime } from "../../src/runtime/assert-server-runtime.js"
import { TEST_KEY } from "./fake-adapter.js"

const build = (options: ConstructorParameters<typeof Hweme>[0]) => () => new Hweme(options)

describe("new Hweme", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("refuses a publishable key, without echoing it", () => {
    const attempt = build({ apiKey: "pk_live_8f2kq1v7m3x9" })
    expect(attempt).toThrow(HwemeConfigurationError)
    expect(attempt).toThrow(/publishable key/)
    try {
      attempt()
    } catch (error) {
      expect(String((error as Error).message)).not.toContain("8f2kq1v7m3x9")
    }
  })

  it("refuses a missing key and anything that isn't a secret key", () => {
    vi.stubEnv("HWEME_API_KEY", "")
    expect(build({})).toThrow(/No API key/)
    expect(build({ apiKey: "hello" })).toThrow(/hw_live_/)
  })

  it("reads HWEME_API_KEY when no key is passed", () => {
    vi.stubEnv("HWEME_API_KEY", TEST_KEY)
    expect(build({})).not.toThrow()
  })

  it("never sends the key over plain HTTP, except to localhost", () => {
    expect(build({ apiKey: TEST_KEY, baseUrl: "http://api.example.com" })).toThrow(/https/)
    expect(build({ apiKey: TEST_KEY, baseUrl: "https://user:pw@api.example.com" })).toThrow(/credentials/)
    expect(build({ apiKey: TEST_KEY, baseUrl: "http://localhost:3000" })).not.toThrow()
  })

  it("refuses bad timeouts and retry counts", () => {
    expect(build({ apiKey: TEST_KEY, timeoutMs: 0 })).toThrow(/timeoutMs/)
    expect(build({ apiKey: TEST_KEY, maxRetries: -1 })).toThrow(/maxRetries/)
  })

  it("doesn't show the key when the client is logged", () => {
    const hweme = new Hweme({ apiKey: TEST_KEY })
    expect(JSON.stringify(hweme)).not.toContain(TEST_KEY)
  })
})

describe("browser refusal", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("throws where window or document exist, pointing at the Web Widget", () => {
    expect(() => assertServerRuntime({ window: {} })).toThrow(/Web Widget/)
    expect(() => assertServerRuntime({ document: {} })).toThrow(HwemeConfigurationError)
    expect(() => assertServerRuntime({})).not.toThrow()
  })

  it("refuses to construct in a page", () => {
    vi.stubGlobal("window", {})
    expect(build({ apiKey: TEST_KEY })).toThrow(/runs only on your server/)
  })
})
