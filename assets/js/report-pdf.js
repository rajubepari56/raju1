/* Turns the report on the screen into an A4 PDF. Loaded only when someone presses "Download PDF"; everything happens in the visitor's browser.
   Library: assets/pdf/jspdf.min.js (jsPDF, MIT license). It reads the finished report from the page, so the PDF always says the same as the screen. */
(function () {
  'use strict';
  var d = document, NAVY = [18, 20, 58], INK = [28, 30, 58], SOFT = [92, 96, 132], LINE = [220, 222, 238], C = { bad: [217, 48, 37], warn: [178, 112, 0], ok: [30, 126, 62], blue: [43, 47, 199] }, L = 18, W = 174, BOTTOM = 276;
  function load(src) { return new Promise(function (ok, no) { var s = d.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('load')); }; d.head.appendChild(s); }); }
  function b64(buf) { var a = new Uint8Array(buf), s = '', i = 0; for (; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); }
  function get(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error('font'); return r.arrayBuffer(); }).then(b64); }
  function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  function drawn(w, h, fn) { var c = d.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c.toDataURL('image/png'); }
  function picture(src) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; }); }

  function make(out, o) {
    var base = o.base, ready = window.jspdf ? Promise.resolve() : load(base + 'pdf/jspdf.min.js');
    return Promise.all([ready, get(base + 'pdf/inter-400.ttf'), get(base + 'pdf/inter-700.ttf'), get(base + 'pdf/space-700.ttf'), picture(base + 'images/raju.webp')]).then(function (got) { return build(out, o, got); });
  }

  function build(out, o, got) {
    var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }), y = 0;
    [['inter', 'normal', got[1]], ['inter', 'bold', got[2]], ['space', 'bold', got[3]]].forEach(function (f) { var n = f[0] + f[1] + '.ttf'; doc.addFileToVFS(n, f[2]); doc.addFont(n, f[0], f[1]); });
    function font(size, bold, color, head) { doc.setFont(head ? 'space' : 'inter', bold || head ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor.apply(doc, color || INK); }
    function page(need) { if (y + need <= BOTTOM) return false; doc.addPage(); y = 24; return true; }

    /* ---- text: words flow over lines and pages. A word in another script (Bangla, for example) is drawn by the browser and placed as a small picture. ---- */
    var PLAIN = /^[\u0020-\u007e\u00a0-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac]*$/, seen = {};
    function other(word, size, bold, color) {
      var k = [word, size, bold, color].join('|'); if (seen[k]) return seen[k];
      var px = 64, f = (bold ? '700 ' : '400 ') + px + 'px Inter, "Noto Sans Bengali", "Nirmala UI", Vrinda, system-ui, sans-serif', m = d.createElement('canvas').getContext('2d'); m.font = f;
      var w = Math.ceil(m.measureText(word).width) + 4, mm = size * .3528 / px;
      return (seen[k] = { w: w * mm, h: px * 1.6 * mm, up: px * 1.15 * mm, img: drawn(w, Math.round(px * 1.6), function (c) { c.font = f; c.fillStyle = 'rgb(' + color.join(',') + ')'; c.fillText(word, 2, px * 1.15); }) });
    }
    function width(word, size, bold, color) { if (!PLAIN.test(word)) return other(word, size, bold, color).w; doc.setFont('inter', bold ? 'bold' : 'normal'); doc.setFontSize(size); return doc.getTextWidth(word); }
    /* runs: [{ t, b, c, url }] ; dry = only measure the height */
    function flow(runs, x, w, size, lh, dry) {
      var words = [], line = [], used = 0, h = 0, gap = width(' ', size, false, INK);
      runs.forEach(function (r) { clean(r.t).split(' ').forEach(function (t) { if (!t) return; var c = r.c || INK, ww = width(t, size, r.b, c); while (PLAIN.test(t) && ww > w) { var n = Math.max(1, Math.floor(t.length * w / ww) - 1); words.push({ t: t.slice(0, n), b: r.b, c: c, w: width(t.slice(0, n), size, r.b, c), url: r.url }); t = t.slice(n); ww = width(t, size, r.b, c); } words.push({ t: t, b: r.b, c: c, w: ww, url: r.url }); }); });
      function put() {
        if (!line.length) return; h += lh;
        if (!dry) { page(lh); var cx = x; line.forEach(function (q) { if (PLAIN.test(q.t)) { font(size, q.b, q.c); doc.text(q.t, cx, y + lh * .72); } else { var p = other(q.t, size, q.b, q.c); doc.addImage(p.img, 'PNG', cx, y + lh * .72 - p.up, p.w, p.h); } if (q.url) doc.link(cx, y, q.w, lh, { url: q.url }); cx += q.w + gap; }); y += lh; }
        line = []; used = 0;
      }
      words.forEach(function (q) { if (line.length && used + gap + q.w > w) put(); used += (line.length ? gap : 0) + q.w; line.push(q); }); put();
      return h;
    }
    function runs(p) {                                                       // a paragraph from the page, with its bold parts and links
      return [].map.call(p.childNodes, function (n) { if (n.nodeType === 3) return { t: n.textContent }; var a = n.tagName === 'A'; return { t: n.textContent, b: n.tagName === 'B', c: a ? C.blue : null, url: a ? n.href : null }; });
    }

    /* ---- first page ---- */
    var logo = drawn(240, 240, function (c, w) { var A = ['#4285F4', '#EA4335', '#FBBC05', '#34A853'], q = Math.PI / 2; c.lineWidth = 13; A.forEach(function (k, i) { c.strokeStyle = k; c.beginPath(); c.arc(w / 2, w / 2, 105, i * q, (i + 1) * q); c.stroke(); }); c.fillStyle = '#fff'; c.font = '700 92px "Space Grotesk", sans-serif'; c.textAlign = 'center'; c.fillText('RB', w / 2, 152); });
    doc.setFillColor.apply(doc, NAVY); doc.rect(0, 0, 210, 58, 'F');
    [[66, 133, 244], [234, 67, 53], [251, 188, 5], [52, 168, 83]].forEach(function (c, i) { doc.setFillColor.apply(doc, c); doc.rect(i * 52.5, 58, 52.5, 1.4, 'F'); });
    doc.addImage(logo, 'PNG', L, 10, 13, 13); font(13, true, [255, 255, 255], true); doc.text('Raju Bepari', L + 17, 15.6); font(9, false, [190, 193, 232]); doc.text('Google Ads and tracking specialist', L + 17, 20.8); doc.text(o.date, L + W, 15.6, { align: 'right' });
    font(23, true, [255, 255, 255], true); doc.text('Website and ads report', L, 39); y = 43; flow([{ t: o.site, c: [251, 188, 5], b: true }], L, W, 12.5, 7); y = 68;

    function heading(t, need) { if (!page(need || 30)) y += 5; font(14.5, true, INK, true); doc.text(t, L, y + 5); y += 10; }
    function box(inner, fill, edge) {                                        // a coloured box as tall as its text; long ones start on a new page
      var h = inner(true) + 9; page(Math.min(h, 200)); doc.setFillColor.apply(doc, fill); doc.setDrawColor.apply(doc, edge); doc.setLineWidth(.3); doc.roundedRect(L, y, W, h, 2.5, 2.5, 'FD'); y += 4.5; inner(false); y += 7;
    }
    function mark(kind, cx, cy) {
      doc.setFillColor.apply(doc, C[kind]); doc.circle(cx, cy, 2.3, 'F'); doc.setDrawColor(255, 255, 255); doc.setLineWidth(.55);
      if (kind === 'ok') { doc.line(cx - 1.05, cy + .05, cx - .3, cy + .85); doc.line(cx - .3, cy + .85, cx + 1.1, cy - .75); } else { doc.line(cx, cy - 1.15, cx, cy + .25); doc.line(cx, cy + 1.05, cx, cy + 1.1); }
    }

    [].forEach.call(out.children, function (n) {
      var k = n.className || '';
      if (/rep__sum/.test(k)) {
        var ps = [].slice.call(n.querySelectorAll('p')); heading('The short answer');
        box(function (dry) { var h = 0; ps.forEach(function (p, i) { if (i) { h += 2.5; if (!dry) y += 2.5; } h += flow(runs(p), L + 6, W - 12, 10.5, 5.6, dry); }); return h; }, [240, 242, 255], [196, 200, 245]);
      } else if (/rep__score/.test(k)) {
        var v = +n.querySelector('[data-count]').getAttribute('data-count'), col = v < 50 ? C.bad : v < 80 ? C.warn : C.ok; page(22);
        font(25, true, col, true); doc.text(String(v), L, y + 9); var nx = L + doc.getTextWidth(String(v)) + 4; font(10.5, false, SOFT); doc.text('out of 100 for counting your leads and sales', nx, y + 9);
        doc.setFillColor.apply(doc, LINE); doc.roundedRect(L, y + 13, W, 2.6, 1.3, 1.3, 'F'); if (v > 0) { doc.setFillColor.apply(doc, col); doc.roundedRect(L, y + 13, Math.max(2.6, W * v / 100), 2.6, 1.3, 1.3, 'F'); } y += 20;
      } else if (n.tagName === 'H3') heading(clean(n.textContent), n.nextElementSibling && /cmp/.test(n.nextElementSibling.className) ? 60 : 30);
      else if (/rep__list/.test(k)) {
        var kind = /--ok/.test(k) ? 'ok' : /--warn/.test(k) ? 'warn' : 'bad';
        [].forEach.call(n.children, function (li) {
          var ps = [].slice.call(li.querySelectorAll('details > p')), t = [{ t: li.querySelector('summary').textContent, b: true }];
          var h = flow(t, L + 8, W - 8, 10.5, 5.6, true); ps.forEach(function (p) { h += flow(runs(p), L + 8, W - 8, 10, 5.2, true) + .8; });
          page(Math.min(h, 120)); mark(kind, L + 2.4, y + 2.9); flow(t, L + 8, W - 8, 10.5, 5.6); ps.forEach(function (p) { y += .8; flow(runs(p), L + 8, W - 8, 10, 5.2); }); y += 4;
        });
      } else if (/cmp/.test(k)) table(n.querySelector('table'));
      else if (/rep__tools/.test(k)) {
        var items = [].map.call(n.children, function (li) { return clean(li.textContent); });
        if (/--ok/.test(k)) { items.forEach(function (t) { page(6.5); mark('ok', L + 2.4, y + 2.9); flow([{ t: t }], L + 8, W - 8, 10.5, 5.6); y += 1; }); y += 2; } else { flow([{ t: items.join(', ') + '.' }], L, W, 10.5, 5.6); y += 2; }
      } else if (/rep__note/.test(k) && !n.querySelector('button')) box(function (dry) { return flow(runs(n), L + 6, W - 12, 10, 5.3, dry); }, [255, 248, 228], [240, 205, 120]);
      else if (/rep__small/.test(k)) { var h = flow([{ t: n.textContent, c: SOFT }], L, W, 8.8, 4.7, true); page(h); flow([{ t: n.textContent, c: SOFT }], L, W, 8.8, 4.7); y += 3; }
    });

    function table(t) {
      var rows = [].map.call(t.rows, function (r) { return { cells: [].map.call(r.cells, function (c) { return clean(c.textContent); }), behind: /is-behind/.test(r.className) }; }), n = rows[0].cells.length - 1, cw = n > 2 ? 32 : n > 1 ? 40 : 46, first = W - cw * n;
      function headRow() {
        var names = rows[0].cells.slice(1), hs = names.map(function (s) { return flow([{ t: s, b: true }], 0, cw - 4, 9, 4.4, true); }), h = Math.max.apply(null, hs.concat(4.4)) + 5, top = y;
        doc.setFillColor.apply(doc, NAVY); doc.roundedRect(L, top, W, h, 1.5, 1.5, 'F'); font(9, true, [255, 255, 255]); doc.text(rows[0].cells[0], L + 4, top + h / 2 + 1.1);
        names.forEach(function (s, i) { y = top + (h - hs[i]) / 2; flow([{ t: s, b: true, c: i ? [255, 255, 255] : [251, 188, 5] }], L + first + cw * i + 2, cw - 4, 9, 4.4); }); y = top + h;
      }
      page(50); headRow();
      rows.slice(1).forEach(function (r, i) {
        if (page(8.6)) headRow(); if (r.behind || i % 2) { doc.setFillColor.apply(doc, r.behind ? [253, 236, 234] : [247, 248, 253]); doc.rect(L, y, W, 8.6, 'F'); }
        doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(.2); doc.line(L, y + 8.6, L + W, y + 8.6); font(9.5, false, INK); doc.text(r.cells[0], L + 4, y + 5.6);
        r.cells.slice(1).forEach(function (c, j) { var x = L + first + cw * j + 2; if (c === 'Yes') { mark('ok', x + 2.4, y + 4.3); font(9.5, false, INK); doc.text('Yes', x + 6.4, y + 5.6); } else { font(9.5, false, c === 'No' ? SOFT : INK); doc.text(c, x + (c === 'No' ? 6.4 : 0), y + 5.6); if (c === 'No') { doc.setDrawColor.apply(doc, SOFT); doc.setLineWidth(.6); doc.line(x + 1, y + 4.3, x + 3.8, y + 4.3); } } });
        y += 8.6;
      }); y += 6;
    }

    /* ---- closing box ---- */
    if (!page(50)) y += 4; var top = y; doc.setFillColor.apply(doc, NAVY); doc.roundedRect(L, top, W, 46, 3, 3, 'F');
    if (got[4]) doc.addImage(drawn(300, 300, function (c, w) { c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 6, 0, 7); c.save(); c.clip(); c.drawImage(got[4], 0, 0, w, w); c.restore(); c.lineWidth = 8; c.strokeStyle = '#FBBC05'; c.stroke(); }), 'PNG', L + 7, top + 9, 28, 28);
    font(14, true, [255, 255, 255], true); doc.text('Want help fixing this?', L + 42, top + 12); y = top + 14.5; flow([{ t: 'Send me this report. I will look at it myself and tell you the first step. The first 30-minute call is free.', c: [205, 208, 240] }], L + 42, W - 50, 9.8, 5);
    [['WhatsApp ' + o.phone, o.wa, [22, 118, 58], 57], ['Book a free call', o.book, C.blue, 38]].reduce(function (x, b) { doc.setFillColor.apply(doc, b[2]); doc.roundedRect(x, top + 28, b[3], 9, 4.5, 4.5, 'F'); font(9.5, true, [255, 255, 255]); doc.text(b[0], x + b[3] / 2, top + 33.8, { align: 'center' }); doc.link(x, top + 28, b[3], 9, { url: b[1] }); return x + b[3] + 4; }, L + 42);
    font(8.8, false, [190, 193, 232]); doc.text(o.mail, L + 42, top + 42); doc.link(L + 42, top + 38.5, 60, 5, { url: 'mailto:' + o.mail });

    /* ---- every page: small line at the top and bottom ---- */
    var total = doc.getNumberOfPages(), short = o.home.replace(/^https?:\/\//, '').replace(/\/$/, '');
    for (var i = 1; i <= total; i++) {
      doc.setPage(i); if (i > 1) { font(8.5, false, SOFT); doc.text('Website and ads report', L, 14); doc.text(PLAIN.test(o.site) ? o.site.slice(0, 60) : '', L + W, 14, { align: 'right' }); doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(.3); doc.line(L, 17, L + W, 17); }
      font(8.5, false, SOFT); doc.text(short, L, 288); doc.link(L, 284, 70, 6, { url: o.home }); doc.text('Page ' + i + ' of ' + total, L + W, 288, { align: 'right' });
    }
    doc.setProperties({ title: 'Website and ads report for ' + o.site, author: 'Raju Bepari', subject: 'Free website check', creator: short }); doc.setLanguage('en');
    return doc;
  }
  window.RBReport = { make: make };
})();
