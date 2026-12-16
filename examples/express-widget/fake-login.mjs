import { randomBytes } from "node:crypto"
import { USERS } from "./fake-users.mjs"

// A fake login kept in memory: an unguessable session ID in an HttpOnly cookie. Enough to show the flow.
const sessions = new Map()
const COOKIE = "demo_session"

function readCookie(request) {
  const header = request.headers.cookie ?? ""
  const pair = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`))
  return pair?.slice(COOKIE.length + 1)
}

/** The signed-in user from the session cookie, or null. This is what getUser hands the SDK. */
export function readSignedInUser(request) {
  const sessionId = readCookie(request)
  return sessionId === undefined ? null : (sessions.get(sessionId) ?? null)
}

export function signIn(response, { username, password }) {
  const user = USERS[username]
  if (user === undefined || user.password !== password) return false
  const sessionId = randomBytes(24).toString("base64url")
  sessions.set(sessionId, { id: user.id, name: user.name, email: user.email })
  response.cookie(COOKIE, sessionId, { httpOnly: true, sameSite: "lax", path: "/" })
  return true
}

export function signOut(request, response) {
  const sessionId = readCookie(request)
  if (sessionId !== undefined) sessions.delete(sessionId)
  response.clearCookie(COOKIE, { path: "/" })
}
