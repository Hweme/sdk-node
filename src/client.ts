import { RequestExecutor } from "./http/request-executor.js"
import { Calls } from "./resources/calls.js"
import { WidgetSessions } from "./resources/widget-sessions.js"
import { assertServerRuntime } from "./runtime/assert-server-runtime.js"
import { buildUserAgent } from "./runtime/build-user-agent.js"
import { type HwemeOptions, resolveClientOptions } from "./runtime/resolve-client-options.js"
import { Webhooks } from "./webhooks/webhooks.js"

/**
 * The Hweme API client, for your server only.
 *
 *   const hweme = new Hweme({ apiKey: process.env.HWEME_API_KEY })
 *   const pass = await hweme.widgetSessions.create({ widgetId: "wgt_…", user: { id: session.userId } })
 *   const call = await hweme.calls.create({ agentId: "agt_…", fromLineId: "num_…", to: "+14155550100" })
 *   const event = hweme.webhooks.verify({ payload: rawBody, signature: req.headers["hweme-signature"], secret })
 */
export class Hweme {
  readonly widgetSessions: WidgetSessions
  readonly calls: Calls
  readonly webhooks = new Webhooks()

  constructor(options: HwemeOptions = {}) {
    assertServerRuntime()
    const resolved = resolveClientOptions(options)
    const executor = new RequestExecutor({ ...resolved, userAgent: buildUserAgent() })
    this.widgetSessions = new WidgetSessions(executor)
    this.calls = new Calls(executor)
  }
}
