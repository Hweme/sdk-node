import axios, { type AxiosInstance } from "axios"
import type { RequestExecutorDeps } from "./request-types.js"

/** Hweme's answers are small; anything bigger is refused rather than buffered. */
export const MAX_RESPONSE_BYTES = 1_000_000

/**
 * The SDK's one axios instance: no redirects (the key must not follow one), no proxy picked up from the
 * environment, a size cap, every status handed back (the executor decides), and the body kept as text so
 * it is parsed in exactly one place.
 */
export function createHttpClient(deps: Pick<RequestExecutorDeps, "baseUrl" | "adapter">): AxiosInstance {
  return axios.create({
    baseURL: deps.baseUrl,
    maxRedirects: 0,
    proxy: false,
    maxContentLength: MAX_RESPONSE_BYTES,
    maxBodyLength: MAX_RESPONSE_BYTES,
    responseType: "text",
    transformResponse: [(data: unknown) => data],
    validateStatus: () => true,
    ...(deps.adapter === undefined ? {} : { adapter: deps.adapter }),
  })
}
