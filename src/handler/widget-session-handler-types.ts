import type { Hweme } from "../client.js"
import type { WidgetSessionContext, WidgetSessionUser } from "../resources/widget-session-types.js"

/** The user your own login says is signed in, plus optional private facts for the agent. */
export interface SignedInUser extends WidgetSessionUser {
  context?: WidgetSessionContext
}

/** Options for the ready-made "get a chat pass" route your page calls from `getUserToken`. */
export interface WidgetSessionHandlerOptions<TRequest> {
  hweme: Hweme
  /** The widget the passes are for (`wgt_…`). */
  widgetId: string
  /**
   * Reads YOUR server session (cookie, JWT…) and returns the signed-in user, or null.
   * Never read the user from the request body or query: whoever controls that value controls whose chat it is.
   */
  getUser: (request: TRequest) => SignedInUser | null | undefined | Promise<SignedInUser | null | undefined>
  /** Pass lifetime in seconds (300–3600). Default 3600. */
  expiresIn?: number
  /**
   * Page origins on another subdomain allowed to ask for a pass (e.g. `https://app.example.com` when this
   * route lives on `https://api.example.com`). Same-origin requests are always allowed.
   */
  allowedOrigins?: readonly string[]
  /** Called with the error when a pass can't be created. The error never contains the pass or the key. */
  onError?: (error: unknown) => void
}

/** What the route answers, before a framework writes it. */
export interface SessionRouteAnswer {
  status: number
  headers: Record<string, string>
  body: Record<string, unknown>
}

/** The parts of an incoming request the route looks at. The body is never one of them. */
export interface IncomingRequestFacts {
  method: string
  header: (name: string) => string | undefined
}
