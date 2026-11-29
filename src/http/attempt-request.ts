import { type AxiosInstance, isAxiosError, type RawAxiosRequestHeaders } from "axios"
import { APIConnectionError, APIError, APITimeoutError } from "../errors.js"
import { parseJsonBody } from "./parse-json-body.js"
import type { ApiRequest, AttemptOutcome } from "./request-types.js"

interface AttemptInput {
  http: AxiosInstance
  request: ApiRequest
  headers: RawAxiosRequestHeaders
  timeoutMs: number
}

const TIMEOUT_CODES = new Set(["ECONNABORTED", "ETIMEDOUT"])

/** The error for a request that got no usable answer. Never includes the request (it holds the key). */
function describeFailure(error: unknown, timeoutMs: number): Error {
  if (isAxiosError(error) && error.code !== undefined && TIMEOUT_CODES.has(error.code)) {
    return new APITimeoutError({ code: "timeout", message: `No answer from Hweme within ${timeoutMs} ms` })
  }
  if (isAxiosError(error) && error.message.includes("maxContentLength")) {
    return new APIError({ code: "response_too_large", message: "Hweme's answer was larger than the SDK accepts" })
  }
  return new APIConnectionError({ code: "connection_error", message: "Could not reach Hweme" })
}

/** One HTTP attempt, bounded by `timeoutMs`. Network failures come back as an outcome, not a throw. */
export async function attemptRequest(input: AttemptInput): Promise<AttemptOutcome> {
  const { request } = input
  try {
    const response = await input.http.request({
      url: request.path,
      method: request.method,
      headers: input.headers,
      data: request.body === undefined ? undefined : JSON.stringify(request.body),
      timeout: input.timeoutMs,
      ...(request.signal === undefined ? {} : { signal: request.signal }),
    })
    const { body, parseFailed } = parseJsonBody(response.data)
    const header = (name: string): string | null => {
      const value: unknown = response.headers[name.toLowerCase()]
      return typeof value === "string" ? value : null
    }
    return { kind: "response", status: response.status, header, body, parseFailed }
  } catch (error) {
    if (request.signal?.aborted === true) throw new APIConnectionError({ code: "aborted", message: "The request was aborted" })
    const failure = describeFailure(error, input.timeoutMs)
    if (failure instanceof APIError) throw failure
    return { kind: "no-response", error: failure }
  }
}
