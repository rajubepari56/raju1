# Raju Bepari: personal-brand website

Jekyll 4 static site (plain HTML, CSS and JavaScript), hosted on Netlify at https://rajubepari.netlify.app.

## Project map
| Path | What it is |
|---|---|
| `index.html`, `services/`, `industries/`, `process/`, `about/`, `contact/`, `insights/`, `privacy-policy/`, `terms/`, `thank-you.html`, `404.html` | Pages |
| `_case_studies/*.md` | One markdown file per case study, published at `/results/<file-name>/` |
| `_posts/*.md` | Insight articles, published at `/blog/<title>/` |
| `_data/settings.yml` | Contact details, tracking IDs, hero numbers, social links |
| `_data/services.yml`, `industries.yml`, `reviews.yml`, `snapshots.yml`, `medium.yml` | Editable content |
| `_layouts/`, `_includes/` | Templates and components |
| `assets/` | CSS, JS and images |
| `netlify/functions/` | `lead` (form), `leads` and `lead-update` (dashboard) |
| `admin/`, `dashboard/` | Content editor (Decap CMS) and leads dashboard. Need a Git-connected deploy. |

## Build
```
npm install                 # installs esbuild (minifier) and @netlify/blobs (functions)
bundle install              # Jekyll
bash scripts/build.sh       # JEKYLL_ENV=production jekyll build + CSS/JS minify and bundle
```
Output goes to `_site/`. Local preview: `bundle exec jekyll serve`.

## Design
One stylesheet (`assets/css/main.css`, colors at the top) and one shared script (`assets/js/main.js`). Keep copy in plain words.

Two photo effects run on the home page (`assets/js/effects.js`), and the photo reveal also runs on the About page:
- **Pass card:** `_includes/id-card.html`
- **Photo reveal:** `_includes/reveal-photo.html`. To use another second photo, replace `assets/images/raju-reveal.webp` with a square photo in the same pose.

They are based on "Portfolio Effects" by Jaman Mahi (MIT). Keep `assets/effects/LICENSE-portfolio-effects.txt` in the project.

Share images: run `python3 scripts/make-share-images.py` after you add a blog post.

## Netlify settings
| Setting | Value |
|---|---|
| Build command | `bash scripts/build.sh` (already in `netlify.toml`) |
| Publish directory | `_site` |
| Ruby | 3.3.6 (set in `netlify.toml`) |
| Functions directory | `netlify/functions` |
| Domain | Currently `rajubepari.netlify.app`. If you add a custom domain, set `url:` in `_config.yml` to it, set `SITE_URL`, then rebuild so canonical URLs, sitemap and schema use the new domain. |

Environment variables: see `.env.example`. Real values go only in Netlify, never in the repo.

## Deploy modes

- **GitHub Pages:** every change on `main` runs `.github/workflows/pages.yml`, which builds the website and saves it to the `gh-pages` branch. One time: repository Settings > Pages > Deploy from a branch > `gh-pages` > `/ (root)` > Save. `/admin/`, `/dashboard/` and visitor counting are left out there, and the contact form opens the finished message in WhatsApp or email. Settings for this copy are in `scripts/github-pages.mjs`. If you rename the repository, the links follow by themselves.
- **ZIP / drag and drop (what you use today):** static pages work. Functions and `/admin/` do not run. The contact form falls back to Netlify Forms.
- **Git-connected deploy:** also enables `/api/lead` (n8n), `/dashboard/` and `/admin/`. See `ADMIN-SETUP.md`.

## Editing content
Most content is data. Settings: `_data/settings.yml`. Case studies: add a file to `_case_studies/`. Everything is also editable at `/admin/` once the Git-connected deploy and GitHub login are set up.

## Search Console
Put the verification code (the `content` value of the Google meta tag) in `_data/settings.yml` as `google_site_verification`, deploy, verify, then **submit https://rajubepari.netlify.app/sitemap.xml** in Search Console.

## More

## Deployment checklist
2. Decide the deploy mode. For n8n delivery use a **Git-connected** Netlify deploy (or the Netlify CLI), because functions do not run on a ZIP deploy.
3. In Netlify > Site configuration > Environment variables set `N8N_WEBHOOK_URL` to your n8n production webhook URL (keep it out of the repo and out of chat history where possible), plus `N8N_WEBHOOK_SECRET` if you add header auth in n8n. Optional: `SITE_URL`, `LEAD_HASH_SALT`. For the dashboard: `ADMIN_KEY`, `NETLIFY_API_TOKEN`, `SITE_ID`.
4. Build an n8n workflow with a Webhook trigger that accepts the lead JSON, and activate it.
5. Deploy. Check https://rajubepari.netlify.app loads, then send one test enquiry (test.person@example.com, message "TEST ONLY") and confirm the sheet row and email.
6. In GTM (container GTM-TZVTKKVM) create the GA4, Google Ads, Meta and consent tags for the dataLayer events the site pushes (generate_lead, whatsapp_click, booking_click and others), test in Preview with the live URL, then publish.
7. Search Console: add the verification code to `_data/settings.yml`, deploy, verify, and submit `https://rajubepari.netlify.app/sitemap.xml`.
9. Run Lighthouse on the live URL.

## AI chat button (`assets/js/raju-chat.js`)
The "Ask me" button on every page. Based on the Claude Duet package, version 1.2, changed on December 24, 2026: new built-in answers and buttons, booking link, new website address.
Typed questions go to the Cloudflare Worker `raju-chat-ai` (`cloudflare/chat/`). If the AI cannot answer, the built-in answers are used.
Before anyone changes the chat elsewhere (for example in Claude Duet, https://claude.ai/duet), give them this file and `cloudflare/chat/worker.mjs`, so the new answers are not lost.

## Free website check (`/tracking-checker/`)
Visitors answer up to seven questions, one on the screen at a time (business, what they sell, if and where they run ads, what bothers them, their website, a competitor). Picking "Something else" opens a writing box. `assets/js/checker.js` checks each website, writes the summary and the main problem, and compares the websites.

- `netlify/lib/analyze.mjs` writes the report. It reads the page, the tags published in Tag Manager (and what makes them fire) and the public Google Analytics settings. Test it with `npm test`.
- `netlify/lib/scan-core.mjs` fetches the home page plus up to two more pages (contact, or product and cart).
- It runs on Netlify (`netlify/functions/scan.mjs`, needs a Git or CLI deploy) or on Cloudflare (`cloudflare/SETUP.md`, works with any hosting). Put the Cloudflare address in `check_api` in `_data/settings.yml`.
- It blocks private addresses, follows only a few redirects and has short time limits.
- The PHP version in `hostinger/` still uses the older, simpler check. The page can show both.

## Motion
Normal computers get all the motion. When a computer has "animation effects" switched off, the site keeps the small movements and leaves out the big ones. "Turn motion off" in the footer stops everything; `?motion=on` after any address turns everything on.

## Client reviews
`_includes/reviews-slider.html` shows every review in `_data/reviews.yml` as a slider on the home page and the results page.

## Built-in chat answers
The buttons, and typed questions while the AI is off or busy, are answered by `assets/js/raju-chat.js` from its own list (`ANSWERS` and `RULES`). To add an answer, write it in `ANSWERS` and add the words people type to `RULES`.

## PDF report
`assets/js/report-pdf.js` turns the finished report into an A4 PDF in the visitor's browser (library and fonts in `assets/pdf/`, loaded only on click). With `report_email: true` visitors give their email first; see `cloudflare/chat/SETUP.md`.
