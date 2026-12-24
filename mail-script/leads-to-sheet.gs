/* Puts every message from the website contact form into the "Leads" tab of this Google Sheet, tells Raju by email,
   and sends the client one automatic reply. It does not read your Gmail.
   Paste it in the Sheet: Extensions > Apps Script. Then choose "start" at the top and press Run, one time only.
   After that it looks for new messages every 5 minutes by itself.
   KEY in the public copy is empty on purpose. Never put the real key in GitHub, and keep the Sheet on "Restricted". */

var KEY = 'PUT-THE-KEY-HERE';
var ME = 'rajubepari56@gmail.com';

/* To stop the automatic replies, change true to false and press Save. */
var AUTO_REPLY = true;
var REPLY_SUBJECT = 'Thank you for your message';
var REPLY = 'Hi {name},\n\n' +
  'Thank you for getting in touch. Your message has reached me.\n\n' +
  'I read every message personally. Next, I will look at your website and reply {where} with my first thoughts or a question.\n\n' +
  'If you would like to talk sooner, pick a time for a free 30-minute call:\nhttps://calendly.com/rajubepari/30min\n\n' +
  'Or message me on WhatsApp:\nhttps://wa.me/8801710992866\n\n' +
  'Best regards,\nRaju Bepari\nGoogle Ads and tracking specialist\nhttps://rajubepari56.github.io/raju1/\n\n' +
  'This is an automatic reply to the contact form on my website. If you did not send a message, you can ignore this email.';

var FROM = 'https://raju-chat-ai.rajubepari.workers.dev/leads';
var TAB = 'Leads';

function start() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'saveLeads') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('saveLeads').timeBased().everyMinutes(5).create();
  var n = saveLeads();
  SpreadsheetApp.getActive().toast(n + ' lead(s) added. New leads will now come in by themselves.', 'Ready', 15);
}

function onOpen() { SpreadsheetApp.getUi().createMenu('Website leads').addItem('Get new leads now', 'saveLeads').addToUi(); }

function ask(path, body) {
  var o = { headers: { Authorization: 'Bearer ' + KEY }, muteHttpExceptions: true };
  if (body) { o.method = 'post'; o.contentType = 'application/json'; o.payload = JSON.stringify(body); }
  var r = UrlFetchApp.fetch(FROM + path, o);
  if (r.getResponseCode() !== 200) throw new Error('The website server answered ' + r.getResponseCode() + (r.getResponseCode() === 401 ? '. The KEY at the top is not right.' : ''));
  return JSON.parse(r.getContentText());
}

function saveLeads() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return 0;
  try {
    var store = PropertiesService.getScriptProperties(), done = JSON.parse(store.getProperty('done') || '[]'), waiting = ask('').leads, added = 0;
    if (!waiting.length) return 0;
    var sheet = SpreadsheetApp.getActive().getSheetByName(TAB) || SpreadsheetApp.getActive().getSheets()[0];
    waiting.forEach(function (lead) {
      if (done.indexOf(lead.id) >= 0) return;
      var at = firstEmptyRow(sheet);
      sheet.getRange(at, 1, 1, 14).setValues([toRow(lead)]);
      done.push(lead.id); store.setProperty('done', JSON.stringify(done.slice(-150)));                     // saved one by one, so nothing is added twice
      added++;
      sheet.getRange(at, 16).setValue(reply(lead, store));
      tellMe(lead);
    });
    SpreadsheetApp.flush();
    ask('/done', { ids: waiting.map(function (l) { return l.id; }) });                                      // only now are they deleted from the server
    return added;
  } finally { lock.releaseLock(); }
}

function toRow(l) {
  var row = [l.name, l.email, l.phone, l.website, l.business_type, l.service, l.goal, l.budget, l.preferred_contact, l.message, '', l.page]
    .map(function (v) { v = String(v || ''); return /^[=+\-@']/.test(v) ? "'" + v : v; });                 // a visitor's text must never run as a formula, and +1 206 stays a phone number
  return [new Date(l.time), 'New'].concat(row);
}

function tellMe(l) {
  var lines = [['Name', l.name], ['Email', l.email], ['WhatsApp number', l.phone], ['Website', l.website], ['Type of business', l.business_type], ['Help with', l.service], ['Wants most', l.goal], ['Monthly ad budget', l.budget], ['Reply by', l.preferred_contact], ['Message', l.message]]
    .filter(function (x) { return x[1]; }).map(function (x) { return x[0] + ': ' + x[1]; }).join('\n');
  try { MailApp.sendEmail({ to: ME, replyTo: l.email, name: 'Your website', subject: 'New lead: ' + l.name.replace(/\s+/g, ' ').slice(0, 60), body: lines + '\n\nPress Reply to write to them.\nAll leads: ' + SpreadsheetApp.getActive().getUrl() }); } catch (e) { console.log(String(e)); }
}

/* One automatic reply for a new lead. The limits stop anyone from using the form to send emails to strangers. */
function reply(l, store) {
  if (!AUTO_REPLY) return 'Off';
  var now = Date.now(), DAY = 864e5, sent = JSON.parse(store.getProperty('replied') || '{}'), today = 0, key = String(l.email).toLowerCase();
  if (!/^[^\s@,;<>"']{1,64}@[^\s@,;<>"']+\.[a-z]{2,}$/i.test(l.email)) return 'No valid email';
  if (now - l.time > 2 * DAY) return 'Not sent (older message)';
  Object.keys(sent).forEach(function (k) { if (now - sent[k] > 7 * DAY) delete sent[k]; else if (now - sent[k] < DAY) today++; });
  if (sent[key]) return 'Already sent this week';
  if (today >= 30) return 'Not sent (30 a day limit)';
  var first = String(l.name || '').trim().split(/\s+/)[0]; if (!/^[^\d\W_][^\s\d:\/.@<>]{0,24}$/.test(first) && !/^[\u00C0-\uFFFF]{2,25}$/.test(first)) first = 'there';
  var body = REPLY.replace('{name}', first).replace('{where}', l.preferred_contact === 'WhatsApp' ? 'on WhatsApp' : 'by email');
  try { MailApp.sendEmail({ to: l.email, replyTo: ME, name: 'Raju Bepari', subject: REPLY_SUBJECT, body: body }); } catch (e) { return 'Not sent: ' + String(e).slice(0, 80); }
  sent[key] = now; store.setProperty('replied', JSON.stringify(sent));
  return 'Sent';
}

function firstEmptyRow(sheet) {
  var a = sheet.getRange(1, 1, sheet.getMaxRows(), 1).getValues(), i = a.length;
  while (i > 0 && a[i - 1][0] === '') i--;
  if (i === a.length) sheet.insertRowAfter(i);
  return i + 1;
}
