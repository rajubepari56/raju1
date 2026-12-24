// Gets the finished website in _site/ ready for GitHub Pages. Runs after scripts/build.sh.
// GitHub Pages only shows files, so the parts that need Netlify (/admin/, /dashboard/, visitor counting) are left out,
// and the contact form uses form_endpoint in _data/settings.yml (or hands the message to WhatsApp or email).
import { readdir, readFile, writeFile, rm, mkdir } from "node:fs/promises";
import { join, extname } from "node:path";

const [owner, repo] = (process.env.GITHUB_REPOSITORY || "rajubepari56/raju1").split("/");
const home = `${owner}.github.io`.toLowerCase(), root = repo.toLowerCase() === home;
const domain = process.env.PAGES_DOMAIN || "";                       // your own domain, if you ever add one
const base = domain || root ? "" : "/" + repo;
const url = domain ? "https://" + domain : "https://" + home + base;
const OLD = /^url:\s*"?([^"\s]+)/m.exec(await readFile("_config.yml", "utf8"))[1];

for (const d of ["admin", "dashboard", "_redirects", ".htaccess", "assets/js/activity.js"]) await rm(join("_site", d), { recursive: true, force: true });

let n = 0;
for (const f of await readdir("_site", { recursive: true })) {
  const p = join("_site", f), ext = extname(f);
  if (![".html", ".xml", ".txt", ".js", ".json"].includes(ext)) continue;
  let t = await readFile(p, "utf8");
  if (ext === ".html") {
    t = t.replace(/\s*<script src="\/assets\/js\/activity\.js"[^>]*><\/script>/g, "")
      .replace(/(?:<li>)?<a [^>]*href="\/(?:dashboard|admin)\/"[^>]*>[^<]*<\/a>(?:<\/li>)?/g, "")
      .replace(/Your enquiry is processed by my hosting provider \(Netlify\)[^.]*\./, "When you send the contact form, my server at Cloudflare holds your message until it reaches my private list of enquiries in Google Sheets, usually within minutes and never for more than 90 days. I also get it by email, sometimes through a form delivery service (FormSubmit). You get one automatic reply. The pages are hosted by GitHub Pages.")
      .replace(/(<form\b[^>]*id="contact-form")/, '$1 data-static="1"')
      .replace(/\b(href|src|action|data-[a-z-]+|poster)="\/(?!\/)/g, `$1="${base}/`)
      .replace(/\bsrcset="([^"]*)"/g, (m, s) => `srcset="${s.replace(/(^|,\s*)\/(?!\/)/g, `$1${base}/`)}"`);
  }
  if (ext === ".js" && !f.endsWith("raju-chat.js")) t = t.replace(/(["'`])\/(contact|thank-you|tracking-checker|services|insights|results)\//g, `$1${base}/$2/`);
  t = t.split(OLD).join(url);
  if (f.endsWith("raju-chat.js")) { const h = new URL(url).hostname; t = t.replace(/rajubepari\.netlify\.app/g, h).replace(/rajubepari\\\.netlify\\\.app/g, h.replace(/\./g, "\\.")); }   // the chat only trusts links to this website
  await writeFile(p, t); n++;
}
for (const line of (await readFile("_redirects", "utf8")).split("\n")) {
  const [from, to] = line.trim().split(/\s+/); if (!from || !to || !from.endsWith("/")) continue;
  await mkdir(join("_site", from), { recursive: true });
  await writeFile(join("_site", from, "index.html"), `<!doctype html><meta charset="utf-8"><title>Moved</title><link rel="canonical" href="${url}${to}"><meta http-equiv="refresh" content="0;url=${base}${to}"><a href="${base}${to}">This page moved here</a>`);
}
await writeFile("_site/.nojekyll", "");
if (domain) await writeFile("_site/CNAME", domain + "\n");
console.log(`GitHub Pages copy ready for ${url}/ (${n} files)`);
