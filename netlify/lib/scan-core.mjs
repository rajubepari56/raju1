// The free website check, without anything that belongs to one host. Used by netlify/functions/scan.mjs and cloudflare/src/worker.mjs.
// get(url, maxBytes, maxRedirects, ms, stopAt) must return { status, url, text } and refuse anything that is not a public website.
// stopAt: text after which the rest of the file is not needed (Google's containers end with 300 KB of library code).
import { analyze, nextPages } from "./analyze.mjs";
const uniq = (a) => [...new Set(a)];

/* Keeps only what the report looks at (scripts, forms, links and frames). Pages are often 90% other things, and Cloudflare's free plan
   gives each request very little computing time. */
export function slim(html) {
  const low = html.toLowerCase(), out = [];
  const blocks = (tag, max) => {
    for (let i = low.indexOf("<" + tag); i >= 0;) {
      let end = low.indexOf("</" + tag, i); if (end < 0) end = low.length;
      const head = low.slice(i, i + 200);
      if (!(tag === "script" && /ld\+json|text\/template|speculationrules/.test(head))) out.push(html.slice(i, Math.min(end + tag.length + 3, i + max)));
      i = low.indexOf("<" + tag, end);
    }
  };
  const single = (tag, max) => {
    let n = 0;
    for (let i = low.indexOf(tag); i >= 0 && n < max; n++) { const end = low.indexOf(">", i); if (end < 0) break; if (end - i < 3000) out.push(html.slice(i, end + 1)); i = low.indexOf(tag, end); }
  };
  blocks("script", 120000); blocks("form", 20000);
  single("<a ", 700); single("<iframe", 30); single("<link", 80); single("<img", 12); single("<div data-url", 10); single('<div class="calendly', 5);
  return out.join("\n");
}

/* What a visitor sees on the home page, used to compare a website with its competitors. One word at a time through plain text, because that costs
   almost no computing time. slimmed: the same page after slim(), enough to find a chat tool. */
export function pageFacts(raw, slimmed = raw) {
  const low = raw.slice(0, 5e5).toLowerCase();
  const near = (word, after, re) => { for (let i = low.indexOf(word), n = 0; i >= 0 && n < 400; i = low.indexOf(word, i + 1), n++) if (re.test(low.slice(Math.max(0, i - 24), i + after))) return true; return false; };
  return {
    reviews: near("testimonial", 12, /testimonials?/) || near("review", 24, /google reviews?|star reviews?|reviews from|client reviews|customer reviews|"review"|aggregate/) || near("trust", 10, /trustpilot|trustindex/) || near("elfsight", 8, /elfsight/) || near("s say", 6, /(client|customer)s say/),
    offer: near("free ", 24, /free (quote|estimate|consult|inspection|call|case review|trial|shipping|delivery|returns|audit|demo)/),
    chat: /tawk\.to|intercom(?:cdn|\.io)|crisp\.chat|livechatinc|tidio|js\.driftt|zdassets|wa\.me\/|api\.whatsapp/.test(slimmed),
    desc: (raw.slice(0, 60000).match(/<meta[^>]{10,700}>/gi) || []).some((t) => /name=["']?description/i.test(t) && /content=["'][^"']{20,}/i.test(t)),
  };
}

export async function runScan({ input, type, get }) {
  input = String(input || "").trim().slice(0, 300);
  if (!input) return { status: 400, body: { error: "Enter your website address." } };
  if (!/^https?:\/\//i.test(input)) input = "https://" + input;
  let page;
  try { new URL(input); page = await get(input, 8e5, 4, 4500); } catch (e) {
    const m = String(e.message || "");
    return { status: 422, body: { error: /not a public|Only|Enter a full|redirect/.test(m) ? m : "I could not open that website. Check the address and try again." } };
  }

  const size = page.text.length, start = page.text.slice(0, 8000);
  const raw = page.text;
  page.text = slim(raw);
  const facts = pageFacts(raw, page.text);

  /* everything else is read at the same time, with short limits, so the report stays fast */
  const soft = (url) => get(url, 4e5, 2, 2400).then((r) => (r.status < 400 ? { url: r.url, text: slim(r.text) } : null)).catch(() => null);
  const google = (id, path) => get(`https://www.googletagmanager.com/${path}?id=${id}`, 1.2e6, 0, 2400, '"runtime":')
    .then((r) => ({ id, ok: r.status === 200, js: r.text })).catch(() => null);            // no answer in time = the report says nothing about it
  const gtmIds = uniq(page.text.match(/\bGTM-[A-Z0-9]{5,9}\b/g) || []).slice(0, 2);
  const [more, gtm] = await Promise.all([
    Promise.all(nextPages(page.text, page.url, type).map(soft)).then((a) => a.filter(Boolean)),
    Promise.all(gtmIds.map((id) => google(id, "gtm.js"))).then((a) => a.filter(Boolean)),
  ]);
  const gaIds = uniq((page.text + gtm.map((g) => g.js).join("")).match(/\bG-[A-Z0-9]{8,12}\b/g) || []).slice(0, 2);
  const gtag = (await Promise.all(gaIds.map((id) => google(id, "gtag/js")))).filter(Boolean);

  const report = analyze({ type, url: page.url, status: page.status, size, start, pages: [{ url: page.url, html: page.text }, ...more.map((p) => ({ url: p.url, html: p.text }))], gtm, gtag });
  const missing = report.checks.filter((c) => c.status !== "ok"), when = new Date().toISOString();
  return {
    status: 200, body: { ok: true, page: page.url, siteType: type, ...report, facts: { ...report.ways, ...facts } },
    log: {
      created_at: when, url: page.url.slice(0, 300), host: new URL(page.url).hostname, type, platform: report.platform, score: report.score,
      tags_found: report.tools.length, events_found: report.counted, events_total: report.found, issues: missing.length,
      status: report.blocked ? "incomplete" : "ok",
      summary: { tags: report.tools.map((t) => t.name + (t.detail ? ` (${t.detail})` : "")), events_missing: missing.map((c) => c.id), issues: missing.map((c) => c.title) },
    },
  };
}
