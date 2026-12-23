import { describe, expect, it } from "vitest"
import Hweme, { APIError, ConflictError, InvalidRequestError } from "../../src/index.js"
import { createFakeAdapter, type FakeReply, TEST_KEY } from "./fake-adapter.js"

const AGENT_ID = "agt_01jd0000000000000000000000"
const LINE_ID = "num_01jd0000000000000000000000"
const PERSON_ID = "per_01jd0000000000000000000000"
const CALL_ID = "call_01jd0000000000000000000000"

const CALL = {
  object: "call",
  id: CALL_ID,
  conversation_id: "conv_01jd0000000000000000000000",
  direction: "outbound",
  status: "ringing",
  agent_id: AGENT_ID,
  from: "+15125550100",
  to: "+14155550100",
  ringing_at: "2026-12-15T10:00:00.000Z",
  started_at: null,
  ended_at: null,
  duration_sec: 0,
  end_reason: null,
  outcome: null,
  created_at: "2026-12-15T10:00:00.000Z",
}

function client(replies: FakeReply[], maxRetries = 0) {
  const { adapter, calls } = createFakeAdapter(replies)
  const hweme = new Hweme({ apiKey: TEST_KEY, baseUrl: "http://localhost:3000", adapter, maxRetries })
  return { hweme, calls }
}

