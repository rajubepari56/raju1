/* Sends the website check report from Raju's own Gmail. Lives in script.google.com, not on the website.
   The website asks the Cloudflare Worker, the Worker asks this script. Only the Worker knows KEY, so nobody else can send email with it.
   KEY in this public copy is empty on purpose. Never put the real key in GitHub. */
var KEY = 'PUT-THE-KEY-HERE';
var ME = 'rajubepari56@gmail.com';
var SITE = 'https://rajubepari56.github.io/raju1/';
var CALL = 'https://calendly.com/rajubepari/30min';
var WHATSAPP = 'https://wa.me/8801710992866';

function doGet() { return answer({ ok: true, ready: KEY.length > 20 }); }

function doPost(e) {
  var b;
  try { b = JSON.parse(e.postData.contents); } catch (x) { return answer({ ok: false, error: 'read' }); }
  if (KEY.length < 20 || b.key !== KEY) return answer({ ok: false, error: 'key' });
  try {
    var file = function () { return Utilities.newBlob(Utilities.base64Decode(b.pdf), 'application/pdf', 'website-report-' + b.site + '.pdf'); }, sent = true, why = '';
    try { MailApp.sendEmail({ to: b.email, name: 'Raju Bepari', replyTo: ME, subject: 'Your website and ads report for ' + b.site, body: forClient(b.site), htmlBody: toHtml(forClient(b.site)), attachments: [file()] }); }
    catch (x) { sent = false; why = String(x); }
    MailApp.sendEmail({ to: ME, replyTo: b.email, subject: 'New website check: ' + b.site + ' (' + b.email + ')', body: 'Email: ' + b.email + '\nWebsite: ' + b.site + '\n' + (sent ? 'The report was sent to this person.' : 'The report could NOT be sent to this person: ' + why) + '\n\nWhat they answered and what the check found:\n\n' + b.summary + '\n\nPress Reply to write to them.', attachments: [file()] });
    return answer({ ok: sent, error: sent ? '' : 'client' });
  } catch (x) { return answer({ ok: false, error: String(x).slice(0, 100) }); }
}

function forClient(site) {
  return 'Hi,\n\nThank you for using my free website check. Your full report for ' + site + ' is attached as a PDF.\n\n' +
    'A good place to start is the first point under "What to fix first". If you would like a second opinion, reply to this email or pick a time for a free 30-minute call:\n' + CALL + '\n\nYou can also message me on WhatsApp:\n' + WHATSAPP + '\n\n' +
    'Best regards,\nRaju Bepari\nGoogle Ads and tracking specialist\n' + SITE + '\n\nYou get this email because this address was entered on my website check. If that was not you, you can ignore it.';
}
function toHtml(t) {
  var s = t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/(https:\/\/[^\s]+)/g, '<a href="$1">$1</a>').replace(/\n\n/g, '</p><p>').replace(/\n/g, '<br>');
  return '<div style="font:16px/1.6 Arial,sans-serif;color:#1c1e3a;max-width:560px"><p>' + s + '</p></div>';
}
function answer(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
