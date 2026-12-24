/* Shared script: click tracking for Tag Manager, cookie choice, mobile menu and the moving parts of the pages. */
(function () {
  'use strict';
  var d = document, w = window, calm = d.documentElement.classList.contains('calm'), soft = d.documentElement.classList.contains('soft');
  w.dataLayer = w.dataLayer || [];
  function push(o) { w.dataLayer.push(o); }

  /* click tracking: same event names as before, so existing Tag Manager triggers keep working */
  d.addEventListener('click', function (e) {
    var el = e.target.closest('[data-event]'); if (!el) return;
    var ev = el.getAttribute('data-event'), loc = el.getAttribute('data-link-location') || '', p = { event: ev };
    if (ev === 'whatsapp_click') { p.link_location = loc; p.service_name = el.getAttribute('data-service') || 'General'; p.page_path = location.pathname; }
    else if (ev === 'email_click') { p.link_location = loc; p.page_path = location.pathname; }
    else if (ev === 'upwork_click' || ev === 'booking_click') { p.link_location = loc; }
    else if (ev === 'social_click') { p.platform = el.getAttribute('data-platform') || ''; }
    else if (ev === 'cta_click') { p.cta_text = el.getAttribute('data-cta-text') || el.textContent.trim(); p.link_location = loc; }
    else return;
    push(p);
  });
  d.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="mailto:"]');
    if (a && !a.hasAttribute('data-event')) push({ event: 'email_click', link_location: 'other', page_path: location.pathname });
  });
  d.addEventListener('toggle', function (e) {
    var t = e.target;
    if (t.matches && t.matches('details[data-faq]') && t.open) push({ event: 'faq_open', question: t.getAttribute('data-faq') });
  }, true);

  /* cookie choice */
  var banner = d.getElementById('consent'), KEY = 'rb_consent', saved = null;
  function gtag() { w.dataLayer.push(arguments); }
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  if (banner && !saved) banner.hidden = false;
  d.addEventListener('click', function (e) {
    var b = e.target.closest('[data-consent]');
    if (b) {
      var s = b.getAttribute('data-consent') === 'accept' ? 'granted' : 'denied';
      try { localStorage.setItem(KEY, s); } catch (x) {}
      gtag('consent', 'update', { ad_storage: s, ad_user_data: s, ad_personalization: s, analytics_storage: s });
      if (banner) banner.hidden = true;
    }
    if (banner && e.target.closest('[data-consent-open]')) banner.hidden = false;
  });

  /* menu: phone button and the two drop-downs */
  var btn = d.querySelector('.nav-toggle'), nav = d.getElementById('nav');
  if (btn && nav) {
    var setMenu = function (o) { nav.classList.toggle('open', o); btn.setAttribute('aria-expanded', o ? 'true' : 'false'); };
    btn.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
    var shut = function (keep) { [].forEach.call(nav.querySelectorAll('.nav__dd.open'), function (x) { if (x !== keep) { x.classList.remove('open'); x.querySelector('.nav__dd-btn').setAttribute('aria-expanded', 'false'); } }); };
    [].forEach.call(nav.querySelectorAll('.nav__dd-btn'), function (b) { b.addEventListener('click', function () { shut(b.parentNode); b.setAttribute('aria-expanded', b.parentNode.classList.toggle('open') ? 'true' : 'false'); }); });
    d.addEventListener('click', function (e) { if (!e.target.closest('.nav__dd')) shut(); });
    d.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; shut(); if (d.activeElement && d.activeElement.closest('.nav__menu')) d.activeElement.blur(); if (nav.classList.contains('open')) { setMenu(false); btn.focus(); } });
  }

  /* floating message button */
  var mw = d.getElementById('msgw'), mb = d.getElementById('msgw-btn'), mp = d.getElementById('msgw-panel');
  if (mw && mb && mp) {
    var setMsg = function (o, focus) { mp.hidden = !o; mb.setAttribute('aria-expanded', o ? 'true' : 'false'); if (focus) (o ? mp.querySelector('a') : mb).focus(); };
    mb.addEventListener('click', function () { setMsg(mp.hidden, true); });
    mp.querySelector('.msgw__close').addEventListener('click', function () { setMsg(false, true); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !mp.hidden) setMsg(false, true); });
    d.addEventListener('click', function (e) { if (!mp.hidden && !mw.contains(e.target)) setMsg(false); });
    mp.addEventListener('click', function (e) { if (e.target.closest('a')) setTimeout(function () { setMsg(false); }, 50); });
  }

  /* back to top */
  var tt = d.getElementById('totop');
  if (tt) {
    var ring = tt.querySelector('.totop__bar'), busy = false, upd = function () { busy = false; var y = w.pageYOffset, h = d.documentElement.scrollHeight - w.innerHeight; tt.classList.toggle('show', y > 500); if (h > 0) ring.style.strokeDashoffset = String(100 - Math.min(100, y / h * 100)); };
    w.addEventListener('scroll', function () { if (!busy) { busy = true; w.requestAnimationFrame(upd); } }, { passive: true }); upd();
    tt.addEventListener('click', function () { w.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); });
  }
  var pl = d.getElementById('preloader'); if (pl) setTimeout(function () { pl.remove(); }, 1000);

  /* everything below only moves when it is on screen, and stays still for people who ask for less motion */
  /* footer switch: moving pictures on or off. When the visitor's computer asks for less motion, the site keeps the small movements and leaves out the big ones (class "soft"). */
  var mo = d.getElementById('motion-btn');
  if (mo) { mo.textContent = calm ? 'Turn motion on' : 'Turn motion off'; mo.addEventListener('click', function () { try { w.localStorage.setItem('rb_motion', calm ? 'on' : 'off'); } catch (e) {} location.reload(); }); }
  var RB = w.RB = { calm: calm, soft: soft };
  function onSee(list, amount, fn) {
    list = [].slice.call(list); if (!list.length) return;
    if (!('IntersectionObserver' in w)) { list.forEach(fn); return; }
    var o = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { o.unobserve(e.target); fn(e.target); } }); }, amount ? { threshold: amount } : { rootMargin: "0px 0px -8% 0px" });
    list.forEach(function (n) { o.observe(n); });
  }
  /* numbers count up to the value that is already in the page */
  RB.count = function (box) {
    if (calm) return;
    [].forEach.call(box.querySelectorAll('[data-count]'), function (n) {
      var end = +n.getAttribute('data-count'), tail = n.textContent.replace(/^[\d,]+/, ''), t0 = null;
      (function step(t) { if (t0 === null && t) t0 = t; var k = t0 === null ? 0 : Math.min(1, (t - t0) / 1000); n.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + tail; if (k < 1) w.requestAnimationFrame(step); })();
    });
  };
  RB.onSee = onSee; RB.push = push;
  var rv = [].slice.call(d.querySelectorAll('.reveal'));
  rv.forEach(function (n) { var k = 0, s = n; while ((s = s.previousElementSibling)) if (s.classList.contains('reveal')) k++; n.style.setProperty('--i', k % 6); });
  onSee(rv, 0, function (n) { n.classList.add('in'); if (n.querySelector('[data-count]')) RB.count(n); });

  /* cards tilt, buttons lean and the closing band glows toward the mouse */
  if (!calm && !soft && w.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    [].forEach.call(d.querySelectorAll('.tilt'), function (c) {
      c.addEventListener('pointermove', function (e) { var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, s = c.style; s.setProperty('--ry', ((x - .5) * 8) + 'deg'); s.setProperty('--rx', ((.5 - y) * 8) + 'deg'); s.setProperty('--mx', x * 100 + '%'); s.setProperty('--my', y * 100 + '%'); });
      c.addEventListener('pointerleave', function () { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
    });
    [].forEach.call(d.querySelectorAll('.magnetic'), function (b) {
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * .2) + 'px,' + ((e.clientY - r.top - r.height / 2) * .3) + 'px)'; });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
    [].forEach.call(d.querySelectorAll('[data-glow]'), function (n) { n.addEventListener('pointermove', function (e) { var r = n.getBoundingClientRect(); n.style.setProperty('--gx', (e.clientX - r.left) + 'px'); n.style.setProperty('--gy', (e.clientY - r.top) + 'px'); }); });

    /* round cursor that shows what a click does */
    var dot = d.createElement('div'), cr = d.createElement('div'); dot.className = 'cursor-dot'; cr.className = 'cursor-ring';
    [cr, dot].forEach(function (n) { n.setAttribute('aria-hidden', 'true'); d.body.appendChild(n); });
    var mx = -100, my = -100, rx = -100, ry = -100, live = false, moving = false, TYPE = 'input:not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]),textarea';
    var stateOf = function (t) {
      if (!t || !t.closest) return 'default';
      if (t.closest(TYPE) || t.closest('.idc-card,.hr-hit')) return 'text';
      if (t.closest('#contact-form') && !t.closest('button,a')) return 'text';   // nothing may cover the tick boxes and lists of the form
      if (t.closest('select')) return 'select';
      var a = t.closest('a,button,summary,label'); if (a) return a.tagName === 'A' && (a.target === '_blank' || a.host !== location.host && /^http/.test(a.href)) ? 'ext' : 'link';
      return 'default';
    };
    var loop = function () { rx += (mx - rx) * .22; ry += (my - ry) * .22; dot.style.transform = 'translate(' + mx + 'px,' + my + 'px)'; cr.style.transform = 'translate(' + rx + 'px,' + ry + 'px)'; moving = Math.abs(mx - rx) + Math.abs(my - ry) > .3; if (moving) w.requestAnimationFrame(loop); };
    w.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; mx = e.clientX; my = e.clientY; if (!live) { live = true; d.body.classList.add('cursor-on'); rx = mx; ry = my; dot.style.opacity = cr.style.opacity = 1; } cr.setAttribute('data-state', stateOf(e.target)); if (!moving) { moving = true; w.requestAnimationFrame(loop); } }, { passive: true });
    d.addEventListener('pointerdown', function () { cr.classList.add('down'); }); d.addEventListener('pointerup', function () { cr.classList.remove('down'); });
    d.documentElement.addEventListener('pointerleave', function () { live = false; d.body.classList.remove('cursor-on'); dot.style.opacity = cr.style.opacity = 0; });
  }

  /* pick your problem: tabs on wide screens, fold-outs on phones. It moves on by itself until someone picks. */
  var pk = d.getElementById('pick');
  if (pk) {
    var items = [].slice.call(pk.children), at = 0, timer = null, seen = false, hands = calm, wide = w.matchMedia('(min-width: 861px)');
    var open = function (i, close) {
      items.forEach(function (n, k) { var on = k === i && !close; n.classList.remove('play'); n.classList.toggle('is-on', on); n.querySelector('button').setAttribute('aria-expanded', on ? 'true' : 'false'); });
      at = i; void pk.offsetWidth; if (seen) items[i].classList.add('play');
      clearTimeout(timer); var auto = seen && !hands && wide.matches; pk.classList.toggle('is-auto', auto);
      if (auto) timer = setTimeout(function () { open((at + 1) % items.length); }, 6500);
    };
    items.forEach(function (n, i) {
      n.querySelector('button').addEventListener('click', function () { hands = true; open(i, !wide.matches && n.classList.contains('is-on')); push({ event: 'cta_click', cta_text: 'Picked: ' + this.textContent.trim(), link_location: 'home_services' }); });
    });
    pk.addEventListener('focusin', function (e) { if (e.target.matches(':focus-visible')) { hands = true; clearTimeout(timer); pk.classList.remove('is-auto'); } });
    pk.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { clearTimeout(timer); pk.classList.remove('is-auto'); } });
    pk.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && seen && !hands) { pk.classList.add('is-auto'); timer = setTimeout(function () { open((at + 1) % items.length); }, 6500); } });
    if (wide.addEventListener) wide.addEventListener('change', function () { if (!pk.querySelector('.is-on')) open(0); });
    onSee([pk], .3, function () { seen = true; open(0); });
  }

  /* steps light up one after another */
  var stp = d.querySelector('.steps');
  if (stp && !calm) onSee([stp], .4, function () { var li = stp.children, k = 0; (function go() { if (!d.hidden) { [].forEach.call(li, function (x, i) { x.classList.toggle('on', i === k % li.length); }); k++; } setTimeout(go, 1600); })(); });

  /* client reviews: a slider. Long reviews are shortened, with a button to open them. */
  [].forEach.call(d.querySelectorAll('[data-slider]'), function (box) {
    var tr = box.querySelector('.sld__track'), it = tr.children, bar = box.querySelector('.sld__bar i'), stop = calm, over = false, timer;
    function step() { return it.length > 1 ? it[1].offsetLeft - it[0].offsetLeft : tr.clientWidth; }
    function end() { return tr.scrollWidth - tr.clientWidth; }
    function move(n) {
      var x = tr.scrollLeft, to = n > 0 && x >= end() - 4 ? 0 : n < 0 && x <= 4 ? end() : (Math.round(x / step()) + n) * step();                  // after the last one it starts again
      tr.scrollTo({ left: to, behavior: calm ? 'auto' : 'smooth' });
    }
    function draw() { var part = tr.clientWidth / tr.scrollWidth, e = end(); bar.style.width = part * 100 + '%'; bar.style.transform = 'translateX(' + (e > 0 ? tr.scrollLeft / e * (1 / part - 1) * 100 : 0) + '%)'; }
    function halt() { stop = true; clearInterval(timer); }
    [].forEach.call(box.querySelectorAll('.sld__b'), function (b) { b.addEventListener('click', function () { halt(); move(+b.getAttribute('data-dir')); }); });
    tr.addEventListener('keydown', function (e) { if (e.target !== tr) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); halt(); move(e.key === 'ArrowRight' ? 1 : -1); } });
    tr.addEventListener('scroll', draw, { passive: true }); w.addEventListener('resize', draw);
    tr.addEventListener('pointerdown', halt); tr.addEventListener('wheel', function (e) { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) halt(); }, { passive: true });
    box.addEventListener('mouseenter', function () { over = true; }); box.addEventListener('mouseleave', function () { over = false; });
    box.addEventListener('focusin', function () { over = true; }); box.addEventListener('focusout', function () { over = false; });
    [].forEach.call(box.querySelectorAll('blockquote'), function (q) {
      if (q.textContent.trim().length < 270) return;
      var b = d.createElement('button'); b.type = 'button'; b.className = 'sld__more'; b.textContent = 'Read more'; b.setAttribute('aria-expanded', 'false'); q.classList.add('is-cut'); q.parentNode.insertBefore(b, q.nextSibling);
      b.addEventListener('click', function () { halt(); var cut = q.classList.toggle('is-cut'); b.textContent = cut ? 'Read more' : 'Show less'; b.setAttribute('aria-expanded', String(!cut)); });
    });
    draw(); if (stop) return;
    RB.onSee([box], .3, function () { if (!stop) timer = setInterval(function () { if (!over && !d.hidden) move(1); }, 4500); });
  });
})();
