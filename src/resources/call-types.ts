/** Values the agent's prompt can use as `{{name}}`: ≤20 keys `^[a-z][a-z0-9_]{0,39}$`, string values ≤500 characters. */
export type CallVariables = Record<string, string>

/** `POST /v1/calls`: send `to` or `personId` (or both, when `to` is that person's phone). */
export interface CreateCallParams {
  /** A published voice agent of the workspace (`agt_…`). */
  agentId: string
  /** An active line of the workspace, used as the caller ID (`num_…`). */
  fromLineId: string
  /** The number to call, E.164 (`+14155550100`). */
  to?: string
  /** A person of the workspace (`per_…`): their phone is called. */
  personId?: string
  variables?: CallVariables
}

export type CallDirection = "inbound" | "outbound"

/** A call as the API shows it. Timestamps are ISO 8601 strings. */
export interface Call {
  id: string
  conversationId: string
  direction: CallDirection
  /** `ringing`, `in-progress`, `completed`, `no-answer`, `busy`, `failed`… */
  status: string
  agentId: string | null
  from: string | null
  to: string | null
  ringingAt: string | null
  startedAt: string | null
  endedAt: string | null
  durationSec: number
  endReason: string | null
  outcome: string | null
  createdAt: string
}
