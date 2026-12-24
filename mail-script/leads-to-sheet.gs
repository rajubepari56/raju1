/* Puts every message from the website contact form into the "Leads" tab of this Google Sheet.
   Paste it in the Sheet: Extensions > Apps Script. Then choose "start" at the top and press Run, one time only.
   After that it checks Gmail every 5 minutes by itself. It only reads emails called "Website enquiry from ...".
   It also sends each new lead one automatic reply. To stop the replies, change true to false below and press Save. */

var AUTO_REPLY = true;
var REPLY_SUBJECT = 'Thank you for your message';
var REPLY = 'Hi {name},\n\n' +
  'Thank you for getting in touch. Your message has reached me.\n\n' +
  'I read every message personally. Next, I will look at your website and reply {where} with my first thoughts or a question.\n\n' +
  'If you would like to talk sooner, pick a time for a free 30-minute call:\nhttps://calendly.com/rajubepari/30min\n\n' +
  'Or message me on WhatsApp:\nhttps://wa.me/8801710992866\n\n' +
  'Best regards,\nRaju Bepari\nGoogle Ads and tracking specialist\nhttps://rajubepari56.github.io/raju1/\n\n' +
  'This is an automatic reply to the contact form on my website. If you did not send a message, you can ignore this email.';

var TAB = 'Leads';
var FIND = 'in:anywhere -in:trash -from:me newer_than:30d subject:"Website enquiry from"';

/* name of the detail in the email -> column number in the sheet */
var COLUMNS = { 'Name': 3, 'Email': 4, 'WhatsApp number': 5, 'Website': 6, 'Type of business': 7, 'Help with': 8, 'What I want most': 9, 'Monthly ad budget': 10, 'Reply by': 11, 'Message': 12, 'Sent from': 14 };
var OTHER = ['Agreed to be contacted'];

function start() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'saveLeads') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('saveLeads').timeBased().everyMinutes(5).create();
  var n = saveLeads();
  SpreadsheetApp.getActive().toast(n + ' lead(s) added. New leads will now come in by themselves.', 'Ready', 15);
}

function onOpen() { SpreadsheetApp.getUi().createMenu('Website leads').addItem('Get new leads now', 'saveLeads').addToUi(); }

function saveLeads() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return 0;
  try {
    var store = PropertiesService.getScriptProperties(), done = JSON.parse(store.getProperty('done') || '[]'), fresh = [];
    GmailApp.search(FIND, 0, 100).forEach(function (thread) {
      thread.getMessages().forEach(function (m) {
        if (/^\s*Website enquiry from/i.test(m.getSubject()) && done.indexOf(m.getId()) < 0) fresh.push(m);   // a "Re:" is a reply, not a new lead
      });
    });
    fresh.sort(function (a, b) { return a.getDate() - b.getDate(); });
    var sheet = SpreadsheetApp.getActive().getSheetByName(TAB) || SpreadsheetApp.getActive().getSheets()[0];
    if (fresh.length && sheet.getRange(1, 16).getValue() === '') sheet.getRange(1, 16).setValue('Auto reply');
    fresh.forEach(function (m) {
      var row = toRow(readLead(m.getBody(), m.getPlainBody()), m.getSubject(), m.getReplyTo(), m.getPlainBody());
      row[0] = m.getDate(); row[14] = m.getThread().getPermalink();
      var at = firstEmptyRow(sheet), to = row[3]; sheet.getRange(at, 1, 1, row.length).setValues([row]);
      done.push(m.getId()); store.setProperty('done', JSON.stringify(done.slice(-300)));                    // saved one by one, so nothing is added twice
      sheet.getRange(at, 16).setValue(reply(m, to, row[2], row[10], store));
    });
    return fresh.length;
  } finally { lock.releaseLock(); }
}

