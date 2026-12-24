// netlify/lib/analyze.mjs
var uniq = (a) => [...new Set(a.filter(Boolean))];
var match = (re, s) => uniq([...String(s).matchAll(re)].map((m) => m[1] ?? m[0]));
function readContainer(js) {
  const start = js.indexOf("var data =");
  if (start < 0) return null;
  const open = js.indexOf("{", js.indexOf('"resource"', start));
  if (open < 0) return null;
  let depth = 0, inStr = false, end = -1;
  for (let i = open; i < js.length; i++) {
    const c = js[i];
    if (inStr) {
      if (c === "\\") i++;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) {
      end = i + 1;
      break;
    }
  }
  if (end < 0) return null;
  try {
    return JSON.parse(js.slice(open, end).replace(/\\x([0-9a-f]{2})/gi, "\\u00$1"));
  } catch {
    return null;
  }
}
function readTags(res) {
  const macros = res.macros || [], preds = res.predicates || [], fires = /* @__PURE__ */ new Map();
  for (const rule of res.rules || []) {
    const cond = rule.filter((r) => r[0] === "if").flatMap((r) => r.slice(1));
    for (const part of rule) if (part[0] === "add") for (const t of part.slice(1)) fires.set(t, [...fires.get(t) || [], cond]);
  }
  const text = (v, d = 0) => {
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
function readActions(pages) {
  const all = pages.map((p) => p.html).join("\n"), code = all.replace(/<!--[\s\S]*?-->/g, "");
  const forms = [...code.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)].filter(([, attr, inner]) => {
    if (/role=["']search["']|class=["'][^"']*search|action=["'][^"']*(search|\/cart|login|wp-login|password)|name=["'](s|q)["']/i.test(attr + inner.slice(0, 1500))) return false;
    return /type=["']?email|type=["']?tel|<textarea|name=["'][^"']*(email|phone|message|name)/i.test(inner);
  });
  const embeds = match(/(typeform\.com|jotform\.com|hsforms\.(?:net|com)|forms\.gle|docs\.google\.com\/forms|gravityforms|wpforms|wpcf7|ninja-forms|fluentform|formidable|elementor-form|leadconnectorhq\.com|msgsndr\.com)/gi, code);
  return {
    form: forms.length || (embeds.length ? 1 : 0),
    formTool: embeds[0] || "",
    call: match(/href=["']tel:([^"']+)/gi, code).map((n) => n.replace(/\D/g, "").slice(-10)).filter((n, i, a) => n && a.indexOf(n) === i),
    email: match(/href=["']mailto:([^"'?]+@[^"'?]+)/gi, code),
    whatsapp: /href=["'][^"']*(wa\.me\/|api\.whatsapp\.com|whatsapp:\/\/)/i.test(code),
    booking: ((code.match(/\\?\/\\?\/(?:[\w-]+\.)*(calendly\.com|cal\.com|acuityscheduling\.com|squareup\.com\\?\/appointments|setmore\.com|simplybook\.(?:me|it)|housecallpro\.com|opentable\.(?:com|co\.uk|com\.au)|booksy\.com|fresha\.com|tidycal\.com)(?=[\\\/"'?])/i) || [])[1] || "").replace(/\\/g, "")
  };
}
var ALIAS = {
  form: /(^|[_\W])(generate_lead|lead|leads|form[_ ]?(submit\w*|submission|success|sent|complete\w*)|submit[_ ]?form|contact[_ ]?(form|us|submit)|quote|estimate|enquiry|inquiry|request|wpforms\w*|cf7\w*|gravity\w*|ninja\w*|thank[_ ]?you)([_\W]|$)/i,
  call: /(^|[_\W])(phone|call|calls|tel|click[_ ]?to[_ ]?call)([_\W]|$)/i,
  email: /(^|[_\W])(e?mail|mailto)([_\W]|$)/i,
  whatsapp: /whats ?app|(^|_)wa_click|wa\.me/i,
  booking: /book|schedul|appointment|calendly|reserv/i
};
var TRIGGER = { form: /gtm\.formSubmit|\bform|[_ -]form/i, call: /tel:/i, email: /mailto:/i, whatsapp: /wa\.me|whatsapp/i, booking: /calendly|book|schedul|appointment/i };
var META = { form: ["Lead", "SubmitApplication", "CompleteRegistration"], call: ["Contact"], email: ["Contact"], whatsapp: ["Contact"], booking: ["Schedule"] };
var STORE = [["view_item", "ViewContent", "product_viewed"], ["add_to_cart", "AddToCart", "product_added_to_cart"], ["begin_checkout", "InitiateCheckout", "checkout_started"], ["purchase", "Purchase", "checkout_completed"]];
function analyze(input) {
  const { type, pages, gtm, gtag } = input, home = pages[0] || { html: "" };
  const html = pages.map((p) => p.html).join("\n"), flat = html.replace(/\\+(["'/])/g, "$1");
  const boxes = gtm.map((g) => ({ ...g, res: g.ok ? readContainer(g.js) : null }));
  const tags = boxes.flatMap((b) => b.res ? readTags(b.res) : []), live = tags.filter((t) => t.live);
  const tagText = live.map((t) => t.body).join("\n");
  const seen2 = html + "\n" + tagText;
  const has = (re) => re.test(seen2);
  const ga4 = uniq([...match(/\bG-[A-Z0-9]{8,12}\b/g, html), ...match(/\bG-[A-Z0-9]{8,12}\b/g, tagText)]);
  const ads = uniq([...match(/\bAW-\d{8,12}\b/g, seen2), ...live.filter((t) => t.fn === "awct" || t.fn === "sp").map((t) => /^\d{8,12}$/.test(t.raw.vtp_conversionId) ? "AW-" + t.raw.vtp_conversionId : "")]);
  const oldGa = match(/\bUA-\d{4,10}-\d{1,3}\b/g, seen2);
  const pixel = uniq([...match(/fbq\(\s*['"]init['"]\s*,\s*['"]?(\d{8,18})/g, seen2), ...match(/"pixel_id":"(\d{8,18})"/g, flat)]);
  const metaOn = pixel.length > 0 || has(/connect\.facebook\.net\/[^"'\s]*fbevents\.js/);
  const gEvents = uniq([
    ...live.filter((t) => t.fn === "gaawe").map((t) => typeof t.raw.vtp_eventName === "string" ? t.raw.vtp_eventName : ""),
    ...match(/gtag\(\s*['"]event['"]\s*,\s*['"]([\w ]{2,40})['"]/g, seen2)
  ]);
  const pushed = match(/dataLayer\.push\(\s*\{[^}]*?['"]?event['"]?\s*:\s*['"]([\w. -]{2,40})['"]/g, html);
  const metaEvents = match(/fbq\(\s*['"]track(?:Custom)?['"]\s*,\s*['"](\w{2,40})['"]/g, seen2);
  const adsTags = live.filter((t) => t.fn === "awct");
  const adsLabels = uniq([...adsTags.map((t) => typeof t.raw.vtp_conversionLabel === "string" ? t.raw.vtp_conversionLabel : "set"), ...match(/AW-\d{8,12}\/([\w-]{6,})/g, flat)]);
  const shopEvents = match(/"type":"(\w+)","action_label":"?\[?"?(?:G-|AW-|MC-)/g, flat);
  const shopMeta = /"pixel_type":"facebook_pixel"/.test(flat);
  const custom = live.some((t) => /^cvt_/.test(t.fn));
  const gaBoxes = gtag.map((g) => g.ok ? readContainer(g.js) : null).filter(Boolean), gaTags = gaBoxes.flatMap((r) => r.tags || []);
  const keyEvents = uniq(gaTags.filter((t) => t.function === "__ccd_conversion_marking").flatMap((t) => match(/stringValue\\*"\s*:\s*\\*"([\w ]{2,40})/g, JSON.stringify(t))));
  const autoForms = gaTags.some((t) => t.function === "__ccd_em_form");
  const banner = [["Cookiebot", /cookiebot/i], ["OneTrust", /onetrust|optanon/i], ["CookieYes", /cookieyes/i], ["iubenda", /iubenda/i], ["Termly", /termly/i], ["Complianz", /complianz|cmplz/i], ["Usercentrics", /usercentrics/i], ["Shopify", /customer-privacy|consent-tracking-api/i]].find(([, re]) => has(re))?.[0] || "";
  const consent = /gtag\(\s*['"]consent['"]\s*,\s*['"]default['"]/.test(seen2) || live.some((t) => /gtm\.init_consent/.test(t.trigger));
  const server = /["']?(?:server_container_url|transport_url)["']?[\s:,"']+(https?:\/\/(?!(?:www\.)?google)[^"'\s]+)/i.test(seen2) || /<script[^>]+src=["']https?:\/\/(?!www\.googletagmanager\.com)[^"']+\/(?:gtm|gtag\/js)[^"']*GTM-/i.test(html);
  const platform = [["Shopify", /cdn\.shopify\.com|Shopify\.theme/i], ["WooCommerce", /woocommerce/i], ["Wix", /wixstatic\.com/i], ["Squarespace", /squarespace/i], ["Webflow", /webflow/i], ["WordPress", /wp-content|wp-includes/i], ["BigCommerce", /bigcommerce/i], ["Magento", /Magento|\/static\/version\d/i], ["PrestaShop", /prestashop/i]].find(([, re]) => re.test(home.html))?.[0] || "";
  const first = input.start ?? home.html.slice(0, 8e3), size = input.size ?? home.html.length;
  const blocked = input.status >= 400 ? `Your website answered with an error (${input.status}), so I could not read the page.` : /just a moment\.\.\.|cf-chl|attention required|access denied|verify you are human/i.test(first) && size < 6e4 ? "Your website showed a security check to my tool instead of the page." : size < 1500 ? "Your page sent almost no content. It may load everything later, in a way this tool cannot see." : "";
  const checks = [];
  const add = (id, weight, status, title, text, fix = "") => checks.push({ id, weight, status, title, text, fix });
  const many = (n, one, more) => n === 1 ? "1 " + one : n + " " + more;
  const q = (list) => list.slice(0, 3).map((x) => `"${x}"`).join(", ");
  const dead = boxes.filter((b) => !b.ok), empty = boxes.filter((b) => b.res && !(b.res.tags || []).length);
  if (dead.length) add("gtm", 15, "bad", "Your Tag Manager does not load", `${dead[0].id} is on your page, but Google does not return it. Nothing inside it can work.`, "Publish the container in Tag Manager, or replace the ID with the right one.");
  else if (empty.length) add("gtm", 15, "bad", "Your Tag Manager is empty", `${empty[0].id} is on your page, but there is nothing published inside it. It counts nothing today.`, "Add your Google Analytics and lead counting inside it, then press Publish.");
  if (ga4.length) add("analytics", 15, "ok", "Google Analytics is on your website", `I found ${ga4.slice(0, 2).join(" and ")}. It counts your visitors.`);
  else if (oldGa.length) add("analytics", 15, "bad", "Your Google Analytics is the old version", `${oldGa[0]} stopped collecting data in 2023. You have no visitor numbers from it.`, "Set up Google Analytics 4 and connect it to your website.");
  else add("analytics", 15, "bad", "I found no Google Analytics", "Without it, you cannot see how many people visit or where they come from. If yours runs from a private server, I cannot see it.", "Set up Google Analytics 4 and connect it to your website.");
  const act = readActions(pages);
  let found = 0, counted = 0;
  const evidence = (k) => {
    const g = [...gEvents, ...pushed].filter((e) => ALIAS[k].test(e));
    const t = live.filter((x) => ["gaawe", "awct", "html"].includes(x.fn) && TRIGGER[k].test(x.trigger));
    const m = metaEvents.filter((e) => META[k].includes(e));
    return { ok: g.length > 0 || t.length > 0 || m.length > 0, names: uniq([...g, ...t.map((x) => typeof x.raw.vtp_eventName === "string" ? x.raw.vtp_eventName : ""), ...m]) };
  };
  if (type === "leads") {
    const way = (k, weight, yes, sees, good, badTitle, why, fix) => {
      if (!yes) return;
      found++;
      const e = evidence(k);
      if (e.ok) {
        counted++;
        add(k, weight, "ok", good, `${sees}${e.names.length ? `, counted as ${q(e.names)}.` : " and a tag is set up to count it."}`);
      } else if (k === "form" && autoForms && ga4.length) {
        add(k, weight, "warn", "Your form is only half counted", `${sees}. Google Analytics tries to notice forms by itself, but nothing tells it that this one is a lead.`, fix);
      } else if (custom) add(k, weight, "warn", badTitle.replace("are not counted", "may not be counted"), `${sees}. Your Tag Manager has custom tags that I cannot read from outside, so this may be counted there.`, fix);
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
      const [name, weight] = label[g];
      found++;
      const google = gEvents.includes(g) || shopEvents.includes(g) || pushed.includes(g) || live.some((t) => t.trigger.includes(g)), meta = metaEvents.includes(m) || shopMeta;
      if (google || meta) {
        counted++;
        add(g, weight, "ok", `${name} are counted`.replace("Add to cart are", "Add to cart is"), `I can see this for ${google && meta ? "Google and Meta" : google ? "Google" : "Meta (Facebook and Instagram)"}.${g === "purchase" ? " Only a test order can prove that the amount is right." : ""}`);
      } else if (plugin || custom || platform === "Shopify") add(g, weight, "warn", `I could not confirm that ${name.toLowerCase()} ${g === "add_to_cart" ? "is" : "are"} counted`, `${platform === "Shopify" ? "Shopify can count this in a private area" : `You use ${plugin || "custom tags"}`}, which I cannot read from outside.`, g === "purchase" ? "Place one test order and check that it shows once, with the right amount." : "Test this step once and check that it shows in your reports.");
      else add(g, weight, "bad", `${name} ${g === "add_to_cart" ? "is" : "are"} not counted`, g === "purchase" ? "I found nothing that counts a finished order. Your ads cannot learn who buys." : "I found nothing that counts this step, so you cannot see where shoppers stop.", g === "purchase" ? "Send every finished order with its amount and currency to Google and Meta." : "Count this step in your shop.");
    }
  }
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
  const hard = match(/googletagmanager\.com\/gtag\/js\?id=(G-[A-Z0-9]+)/g, html), twice = hard.find((id) => live.some((t) => ["googtag", "gaawc"].includes(t.fn) && t.body.includes(id)));
  if (twice) add("double", 15, "bad", "Your visitors may be counted twice", `${twice} is on your website two times: in the page and inside Tag Manager.`, "Keep it in one place only.");
  else if (ga4.length > 1) add("double", 10, "warn", "More than one Google Analytics", `I found ${ga4.slice(0, 3).join(", ")}. Sometimes that is planned, but often it means an old one was left behind.`, "Check which one you use and remove the rest.");
  if (ads.length || metaOn) {
    if (consent) add("consent", 10, "ok", "Your tracking follows the visitor's cookie choice", banner ? `I found the cookie banner ${banner}.` : "I found the cookie choice settings.");
    else if (banner) add("consent", 10, "warn", "Your cookie banner may not control your tracking", `I found ${banner}, but no sign that Google follows the visitor's choice.`, "Connect the banner to Google's consent settings.");
    else add("consent", 10, "warn", "No cookie choice for ad tracking", "If people from Europe or the UK visit you, Google can limit what your ads learn from them.", "Add a cookie banner that is connected to Google's consent settings.");
  }
  const pts = { ok: 1, warn: 0.5, bad: 0 }, total = checks.reduce((n, c) => n + c.weight, 0);
  const score = blocked || !total ? null : Math.round(checks.reduce((n, c) => n + c.weight * pts[c.status], 0) / total * 100);
  const order = { bad: 0, warn: 1, ok: 2 };
  checks.sort((a, b) => order[a.status] - order[b.status] || b.weight - a.weight);
  const unsure = checks.some((c) => c.status === "warn" && (type === "store" ? STORE.some(([g]) => g === c.id) : c.id in ALIAS));
  const be = (n) => n === 1 ? "is" : "are";
  const lead = type === "store" ? "There are 4 steps to a sale. " : found === 1 ? "Customers can reach you in 1 way. " : `Customers can reach you in ${found} ways. `;
  const headline = blocked ? "I could not read your website properly." : !found ? "I found no way to contact you." : lead + (counted === found ? found === 1 ? "It is counted." : "All of them are counted." : unsure ? counted ? `I could confirm that ${counted} ${be(counted)} counted.` : "I could not confirm that any of them are counted." : found === 1 ? "It is not counted." : counted ? `Only ${counted} ${be(counted)} counted.` : "None of them are counted.");
  const tool = (name, on, detail = "") => on && { name, detail };
  return {
    score,
    headline,
    blocked,
    platform,
    checks: blocked ? [] : checks.map(({ weight, ...c }) => c),
    counted,
    found,
    keyEvents,
    ways: { form: act.form > 0, call: act.call.length > 0, booking: !!act.booking, whatsapp: act.whatsapp },
    pages: pages.map((p) => p.url),
    events: gEvents.slice(0, 12),
    metaEvents,
    tools: [
      tool("Google Tag Manager", gtm.length, gtm.map((g) => g.id).join(", ")),
      tool("Google Analytics", ga4.length, ga4.join(", ")),
      tool("Google Ads", ads.length, ads.join(", ")),
      tool("Meta Pixel", metaOn, pixel.join(", ")),
      tool("TikTok Pixel", has(/analytics\.tiktok\.com|ttq\.load/)),
      tool("LinkedIn", has(/snap\.licdn\.com|_linkedin_partner_id/)),
      tool("Microsoft Ads", has(/bat\.bing\.com/) || live.some((t) => t.fn === "baut")),
      tool("Microsoft Clarity", has(/clarity\.ms/)),
      tool("Hotjar", has(/static\.hotjar\.com|hjid/) || live.some((t) => t.fn === "hjtc")),
      tool("ChatGPT Ads", has(/bzrcdn\.openai\.com|oaiq\(/)),
      tool("Server-side tracking", server),
      tool("Cookie banner", banner, banner)
    ].filter(Boolean)
  };
}
function nextPages(html, base, type) {
  const here = new URL(base), out = [];
  const want = type === "store" ? [/\/products?\/[^/]+/i, /\/(cart|basket)\b/i] : [/contact|kontakt|get-in-touch/i, /quote|estimate|book|appointment|schedule|consult/i];
  const links = match(/<a\b[^>]*href=["']([^"'#]+)/gi, html).map((h) => {
    try {
      return new URL(h, here);
    } catch {
      return null;
    }
  }).filter((u) => u && /^https?:$/.test(u.protocol) && u.hostname.replace(/^www\./, "") === here.hostname.replace(/^www\./, "") && !/\.(pdf|jpe?g|png|webp|zip)$/i.test(u.pathname) && u.pathname !== here.pathname);
  for (const re of want) {
    const u = links.find((l) => re.test(l.pathname) && !out.includes(l.href));
    if (u) out.push(u.href);
  }
  return out;
}

// netlify/lib/scan-core.mjs
var uniq2 = (a) => [...new Set(a)];
function slim(html) {
  const low = html.toLowerCase(), out = [];
  const blocks = (tag, max) => {
    for (let i = low.indexOf("<" + tag); i >= 0; ) {
      let end = low.indexOf("</" + tag, i);
      if (end < 0) end = low.length;
      const head = low.slice(i, i + 200);
      if (!(tag === "script" && /ld\+json|text\/template|speculationrules/.test(head))) out.push(html.slice(i, Math.min(end + tag.length + 3, i + max)));
      i = low.indexOf("<" + tag, end);
    }
  };
  const single = (tag, max) => {
    let n = 0;
    for (let i = low.indexOf(tag); i >= 0 && n < max; n++) {
      const end = low.indexOf(">", i);
      if (end < 0) break;
      if (end - i < 3e3) out.push(html.slice(i, end + 1));
      i = low.indexOf(tag, end);
    }
  };
  blocks("script", 12e4);
  blocks("form", 2e4);
  single("<a ", 700);
  single("<iframe", 30);
  single("<link", 80);
  single("<img", 12);
  single("<div data-url", 10);
  single('<div class="calendly', 5);
  return out.join("\n");
}
function pageFacts(raw, slimmed = raw) {
  const low = raw.slice(0, 5e5).toLowerCase();
  const near = (word, after, re) => {
    for (let i = low.indexOf(word), n = 0; i >= 0 && n < 400; i = low.indexOf(word, i + 1), n++) if (re.test(low.slice(Math.max(0, i - 24), i + after))) return true;
    return false;
  };
  return {
    reviews: near("testimonial", 12, /testimonials?/) || near("review", 24, /google reviews?|star reviews?|reviews from|client reviews|customer reviews|"review"|aggregate/) || near("trust", 10, /trustpilot|trustindex/) || near("elfsight", 8, /elfsight/) || near("s say", 6, /(client|customer)s say/),
    offer: near("free ", 24, /free (quote|estimate|consult|inspection|call|case review|trial|shipping|delivery|returns|audit|demo)/),
    chat: /tawk\.to|intercom(?:cdn|\.io)|crisp\.chat|livechatinc|tidio|js\.driftt|zdassets|wa\.me\/|api\.whatsapp/.test(slimmed),
    desc: (raw.slice(0, 6e4).match(/<meta[^>]{10,700}>/gi) || []).some((t) => /name=["']?description/i.test(t) && /content=["'][^"']{20,}/i.test(t))
  };
}
async function runScan({ input, type, get: get2 }) {
  input = String(input || "").trim().slice(0, 300);
  if (!input) return { status: 400, body: { error: "Enter your website address." } };
  if (!/^https?:\/\//i.test(input)) input = "https://" + input;
  let page;
  try {
    new URL(input);
    page = await get2(input, 8e5, 4, 4500);
  } catch (e) {
    const m = String(e.message || "");
    return { status: 422, body: { error: /not a public|Only|Enter a full|redirect/.test(m) ? m : "I could not open that website. Check the address and try again." } };
  }
  const size = page.text.length, start = page.text.slice(0, 8e3);
  const raw = page.text;
  page.text = slim(raw);
  const facts = pageFacts(raw, page.text);
  const soft = (url) => get2(url, 4e5, 2, 2400).then((r) => r.status < 400 ? { url: r.url, text: slim(r.text) } : null).catch(() => null);
  const google = (id, path) => get2(`https://www.googletagmanager.com/${path}?id=${id}`, 12e5, 0, 2400, '"runtime":').then((r) => ({ id, ok: r.status === 200, js: r.text })).catch(() => null);
  const gtmIds = uniq2(page.text.match(/\bGTM-[A-Z0-9]{5,9}\b/g) || []).slice(0, 2);
  const [more, gtm] = await Promise.all([
    Promise.all(nextPages(page.text, page.url, type).map(soft)).then((a) => a.filter(Boolean)),
    Promise.all(gtmIds.map((id) => google(id, "gtm.js"))).then((a) => a.filter(Boolean))
  ]);
  const gaIds = uniq2((page.text + gtm.map((g) => g.js).join("")).match(/\bG-[A-Z0-9]{8,12}\b/g) || []).slice(0, 2);
  const gtag = (await Promise.all(gaIds.map((id) => google(id, "gtag/js")))).filter(Boolean);
  const report = analyze({ type, url: page.url, status: page.status, size, start, pages: [{ url: page.url, html: page.text }, ...more.map((p) => ({ url: p.url, html: p.text }))], gtm, gtag });
  const missing = report.checks.filter((c) => c.status !== "ok"), when = (/* @__PURE__ */ new Date()).toISOString();
  return {
    status: 200,
    body: { ok: true, page: page.url, siteType: type, ...report, facts: { ...report.ways, ...facts } },
    log: {
      created_at: when,
      url: page.url.slice(0, 300),
      host: new URL(page.url).hostname,
      type,
      platform: report.platform,
      score: report.score,
      tags_found: report.tools.length,
      events_found: report.counted,
      events_total: report.found,
      issues: missing.length,
      status: report.blocked ? "incomplete" : "ok",
      summary: { tags: report.tools.map((t) => t.name + (t.detail ? ` (${t.detail})` : "")), events_missing: missing.map((c) => c.id), issues: missing.map((c) => c.title) }
    }
  };
}

// cloudflare/src/worker.mjs
var UA = "Mozilla/5.0 (compatible; RajuBepariWebsiteCheck/2.0; +https://rajubepari.netlify.app/tracking-checker/)";
function assertPublic(u) {
  if (!/^https?:$/.test(u.protocol)) throw new Error("Only http and https addresses can be checked.");
  if (u.port && !["80", "443"].includes(u.port)) throw new Error("Only standard web ports can be checked.");
  const h = u.hostname.toLowerCase();
  if (!h.includes(".")) throw new Error("Enter a full website address, like example.com.");
  if (/^[\d.]+$/.test(h) || h.startsWith("[") || /\.(local|internal|localhost|home|lan|arpa|test|invalid)$/.test(h)) throw new Error("That address is not a public website.");
}
async function get(url, max, hops, ms, stopAt) {
  let u = new URL(url);
  for (let i = 0; i <= hops; i++) {
    assertPublic(u);
    const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(ms), headers: { "user-agent": UA, accept: "text/html,application/javascript,*/*;q=0.8" } });
    const to = r.status >= 300 && r.status < 400 && r.headers.get("location");
    if (to) {
      await r.body?.cancel();
      u = new URL(to, u);
      continue;
    }
    const reader = r.body?.getReader(), dec = new TextDecoder();
    let text = "", n = 0;
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length;
      text += dec.decode(value, { stream: true });
      if (n > max || stopAt && text.lastIndexOf(stopAt) >= 0) {
        await reader.cancel();
        break;
      }
    }
    return { status: r.status, url: u.href, text };
  }
  throw new Error("Too many redirects.");
}
var seen = /* @__PURE__ */ new Map();
function tooMany(ip) {
  const now = Date.now(), list = (seen.get(ip) || []).filter((t) => now - t < 36e5);
  list.push(now);
  seen.set(ip, list);
  if (seen.size > 5e3) seen.clear();
  return list.length > 45;
}
var PAGE = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Website check | Raju Bepari</title>
<style>body{font:18px/1.55 system-ui,sans-serif;color:#33405a;max-width:720px;margin:0 auto;padding:40px 20px}h1,h2,b{color:#101b33;line-height:1.15}form{display:flex;flex-wrap:wrap;gap:10px;margin:24px 0}input,select,button{font:inherit;min-height:50px;padding:10px 14px;border:1px solid #8a94a8;border-radius:6px;background:#fff}input{flex:1 1 240px}button{background:#2b3ccb;color:#fff;border-color:#2b3ccb;font-weight:600}li{margin:0 0 14px}.ok b{background:#ffe168}</style>
<h1>Is your website counting your leads and sales?</h1><form><input id="u" aria-label="Your website address" placeholder="yourwebsite.com" required><select id="t" aria-label="Kind of website"><option value="leads">I want calls and leads</option><option value="store">I sell online</option></select><button>Get my report</button></form><div id="o" aria-live="polite"></div>
<script>const $=i=>document.getElementById(i),add=(p,n,s)=>{const e=document.createElement(n);e.textContent=s;p.append(e);return e};document.forms[0].onsubmit=async e=>{e.preventDefault();const o=$("o");o.textContent="Reading the website...";try{const j=await(await fetch("/",{method:"POST",body:JSON.stringify({url:$("u").value,type:$("t").value})})).json();o.textContent="";if(j.error)return add(o,"p",j.error);add(o,"h2",j.headline);if(j.blocked)add(o,"p",j.blocked);if(j.score!=null)add(o,"p",j.score+" out of 100");for(const[k,n]of[["bad","Fix these first"],["warn","Check these"],["ok","This works"]]){const l=j.checks.filter(c=>c.status==k);if(!l.length)continue;add(o,"h2",n);const u=add(o,"ul","");u.className=k;for(const c of l){const i=add(u,"li","");add(i,"b",c.title);add(i,"div",c.text+(c.fix?" What to do: "+c.fix:""))}}add(o,"p","Tools: "+(j.tools.map(t=>t.name+(t.detail?" ("+t.detail+")":"")).join(", ")||"none")+". Pages read: "+j.pages.join(", "))}catch{o.textContent="The check did not work for this website."}}<\/script></html>`;
var worker_default = {
  async fetch(req, env) {
    const allowed = String(env.ALLOWED_ORIGINS || "https://rajubepari.netlify.app").split(",").map((s) => s.trim().replace(/\/$/, "")), origin = req.headers.get("origin") || "";
    const ok = allowed.includes(origin) || origin === new URL(req.url).origin;
    const head = { "content-type": "application/json", "cache-control": "no-store", vary: "Origin", ...ok && { "access-control-allow-origin": origin, "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST" } };
    const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: head });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: head });
    if (req.method === "GET") return new URL(req.url).pathname === "/" ? new Response(PAGE, { headers: { "content-type": "text/html;charset=utf-8" } }) : out({ ok: true, service: "website-check", version: 2 });
    if (req.method !== "POST") return out({ error: "POST only" }, 405);
    if (!ok) return out({ error: "This check only works from Raju's website." }, 403);
    if (tooMany(req.headers.get("cf-connecting-ip") || "?")) return out({ error: "Too many checks from your connection. Please try again in an hour." }, 429);
    let body;
    try {
      body = JSON.parse((await req.text()).slice(0, 2e3));
    } catch {
      return out({ error: "Send a website address." }, 400);
    }
    const r = await runScan({ input: body.url, type: body.type === "store" ? "store" : "leads", get });
    if (r.log) console.log(JSON.stringify(r.log));
    return out(r.body, r.status);
  }
};
export {
  worker_default as default
};
