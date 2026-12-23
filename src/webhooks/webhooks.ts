import { type VerifyWebhookParams, verifyWebhookSignature } from "./verify-webhook-signature.js"

/** `hweme.webhooks.verify(…)`: checks a delivery's `Hweme-Signature` before you trust its body. */
export class Webhooks {
  verify(params: VerifyWebhookParams): unknown {
    return verifyWebhookSignature(params)
  }
}
