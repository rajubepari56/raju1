/* Free website check: asks four questions, reads the visitor's website and up to two competitors, and writes the report. */
(function () {
  'use strict';
  var d = document, form = d.querySelector('form[data-checker]'); if (!form) return;
  var out = d.getElementById('tc-out'), demo = d.getElementById('tc-demo'), input = d.getElementById('tc-url'), err = d.getElementById('tc-err'), btn = d.getElementById('wz-next');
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

  /* ---------- the four questions ---------- */
  var ADS = { google: 'Google Ads', meta: 'Facebook and Instagram', microsoft: 'Microsoft (Bing)', tiktok: 'TikTok', linkedin: 'LinkedIn' };
  var BIZ = { service: 'a local service business', store: 'an online shop', pro: 'a professional business', food: 'a restaurant or caf\u00e9', other: 'a business' };
  var PAIN = {
    customers: ['You pay for clicks, but get few customers', 'Block the searches that never buy, and let Google learn from real leads and sales instead of clicks.', '/services/google-ads/', 'Google Ads that bring customers'],
    which: ['You cannot tell which ad works', 'Count every call, form and sale once, next to the ad that brought it.', '/services/google-tag-manager/', 'See which ad brought each lead'],
    match: ['Your reports do not match your real sales', 'Find what is missing or counted twice, then test each step with a real order or lead.', '/services/ga4/', 'Website reports you can trust'],
    maps: ['People nearby do not find you on Google', 'Improve your Google profile, reviews and local pages. This website check cannot see your Google profile, so I look at that by hand.', '/services/local-seo/', 'Get found on Google Maps'],
    rejected: ['Google rejected your products or ads', 'Find the exact reason, fix it on the website and in the account, then ask for a new review. The reason is inside your account, so I look at that with you.', '/services/merchant-center/', 'Get your products back on Google']
  };
  var steps = [].slice.call(form.querySelectorAll('.wz__s')), at = 0, back = d.getElementById('wz-back'), bar = d.getElementById('wz-bar'), num = d.getElementById('wz-n');
  function picked(name) { return [].map.call(form.querySelectorAll('input[name=' + name + ']:checked'), function (x) { return x.value; }); }
  function answers() { return { biz: picked('biz')[0] || '', what: form.elements.what.value.trim(), ads: picked('ads'), pain: picked('pain')[0] || '' }; }
  function say(m, el) { err.textContent = m; err.hidden = !m; if (el) el.focus(); }
  function go(i, quiet) {
    at = i; steps.forEach(function (s, k) { s.hidden = k !== i; }); back.hidden = i === 0; say('');
    btn.textContent = i === steps.length - 1 ? 'Get my report' : 'Next'; num.textContent = 'Question ' + (i + 1) + ' of ' + steps.length; bar.style.width = (i + 1) / steps.length * 100 + '%';
    if (!quiet) { steps[i].querySelector('legend').focus({ preventScroll: true }); if (form.getBoundingClientRect().top < 100) form.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }
  var URLISH = /^(https?:\/\/)?[^\s\/]+\.[^\s\/.]{2,}(\/\S*)?$/i;
  back.addEventListener('click', function () { go(at - 1); });
  form.addEventListener('change', function (e) {
    var t = e.target; if (t.name !== 'ads') return;                                        // "no ads yet" and the platforms exclude each other
    [].forEach.call(form.querySelectorAll('input[name=ads]'), function (x) { if (t.checked && x !== t && (t.value === 'none' || x.value === 'none')) x.checked = false; });
  });

  /* ---------- what the answers add to the check ---------- */
  function tool(j, n) { return (j.tools || []).some(function (t) { return t.name === n; }); }
  function withAds(j, a) {
    var add = [], ga = tool(j, 'Google Analytics');
    function miss(id, name, what, soft) { add.push({ id: 'pay_' + id, status: soft ? 'warn' : 'bad', title: 'You pay for ' + name + ', but ' + (soft ? 'I could not see it connected' : 'your website is not connected to it'), text: soft ? 'I found no ' + what + ' on your website. It can also be connected through Google Analytics, and I cannot see that from outside.' : 'I found no ' + what + ' on your website. The ads cannot learn which people became customers, so they keep paying for clicks.', fix: soft ? 'Open Google Ads and check that your real leads or sales show up there as conversions.' : 'Connect ' + name + ' to your website and send it your real leads or sales.' }); }
    if (a.ads.indexOf('google') >= 0 && !tool(j, 'Google Ads')) miss('google', 'Google Ads', 'Google Ads code', ga);
    if (a.ads.indexOf('meta') >= 0 && !tool(j, 'Meta Pixel')) miss('meta', 'Facebook and Instagram ads', 'Meta Pixel');
    if (a.ads.indexOf('microsoft') >= 0 && !tool(j, 'Microsoft Ads')) miss('microsoft', 'Microsoft Ads', 'Microsoft Ads tag');
    if (a.ads.indexOf('tiktok') >= 0 && !tool(j, 'TikTok Pixel')) miss('tiktok', 'TikTok ads', 'TikTok Pixel');
    if (a.ads.indexOf('linkedin') >= 0 && !tool(j, 'LinkedIn')) miss('linkedin', 'LinkedIn ads', 'LinkedIn tag');
    return add;
  }

  /* what is compared: name, does this website have it, what it means when only the competitor has it */
  var ROWS = {
    leads: [
      ['Contact form', function (j) { return j.facts.form; }, 'They make it easy to send a message.', 'Add a short form to your page.'],
      ['Phone number people can tap', function (j) { return j.facts.call; }, 'On a phone, people can call them with one tap.', 'Make your phone number a link people can tap.'],
      ['Online booking', function (j) { return j.facts.booking; }, 'People can book them at any hour, without a call.', 'Add online booking if your work allows it.'],
      ['WhatsApp or live chat', function (j) { return j.facts.whatsapp || j.facts.chat; }, 'People who do not like to call can still ask them a question.', 'Add a chat button.'],
      ['Reviews on the home page', function (j) { return j.facts.reviews; }, 'New visitors see that other people trust them.', 'Show 3 to 5 real reviews near the top.'],
      ['A free first step, like a free quote', function (j) { return j.facts.offer; }, 'They give people an easy reason to contact them.', 'Offer a free quote, call or check, if you can keep that promise.']
    ],
    store: [
      ['Reviews on the home page', function (j) { return j.facts.reviews; }, 'New shoppers see that other people trust them.', 'Show real reviews on your home and product pages.'],
      ['A free offer, like free shipping', function (j) { return j.facts.offer; }, 'Shoppers get a clear reason to buy from them.', 'Show your shipping or return offer near the top.'],
      ['WhatsApp or live chat', function (j) { return j.facts.whatsapp || j.facts.chat; }, 'Shoppers can ask a question before they buy.', 'Add a chat button.']
    ],
    both: [
      ['Short text for Google results', function (j) { return j.facts.desc; }, 'They tell Google what to show under their name.', 'Write one clear sentence for each important page.'],
      ['Google Analytics', function (j) { return tool(j, 'Google Analytics'); }, 'They can see where their visitors come from.', 'Set up Google Analytics 4.'],
      ['Google Ads code', function (j) { return tool(j, 'Google Ads'); }, 'They are set up to learn from Google Ads.', 'If you run Google Ads, connect it to your website.'],
      ['Facebook and Instagram pixel', function (j) { return tool(j, 'Meta Pixel'); }, 'They can show ads again to people who visited them.', 'If you run Facebook or Instagram ads, add the Meta Pixel.']
    ]
  };
  function compare(me, rivals, store) {
    var ok = rivals.filter(function (r) { return r.facts && !r.blocked; }), lost = rivals.filter(function (r) { return !r.facts || r.blocked; }), rows = (store ? ROWS.store : ROWS.leads).concat(ROWS.both), behind = [], ahead = [];
    rows.forEach(function (r) { var mine = !!r[1](me), n = ok.filter(function (x) { return r[1](x); }); if (!mine && n.length) behind.push([r, n]); if (mine && ok.length && !n.length) ahead.push(r); });
    return { ok: ok, lost: lost, rows: rows, behind: behind, ahead: ahead };
  }
  function yes(v) { return v ? '<span class="cmp__y"><span class="sr">Yes</span></span>' : '<span class="cmp__no"><span class="sr">No</span></span>'; }
  function table(me, c, names) {
    var ways = function (j) { return j.found ? j.counted + ' of ' + j.found : '0'; };
    return '<div class="cmp" tabindex="0" role="region" aria-label="Comparison table"><table><thead><tr><th scope="col">What visitors and ads get</th><th scope="col">' + 'You</th>' + names.map(function (n) { return '<th scope="col">' + esc(n) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      c.rows.map(function (r) { var m = !!r[1](me), b = c.behind.some(function (x) { return x[0] === r; }); return '<tr' + (b ? ' class="is-behind"' : '') + '><th scope="row">' + r[0] + '</th><td>' + yes(m) + '</td>' + c.ok.map(function (x) { return '<td>' + yes(r[1](x)) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '<tr><th scope="row">Leads or sales steps that are counted</th><td>' + ways(me) + '</td>' + c.ok.map(function (x) { return '<td>' + ways(x) + '</td>'; }).join('') + '</tr></tbody></table></div>';
  }

  /* ---------- the report ---------- */
  function list(items) { return items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1]; }
  var GROUPS = [['bad', 'What to fix first'], ['warn', 'Check these'], ['ok', 'This works']];
  function report(j, a, rivals, sample) {
    j = upgrade(j); a = a || { ads: [] }; rivals = rivals || [];
    var name = sample ? 'You' : host(j.page), names, h, store = a.biz === 'store', pays = a.ads.filter(function (x) { return ADS[x]; }), extra = j.blocked ? [] : withAds(j, a);
    var checks = extra.concat(j.checks), bad = checks.filter(function (c) { return c.status === 'bad'; }), c = j.facts && !j.blocked ? compare(j, rivals, store) : null, p = PAIN[a.pain];
    if (c) names = c.ok.map(function (r, i) { return sample ? 'Competitor' : host(r.page); });

    /* the short answer */
    var you = a.what ? 'You told me: ' + a.what + '. ' : a.biz ? 'You run ' + BIZ[a.biz] + '. ' : '';
    you += pays.length ? 'You pay for ads on ' + list(pays.map(function (x) { return ADS[x]; })) + '. ' : a.ads.indexOf('none') >= 0 ? 'You do not run ads yet, so this is the best time to get the basics right. ' : '';
    var paid = extra.filter(function (x) { return x.status === 'bad'; })[0], main, miss = j.found - j.counted;
    if (paid) main = paid.title + '. ' + paid.text;
    else if (bad.length && miss > 0 && j.found) main = (store ? miss + ' of the 4 steps to a sale ' + (miss === 1 ? 'is' : 'are') + ' not counted.' : miss + ' of the ' + j.found + ' ways customers can reach you ' + (miss === 1 ? 'is' : 'are') + ' not counted.') + (pays.length ? ' So your ads cannot learn who becomes a customer, and you cannot see which ad to stop.' : ' When you start ads, you will not see which one works.');
    else if (bad.length) main = bad[0].title + '. ' + bad[0].text;
    else if (c && c.behind.length) main = 'Your counting looks fine. The gap is on the page: ' + (c.behind.length === 1 ? 'there is 1 thing' : 'there are ' + c.behind.length + ' things') + ' your competitors offer and you do not.';
    else main = 'I found no big problem from outside. If results are still weak, the reason is most likely inside your ad account: the searches, the budget or the ads.';

    h = '<div class="rep__top"><p class="rep__site">' + (sample ? 'Example report' : 'Report for <b>' + esc(name) + '</b>') + '</p>';
    if (j.blocked) h += '<h2>' + esc(j.headline) + '</h2></div><p class="rep__note">' + esc(j.blocked) + ' So I will not guess a result. Send me your address and I will check it by hand.</p>';
    else {
      h += '<h2>The short answer</h2></div><div class="rep__sum"><p>' + esc(you) + esc(j.headline) + '</p><p><b>Your main problem:</b> ' + esc(main) + '</p>' +
        (p ? '<p><b>About what bothers you:</b> ' + esc(p[0]) + '. ' + esc(p[1]) + ' <a href="' + esc(form.getAttribute('data-root') + p[2]) + '">' + esc(p[3]) + '</a></p>' : '') + '</div>' +
        (j.score == null ? '' : '<div class="rep__score"><p><b data-count="' + j.score + '">' + j.score + '</b> out of 100 for counting your leads and sales</p><span class="rep__bar"><i style="--w:' + j.score + '%"></i></span></div>');
    }
    var part = function (g, open) {
      var l = checks.filter(function (x) { return x.status === g[0]; }); if (!l.length) return '';
      return '<h3>' + g[1] + '</h3><ul class="rep__list rep__list--' + g[0] + '">' + l.map(function (x, i) { return '<li><details' + (open && i === 0 ? ' open' : '') + '><summary><span>' + esc(x.title) + '</span></summary><p>' + esc(x.text) + '</p>' + (x.fix ? '<p><b>What to do:</b> ' + esc(x.fix) + '</p>' : '') + '</details></li>'; }).join('') + '</ul>';
    };
    if (!j.blocked) h += part(GROUPS[0], true);
    if (c && c.ok.length) {
      h += '<h3>You and your competitors</h3>' + table(j, c, names);
      if (c.behind.length) h += '<h3>Where you are weaker</h3><ul class="rep__list rep__list--bad">' + c.behind.map(function (x) { return '<li><details><summary><span>' + x[0][0] + '</span></summary><p>' + (c.ok.length > 1 ? (x[1].length === c.ok.length ? 'Both competitors have this and you do not. ' : esc(sample ? 'A competitor' : host(x[1][0].page)) + ' has this and you do not. ') : 'Your competitor has this and you do not. ') + x[0][2] + '</p><p><b>What to do:</b> ' + x[0][3] + '</p></details></li>'; }).join('') + '</ul>';
      else h += '<p class="rep__note">I found nothing in this list that they have and you do not.</p>';
      if (c.ahead.length) h += '<h3>Where you are stronger</h3><ul class="rep__tools rep__tools--ok">' + c.ahead.map(function (x) { return '<li>' + x[0] + '</li>'; }).join('') + '</ul>';
      h += '<p class="rep__small">This compares only what the websites show to everyone. Nobody can see a competitor\'s budget or sales from outside.</p>';
    }
    if (c && c.lost.length) h += '<p class="rep__note">I could not read ' + esc(list(c.lost.map(function (r) { return r.asked || host(r.page); }))) + ', so it is not in the comparison.</p>';
    if (c && !rivals.length && !sample) h += '<p class="rep__note">Want to see how you compare? <button type="button" class="linklike rep__more" data-again>Add a competitor</button></p>';
    if (!j.blocked) h += part(GROUPS[1]) + part(GROUPS[2]);
    if (j.tools && j.tools.length) h += '<h3>Tools I found on ' + (sample ? 'the' : 'your') + ' website</h3><ul class="rep__tools">' + j.tools.map(function (t) { return '<li>' + esc(t.name) + (t.detail && !sample ? ' <small>' + esc(t.detail) + '</small>' : '') + '</li>'; }).join('') + '</ul>';
    h += '<p class="rep__small">' + (sample ? 'These are made-up websites, to show what your report looks like.' : 'I read ' + (j.pages.length === 1 ? '1 page' : j.pages.length + ' pages') + ' (' + j.pages.map(function (x) { try { return esc(new URL(x).pathname); } catch (e) { return ''; } }).join(', ') + ') and what your website shows to everyone. Some things load only after a click, a login or a cookie choice, so this check can miss them. Only a real test proves that each action is counted.') + '</p>';
    if (!sample) {
      var msg = 'Hi Raju, I checked ' + name + ' on your website.' + (a.what ? '\nWhat we do: ' + a.what : a.biz ? '\nWe are ' + BIZ[a.biz] : '') + (pays.length ? '\nAds: ' + list(pays.map(function (x) { return ADS[x]; })) : '') + (p ? '\nMain worry: ' + p[0].replace(/^You /, 'We ').replace(/^Your /, 'Our ') : '') + (j.score == null ? '' : '\nScore: ' + j.score + ' out of 100') + (bad.length ? '\nTo fix:\n' + bad.slice(0, 3).map(function (x) { return '- ' + x.title; }).join('\n') : '') + (c && c.behind.length ? '\nCompetitors have, we do not: ' + list(c.behind.slice(0, 3).map(function (x) { return x[0][0].toLowerCase(); })) : '') + '\nCan you help?';
      h += '<div class="rep__cta"><p><b>Want me to fix this for you?</b> Send me this report. I will look at it myself and tell you the first step.</p><div class="btns">' +
        '<a class="btn btn--wa" href="https://wa.me/' + esc(WA) + '?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener" data-event="whatsapp_click" data-link-location="tracker_result" data-service="Website check">Send this report on WhatsApp</a>' +
        '<a class="btn btn--ghost" href="' + esc(BOOK || '/contact/') + '" target="_blank" rel="noopener" data-event="booking_click" data-link-location="tracker_result">Book a free 30-minute call</a></div></div>';
    }
    return h;
  }
  function show(box, html) { box.className = 'rep'; box.innerHTML = html; box.hidden = false; void box.offsetWidth; box.classList.add('is-in'); if (window.RB && window.RB.count) window.RB.count(box); }

  function wait(on, many) {
    timers.forEach(clearTimeout); timers = []; if (!on) return;
    var S = ['Opening your website', 'Looking for forms, phone numbers and bookings', 'Reading what your tracking tools do'].concat(many ? ['Reading your competitors\' websites'] : [], ['Writing your report']);
    out.className = 'rep rep--wait'; out.hidden = false;
    out.innerHTML = '<ol role="status">' + S.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>';
    var li = out.querySelectorAll('li'); li[0].className = 'now';
    S.slice(1).forEach(function (_, i) { timers.push(setTimeout(function () { li[i].className = 'done'; li[i + 1].className = 'now'; }, 900 + i * 1300)); });
  }
  function fail(msg, byHand) {
    show(out, '<div class="rep__top"><h2>' + esc(msg) + '</h2></div>' + (byHand ? '<p class="rep__note">Send me your address and I will check it by hand.</p><div class="btns"><a class="btn" href="/contact/?service=audit">Send me a message</a></div>' : ''));
  }
  function check(url, type) {
    return fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: url, type: type }) })
      .then(function (r) { if (!/json/.test(r.headers.get('content-type') || '')) throw new Error('offline'); return r.json().then(function (j) { return { ok: r.ok, j: j }; }); });
  }
  function run() {
    if (busy) return; busy = true; btn.disabled = true;
    var a = answers(), type = a.biz === 'store' ? 'store' : 'leads', started = Date.now(), url = input.value.trim(), rivals = [form.elements.r1.value.trim(), form.elements.r2.value.trim()].filter(Boolean);
    if (demo) demo.hidden = true;
    wait(true, rivals.length); push('tracker_scan_start', { link_location: 'tc', business_type: a.biz, ad_platforms: a.ads.join(','), main_problem: a.pain, competitors: rivals.length });
    try { out.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
    Promise.all([check(url, type)].concat(rivals.map(function (r) { return check(r, type).then(function (x) { return x.ok ? Object.assign(x.j, { asked: r }) : { asked: r }; }).catch(function () { return { asked: r }; }); })))
      .then(function (x) { return new Promise(function (ok) { setTimeout(function () { ok(x); }, Math.max(0, 1600 - (Date.now() - started))); }); })
      .then(function (x) {
        wait(false); var me = x[0];
        if (!me.ok) { fail(me.j.error || 'The check did not work.', false); push('tracker_scan_error'); return; }
        show(out, report(me.j, a, x.slice(1))); push('tracker_scan_done', { score: me.j.score, problems: me.j.checks ? me.j.checks.filter(function (c) { return c.status === 'bad'; }).length : 0 });
        try { out.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
      })
      .catch(function () { wait(false); fail('The check is not working right now.', true); push('tracker_scan_error'); })
      .then(function () { busy = false; btn.disabled = false; });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (at === 0 && !picked('biz').length) return say('Pick the one that fits best.');
    if (at === 1 && !picked('ads').length) return say('Pick at least one, or "I do not run ads yet".');
    if (at === 2 && !picked('pain').length) return say('Pick the one that bothers you most.');
    if (at < steps.length - 1) { push('tracker_question', { step: at + 1 }); return go(at + 1); }
    if (!URLISH.test(input.value.trim())) return say('Enter your website address, like yourwebsite.com.', input);
    var odd = [form.elements.r1, form.elements.r2].filter(function (x) { return x.value.trim() && !URLISH.test(x.value.trim()); })[0];
    if (odd) return say('This competitor address does not look right. Use something like theirwebsite.com.', odd);
    say(''); run();
  });
  out.addEventListener('click', function (e) { if (!e.target.closest('[data-again]')) return; go(steps.length - 1, true); form.scrollIntoView({ behavior: 'smooth', block: 'center' }); form.elements.r1.focus({ preventScroll: true }); });

  var q = new URLSearchParams(location.search), site = q.get('url');
  if (site) input.value = site.slice(0, 200);
  if (q.get('type') === 'store') form.querySelector('input[name=biz][value=store]').checked = true;
  form.classList.add('is-on'); go(0, true);
  if (site) num.textContent = 'I have your website. Question 1 of ' + steps.length;
  var data = d.getElementById('tc-sample'); if (demo && data) { var ex = JSON.parse(data.textContent); show(demo, report(ex.me, ex.answers, ex.rivals, true)); }
})();
