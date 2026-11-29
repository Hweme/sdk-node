import axios from "axios"
import { describe, expect, it } from "vitest"
import Hweme from "../../src/index.js"

const apiUrl = process.env.HWEME_TEST_API_URL
const apiKey = process.env.HWEME_TEST_API_KEY
const widgetId = process.env.HWEME_TEST_WIDGET_ID
const configured = apiUrl !== undefined && apiKey !== undefined && widgetId !== undefined

/** Asks the widget's endpoint who a pass belongs to, as hweme-widget.js does. */
async function readPass(token: string): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await axios.get(`${apiUrl}/widget/v1/session`, {
    headers: { authorization: `Bearer ${token}` },
    validateStatus: () => true,
    proxy: false,
  })
  return { status: response.status, body: response.data as Record<string, unknown> }
}

describe.skipIf(!configured)("widget sessions against a running backend", () => {
  it("creates a pass the widget endpoint accepts, and revoking it ends it", async () => {
    const hweme = new Hweme({ apiKey: apiKey ?? "", baseUrl: apiUrl ?? "" })
    const userId = `sdk_it_${Date.now()}`
    const pass = await hweme.widgetSessions.create({
      widgetId: widgetId ?? "",
      user: { id: userId, name: "SDK Integration", email: "sdk-it@example.com" },
      context: { plan: "Pro" },
      expiresIn: 300,
    })
    expect(pass.token).toMatch(/^wst_/)
    const seen = await readPass(pass.token)
    expect(seen.status).toBe(200)
    expect(seen.body).toMatchObject({ object: "widget_session", user: { id: userId, name: "SDK Integration" } })
    expect(JSON.stringify(seen.body)).not.toContain("Pro")
    const revoked = await hweme.widgetSessions.revoke({ userId, widgetId: widgetId ?? "" })
    expect(revoked.revokedCount).toBe(1)
    expect((await readPass(pass.token)).status).toBe(401)
  })
})
