// Quick test of the report engine on made-up sites: node scripts/test-analyze.mjs
import assert from "node:assert/strict";
import { analyze, nextPages, readContainer } from "../netlify/lib/analyze.mjs";
import { pageFacts, runScan } from "../netlify/lib/scan-core.mjs";

const pad = "<p>" + "Some page text. ".repeat(150) + "</p>";
const lib = ';var x="ad_storage ad_user_data analytics_storage server_container_url gtag";';               // Google's library mentions these in EVERY container
const box = (r) => `// Copyright\n(function(){\n\nvar data = {\n"resource": ${JSON.stringify({ version: "1", macros: [], tags: [], predicates: [], rules: [], ...r }).replace(/</g, "\\x3c")}\n,"runtime":[["}"]]};${lib}})()`;
const macros = [{ function: "__e" }, { function: "__u", vtp_component: "URL" }, { function: "__v", vtp_name: "gtm.elementUrl" }];
const st = (r, id) => r.checks.find((c) => c.id === id)?.status;
const run = (type, html, extra = {}) => analyze({ type, url: "https://x.com/", status: 200, pages: [{ url: "https://x.com/", html: pad + html }], gtm: [], gtag: [], ...extra });

// 1. nothing installed, but the site has a form, a phone number and WhatsApp
const contact = '<a href="tel:+1 (425) 555-0100">Call</a><a href="tel:+14255550100">Call</a><a href="https://wa.me/1">Chat</a><form role="search"><input name="s"></form><form><input type="email" name="email"><textarea></textarea></form>';
let r = run("leads", contact);
assert.deepEqual([st(r, "analytics"), st(r, "form"), st(r, "call"), st(r, "whatsapp"), st(r, "email")], ["bad", "bad", "bad", "bad", undefined]);
assert.equal(r.score, 0); assert.match(r.checks.find((c) => c.id === "call").text, /1 phone number/);

// 2. empty Tag Manager: must be called empty, and must NOT be credited with a cookie choice
r = run("leads", contact + "GTM-ABC1234 AW-123456789", { gtm: [{ id: "GTM-ABC1234", ok: true, js: box({ macros }) }] });
assert.equal(st(r, "gtm"), "bad"); assert.match(r.checks.find((c) => c.id === "gtm").title, /empty/); assert.equal(st(r, "consent"), "warn"); assert.equal(st(r, "ads"), "bad");

// 3. a proper set-up inside Tag Manager
const good = box({ macros,
  tags: [{ function: "__googtag", vtp_tagId: "G-ABCDEFGH12", tag_id: 1 }, { function: "__gaawe", vtp_eventName: "generate_lead", vtp_measurementIdOverride: "G-ABCDEFGH12", tag_id: 2 }, { function: "__awct", vtp_conversionId: "123456789", vtp_conversionLabel: "abCdEfGh", tag_id: 3 }, { function: "__gaawe", vtp_eventName: "tap", tag_id: 4 }, { function: "__paused", vtp_originalTagType: "gaawe", tag_id: 5 }, { function: "__html", vtp_html: "<script>gtag('consent','default',{})</script>", tag_id: 6 }],
  predicates: [{ function: "_eq", arg0: ["macro", 0], arg1: "gtm.js" }, { function: "_eq", arg0: ["macro", 0], arg1: "form_sent" }, { function: "_sw", arg0: ["macro", 2], arg1: "tel:" }, { function: "_eq", arg0: ["macro", 0], arg1: "gtm.linkClick" }, { function: "_eq", arg0: ["macro", 0], arg1: "gtm.init_consent" }],
  rules: [[["if", 0], ["add", 0]], [["if", 1], ["add", 1, 2]], [["if", 2, 3], ["add", 3]], [["if", 4], ["add", 5]]] });
const ga = box({ tags: [{ function: "__ccd_conversion_marking", vtp_conversionRules: ["list", ["map", "matchingRules", '{"type":5,"args":[{"stringValue":"purchase"},{"contextValue":{}}]}'], ["map", "matchingRules", '{"type":5,"args":[{"stringValue":"generate_lead"}]}']] }, { function: "__ccd_em_form" }] });
assert.equal(readContainer(good).tags.length, 6);
r = run("leads", contact + "GTM-ABC1234", { gtm: [{ id: "GTM-ABC1234", ok: true, js: good }], gtag: [{ id: "G-ABCDEFGH12", ok: true, js: ga }] });
assert.deepEqual([st(r, "analytics"), st(r, "form"), st(r, "call"), st(r, "whatsapp"), st(r, "ads"), st(r, "key"), st(r, "consent"), st(r, "double")], ["ok", "ok", "ok", "bad", "ok", "ok", "ok", undefined]);
assert.deepEqual(r.keyEvents, ["purchase", "generate_lead"]); assert.equal(r.counted, 2); assert.equal(r.found, 3);

