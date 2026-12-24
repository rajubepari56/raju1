// Turns what the scanner fetched into a plain-English report. No network access here, so it can be tested on saved pages:
//   node scripts/test-analyze.mjs
// Input : { type: "leads"|"store", url, status, pages: [{url, html}], gtm: [{id, ok, js}], gtag: [{id, ok, js}] }
// Output: { score, verdict, headline, checks: [...], tools: [...], ... }

const uniq = (a) => [...new Set(a.filter(Boolean))];
const match = (re, s) => uniq([...String(s).matchAll(re)].map((m) => m[1] ?? m[0]));

/* ---------- 1. Read a published Google container (gtm.js or gtag/js) ---------- */
export function readContainer(js) {
  const start = js.indexOf("var data =");
  if (start < 0) return null;
  const open = js.indexOf("{", js.indexOf('"resource"', start));
  if (open < 0) return null;
  let depth = 0, inStr = false, end = -1;
  for (let i = open; i < js.length; i++) {
    const c = js[i];
    if (inStr) { if (c === "\\") i++; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) { end = i + 1; break; }
  }
  if (end < 0) return null;
  try { return JSON.parse(js.slice(open, end).replace(/\\x([0-9a-f]{2})/gi, "\\u00$1")); } catch { return null; }
}

/* Lists what each published tag does and what makes it fire */
function readTags(res) {
  const macros = res.macros || [], preds = res.predicates || [], fires = new Map();
  for (const rule of res.rules || []) {
    const cond = rule.filter((r) => r[0] === "if").flatMap((r) => r.slice(1));
    for (const part of rule) if (part[0] === "add") for (const t of part.slice(1)) fires.set(t, [...(fires.get(t) || []), cond]);
  }
  const text = (v, d = 0) => {                       // flattens values, following variables a few levels
    if (v == null || d > 4) return "";
    if (Array.isArray(v)) return v[0] === "macro" ? text(macros[v[1]], d + 1) : v.map((x) => text(x, d + 1)).join(" ");
    if (typeof v === "object") return Object.entries(v).filter(([k]) => k !== "tag_id" && k !== "metadata").map(([, x]) => text(x, d + 1)).join(" ");
    return String(v);
  };
  return (res.tags || []).map((t, i) => {
    const fn = String(t.function || "").replace(/^__/, "");
    const conds = fires.get(i) || [];
    return { fn, raw: t, live: fn !== "paused" && conds.length > 0, trigger: conds.flat().map((p) => text(preds[p])).join(" "), body: text(t) };
  });
}

