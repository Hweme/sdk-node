interface OriginCheckInput {
  header: (name: string) => string | undefined
  allowedOrigins: readonly string[]
}

function sameHost(origin: string, host: string | undefined): boolean {
  try {
    return host !== undefined && new URL(origin).host === host
  } catch {
    return false
  }
}

/**
 * CSRF guard for a cookie-authenticated route: browsers say where a request came from
 * (`Sec-Fetch-Site`, `Origin`). A pass is handed out only to the site's own pages or the listed origins;
 * a request with neither header (a server, curl, an old browser without cookies sent cross-site) passes.
 */
export function isRequestFromAllowedPage(input: OriginCheckInput): boolean {
  const origin = input.header("origin")
  if (origin !== undefined && input.allowedOrigins.includes(origin)) return true
  const fetchSite = input.header("sec-fetch-site")
  if (fetchSite !== undefined) return fetchSite === "same-origin" || fetchSite === "none"
  if (origin !== undefined) return sameHost(origin, input.header("host"))
  return true
}
