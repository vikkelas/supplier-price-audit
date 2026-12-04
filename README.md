# Supplier Price Audit

Run `python3 -m http.server 8780 --bind 127.0.0.1` from this folder, then open
<http://127.0.0.1:8780>. Select **Load sample** for a reproducible preset. The
sample contains two import-ready records, three invalid records, and one price
increase held for review.

The direct form runs in the browser without an account. The assistant uses
Cognizant's Worldwide Agentic Web reference runtime, adapted from
`cognizant-ai-labs/agentic-web` commit `c670081`; see its included license. The chat composer in `runtime/ui.js` was changed to a multiline field.
Configure an inference provider in the runtime settings to use chat. Browser
form inputs are independent of chat. If you send sample CSV in chat, the model
provider can receive that message.

The manifest publishes the auditor network and the read-only local action. The
action and the form call the same deterministic CSV checker. A production
competition demo still needs HTTPS hosting, appropriate CORS for public agent
artifacts, and verification from an independent browser/runtime.

## Competition demo walkthrough

1. Open the app and click **Load sample**. Show the previous catalog, incoming
   supplier prices, and a 20% price alert threshold.
2. Show that 2 of 6 rows are ready, 3 are invalid, and 1 is held for review.
   A-101 rose from RUB 300 to RUB 490.50 (+63.5%). Download the clean CSV.
3. Click **Load sample into chat**, or paste the same CSV and baseline into the
   multiline composer, then send. In the answer, check the same counts and SKU.
4. Open **Developer** and show the result of `website_audit_supplier_prices`.
   Both the form and the agent call the same checker.
   
Suggested narration: “A supplier sends a new catalog. Import it blindly and a
duplicate SKU or mistaken price can reach the storefront. Supplier Price Audit
separates clean rows from changes that need a person. The same check is exposed
to an agent using the open agentic web runtime, and its result is traceable.”