/* ---------- 2. What a visitor can do on the site ---------- */
function readActions(pages) {
  const all = pages.map((p) => p.html).join("\n"), code = all.replace(/<!--[\s\S]*?-->/g, "");
  const forms = [...code.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)].filter(([, attr, inner]) => {
    if (/role=["']search["']|class=["'][^"']*search|action=["'][^"']*(search|\/cart|login|wp-login|password)|name=["'](s|q)["']/i.test(attr + inner.slice(0, 1500))) return false;
    return /type=["']?email|type=["']?tel|<textarea|name=["'][^"']*(email|phone|message|name)/i.test(inner);
  });
  const embeds = match(/(typeform\.com|jotform\.com|hsforms\.(?:net|com)|forms\.gle|docs\.google\.com\/forms|gravityforms|wpforms|wpcf7|ninja-forms|fluentform|formidable|elementor-form|leadconnectorhq\.com|msgsndr\.com)/gi, code);
  return {
    form: forms.length || (embeds.length ? 1 : 0), formTool: embeds[0] || "",
    call: match(/href=["']tel:([^"']+)/gi, code).map((n) => n.replace(/\D/g, "").slice(-10)).filter((n, i, a) => n && a.indexOf(n) === i),
    email: match(/href=["']mailto:([^"'?]+@[^"'?]+)/gi, code),
    whatsapp: /href=["'][^"']*(wa\.me\/|api\.whatsapp\.com|whatsapp:\/\/)/i.test(code),
    booking: ((code.match(/\\?\/\\?\/(?:[\w-]+\.)*(calendly\.com|cal\.com|acuityscheduling\.com|squareup\.com\\?\/appointments|setmore\.com|simplybook\.(?:me|it)|housecallpro\.com|opentable\.(?:com|co\.uk|com\.au)|booksy\.com|fresha\.com|tidycal\.com)(?=[\\\/"'?])/i) || [])[1] || "").replace(/\\/g, ""),
  };
}

/* ---------- 3. The report ---------- */
const ALIAS = {
  form: /(^|[_\W])(generate_lead|lead|leads|form[_ ]?(submit\w*|submission|success|sent|complete\w*)|submit[_ ]?form|contact[_ ]?(form|us|submit)|quote|estimate|enquiry|inquiry|request|wpforms\w*|cf7\w*|gravity\w*|ninja\w*|thank[_ ]?you)([_\W]|$)/i,
  call: /(^|[_\W])(phone|call|calls|tel|click[_ ]?to[_ ]?call)([_\W]|$)/i,
  email: /(^|[_\W])(e?mail|mailto)([_\W]|$)/i,
  whatsapp: /whats ?app|(^|_)wa_click|wa\.me/i,
  booking: /book|schedul|appointment|calendly|reserv/i,
};
const TRIGGER = { form: /gtm\.formSubmit|\bform|[_ -]form/i, call: /tel:/i, email: /mailto:/i, whatsapp: /wa\.me|whatsapp/i, booking: /calendly|book|schedul|appointment/i };
const META = { form: ["Lead", "SubmitApplication", "CompleteRegistration"], call: ["Contact"], email: ["Contact"], whatsapp: ["Contact"], booking: ["Schedule"] };
const STORE = [["view_item", "ViewContent", "product_viewed"], ["add_to_cart", "AddToCart", "product_added_to_cart"], ["begin_checkout", "InitiateCheckout", "checkout_started"], ["purchase", "Purchase", "checkout_completed"]];

export function analyze(input) {
  const { type, pages, gtm, gtag } = input, home = pages[0] || { html: "" };
  const html = pages.map((p) => p.html).join("\n"), flat = html.replace(/\\+(["'/])/g, "$1");   // un-escapes JSON kept inside scripts
  const boxes = gtm.map((g) => ({ ...g, res: g.ok ? readContainer(g.js) : null }));
  const tags = boxes.flatMap((b) => (b.res ? readTags(b.res) : [])), live = tags.filter((t) => t.live);
  const tagText = live.map((t) => t.body).join("\n");
  const seen = html + "\n" + tagText;                                      // only the site and its published tags, never Google's own library code
  const has = (re) => re.test(seen);

  /* accounts */
  const ga4 = uniq([...match(/\bG-[A-Z0-9]{8,12}\b/g, html), ...match(/\bG-[A-Z0-9]{8,12}\b/g, tagText)]);
  const ads = uniq([...match(/\bAW-\d{8,12}\b/g, seen), ...live.filter((t) => t.fn === "awct" || t.fn === "sp").map((t) => (/^\d{8,12}$/.test(t.raw.vtp_conversionId) ? "AW-" + t.raw.vtp_conversionId : ""))]);
  const oldGa = match(/\bUA-\d{4,10}-\d{1,3}\b/g, seen);
  const pixel = uniq([...match(/fbq\(\s*['"]init['"]\s*,\s*['"]?(\d{8,18})/g, seen), ...match(/"pixel_id":"(\d{8,18})"/g, flat)]);
  const metaOn = pixel.length > 0 || has(/connect\.facebook\.net\/[^"'\s]*fbevents\.js/);

  /* counted actions */
  const gEvents = uniq([
    ...live.filter((t) => t.fn === "gaawe").map((t) => (typeof t.raw.vtp_eventName === "string" ? t.raw.vtp_eventName : "")),
    ...match(/gtag\(\s*['"]event['"]\s*,\s*['"]([\w ]{2,40})['"]/g, seen),
  ]);
  const pushed = match(/dataLayer\.push\(\s*\{[^}]*?['"]?event['"]?\s*:\s*['"]([\w. -]{2,40})['"]/g, html);
  const metaEvents = match(/fbq\(\s*['"]track(?:Custom)?['"]\s*,\s*['"](\w{2,40})['"]/g, seen);
  const adsTags = live.filter((t) => t.fn === "awct");
  const adsLabels = uniq([...adsTags.map((t) => (typeof t.raw.vtp_conversionLabel === "string" ? t.raw.vtp_conversionLabel : "set")), ...match(/AW-\d{8,12}\/([\w-]{6,})/g, flat)]);
  const shopEvents = match(/"type":"(\w+)","action_label":"?\[?"?(?:G-|AW-|MC-)/g, flat);                 // Shopify's Google app keeps its set-up in the page
  const shopMeta = /"pixel_type":"facebook_pixel"/.test(flat);
  const custom = live.some((t) => /^cvt_/.test(t.fn));                                                     // community templates: we can see them, not what they send

  /* Google Analytics' own public settings: which actions are marked as important */
  const gaBoxes = gtag.map((g) => (g.ok ? readContainer(g.js) : null)).filter(Boolean), gaTags = gaBoxes.flatMap((r) => r.tags || []);
  const keyEvents = uniq(gaTags.filter((t) => t.function === "__ccd_conversion_marking").flatMap((t) => match(/stringValue\\*"\s*:\s*\\*"([\w ]{2,40})/g, JSON.stringify(t))));
  const autoForms = gaTags.some((t) => t.function === "__ccd_em_form");

  /* cookies */
  const banner = [["Cookiebot", /cookiebot/i], ["OneTrust", /onetrust|optanon/i], ["CookieYes", /cookieyes/i], ["iubenda", /iubenda/i], ["Termly", /termly/i], ["Complianz", /complianz|cmplz/i], ["Usercentrics", /usercentrics/i], ["Shopify", /customer-privacy|consent-tracking-api/i]].find(([, re]) => has(re))?.[0] || "";
  const consent = /gtag\(\s*['"]consent['"]\s*,\s*['"]default['"]/.test(seen) || live.some((t) => /gtm\.init_consent/.test(t.trigger));
  const server = /["']?(?:server_container_url|transport_url)["']?[\s:,"']+(https?:\/\/(?!(?:www\.)?google)[^"'\s]+)/i.test(seen) || /<script[^>]+src=["']https?:\/\/(?!www\.googletagmanager\.com)[^"']+\/(?:gtm|gtag\/js)[^"']*GTM-/i.test(html);
  const platform = [["Shopify", /cdn\.shopify\.com|Shopify\.theme/i], ["WooCommerce", /woocommerce/i], ["Wix", /wixstatic\.com/i], ["Squarespace", /squarespace/i], ["Webflow", /webflow/i], ["WordPress", /wp-content|wp-includes/i], ["BigCommerce", /bigcommerce/i], ["Magento", /Magento|\/static\/version\d/i], ["PrestaShop", /prestashop/i]].find(([, re]) => re.test(home.html))?.[0] || "";

  /* can we trust what we read? */
  const first = input.start ?? home.html.slice(0, 8000), size = input.size ?? home.html.length;
  const blocked = input.status >= 400 ? `Your website answered with an error (${input.status}), so I could not read the page.`
    : /just a moment\.\.\.|cf-chl|attention required|access denied|verify you are human/i.test(first) && size < 60000 ? "Your website showed a security check to my tool instead of the page."
    : size < 1500 ? "Your page sent almost no content. It may load everything later, in a way this tool cannot see." : "";

  const checks = [];
  const add = (id, weight, status, title, text, fix = "") => checks.push({ id, weight, status, title, text, fix });
  const many = (n, one, more) => (n === 1 ? "1 " + one : n + " " + more);
  const q = (list) => list.slice(0, 3).map((x) => `"${x}"`).join(", ");

  /* a. does anything count visitors at all */
  const dead = boxes.filter((b) => !b.ok), empty = boxes.filter((b) => b.res && !(b.res.tags || []).length);
  if (dead.length) add("gtm", 15, "bad", "Your Tag Manager does not load", `${dead[0].id} is on your page, but Google does not return it. Nothing inside it can work.`, "Publish the container in Tag Manager, or replace the ID with the right one.");
  else if (empty.length) add("gtm", 15, "bad", "Your Tag Manager is empty", `${empty[0].id} is on your page, but there is nothing published inside it. It counts nothing today.`, "Add your Google Analytics and lead counting inside it, then press Publish.");
  if (ga4.length) add("analytics", 15, "ok", "Google Analytics is on your website", `I found ${ga4.slice(0, 2).join(" and ")}. It counts your visitors.`);
  else if (oldGa.length) add("analytics", 15, "bad", "Your Google Analytics is the old version", `${oldGa[0]} stopped collecting data in 2023. You have no visitor numbers from it.`, "Set up Google Analytics 4 and connect it to your website.");
  else add("analytics", 15, "bad", "I found no Google Analytics", "Without it, you cannot see how many people visit or where they come from. If yours runs from a private server, I cannot see it.", "Set up Google Analytics 4 and connect it to your website.");

  /* b. each way to become a customer, only if the site really has it */
  const act = readActions(pages);
  let found = 0, counted = 0;
  const evidence = (k) => {
    const g = [...gEvents, ...pushed].filter((e) => ALIAS[k].test(e));
    const t = live.filter((x) => ["gaawe", "awct", "html"].includes(x.fn) && TRIGGER[k].test(x.trigger));
    const m = metaEvents.filter((e) => META[k].includes(e));
    return { ok: g.length > 0 || t.length > 0 || m.length > 0, names: uniq([...g, ...t.map((x) => (typeof x.raw.vtp_eventName === "string" ? x.raw.vtp_eventName : "")), ...m]) };
  };
  if (type === "leads") {
    const way = (k, weight, yes, sees, good, badTitle, why, fix) => {
      if (!yes) return; found++;
      const e = evidence(k);
      if (e.ok) { counted++; add(k, weight, "ok", good, `${sees}${e.names.length ? `, counted as ${q(e.names)}.` : " and a tag is set up to count it."}`); }
      else if (k === "form" && autoForms && ga4.length) { add(k, weight, "warn", "Your form is only half counted", `${sees}. Google Analytics tries to notice forms by itself, but nothing tells it that this one is a lead.`, fix); }
      else if (custom) add(k, weight, "warn", badTitle.replace("are not counted", "may not be counted"), `${sees}. Your Tag Manager has custom tags that I cannot read from outside, so this may be counted there.`, fix);
      else add(k, weight, "bad", badTitle, `${sees}, but I found nothing that counts this. ${why}`, fix);
    };
    way("form", 25, act.form > 0, `Your website has ${act.form > 1 ? act.form + " contact forms" : "a contact form"}`, "Your form messages are counted", "Your form messages are not counted", "You cannot tell which ad or page brought each message.", "Count each form only after it is really sent, then use it in Google Ads.");
    way("call", 20, act.call.length > 0, `Your website has ${many(act.call.length, "phone number", "phone numbers")} people can tap`, "Taps on your phone number are counted", "Taps on your phone number are not counted", "If people call you after an ad, that ad gets no credit.", "Count every tap on your phone number.");
    way("booking", 15, !!act.booking, `Your website uses online booking (${act.booking.replace(/\/$/, "")})`, "Your bookings are counted", "Your bookings are not counted", "You cannot see which ad brought a booking.", "Count a booking when it is finished, not when the page opens.");
    way("whatsapp", 10, act.whatsapp, "Your website has a WhatsApp button", "WhatsApp clicks are counted", "WhatsApp clicks are not counted", "Every chat that starts there is missing from your reports.", "Count every click on the WhatsApp button.");
    way("email", 5, act.email.length > 0, "Your website has an email link", "Email clicks are counted", "Email clicks are not counted", "It is a small gap, but easy to close.", "Count every click on your email address.");
    if (!found) add("contact", 25, "warn", "I found no form, phone link or booking", `I looked at ${many(pages.length, "page", "pages")}. If you have one, it may load later or sit on another page.`, "Make sure people can contact you from every page, then count it.");
  } else {
    const label = { view_item: ["Product views", 5], add_to_cart: ["Add to cart", 15], begin_checkout: ["Checkout starts", 15], purchase: ["Sales", 35] };
    const plugin = /gtm4wp|pixelyoursite|google-listings-and-ads|woocommerce-google-analytics|monsterinsights/i.exec(html)?.[0] || "";
    for (const [g, m] of STORE) {
      const [name, weight] = label[g]; found++;
      const google = gEvents.includes(g) || shopEvents.includes(g) || pushed.includes(g) || live.some((t) => t.trigger.includes(g)), meta = metaEvents.includes(m) || shopMeta;
      if (google || meta) { counted++; add(g, weight, "ok", `${name} are counted`.replace("Add to cart are", "Add to cart is"), `I can see this for ${google && meta ? "Google and Meta" : google ? "Google" : "Meta (Facebook and Instagram)"}.${g === "purchase" ? " Only a test order can prove that the amount is right." : ""}`); }
      else if (plugin || custom || platform === "Shopify") add(g, weight, "warn", `I could not confirm that ${name.toLowerCase()} ${g === "add_to_cart" ? "is" : "are"} counted`, `${platform === "Shopify" ? "Shopify can count this in a private area" : `You use ${plugin || "custom tags"}`}, which I cannot read from outside.`, g === "purchase" ? "Place one test order and check that it shows once, with the right amount." : "Test this step once and check that it shows in your reports.");
      else add(g, weight, "bad", `${name} ${g === "add_to_cart" ? "is" : "are"} not counted`, g === "purchase" ? "I found nothing that counts a finished order. Your ads cannot learn who buys." : "I found nothing that counts this step, so you cannot see where shoppers stop.", g === "purchase" ? "Send every finished order with its amount and currency to Google and Meta." : "Count this step in your shop.");
    }
  }

  /* c. do Google and Meta learn from it */
  if (ga4.length && gaBoxes.length && keyEvents.length) {
    const useful = keyEvents.filter((e) => type === "store" || e !== "purchase");
    if (useful.length) add("key", 10, "ok", "Google knows which actions matter to you", `Marked as important in Google Analytics: ${q(useful)}.`);
    else add("key", 10, "bad", "Google does not know what a lead is", "None of your lead actions are marked as important in Google Analytics.", "Mark your form, call and booking actions as key events.");
  }
  if (ads.length) {
    if (adsLabels.length) add("ads", 15, "ok", "Google Ads gets results from your website", `${ads[0]} is connected with ${many(adsLabels.length, "result it can learn from", "results it can learn from")}.`);
    else add("ads", 15, keyEvents.some((e) => type === "store" || e !== "purchase") ? "warn" : "bad", "Google Ads may not see your results", `${ads[0]} is on your website, but I found no result connected to it. It may be learning from clicks only.`, "Connect your real leads or sales to Google Ads as conversions.");
  }
  if (metaOn && type === "leads" && !metaEvents.some((e) => e !== "PageView")) add("meta", 10, "warn", "Facebook and Instagram ads see visits only", "The Meta Pixel is on your website, but it does not report any lead.", "Send a Lead to Meta when a form is really sent.");

  /* d. problems that make numbers wrong */
  const hard = match(/googletagmanager\.com\/gtag\/js\?id=(G-[A-Z0-9]+)/g, html), twice = hard.find((id) => live.some((t) => ["googtag", "gaawc"].includes(t.fn) && t.body.includes(id)));
  if (twice) add("double", 15, "bad", "Your visitors may be counted twice", `${twice} is on your website two times: in the page and inside Tag Manager.`, "Keep it in one place only.");
  else if (ga4.length > 1) add("double", 10, "warn", "More than one Google Analytics", `I found ${ga4.slice(0, 3).join(", ")}. Sometimes that is planned, but often it means an old one was left behind.`, "Check which one you use and remove the rest.");
  if (ads.length || metaOn) {
    if (consent) add("consent", 10, "ok", "Your tracking follows the visitor's cookie choice", banner ? `I found the cookie banner ${banner}.` : "I found the cookie choice settings.");
    else if (banner) add("consent", 10, "warn", "Your cookie banner may not control your tracking", `I found ${banner}, but no sign that Google follows the visitor's choice.`, "Connect the banner to Google's consent settings.");
    else add("consent", 10, "warn", "No cookie choice for ad tracking", "If people from Europe or the UK visit you, Google can limit what your ads learn from them.", "Add a cookie banner that is connected to Google's consent settings.");
  }

  const pts = { ok: 1, warn: 0.5, bad: 0 }, total = checks.reduce((n, c) => n + c.weight, 0);
  const score = blocked || !total ? null : Math.round((checks.reduce((n, c) => n + c.weight * pts[c.status], 0) / total) * 100);
  const order = { bad: 0, warn: 1, ok: 2 };
  checks.sort((a, b) => order[a.status] - order[b.status] || b.weight - a.weight);
  const unsure = checks.some((c) => c.status === "warn" && (type === "store" ? STORE.some(([g]) => g === c.id) : c.id in ALIAS));
  const be = (n) => (n === 1 ? "is" : "are");
  const lead = type === "store" ? "There are 4 steps to a sale. " : found === 1 ? "Customers can reach you in 1 way. " : `Customers can reach you in ${found} ways. `;
  const headline = blocked ? "I could not read your website properly." : !found ? "I found no way to contact you."
    : lead + (counted === found ? (found === 1 ? "It is counted." : "All of them are counted.")
      : unsure ? (counted ? `I could confirm that ${counted} ${be(counted)} counted.` : "I could not confirm that any of them are counted.")
      : found === 1 ? "It is not counted." : counted ? `Only ${counted} ${be(counted)} counted.` : "None of them are counted.");
  const tool = (name, on, detail = "") => on && { name, detail };
  return {
    score, headline,
    blocked, platform, checks: blocked ? [] : checks.map(({ weight, ...c }) => c), counted, found, keyEvents,
    ways: { form: act.form > 0, call: act.call.length > 0, booking: !!act.booking, whatsapp: act.whatsapp },
    pages: pages.map((p) => p.url), events: gEvents.slice(0, 12), metaEvents,
    tools: [
      tool("Google Tag Manager", gtm.length, gtm.map((g) => g.id).join(", ")), tool("Google Analytics", ga4.length, ga4.join(", ")), tool("Google Ads", ads.length, ads.join(", ")),
      tool("Meta Pixel", metaOn, pixel.join(", ")), tool("TikTok Pixel", has(/analytics\.tiktok\.com|ttq\.load/)), tool("LinkedIn", has(/snap\.licdn\.com|_linkedin_partner_id/)),
      tool("Microsoft Ads", has(/bat\.bing\.com/) || live.some((t) => t.fn === "baut")), tool("Microsoft Clarity", has(/clarity\.ms/)), tool("Hotjar", has(/static\.hotjar\.com|hjid/) || live.some((t) => t.fn === "hjtc")),
      tool("ChatGPT Ads", has(/bzrcdn\.openai\.com|oaiq\(/)), tool("Server-side tracking", server), tool("Cookie banner", banner, banner),
    ].filter(Boolean),
  };
}

/* Which other pages are worth reading: the contact page for leads, a product and the cart for shops */
export function nextPages(html, base, type) {
  const here = new URL(base), out = [];
  const want = type === "store" ? [/\/products?\/[^/]+/i, /\/(cart|basket)\b/i] : [/contact|kontakt|get-in-touch/i, /quote|estimate|book|appointment|schedule|consult/i];
  const links = match(/<a\b[^>]*href=["']([^"'#]+)/gi, html).map((h) => { try { return new URL(h, here); } catch { return null; } })
    .filter((u) => u && /^https?:$/.test(u.protocol) && u.hostname.replace(/^www\./, "") === here.hostname.replace(/^www\./, "") && !/\.(pdf|jpe?g|png|webp|zip)$/i.test(u.pathname) && u.pathname !== here.pathname);
  for (const re of want) { const u = links.find((l) => re.test(l.pathname) && !out.includes(l.href)); if (u) out.push(u.href); }
  return out;
}
