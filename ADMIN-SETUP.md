# Admin setup: leads dashboard and site editor

Both tools need the site deployed **from GitHub**, not by dragging a ZIP. The ZIP still works for the public site, but it cannot run the dashboard or the editor.

> `admin/config.yml` already points to `rajubepari56/raju1`, branch `main`. Change it there if you ever move the website to another repository.

## 1. Deploy from GitHub (one time)
**Keep the address https://rajubepari.netlify.app (best way):**
1. Netlify > open the `rajubepari` project > Project configuration > Build & deploy > Continuous deployment > Repository > Link repository (or Manage repository > Link to a different repository).
2. Choose GitHub, then `rajubepari56/raju1`, branch `main`.
3. Leave the build settings alone. They are read from `netlify.toml`. Then Deploys > Trigger deploy.

**Look at it on a test address first:** Add new project > Import an existing project > GitHub > `rajubepari56/raju1`. The website check only answers the addresses listed in `ALLOWED_ORIGINS` (see `cloudflare/SETUP.md`), and the contact form only accepts the address in `SITE_URL`.

## 2. Leads dashboard at /dashboard/
In Netlify > Site configuration > Environment variables, add:
- `ADMIN_KEY`: a long password you choose. You type it on /dashboard/.
- `NETLIFY_API_TOKEN`: User settings > Applications > Personal access tokens > New token.
- `SITE_ID`: Site configuration > General > Site ID.

Redeploy. Open `/dashboard/`, enter the admin key. You see every contact-form submission, charts, status, your private notes, search and CSV export. Statuses and notes are stored in Netlify Blobs.
The form must be detected first: Forms > Enable form detection, then redeploy.

## 3. Site editor at /admin/
1. GitHub > Settings > Developer settings > OAuth Apps > New. Homepage: your site URL. Callback URL: `https://api.netlify.com/auth/done`.
2. Netlify > Site configuration > Access & security > OAuth > Install provider > GitHub, paste Client ID and Secret.
3. Open `/admin/`, log in with GitHub. You can edit blog posts, contact details, tracking IDs, hero bars, social links, reviews, case studies and snapshots. Each save commits to GitHub and Netlify rebuilds in about a minute.

Rules: quote reviews exactly, use real numbers only, no client names, no Google Partner claim unless true.

## 4. Visitor activity (Dashboard > Visitor activity)
The site counts visits and clicks anonymously through `/api/track` and shows them in `/dashboard/`: page views, visits, WhatsApp / email / booking clicks, enquiries, top pages, where visitors came from, countries, devices and campaign sources. It stores only daily totals (no cookies, IP addresses or visitor IDs) and skips visitors who send Do Not Track. Update the privacy policy wording if you want to mention it, and have it checked.
It needs the same Git-connected deploy as the rest of this guide. On a ZIP deploy the counters do nothing, and the tab shows an error.

### No GitHub? Deploy functions with the Netlify CLI instead
1. Install Node.js, then run `npm install -g netlify-cli` and `npm install` in the project folder.
2. Run `netlify login`, then `netlify link` and choose your site.
3. Run `netlify deploy --build --prod`. This builds the site and uploads the functions.
4. Add the environment variables (`ADMIN_KEY` is enough for the dashboard) in Netlify and redeploy.
