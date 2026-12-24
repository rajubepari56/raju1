# Chat AI (Cloudflare Worker `raju-chat-ai`)

Address: https://raju-chat-ai.rajubepari.workers.dev (add `/health` to see if everything is set)

- **AI:** Cloudflare Workers AI, model `@cf/google/gemma-4-26b-a4b-it`. No key needed. The free plan gives 10,000 units ("neurons") a day; one question uses about 18.
- **Limits:** 15 questions per visit, 20 per person per day, 250 for everyone per day. Change them with the text variables `MESSAGES_PER_SESSION`, `DAILY_LIMIT_PER_IP`, `DAILY_LIMIT_TOTAL`.
- **Bindings:** `AI`, `LIMITS` (KV `raju-chat-limits`), secrets `TURNSTILE_SECRET` and `SESSION_SECRET`, text `ALLOWED_ORIGINS`.
- **Human check:** Turnstile widget "Raju chat". Its public site key is `chat_turnstile` in `_data/settings.yml`.
- **Facts:** `SITE_FACTS` in `worker.mjs`. The AI knows only this about Raju. Update it when a service, case study or time on the website changes, then deploy again.
- **Turn the AI off:** empty `chat_worker` in `_data/settings.yml`. The chat keeps its built-in answers.
- **New domain:** add it to `ALLOWED_ORIGINS`, to the Turnstile widget and to `SITE` in `worker.mjs`.

## The PDF report by email
1. https://script.google.com/create (signed in as rajubepari56@gmail.com): paste `mail-script/report-mail.gs`, put a long random key in `KEY`.
2. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Authorize.
3. In the Worker `raju-chat-ai` add two secrets: `MAIL_URL` (the web app address, ends with `/exec`) and `MAIL_KEY` (the same key).
4. Set `report_email: true` in `_data/settings.yml`.
Limits: 5 emails per visitor, 3 per address and 45 in total per day (Gmail allows 100 recipients a day; each report uses 2).
After changing the script: Deploy > Manage deployments > Edit > New version. The address stays the same.

## Contact form leads (`leads.mjs`)
The form posts to `/lead`. The message waits in `LIMITS` until the Google Sheet script (`mail-script/leads-to-sheet.gs`) collects it from `/leads`, then it is deleted. The script and the Worker share the secret `LEADS_KEY` (never in GitHub). If the script has not collected for 40 minutes, the website also sends the message through `form_backup` in `_data/settings.yml`.
