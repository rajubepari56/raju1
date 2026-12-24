import w from '../cloudflare/chat/worker.mjs'; import assert from 'assert'; import vm from 'node:vm'; import { readFileSync } from 'node:fs';
const kv = new Map(), O = 'https://rajubepari56.github.io', K = 'k'.repeat(48);
const env = { ALLOWED_ORIGINS: O, LEADS_KEY: K, LIMITS: { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, delete: async k => { kv.delete(k); }, list: async ({ prefix }) => ({ keys: [...kv.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) }) } };
const post = (b, o = O, ip = '1.1.1.1') => w.fetch(new Request('https://w.dev/lead', { method: 'POST', headers: { Origin: o, 'CF-Connecting-IP': ip }, body: JSON.stringify(b) }), env);
const own = (p, b, k = K) => w.fetch(new Request('https://w.dev/leads' + p, { method: b ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + k }, body: b && JSON.stringify(b) }), env);
const good = { name: 'Jane & Co', email: 'jane@shop.com', website: 'https://shop.com', business_type: 'Ecommerce', service: 'Google Ads', goal: 'More leads', budget: '', preferred_contact: 'WhatsApp', phone: '+1 206 555 0101', message: '=IMPORTXML("x")\nline 2', page: '/raju1/contact/', consent: true, submission_id: 'abcd1234-aa' };
assert.equal((await post(good, 'https://evil.com')).status, 403);
assert.equal((await post({ ...good, consent: false })).status, 422); assert.equal((await post({ ...good, email: 'a@b.com,c@d.com' })).status, 422);
assert.equal((await post({ ...good, 'bot-field': 'x' })).status, 200); assert.equal([...kv.keys()].filter(k => k.startsWith('lead:')).length, 0);
assert.deepEqual(await (await post(good)).json(), { ok: true, collected: false });
await post(good); assert.equal([...kv.keys()].filter(k => k.startsWith('lead:')).length, 1);            // sending twice keeps one
for (const k of ['', 'x', 'j'.repeat(48)]) assert.equal((await own('', null, k)).status, 401);
assert.equal((await w.fetch(new Request('https://w.dev/leads'), { ...env, LEADS_KEY: undefined })).status, 401);
await post({ ...good, name: 'http://bad.com win', email: 'v@v.com', submission_id: 'zzzz9999', preferred_contact: 'Email', phone: '', message: '' });
// the Google Sheet script, with a pretend Google
const mails = [], P = {}, grid = [['Received'], [''], ['']]; let trig = [];
const range = (r, c) => ({ getValues: () => grid.map(x => [x[0] ?? '']), setValue: v => { grid[r - 1][c - 1] = v; }, setValues: v => { v[0].forEach((x, i) => { grid[r - 1][c - 1 + i] = x; }); } });
const sheet = { getMaxRows: () => grid.length, insertRowAfter: () => grid.push(['']), getRange: range };
let queue = []; const gas = { Date, JSON, String, Object, console, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => P[k] ?? null, setProperty: (k, v) => { P[k] = v; } }) }, SpreadsheetApp: { getActive: () => ({ getSheetByName: () => sheet, toast() {}, getUrl: () => 'SHEET' }), flush() {} }, MailApp: { sendEmail: m => mails.push(m) }, ScriptApp: { getProjectTriggers: () => trig.map(f => ({ getHandlerFunction: () => f })), deleteTrigger: () => trig.pop(), newTrigger: f => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => trig.push(f) }) }) }) },
  UrlFetchApp: { fetch: (u, o) => { assert.equal(o.headers.Authorization, 'Bearer ' + K); queue.push([u, o]); return { getResponseCode: () => 200, getContentText: () => o.method ? '{"ok":true}' : JSON.stringify({ ok: true, leads: waiting }) }; } } };
vm.createContext(gas); vm.runInContext(readFileSync(new URL('../mail-script/leads-to-sheet.gs', import.meta.url), 'utf8').replace('PUT-THE-KEY-HERE', K), gas);
let waiting = (await (await own('')).json()).leads; assert.equal(waiting.length, 2);
gas.start(); gas.start(); assert.equal(trig.length, 1);
assert.equal(grid[1][2], 'Jane & Co'); assert.equal(grid[1][4], "'+1 206 555 0101"); assert(grid[1][11].startsWith("'=")); assert.equal(grid[1][13], '/raju1/contact/'); assert.equal(grid[1][15], 'Sent'); assert.equal(grid.length, 3); assert.equal(grid[2][3], 'v@v.com');
assert.equal(mails.length, 4); assert(/^Hi Jane,/.test(mails[0].body) && /reply on WhatsApp/.test(mails[0].body)); assert.equal(mails[1].subject, 'New lead: Jane & Co'); assert.equal(mails[1].replyTo, 'jane@shop.com'); assert(/^Hi there,/.test(mails[2].body));
assert.equal((await own('/done', JSON.parse(queue.find(q => /done/.test(q[0]))[1].payload))).status, 200); assert.equal((await (await own('')).json()).leads.length, 0);
assert.equal((await (await post({ ...good, submission_id: 'new12345' })).json()).collected, true);
for (let i = 0; i < 10; i++) await post({ ...good, submission_id: 'many000' + i }); assert.equal((await post(good)).status, 429); assert.equal((await post({ ...good, submission_id: 'other123' }, O, '2.2.2.2')).status, 200);
console.log('contact form leads and Sheet script: all tests passed');
