/* Shared script: click tracking for Tag Manager, cookie choice, mobile menu and the moving parts of the pages. */
(function () {
  'use strict';
  var d = document, w = window;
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

  /* mobile menu */
  var btn = d.querySelector('.menu'), nav = d.getElementById('nav');
  if (btn && nav) {
    var setMenu = function (o) { nav.classList.toggle('open', o); btn.setAttribute('aria-expanded', o ? 'true' : 'false'); btn.textContent = o ? 'Close' : 'Menu'; };
    btn.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); btn.focus(); } });
  }

  /* everything below only moves when it is on screen, and stays still for people who ask for less motion */
  var calm = w.matchMedia('(prefers-reduced-motion: reduce)').matches, RB = w.RB = {};
  function onSee(list, amount, fn) {
    list = [].slice.call(list); if (!list.length) return;
    if (!('IntersectionObserver' in w)) { list.forEach(fn); return; }
    var o = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { o.unobserve(e.target); fn(e.target); } }); }, { threshold: amount });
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
  onSee(d.querySelectorAll('.facts'), .5, RB.count);
  onSee(d.querySelectorAll('.case'), .35, function (n) { n.classList.add('seen'); });
  onSee(d.querySelectorAll('.pairs tr'), .8, function (n) { n.classList.add('seen'); });

  /* example ad report: starts as the owner sees it, then the marker goes through it once */
  var st = d.getElementById('stmt');
  if (st) {
    var view = function (v) {
      st.classList.remove('is-before', 'is-after'); void st.offsetWidth; st.classList.add('is-' + v);
      [].forEach.call(st.querySelectorAll('[data-view]'), function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-view') === v ? 'true' : 'false'); });
      if (v === 'after') RB.count(st);
    }, touched = false;
    st.addEventListener('click', function (e) {
      var b = e.target.closest('[data-view]'); if (!b) return; touched = true; view(b.getAttribute('data-view'));
      push({ event: 'cta_click', cta_text: 'Report switch: ' + b.getAttribute('data-view'), link_location: 'hero' });
    });
    if (!calm) { view('before'); onSee([st], .7, function () { setTimeout(function () { if (!touched) view('after'); }, 1500); }); }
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

  /* reviews: swipe, or use the two buttons */
  var sl = d.getElementById('slides');
  if (sl) {
    var num = d.getElementById('slide-n'), size = sl.children.length, now = function () { return Math.round(sl.scrollLeft / sl.clientWidth); };
    sl.addEventListener('scroll', function () { num.textContent = Math.min(size, now() + 1); }, { passive: true });
    sl.parentNode.addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (b) sl.scrollTo({ left: ((now() + +b.getAttribute('data-go') + size) % size) * sl.clientWidth, behavior: calm ? 'auto' : 'smooth' }); });
  }

  /* steps: the line fills as you read down */
  var steps = [].slice.call(d.querySelectorAll('.steps li'));
  if (steps.length) {
    var wait = false, fill = function () {
      wait = false; var mark = w.innerHeight * .68;
      steps.forEach(function (li) { var r = li.getBoundingClientRect(); li.classList.toggle('seen', r.top < mark); li.style.setProperty('--f', Math.max(0, Math.min(100, (mark - r.top - 40) / Math.max(1, r.height - 50) * 100)) + '%'); });
    };
    w.addEventListener('scroll', function () { if (!wait) { wait = true; w.requestAnimationFrame(fill); } }, { passive: true }); fill();
  }
})();
