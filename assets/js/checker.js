/* Free website check: sends the address to /api/scan and shows the report. */
(function () {
  'use strict';
  var d = document, form = d.querySelector('form[data-checker]'); if (!form) return;
  var out = d.getElementById('tc-out'), demo = d.getElementById('tc-demo'), input = d.getElementById('tc-url'), err = d.getElementById('tc-err'), btn = form.querySelector('button');
  var API = form.getAttribute('data-api') || '/api/scan', WA = form.getAttribute('data-wa'), BOOK = form.getAttribute('data-book'), busy = false, timers = [];
  function push(e, o) { (window.dataLayer = window.dataLayer || []).push(Object.assign({ event: e }, o || {})); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }

  /* the PHP backend (hostinger/) still answers in the older shape: turn that into the same report */
  function upgrade(j) {
    if (j.checks) return j;
    var bad = (j.issues || []).filter(function (i) { return i.level !== 'info'; });
    j.checks = bad.map(function (i) { return { status: i.level === 'bad' ? 'bad' : 'warn', title: i.title, text: i.text, fix: '' }; })
      .concat((j.events || []).filter(function (e) { return e.ok; }).map(function (e) { return { status: 'ok', title: e.label, text: 'I can see that this is counted.', fix: '' }; }));
    j.tools = (j.tags || []).filter(function (t) { return t.ok; }); j.pages = [j.page]; j.score = null; j.blocked = j.incomplete || '';
    j.headline = bad.length ? 'I found ' + bad.length + ' thing' + (bad.length > 1 ? 's' : '') + ' to look at.' : 'Your set-up looks good.';
    return j;
  }

  var GROUPS = [['bad', 'Fix these first'], ['warn', 'Check these'], ['ok', 'This works']];
  function report(j, sample) {
    j = upgrade(j);
    var name = host(j.page), n = {}, h;
    j.checks.forEach(function (c) { n[c.status] = (n[c.status] || 0) + 1; });
    h = '<div class="rep__top"><p class="rep__site">' + (sample ? 'Example report' : 'Website check: <b>' + esc(name) + '</b>') + '</p><h2>' + esc(j.headline) + '</h2>' +
      (j.score == null ? '' : '<div class="rep__score"><p><b data-count="' + j.score + '">' + j.score + '</b> out of 100</p><span class="rep__bar"><i style="--w:' + j.score + '%"></i></span></div>') + '</div>';
    if (j.blocked) h += '<p class="rep__note">' + esc(j.blocked) + ' So I will not guess a result. Send me your address and I will check it by hand.</p>';
    GROUPS.forEach(function (g, gi) {
      var list = j.checks.filter(function (c) { return c.status === g[0]; }); if (!list.length) return;
      h += '<h3>' + g[1] + '</h3><ul class="rep__list rep__list--' + g[0] + '">' + list.map(function (c, i) {
        return '<li><details' + (gi === 0 && i === 0 ? ' open' : '') + '><summary><span>' + esc(c.title) + '</span></summary><p>' + esc(c.text) + '</p>' + (c.fix ? '<p><b>What to do:</b> ' + esc(c.fix) + '</p>' : '') + '</details></li>';
      }).join('') + '</ul>';
    });
    if (j.tools && j.tools.length) h += '<h3>Tools I found on the website</h3><ul class="rep__tools">' + j.tools.map(function (t) { return '<li>' + esc(t.name) + (t.detail && !sample ? ' <small>' + esc(t.detail) + '</small>' : '') + '</li>'; }).join('') + '</ul>';
    h += '<p class="rep__small">' + (sample ? 'This is a made-up website, to show what your report looks like.' : 'I read ' + (j.pages.length === 1 ? '1 page' : j.pages.length + ' pages') + ' (' + j.pages.map(function (p) { try { return esc(new URL(p).pathname); } catch (e) { return ''; } }).join(', ') + ') and what your website shows to everyone. Some things load only after a click, a login or a cookie choice, so this check can miss them. Only a real test proves that each action is counted.') + '</p>';
    if (!sample) {
      var top = j.checks.filter(function (c) { return c.status === 'bad'; }).slice(0, 3).map(function (c) { return '- ' + c.title; }).join('\n');
      var msg = 'Hi Raju, I checked ' + name + ' on your website.' + (j.score == null ? '' : ' It got ' + j.score + ' out of 100.') + (top ? '\n' + top : '') + '\nCan you help me fix it?';
      h += '<div class="rep__cta"><p><b>Want me to fix this for you?</b> Send me this report. I will look at it myself and tell you the first step.</p><div class="btns">' +
        '<a class="btn btn--wa" href="https://wa.me/' + esc(WA) + '?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener" data-event="whatsapp_click" data-link-location="tracker_result" data-service="Website check">Send this report on WhatsApp</a>' +
        '<a class="btn btn--ghost" href="' + esc(BOOK || '/contact/') + '" target="_blank" rel="noopener" data-event="booking_click" data-link-location="tracker_result">Book a free 30-minute call</a></div></div>';
    }
    return h;
  }
  function show(box, html) { box.className = 'rep'; box.innerHTML = html; box.hidden = false; void box.offsetWidth; box.classList.add('is-in'); if (window.RB && window.RB.count) window.RB.count(box); }

  var STEPS = ['Opening your website', 'Looking for forms, phone numbers and bookings', 'Reading what your tracking tools do', 'Writing your report'];
  function wait(on) {
    timers.forEach(clearTimeout); timers = [];
    if (!on) return;
    out.className = 'rep rep--wait'; out.hidden = false;
    out.innerHTML = '<ol role="status">' + STEPS.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>';
    var li = out.querySelectorAll('li'); li[0].className = 'now';
    [900, 2400, 4200].forEach(function (t, i) { timers.push(setTimeout(function () { li[i].className = 'done'; li[i + 1].className = 'now'; }, t)); });
  }
  function fail(msg, byHand) {
    show(out, '<div class="rep__top"><h2>' + esc(msg) + '</h2></div>' + (byHand ? '<p class="rep__note">Send me your address and I will check it by hand.</p><div class="btns"><a class="btn" href="/contact/?service=audit">Send me a message</a></div>' : ''));
  }
  function run(url) {
    if (busy) return; busy = true; err.hidden = true; btn.disabled = true;
    var type = form.querySelector('input[name=type]:checked').value, started = Date.now();
    if (demo) demo.hidden = true;
    wait(true); push('tracker_scan_start', { link_location: 'tc' });
    try { out.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
    fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: url, type: type }) })
      .then(function (r) { if (!/json/.test(r.headers.get('content-type') || '')) throw new Error('offline'); return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) { return new Promise(function (go) { setTimeout(function () { go(x); }, Math.max(0, 1600 - (Date.now() - started))); }); })
      .then(function (x) {
        wait(false);
        if (!x.ok) { fail(x.j.error || 'The check did not work.', false); push('tracker_scan_error'); return; }
        show(out, report(x.j)); push('tracker_scan_done', { score: x.j.score, problems: x.j.checks.filter(function (c) { return c.status === 'bad'; }).length });
        try { out.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
      })
      .catch(function () { wait(false); fail('The check is not working right now.', true); push('tracker_scan_error'); })
      .then(function () { busy = false; btn.disabled = false; });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault(); var v = input.value.trim();
    if (!/^\S+\.\S{2,}$/.test(v)) { err.textContent = 'Enter your website address, like yourwebsite.com.'; err.hidden = false; input.focus(); return; }
    run(v);
  });
  var data = d.getElementById('tc-sample'); if (demo && data) show(demo, report(JSON.parse(data.textContent), true));
  var q = new URLSearchParams(location.search), site = q.get('url');
  if (q.get('type') === 'store') form.querySelector('input[value=store]').checked = true;
  if (site) { input.value = site; if (/^\S+\.\S{2,}$/.test(site.trim())) run(site.trim()); }
})();
