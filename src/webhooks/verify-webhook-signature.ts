import { createHmac, timingSafeEqual } from "node:crypto"
import { WebhookSignatureError } from "../errors.js"

export interface VerifyWebhookParams {
  /** The raw request body exactly as received (string or Buffer), before any JSON parsing. */
  payload: string | Buffer
  /** The `Hweme-Signature` header: `t=<unix seconds>,v1=<hex>[,v1=<hex>…]`. */
  signature: string | string[] | undefined
  /** The endpoint's signing secret (`whsec_…`). During a rotation, pass both secrets. */
  secret: string | readonly string[]
  /** Oldest accepted timestamp, in seconds. Default 300 (5 minutes), as Hweme signs. */
  toleranceSeconds?: number
  /** For tests: the current time. */
  now?: Date
}

const DEFAULT_TOLERANCE_SECONDS = 300
const MAX_HEADER_LENGTH = 2048
const HEX_SHA256 = /^[0-9a-f]{64}$/

function refuse(code: string, message: string): never {
  throw new WebhookSignatureError({ code, message, status: 400 })
}

function readHeader(signature: VerifyWebhookParams["signature"]): { timestamp: number; candidates: Buffer[] } {
  const header = Array.isArray(signature) ? signature[0] : signature
  if (typeof header !== "string" || header.length === 0) refuse("signature_missing", "No Hweme-Signature header")
  if (header.length > MAX_HEADER_LENGTH) refuse("signature_malformed", "Hweme-Signature is too long")
  let timestamp: number | undefined
  const candidates: Buffer[] = []
  for (const part of header.split(",")) {
    const [name, value = ""] = part.trim().split("=", 2)
    if (name === "t" && /^\d{1,12}$/.test(value)) timestamp = Number(value)
    if (name === "v1" && HEX_SHA256.test(value)) candidates.push(Buffer.from(value, "hex"))
  }
  if (timestamp === undefined || candidates.length === 0) refuse("signature_malformed", "Hweme-Signature has no t= or v1=")
  return { timestamp, candidates }
}

/**
 * Checks a Hweme webhook: `HMAC-SHA256(secret, "<t>.<raw body>")` must equal one `v1=` (constant-time),
 * and `t` must be within `toleranceSeconds` of now (replays of old deliveries are refused). Returns the
 * parsed JSON body; throws `WebhookSignatureError` otherwise.
 */
export function verifyWebhookSignature(params: VerifyWebhookParams): unknown {
  const secrets = (typeof params.secret === "string" ? [params.secret] : [...params.secret]).filter((secret) => secret.length > 0)
  if (secrets.length === 0) refuse("secret_missing", "No webhook signing secret was given")
  const { timestamp, candidates } = readHeader(params.signature)
  const tolerance = params.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS
  const nowSeconds = Math.floor((params.now ?? new Date()).getTime() / 1000)
  if (Math.abs(nowSeconds - timestamp) > tolerance) refuse("signature_expired", "Hweme-Signature timestamp is outside the tolerance")
  const body = typeof params.payload === "string" ? params.payload : params.payload.toString("utf8")
  const matches = secrets.some((secret) => {
    const expected = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest()
    return candidates.some((candidate) => timingSafeEqual(candidate, expected))
  })
  if (!matches) refuse("signature_mismatch", "Hweme-Signature doesn't match the body")
  try {
    return JSON.parse(body) as unknown
  } catch {
    return refuse("payload_invalid", "The webhook body isn't JSON")
  }
}
