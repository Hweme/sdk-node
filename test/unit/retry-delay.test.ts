import { describe, expect, it } from "vitest"
import { computeRetryDelay, parseRetryAfter } from "../../src/http/retry-delay.js"

describe("retry delay", () => {
  it("reads Retry-After as seconds or an HTTP date", () => {
    expect(parseRetryAfter("3")).toBe(3000)
    expect(parseRetryAfter(new Date(10_000).toUTCString(), 4_000)).toBe(6000)
    expect(parseRetryAfter("soon")).toBeUndefined()
    expect(parseRetryAfter(null)).toBeUndefined()
  })

  it("backs off exponentially, capped at 8 seconds", () => {
    expect(computeRetryDelay(0, undefined, () => 1)).toBe(500)
    expect(computeRetryDelay(3, undefined, () => 1)).toBe(4000)
    expect(computeRetryDelay(10, undefined, () => 1)).toBe(8000)
    expect(computeRetryDelay(10, undefined, () => 0)).toBe(4000)
    expect(computeRetryDelay(0, 1500)).toBe(1500)
  })
})
