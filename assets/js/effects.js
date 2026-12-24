/* Two photo effects, adapted to this site's colors and layout.
     1. ID card on a strap   any element with data-id-card (see _includes/id-card.html)
     2. Photo reveal         any <img data-reveal="second photo URL"> (both photos: same size, same pose)
   Both stop working in the background when nothing moves. With "reduce motion" on, the card just hangs still.
   Based on "Portfolio Effects" by Jaman Mahi, MIT License, Copyright (c) 2026 Jaman Mahi.
   Full license: /assets/effects/LICENSE-portfolio-effects.txt */
(function () {
  'use strict';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var raf = window.requestAnimationFrame.bind(window);

  /* ====================================================================
     01 · ID card on a lanyard (Verlet rope, 12 points + a rigid card)
     ==================================================================== */
  function initCard(section) {
    var stage = section.querySelector('.idc__stage'), card = section.querySelector('.idc-card');
    if (!stage || !card) return;
    var inner = card.querySelector('.idc-card__inner'), holo = card.querySelector('.idc-card__holo');
    var strap = section.querySelector('.idc__strap'), hint = section.querySelector('.idc__hint');
    var textBox = section.querySelector('.idc__text'), replay = section.querySelector('.idc__replay');
    var SEGMENTS = 12, GRAVITY = 0.55, DAMPING = 0.982, MAX_SPEED = 16, CLIP_GAP = 16;
    var W, H, anchor, pts = [], cons = [], drag = null, hasDragged = false, settled = 0, running = false, visible = false, built = false;

    var anchorEl = section.querySelector('[data-idc-anchor]');
    function shown() { return card.offsetWidth > 0 && stage.clientHeight > 0; }
    function narrow() { return !anchorEl && section.clientWidth <= 820; }
    function anchorX() {
      if (anchorEl) { var a = anchorEl.getBoundingClientRect(), s = stage.getBoundingClientRect(); return a.left + a.width / 2 - s.left; }
      return stage.clientWidth * (narrow() ? 0.5 : parseFloat(section.getAttribute('data-anchor-x') || '0.72'));
    }
    function anchorY() { return narrow() && textBox ? textBox.offsetTop + textBox.offsetHeight + 24 : -20; }

    function build() {
      W = card.offsetWidth || 250; H = card.offsetHeight || 360;
      var sh = stage.clientHeight || 600, top = anchorY();
      var restTop = narrow() ? Math.max(top + 70, sh - H - 70) : Math.max(110, (sh - H) / 2 - 10);
      var ropeLen = Math.max(60, restTop - top - CLIP_GAP);
      anchor = { x: anchorX(), y: top };
      var segLen = ropeLen / SEGMENTS;
      pts = []; cons = [];
      var lift = reduceMotion ? 0 : ropeLen + H + 60, sway = reduceMotion ? 0 : 90;
      for (var i = 0; i <= SEGMENTS; i++) {
        var t = i / SEGMENTS, x = anchor.x + sway * t, y = anchor.y + i * segLen - lift * t;
        pts.push({ x: x, y: y, px: x, py: y, w: i === 0 ? 0 : 1 });
      }
      var clip = pts[SEGMENTS], ctop = clip.y + CLIP_GAP, cx = clip.x + (reduceMotion ? 0 : 30);
      [[cx - W / 2, ctop], [cx + W / 2, ctop], [cx + W / 2, ctop + H], [cx - W / 2, ctop + H]].forEach(function (c) {
        pts.push({ x: c[0], y: c[1], px: c[0], py: c[1], w: 0.35 });
      });
      var TL = SEGMENTS + 1, TR = SEGMENTS + 2, BR = SEGMENTS + 3, BL = SEGMENTS + 4;
      for (i = 0; i < SEGMENTS; i++) cons.push({ a: i, b: i + 1, len: segLen, stretchOnly: true });
      var d = Math.hypot(W / 2, CLIP_GAP), diag = Math.hypot(W, H);
      cons.push({ a: SEGMENTS, b: TL, len: d }, { a: SEGMENTS, b: TR, len: d },
        { a: TL, b: TR, len: W }, { a: TR, b: BR, len: H }, { a: BR, b: BL, len: W }, { a: BL, b: TL, len: H },
        { a: TL, b: BR, len: diag }, { a: TR, b: BL, len: diag });
      if (reduceMotion) { for (i = 0; i < 400; i++) step(); pts.forEach(function (p) { p.px = p.x; p.py = p.y; }); } // settle first: it just hangs there
      settled = 0; built = true;
      card.classList.add('ready');
    }
    function corners() { return pts.slice(SEGMENTS + 1, SEGMENTS + 5); }
    function solve() {
      for (var i = 0; i < cons.length; i++) {
        var c = cons[i], A = pts[c.a], B = pts[c.b];
        var dx = B.x - A.x, dy = B.y - A.y, dist = Math.hypot(dx, dy) || 0.0001;
        if (c.stretchOnly && dist <= c.len) continue;
        var diff = (dist - c.len) / dist, ws = A.w + B.w;
        if (!ws) continue;
        A.x += dx * diff * (A.w / ws); A.y += dy * diff * (A.w / ws);
        B.x -= dx * diff * (B.w / ws); B.y -= dy * diff * (B.w / ws);
      }
    }
    function bilinear(u, v) {
      var c = corners(), a = c[0], b = c[1], cc = c[2], d = c[3];
      return {
        x: (1 - u) * (1 - v) * a.x + u * (1 - v) * b.x + u * v * cc.x + (1 - u) * v * d.x,
        y: (1 - u) * (1 - v) * a.y + u * (1 - v) * b.y + u * v * cc.y + (1 - u) * v * d.y,
        w: [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v]
      };
    }
    function step() {
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        if (!p.w) continue;
        var vx = clamp((p.x - p.px) * DAMPING, -MAX_SPEED, MAX_SPEED), vy = clamp((p.y - p.py) * DAMPING, -MAX_SPEED, MAX_SPEED);
        p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + GRAVITY;
      }
      if (drag) {
        var g = bilinear(drag.u, drag.v), dx = drag.x - g.x, dy = drag.y - g.y;
        corners().forEach(function (p, k) { var f = g.w[k] * 1.6; p.x += dx * f; p.y += dy * f; p.px = lerp(p.px, p.x, 0.25); p.py = lerp(p.py, p.y, 0.25); });
      }
      for (var n = 0; n < 14; n++) solve();
    }
    function render() {
      var c = corners(), TL = c[0], TR = c[1], BL = c[3];
      var ax = (TR.x - TL.x) / W, ay = (TR.y - TL.y) / W, bx = (BL.x - TL.x) / H, by = (BL.y - TL.y) / H;
      card.style.transform = 'matrix(' + ax + ',' + ay + ',' + bx + ',' + by + ',' + TL.x + ',' + TL.y + ')';
      var cxv = (TL.x - TL.px + TR.x - TR.px) / 2, cyv = (TL.y - TL.py + BL.y - BL.py) / 2;
      var ry = clamp(cxv * 2.2, -40, 40), rx = clamp(-cyv * 1.2, -25, 25);
      inner.style.transform = 'perspective(900px) rotateY(' + ry + 'deg) rotateX(' + rx + 'deg)';
      holo.style.setProperty('--gx', (50 + ry * 1.5 + Math.atan2(ay, ax) * 60) + '%');
      holo.style.setProperty('--gy', (50 + rx * 1.5) + '%');
      var d = 'M ' + pts[0].x + ' ' + (pts[0].y - 40) + ' L ' + pts[0].x + ' ' + pts[0].y;
      for (var i = 1; i < SEGMENTS; i++) d += ' Q ' + pts[i].x + ' ' + pts[i].y + ' ' + (pts[i].x + pts[i + 1].x) / 2 + ' ' + (pts[i].y + pts[i + 1].y) / 2;
      d += ' L ' + pts[SEGMENTS].x + ' ' + (pts[SEGMENTS].y + 6);
      strap.setAttribute('d', d);
      var moving = Math.abs(cxv) + Math.abs(cyv) > 0.05;
      settled = moving || drag ? 0 : settled + 1;
      if (!hasDragged && hint) {
        var br = c[2], bl = c[3];
        hint.style.left = (br.x + bl.x) / 2 + 'px'; hint.style.top = (Math.max(br.y, bl.y) + 22) + 'px';
        hint.classList.toggle('show', settled > 30 || reduceMotion);
      }
    }
    // the loop runs only while the card moves and the section is on screen
    function loop() {
      if (!visible && !drag) { running = false; return; }
      step(); render();
      if (settled > 90 && !drag) { running = false; return; }
      raf(loop);
    }
    function wake() { if (built && !running) { running = true; settled = 0; raf(loop); } }

    function local(e) { var r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    card.addEventListener('pointerdown', function (e) {
      if (!built) return;
      e.preventDefault();
      var p = local(e), c = corners(), TL = c[0], TR = c[1], BL = c[3];
      var ux = TR.x - TL.x, uy = TR.y - TL.y, vx = BL.x - TL.x, vy = BL.y - TL.y, rx = p.x - TL.x, ry = p.y - TL.y;
      drag = { u: clamp((rx * ux + ry * uy) / (W * W), 0, 1), v: clamp((rx * vx + ry * vy) / (H * H), 0, 1), x: p.x, y: p.y };
      card.classList.add('dragging');
      if (card.setPointerCapture) try { card.setPointerCapture(e.pointerId); } catch (err) {}
      if (!hasDragged) { hasDragged = true; if (hint) hint.classList.remove('show'); }
      wake();
    });
    card.addEventListener('pointermove', function (e) { if (drag) { var p = local(e); drag.x = p.x; drag.y = p.y; } });
    function release() { if (!drag) return; drag = null; card.classList.remove('dragging'); pts.forEach(function (p) { p.px = lerp(p.px, p.x, 0.6); p.py = lerp(p.py, p.y, 0.6); }); wake(); }
    card.addEventListener('pointerup', release);
    card.addEventListener('pointercancel', release);
    window.addEventListener('resize', function () {
      if (!built) { if (visible) start(); return; }
      if (!shown()) return;
      var nx = anchorX(), ny = anchorY(), dx = nx - anchor.x, dy = ny - anchor.y;
      if (Math.abs(dy) > 1 || narrow() !== (anchor.n === true)) { anchor.n = narrow(); build(); render(); wake(); return; }
      pts.forEach(function (p) { p.x += dx; p.px += dx; }); anchor.x = nx; pts[0].x = pts[0].px = nx; wake();
    });
    if (replay) replay.addEventListener('click', function () { build(); render(); if (!reduceMotion) wake(); });

    // drop in the first time the section comes into view
    function start() { if (built || !shown()) return; build(); anchor.n = narrow(); render(); if (!reduceMotion) wake(); }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (en) { visible = en.isIntersecting; if (visible) { if (!built) start(); else wake(); } });
      }, { threshold: 0.25 }).observe(section);
    } else { visible = true; start(); }
  }

  /* ====================================================================
     02 · hero reveal: a round lens shows the AI-edited photo over the real one
     Add data-reveal="second photo URL" to the <img>.
     Both photos must be the same size with you in the same place.
     ==================================================================== */
  function initReveal(img) {
    var src = img.getAttribute('data-reveal');
    if (!src) return;
    var test = new Image();
    test.onerror = function () { if (window.console) console.info('[effects] hero reveal is off: add the AI photo at ' + src); };
    test.onload = function () {
      var go = function () {
        var a1 = img.naturalWidth / img.naturalHeight, a2 = test.naturalWidth / test.naturalHeight;
        if (!a1 || Math.abs(a1 - a2) / a1 > 0.02) { if (window.console) console.warn('[effects] hero reveal is off: the AI photo must have the same size and shape as the hero photo'); return; }
        build(src);
      };
      if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true });
    };
    test.src = src;

    function build(heroSrc) {
      var parent = img.parentElement;
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
      var cs = getComputedStyle(img);
      var layer = document.createElement('div'); layer.className = 'hr-lens-layer'; layer.setAttribute('aria-hidden', 'true');
      var hero = document.createElement('img'); hero.src = heroSrc; hero.alt = ''; hero.draggable = false;
      hero.style.objectFit = cs.objectFit; hero.style.objectPosition = cs.objectPosition;
      layer.appendChild(hero);
      var hit = document.createElement('div'); hit.className = 'hr-hit';
      var ring = document.createElement('span'); ring.className = 'hr-ring';
      parent.appendChild(layer); parent.appendChild(hit); parent.appendChild(ring);
      var hintText = img.getAttribute('data-reveal-hint'), hint = null;
      if (hintText) { hint = document.createElement('p'); hint.className = 'hr-hint'; hint.textContent = hintText; parent.appendChild(hint); }

      function place() {
        var r = img.getBoundingClientRect(), pr = parent.getBoundingClientRect();
        var L = r.left - pr.left + parent.scrollLeft - parent.clientLeft, T = r.top - pr.top + parent.scrollTop - parent.clientTop;
        [layer, hit].forEach(function (el) { el.style.left = L + 'px'; el.style.top = T + 'px'; el.style.width = r.width + 'px'; el.style.height = r.height + 'px'; el.style.borderRadius = cs.borderRadius; });
        ring.style.marginLeft = L + 'px'; ring.style.marginTop = T + 'px';
        if (hint) hint.style.top = (T + r.height + 10) + 'px';
      }
      place();
      if ('ResizeObserver' in window) new ResizeObserver(place).observe(img); else window.addEventListener('resize', place);

      var tx = 0.5, ty = 0.5, x = 0.5, y = 0.5, r = 0, tr = 0, ticking = false;
      var size = parseFloat(img.getAttribute('data-reveal-size') || '0.2'), press = parseFloat(img.getAttribute('data-reveal-press') || '0.32');
      function tick() {
        var k = reduceMotion ? 1 : 0.18, w = hit.clientWidth, h = hit.clientHeight;
        x = lerp(x, tx, k); y = lerp(y, ty, k); r = lerp(r, tr, reduceMotion ? 1 : 0.12);
        layer.style.setProperty('--mx', x * w + 'px'); layer.style.setProperty('--my', y * h + 'px'); layer.style.setProperty('--r', r + 'px');
        ring.style.left = x * w + 'px'; ring.style.top = y * h + 'px'; ring.style.width = ring.style.height = r * 2 + 'px';
        ticking = Math.abs(r - tr) > 0.3 || Math.abs(x - tx) > 0.001 || Math.abs(y - ty) > 0.001;
        if (ticking) raf(tick);
      }
      function kick() { if (!ticking) { ticking = true; raf(tick); } }
      function setPos(e) { var b = hit.getBoundingClientRect(); tx = clamp((e.clientX - b.left) / b.width, 0, 1); ty = clamp((e.clientY - b.top) / b.height, 0, 1); }
      function show(rad) { tr = hit.clientWidth * rad; parent.classList.add('hr-active'); kick(); }
      function hide() { tr = 0; parent.classList.remove('hr-active'); kick(); }
      hit.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'mouse') return; setPos(e); if (r < 1) { x = tx; y = ty; } show(size); });
      hit.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' || tr > 0) { setPos(e); if (e.pointerType === 'mouse' && tr < hit.clientWidth * size) tr = hit.clientWidth * size; kick(); } });
      hit.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hide(); });
      hit.addEventListener('pointerdown', function (e) { setPos(e); if (r < 1) { x = tx; y = ty; } show(press); });
      hit.addEventListener('pointerup', function (e) { if (e.pointerType === 'mouse') show(size); else hide(); });
      hit.addEventListener('pointercancel', hide);
    }
  }

  [].forEach.call(document.querySelectorAll('[data-id-card]'), initCard);
  [].forEach.call(document.querySelectorAll('img[data-reveal]'), initReveal);
})();
