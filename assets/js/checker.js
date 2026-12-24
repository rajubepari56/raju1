/* Free website check: asks one question at a time, reads the visitor's website and up to two competitors, and writes the report. */
(function () {
  'use strict';
  var d = document, form = d.querySelector('form[data-checker]'); if (!form) return;
  var out = d.getElementById('tc-out'), demo = d.getElementById('tc-demo'), input = d.getElementById('tc-url'), err = d.getElementById('tc-err'), btn = d.getElementById('wz-next');
  var API = form.getAttribute('data-api') || '/api/scan', WA = form.getAttribute('data-wa'), BOOK = form.getAttribute('data-book'), MAIL = form.getAttribute('data-mail'), MAILER = form.getAttribute('data-mailer') || '', note = '', gaveMail = false, busy = false, timers = [], ME = d.currentScript ? d.currentScript.src : '', JS = ME.replace(/checker\.js.*$/, ''), V = (ME.match(/\?.*$/) || [''])[0];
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

  /* ---------- the questions, one at a time ---------- */
  var ADS = { google: 'Google Ads', meta: 'Facebook and Instagram', microsoft: 'Microsoft (Bing)', tiktok: 'TikTok', linkedin: 'LinkedIn' };
  var BIZ = { service: 'a local service business', store: 'an online shop', pro: 'a professional business', food: 'a restaurant or caf\u00e9', other: 'a business' };
  var PAIN = {
    customers: ['You pay for clicks, but get few customers', 'Block the searches that never buy, and let Google learn from real leads and sales instead of clicks.', '/services/google-ads/', 'Google Ads that bring customers'],
    which: ['You cannot tell which ad works', 'Count every call, form and sale once, next to the ad that brought it.', '/services/google-tag-manager/', 'See which ad brought each lead'],
    match: ['Your reports do not match your real sales', 'Find what is missing or counted twice, then test each step with a real order or lead.', '/services/ga4/', 'Website reports you can trust'],
    maps: ['People nearby do not find you on Google', 'Improve your Google profile, reviews and local pages. This website check cannot see your Google profile, so I look at that by hand.', '/services/local-seo/', 'Get found on Google Maps'],
    rejected: ['Google rejected your products or ads', 'Find the exact reason, fix it on the website and in the account, then ask for a new review. The reason is inside your account, so I look at that with you.', '/services/merchant-center/', 'Get your products back on Google']
  };
  var steps = {}, order = [], at = 'biz', seen = {}, given = false, back = d.getElementById('wz-back'), bar = d.getElementById('wz-bar'), num = d.getElementById('wz-n'), log = d.getElementById('wz-log'), add = d.getElementById('wz-add'), F = form.elements, moving = 0;
  [].forEach.call(form.querySelectorAll('.wz__s'), function (s) { var q = s.getAttribute('data-q'); steps[q] = s; order.push(q); });
  var URLISH = /^(https?:\/\/)?[^\s\/]+\.[^\s\/.]{2,}(\/\S*)?$/i;
  function picked(name) { return [].map.call(form.querySelectorAll('input[name=' + name + ']:checked'), function (x) { return x.value; }); }
  function text(name) { return F[name].value.trim().replace(/\s+/g, ' '); }
  function own(name) { return picked(name).indexOf('other') >= 0 ? text(name + '_other') : ''; }                     // what they wrote after "Something else"
  function answers() {
    var biz = picked('biz')[0] || '', runs = picked('run')[0] || '';
    return { biz: biz, what: biz === 'other' ? own('biz') : text('what'), run: runs, ads: runs === 'yes' ? picked('ads').filter(function (x) { return x !== 'other'; }) : ['none'], adsOther: runs === 'yes' ? own('ads') : '', pain: picked('pain')[0] || '', painOther: own('pain') };
  }
  /* the questions that fit this visitor: whoever wrote what they do is not asked again, and only people with ads are asked where */
  function path() {
    var biz = picked('biz')[0], runs = picked('run')[0];
    return order.filter(function (q) { return !(q === 'what' && biz === 'other') && !(q === 'ads' && runs && runs !== 'yes') && !(q === 'url' && given); });
  }
  function say(m, el) { err.textContent = m; err.hidden = !m; if (el) el.focus(); }
  function label() {
    var p = path(), last = p[p.length - 1] === at, empty = (at === 'what' && !text('what')) || (at === 'rivals' && !text('r1') && !text('r2'));
    btn.textContent = last ? (empty ? 'Skip and show my report' : 'Show my report') : empty ? 'Skip' : 'Next';
  }
  var SHORT = { service: 'Local service', store: 'Online shop', pro: 'Professional', food: 'Restaurant or caf\u00e9' };
  function told(q) {
    var a = answers();
    if (q === 'biz') return a.biz === 'other' ? a.what : SHORT[a.biz];
    if (q === 'what') return text('what');
    if (q === 'run') return { yes: 'Ads are running', before: 'Stopped my ads', no: 'No ads yet' }[a.run];
    if (q === 'ads') return places(a);
    if (q === 'pain') return a.pain === 'other' ? a.painOther : a.pain ? form.querySelector('input[name=pain]:checked + span').textContent : '';
    if (q === 'url') return text('url');
    return '';
  }
  function places(a) { return list(a.ads.map(function (x) { return ADS[x]; }).filter(Boolean).concat(a.adsOther ? [a.adsOther] : [])); }
  function drawLog() {
    var p = path(), h = (given && at !== 'url' ? ['url'] : []).concat(p.filter(function (q) { return q !== at && seen[q]; })).map(function (q) { var t = told(q); return t ? '<li><button type="button" data-to="' + q + '" title="Change this answer"><span>' + esc(t) + '</span><span class="sr">, change this answer</span></button></li>' : ''; }).join('');
    log.innerHTML = h; log.hidden = !h;
  }
  /* the second question speaks about their kind of business */
  var OFFER = { service: ['Which service do you offer, and in which area?', 'Type your service and your city or area'], store: ['What do you sell, and where do you ship?', 'Type your products and where you ship'], pro: ['What do you help your clients with, and where?', 'Type your main service and your city'], food: ['What do you serve, and where are you?', 'Type your kind of food and your city'] };
  function fit() { var o = OFFER[picked('biz')[0]]; if (o) { d.getElementById('wz-what-q').textContent = o[0]; F.what.placeholder = o[1]; } }
  function go(q, quiet) {
    if (q === 'what') fit();
    at = q; order.forEach(function (k) { steps[k].hidden = k !== q; }); say('');
    var p = path(), i = p.indexOf(q); back.hidden = i < 1; num.textContent = 'Question ' + (i + 1) + ' of ' + p.length; bar.style.width = (i + 1) / p.length * 100 + '%';
    label(); drawLog(); if (quiet) return;
    var box = steps[q].querySelector('input[type=text]'), phone = window.matchMedia('(pointer:coarse)').matches;            // on a phone the keyboard would cover the question
    (box && !phone ? box : steps[q].querySelector('legend')).focus({ preventScroll: true });
    var top = num.getBoundingClientRect().top; if (top < 80 || top > innerHeight * .7) form.scrollIntoView({ behavior: 'auto', block: 'start' });   // the question stays where it is; only move when it is out of sight
  }
  function next() {
    clearTimeout(moving); var n, a = answers(), p;
    if (at === 'biz' && !a.biz) return say('Pick the one that fits best.');
    if (at === 'biz' && a.biz === 'other' && a.what.length < 3) return say('Write a few words about your business.', F.biz_other);
    if (at === 'run' && !a.run) return say('Pick the one that fits best.');
    if (at === 'ads' && !picked('ads').length) return say('Pick at least one.');
    if (at === 'ads' && picked('ads').indexOf('other') >= 0 && a.adsOther.length < 2) return say('Write where else you run ads.', F.ads_other);
    if (at === 'pain' && !a.pain) return say('Pick the one that bothers you most.');
    if (at === 'pain' && a.pain === 'other' && a.painOther.length < 3) return say('Write a few words about the problem.', F.pain_other);
    if (at === 'url' && !URLISH.test(text('url'))) return say('Enter your website address, like yourwebsite.com.', input);
    if (at === 'rivals') { n = [F.r1, F.r2].filter(function (x) { return x.value.trim() && !URLISH.test(x.value.trim()); })[0]; if (n) return say('This address does not look right. Use something like theirwebsite.com.', n); }
    seen[at] = true; p = path(); push('tracker_question', { step: at });
    if (at === p[p.length - 1]) { drawLog(); say(''); return run(); }
    go(p[p.indexOf(at) + 1]);
  }
  back.addEventListener('click', function () { clearTimeout(moving); var p = path(); go(p[p.indexOf(at) - 1]); });
  log.addEventListener('click', function (e) { var b = e.target.closest('[data-to]'); if (!b || busy) return; clearTimeout(moving); if (b.getAttribute('data-to') === 'url') given = false; go(b.getAttribute('data-to')); });
  add.addEventListener('click', function () { F.r2.hidden = false; add.hidden = true; F.r2.focus(); });
  function others(name, focus) {
    var box = form.querySelector('[data-other=' + name + ']'); if (!box) return;
    var on = picked(name).indexOf('other') >= 0, was = !box.hidden; box.hidden = !on; if (on && !was && focus) F[name + '_other'].focus();
  }
  form.addEventListener('change', function (e) { others(e.target.name, false); });
  form.addEventListener('input', function () { say(''); label(); });                                                        // on typing, not on leaving the box: the button must not move under the mouse
  form.addEventListener('click', function (e) {
    var t = e.target; if (!t.matches('.wz__o input') || !e.detail) return;                                                 // a tap or a mouse click; with the keyboard people press Next themselves
    clearTimeout(moving); if (t.value === 'other') return others(t.name, true);
    if (t.type === 'radio') moving = setTimeout(next, 130);                                                                // long enough to see the choice light up
  });
  form.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && e.target.tagName === 'TEXTAREA') { e.preventDefault(); next(); } });

  /* ---------- what the answers add to the check ---------- */
  function tool(j, n) { return (j.tools || []).some(function (t) { return t.name === n; }); }
  function withAds(j, a) {
    var add = [], ga = tool(j, 'Google Analytics');
    function miss(id, name, what, soft) { add.push({ id: 'pay_' + id, status: soft ? 'warn' : 'bad', title: 'You pay for ' + name + ', but ' + (soft ? 'I could not see the connection' : 'they are not connected to your website'), text: soft ? 'I found no ' + what + ' on your website. It can also be connected through Google Analytics, and I cannot see that from outside.' : 'I found no ' + what + ' on your website. The ads cannot learn which people became customers, so they keep paying for clicks.', fix: soft ? 'Open Google Ads and check that your real leads or sales show up there as conversions.' : 'Connect ' + name + ' to your website and send it your real leads or sales.' }); }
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
  var PDFB = '<button type="button" class="btn" data-pdf><span>Download PDF</span></button>';
  var GROUPS = [['bad', 'What to fix first'], ['warn', 'Check these'], ['ok', 'This works']];
  function report(j, a, rivals, sample) {
    j = upgrade(j); a = a || { ads: [] }; rivals = rivals || [];
    var name = sample ? 'You' : host(j.page), names, h, store = a.biz === 'store', pays = a.ads.filter(function (x) { return ADS[x]; }).map(function (x) { return ADS[x]; }).concat(a.adsOther ? [a.adsOther] : []), extra = j.blocked ? [] : withAds(j, a);
    var checks = extra.concat(j.checks), bad = checks.filter(function (c) { return c.status === 'bad'; }), c = j.facts && !j.blocked ? compare(j, rivals, store) : null, p = a.pain === 'other' && a.painOther ? [a.painOther, 'This check cannot answer that by itself. Send me the report and I will look into it with you.', '/contact/?service=audit', 'Ask me about this'] : PAIN[a.pain];
    if (c) names = c.ok.map(function (r, i) { return sample ? 'Competitor' : host(r.page); });

    /* the short answer */
    var you = a.what ? 'You told me: ' + a.what.replace(/[.!?\s]+$/, '') + '. ' : a.biz ? 'You run ' + BIZ[a.biz] + '. ' : '';
    you += pays.length ? 'You pay for ads on ' + list(pays) + '. ' : a.run === 'before' ? 'You stopped your ads. Fix these things before you start again. ' : a.ads.indexOf('none') >= 0 ? 'You do not run ads yet, so this is the best time to get the basics right. ' : '';
    var paid = extra.filter(function (x) { return x.status === 'bad'; })[0], main, miss = j.found - j.counted;
    if (paid) main = paid.title + '. ' + paid.text;
    else if (bad.length && miss > 0 && j.found) main = (store ? miss + ' of the 4 steps to a sale ' + (miss === 1 ? 'is' : 'are') + ' not counted.' : miss + ' of the ' + j.found + ' ways customers can reach you ' + (miss === 1 ? 'is' : 'are') + ' not counted.') + (pays.length ? ' So your ads cannot learn who becomes a customer, and you cannot see which ad to stop.' : ' When you start ads, you will not see which one works.');
    else if (bad.length) main = bad[0].title + '. ' + bad[0].text;
    else if (c && c.behind.length) main = 'Your counting looks fine. The gap is on the page: ' + (c.behind.length === 1 ? 'there is 1 thing' : 'there are ' + c.behind.length + ' things') + ' your competitors offer and you do not.';
    else main = 'I found no big problem from outside. If results are still weak, the reason is most likely inside your ad account: the searches, the budget or the ads.';

    h = '<div class="rep__top"><p class="rep__site">' + (sample ? 'Example report' : 'Report for <b>' + esc(name) + '</b>') + '</p>' + (sample || j.blocked ? '' : PDFB.replace('btn', 'btn btn--ghost btn--sm rep__pdf'));
    if (j.blocked) h += '<h2>' + esc(j.headline) + '</h2></div><p class="rep__note">' + esc(j.blocked) + ' So I will not guess a result. Send me your address and I will check it by hand.</p>';
    else {
      h += '<h2>The short answer</h2></div><div class="rep__sum"><p>' + esc(you) + esc(j.headline) + '</p><p><b>Your main problem:</b> ' + esc(main) + '</p>' +
        (p ? '<p><b>About what bothers you:</b> ' + esc(p[0].replace(/[.!?\s]+$/, '')) + '. ' + esc(p[1]) + ' <a href="' + esc(p[2]) + '">' + esc(p[3]) + '</a></p>' : '') + '</div>' +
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
      var msg = 'Hi Raju, I checked ' + name + ' on your website.' + (a.what ? '\nWhat we do: ' + a.what : a.biz ? '\nWe are ' + BIZ[a.biz] : '') + (pays.length ? '\nAds: ' + list(pays) : a.run === 'before' ? '\nAds: we ran ads before and stopped' : a.run === 'no' ? '\nAds: not yet' : '') + (p ? '\nMain worry: ' + (a.pain === 'other' ? p[0] : p[0].replace(/^You /, 'We ').replace(/^Your /, 'Our ')) : '') + (j.score == null ? '' : '\nScore: ' + j.score + ' out of 100') + (bad.length ? '\nTo fix:\n' + bad.slice(0, 3).map(function (x) { return '- ' + x.title; }).join('\n') : '') + (c && c.behind.length ? '\nCompetitors have, we do not: ' + list(c.behind.slice(0, 3).map(function (x) { return x[0][0].toLowerCase(); })) : '') + '\nCan you help?';
      note = msg;
      if (MAILER && !j.blocked) h += '<form class="rep__mail" id="rep-mailform" novalidate><label for="rep-mail"><b>Get the full report as a PDF</b></label><div class="rep__row"><input class="field" id="rep-mail" type="email" autocomplete="email" inputmode="email" maxlength="254" placeholder="you@company.com" aria-describedby="rep-mailnote"><button class="btn" type="submit">Send me the PDF</button></div><div id="rep-human"></div><p class="rep__say" id="rep-say" role="status" hidden></p><p class="small" id="rep-mailnote">The PDF downloads now and also goes to your inbox. I get a copy with your email address, and I may write to you once about it. No newsletter.</p></form>';
      h += '<div class="rep__cta"><p><b>Want me to fix this for you?</b> Send me this report. I will look at it myself and tell you the first step.</p><div class="btns">' + '<a class="btn btn--wa" href="https://wa.me/' + esc(WA) + '?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener" data-event="whatsapp_click" data-link-location="tracker_result" data-service="Website check">Send this report on WhatsApp</a>' +
        '<a class="btn btn--ghost" href="mailto:' + esc(MAIL) + '?subject=' + encodeURIComponent('Website check: ' + name) + '&amp;body=' + encodeURIComponent(msg + '\n\n(You can attach the PDF report to this email.)') + '" data-event="email_click" data-link-location="tracker_result">Send it to me by email</a>' +
        (j.blocked || MAILER ? '' : PDFB.replace('btn', 'btn btn--ghost').replace('Download PDF', 'Download the full report (PDF)')) +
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
    wait(true, rivals.length); push('tracker_scan_start', { link_location: 'tc', business_type: a.biz, ad_platforms: a.ads.concat(a.adsOther ? ['other'] : []).join(','), main_problem: a.pain, competitors: rivals.length });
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
  form.addEventListener('submit', function (e) { e.preventDefault(); if (!busy) next(); });
  /* the whole report as a PDF file, made in the visitor's browser */
  function pdf(b, after) {
    var all = out.querySelectorAll('[data-pdf]'), site = out.querySelector('.rep__site b').textContent, wa = out.querySelector('.btn--wa'), txt = b.querySelector('span'), old = txt ? txt.textContent : '', bad = out.querySelector('.rep__pdferr'); if (bad) bad.remove();
    [].forEach.call(all, function (x) { x.disabled = true; }); if (txt) txt.textContent = 'Making your PDF...';
    return (window.RBReport ? Promise.resolve() : new Promise(function (ok, no) { var s = d.createElement('script'); s.src = JS + 'report-pdf.js' + V; s.onload = ok; s.onerror = no; d.head.appendChild(s); }))
      .then(function () { return window.RBReport.make(out, { base: JS.replace(/js\/$/, ''), site: site, wa: wa.href, book: BOOK, phone: '+' + WA, mail: form.getAttribute('data-mail'), home: JS.replace(/assets\/js\/$/, ''), date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) }); })
      .then(function (doc) { doc.save('website-report-' + site.replace(/[^a-z0-9.-]+/gi, '-') + '.pdf'); push('report_download', { link_location: 'tracker_result' }); return after ? after(doc, site) : null; })
      .catch(function () { var p = d.createElement('p'); p.className = 'rep__note rep__pdferr'; p.setAttribute('role', 'alert'); p.textContent = 'The PDF could not be made. Please check your internet connection and try again.'; b.parentNode.insertAdjacentElement('afterend', p); push('report_download_error'); })
      .then(function () { if (txt) txt.textContent = old; [].forEach.call(all, function (x) { x.disabled = false; }); });
  }
  out.addEventListener('click', function (e) { var b = e.target.closest('[data-pdf]'); if (!b) return; var f = d.getElementById('rep-mail'); if (f && !gaveMail) { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); f.focus({ preventScroll: true }); return; } pdf(b); });

  /* the report by email: download first, then the "are you human" check, then the email */
  function human(box) {
    try { var s = JSON.parse(sessionStorage.getItem('raju_chat_session_v1') || 'null'); if (s && s.token && s.exp > Date.now() + 60000) return Promise.resolve(s.token); } catch (e) {}
    return (window.turnstile ? Promise.resolve() : new Promise(function (ok, no) { var s = d.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = ok; s.onerror = no; d.head.appendChild(s); }))
      .then(function () { return new Promise(function (ok, no) { box.innerHTML = ''; var i = d.createElement('div'); box.appendChild(i); var t = setTimeout(function () { no(new Error('human')); }, 180000);
        window.turnstile.render(i, { sitekey: form.getAttribute('data-human'), action: 'raju_chat', appearance: 'interaction-only', callback: function (k) { clearTimeout(t); ok(k); }, 'error-callback': function () { clearTimeout(t); no(new Error('human')); }, 'before-interactive-callback': function () { tell('Your PDF is ready. To email it, please tick the box above.'); } }); }); })
      .then(function (k) { return post('/session', { turnstile: k }); }).then(function (r) { box.innerHTML = ''; try { sessionStorage.setItem('raju_chat_session_v1', JSON.stringify({ token: r.session, exp: r.expiresAt })); } catch (e) {} return r.session; });
  }
  function post(path, b) { return fetch(MAILER + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j && j.error && j.error.status || 'mail'); return j; }); }); }
  function tell(m, bad) { var p = d.getElementById('rep-say'); if (!p) return; p.hidden = !m; p.textContent = m; p.classList.toggle('is-bad', !!bad); }
  out.addEventListener('submit', function (e) {
    if (e.target.id !== 'rep-mailform') return; e.preventDefault();
    var f = d.getElementById('rep-mail'), mail = f.value.trim(), b = e.target.querySelector('button'); if (b.disabled) return;
    if (!/^[^\s@,;<>"']+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i.test(mail)) { tell('Enter your email address, like you@company.com.', true); f.focus(); return; }
    b.disabled = true; gaveMail = true; tell('Making your PDF...');
    pdf(b, function (doc, site) {
      tell('Your PDF is downloading. Sending it to ' + mail + '...');
      return human(d.getElementById('rep-human')).then(function (s) { return post('/report', { session: s, email: mail, site: site, summary: note, pdf: doc.output('datauristring').split(',').pop() }); })
        .then(function () { tell('Done. The PDF is downloaded, and a copy is on its way to ' + mail + '. Not there in a few minutes? Look in your spam folder.'); push('report_email', { link_location: 'tracker_result' }); push('generate_lead', { link_location: 'tracker_result', lead_type: 'website_report' }); })
        .catch(function (x) { try { if (/SESSION/.test(x.message)) sessionStorage.removeItem('raju_chat_session_v1'); } catch (y) {} d.getElementById('rep-human').innerHTML = ''; tell('Your PDF is downloaded, but the email could not be sent. You can send it to me with the WhatsApp or email button below.', true); push('report_email_error', { reason: String(x && x.message).slice(0, 40) }); });
    }).then(function () { b.disabled = false; });
  });
  out.addEventListener('click', function (e) { if (!e.target.closest('[data-again]')) return; go('rivals', true); form.scrollIntoView({ behavior: 'smooth', block: 'center' }); F.r1.focus({ preventScroll: true }); });

  var q = new URLSearchParams(location.search), site = (q.get('url') || '').trim().slice(0, 200);
  if (site) { input.value = site; given = URLISH.test(site); }                                                             // they typed it on the home page already
  if (q.get('type') === 'store') form.querySelector('input[name=biz][value=store]').checked = true;
  ['biz', 'ads', 'pain'].forEach(function (n) { others(n, false); });                                                      // the browser may bring old answers back
  form.classList.add('is-on'); go('biz', true);
  /* keep the box as tall as the longest question, so nothing jumps between questions */
  var body = d.getElementById('wz-body'), wide = 0;
  function hold() {
    if (form.clientWidth === wide) return; wide = form.clientWidth; body.style.minHeight = '';
    var here = steps[at].offsetHeight, tall = Math.max.apply(null, order.map(function (q) { var s = steps[q], h = s.hidden, o = s.querySelector('.wz__other'), oh = o && o.hidden, v; s.hidden = false; if (o) o.hidden = true; v = s.offsetHeight; s.hidden = h; if (o) o.hidden = oh; return v; }));
    body.style.minHeight = (body.offsetHeight - here - (log.hidden ? 0 : log.offsetHeight) + tall + 76) + 'px';
  }
  hold(); window.addEventListener('resize', hold); if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { wide = 0; hold(); });
  var data = d.getElementById('tc-sample'); if (demo && data) { var ex = JSON.parse(data.textContent); show(demo, report(ex.me, ex.answers, ex.rivals, true)); }
})();
