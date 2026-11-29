import { describe, expect, it, vi } from "vitest"
import Hweme, { createExpressWidgetSessionHandler, createWidgetSessionHandler, type SignedInUser } from "../../src/index.js"
import { CREATED_SESSION, createFakeAdapter, type FakeReply, TEST_KEY, WIDGET_ID } from "./fake-adapter.js"

function setUp(replies: FakeReply[], signedIn: SignedInUser | null = { id: "usr_829", name: "Ama" }) {
  const { adapter, calls } = createFakeAdapter(replies)
  const hweme = new Hweme({ apiKey: TEST_KEY, baseUrl: "http://localhost:3000", adapter, maxRetries: 0 })
  const onError = vi.fn()
  const handler = createWidgetSessionHandler({ hweme, widgetId: WIDGET_ID, getUser: () => signedIn, onError, allowedOrigins: ["https://app.example.com"] })
  return { handler, calls, onError }
}

const pageRequest = (init: { method?: string; headers?: Record<string, string>; body?: string } = {}) =>
  new Request("https://example.com/hweme/session", { method: init.method ?? "POST", headers: { "sec-fetch-site": "same-origin", ...init.headers }, body: init.body ?? null })

describe("createWidgetSessionHandler", () => {
  it("answers only token and expires_at, never cached", async () => {
    const { handler } = setUp([{ status: 201, body: CREATED_SESSION }])
    const response = await handler(pageRequest())
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("no-store")
    expect(await response.json()).toEqual({ token: CREATED_SESSION.token, expires_at: CREATED_SESSION.expires_at })
  })

  it("takes the user from getUser, never from the request body", async () => {
    const { handler, calls } = setUp([{ status: 201, body: CREATED_SESSION }])
    const forged = JSON.stringify({ user: { id: "someone_else" }, user_id: "someone_else", widgetId: "wgt_other" })
    await handler(pageRequest({ body: forged, headers: { "content-type": "application/json" } }))
    expect(calls[0]?.body).toEqual({ widget_id: WIDGET_ID, user: { id: "usr_829", name: "Ama" } })
  })

  it("passes the session's private context through", async () => {
    const { handler, calls } = setUp([{ status: 201, body: CREATED_SESSION }], { id: "usr_829", context: { plan: "Pro" } })
    await handler(pageRequest())
    expect(calls[0]?.body).toEqual({ widget_id: WIDGET_ID, user: { id: "usr_829" }, context: { plan: "Pro" } })
  })

  it("answers 401 when nobody is signed in, without calling Hweme", async () => {
    const { handler, calls } = setUp([], null)
    const response = await handler(pageRequest())
    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: { code: "not_signed_in" } })
    expect(calls).toHaveLength(0)
  })

  it("accepts POST only", async () => {
    const { handler } = setUp([])
    const response = await handler(pageRequest({ method: "GET" }))
    expect(response.status).toBe(405)
    expect(response.headers.get("allow")).toBe("POST")
  })

  it("refuses cross-site pages (CSRF), allowing listed origins", async () => {
    const { handler, calls } = setUp([{ status: 201, body: CREATED_SESSION }])
    expect((await handler(pageRequest({ headers: { "sec-fetch-site": "cross-site", origin: "https://evil.test" } }))).status).toBe(403)
    expect((await handler(pageRequest({ headers: { "sec-fetch-site": "same-site", origin: "https://other.example.com" } }))).status).toBe(403)
    expect(calls).toHaveLength(0)
    expect((await handler(pageRequest({ headers: { "sec-fetch-site": "same-site", origin: "https://app.example.com" } }))).status).toBe(200)
  })

  it("compares Origin with Host when Sec-Fetch-Site is missing", async () => {
    const { handler } = setUp([{ status: 201, body: CREATED_SESSION }])
    const request = (origin: string) =>
      handler(new Request("https://example.com/hweme/session", { method: "POST", headers: { origin, host: "example.com" } }))
    expect((await request("https://evil.test")).status).toBe(403)
    expect((await request("https://example.com")).status).toBe(200)
  })

  it("hides Hweme's errors from the page: 503 for outages, 500 otherwise, and reports them", async () => {
    const outage = setUp([{ status: 503 }])
    const response = await outage.handler(pageRequest())
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: { code: "session_unavailable" } })
    expect(outage.onError).toHaveBeenCalledOnce()
    const misconfigured = setUp([{ status: 404, body: { error: { code: "widget_not_found", message: "No such widget" } } }])
    const failed = await misconfigured.handler(pageRequest())
    expect(failed.status).toBe(500)
    expect(await failed.text()).not.toContain("widget_not_found")
  })

  it("answers 500 when getUser returns a user Hweme would refuse", async () => {
    const { handler, calls } = setUp([], { id: "" })
    expect((await handler(pageRequest())).status).toBe(500)
    expect(calls).toHaveLength(0)
  })
})

describe("createExpressWidgetSessionHandler", () => {
  it("gives getUser Express's own request and writes the answer", async () => {
    const { adapter } = createFakeAdapter([{ status: 201, body: CREATED_SESSION }])
    const hweme = new Hweme({ apiKey: TEST_KEY, baseUrl: "http://localhost:3000", adapter })
    const handler = createExpressWidgetSessionHandler({
      hweme,
      widgetId: WIDGET_ID,
      getUser: (request: { method: string; headers: Record<string, string>; session: { userId: string } }) => ({ id: request.session.userId }),
    })
    const written: { status?: number; headers?: Record<string, string>; body?: string } = {}
    const response = {
      status: (code: number) => ((written.status = code), response),
      set: (headers: Record<string, string>) => ((written.headers = headers), response),
      send: (body: string) => (written.body = body),
    }
    await handler({ method: "POST", headers: { "sec-fetch-site": "same-origin" }, session: { userId: "usr_829" } }, response)
    expect(written.status).toBe(200)
    expect(written.headers?.["cache-control"]).toBe("no-store")
    expect(JSON.parse(written.body ?? "")).toEqual({ token: CREATED_SESSION.token, expires_at: CREATED_SESSION.expires_at })
  })
})
