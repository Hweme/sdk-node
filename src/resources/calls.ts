import type { RequestExecutor } from "../http/request-executor.js"
import type { RequestOptions } from "../http/request-types.js"
import { buildCreateCallBody } from "./build-create-call-body.js"
import { CALL_RULES } from "./call-rules.js"
import type { Call, CreateCallParams } from "./call-types.js"
import { readCall } from "./read-call.js"
import { requireText } from "./widget-session-rules.js"

/** Outbound calls with your voice agents, and reading any call back (`/v1/calls`). */
export class Calls {
  readonly #executor: RequestExecutor

  constructor(executor: RequestExecutor) {
    this.#executor = executor
  }

  /**
   * Rings `to` (or the person's phone) now. Every request carries an Idempotency-Key, even with
   * retries off, so the SDK's own retries never ring twice; pass `idempotencyKey` to make your own
   * retries safe too.
   */
  async create(params: CreateCallParams, options: RequestOptions = {}): Promise<Call> {
    const body = buildCreateCallBody(params)
    const idempotencyKey = options.idempotencyKey ?? globalThis.crypto.randomUUID()
    return readCall(await this.#executor.send({ ...options, idempotencyKey, method: "POST", path: "/v1/calls", body }))
  }

  /** One call of your workspace, inbound or outbound. */
  async retrieve(callId: string, options: RequestOptions = {}): Promise<Call> {
    const id = requireText({ value: callId, param: "callId", min: 31, max: 31, pattern: CALL_RULES.callId })
    return readCall(await this.#executor.send({ ...options, method: "GET", path: `/v1/calls/${id}` }))
  }
}
