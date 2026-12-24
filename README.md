# @hweme/sdk

Hweme's Node.js client, **for your server only**. It gives the Hweme web widget's **signed-in users**
a chat pass, so the widget knows which of your users is chatting and can run your page tools with
their own login (Hweme never sees that login), and it verifies the webhooks Hweme sends you.

<!-- Voice on hold (hweme-2 docs/voice-on-hold.md). When calls launch, put back this intro:
Hweme's Node.js client, **for your server only**. It does two jobs:

- gives the Hweme web widget's **signed-in users** a chat pass, so the widget knows which of your users
  is chatting and can run your page tools with their own login (Hweme never sees that login);
- places **outbound calls** with your published voice agents and reads calls back (`hweme.calls`).
-->

Proprietary software (see [LICENSE](LICENSE)); published to npm, not open source.

```bash
npm install @hweme/sdk
```

Node.js 20 or later. One runtime dependency: axios.

## Use it

```ts
import Hweme, { createExpressWidgetSessionHandler } from "@hweme/sdk"

const hweme = new Hweme() // reads HWEME_API_KEY (hw_live_… or hw_test_…)

// The route your page's getUserToken calls. The user comes from YOUR session, never the request body.
app.post(
  "/hweme/session",
  createExpressWidgetSessionHandler({
    hweme,
    widgetId: "wgt_…",
    getUser: (req) => (req.user ? { id: req.user.id, name: req.user.name, email: req.user.email } : null),
  }),
)

// On logout, password change or a ban:
await hweme.widgetSessions.revoke({ userId: req.user.id })
```

Next.js route handlers, Hono, Bun and Deno use the web-standard handler:

```ts
import Hweme, { createWidgetSessionHandler } from "@hweme/sdk"

export const POST = createWidgetSessionHandler({
  hweme: new Hweme(),
  widgetId: process.env.HWEME_WIDGET_ID!,
  getUser: async (request) => readMySignedInUser(request), // null when nobody is signed in
})
```

On the page:

```html
<script src="https://hweme.com/widget/hweme-widget.js" data-key="pk_live_…" data-manual="true" async></script>
<script>
  HwemeWidget.init({
    key: "pk_live_…",
    getUserToken: () => fetch("/hweme/session", { method: "POST", credentials: "include" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => body && body.token),
    tools: {
      // defined once, here: the description and parameters go to the model, so write them for it
      get_invoices: {
        description: "The signed-in user's invoices, newest first. Use for questions about bills, payments or what they owe.",
        parameters: {
          type: "object",
          properties: { status: { type: "string", enum: ["unpaid", "paid", "all"], description: "Which invoices" } },
          required: ["status"],
        },
        run: (args) => fetch("/api/me/invoices?status=" + encodeURIComponent(args.status)).then((response) => response.json()),
      },
    },
  })
</script>
```

### What the session route does

| Request                                              | Answer                                                      |
| ---------------------------------------------------- | ----------------------------------------------------------- |
| `POST`, same-origin page (or an `allowedOrigins` one), `getUser` returns a user | `200 { token, expires_at }`, `Cache-Control: no-store` |
| `getUser` returns `null`                             | `401 { error: { code: "not_signed_in" } }`                  |
| not `POST`                                           | `405`                                                       |
| a page on another site (`Sec-Fetch-Site`, `Origin`)  | `403 cross_site_request` (CSRF guard for cookie logins)     |
| Hweme down or rate limited                           | `503 session_unavailable` (details go to `onError`)         |
| anything else (bad widget ID, revoked key…)          | `500 session_failed` (details go to `onError`)              |

It never reads the request body, never returns the private `context`, and never puts Hweme's error
details in the page.

### The client

| Option       | Default                   | Notes                                                                 |
| ------------ | ------------------------- | --------------------------------------------------------------------- |
| `apiKey`     | `process.env.HWEME_API_KEY` | A secret key. A publishable key (`pk_…`) throws.                    |
| `baseUrl`    | `https://api.hweme.com`   | The API's origin. `http://` only for `localhost` (`http://localhost:3000`). |
| `timeoutMs`  | `30000`                   | Per attempt.                                                          |
| `maxRetries` | `2`                       | Network errors, `429` and `5xx`, exponential backoff, honours `Retry-After` (up to 60 s). |
| `adapter`    | axios's own               | An axios adapter, for tests or custom transports.                    |

`new Hweme()` throws in a browser: a secret key in a page is a leaked key. Use the web widget there.

