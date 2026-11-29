const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

const SIGN_IN_FORM = `<form method="post" action="/login">
  <p>Sign in as the demo user (ama / demo).</p>
  <input name="username" value="ama"> <input name="password" type="password" value="demo">
  <button>Sign in</button>
</form>`

/** The widget set up for live mode, with getUserToken and a get_invoices page tool. */
function widgetScript({ widgetKey, apiUrl }) {
  return `<script src="/widget/hweme-widget.js" data-manual="true"></script>
<script>
  HwemeWidget.init({
    key: ${JSON.stringify(widgetKey)},
    api: ${JSON.stringify(apiUrl)},
    getUserToken: () =>
      fetch("/hweme/session", { method: "POST", credentials: "same-origin" }).then((response) => (response.ok ? response.json() : null)),
    tools: {
      get_invoices: {
        // The description and parameters go to the model: written for it, no secrets.
        description: "The signed-in user's invoices, newest first. Use for questions about bills, payments or what they owe.",
        parameters: {
          type: "object",
          properties: { status: { type: "string", enum: ["unpaid", "paid", "all"], description: "Which invoices" } },
          required: ["status"],
        },
        // Runs here, with this page's own login; Hweme sees only the result.
        run: (args) => fetch("/api/me/invoices?status=" + encodeURIComponent(args.status), { credentials: "same-origin" }),
      },
    },
  })
</script>`
}

/** The example's one page: a sign-in form, or the signed-in app with the widget. */
export function renderPage({ user, widgetKey, apiUrl }) {
  const body = user === null
    ? SIGN_IN_FORM
    : `<p>Signed in as <strong>${escapeHtml(user.name)}</strong>.</p>
<form method="post" action="/logout"><button>Sign out</button></form>
<p>Open the chat and ask: <em>What are my unpaid invoices?</em></p>`
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hweme example: signed-in widget</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem}</style></head>
<body><h1>Demo billing app</h1>${body}${user === null ? "" : widgetScript({ widgetKey, apiUrl })}</body></html>`
}
