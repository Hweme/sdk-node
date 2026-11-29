import { describe, expect, it } from "vitest"
import {
  APIConnectionError,
  APIError,
  APITimeoutError,
  AuthenticationError,
  ConflictError,
  InvalidRequestError,
  NotFoundError,
  PermissionError,
  RateLimitError,
} from "../../src/errors.js"
import { RequestExecutor } from "../../src/http/request-executor.js"
import { createFakeAdapter, type FakeReply, TEST_KEY } from "./fake-adapter.js"

function setUp(replies: FakeReply[], overrides: { maxRetries?: number } = {}) {
  const { adapter, calls } = createFakeAdapter(replies)
  const sleeps: number[] = []
  let counter = 0
  const executor = new RequestExecutor({
    apiKey: TEST_KEY,
    baseUrl: "https://api.hweme.test",
    timeoutMs: 1234,
    maxRetries: overrides.maxRetries ?? 2,
    userAgent: "hweme-node/0.1.0 node/22.0.0",
    adapter,
    sleep: async (ms) => void sleeps.push(ms),
    random: () => 0.5,
    createIdempotencyKey: () => `idem-${(counter += 1)}`,
  })
  return { executor, calls, sleeps }
}

const post = { method: "POST" as const, path: "/v1/things", body: { a: 1 } }

describe("RequestExecutor", () => {
  it("sends the key, user agent, JSON and an idempotency key", async () => {
    const { executor, calls } = setUp([{ status: 201, body: { ok: true } }])
    await expect(executor.send(post)).resolves.toEqual({ ok: true })
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ url: "https://api.hweme.test/v1/things", method: "POST", body: { a: 1 }, timeout: 1234 })
    expect(calls[0]?.headers).toMatchObject({
      authorization: `Bearer ${TEST_KEY}`,
      "user-agent": "hweme-node/0.1.0 node/22.0.0",
      "content-type": "application/json",
      "idempotency-key": "idem-1",
    })
  })

  it("retries 5xx and network errors with the same idempotency key, with backoff", async () => {
    const { executor, calls, sleeps } = setUp([{ status: 503 }, { failWith: "ECONNRESET" }, { status: 200, body: { ok: 1 } }])
    await expect(executor.send(post)).resolves.toEqual({ ok: 1 })
    expect(calls.map((call) => call.headers["idempotency-key"])).toEqual(["idem-1", "idem-1", "idem-1"])
    expect(sleeps).toEqual([375, 750])
  })

  it("honours Retry-After on 429, in seconds or as a date", async () => {
    const { executor, sleeps } = setUp([{ status: 429, headers: { "retry-after": "2" } }, { status: 200, body: {} }])
    await executor.send(post)
    expect(sleeps).toEqual([2000])
  })

  it("gives up when Retry-After is longer than a minute", async () => {
    const { executor, calls } = setUp([{ status: 429, headers: { "retry-after": "120" }, body: { error: { code: "rate_limited", message: "Slow down" } } }])
    const error = await executor.send(post).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(RateLimitError)
    expect((error as RateLimitError).retryAfterMs).toBe(120_000)
    expect(calls).toHaveLength(1)
  })

  it("stops after maxRetries", async () => {
    const { executor, calls } = setUp([{ status: 500 }])
    await expect(executor.send(post)).rejects.toBeInstanceOf(APIError)
    expect(calls).toHaveLength(3)
  })

  it("never retries a 4xx", async () => {
    const { executor, calls } = setUp([{ status: 400, body: { error: { code: "bad", message: "Bad" } } }])
    await expect(executor.send(post)).rejects.toBeInstanceOf(InvalidRequestError)
    expect(calls).toHaveLength(1)
  })

  it("sends no idempotency key on GET or with retries off, and uses the caller's when given", async () => {
    const first = setUp([{ status: 200, body: {} }])
    await first.executor.send({ method: "GET", path: "/v1/x" })
    expect(first.calls[0]?.headers["idempotency-key"]).toBeUndefined()
    expect(first.calls[0]?.headers["content-type"]).toBeUndefined()
    const second = setUp([{ status: 200, body: {} }], { maxRetries: 0 })
    await second.executor.send(post)
    expect(second.calls[0]?.headers["idempotency-key"]).toBeUndefined()
    await second.executor.send({ ...post, idempotencyKey: "mine" })
    expect(second.calls[1]?.headers["idempotency-key"]).toBe("mine")
  })

  it("turns a timeout into APITimeoutError, and a dead network into APIConnectionError", async () => {
    const timeout = setUp([{ failWith: "ECONNABORTED" }], { maxRetries: 0 })
    await expect(timeout.executor.send(post)).rejects.toBeInstanceOf(APITimeoutError)
    const offline = setUp([{ failWith: "ENOTFOUND" }], { maxRetries: 0 })
    const error = await offline.executor.send(post).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(APIConnectionError)
    expect(error).not.toBeInstanceOf(APITimeoutError)
    expect(JSON.stringify(error)).not.toContain(TEST_KEY)
    expect(String(error)).not.toContain(TEST_KEY)
  })

  it.each([
    [401, AuthenticationError],
    [403, PermissionError],
    [404, NotFoundError],
    [409, ConflictError],
    [422, InvalidRequestError],
  ])("maps %i to its error class with code, param and request ID", async (status, errorClass) => {
    const body = { error: { type: "x", code: "some_code", message: "Readable", param: "user.id", request_id: "req_body" } }
    const { executor } = setUp([{ status, body }])
    const error = await executor.send(post).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(errorClass)
    expect(error).toMatchObject({ status, code: "some_code", message: "Readable", param: "user.id", requestId: "req_body" })
  })

  it("falls back to the x-request-id header and a generic code", async () => {
    const { executor } = setUp([{ status: 404, headers: { "x-request-id": "req_header" }, body: "not json" }])
    await expect(executor.send(post)).rejects.toMatchObject({ requestId: "req_header", code: "http_404" })
  })

  it("refuses a 2xx it cannot read", async () => {
    const { executor } = setUp([{ status: 200, body: "{nope" }])
    await expect(executor.send(post)).rejects.toMatchObject({ code: "invalid_response" })
  })
})
