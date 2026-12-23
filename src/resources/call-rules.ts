/** The same limits as the API's schema (`POST /v1/calls`, `GET /v1/calls/{callId}`), checked before anything is sent. */
export const CALL_RULES = {
  agentId: /^agt_[0-9a-z]{26}$/,
  lineId: /^num_[0-9a-z]{26}$/,
  personId: /^per_[0-9a-z]{26}$/,
  callId: /^call_[0-9a-z]{26}$/,
  e164: /^\+[1-9][0-9]{7,14}$/,
  variableKey: /^[a-z][a-z0-9_]{0,39}$/,
  variablesMax: 20,
  variableValueMax: 500,
} as const
