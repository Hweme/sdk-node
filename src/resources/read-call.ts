import { APIError } from "../errors.js"
import type { Call } from "./call-types.js"

type Fields = Record<string, unknown>

function malformed(): never {
  throw new APIError({ code: "invalid_response", message: "Hweme sent an answer the SDK could not read" })
}

const readString = (value: unknown): string => (typeof value === "string" ? value : malformed())
const readNullableString = (value: unknown): string | null => (value === null ? null : readString(value))

/** A call answer, camelCased. Fails closed on anything unexpected rather than returning half a call. */
export function readCall(body: unknown): Call {
  if (typeof body !== "object" || body === null) return malformed()
  const fields = body as Fields
  if (fields.object !== "call") return malformed()
  const direction = fields.direction === "inbound" || fields.direction === "outbound" ? fields.direction : malformed()
  const duration = fields.duration_sec
  return {
    id: readString(fields.id),
    conversationId: readString(fields.conversation_id),
    direction,
    status: readString(fields.status),
    agentId: readNullableString(fields.agent_id),
    from: readNullableString(fields.from),
    to: readNullableString(fields.to),
    ringingAt: readNullableString(fields.ringing_at),
    startedAt: readNullableString(fields.started_at),
    endedAt: readNullableString(fields.ended_at),
    durationSec: typeof duration === "number" && Number.isInteger(duration) && duration >= 0 ? duration : malformed(),
    endReason: readNullableString(fields.end_reason),
    outcome: readNullableString(fields.outcome),
    createdAt: readString(fields.created_at),
  }
}
