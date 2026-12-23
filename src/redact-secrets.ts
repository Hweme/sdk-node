/** Secret-shaped values that must never appear in an error message: API keys, chat passes, webhook secrets, bearer tokens. */
const SECRET_VALUE = /\b(?:hw_(?:live|test)_[A-Za-z0-9]+|(?:wst|wvt|whsec)_[A-Za-z0-9_-]+|Bearer\s+[A-Za-z0-9._~+/=-]+)/g

/** Replaces secret-shaped values with `[redacted]`. Errors pass their message through it. */
export function redactSecrets(text: string): string {
  return text.replace(SECRET_VALUE, "[redacted]")
}
