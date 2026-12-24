import dns from "node:dns/promises";
import { getStore } from "@netlify/blobs";
import net from "node:net";
import { runScan } from "../lib/scan-core.mjs";

// POST /api/scan { url, type: "leads"|"store" } : the free website check.
// Reads the public home page and up to two more pages (contact, or product and cart), the published Tag Manager container and the public
// Google Analytics settings. netlify/lib/scan-core.mjs and analyze.mjs turn that into the report.
// Safety: http(s) only, public IPs only (re-checked on every redirect), short time limits, 1.5 MB cap. The address and a summary are kept for the dashboard.
const UA = "Mozilla/5.0 (compatible; RajuBepariTrackingChecker/1.0; +https://rajubepari.netlify.app/tracking-checker/)";
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function privateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return privateIp(v.slice(7));
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
}
async function assertPublic(u) {
  if (!/^https?:$/.test(u.protocol)) throw new Error("Only http and https addresses can be checked.");
  if (u.port && !["80", "443"].includes(u.port)) throw new Error("Only standard web ports can be checked.");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (!host.includes(".") && !net.isIP(host)) throw new Error("Enter a full website address, like example.com.");
  const ips = net.isIP(host) ? [host] : (await dns.lookup(host, { all: true })).map((r) => r.address);
  if (!ips.length || ips.some(privateIp)) throw new Error("That address is not a public website.");
}
async function get(url, max = 1e6, hops = 4, ms = 4500) {
  let u = new URL(url);
  for (let i = 0; i <= hops; i++) {
    await assertPublic(u);
    const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(ms), headers: { "user-agent": UA, accept: "text/html,application/javascript,*/*;q=0.8" } });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { u = new URL(r.headers.get("location"), u); continue; }
    const reader = r.body.getReader(); const chunks = []; let n = 0;
    while (true) { const { done, value } = await reader.read(); if (done) break; n += value.length; chunks.push(value); if (n > max) { reader.cancel(); break; } }
    return { status: r.status, url: u.href, text: Buffer.concat(chunks).toString("utf8") };
  }
  throw new Error("Too many redirects.");
}
export default async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let body;
  try { body = JSON.parse(await req.text()); } catch { return json({ error: "Send a website address." }, 400); }
  const r = await runScan({ input: body.url, type: body.type === "store" ? "store" : "leads", get });
  /* keep a summary for the dashboard (Site scans tab). This must never break the report. */
  if (r.log) try { await getStore("scans").setJSON(`${r.log.created_at}-${Math.random().toString(36).slice(2, 8)}`, r.log); } catch (e) { console.error("scan log error", e?.name); }
  return json(r.body, r.status);
};

export const config = { path: "/api/scan" };
