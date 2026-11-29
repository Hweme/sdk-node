import { HwemeConfigurationError } from "../errors.js"
import type { AxiosAdapter } from "axios"

/** What `new Hweme(…)` accepts. */
export interface HwemeOptions {
  /** A secret key, `hw_live_…` or `hw_test_…`. Defaults to `process.env.HWEME_API_KEY`. */
  apiKey?: string
  /** The API's origin. Default `https://api.hweme.com`; `http://` is allowed only for localhost. */
  baseUrl?: string
  /** Per-attempt timeout in milliseconds. Default 30 000. */
  timeoutMs?: number
  /** Retries after network errors, 429 and 5xx. Default 2. */
  maxRetries?: number
  /** A custom axios adapter (proxies, tests). Default: axios's own. */
  adapter?: AxiosAdapter
}

export interface ResolvedClientOptions {
  apiKey: string
  baseUrl: string
  timeoutMs: number
  maxRetries: number
  adapter: AxiosAdapter | undefined
}

const DEFAULT_BASE_URL = "https://api.hweme.com"
const SECRET_KEY_PATTERN = /^hw_(live|test)_[A-Za-z0-9_]+$/
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])

const refuse = (code: string, message: string): never => {
  throw new HwemeConfigurationError({ code, message })
}

function readEnvironmentKey(): string | undefined {
  const env = typeof process === "undefined" ? undefined : process.env
  return env?.HWEME_API_KEY
}

/** The secret key, refusing publishable keys and anything else. The key never appears in a message. */
function resolveApiKey(given: string | undefined): string {
  const apiKey = (given ?? readEnvironmentKey() ?? "").trim()
  if (apiKey === "") return refuse("missing_api_key", "No API key: pass apiKey or set HWEME_API_KEY.")
  if (apiKey.startsWith("pk_")) {
    return refuse("publishable_key", "That is a publishable key (pk_…), which belongs in the web widget. The SDK needs a secret key (hw_live_… or hw_test_…).")
  }
  if (!SECRET_KEY_PATTERN.test(apiKey)) return refuse("invalid_api_key_format", "The API key must be a secret key: hw_live_… or hw_test_….")
  return apiKey
}

/** The API origin. The key is never sent over plain HTTP except to this machine. */
function resolveBaseUrl(given: string | undefined): string {
  let url: URL
  try {
    url = new URL(given ?? DEFAULT_BASE_URL)
  } catch {
    return refuse("invalid_base_url", "baseUrl is not a valid URL.")
  }
  const local = LOCAL_HOSTS.has(url.hostname)
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
    return refuse("insecure_base_url", "baseUrl must use https:// (http:// only for localhost).")
  }
  if (url.username !== "" || url.password !== "") return refuse("invalid_base_url", "baseUrl must not contain credentials.")
  return url.origin
}

function resolveCount(input: { value: number | undefined; fallback: number; name: string; max: number }): number {
  const value = input.value ?? input.fallback
  if (!Number.isInteger(value) || value < 0 || value > input.max) return refuse("invalid_option", `${input.name} must be a whole number from 0 to ${input.max}.`)
  return value
}

/** Checks every option once, at construction, so a bad setup fails before any request. */
export function resolveClientOptions(options: HwemeOptions): ResolvedClientOptions {
  const timeoutMs = resolveCount({ value: options.timeoutMs, fallback: 30_000, name: "timeoutMs", max: 600_000 })
  return {
    apiKey: resolveApiKey(options.apiKey),
    baseUrl: resolveBaseUrl(options.baseUrl),
    timeoutMs: timeoutMs === 0 ? refuse("invalid_option", "timeoutMs must be above 0.") : timeoutMs,
    maxRetries: resolveCount({ value: options.maxRetries, fallback: 2, name: "maxRetries", max: 10 }),
    adapter: options.adapter,
  }
}
