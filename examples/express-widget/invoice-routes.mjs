import express from "express"
import { readSignedInUser } from "./fake-login.mjs"
import { deleteDraftInvoice, listInvoices } from "./fake-invoices.mjs"

// The example's own API, behind its own login. The page tools call it from the browser.
// The user always comes from the session cookie, never from the query, the body or the tool's arguments.
export const invoiceRoutes = express.Router()
const MAX_BULK = 10
const isInvoiceNumber = (value) => typeof value === "string" && /^INV-\d{1,8}$/i.test(value.trim())
const normalizeNumber = (value) => value.trim().toUpperCase()

invoiceRoutes.use((request, response, next) => {
  const user = readSignedInUser(request)
  if (user === null) return response.status(401).json({ error: "not_signed_in" })
  response.locals.user = user
  response.set("cache-control", "no-store")
  next()
})

// ?status=draft|unpaid|paid|all
invoiceRoutes.get("/", (request, response) => {
  response.json({ invoices: listInvoices(response.locals.user.id, request.query.status) })
})

// One invoice: 200 { deleted }, 404 when it isn't this user's (or doesn't exist), 409 when it isn't a draft.
invoiceRoutes.delete("/:number", (request, response) => {
  if (!isInvoiceNumber(request.params.number)) return response.status(404).json({ error: "not_found" })
  const outcome = deleteDraftInvoice(response.locals.user.id, normalizeNumber(request.params.number))
  if (outcome.refused === "not_found") return response.status(404).json({ error: "not_found" })
  if (outcome.refused === "not_a_draft") return response.status(409).json({ error: "not_a_draft" })
  response.json({ deleted: outcome.deleted })
})

// Several invoices, { numbers: [...] }: each one gets the same rules as the single delete.
invoiceRoutes.post("/delete", express.json({ limit: "2kb" }), (request, response) => {
  const numbers = request.body?.numbers
  const valid = Array.isArray(numbers) && numbers.length > 0 && numbers.length <= MAX_BULK && numbers.every(isInvoiceNumber)
  if (!valid) return response.status(400).json({ error: "invalid_numbers", max: MAX_BULK })
  const deleted = []
  const refused = []
  for (const number of new Set(numbers.map(normalizeNumber))) {
    const outcome = deleteDraftInvoice(response.locals.user.id, number)
    if (outcome.deleted !== undefined) deleted.push(number)
    else refused.push({ number, reason: outcome.refused })
  }
  response.json({ deleted, refused })
})