describe("calls.create", () => {
  it("posts the API's snake_case body and returns the camelCased call", async () => {
    const { hweme, calls } = client([{ status: 201, body: CALL }])
    const call = await hweme.calls.create({ agentId: AGENT_ID, fromLineId: LINE_ID, to: "+14155550100", variables: { order_id: "A-1" } })
    expect(calls[0]).toMatchObject({ url: "http://localhost:3000/v1/calls", method: "POST" })
    expect(calls[0]?.body).toEqual({ agent_id: AGENT_ID, from_line_id: LINE_ID, to: "+14155550100", variables: { order_id: "A-1" } })
    expect(call).toMatchObject({ id: CALL_ID, direction: "outbound", status: "ringing", from: "+15125550100", durationSec: 0, startedAt: null })
  })

  it("calls a person by ID", async () => {
    const { hweme, calls } = client([{ status: 201, body: CALL }])
    await hweme.calls.create({ agentId: AGENT_ID, fromLineId: LINE_ID, personId: PERSON_ID })
    expect(calls[0]?.body).toEqual({ agent_id: AGENT_ID, from_line_id: LINE_ID, person_id: PERSON_ID })
  })

  it("keeps the same Idempotency-Key across its own retries, so a timeout never rings twice", async () => {
    const { hweme, calls } = client([{ failWith: "ECONNRESET" }, { status: 201, body: CALL }], 2)
    await hweme.calls.create({ agentId: AGENT_ID, fromLineId: LINE_ID, to: "+14155550100" })
    expect(calls).toHaveLength(2)
    const key = calls[0]?.headers["idempotency-key"]
    expect(key).toBeTruthy()
    expect(calls[1]?.headers["idempotency-key"]).toBe(key)
  })

  it("sends the caller's own Idempotency-Key", async () => {
    const { hweme, calls } = client([{ status: 201, body: CALL }])
    await hweme.calls.create({ agentId: AGENT_ID, fromLineId: LINE_ID, to: "+14155550100" }, { idempotencyKey: "order-A-1-call" })
    expect(calls[0]?.headers["idempotency-key"]).toBe("order-A-1-call")
  })

  it("sends an Idempotency-Key even with retries off, and a new one per call", async () => {
    const { hweme, calls } = client([{ status: 201, body: CALL }, { status: 201, body: CALL }], 0)
    await hweme.calls.create({ agentId: AGENT_ID, fromLineId: LINE_ID, to: "+14155550100" })
    await hweme.calls.create({ agentId: AGENT_ID, fromLineId: LINE_ID, to: "+14155550100" })
    const [first, second] = calls.map((call) => call.headers["idempotency-key"])
    expect(first).toMatch(/^[A-Za-z0-9_-]{8,100}$/)
    expect(second).toMatch(/^[A-Za-z0-9_-]{8,100}$/)
    expect(second).not.toBe(first)
  })

  it.each([
    ["no target", { agentId: AGENT_ID, fromLineId: LINE_ID }, "to"],
    ["a bad agent ID", { agentId: "agt_x", fromLineId: LINE_ID, to: "+14155550100" }, "agentId"],
    ["a bad line ID", { agentId: AGENT_ID, fromLineId: "line_1", to: "+14155550100" }, "fromLineId"],
    ["a number without a country code", { agentId: AGENT_ID, fromLineId: LINE_ID, to: "4155550100" }, "to"],
    ["a bad person ID", { agentId: AGENT_ID, fromLineId: LINE_ID, personId: "per_1" }, "personId"],
    ["a bad variable name", { agentId: AGENT_ID, fromLineId: LINE_ID, to: "+14155550100", variables: { OrderId: "1" } }, "variables.OrderId"],
    ["a non-string variable", { agentId: AGENT_ID, fromLineId: LINE_ID, to: "+14155550100", variables: { order: 1 } }, "variables.order"],
    ["a long variable", { agentId: AGENT_ID, fromLineId: LINE_ID, to: "+14155550100", variables: { order: "x".repeat(501) } }, "variables.order"],
    ["21 variables", { agentId: AGENT_ID, fromLineId: LINE_ID, to: "+14155550100", variables: Object.fromEntries(Array.from({ length: 21 }, (_, index) => [`k${index}`, "v"])) }, "variables"],
    ["a snake_case typo", { agent_id: AGENT_ID, fromLineId: LINE_ID, to: "+14155550100" }, "params.agent_id"],
  ])("refuses %s before sending anything", async (_, params, param) => {
    const { hweme, calls } = client([{ status: 201, body: CALL }])
    const error = await hweme.calls.create(params as never).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(InvalidRequestError)
    expect(error).toMatchObject({ param })
    expect(calls).toHaveLength(0)
  })

  it("maps the compliance gate's 409 to a ConflictError with its code", async () => {
    const { hweme } = client([{ status: 409, body: { error: { type: "conflict", code: "dnc_listed", message: "On the do-not-call list.", param: null, request_id: "req_1" } } }])
    const error = await hweme.calls.create({ agentId: AGENT_ID, fromLineId: LINE_ID, to: "+14155550100" }).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ConflictError)
    expect(error).toMatchObject({ status: 409, code: "dnc_listed", requestId: "req_1" })
  })

  it("fails closed on an answer that isn't a call", async () => {
    const { hweme } = client([{ status: 201, body: { ...CALL, direction: "sideways" } }])
    await expect(hweme.calls.create({ agentId: AGENT_ID, fromLineId: LINE_ID, to: "+14155550100" })).rejects.toBeInstanceOf(APIError)
  })
})

describe("calls.retrieve", () => {
  it("gets one call by ID", async () => {
    const { hweme, calls } = client([{ status: 200, body: { ...CALL, status: "completed", duration_sec: 42 } }])
    const call = await hweme.calls.retrieve(CALL_ID)
    expect(calls[0]).toMatchObject({ url: `http://localhost:3000/v1/calls/${CALL_ID}`, method: "GET" })
    expect(calls[0]?.headers["idempotency-key"]).toBeUndefined()
    expect(call).toMatchObject({ status: "completed", durationSec: 42 })
  })

  it("refuses an ID that would change the path", async () => {
    const { hweme, calls } = client([{ status: 200, body: CALL }])
    await expect(hweme.calls.retrieve("../widget-sessions")).rejects.toBeInstanceOf(InvalidRequestError)
    expect(calls).toHaveLength(0)
  })
})
