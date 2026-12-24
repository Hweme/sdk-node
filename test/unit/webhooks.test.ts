import { createHmac } from "node:crypto"
import { describe, expect, it } from "vitest"
import Hweme, { verifyWebhookSignature, WebhookSignatureError } from "../../src/index.js"
import { TEST_KEY } from "./fake-adapter.js"

const SECRET = "whsec_9f8e7d6c5b4a3f2e1d0c9b8a"
const OLD_SECRET = "whsec_old0old0old0old0old0old0"
const BODY = JSON.stringify({ id: "evt_1", type: "call.ended", data: { call_id: "call_1" } })
const NOW = new Date("2026-12-23T12:00:00Z")
const T = Math.floor(NOW.getTime() / 1000)

function sign(input: { secret: string; body?: string; at?: number }): string {
  const at = input.at ?? T
  return `v1=${createHmac("sha256", input.secret).update(`${at}.${input.body ?? BODY}`).digest("hex")}`
}
const header = (...parts: string[]) => [`t=${T}`, ...parts].join(",")
const verify = (signature: string | undefined, overrides: Partial<Parameters<typeof verifyWebhookSignature>[0]> = {}) =>
  verifyWebhookSignature({ payload: BODY, signature, secret: SECRET, now: NOW, ...overrides })

function codeOf(attempt: () => unknown): string {
  try {
    attempt()
  } catch (error) {
    expect(error).toBeInstanceOf(WebhookSignatureError)
    return (error as WebhookSignatureError).code
  }
  throw new Error("expected a WebhookSignatureError")
}

describe("webhooks.verify", () => {
  it("accepts a correctly signed delivery and returns its body", () => {
    expect(verify(header(sign({ secret: SECRET })))).toEqual(JSON.parse(BODY))
    const hweme = new Hweme({ apiKey: TEST_KEY })
    expect(hweme.webhooks.verify({ payload: Buffer.from(BODY), signature: [header(sign({ secret: SECRET }))], secret: SECRET, now: NOW })).toEqual(JSON.parse(BODY))
  })

  it("refuses an unsigned, malformed or forged delivery", () => {
    expect(codeOf(() => verify(undefined))).toBe("signature_missing")
    expect(codeOf(() => verify("garbage"))).toBe("signature_malformed")
    expect(codeOf(() => verify(header("v1=zz")))).toBe("signature_malformed")
    expect(codeOf(() => verify(header(sign({ secret: "whsec_attacker_guess" }))))).toBe("signature_mismatch")
    expect(codeOf(() => verify(`t=${T},v1=${"0".repeat(64)}`))).toBe("signature_mismatch")
  })

  it("refuses a body changed after signing", () => {
    const signature = header(sign({ secret: SECRET }))
    expect(codeOf(() => verify(signature, { payload: BODY.replace("call_1", "call_2") }))).toBe("signature_mismatch")
  })

  it("refuses a replay of an old delivery, even with a valid signature", () => {
    const old = T - 301
    expect(codeOf(() => verify(`t=${old},${sign({ secret: SECRET, at: old })}`))).toBe("signature_expired")
    const shifted = `t=${T},${sign({ secret: SECRET, at: old })}`
    expect(codeOf(() => verify(shifted))).toBe("signature_mismatch")
  })

  it("accepts either secret during a rotation, and refuses with no secret", () => {
    expect(verify(header(sign({ secret: SECRET }), sign({ secret: OLD_SECRET })), { secret: [OLD_SECRET] })).toBeTruthy()
    expect(verify(header(sign({ secret: OLD_SECRET })), { secret: [SECRET, OLD_SECRET] })).toBeTruthy()
    expect(codeOf(() => verify(header(sign({ secret: SECRET })), { secret: "" }))).toBe("secret_missing")
  })
})