| Method                                                          | API call                            |
| --------------------------------------------------------------- | ----------------------------------- |
| `widgetSessions.create({ widgetId, user: { id, name?, email? }, context?, expiresIn? })` | `POST /v1/widget-sessions` → `{ id, token, widgetId, user, context, expiresAt, createdAt }` |
| `widgetSessions.revoke({ userId, widgetId? })`                  | `POST /v1/widget-sessions/revoke` → `{ userId, widgetId, revokedCount }` |
| `webhooks.verify({ payload, signature, secret, toleranceSeconds? })` | none: checks a webhook's `Hweme-Signature` and returns its body (see below) |

<!-- Voice on hold (hweme-2 docs/voice-on-hold.md): `hweme.calls` is in the package but the API answers
404 voice_unavailable until calls launch. Then put these rows back in the table above (calls.create after
widgetSessions.revoke, calls.retrieve after webhooks.verify) and this paragraph here:

| `calls.create({ agentId, fromLineId, to? \| personId?, variables? })` | `POST /v1/calls` → `Call` (`ringing`): rings a real phone now with a published voice agent |
| `calls.retrieve(callId)`                                        | `GET /v1/calls/{callId}` → `Call` (`{ id, conversationId, direction, status, agentId, from, to, ringingAt, startedAt, endedAt, durationSec, endReason, outcome, createdAt }`) |

`calls.create` always sends an `Idempotency-Key` (yours, or one it makes), and its own retries reuse
it: the API answers a retry with the call already placed, so a timeout never rings twice. Pass
`{ idempotencyKey }` (8–100 characters of `A–Z a–z 0–9 _ -`) to make your own retries safe as well.
Every call passes Hweme's compliance gate first; a refusal is a `ConflictError` with the gate's `code`
(`dnc_listed`, `outside_calling_hours`, `concurrency_limit`…).
-->

Fields and limits are the API's (`expiresIn` is its `expires_in`, 300–3600 s); the SDK checks them
before sending, and refuses unknown fields so a typo fails instead of being dropped. Every method takes
an optional last argument `{ idempotencyKey?, timeoutMs?, maxRetries?, signal? }`.

Errors are `HwemeError` subclasses with `status`, `code`, `message`, `param` and `requestId`:
`InvalidRequestError` (400/422 and refused input), `AuthenticationError` (401), `PermissionError` (403),
`NotFoundError` (404), `ConflictError` (409), `RateLimitError` (429, `retryAfterMs`), `APIError` (5xx),
`APIConnectionError` and `APITimeoutError` (no answer), `HwemeConfigurationError` (bad setup),
`WebhookSignatureError` (a webhook that failed `webhooks.verify`). No error carries the request, and
secret-shaped values in a message (`hw_live_…`, `wst_…`, `whsec_…`, `Bearer …`) are replaced with
`[redacted]`, even if a server echoed one.

### Verifying webhooks

Every webhook Hweme sends carries `Hweme-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256>`. Check it
before you trust the body, over the **raw** body (before JSON parsing):

```ts
app.post("/hweme/webhooks", express.raw({ type: "application/json" }), (req, res) => {
  try {
    const event = hweme.webhooks.verify({
      payload: req.body, // Buffer
      signature: req.headers["hweme-signature"],
      secret: process.env.HWEME_WEBHOOK_SECRET, // whsec_…; during a rotation pass [newSecret, oldSecret]
    })
    // handle event, then answer 2xx quickly
    res.sendStatus(204)
  } catch {
    res.sendStatus(400)
  }
})
```

It compares in constant time, refuses a timestamp more than 5 minutes off (`toleranceSeconds`), so a
captured delivery can't be replayed later, and returns the parsed body. `verifyWebhookSignature` is the
same function without a client (no API key needed).

## Develop

```bash
npm install
npm test               # unit tests (mocked HTTP)
npm run release:check  # lint, typecheck, tests, build, package checks: what CI and every release run
```

| Script                | What it does                                                                     |
| --------------------- | -------------------------------------------------------------------------------- |
| `build`               | tsup → `dist/` (ESM, CJS, `.d.ts`, `.d.cts`)                                    |
| `test`                | vitest: unit tests, plus the integration test when its variables are set         |
| `typecheck`, `lint`   | `tsc --noEmit` (strict), ESLint (≤ 80-line functions, ≤ 3 parameters)           |
| `check:package`       | `npm pack`, publint, are-the-types-wrong, install into fresh ESM and CJS projects |
| `release:check`       | all of the above                                                                 |
| `version:bump`        | next version + CHANGELOG section (see Release)                                   |
| `release:publish`     | publish to a dist-tag (see Release)                                              |

