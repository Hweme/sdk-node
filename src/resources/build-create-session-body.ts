import type { CreateWidgetSessionParams, WidgetSessionContext } from "./widget-session-types.js"
import { rejectParam, rejectUnknownKeys, requireText, WIDGET_SESSION_RULES as RULES } from "./widget-session-rules.js"

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function buildUser(user: unknown): Record<string, string> {
  if (!isPlainObject(user)) return rejectParam("user", "user must be an object with an id.")
  rejectUnknownKeys(user, "user", ["id", "name", "email"])
  const body: Record<string, string> = { id: requireText({ value: user.id, param: "user.id", min: 1, max: RULES.userIdMax, pattern: RULES.printable }) }
  if (user.name !== undefined) body.name = requireText({ value: user.name, param: "user.name", min: 1, max: RULES.nameMax, pattern: RULES.printable })
  if (user.email !== undefined) {
    body.email = requireText({ value: user.email, param: "user.email", min: RULES.emailMin, max: RULES.emailMax, pattern: RULES.email })
  }
  return body
}

function checkContextValue(key: string, value: unknown): void {
  const param = `context.${key}`
  if (value === null || typeof value === "boolean") return
  if (typeof value === "number") {
    if (!Number.isFinite(value)) rejectParam(param, `${param} must be a finite number.`)
    return
  }
  if (typeof value !== "string") return rejectParam(param, `${param} must be a string, number, boolean or null.`)
  if (value.length > RULES.contextValueMax) rejectParam(param, `${param} must be at most ${RULES.contextValueMax} characters.`)
  if (!RULES.contextText.test(value)) rejectParam(param, `${param} has control characters.`)
}

function buildContext(context: unknown): WidgetSessionContext {
  if (!isPlainObject(context)) return rejectParam("context", "context must be an object.")
  const keys = Object.keys(context)
  if (keys.length > RULES.contextKeysMax) rejectParam("context", `context may have at most ${RULES.contextKeysMax} keys.`)
  for (const key of keys) {
    if (!RULES.contextKey.test(key)) rejectParam("context", `context key "${key.slice(0, 40)}" must match ${RULES.contextKey.source}.`)
    checkContextValue(key, context[key])
  }
  return context as WidgetSessionContext
}

/** The snake_case body of `POST /v1/widget-sessions`, after checking every field against the API's limits. */
export function buildCreateSessionBody(params: CreateWidgetSessionParams): Record<string, unknown> {
  if (!isPlainObject(params)) return rejectParam("params", "Pass { widgetId, user }.")
  rejectUnknownKeys(params, "params", ["widgetId", "user", "context", "expiresIn"])
  const body: Record<string, unknown> = {
    widget_id: requireText({ value: params.widgetId, param: "widgetId", min: 30, max: 30, pattern: RULES.widgetId }),
    user: buildUser(params.user),
  }
  if (params.context !== undefined) body.context = buildContext(params.context)
  if (params.expiresIn !== undefined) {
    const { expiresIn } = params
    if (!Number.isInteger(expiresIn) || expiresIn < RULES.expiresInMin || expiresIn > RULES.expiresInMax) {
      rejectParam("expiresIn", `expiresIn must be a whole number of seconds from ${RULES.expiresInMin} to ${RULES.expiresInMax}.`)
    }
    body.expires_in = expiresIn
  }
  return body
}
