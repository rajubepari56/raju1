# Chat AI (Cloudflare Worker `raju-chat-ai`)

Address: https://raju-chat-ai.rajubepari.workers.dev (add `/health` to see if everything is set)

- **AI:** Cloudflare Workers AI, model `@cf/google/gemma-4-26b-a4b-it`. No key needed. The free plan gives 10,000 units ("neurons") a day; one question uses about 18.
- **Limits:** 15 questions per visit, 20 per person per day, 250 for everyone per day. Change them with the text variables `MESSAGES_PER_SESSION`, `DAILY_LIMIT_PER_IP`, `DAILY_LIMIT_TOTAL`.
- **Bindings:** `AI`, `LIMITS` (KV `raju-chat-limits`), secrets `TURNSTILE_SECRET` and `SESSION_SECRET`, text `ALLOWED_ORIGINS`.
- **Human check:** Turnstile widget "Raju chat". Its public site key is `chat_turnstile` in `_data/settings.yml`.
- **Facts:** `SITE_FACTS` in `worker.mjs`. The AI knows only this about Raju. Update it when a service, case study or time on the website changes, then deploy again.
- **Turn the AI off:** empty `chat_worker` in `_data/settings.yml`. The chat keeps its built-in answers.
- **New domain:** add it to `ALLOWED_ORIGINS`, to the Turnstile widget and to `SITE` in `worker.mjs`.
