/* Home page only: moving headline and the before/after chart. No outside libraries. */
(function () {
  'use strict';
  var d = document, w = window, RB = w.RB; if (!RB) return;
  var calm = RB.calm;

  /* headline comes in letter by letter; screen readers still get the plain sentence */
  var h1 = d.getElementById('hero-h1');
  if (h1 && !calm) {
    var text = h1.textContent, n = 0; h1.setAttribute('aria-label', text); h1.textContent = '';
    text.split(' ').forEach(function (word, i) {
      if (i) h1.appendChild(d.createTextNode(' '));
      var s = d.createElement('span'); s.className = 'w'; s.setAttribute('aria-hidden', 'true');
      word.split('').forEach(function (ch) { var c = d.createElement('span'); c.className = 'c'; c.style.setProperty('--n', n++); c.textContent = ch; s.appendChild(c); });
      h1.appendChild(s);
    });
  }

  /* the word that changes */
  var ro = d.getElementById('rotor');
  if (ro && !calm) {
    var words = ro.getAttribute('data-words').split('|'), i = 0;
    setInterval(function () { if (d.hidden) return; ro.classList.add('out'); setTimeout(function () { i = (i + 1) % words.length; ro.textContent = words[i]; ro.classList.remove('out'); ro.classList.add('pre'); void ro.offsetWidth; ro.classList.remove('pre'); }, 260); }, 2600);
  }

  /* the video: YouTube is loaded only after the visitor presses play */
  var vid = d.getElementById('vid');
  if (vid) vid.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault();
    var f = d.createElement('iframe'); f.title = 'Raju Bepari explains his Google Ads and tracking work'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.src = 'https://www.youtube-nocookie.com/embed/' + vid.getAttribute('data-id') + '?autoplay=1&rel=0&playsinline=1&cc_load_policy=1&start=' + vid.getAttribute('data-start');
    vid.textContent = ''; vid.appendChild(f); f.focus();
    (w.dataLayer = w.dataLayer || []).push({ event: 'video_play', video_title: 'home_intro' });
  });

  /* before and after chart */
  var ds = d.getElementById('dash');
  if (ds) {
    var REAL = [8, 11, 9, 12, 14, 13, 10, 15, 17, 16, 14, 18, 19, 21], S = { before: [3, 7, 4, 9, 5, 8, 2, 9, 12, 7, 10, 8, 14, 11], after: [8, 11, 9, 12, 13, 13, 10, 15, 16, 16, 14, 18, 19, 20] };
    var SAY = { before: 'Your report misses almost half of your real leads. You may be stopping the ads that work.', after: 'Now your report shows almost every real lead, so you can trust it and spend with confidence.' };
    var sum = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); }, line = d.getElementById('d-line'), k0 = d.getElementById('k0'), k2 = d.getElementById('k2'), cur = 'after', job = 0;
    var show = function (s, move) {
      cur = s; var col = s === 'before' ? '#EA4335' : '#4285F4', a = sum(S[s]), b = Math.round(a / sum(REAL) * 100), id = ++job;
      line.setAttribute('d', S[s].map(function (v, i) { return (i ? 'L' : 'M') + (36 + 554 * i / 13).toFixed(1) + ' ' + (206 - 190 * v / 24).toFixed(1); }).join('')); line.setAttribute('stroke', col); d.getElementById('d-key').style.background = col; d.getElementById('d-say').textContent = SAY[s];
      [].forEach.call(ds.querySelectorAll('[data-s]'), function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-s') === s ? 'true' : 'false'); });
      if (!move || calm) { k0.textContent = a; k2.textContent = b + '%'; return; }
      if (line.animate) line.animate([{ strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDasharray: 1, strokeDashoffset: 0 }], { duration: 1200, easing: 'cubic-bezier(.2,.7,.2,1)' });
      var t0 = null; (function step(t) { if (id !== job) return; if (t0 === null && t) t0 = t; var k = t0 === null ? 0 : Math.min(1, (t - t0) / 1000); k = 1 - Math.pow(1 - k, 3); k0.textContent = Math.round(a * k); k2.textContent = Math.round(b * k) + '%'; if (k < 1) w.requestAnimationFrame(step); })();
    };
    var picked = false;
    ds.addEventListener('click', function (e) { var b = e.target.closest('[data-s]'); if (!b) return; picked = true; if (b.getAttribute('data-s') !== cur) { show(b.getAttribute('data-s'), true); RB.push({ event: 'dashboard_toggle', state: cur }); } });
    if (!calm) { show('before'); RB.onSee([ds], .5, function () { show('before', true); setTimeout(function () { if (!picked) show('after', true); }, 3400); }); }
  }
})();
