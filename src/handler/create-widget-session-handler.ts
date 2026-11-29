import { answerSessionRequest } from "./answer-session-request.js"
import type { WidgetSessionHandlerOptions } from "./widget-session-handler-types.js"

/**
 * The session route as a web-standard handler, `(Request) => Promise<Response>`: Next.js route handlers,
 * Hono, Bun, Deno, Cloudflare Workers.
 *
 *   export const POST = createWidgetSessionHandler({ hweme, widgetId, getUser: (request) => readMySession(request) })
 */
export function createWidgetSessionHandler(options: WidgetSessionHandlerOptions<Request>): (request: Request) => Promise<Response> {
  return async (request) => {
    const facts = { method: request.method, header: (name: string) => request.headers.get(name) ?? undefined }
    const result = await answerSessionRequest({ options, request, facts })
    return new Response(JSON.stringify(result.body), { status: result.status, headers: result.headers })
  }
}
