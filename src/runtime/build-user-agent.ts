import { SDK_VERSION } from "../version.js"

/** `hweme-node/<sdk version> node/<node version>` (or the runtime's name when it isn't Node). */
export function buildUserAgent(): string {
  const nodeVersion = typeof process === "undefined" ? undefined : process.versions?.node
  return `hweme-node/${SDK_VERSION} ${nodeVersion === undefined ? "runtime/unknown" : `node/${nodeVersion}`}`
}
