import { APIConnectionError, APIError, RateLimitError } from "../errors.js"
import { isRequestFromAllowedPage } from "./is-request-from-allowed-page.js"
import type { IncomingRequestFacts, SessionRouteAnswer, WidgetSessionHandlerOptions } from "./widget-session-handler-types.js"

const NO_STORE = { "cache-control": "no-store", "content-type": "application/json; charset=utf-8" }

const answer = (status: number, body: Record<string, unknown>, extra: Record<string, string> = {}): SessionRouteAnswer => ({
  status,
  headers: { ...NO_STORE, ...extra },
  body,
})

const refusal = (status: number, code: string, extra?: Record<string, string>): SessionRouteAnswer => answer(status, { error: { code } }, extra)

/** A Hweme outage or rate limit says "try again later"; anything else is this server's problem. Details stay here. */
function answerFailure(error: unknown): SessionRouteAnswer {
  const upstream = error instanceof APIConnectionError || error instanceof RateLimitError || error instanceof APIError
  return upstream ? refusal(503, "session_unavailable") : refusal(500, "session_failed")
}

interface AnswerInput<TRequest> {
  options: WidgetSessionHandlerOptions<TRequest>
  request: TRequest
  facts: IncomingRequestFacts
}

/**
 * The framework-neutral core of the session route: POST only, same-site pages only, the user only from
 * `getUser` (your session), never from the body. Answers `{ token, expires_at }`, or 401 with nobody signed in.
 */
export async function answerSessionRequest<TRequest>(input: AnswerInput<TRequest>): Promise<SessionRouteAnswer> {
  const { options, facts } = input
  if (facts.method.toUpperCase() !== "POST") return refusal(405, "method_not_allowed", { allow: "POST" })
  if (!isRequestFromAllowedPage({ header: facts.header, allowedOrigins: options.allowedOrigins ?? [] })) {
    return refusal(403, "cross_site_request")
  }
  try {
    const signedIn = await options.getUser(input.request)
    if (signedIn === null || signedIn === undefined) return refusal(401, "not_signed_in")
    const { context, ...user } = signedIn
    const session = await options.hweme.widgetSessions.create({
      widgetId: options.widgetId,
      user,
      ...(context === undefined ? {} : { context }),
      ...(options.expiresIn === undefined ? {} : { expiresIn: options.expiresIn }),
    })
    return answer(200, { token: session.token, expires_at: session.expiresAt })
  } catch (error) {
    options.onError?.(error)
    return answerFailure(error)
  }
}
