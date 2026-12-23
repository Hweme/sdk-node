# Changelog

All notable changes to `@hweme/sdk`.

## Unreleased

### Features

- `calls.create` (`POST /v1/calls`) and `calls.retrieve` (`GET /v1/calls/{callId}`): place outbound calls with a published voice agent and read any call back. Inputs are checked against the API's limits before sending; retries reuse one `Idempotency-Key`, which the API now honours, so a call never rings twice.
- `webhooks.verify()` and `verifyWebhookSignature()`: check a webhook's `Hweme-Signature` (constant-time HMAC over the raw body, 5-minute replay window, both secrets during a rotation) and get its parsed body; failures throw `WebhookSignatureError`.

### Security

- Errors redact secret-shaped values (`hw_live_…`, `hw_test_…`, `wst_…`, `whsec_…`, `Bearer …`) from `message` and `param`, even when a server echoes one.

### Other

- The `examples/express-widget` app is version-controlled (its `.env` stays ignored), so the README's link works.

## 0.1.0-alpha.1 (2026-11-30)

First published release; `0.1.0-alpha.0` was withdrawn. Same features as below.

### Other

- `package.json` names the GitHub repository, so npm can verify the signed provenance.

## 0.1.0-alpha.0 (2026-11-29)

### Features

- First release: `new Hweme()` (server only; refuses publishable keys and browsers), `widgetSessions.create` and `widgetSessions.revoke`, and the ready-made session route (`createWidgetSessionHandler`, `createExpressWidgetSessionHandler`).
- Typed errors, retries with backoff on network errors, 429 and 5xx (honouring `Retry-After`), idempotency keys on retried POSTs, per-attempt timeouts.

