// Cloudflare Worker for the free website check. Source file: after a change run  npm run build:worker  and deploy cloudflare/website-check.js.
import { runScan } from "../../netlify/lib/scan-core.mjs";

const UA = "Mozilla/5.0 (compatible; RajuBepariWebsiteCheck/2.0; +https://rajubepari.netlify.app/tracking-checker/)";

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
    if (to) { await r.body?.cancel(); u = new URL(to, u); continue; }
    const reader = r.body?.getReader(), dec = new TextDecoder(); let text = "", n = 0;
    while (reader) { const { done, value } = await reader.read(); if (done) break; n += value.length; text += dec.decode(value, { stream: true }); if (n > max || (stopAt && text.lastIndexOf(stopAt) >= 0)) { await reader.cancel(); break; } }
    return { status: r.status, url: u.href, text };
  }
  throw new Error("Too many redirects.");
}

/* a small brake per visitor, so nobody can run hundreds of checks */
const seen = new Map();
function tooMany(ip) {
  const now = Date.now(), list = (seen.get(ip) || []).filter((t) => now - t < 3600e3);
  list.push(now); seen.set(ip, list); if (seen.size > 5000) seen.clear();
  return list.length > 45;                                                                                     // one report with two competitors is three checks
}

/* a plain page at the Worker's own address, to run a check without the website */
const PAGE = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Website check | Raju Bepari</title>
<style>body{font:18px/1.55 system-ui,sans-serif;color:#33405a;max-width:720px;margin:0 auto;padding:40px 20px}h1,h2,b{color:#101b33;line-height:1.15}form{display:flex;flex-wrap:wrap;gap:10px;margin:24px 0}input,select,button{font:inherit;min-height:50px;padding:10px 14px;border:1px solid #8a94a8;border-radius:6px;background:#fff}input{flex:1 1 240px}button{background:#2b3ccb;color:#fff;border-color:#2b3ccb;font-weight:600}li{margin:0 0 14px}.ok b{background:#ffe168}</style>
<h1>Is your website counting your leads and sales?</h1><form><input id="u" aria-label="Your website address" placeholder="yourwebsite.com" required><select id="t" aria-label="Kind of website"><option value="leads">I want calls and leads</option><option value="store">I sell online</option></select><button>Get my report</button></form><div id="o" aria-live="polite"></div>
<script>const $=i=>document.getElementById(i),add=(p,n,s)=>{const e=document.createElement(n);e.textContent=s;p.append(e);return e};document.forms[0].onsubmit=async e=>{e.preventDefault();const o=$("o");o.textContent="Reading the website...";try{const j=await(await fetch("/",{method:"POST",body:JSON.stringify({url:$("u").value,type:$("t").value})})).json();o.textContent="";if(j.error)return add(o,"p",j.error);add(o,"h2",j.headline);if(j.blocked)add(o,"p",j.blocked);if(j.score!=null)add(o,"p",j.score+" out of 100");for(const[k,n]of[["bad","Fix these first"],["warn","Check these"],["ok","This works"]]){const l=j.checks.filter(c=>c.status==k);if(!l.length)continue;add(o,"h2",n);const u=add(o,"ul","");u.className=k;for(const c of l){const i=add(u,"li","");add(i,"b",c.title);add(i,"div",c.text+(c.fix?" What to do: "+c.fix:""))}}add(o,"p","Tools: "+(j.tools.map(t=>t.name+(t.detail?" ("+t.detail+")":"")).join(", ")||"none")+". Pages read: "+j.pages.join(", "))}catch{o.textContent="The check did not work for this website."}}</script></html>`;

export default {
  async fetch(req, env) {
    const allowed = String(env.ALLOWED_ORIGINS || "https://rajubepari.netlify.app").split(",").map((s) => s.trim().replace(/\/$/, "")), origin = req.headers.get("origin") || "";
    const ok = allowed.includes(origin) || origin === new URL(req.url).origin;
    const head = { "content-type": "application/json", "cache-control": "no-store", vary: "Origin", ...(ok && { "access-control-allow-origin": origin, "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST" }) };
    const out = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: head });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: head });
    if (req.method === "GET") return new URL(req.url).pathname === "/" ? new Response(PAGE, { headers: { "content-type": "text/html;charset=utf-8" } }) : out({ ok: true, service: "website-check", version: 2 });
    if (req.method !== "POST") return out({ error: "POST only" }, 405);
    if (!ok) return out({ error: "This check only works from Raju's website." }, 403);
    if (tooMany(req.headers.get("cf-connecting-ip") || "?")) return out({ error: "Too many checks from your connection. Please try again in an hour." }, 429);
    let body;
    try { body = JSON.parse((await req.text()).slice(0, 2000)); } catch { return out({ error: "Send a website address." }, 400); }
    const r = await runScan({ input: body.url, type: body.type === "store" ? "store" : "leads", get });
    if (r.log) console.log(JSON.stringify(r.log));                                                   // Cloudflare > Workers > website-check > Logs
    return out(r.body, r.status);
  },
};
