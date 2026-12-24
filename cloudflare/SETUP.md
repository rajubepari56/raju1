# Website check on Cloudflare (free plan)

The check behind https://rajubepari.netlify.app/tracking-checker/ can run on Cloudflare. Then it works wherever the website itself is hosted.

**This is already done (24 December 2026).** The Worker is live at https://website-check.rajubepari.workers.dev and `check_api` in `_data/settings.yml` points to it. Cloudflare only does the check. The website itself is hosted somewhere else.

When the website gets a new address, do step 2 again with that address. The other steps are here in case you ever need to start over.

## 1. Make the Worker
1. Open your Cloudflare dashboard > **Workers & Pages** > **Create** > **Create Worker**.
2. Name it `website-check` and press **Deploy**.
3. Press **Edit code**, delete everything, paste the whole file `cloudflare/website-check.js`, and press **Deploy**.

## 2. Allow your website
Worker > **Settings** > **Variables and Secrets** > **Add**:
- Name: `ALLOWED_ORIGINS`
- Value: `https://rajubepari.netlify.app,https://rajubepari56.github.io` (add your own domain later, separated by a comma)

Press **Deploy**.

## 3. Connect the website
1. Copy the Worker address. It looks like `https://website-check.YOUR-NAME.workers.dev`.
2. Open `_data/settings.yml`, put it in `check_api:`, and build the website again.

## 4. Test
Open the Worker address in a browser. You should see a simple page where you can check any website.
Then open the Tracking checker page on the live website and check a website you know well.

## Good to know
- Every check is written in Worker > **Logs**. The "Site scans" tab in your own dashboard only shows checks that ran on Netlify.
- The free plan gives each check very little computing time. A very heavy website can fail. The visitor then sees "The check is not working right now" and can send you a message.
- To change the check, edit the files in `netlify/lib/`, run `npm test`, then `npm run build:worker`, and paste the new `website-check.js`.
