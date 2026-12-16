// The example's invoice "database", kept in memory. Restarting the example restores it.
const SEED = {
  demo_user_ama: [
    { number: "INV-1041", amount: "GHS 1,200.00", due: "2026-12-05", status: "draft" },
    { number: "INV-1037", amount: "GHS 450.00", due: "2026-11-30", status: "draft" },
    { number: "INV-1030", amount: "GHS 760.00", due: "2026-11-20", status: "unpaid" },
    { number: "INV-1022", amount: "GHS 980.00", due: "2026-11-15", status: "draft" },
    { number: "INV-1018", amount: "GHS 310.00", due: "2026-11-10", status: "unpaid" },
    { number: "INV-1009", amount: "GHS 540.00", due: "2026-10-31", status: "paid" },
  ],
  demo_user_kofi: [{ number: "INV-2001", amount: "GHS 2,500.00", due: "2026-12-10", status: "draft" }],
}

const invoicesByUser = new Map(Object.entries(structuredClone(SEED)))

/** The user's invoices, filtered by status: "draft", "unpaid", "paid", or anything else for all. */
export function listInvoices(userId, status) {
  const invoices = invoicesByUser.get(userId) ?? []
  const filtered = ["draft", "unpaid", "paid"].includes(status) ? invoices.filter((invoice) => invoice.status === status) : invoices
  return filtered.map((invoice) => ({ ...invoice }))
}

/**
 * Deletes one of the user's own draft invoices. Looks only among this user's invoices, so another
 * user's invoice is "not_found", exactly like one that doesn't exist.
 * Returns { deleted: number } or { refused: "not_found" | "not_a_draft" }.
 */
export function deleteDraftInvoice(userId, number) {
  const invoices = invoicesByUser.get(userId) ?? []
  const invoice = invoices.find((candidate) => candidate.number === number)
  if (invoice === undefined) return { refused: "not_found" }
  if (invoice.status !== "draft") return { refused: "not_a_draft" }
  invoicesByUser.set(userId, invoices.filter((candidate) => candidate !== invoice))
  return { deleted: invoice.number }
}
