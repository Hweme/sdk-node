import { Hweme } from "./client.js"

export { Hweme }
export default Hweme

export {
  APIConnectionError,
  APIError,
  APITimeoutError,
  AuthenticationError,
  ConflictError,
  HwemeConfigurationError,
  HwemeError,
  InvalidRequestError,
  NotFoundError,
  PermissionError,
  RateLimitError,
  WebhookSignatureError,
} from "./errors.js"
export type { HwemeErrorFields } from "./errors.js"
export { createExpressWidgetSessionHandler } from "./handler/create-express-widget-session-handler.js"
export type { ExpressLikeRequest, ExpressLikeResponse } from "./handler/create-express-widget-session-handler.js"
export { createWidgetSessionHandler } from "./handler/create-widget-session-handler.js"
export type { SignedInUser, WidgetSessionHandlerOptions } from "./handler/widget-session-handler-types.js"
export type { RequestOptions } from "./http/request-types.js"
export type { Call, CallDirection, CallVariables, CreateCallParams } from "./resources/call-types.js"
export type {
  CreateWidgetSessionParams,
  RevokeWidgetSessionsParams,
  WidgetSession,
  WidgetSessionContext,
  WidgetSessionRevocation,
  WidgetSessionUser,
} from "./resources/widget-session-types.js"
export type { HwemeOptions } from "./runtime/resolve-client-options.js"
export { SDK_VERSION } from "./version.js"
export { verifyWebhookSignature } from "./webhooks/verify-webhook-signature.js"
export type { VerifyWebhookParams } from "./webhooks/verify-webhook-signature.js"
