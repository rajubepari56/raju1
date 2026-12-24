// Writes _includes/example-report.json with the real report engine, from a made-up website: node scripts/make-example-report.mjs
import { writeFileSync } from "node:fs";
import { analyze } from "../netlify/lib/analyze.mjs";
const html = "<p>" + "Kitchens and bathrooms. ".repeat(100) + '</p><a href="tel:+15550100">Call</a><a href="tel:+15550101">Call</a><form><input type="email" name="email"><textarea></textarea></form><a href="https://calendly.com/x">Book</a>' +
  '<script>gtag("event","generate_lead");gtag("config","G-EXAMPLE001");gtag("config","AW-000000000")</script><script src="https://consent.cookiebot.com/uc.js"></script>';
const r = analyze({ type: "leads", url: "https://example.com/", status: 200, pages: [{ url: "https://example.com/", html }], gtm: [], gtag: [] });
const me = { page: "https://example.com/", score: r.score, headline: r.headline, counted: r.counted, found: r.found, checks: r.checks.map((c) => ({ ...c, text: c.text.replace(/G-EXAMPLE001/g, "it").replace("I found it. It counts", "It counts").replace(/AW-000000000 is/, "The Google Ads code is") })), tools: r.tools, pages: r.pages,
  facts: { ...r.ways, reviews: false, offer: true, chat: false, desc: true } };
const rival = { page: "https://competitor.example/", score: 78, counted: 3, found: 3, checks: [], pages: [], tools: [{ name: "Google Analytics" }, { name: "Google Ads" }, { name: "Meta Pixel" }], facts: { form: true, call: true, booking: false, whatsapp: true, reviews: true, offer: true, chat: true, desc: true } };
writeFileSync("_includes/example-report.json", JSON.stringify({ me, rivals: [rival], answers: { biz: "service", what: "Kitchen remodeling", ads: ["google", "meta"], pain: "customers" } }));
console.log(r.score, r.headline, r.checks.map((c) => c.status + ": " + c.title + " | " + c.text));
