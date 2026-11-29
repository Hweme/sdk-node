import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from "axios"

export interface FakeReply {
  status?: number
  body?: unknown
  headers?: Record<string, string>
  /** An axios error code to throw instead of answering (ECONNABORTED, ECONNRESET…). */
  failWith?: string
}

export interface RecordedCall {
  url: string
  method: string
  headers: Record<string, string>
  body: unknown
  timeout: number | undefined
}

/** An axios adapter that answers from a script and records every request. */
export function createFakeAdapter(replies: FakeReply[]): { adapter: AxiosAdapter; calls: RecordedCall[] } {
  const calls: RecordedCall[] = []
  const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
    const headers = Object.fromEntries(Object.entries(config.headers.toJSON()).map(([key, value]) => [key.toLowerCase(), String(value)]))
    calls.push({
      url: `${config.baseURL ?? ""}${config.url ?? ""}`,
      method: (config.method ?? "").toUpperCase(),
      headers,
      body: typeof config.data === "string" ? (JSON.parse(config.data) as unknown) : undefined,
      timeout: config.timeout,
    })
    const reply = replies[Math.min(calls.length - 1, replies.length - 1)] ?? { status: 500 }
    if (reply.failWith !== undefined) throw new AxiosError("fake failure", reply.failWith, config)
    const data = typeof reply.body === "string" ? reply.body : reply.body === undefined ? "" : JSON.stringify(reply.body)
    return { data, status: reply.status ?? 200, statusText: "", headers: reply.headers ?? {}, config }
  }
  return { adapter, calls }
}

export const TEST_KEY = "hw_test_abcDEF123secret"
export const WIDGET_ID = "wgt_01jd0000000000000000000000"

export const CREATED_SESSION = {
  object: "widget_session",
  id: "wss_01jd0000000000000000000001",
  token: "wst_ws_sess_secretpart",
  widget_id: WIDGET_ID,
  user: { id: "usr_829", name: "Ama Mensah", email: "ama@example.com" },
  context: { plan: "Pro" },
  expires_at: "2026-11-21T11:00:00.000Z",
  created_at: "2026-11-21T10:00:00.000Z",
}
