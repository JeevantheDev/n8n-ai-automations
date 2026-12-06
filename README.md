# Inbox Autopilot: 3 n8n AI Workflows

**The problem:** a small software business runs on one inbox. New leads, support questions and supplier invoices all land there, and the founder loses 2 to 3 hours a day sorting them. These three workflows each take one stream, and a person only sees what needs a decision.

| Stream | Workflow | What a person still does |
|---|---|---|
| Sales | Lead qualifier scores every enquiry | Replies to hot leads first |
| Support | Inbox triage drafts answers from the help docs | Reviews and sends drafts, handles what the docs do not cover |
| Finance | Invoice checker reads each PDF and checks the math | Looks only at flagged invoices |

![Support workflow in n8n](docs/n8n-support.jpg)

## Live demo

**https://jeevanthedev.github.io/n8n-ai-automations/**

An interactive version of all three workflows, with a guided tour. It runs in replay mode with recorded AI responses, or live if you add your own Claude API key (kept only in your browser tab). The page source is `docs/index.html`.

**Deploy on Netlify (live AI for every visitor):** import this repo in Netlify. `netlify.toml` publishes `docs/` and deploys `netlify/functions/claude.mjs` at `/api/claude`, a small proxy that keeps the Claude API key on the server. Set `ANTHROPIC_API_KEY` in Site settings > Environment variables. Optional: `RUNS_PER_HOUR` (default 30 per visitor) and `CLAUDE_MODEL` (default `claude-haiku-5-5`). The proxy only accepts calls from the site itself. On GitHub Pages, without the function, the page falls back to replay mode.

**Connect Google (optional, full end to end):** set `GCID` in `docs/index.html` to a Google OAuth Web client ID. Visitors can then sign in with Google, and the page reads their Gmail (label `Support` / `Invoices`), saves real reply drafts, adds labels, and exports the run log to a real Google Sheet. Scopes used: `gmail.modify`, `drive.file`.

| # | Project | Stack | Shows clients |
|---|---------|-------|---------------|
| 1 | AI Lead Qualifier | Webhook, Claude Haiku, Google Sheets, Gmail alert | Structured AI output, validation, no lead ever dropped |
| 2 | Support Inbox Triage with RAG | Gmail, Supabase Edge Function (gte-small embeddings), Supabase pgvector, Claude, Gmail alert | RAG with a "don't guess" guardrail, human handoff |
| 3 | Invoice Extraction | Gmail, Claude (reads PDFs directly), Sheets, Gmail alert | AI extraction checked by code, review queue |

Every Claude call uses a plain HTTP Request node, so the prompt and payload are visible on screen. Claude calls retry 3 times on failure.

---

## Hosting n8n

| Option | Cost | Good for |
|---|---|---|
| Local Docker (`docker compose up -d`) | Free | Building and recording demos |
| Railway (one-click n8n template) | Usage based, a few dollars a month | Always-on demo or small client |
| Any VPS (Hetzner, DigitalOcean, Hostinger) + `docker-compose.yml` | Around $5 a month | Client production, full control |
| n8n Cloud | From 20 EUR a month (annual) | Clients who want zero maintenance |

Copy `.env.example` to `.env`, fill in the n8n section, then run `docker compose up -d`. Webhooks and Gmail triggers need n8n reachable at a public HTTPS URL, so set `WEBHOOK_URL`.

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
| **Supabase Embed** (Header Auth) | Name: `x-embed-secret`, Value: the `EMBED_SECRET` you set for the Edge Function | Project 2 embed nodes |
| **Supabase Service** (Custom Auth) | `{"headers": {"apikey": "<service_role key>", "Authorization": "Bearer <service_role key>"}}` | Project 2 save and search nodes |
| **Backup Model Key** (Header Auth, optional) | Name: `x-goog-api-key` | Backup Model nodes, used only if a Claude call fails after 3 retries |
| **Gmail OAuth2** | Follow the n8n Google OAuth guide | Projects 2, 3 |
| **Google Sheets OAuth2** | Same Google OAuth app | Projects 1, 3 |

After importing, open each red node and select its credential.

