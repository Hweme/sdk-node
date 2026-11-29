import {
  APIError,
  AuthenticationError,
  ConflictError,
  type HwemeError,
  type HwemeErrorFields,
  InvalidRequestError,
  NotFoundError,
  PermissionError,
  RateLimitError,
} from "../errors.js"

interface ErrorResponseInput {
  status: number
  body: unknown
  requestId: string | undefined
  retryAfterMs: number | undefined
}

/** Reads Hweme's error shape (`{ error: { type, code, message, param, request_id } }`) into fields. */
function readErrorFields(input: ErrorResponseInput): HwemeErrorFields {
  const envelope = typeof input.body === "object" && input.body !== null ? (input.body as Record<string, unknown>) : {}
  const error = typeof envelope.error === "object" && envelope.error !== null ? (envelope.error as Record<string, unknown>) : {}
  const text = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined)
  return {
    status: input.status,
    message: text(error.message) ?? `Hweme answered ${input.status}`,
    code: text(error.code) ?? `http_${input.status}`,
    type: text(error.type),
    param: text(error.param) ?? null,
    requestId: text(error.request_id) ?? input.requestId,
  }
}

/** The typed error for a non-2xx answer. */
export function mapErrorResponse(input: ErrorResponseInput): HwemeError {
  const fields = readErrorFields(input)
  switch (input.status) {
    case 400:
    case 422:
      return new InvalidRequestError(fields)
    case 401:
      return new AuthenticationError(fields)
    case 403:
      return new PermissionError(fields)
    case 404:
      return new NotFoundError(fields)
    case 409:
      return new ConflictError(fields)
    case 429:
      return new RateLimitError({ ...fields, retryAfterMs: input.retryAfterMs })
    default:
      return new APIError(fields)
  }
}
