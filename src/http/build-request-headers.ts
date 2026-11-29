import type { RawAxiosRequestHeaders } from "axios"
import type { ApiRequest } from "./request-types.js"

interface HeaderInput {
  request: ApiRequest
  apiKey: string
  userAgent: string
  idempotencyKey: string | undefined
}

/** The headers of one call. The key goes only in `Authorization`, never in a URL. */
export function buildRequestHeaders(input: HeaderInput): RawAxiosRequestHeaders {
  const headers: RawAxiosRequestHeaders = {
    accept: "application/json",
    authorization: `Bearer ${input.apiKey}`,
    "user-agent": input.userAgent,
  }
  if (input.request.body !== undefined) headers["content-type"] = "application/json"
  if (input.idempotencyKey !== undefined) headers["idempotency-key"] = input.idempotencyKey
  return headers
}
