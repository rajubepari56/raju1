/* Qualifying contact form. Validates in the browser for a good experience (the server and n8n validate again),
   then sends the message to Raju's own server (data-endpoint), or to his inbox (data-backup) when that does not answer. If neither confirms it, the visitor gets
   a ready message for WhatsApp or email, so nothing is lost. Without data-endpoint it posts to /api/lead, or Netlify Forms. */
(function () {
  'use strict';
  var form = document.getElementById('contact-form');
  if (!form) return;
  var summary = document.getElementById('form-summary'), live = document.getElementById('form-live');
  var btn = document.getElementById('form-submit'), label = btn.querySelector('.btn__label');
  var phoneWrap = document.getElementById('phone-wrap'), phone = document.getElementById('f-phone');
  var started = Date.now(), sending = false, TIMEOUT = 12000;
  var KEY = 'rb_form_entries', EVT = 'rb_lead_event';

  var LABELS = { name: 'Name', email: 'Email', website: 'Website', business_type: 'Type of business', service: 'Help with', goal: 'What I want most', budget: 'Monthly ad budget', preferred_contact: 'Reply by', phone: 'WhatsApp number', message: 'Message' };
  var EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

  function uuid() { try { return crypto.randomUUID(); } catch (e) { return 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); } }
  var sid = null;
  try { sid = sessionStorage.getItem('rb_lead_sid'); } catch (e) {}
  if (!sid) { sid = uuid(); try { sessionStorage.setItem('rb_lead_sid', sid); } catch (e) {} }
  form.elements['submission_id'].value = sid;
  form.elements['page'].value = location.pathname;

  try {
    var qp = new URLSearchParams(location.search);
    var slug = qp.get('service');
    if (slug) { var opt = form.querySelector('option[data-slug="' + slug.replace(/[^a-z0-9-]/gi, '') + '"]'); if (opt) opt.selected = true; }
    var src = qp.get('source'); if (src) form.elements['source'].value = src.replace(/[^a-z0-9_-]/gi, '').slice(0, 60);
  } catch (e) {}

  /* WhatsApp number only matters when WhatsApp is the preferred contact */
  function syncPhone() {
    var wa = form.elements['preferred_contact'].value === 'WhatsApp';
    phoneWrap.hidden = !wa; phone.required = wa;
  }
  [].forEach.call(form.querySelectorAll('input[name=preferred_contact]'), function (r) { r.addEventListener('change', syncPhone); });
  syncPhone();

  function field(name) { return form.elements[name]; }
  function errEl(name) { return document.getElementById('e-' + name); }
  function setErr(name, msg) {
    var el = field(name), e = errEl(name); if (!el || !e) return;
    if (msg) { e.textContent = msg; e.hidden = false; el.setAttribute('aria-invalid', 'true'); }
    else { e.textContent = ''; e.hidden = true; el.removeAttribute('aria-invalid'); }
  }
  function checks() {
    var v = function (n) { return (field(n).value || '').trim(); }, e = {};
    if (v('name').length < 2) e.name = 'Please enter your name.';
    if (!EMAIL.test(v('email'))) e.email = 'Please enter a valid email address, for example name@company.com.';
    var w = v('website').replace(/^https?:\/\//i, '');
    if (!/^[^\s\/]+\.[^\s\/]{2,}/.test(w)) e.website = 'Please enter your website address, for example example.com.';
    if (!v('business_type')) e.business_type = 'Please choose the kind of business.';
    if (!v('service')) e.service = 'Please choose what you need help with.';
    if (!v('goal')) e.goal = 'Please choose what you want most.';
    if (form.elements['preferred_contact'].value === 'WhatsApp' && !/^\+?[0-9 ()\-]{7,20}$/.test(v('phone'))) e.phone = 'Please enter your WhatsApp number with the country code.';
    if (!field('consent').checked) e.consent = 'Please tick the box so I may reply to you.';
    return e;
  }
  function showErrors(errs) {
    Object.keys(LABELS).concat(['consent']).forEach(function (n) { setErr(n, errs[n] || ''); });
    var keys = Object.keys(errs);
    if (!keys.length) { summary.hidden = true; summary.textContent = ''; live.textContent = ''; return true; }
    summary.textContent = keys.length === 1 ? 'Please fix one thing before sending.' : 'Please fix ' + keys.length + ' things before sending.';
    summary.hidden = false; summary.className = 'form-summary'; live.textContent = summary.textContent;
    var first = field(keys[0]); if (first && first.focus) first.focus();
    return false;
  }
  form.addEventListener('input', function (ev) { var n = ev.target.name; if (n && errEl(n) && !errEl(n).hidden) { var e = checks(); setErr(n, e[n] || ''); } });
  form.addEventListener('change', function (ev) { var n = ev.target.name; if (n && errEl(n) && !errEl(n).hidden) { var e = checks(); setErr(n, e[n] || ''); } });

  function setSending(on) {
    sending = on; btn.disabled = on; btn.setAttribute('aria-busy', on ? 'true' : 'false'); form.classList.toggle('is-sending', on);
    label.textContent = on ? 'Sending...' : 'Send my message';
    live.textContent = on ? 'Sending your message...' : '';
  }
  function problem(msg, withFallback) {
    summary.className = 'form-summary form-summary--error'; summary.textContent = '';
    summary.appendChild(document.createTextNode(msg));
    if (withFallback) {
      var text = 'Hi Raju, I tried the website form. ' + ['name', 'email', 'website', 'service'].map(function (k) { return LABELS[k] + ': ' + field(k).value; }).join('. ');
      var wa = document.createElement('a'); wa.href = 'https://wa.me/' + (form.getAttribute('data-wa') || '') + '?text=' + encodeURIComponent(text); wa.target = '_blank'; wa.rel = 'noopener'; wa.textContent = 'message me on WhatsApp';
      var mail = document.createElement('a'); mail.href = 'mailto:' + (form.getAttribute('data-mail') || '') + '?subject=' + encodeURIComponent('Website enquiry') + '&body=' + encodeURIComponent(text); mail.textContent = 'email me';
      summary.appendChild(document.createTextNode(' Your answers are still on this page. You can resend, or '));
      summary.appendChild(wa); summary.appendChild(document.createTextNode(' or ')); summary.appendChild(mail); summary.appendChild(document.createTextNode('.'));
    }
    summary.hidden = false; summary.focus();
  }

  function payload() {
    var o = { elapsed_ms: Date.now() - started, 'bot-field': form.elements['bot-field'].value };
    ['name', 'email', 'website', 'business_type', 'service', 'budget', 'goal', 'message', 'phone', 'source', 'page', 'submission_id'].forEach(function (k) { o[k] = field(k).value; });
    o.preferred_contact = form.elements['preferred_contact'].value; o.consent = field('consent').checked;
    o.website = (o.website || '').trim(); if (o.website && !/^https?:\/\//i.test(o.website)) o.website = 'https://' + o.website;
    return o;
  }
  function timed(url, opt, wait) {
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, wait || TIMEOUT); opt.signal = ctl.signal;
    return fetch(url, opt).finally(function () { clearTimeout(t); });
  }
  function viaNetlifyForms(o) {
    var body = new URLSearchParams(); body.append('form-name', 'contact');
    Object.keys(o).forEach(function (k) { if (k !== 'elapsed_ms') body.append(k, k === 'consent' ? 'on' : o[k]); });
    return timed('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() });
  }
  /* Raju's own server keeps the message for his list */
  function viaServer(url, o) {
    return timed(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) })
      .then(function (res) { return res.json().then(function (j) { if (res.status === 422 && j.fields) return j; if (!res.ok || !j.ok) throw new Error('server_' + res.status); return j; }); });
  }
  /* A copy straight to the inbox. This service can be slow, so it is only the backup. */
  function viaInbox(url, o, wait) {
    var body = new URLSearchParams({ _subject: 'Website enquiry from ' + o.name, _template: 'table', _captcha: 'false', _honey: o['bot-field'], email: o.email });
    Object.keys(LABELS).forEach(function (k) { if (o[k] && k !== 'email') body.append(LABELS[k], o[k]); });
    return timed(url, { method: 'POST', headers: { Accept: 'application/json' }, body: body, keepalive: true }, wait)
      .then(function (res) { return res.json().then(function (j) { if (!res.ok || String(j.success) !== 'true') throw new Error('not_confirmed'); }); });
  }
  /* Hosting without a server (GitHub Pages): the visitor sends the ready-made message from their own WhatsApp or email */
  function handOver(o) {
    var text = 'Hi Raju,\n\n' + Object.keys(LABELS).filter(function (k) { return o[k]; }).map(function (k) { return LABELS[k] + ': ' + o[k]; }).join('\n');
    var links = [['WhatsApp', 'https://wa.me/' + (form.getAttribute('data-wa') || '') + '?text=' + encodeURIComponent(text)], ['Email', 'mailto:' + (form.getAttribute('data-mail') || '') + '?subject=' + encodeURIComponent('Website enquiry from ' + o.name) + '&body=' + encodeURIComponent(text)]];
    if (o.preferred_contact !== 'WhatsApp') links.reverse();
    summary.className = 'form-summary form-summary--next'; summary.textContent = '';
    var p = document.createElement('p'), row = document.createElement('div'); row.className = 'btns';
    live.textContent = 'One last step: see the green box above.'; p.textContent = 'One last step. Your message is ready, but it is not sent yet. Open it and press send.';
    links.forEach(function (l, i) { var a = document.createElement('a'); a.className = 'btn' + (i ? ' btn--ghost' : l[0] === 'WhatsApp' ? ' btn--wa' : ''); a.href = l[1]; if (l[0] === 'WhatsApp') { a.target = '_blank'; a.rel = 'noopener'; } a.textContent = 'Send by ' + l[0]; row.appendChild(a); });
    summary.appendChild(p); summary.appendChild(row); summary.hidden = false; summary.focus();
    summary.scrollIntoView({ block: 'center' });
  }
  function success(o) {
    var entries = []; Object.keys(LABELS).forEach(function (k) { if (o[k]) entries.push([LABELS[k], String(o[k])]); });
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), entries: entries, service: o.service }));
      sessionStorage.setItem(EVT, JSON.stringify({ service_name: o.service, business_type: o.business_type, budget_range: o.budget || 'not_given', form_location: o.page || location.pathname, email: o.email.trim().toLowerCase() }));
      sessionStorage.removeItem('rb_lead_sid');
    } catch (e) {}
    live.textContent = 'Sent. Taking you to the confirmation page.';
    location.href = '/thank-you/';
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (sending) return;                                   // duplicate-click guard
    if (form.elements['bot-field'].value) return;          // honeypot filled: do nothing
    if (!showErrors(checks())) return;
    if (!navigator.onLine) { problem('You appear to be offline. Please reconnect and try again.', false); return; }
    var o = payload();
    var server = form.getAttribute('data-endpoint'), backup = form.getAttribute('data-backup');
    if (server) {
      setSending(true); summary.hidden = true;
      viaServer(server, o).then(function (j) {
        if (j.fields) { setSending(false); showErrors(j.fields); return; }
        if (j.collected || !backup) { success(o); return; }
        var gone = false, go = function () { if (!gone) { gone = true; success(o); } };           // the message is safe already: do not make the visitor wait for the copy
        viaInbox(backup, o, 20000).then(go, go); setTimeout(go, 2500);
      }, function () {
        if (!backup) { setSending(false); handOver(o); return; }
        viaInbox(backup, o, 25000).then(function () { success(o); }, function () { setSending(false); handOver(o); });
      });
      return;
    }
    if (form.getAttribute('data-static')) { handOver(o); return; }
    setSending(true); summary.hidden = true;
    timed('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) })
      .then(function (res) {
        if (res.status === 404 || res.status === 405) {      // function not deployed (for example a ZIP deploy): use Netlify Forms instead
          return viaNetlifyForms(o).then(function (r2) { if (!r2.ok) throw new Error('fallback_' + r2.status); success(o); });
        }
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (res.ok && data.ok) { success(o); return; }
          if (res.status === 422 && data.fields) { setSending(false); showErrors(data.fields); return; }
          if (res.status === 429) { setSending(false); problem('Too many enquiries from this connection. Please wait a little and try again, or message me on WhatsApp.', true); return; }
          throw new Error('server_' + res.status);
        });
      })
      .catch(function (err) {
        setSending(false);
        var timeout = err && err.name === 'AbortError';
        problem(timeout ? 'The request took too long, so I cannot confirm it arrived.' : 'Sorry, your message could not be sent right now.', true);
      });
  });
})();
