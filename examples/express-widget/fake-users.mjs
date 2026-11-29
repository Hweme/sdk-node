// The example's "database": one user and their invoices. A real app reads its own.
export const USERS = {
  ama: { id: "demo_user_ama", name: "Ama Mensah", email: "ama@example.com", password: "demo" },
}

export const INVOICES = {
  demo_user_ama: [
    { number: "INV-1041", amount: "GHS 1,200.00", due: "2026-12-05", status: "unpaid" },
    { number: "INV-1037", amount: "GHS 450.00", due: "2026-11-20", status: "unpaid" },
    { number: "INV-1022", amount: "GHS 980.00", due: "2026-10-31", status: "paid" },
  ],
}
