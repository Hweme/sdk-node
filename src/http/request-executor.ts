import type { AxiosInstance } from "axios"
import { APIError } from "../errors.js"
import { attemptRequest } from "./attempt-request.js"
import { buildRequestHeaders } from "./build-request-headers.js"
import { createHttpClient } from "./create-http-client.js"
import { mapErrorResponse } from "./map-error-response.js"
import type { ApiRequest, AttemptOutcome, RequestExecutorDeps } from "./request-types.js"
import { computeRetryDelay, isRetryableStatus, MAX_RETRY_AFTER_MS, parseRetryAfter } from "./retry-delay.js"

type ResponseOutcome = Extract<AttemptOutcome, { kind: "response" }>

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** Sends API calls with the key, timeouts, retries and typed errors. Holds the key in a private field. */
export class RequestExecutor {
  readonly #deps: RequestExecutorDeps
  readonly #http: AxiosInstance

  constructor(deps: RequestExecutorDeps) {
    this.#deps = deps
    this.#http = createHttpClient(deps)
  }

  /** The parsed JSON body of a 2xx answer; throws a `HwemeError` subclass otherwise. */
  async send(request: ApiRequest): Promise<unknown> {
    const maxRetries = request.maxRetries ?? this.#deps.maxRetries
    const idempotencyKey = this.#pickIdempotencyKey(request, maxRetries)
    const headers = buildRequestHeaders({ request, apiKey: this.#deps.apiKey, userAgent: this.#deps.userAgent, idempotencyKey })
    const timeoutMs = request.timeoutMs ?? this.#deps.timeoutMs
    for (let attempt = 0; ; attempt += 1) {
      const outcome = await attemptRequest({ http: this.#http, request, headers, timeoutMs })
      if (outcome.kind === "response" && outcome.status >= 200 && outcome.status < 300) return this.#readSuccess(outcome)
      const delay = this.#retryDelay(outcome, attempt)
      if (attempt >= maxRetries || delay === undefined) throw this.#toError(outcome)
      await (this.#deps.sleep ?? wait)(delay)
    }
  }

  #pickIdempotencyKey(request: ApiRequest, maxRetries: number): string | undefined {
    if (request.method !== "POST") return undefined
    if (request.idempotencyKey !== undefined) return request.idempotencyKey
    if (maxRetries <= 0) return undefined
    return (this.#deps.createIdempotencyKey ?? (() => globalThis.crypto.randomUUID()))()
  }

  /** How long to wait before the next attempt, or undefined when this outcome is final. */
  #retryDelay(outcome: AttemptOutcome, attempt: number): number | undefined {
    if (outcome.kind === "response" && !isRetryableStatus(outcome.status)) return undefined
    const retryAfter = outcome.kind === "response" ? parseRetryAfter(outcome.header("retry-after")) : undefined
    if (retryAfter !== undefined && retryAfter > MAX_RETRY_AFTER_MS) return undefined
    return computeRetryDelay(attempt, retryAfter, this.#deps.random)
  }

  #readSuccess(outcome: ResponseOutcome): unknown {
    if (!outcome.parseFailed) return outcome.body
    const requestId = outcome.header("x-request-id") ?? undefined
    throw new APIError({ message: "Hweme sent an answer the SDK could not read", status: outcome.status, code: "invalid_response", requestId })
  }

  #toError(outcome: AttemptOutcome): Error {
    if (outcome.kind === "no-response") return outcome.error
    return mapErrorResponse({
      status: outcome.status,
      body: outcome.body,
      requestId: outcome.header("x-request-id") ?? undefined,
      retryAfterMs: parseRetryAfter(outcome.header("retry-after")),
    })
  }
}
