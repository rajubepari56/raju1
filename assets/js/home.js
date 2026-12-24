/* Home page only: moving headline, network of dots behind it, and the before/after chart. No outside libraries. */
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

  /* network of dots behind the headline */
  var cv = d.getElementById('hero-net'), cx = cv && !calm && cv.getContext('2d');
  if (cx) {
    var small = w.matchMedia('(max-width: 860px)').matches, COUNT = small ? 26 : 64, LINK = small ? 110 : 150, W, H, px = 0, py = 0, tx = 0, ty = 0, on = false, seen = false, last = 0, pulse = 0, P = [];
    var COL = ['66,133,244', '234,67,53', '251,188,5', '52,168,83'];
    var size = function () { var r = cv.getBoundingClientRect(), k = Math.min(2, w.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * k; cv.height = H * k; cx.setTransform(k, 0, 0, k, 0, 0); };
    size(); for (var j = 0; j < COUNT; j++) P.push({ x: Math.random() * W, y: Math.random() * H, z: .4 + Math.random() * .8, a: (Math.random() - .5) * .22, b: (Math.random() - .5) * .22, g: 0, c: COL[j % 4] });
    if ('ResizeObserver' in w) new ResizeObserver(size).observe(cv);
    if (!small) w.addEventListener('pointermove', function (e) { tx = (e.clientX / w.innerWidth - .5) * 40; ty = (e.clientY / w.innerHeight - .5) * 26; }, { passive: true });
    var frame = function (t) {
      if (!on) return; var dt = Math.min(3, (t - last) / 16.7 || 1); last = t; px += (tx - px) * .04; py += (ty - py) * .04;
      if (t > pulse) { P[Math.random() * COUNT | 0].g = 1; pulse = t + 420; }
      cx.clearRect(0, 0, W, H);
      P.forEach(function (p) { p.x += p.a * dt; p.y += p.b * dt; if (p.x < -20 || p.x > W + 20) p.a *= -1; if (p.y < -20 || p.y > H + 20) p.b *= -1; p.g *= .97; p.X = p.x + px * p.z; p.Y = p.y + py * p.z; });
      cx.lineWidth = 1;
      for (var m = 0; m < COUNT; m++) for (var k = m + 1; k < COUNT; k++) { var dx = P[m].X - P[k].X, dy = P[m].Y - P[k].Y, q = dx * dx + dy * dy; if (q < LINK * LINK) { cx.strokeStyle = 'rgba(143,148,255,' + ((1 - Math.sqrt(q) / LINK) * (.2 + P[m].g * .4)).toFixed(3) + ')'; cx.beginPath(); cx.moveTo(P[m].X, P[m].Y); cx.lineTo(P[k].X, P[k].Y); cx.stroke(); } }
      P.forEach(function (p) { cx.fillStyle = p.g > .06 ? 'rgba(' + p.c + ',' + (.45 + p.g * .55) + ')' : 'rgba(143,148,255,.45)'; cx.beginPath(); cx.arc(p.X, p.Y, 1.4 * p.z + p.g * 3, 0, 7); cx.fill(); });
      w.requestAnimationFrame(frame);
    };
    var sync = function () { var s = seen && !d.hidden; if (s && !on) { on = true; w.requestAnimationFrame(frame); } else if (!s) on = false; };
    new IntersectionObserver(function (e) { seen = e[0].isIntersecting; sync(); }).observe(cv); d.addEventListener('visibilitychange', sync);
  }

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
