import type { RequestExecutor } from "../http/request-executor.js"
import type { RequestOptions } from "../http/request-types.js"
import { buildCreateSessionBody } from "./build-create-session-body.js"
import { readCreatedSession, readRevocation } from "./read-widget-session-answers.js"
import type { CreateWidgetSessionParams, RevokeWidgetSessionsParams, WidgetSession, WidgetSessionRevocation } from "./widget-session-types.js"
import { rejectParam, rejectUnknownKeys, requireText, WIDGET_SESSION_RULES as RULES } from "./widget-session-rules.js"

/** Chat passes for the web widget's signed-in users (`/v1/widget-sessions`). */
export class WidgetSessions {
  readonly #executor: RequestExecutor

  constructor(executor: RequestExecutor) {
    this.#executor = executor
  }

  /** Creates a pass for a user your server has signed in. Return only `token` and `expiresAt` to the page. */
  async create(params: CreateWidgetSessionParams, options: RequestOptions = {}): Promise<WidgetSession> {
    const body = buildCreateSessionBody(params)
    return readCreatedSession(await this.#executor.send({ ...options, method: "POST", path: "/v1/widget-sessions", body }))
  }

  /** Ends a user's passes at once: on logout, password change or a ban. */
  async revoke(params: RevokeWidgetSessionsParams, options: RequestOptions = {}): Promise<WidgetSessionRevocation> {
    if (typeof params !== "object" || params === null) return rejectParam("params", "Pass { userId }.")
    rejectUnknownKeys(params, "params", ["userId", "widgetId"])
    const body: Record<string, string> = {
      user_id: requireText({ value: params.userId, param: "userId", min: 1, max: RULES.userIdMax, pattern: RULES.printable }),
    }
    if (params.widgetId !== undefined) body.widget_id = requireText({ value: params.widgetId, param: "widgetId", min: 30, max: 30, pattern: RULES.widgetId })
    return readRevocation(await this.#executor.send({ ...options, method: "POST", path: "/v1/widget-sessions/revoke", body }))
  }
}
