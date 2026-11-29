/** The JSON body (undefined when empty), and whether it failed to parse. */
export function parseJsonBody(data: unknown): { body: unknown; parseFailed: boolean } {
  if (typeof data !== "string") return { body: data, parseFailed: data !== undefined && data !== null && typeof data !== "object" }
  if (data.trim() === "") return { body: undefined, parseFailed: false }
  try {
    return { body: JSON.parse(data) as unknown, parseFailed: false }
  } catch {
    return { body: undefined, parseFailed: true }
  }
}