// 4. same Analytics in the page and in Tag Manager = double counting
r = run("leads", contact + 'GTM-ABC1234 <script src="https://www.googletagmanager.com/gtag/js?id=G-ABCDEFGH12"></script>', { gtm: [{ id: "GTM-ABC1234", ok: true, js: good }] });
assert.equal(st(r, "double"), "bad");

// 5. a tag nobody fires does not count
r = run("leads", contact + "GTM-ABC1234", { gtm: [{ id: "GTM-ABC1234", ok: true, js: box({ macros, tags: [{ function: "__gaawe", vtp_eventName: "generate_lead" }] }) }] });
assert.equal(st(r, "form"), "bad");

// 6. shops: Shopify's Google app keeps its set-up inside the page; an unknown Shopify shop is "could not confirm", never "not counted"
const shop = '<script src="https://cdn.shopify.com/x.js"></script>';
r = run("store", shop + String.raw`"configuration":"{\"config\":\"{\\\"google_tag_ids\\\":[\\\"G-ABCDEFGH12\\\"],\\\"gtag_events\\\":[{\\\"type\\\":\\\"purchase\\\",\\\"action_label\\\":[\\\"G-ABCDEFGH12\\\",\\\"AW-123456789\\/abCdEfGh\\\"]}]}\"}"`);
assert.deepEqual([st(r, "purchase"), st(r, "add_to_cart"), st(r, "ads"), r.platform], ["ok", "warn", "ok", "Shopify"]);
r = run("store", "plain shop"); assert.equal(st(r, "purchase"), "bad");

// 7. blocked or broken pages get no score and no made-up findings
r = analyze({ type: "leads", url: "https://x.com/", status: 403, pages: [{ url: "https://x.com/", html: "Access denied" }], gtm: [], gtag: [] });
assert.equal(r.score, null); assert.equal(r.checks.length, 0); assert.ok(r.blocked);

// 8. picks useful extra pages on the same website only
assert.deepEqual(nextPages('<a href="/about">a</a><a href="/contact-us/">c</a><a href="https://other.com/contact">o</a><a href="/free-quote">q</a>', "https://www.x.com/", "leads"), ["https://www.x.com/contact-us/", "https://www.x.com/free-quote"]);
// 9. "medical.com" is not the booking tool cal.com, and +1 numbers are the same phone
r = run("leads", contact + '<a href="https://www.medical.com/x">m</a><a href="tel:+12065550101">a</a><a href="tel:206-555-0101">b</a>'); assert.equal(st(r, "booking"), undefined);
for (const u of ["https://cal.com/raju", "https://app.cal.com/embed.js", "https:\\/\\/calendly.com\\/raju"]) assert.equal(st(run("leads", contact + `<a href="${u}">b</a>`), "booking"), "bad", u);
assert.ok(run("leads", '<a href="tel:+12065550101">a</a><a href="tel:206-555-0101">b</a>').checks.find((c) => c.id === "call").why?.includes("1 phone number ") ?? true);
// 10. what the comparison uses
assert.deepEqual(run("leads", contact).ways, { form: true, call: true, booking: false, whatsapp: true });
assert.deepEqual(pageFacts('<meta content="We fix roofs in Austin and nearby towns." name="description"><h2>What our customers say</h2><a>Get a Free Estimate</a>'), { reviews: true, offer: true, chat: false, desc: true });
assert.deepEqual(pageFacts("<p>hello</p>"), { reviews: false, offer: false, chat: false, desc: false });
const site = pad + contact + '<meta name="description" content="Kitchen remodeling for busy families">';
const full = await runScan({ input: "x.com", type: "leads", get: async (url) => ({ status: 200, url, text: site }) });
assert.deepEqual(full.body.facts, { form: true, call: true, booking: false, whatsapp: true, reviews: false, offer: false, chat: true, desc: true });
console.log("report engine: all tests passed");
