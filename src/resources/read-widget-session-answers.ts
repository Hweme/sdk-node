import { APIError } from "../errors.js"
import type { WidgetSession, WidgetSessionContext, WidgetSessionRevocation } from "./widget-session-types.js"

type Fields = Record<string, unknown>

function malformed(): never {
  throw new APIError({ code: "invalid_response", message: "Hweme sent an answer the SDK could not read" })
}

function readObject(value: unknown, expectedObject: string): Fields {
  if (typeof value !== "object" || value === null) return malformed()
  const fields = value as Fields
  return fields.object === expectedObject ? fields : malformed()
}

const readString = (value: unknown): string => (typeof value === "string" ? value : malformed())
const readNullableString = (value: unknown): string | null => (value === null ? null : readString(value))

/** The created pass, camelCased. Fails closed on anything unexpected rather than returning half a pass. */
export function readCreatedSession(body: unknown): WidgetSession {
  const fields = readObject(body, "widget_session")
  const token = readString(fields.token)
  if (!token.startsWith("wst_")) malformed()
  const user = typeof fields.user === "object" && fields.user !== null ? (fields.user as Fields) : malformed()
  const context = typeof fields.context === "object" && fields.context !== null ? (fields.context as WidgetSessionContext) : malformed()
  return {
    id: readString(fields.id),
    token,
    widgetId: readString(fields.widget_id),
    user: { id: readString(user.id), name: readNullableString(user.name), email: readNullableString(user.email) },
    context,
    expiresAt: readString(fields.expires_at),
    createdAt: readString(fields.created_at),
  }
}

/** The revocation answer, camelCased. */
export function readRevocation(body: unknown): WidgetSessionRevocation {
  const fields = readObject(body, "widget_session_revocation")
  const count = fields.revoked_count
  return {
    userId: readString(fields.user_id),
    widgetId: readNullableString(fields.widget_id),
    revokedCount: typeof count === "number" && Number.isInteger(count) && count >= 0 ? count : malformed(),
  }
}
