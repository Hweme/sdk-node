# Example: a signed-in user in the Hweme widget

A tiny Express app with a fake login. Signed in, its page shows the Hweme web widget, which gets a chat
pass from the app's own server (`@hweme/sdk`'s session route) and can call a page tool,
`get_invoices`, that reads the user's invoices from the app's own API with the app's own cookie. Two
more tools change things, so the person must confirm them on a card first: `delete_invoice` and
`delete_invoices` (a list argument), which delete the user's own **draft** invoices.
The tools are defined once, in the page (`page-tools.mjs`): its description and parameters go to Hweme,
which offers them to the agent; nothing is set up on the agent in the dashboard. Hweme never sees that
cookie.

| Route                   | What it is                                                           |
| ----------------------- | -------------------------------------------------------------------- |
| `GET /`                 | sign-in form, or the app with the widget                             |
| `POST /login`, `/logout` | the fake login (`ama` / `demo`, `kofi` / `demo`); logout also revokes the user's passes |
| `POST /hweme/session`   | `createExpressWidgetSessionHandler`: the user comes from the session |
| `GET /api/me/invoices`  | the app's own API, behind its own login (`?status=draft\|unpaid\|paid\|all`) |
| `DELETE /api/me/invoices/:number` | delete one of the user's own drafts                     |
| `POST /api/me/invoices/delete` | `{ numbers: [...] }`: delete several, each checked on its own   |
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
7. Ask "What are my unpaid invoices?". The agent is offered the page's `get_invoices` tool, asks the
   page to run it with `{ status: "unpaid" }`, and answers from the result. The dashboard transcript
   shows the tool call, not the invoices.
8. Ask "delete invoice INV-1041". The agent says it can do that, and a card appears under its reply:
   **Delete invoice INV-1041?** "This can't be undone." with **Delete** and **Cancel**. Nothing has run.
9. Press **Cancel**: the card shows Cancelled, the agent acknowledges it, the invoice is still there.
10. Ask again and press **Delete**: the agent's next reply runs `delete_invoice` on the page
    (**Checking…**) and says it's done. Ask for your drafts: INV-1041 is gone. If you wait more than
    10 minutes instead, the card shows "This request expired" and nothing runs.
11. Ask "delete invoices INV-1037 and INV-1022": one card, **Delete 2 invoices? INV-1037, INV-1022**.
    Confirm it. Try one that isn't a draft (INV-1030) or isn't yours (INV-2001 is Kofi's): the server
    refuses it and the agent tells you why.
12. Sign out: the pass is revoked and the widget pauses.

The invoices live in memory (`fake-invoices.mjs`): restart the example (`npm start`) to bring the
deleted drafts back.

## What to look at

- `server.mjs`: `getUser` reads the session cookie. Nothing from the request body reaches Hweme.
- `render-page.mjs`: `getUserToken` returns the route's JSON (`{ token, expires_at }`).
- `page-tools.mjs`: `get_invoices` with a `description`, a `status` parameter and `run`, a same-origin
  `fetch` that the widget unwraps to its JSON. `delete_invoice` adds `confirm`, which writes the card's
  text from the arguments and never leaves the page. `delete_invoices` takes a list,
  `{ type: "array", items: { type: "string" }, maxItems: 10 }`; its card lists every number. The delete
  tools return the JSON even for a refusal, so the agent can say "INV-1030 isn't a draft". A visitor could change the definition in their own browser, so the route
  takes the user from the session, never from the arguments.
- `invoice-routes.mjs`: what the server checks, on every request, whatever the card said:
  - not signed in: `401`;
  - the invoice isn't one of **this** user's (or doesn't exist): `404`, the same answer either way, so
    another user's invoice numbers are never revealed;
  - it isn't a draft: `409`;
  - otherwise it's deleted: `200 { deleted: "INV-1041" }`.
  The bulk route applies the same rules to each number and answers
  `{ deleted: [...], refused: [{ number, reason: "not_found" | "not_a_draft" }] }`.
- **The card is consent, not authorization.** Pressing Delete means the person wants it; the routes
  above decide whether they may. Hweme only runs a confirmed tool with exactly the arguments shown on the
  card, but the page can be changed by whoever is using it, so the server never trusts the tool.
- The secret key stays in `.env` on this server; the page holds only the publishable key and the pass.
