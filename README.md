# n8n AI Portfolio: 3 Working Automations

| # | Project | Stack | Shows clients |
|---|---------|-------|---------------|
| 1 | AI Lead Qualifier | Webhook, Claude Haiku, Google Sheets, Slack | Structured AI output, validation, no lead ever dropped |
| 2 | Support Inbox Triage with RAG | Gmail, Gemini Embedding, Supabase pgvector, Claude, Slack | RAG with a "don't guess" guardrail, human handoff |
| 3 | Invoice Extraction | Gmail, Claude (reads PDFs directly), Sheets, Slack | AI extraction checked by code, review queue |

Every Claude call uses a plain HTTP Request node, so the prompt and payload are visible on screen. Claude calls retry 3 times on failure.

---

## 1. Run n8n locally (free)

```bash
docker run -it --rm --name n8n -p 5678:5678 -v n8n_data:/home/node/.n8n docker.n8n.io/n8nio/n8n
```
Open http://localhost:5678. To import a workflow: **Workflows > Import from File** and choose the `.json` file.

## 2. Credentials (this is the API key step)

Create these in n8n under **Credentials > Add credential**. Paste keys there only, never into the workflow, a chat or a Loom recording.

| Credential (type) | Setting | Used by |
|---|---|---|
| **Anthropic API Key** (Header Auth) | Name: `x-api-key`, Value: your key from platform.claude.com | All Claude nodes |
| **Gemini API Key** (Header Auth) | Name: `x-goog-api-key`, Value: free key from aistudio.google.com | Project 2 embed nodes |
| **Postgres** | Supabase > Connect > Session pooler connection details | Project 2 |
| **Gmail OAuth2** | Follow the n8n Google OAuth guide | Projects 2, 3 |
| **Google Sheets OAuth2** | Same Google OAuth app | Projects 1, 3 |

After importing, open each red node and select its credential.

**Slack:** create an Incoming Webhook (api.slack.com/apps > Incoming Webhooks) and replace `https://hooks.slack.com/services/REPLACE_ME` in every Slack node.
**Sheets:** replace `REPLACE_WITH_GOOGLE_SHEET_ID` with the ID from your sheet URL.

---

## Project 1: AI Lead Qualifier

**Sheet tab `Leads`, header row:**
`received_at, name, email, company, message, score, tier, budget, timeline, intent, missing_info, reply_draft, is_hot`

**Test:** click "Listen for test event" on the webhook, then run `./test-leads.sh` (4 leads: hot, warm, spam, bad email).

**Loom (2 min):**
1. Problem: "Inbound leads sit for hours and nobody knows which ones matter."
2. Run the script and show the Sheet filling in and the Slack alert for the hot lead only.
3. Open the Claude node: the prompt says never invent a budget or timeline.
4. Point out the guardrails: a bad email or unreadable AI output goes to `needs_review`, so leads are never lost.
5. Result: "Every lead scored and routed in under 10 seconds."

## Project 2: Support Inbox Triage with RAG

**Setup:**
1. Create a free Supabase project and run `supabase.sql` in the SQL Editor.
2. Import `workflow-1-ingest-docs.json` and run it once. It embeds 6 sample help docs into Supabase.
3. Import `workflow-2-triage.json`. Use a test Gmail account, because the trigger reads unread inbox mail.

**Test:** send the 3 emails in `test-emails.md`, one at a time.

**Loom (3 min):**
1. Problem: "Support teams answer the same questions all day, and AI bots make up policies."
2. Email 1: show the draft reply in the same Gmail thread, citing the refund doc. A human still clicks send.
3. Email 2: show the draft plus the Slack escalation for an angry customer.
4. Email 3 (the GDPR question): no draft, Slack says "needs a human". The docs don't cover it, so it doesn't guess.
5. Show the guardrail code: similarity under 0.6 or no retrieved docs means no draft, whatever the model says.

## Project 3: Invoice Extraction

**Sheet tabs** `Invoices` and `Review`, each with this header row:
`processed_at, file_name, email_from, vendor, invoice_number, invoice_date, due_date, currency, subtotal, tax, total, line_count, valid, issues`

**Test:** email the two sample PDFs to the connected Gmail, as separate emails.
- `sample-invoice-valid.pdf` (total 939.60) goes to the `Invoices` tab.
- `sample-invoice-wrong-total.pdf` (says 1012.40, but 870 + 69.60 = 939.60) goes to `Review` with a Slack alert.

**Loom (2 min):**
1. Problem: "Someone types invoices into a spreadsheet by hand, and mistakes slip through."
2. Send both PDFs. The valid one lands in Sheets, the wrong one is flagged with the exact math error.
3. Key point: "The AI extracts the data, and plain code checks the math. I don't trust the model to check itself."

---

## Notes
- Model: `claude-haiku-5-5`. To change it, edit `model:` in the Code node before each Claude call.
- Gemini embedding model: `gemini-embedding-001` (768 dims). If AI Studio lists a newer one, change it in both embed nodes, re-run the ingest and keep 768 dims.
- Free Gemini tier data may be used by Google to improve its products, so use sample data only.
