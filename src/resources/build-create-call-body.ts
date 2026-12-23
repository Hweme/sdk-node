import { CALL_RULES as RULES } from "./call-rules.js"
import type { CallVariables, CreateCallParams } from "./call-types.js"
import { rejectParam, rejectUnknownKeys, requireText } from "./widget-session-rules.js"

function buildVariables(value: unknown): CallVariables {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return rejectParam("variables", "variables must be an object of strings.")
  const entries = Object.entries(value)
  if (entries.length > RULES.variablesMax) return rejectParam("variables", `variables takes at most ${RULES.variablesMax} keys.`)
  for (const [key, text] of entries) {
    if (!RULES.variableKey.test(key)) rejectParam(`variables.${key}`, "Variable names are lower-case letters, digits and _, starting with a letter (≤40).")
    if (typeof text !== "string" || text.length > RULES.variableValueMax) rejectParam(`variables.${key}`, `Variable values are strings of at most ${RULES.variableValueMax} characters.`)
  }
  return Object.fromEntries(entries) as CallVariables
}

/** The snake_case body of `POST /v1/calls`, after checking every field against the API's limits. */
export function buildCreateCallBody(params: CreateCallParams): Record<string, unknown> {
  if (typeof params !== "object" || params === null) return rejectParam("params", "Pass { agentId, fromLineId, to | personId }.")
  rejectUnknownKeys(params, "params", ["agentId", "fromLineId", "to", "personId", "variables"])
  const body: Record<string, unknown> = {
    agent_id: requireText({ value: params.agentId, param: "agentId", min: 30, max: 30, pattern: RULES.agentId }),
    from_line_id: requireText({ value: params.fromLineId, param: "fromLineId", min: 30, max: 30, pattern: RULES.lineId }),
  }
  if (params.to === undefined && params.personId === undefined) return rejectParam("to", "Send to (an E.164 number) or personId.")
  if (params.to !== undefined) body.to = requireText({ value: params.to, param: "to", min: 9, max: 16, pattern: RULES.e164 })
  if (params.personId !== undefined) body.person_id = requireText({ value: params.personId, param: "personId", min: 30, max: 30, pattern: RULES.personId })
  if (params.variables !== undefined) body.variables = buildVariables(params.variables)
  return body
}
