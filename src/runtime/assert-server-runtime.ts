import { HwemeConfigurationError } from "../errors.js"

/** Throws in a web page: the SDK needs a secret key, and a secret key in a page is a leaked key. */
export function assertServerRuntime(scope: object = globalThis): void {
  if ("window" in scope || "document" in scope) {
    throw new HwemeConfigurationError({
      code: "browser_not_supported",
      message:
        "@hweme/sdk runs only on your server: it needs a secret API key, which must never reach a browser. " +
        "In web pages use the Hweme Web Widget (https://hweme.com/docs/web-widget) with getUserToken.",
    })
  }
}