/* One automatic reply for a new lead. The limits stop anyone from using the form to send emails to strangers. */
function reply(m, to, name, by, store) {
  if (!AUTO_REPLY) return 'Off';
  var now = Date.now(), DAY = 864e5, sent = JSON.parse(store.getProperty('replied') || '{}'), today = 0, key = String(to).toLowerCase();
  if (!/^[^\s@,;<>"']{1,64}@[^\s@,;<>"']+\.[a-z]{2,}$/i.test(to)) return 'No valid email';
  if (now - m.getDate() > 2 * 36e5) return 'Not sent (older message)';
  if (m.getThread().isInSpam()) return 'Not sent (in Spam)';
  Object.keys(sent).forEach(function (k) { if (now - sent[k] > 7 * DAY) delete sent[k]; else if (now - sent[k] < DAY) today++; });
  if (sent[key]) return 'Already sent this week';
  if (today >= 30) return 'Not sent (30 a day limit)';
  var first = String(name || '').trim().split(/\s+/)[0]; if (!/^[^\d\W_][^\s\d:\/.@<>]{0,24}$/.test(first) && !/^[\u00C0-\uFFFF]{2,25}$/.test(first)) first = 'there';
  var body = REPLY.replace('{name}', first).replace('{where}', by === 'WhatsApp' ? 'on WhatsApp' : 'by email');
  try { GmailApp.sendEmail(to, REPLY_SUBJECT, body, { name: 'Raju Bepari' }); } catch (e) { return 'Not sent: ' + String(e).slice(0, 80); }
  sent[key] = now; store.setProperty('replied', JSON.stringify(sent));
  return 'Sent';
}

function firstEmptyRow(sheet) {
  var a = sheet.getRange(1, 1, sheet.getMaxRows(), 1).getValues(), i = a.length;
  while (i > 0 && a[i - 1][0] === '') i--;
  if (i === a.length) sheet.insertRowAfter(i);
  return i + 1;
}

/* Reads the details from the table in the email. If the email has no table, it reads the text. */
function readLead(html, plain) {
  var names = Object.keys(COLUMNS).concat(OTHER), low = names.map(function (n) { return n.toLowerCase(); }), out = {};
  var at = function (t) { return low.indexOf(t.replace(/\s*:\s*$/, '').trim().toLowerCase()); };
  var cells = (String(html || '').match(/<t[dh]\b[^>]*>(?:(?!<t[dh]\b)[\s\S])*?<\/t[dh]>/gi) || []).map(text);
  if (/^name$/i.test(cells[0]) && /^value$/i.test(cells[1])) cells = cells.slice(2);                             // the heading of the table
  for (var i = 0; i < cells.length - 1; i++) { var k = at(cells[i]); if (k >= 0 && out[names[k]] === undefined) { out[names[k]] = cells[i + 1]; i++; } }
  if (out.Name || out.Website) return out;
  out = {}; var now = -1;
  String(plain || '').split(/\r?\n/).forEach(function (line) {
    var t = line.replace(/^[\s*>|]+|[\s*|]+$/g, ''), best = -1, m = t.match(/^([^:]{2,30}):\s*(.*)$/);
    if (m && at(m[1]) >= 0) { now = at(m[1]); out[names[now]] = m[2].replace(/^\*+\s*/, ''); return; }
    if (at(t) >= 0) { now = at(t); out[names[now]] = ''; return; }
    names.forEach(function (n, j) { if (t.toLowerCase().indexOf(n.toLowerCase() + ' ') === 0 && /\s{2,}|\t/.test(t.slice(n.length, n.length + 3)) && (best < 0 || n.length > names[best].length)) best = j; });
    if (best >= 0) { now = best; out[names[best]] = t.slice(names[best].length).trim(); return; }
    if (now >= 0 && t && names[now] === 'Message' || now >= 0 && t && !out[names[now]]) out[names[now]] = (out[names[now]] ? out[names[now]] + '\n' : '') + t;
  });
  return out;
}

function text(h) {
  return h.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;/gi, "'").replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
}

function toRow(lead, subject, replyTo, plain) {
  var row = ['', 'New', '', '', '', '', '', '', '', '', '', '', '', '', ''], found = false;
  Object.keys(COLUMNS).forEach(function (k) { if (lead[k]) { row[COLUMNS[k] - 1] = lead[k]; found = true; } });
  if (!row[2]) row[2] = subject.replace(/^\s*Website enquiry from\s*/i, '');
  if (!row[3]) { var e = String(replyTo || '').match(/[^\s<>"]+@[^\s<>"]+/); row[3] = e ? e[0] : ''; }
  if (!found) row[11] = String(plain || '').trim().slice(0, 3000);                                          // the details could not be read: keep the whole email
  return row.map(function (v) { v = String(v).slice(0, 5000); return /^[=+\-@']/.test(v) ? "'" + v : v; });   // a visitor's text must never run as a formula, and +1 206 stays a phone number
}
