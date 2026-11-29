import type { AxiosAdapter } from "axios"

/** Per-call overrides, the optional last argument of every resource method. */
export interface RequestOptions {
  /** Makes a POST safe to retry yourself; the SDK makes one for its own retries when you don't. */
  idempotencyKey?: string
  timeoutMs?: number
  maxRetries?: number
  signal?: AbortSignal
}

/** One call to the Hweme API, as resources describe it. */
export interface ApiRequest extends RequestOptions {
  method: "GET" | "POST"
  path: string
  body?: unknown
}

/** Everything the executor needs; built once by the client. */
export interface RequestExecutorDeps {
  apiKey: string
  baseUrl: string
  timeoutMs: number
  maxRetries: number
  userAgent: string
  /** An axios adapter (tests, custom transports). Default: axios's own for the platform. */
  adapter?: AxiosAdapter | undefined
  sleep?: (ms: number) => Promise<void>
  random?: () => number
  createIdempotencyKey?: () => string
}

/** What one attempt produced: an answer, or no answer at all. */
export type AttemptOutcome =
  | { kind: "response"; status: number; header: (name: string) => string | null; body: unknown; parseFailed: boolean }
  | { kind: "no-response"; error: Error }