**Integration test** (`test/integration`), against the local backend (`npm run dev:api` in
`backend/`, port 3000). It creates a pass, checks it with `GET /widget/v1/session`, and revokes it:

```bash
HWEME_TEST_API_URL=http://localhost:3000 \
HWEME_TEST_API_KEY=hw_test_… \
HWEME_TEST_WIDGET_ID=wgt_… \
npm run test:integration
```

The key is a dev workspace's secret key, and the widget one of that workspace's published widgets
(Dashboard → Web widget). Without the three variables the test is skipped.

**Example app**: [examples/express-widget](examples/express-widget/README.md), the whole flow
(fake login, session route, widget, a page tool) against the local backend. Copy its `.env.example`
to `.env` (git ignores `.env`).

**Types** are hand-written for 0.1 (`src/resources/*-types.ts`). Once more resources are added,
generate them from the backend's OpenAPI files (`backend/docs/api/*.yaml`, made by `npm run api:docs`),
for example with `openapi-typescript`, and keep the camelCase mapping in the resource classes.

## Release

Versions: `X.Y.Z` (npm dist-tag `latest`), `X.Y.Z-beta.N` (`beta`), `X.Y.Z-alpha.N` (`alpha`). Tags
are `node-vX.Y.Z…`.

```bash
npm run version:bump -- prerelease --channel alpha   # 0.1.0 → 0.2.0-alpha.0, then -alpha.1 …
npm run version:bump -- prerelease --channel beta    # 0.2.0-alpha.3 → 0.2.0-beta.0
npm run version:bump -- promote                      # 0.2.0-beta.3 → 0.2.0
npm run version:bump -- patch|minor|major            # stable bumps
```

`version:bump` updates `package.json` (the only place the version is written; the build injects it) and `CHANGELOG.md` (a dated section from the
commits since the last `node-v*` tag) It never commits or tags; the release workflow creates the tag.

`npm run release:publish -- --channel alpha|beta|latest [--dry-run]` refuses a version that doesn't
match the channel (a prerelease can't go to `latest`, an alpha can't go to `beta`), runs
`release:check`, then runs `npm publish --tag <channel> --access public`, adding `--provenance` in
GitHub Actions when the repo is public (npm signs provenance only there). Real releases go through the workflow.

### The release recipe

1. `npm run version:bump -- prerelease --channel beta` (or `promote`, `patch`…), and review `CHANGELOG.md`.
2. `npm run release:check`.
3. Commit and push. No tag: the workflow creates `node-v<version>` after npm accepts the publish.
4. Actions → **Release @hweme/sdk** → channel, dry run on: check the output.
5. Run it again with dry run off (`latest`: from `master`, then approve it in `npm-production`).

### GitHub Actions

- [`ci.yml`](.github/workflows/ci.yml): pull requests and pushes to `master`. Lint, typecheck, unit
  tests, build and package checks on Node 20, 22 and 24.
- [`release-node.yml`](.github/workflows/release-node.yml): run by hand with `channel` and `dry_run`.
  Checks that `latest` runs from `master` and that the version's tag isn't already on another
  commit, runs `release:publish` (which runs `release:check`), then creates the GitHub release and
  its `node-v<version>` tag on the released commit (marked pre-release for alpha and beta). `latest` runs in the `npm-production` environment, which
  needs an approval; alpha and beta in `npm-prerelease` (no approval).
- Every action is pinned to a full commit SHA.

### One-time setup (by hand)

1. **npm org**: create (claim) the `@hweme` organisation on npmjs.com, with 2FA required for members.
2. **GitHub repo**: create `Hweme/sdk-node` (private is fine) and push `master`. This repo holds only the
   Node SDK; every SDK has its own repo.
3. **Environments**: Settings → Environments → `npm-production` with a required reviewer and
   "Deployment branches: master only"; `npm-prerelease` with no rules.
4. **Trusted publishing** (preferred, no token): on npmjs.com, package `@hweme/sdk` → Settings →
   Trusted publishing → GitHub Actions: organisation `Hweme`, repository `sdk-node`, workflow
   `release-node.yml`. npm allows this only once the package exists, so the **first** publish needs the
   fallback below; after that, set up trusted publishing, delete the `NPM_TOKEN` secret, and set the
   package to "Require two-factor authentication and disallow tokens".
5. **Fallback, `NPM_TOKEN`**: a granular npm access token limited to `@hweme/sdk` (read and write),
   short expiry, saved as the `NPM_TOKEN` secret of the `npm-production` and `npm-prerelease`
   environments. The workflow uses it only while trusted publishing isn't set up.
