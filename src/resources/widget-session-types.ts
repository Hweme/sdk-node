/** A signed-in user, as your server's own login knows them. */
export interface WidgetSessionUser {
  /** Your ID for the user (1–255 printable characters). Take it from your server session, never the browser. */
  id: string
  /** 1–200 printable characters. */
  name?: string
  /** 3–254 characters. Hweme lower-cases it. */
  email?: string
}

/** Private facts for the agent: ≤30 keys `^[a-z][a-z0-9_]{0,39}$`, values a string (≤500), number, boolean or null. */
export type WidgetSessionContext = Record<string, string | number | boolean | null>

export interface CreateWidgetSessionParams {
  /** The widget the pass is for (`wgt_…`). */
  widgetId: string
  user: WidgetSessionUser
  /** Never sent to the browser. No secrets or card data. */
  context?: WidgetSessionContext
  /** Seconds until the pass stops working: 300–3600, default 3600 (the API's `expires_in`). */
  expiresIn?: number
}

/** A created chat pass. `token` exists only in this answer: give it to your page, never log or store it. */
export interface WidgetSession {
  id: string
  token: string
  widgetId: string
  user: { id: string; name: string | null; email: string | null }
  context: WidgetSessionContext
  expiresAt: string
  createdAt: string
}

export interface RevokeWidgetSessionsParams {
  /** Your ID for the user whose passes end. */
  userId: string
  /** Only this widget's passes; all widgets when left out. */
  widgetId?: string
}

export interface WidgetSessionRevocation {
  userId: string
  widgetId: string | null
  revokedCount: number
}
