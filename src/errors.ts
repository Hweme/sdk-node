import { redactSecrets } from "./redact-secrets.js"

/** Fields every Hweme error carries. `status` is undefined when no response arrived. */
export interface HwemeErrorFields {
  message: string
  status?: number | undefined
  code?: string | undefined
  type?: string | undefined
  param?: string | null | undefined
  requestId?: string | undefined
}

/**
 * Base class of every error the SDK throws. Never carries the API key or a chat pass: the request is
 * never attached, and secret-shaped values in a message (even one echoed by a server) are redacted.
 */
export class HwemeError extends Error {
  readonly status: number | undefined
  readonly code: string
  readonly type: string | undefined
  readonly param: string | null
  readonly requestId: string | undefined

  constructor(fields: HwemeErrorFields) {
    super(redactSecrets(fields.message))
    this.name = new.target.name
    this.status = fields.status
    this.code = fields.code ?? "unknown_error"
    this.type = fields.type
    this.param = fields.param === undefined || fields.param === null ? null : redactSecrets(fields.param)
    this.requestId = fields.requestId
  }
}

/** 400 or 422, or input the SDK refused before sending. */
export class InvalidRequestError extends HwemeError {}

/** 401: missing, invalid or revoked API key. */
export class AuthenticationError extends HwemeError {}

/** 403: the key may not do this (for example `secret_key_in_browser`, `widget_suspended`). */
export class PermissionError extends HwemeError {}

/** 404: unknown ID, or one that belongs to another workspace. */
export class NotFoundError extends HwemeError {}

/** 409: the request conflicts with the current state. */
export class ConflictError extends HwemeError {}

/** 429: too many requests. `retryAfterMs` comes from `Retry-After` when Hweme sent one. */
export class RateLimitError extends HwemeError {
  readonly retryAfterMs: number | undefined

  constructor(fields: HwemeErrorFields & { retryAfterMs?: number | undefined }) {
    super(fields)
    this.retryAfterMs = fields.retryAfterMs
  }
}

/** 5xx or an answer the SDK could not read. */
export class APIError extends HwemeError {}

/** No answer: network failure, DNS, connection reset. */
export class APIConnectionError extends HwemeError {}

/** No answer within `timeoutMs`. */
export class APITimeoutError extends APIConnectionError {}

/** The SDK was used where it must not be: a browser, or with a publishable key. */
export class HwemeConfigurationError extends HwemeError {}

/** A webhook whose `Hweme-Signature` is missing, malformed, too old or doesn't match. Answer it 400. */
export class WebhookSignatureError extends HwemeError {}
