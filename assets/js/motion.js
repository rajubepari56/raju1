/* Motion for every page. Uses no outside library, only runs on screen, and is gentler for people who ask for less motion. */
(function () {
  'use strict';
  var d = document, w = window, RB = w.RB; if (!RB) return;
  var calm = RB.calm, soft = RB.soft;

  /* four-color line under the menu shows how far you have read */
  var pg = d.getElementById('progress'), hero = d.querySelector('.hero__text'), wide = w.matchMedia('(min-width: 861px)'), wait = false;
  function scrolled() {
    wait = false; var y = w.pageYOffset, h = d.documentElement.scrollHeight - w.innerHeight;
    if (pg) pg.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0).toFixed(4) + ')';
    if (hero && !calm && !soft) { var on = wide.matches && y > 0 && y < 900; hero.style.transform = on ? 'translateY(' + (y * .16).toFixed(1) + 'px)' : ''; hero.style.opacity = on ? Math.max(0, 1 - Math.max(0, y - 160) / 480).toFixed(3) : ''; }
  }
  w.addEventListener('scroll', function () { if (!wait) { wait = true; w.requestAnimationFrame(scrolled); } }, { passive: true }); scrolled();
  if (calm) return;

  /* each section brings its parts in differently: up, from the sides, growing, or tipping up */
  var secs = [].slice.call(d.querySelectorAll('.sec, .cta'));
  if (!soft) secs.forEach(function (s, i) { s.setAttribute('data-mv', i % 4 + 1); });

  /* small loops only play while their section is on screen */
  if ('IntersectionObserver' in w) { var live = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('live', e.isIntersecting); }); }, { rootMargin: '80px' }); secs.forEach(function (s) { live.observe(s); }); }
  else secs.forEach(function (s) { s.classList.add('live'); });

  /* section titles rise word by word */
  [].forEach.call(d.querySelectorAll('h2.reveal'), function (h) {
    var words = h.textContent.trim().split(/\s+/); h.textContent = ''; h.classList.add('words');
    words.forEach(function (t, i) { var o = d.createElement('span'), n = d.createElement('span'); o.className = 'ww'; n.className = 'wi'; n.style.setProperty('--n', i); n.textContent = t; o.appendChild(n); if (i) h.appendChild(d.createTextNode(' ')); h.appendChild(o); });
  });

  /* network of dots behind every page headline */
  var host = d.querySelector('.hero, .head');
  if (host) {
    var cv = d.createElement('canvas'), cx = cv.getContext('2d'); cv.className = 'net'; cv.setAttribute('aria-hidden', 'true'); host.insertBefore(cv, host.firstChild);
    var small = w.matchMedia('(max-width: 860px)').matches, COUNT = small ? 24 : host.classList.contains('hero') ? 64 : 44, LINK = small ? 110 : 150, W, H, px = 0, py = 0, tx = 0, ty = 0, on = false, seen = false, last = 0, pulse = 0, P = [];
    var COL = ['66,133,244', '234,67,53', '251,188,5', '52,168,83'];
    var size = function () { var r = cv.getBoundingClientRect(), k = Math.min(2, w.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * k; cv.height = H * k; cx.setTransform(k, 0, 0, k, 0, 0); };
    size(); for (var j = 0; j < COUNT; j++) P.push({ x: Math.random() * W, y: Math.random() * H, z: .4 + Math.random() * .8, a: (Math.random() - .5) * .22, b: (Math.random() - .5) * .22, g: 0, c: COL[j % 4] });
    if ('ResizeObserver' in w) new ResizeObserver(size).observe(cv);
    if (!small && !soft) w.addEventListener('pointermove', function (e) { tx = (e.clientX / w.innerWidth - .5) * 40; ty = (e.clientY / w.innerHeight - .5) * 26; }, { passive: true });
    var frame = function (t) {
      if (!on) return; if (t - last < 30) { w.requestAnimationFrame(frame); return; } var dt = Math.min(4, (t - last) / 16.7 || 1); last = t; px += (tx - px) * .08; py += (ty - py) * .08;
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

})();
