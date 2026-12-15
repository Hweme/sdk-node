// The page tools, as the JavaScript the page runs: the `tools` option of HwemeWidget.init.
// Each `run` calls this app's own API with the page's own login; Hweme sees only the result.
// The description and parameters go to the model: written for it, no secrets.
export const PAGE_TOOLS = `{
  get_invoices: {
    description: "The signed-in user's invoices, newest first. Use for questions about bills, payments, drafts or what they owe.",
    parameters: {
      type: "object",
      properties: { status: { type: "string", enum: ["draft", "unpaid", "paid", "all"], description: "Which invoices" } },
      required: ["status"],
    },
    run: (args) => fetch("/api/me/invoices?status=" + encodeURIComponent(args.status), { credentials: "same-origin" }),
  },

  // Changes something, so it has confirm: the person sees this text on a card and must press Delete first.
  delete_invoice: {
    description: "Delete one of the user's draft invoices by its number. Only drafts can be deleted.",
    parameters: { type: "object", properties: { number: { type: "string", description: "e.g. INV-1041" } }, required: ["number"] },
    confirm: (args) => ({ title: "Delete invoice " + args.number + "?", detail: "This can't be undone.", action: "Delete" }),
    // .json() so the agent can explain a refusal ({ error: "not_a_draft" }) instead of just "it failed".
    run: (args) => fetch("/api/me/invoices/" + encodeURIComponent(args.number), { method: "DELETE", credentials: "same-origin" }).then((r) => r.json()),
  },

  // A list argument: up to 10 invoice numbers at once.
  delete_invoices: {
    description: "Delete several of the user's draft invoices at once by their numbers. Only drafts can be deleted.",
    parameters: {
      type: "object",
      properties: { numbers: { type: "array", items: { type: "string" }, maxItems: 10, description: "Invoice numbers, e.g. INV-1037" } },
      required: ["numbers"],
    },
    confirm: (args) => ({
      title: ("Delete " + args.numbers.length + (args.numbers.length === 1 ? " invoice? " : " invoices? ") + args.numbers.join(", ")).slice(0, 120),
      detail: "This can't be undone. Only drafts are deleted.",
      action: "Delete",
    }),
    run: (args) =>
      fetch("/api/me/invoices/delete", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ numbers: args.numbers }),
      }).then((r) => r.json()),
  },
}`
