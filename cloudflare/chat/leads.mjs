/* Contact form leads, part of the Worker "raju-chat-ai".
   POST /lead         the contact form saves a message here                      -> { ok, collected }
   GET  /leads        Raju's own Google Sheet script collects the new messages   -> { leads[] }   (needs LEADS_KEY)
   POST /leads/done   { ids[] } the script has them: they are deleted here       -> { ok }        (needs LEADS_KEY)
   A message waits here for 90 days at most. "collected" is false when the script has not asked for a while: then the form also sends a backup email. */
const FIELDS = { name: 100, email: 254, website: 200, business_type: 60, service: 80, goal: 60, budget: 40, preferred_contact: 20, phone: 30, message: 3000, page: 120, source: 60 };
const LEAD_DAYS = 90, SEEN_MS = 40 * 60000;
const reply = (o, status, h) => new Response(JSON.stringify(o), { status, headers: { ...h, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const tidy = (v, max) => typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, max) : '';
function sameKey(a, b) { if (!b || b.length < 30 || a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }

export async function leads(request, env, path) {
  if (path === '/leads' || path === '/leads/done') {
    if (!sameKey(String(request.headers.get('Authorization') || '').replace(/^Bearer /, ''), env.LEADS_KEY)) return reply({ ok: false }, 401);
    if (path === '/leads/done') {
      if (request.method !== 'POST') return reply({ ok: false }, 405);
      const b = await request.json().catch(() => null), ids = b && Array.isArray(b.ids) ? b.ids.filter(x => /^[a-z0-9-]{8,60}$/i.test(x)).slice(0, 40) : [];
      await Promise.all(ids.map(id => env.LIMITS.delete('lead:' + id)));
      return reply({ ok: true, deleted: ids.length }, 200);
    }
    if (Date.now() - (+(await env.LIMITS.get('leads:seen')) || 0) > 15 * 60000) await env.LIMITS.put('leads:seen', String(Date.now()));
    const { keys } = await env.LIMITS.list({ prefix: 'lead:', limit: 40 });
    const all = await Promise.all(keys.map(k => env.LIMITS.get(k.name)));
    return reply({ ok: true, leads: all.filter(Boolean).map(x => JSON.parse(x)).sort((a, b) => a.time - b.time) }, 200);
  }

  const origin = String(request.headers.get('Origin') || '').replace(/\/+$/, '');
  if (!String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean).includes(origin)) return reply({ ok: false }, 403);
  const h = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' };
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (request.method !== 'POST') return reply({ ok: false }, 405, h);
  const raw = await request.text().catch(() => ''); let b = null; try { if (raw.length < 12000) b = JSON.parse(raw); } catch (e) {}
  if (!b || typeof b !== 'object') return reply({ ok: false }, 400, h);
  if (b['bot-field']) return reply({ ok: true, collected: true }, 200, h);                            // a robot filled the hidden box: say yes, keep nothing
  const lead = {}; for (const k in FIELDS) lead[k] = tidy(b[k], FIELDS[k]);
  const fields = {};
  if (lead.name.length < 2) fields.name = 'Please enter your name.';
  if (!/^[^\s@,;<>"']+@[^\s@,;<>"']+\.[a-z]{2,}$/i.test(lead.email)) fields.email = 'Please enter a valid email address, for example name@company.com.';
  if (b.consent !== true) fields.consent = 'Please tick the box so I may reply to you.';
  if (Object.keys(fields).length) return reply({ ok: false, fields }, 422, h);
  const day = new Date().toISOString().slice(0, 10), counts = ['form:ip:' + day + ':' + (request.headers.get('CF-Connecting-IP') || 'x'), 'form:all:' + day], max = [10, 150];
  const n = (await Promise.all(counts.map(k => env.LIMITS.get(k)))).map(x => +x || 0);
  if (n.some((x, i) => x >= max[i])) return reply({ ok: false }, 429, h);
  await Promise.all(counts.map((k, i) => env.LIMITS.put(k, String(n[i] + 1), { expirationTtl: 172800 })));
  lead.id = /^[a-z0-9-]{8,60}$/i.test(b.submission_id || '') ? b.submission_id : crypto.randomUUID(); lead.time = Date.now();
  await env.LIMITS.put('lead:' + lead.id, JSON.stringify(lead), { expirationTtl: LEAD_DAYS * 86400 });
  return reply({ ok: true, collected: Date.now() - (+(await env.LIMITS.get('leads:seen')) || 0) < SEEN_MS }, 200, h);
}
