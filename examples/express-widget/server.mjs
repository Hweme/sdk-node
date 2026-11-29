import { fileURLToPath } from "node:url"
import express from "express"
import Hweme, { createExpressWidgetSessionHandler } from "@hweme/sdk"
import { readSignedInUser, signIn, signOut } from "./fake-login.mjs"
import { INVOICES } from "./fake-users.mjs"
import { renderPage } from "./render-page.mjs"

const required = (name) => {
  const value = process.env[name]
  if (value === undefined || value.trim() === "") throw new Error(`Set ${name} (see .env.example)`)
  return value.trim()
}

const apiUrl = process.env.HWEME_API_URL ?? "http://localhost:3000"
const widgetId = required("HWEME_WIDGET_ID")
const widgetKey = required("HWEME_WIDGET_KEY")
const widgetDir = process.env.WIDGET_DIR ?? fileURLToPath(new URL("../../../../frontend/apps/web/public/widget", import.meta.url))
const hweme = new Hweme({ apiKey: required("HWEME_API_KEY"), baseUrl: apiUrl })

const app = express()
app.disable("x-powered-by")
app.use(express.urlencoded({ extended: false, limit: "2kb" }))
app.use("/widget", express.static(widgetDir, { index: false }))

app.get("/", (request, response) => {
  response.type("html").send(renderPage({ user: readSignedInUser(request), widgetKey, apiUrl }))
})

app.post("/login", (request, response) => {
  signIn(response, { username: request.body.username, password: request.body.password })
  response.redirect(303, "/")
})

app.post("/logout", async (request, response) => {
  const user = readSignedInUser(request)
  signOut(request, response)
  // End this user's chat passes too, so an open widget stops at once.
  if (user !== null) await hweme.widgetSessions.revoke({ userId: user.id }).catch(() => undefined)
  response.redirect(303, "/")
})

// The chat pass route: the user comes from the session cookie, never the request body.
app.post(
  "/hweme/session",
  createExpressWidgetSessionHandler({
    hweme,
    widgetId,
    getUser: (request) => readSignedInUser(request),
    onError: (error) => console.error("chat pass failed:", error.code ?? error.name, error.requestId ?? ""),
  }),
)

// The example's own API, behind its own login. The get_invoices page tool calls it from the browser.
// ?status=unpaid|paid|all filters them; the user always comes from the session, never from the query.
app.get("/api/me/invoices", (request, response) => {
  const user = readSignedInUser(request)
  if (user === null) return response.status(401).json({ error: "not_signed_in" })
  const status = request.query.status
  const invoices = (INVOICES[user.id] ?? []).filter((invoice) => status !== "paid" && status !== "unpaid" ? true : invoice.status === status)
  response.set("cache-control", "no-store").json({ invoices })
})

const port = Number(process.env.PORT ?? 4100)
app.listen(port, "127.0.0.1", () => console.log(`Example app on http://localhost:${port}`))
