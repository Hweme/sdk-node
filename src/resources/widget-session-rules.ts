import { InvalidRequestError } from "../errors.js"

/** The same limits as the API's schema (`POST /v1/widget-sessions`), checked before anything is sent. */
/* eslint-disable no-control-regex -- these patterns exist to refuse control characters */
export const WIDGET_SESSION_RULES = {
  widgetId: /^wgt_[0-9a-z]{26}$/,
  printable: /^(?=.*\S)[^\u0000-\u001f\u007f]+$/,
  email: /^[^@\s]+@[^@\s]+$/,
  contextKey: /^[a-z][a-z0-9_]{0,39}$/,
  contextText: /^[^\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]*$/,
  userIdMax: 255,
  nameMax: 200,
  emailMin: 3,
  emailMax: 254,
  contextKeysMax: 30,
  contextValueMax: 500,
  expiresInMin: 300,
  expiresInMax: 3600,
} as const
/* eslint-enable no-control-regex */

/** Throws the error resources use for input they refuse. The value is never echoed (it may be personal). */
export function rejectParam(param: string, message: string): never {
  throw new InvalidRequestError({ code: "invalid_parameter", param, message })
}

interface TextRule {
  value: unknown
  param: string
  min: number
  max: number
  pattern: RegExp
}

/** A string within length and pattern, or a thrown `InvalidRequestError` naming the parameter. */
export function requireText(rule: TextRule): string {
  if (typeof rule.value !== "string") return rejectParam(rule.param, `${rule.param} must be a string.`)
  if (rule.value.length < rule.min || rule.value.length > rule.max) {
    return rejectParam(rule.param, `${rule.param} must be ${rule.min} to ${rule.max} characters.`)
  }
  if (!rule.pattern.test(rule.value)) return rejectParam(rule.param, `${rule.param} has characters that aren't allowed.`)
  return rule.value
}

/** Refuses keys the API doesn't know, so a typo (`expires_in` for `expiresIn`) fails instead of being dropped. */
export function rejectUnknownKeys(value: object, param: string, allowed: readonly string[]): void {
  const unknown = Object.keys(value).find((key) => !allowed.includes(key))
  if (unknown !== undefined) rejectParam(`${param}.${unknown}`, `Unknown field ${param}.${unknown}.`)
}