**Alerts (free, no Slack):** alert nodes send an email to `you+alerts@gmail.com`. Replace it with your own address plus `+alerts`, then add a Gmail filter for that address that applies an "Alerts" label and stars it. Swap these nodes for Slack or Teams later if a client uses them.

**Gmail aliases:** send support mail to `you+support@gmail.com` and invoices to `you+invoices@gmail.com`, with filters that label them Support and Invoices. Then set each Gmail trigger's search to `label:support` or `label:invoices`, so the workflows never touch personal mail.
**Sheets:** replace `REPLACE_WITH_GOOGLE_SHEET_ID` with the ID from your sheet URL.

---

## Project 1: AI Lead Qualifier

**Sheet tab `Leads`, header row:**
`received_at, name, email, company, message, score, tier, budget, timeline, intent, missing_info, reply_draft, is_hot`

**Test:** click "Listen for test event" on the webhook, then run `./test-leads.sh` (4 leads: hot, warm, spam, bad email).

**Loom (2 min):**
1. Problem: "Inbound leads sit for hours and nobody knows which ones matter."
2. Run the script and show the Sheet filling in and the alert email for the hot lead only.
3. Open the Claude node: the prompt says never invent a budget or timeline.
4. Point out the guardrails: a bad email or unreadable AI output goes to `needs_review`, so leads are never lost.
5. Result: "Every lead scored and routed in under 10 seconds."

## Project 2: Support Inbox Triage with RAG

**Setup:**
1. Create a free Supabase project and run `supabase.sql` in the SQL Editor.
2. Deploy the embed function (it runs the free gte-small model inside Supabase, no extra API key):
   `supabase functions deploy embed --no-verify-jwt` from this folder, then `supabase secrets set EMBED_SECRET=<long random string>`.
3. In the Supabase nodes, replace `YOUR_PROJECT_REF` in the URL with your project ref.
4. Import `workflow-1-ingest-docs.json` and run it once. It embeds 6 sample help docs into Supabase. Running it again updates them in place.
5. Import `workflow-2-triage.json`. Use a test Gmail account, because the trigger reads unread inbox mail.

**Test:** send the 3 emails in `test-emails.md`, one at a time.

**Loom (3 min):**
1. Problem: "Support teams answer the same questions all day, and AI bots make up policies."
2. Email 1: show the draft reply in the same Gmail thread, citing the refund doc. A human still clicks send.
3. Email 2: show the draft plus the escalation alert for an angry customer.
4. Email 3 (the GDPR question): no draft, an alert says "needs a human". The docs don't cover it, so it doesn't guess.
5. Show the guardrail code: weak matches or no retrieved docs means no draft, whatever the model says.

## Project 3: Invoice Extraction

**Sheet tabs** `Invoices` and `Review`, each with this header row:
`processed_at, file_name, email_from, vendor, invoice_number, invoice_date, due_date, currency, subtotal, tax, total, line_count, valid, issues`

**Test:** email the two sample PDFs to the connected Gmail, as separate emails.
- `sample-invoice-valid.pdf`, the monthly cloud bill (total 939.60), goes to the `Invoices` tab.
- `sample-invoice-line-error.pdf`, a contractor's bill for onboarding a new customer, says 2 hours x 150.00 = 350.00. It goes to `Review` with an alert email naming that line.

**Loom (2 min):**
1. Problem: "Someone types invoices into a spreadsheet by hand, and mistakes slip through."
2. Send both PDFs. The valid one lands in Sheets, the wrong one is flagged with the exact math error.
3. Key point: "The AI extracts the data, and plain code checks the math. I don't trust the model to check itself."

---

## Notes
- Each workflow has sticky notes on the canvas explaining every section. Screenshots of all three are in `docs/`.
- Model: `claude-haiku-5-5`. To change it, edit `model:` in the Code node before each Claude call.
- Embeddings: `gte-small` (384 dims) on Supabase's built-in AI runtime. If you switch models, change the vector size in `supabase.sql` and re-run the ingest.
- Every Claude node retries 3 times. If it still fails, its error output goes to a backup model that returns the same JSON, so the rest of the workflow does not change.
