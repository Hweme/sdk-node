# Example: a signed-in user in the Hweme widget

A tiny Express app with a fake login. Signed in, its page shows the Hweme web widget, which gets a chat
pass from the app's own server (`@hweme/sdk`'s session route) and can call a page tool,
`get_invoices`, that reads the user's invoices from the app's own API with the app's own cookie.
Hweme never sees that cookie.

| Route                   | What it is                                                           |
| ----------------------- | -------------------------------------------------------------------- |
| `GET /`                 | sign-in form, or the app with the widget                             |
| `POST /login`, `/logout` | the fake login (`ama` / `demo`); logout also revokes the user's passes |
| `POST /hweme/session`   | `createExpressWidgetSessionHandler`: the user comes from the session |
| `GET /api/me/invoices`  | the app's own API, behind its own login                              |
| `/widget/*`             | `hweme-widget.js` from `frontend/apps/web/public/widget/`            |

## Run it against the local backend

You need a dev workspace with a published widget, its publishable key, and a secret API key. Use the
local dev account from the team notes; **ask for the keys, don't invent them**, and never commit them.

1. Start the backend (in `backend/`): `npm run services:up`, then `npm run dev:api` (port 3000), and
   `npm run dev:worker` in another terminal (it writes the agent's replies). Check nothing else is on
   port 3000 first.
2. In the dashboard, open **Web widget** for a widget in that workspace:
   - add `localhost:4100` to its **allowed domains**;
   - under **Security**, set **Signed-in users** to optional or required;
   - make sure its chat agent is live, and publish the widget.
   Note its ID (`wgt_…`) and publishable key (`pk_…`).
3. **Developers → API keys**: create a secret key (`hw_test_…`) for the example.
4. Build the SDK (the example uses this checkout, not npm): in `sdks/node`, `npm install && npm run build`.
5. Here: `cp .env.example .env`, fill in the four values, `npm install`, `npm start`.
6. Open http://localhost:4100, sign in as `ama` / `demo`, open the chat. The widget shows you as Ama
   Mensah: the pass worked.
7. Ask "What are my unpaid invoices?". Once the agent declares the `get_invoices` page tool, it asks
   the page to run it and answers from the result. The dashboard transcript shows the tool call, not
   the invoices.
8. Sign out: the pass is revoked and the widget pauses.

## What to look at

- `server.mjs`: `getUser` reads the session cookie. Nothing from the request body reaches Hweme.
- `render-page.mjs`: `getUserToken` returns the route's JSON (`{ token, expires_at }`); `tools` maps
  `get_invoices` to a same-origin `fetch`, which the widget unwraps to its JSON.
- The secret key stays in `.env` on this server; the page holds only the publishable key and the pass.
