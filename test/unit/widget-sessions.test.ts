import { describe, expect, it } from "vitest"
import Hweme, { APIError, InvalidRequestError } from "../../src/index.js"
import { CREATED_SESSION, createFakeAdapter, type FakeReply, TEST_KEY, WIDGET_ID } from "./fake-adapter.js"

function client(replies: FakeReply[]) {
  const { adapter, calls } = createFakeAdapter(replies)
  return { hweme: new Hweme({ apiKey: TEST_KEY, baseUrl: "http://localhost:3000", adapter, maxRetries: 0 }), calls }
}

const user = { id: "usr_829", name: "Ama Mensah", email: "ama@example.com" }

describe("widgetSessions.create", () => {
  it("posts the API's snake_case body and returns the camelCased pass", async () => {
    const { hweme, calls } = client([{ status: 201, body: CREATED_SESSION }])
    const pass = await hweme.widgetSessions.create({ widgetId: WIDGET_ID, user, context: { plan: "Pro", seats: 3, trial: false, team: null }, expiresIn: 900 })
    expect(calls[0]).toMatchObject({ url: "http://localhost:3000/v1/widget-sessions", method: "POST" })
    expect(calls[0]?.body).toEqual({ widget_id: WIDGET_ID, user, context: { plan: "Pro", seats: 3, trial: false, team: null }, expires_in: 900 })
    expect(pass).toEqual({
      id: CREATED_SESSION.id,
      token: CREATED_SESSION.token,
      widgetId: WIDGET_ID,
      user,
      context: { plan: "Pro" },
      expiresAt: CREATED_SESSION.expires_at,
      createdAt: CREATED_SESSION.created_at,
    })
  })

  it("sends only the fields given", async () => {
    const { hweme, calls } = client([{ status: 201, body: CREATED_SESSION }])
    await hweme.widgetSessions.create({ widgetId: WIDGET_ID, user: { id: "u1" } })
    expect(calls[0]?.body).toEqual({ widget_id: WIDGET_ID, user: { id: "u1" } })
  })

  it.each([
    ["a bad widget ID", { widgetId: "wgt_short", user }, "widgetId"],
    ["an empty user ID", { widgetId: WIDGET_ID, user: { id: "" } }, "user.id"],
    ["a blank user ID", { widgetId: WIDGET_ID, user: { id: "   " } }, "user.id"],
    ["a control character", { widgetId: WIDGET_ID, user: { id: "u\n1" } }, "user.id"],
    ["a 201-character name", { widgetId: WIDGET_ID, user: { id: "u", name: "x".repeat(201) } }, "user.name"],
    ["a bad email", { widgetId: WIDGET_ID, user: { id: "u", email: "not-an-email" } }, "user.email"],
    ["an unknown user field", { widgetId: WIDGET_ID, user: { id: "u", role: "admin" } }, "user.role"],
    ["a snake_case typo", { widgetId: WIDGET_ID, user, expires_in: 300 }, "params.expires_in"],
    ["a short lifetime", { widgetId: WIDGET_ID, user, expiresIn: 299 }, "expiresIn"],
    ["a long lifetime", { widgetId: WIDGET_ID, user, expiresIn: 3601 }, "expiresIn"],
    ["a bad context key", { widgetId: WIDGET_ID, user, context: { Plan: "x" } }, "context"],
    ["a nested context value", { widgetId: WIDGET_ID, user, context: { plan: { tier: 1 } } }, "context.plan"],
    ["a long context value", { widgetId: WIDGET_ID, user, context: { plan: "x".repeat(501) } }, "context.plan"],
    ["31 context keys", { widgetId: WIDGET_ID, user, context: Object.fromEntries(Array.from({ length: 31 }, (_, index) => [`k${index}`, 1])) }, "context"],
  ])("refuses %s before sending anything", async (_, params, param) => {
    const { hweme, calls } = client([{ status: 201, body: CREATED_SESSION }])
    const error = await hweme.widgetSessions.create(params as never).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(InvalidRequestError)
    expect(error).toMatchObject({ param, code: "invalid_parameter" })
    expect(calls).toHaveLength(0)
  })

  it("fails closed on an answer that isn't a pass", async () => {
    const { hweme } = client([{ status: 201, body: { ...CREATED_SESSION, token: "nope" } }])
    await expect(hweme.widgetSessions.create({ widgetId: WIDGET_ID, user })).rejects.toBeInstanceOf(APIError)
  })
})

describe("widgetSessions.revoke", () => {
  it("posts user_id (and widget_id when given) and returns the count", async () => {
    const body = { object: "widget_session_revocation", user_id: "usr_829", widget_id: null, revoked_count: 2 }
    const { hweme, calls } = client([{ status: 200, body }])
    await expect(hweme.widgetSessions.revoke({ userId: "usr_829" })).resolves.toEqual({ userId: "usr_829", widgetId: null, revokedCount: 2 })
    expect(calls[0]).toMatchObject({ url: "http://localhost:3000/v1/widget-sessions/revoke", body: { user_id: "usr_829" } })
    await hweme.widgetSessions.revoke({ userId: "usr_829", widgetId: WIDGET_ID })
    expect(calls[1]?.body).toEqual({ user_id: "usr_829", widget_id: WIDGET_ID })
  })

  it("refuses a missing user ID", async () => {
    const { hweme } = client([])
    await expect(hweme.widgetSessions.revoke({} as never)).rejects.toMatchObject({ param: "userId" })
  })
})
