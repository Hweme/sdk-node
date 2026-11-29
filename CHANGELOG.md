# Changelog

All notable changes to `@hweme/sdk`.

## 0.1.0-alpha.0 (2026-11-29)

### Features

- First release: `new Hweme()` (server only; refuses publishable keys and browsers), `widgetSessions.create` and `widgetSessions.revoke`, and the ready-made session route (`createWidgetSessionHandler`, `createExpressWidgetSessionHandler`).
- Typed errors, retries with backoff on network errors, 429 and 5xx (honouring `Retry-After`), idempotency keys on retried POSTs, per-attempt timeouts.

