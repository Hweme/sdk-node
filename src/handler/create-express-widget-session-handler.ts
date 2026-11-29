import { answerSessionRequest } from "./answer-session-request.js"
import type { WidgetSessionHandlerOptions } from "./widget-session-handler-types.js"

/** The parts of an Express (or Connect-style) request the route reads. */
export interface ExpressLikeRequest {
  method: string
  headers: Record<string, string | string[] | undefined>
}

/** The parts of an Express response the route writes. */
export interface ExpressLikeResponse {
  status(code: number): ExpressLikeResponse
  set(headers: Record<string, string>): ExpressLikeResponse
  send(body: string): unknown
}

const firstHeader = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value)

/**
 * The session route for Express: `app.post("/hweme/session", createExpressWidgetSessionHandler({ … }))`.
 * `getUser` gets Express's own `req`, so `req.session` / `req.user` work as usual.
 */
export function createExpressWidgetSessionHandler<TRequest extends ExpressLikeRequest>(
  options: WidgetSessionHandlerOptions<TRequest>,
): (request: TRequest, response: ExpressLikeResponse) => Promise<void> {
  return async (request, response) => {
    const facts = { method: request.method, header: (name: string) => firstHeader(request.headers[name.toLowerCase()]) }
    const result = await answerSessionRequest({ options, request, facts })
    response.status(result.status).set(result.headers).send(JSON.stringify(result.body))
  }
}
