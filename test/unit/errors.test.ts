import { describe, expect, it } from "vitest"
import { AuthenticationError, HwemeError } from "../../src/index.js"

describe("errors", () => {
  it("never carry a key, chat pass, webhook secret or bearer token, even when a server echoes one", () => {
    const error = new AuthenticationError({
      status: 401,
      message: "Key hw_live_4eC39HqLyjWDarjtT1zdp7dc is revoked; pass wst_abc123 and whsec_zz9 refused; Bearer eyJhbGciOi.x.y",
      param: "hw_test_abc123def456",
    })
    const everything = `${error.message} ${error.param} ${JSON.stringify(error)} ${String(error.stack)}`
    for (const secret of ["4eC39HqLyjWDarjtT1zdp7dc", "wst_abc123", "whsec_zz9", "eyJhbGciOi", "hw_test_abc123def456"]) {
      expect(everything).not.toContain(secret)
    }
    expect(error.message).toContain("[redacted]")
    expect(new HwemeError({ message: "Use a key that starts with hw_live_ or hw_test_" }).message).toContain("hw_live_ or hw_test_")
  })
})
