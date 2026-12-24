/* ======================================================================
   Raju Bepari - website chat assistant, version 1.2 (Dec 22, 2026)
   1.2: built-in answers in plain words (no technical terms).
   1.1: works with the site effects (effects.js): window.RajuChat.open() / .close(),
        and the page gets the class "rc-chat-open" while the chat is open, so the
        floating "Let's talk" button steps aside.
   For https://rajubepari.netlify.app/

   Put this file in your site (for example /assets/js/raju-chat.js) and add
   ONE line before </body> on every page (see SETUP.txt):

   <script src="/assets/js/raju-chat.js" data-worker="" data-turnstile="" defer></script>

   data-worker      your Cloudflare Worker address (empty = no AI; the buttons
                    and built-in answers still work)
   data-turnstile   your Cloudflare Turnstile SITE key (public, fine to show)
   data-position    right (default) or left
   data-color       button color, for example #2563eb
   data-greeting-delay  seconds before the small "Hi!" message shows (0 = off, default 5)

   The buttons (Services, Case studies, Contact, Pricing) are answered right
   here in the page and cost nothing. Only typed questions go to the AI.
   Google Tag Manager events (no message text in them): chat_open,
   chat_quick_reply, chat_question, chat_link_click, chat_ai_error
   ====================================================================== */
(function () {
  'use strict';
  if (window.__rajuChatLoaded) return;
  window.__rajuChatLoaded = true;

  var me = document.currentScript || document.querySelector('script[src*="raju-chat"]');
  function attr(n, d) { var v = me && me.getAttribute('data-' + n); return v === null || v === undefined || v === '' ? d : v; }
  var CFG = {
    worker: String(attr('worker', '')).replace(/\/+$/, ''),
    siteKey: attr('turnstile', ''),
    position: attr('position', 'right') === 'left' ? 'left' : 'right',
    color: /^#[0-9a-f]{3,8}$/i.test(attr('color', '')) ? attr('color', '') : '#2563eb',
    greetDelay: Math.max(0, parseInt(attr('greeting-delay', '5'), 10) || 0)
  };

  /* ---------------- site facts for the built-in answers ---------------- */
  var SITE = 'https://rajubepari.netlify.app';
  var WA = 'https://wa.me/8801710992866';
  var WA_HELLO = WA + '?text=' + encodeURIComponent('Hi Raju, I found your website and want to talk about my project');
  var EMAIL = 'rajubepari56@gmail.com';
  var UPWORK = 'https://www.upwork.com/freelancers/~016342bc13e6f8ffb5';
  var S = {
    ads: { label: 'Google Ads that bring customers', url: SITE + '/services/google-ads/', text: 'Ads built around calls, forms and sales, not just clicks, so your budget goes to the ads that bring customers.' },
    ga4: { label: 'Website reports you can trust', url: SITE + '/services/ga4/', text: 'Reports that count calls, forms and sales properly, so your numbers add up.' },
    gtm: { label: 'A tidy tracking setup', url: SITE + '/services/google-tag-manager/', text: 'One clean setup that records the right actions, and that your team can understand.' },
    meta: { label: 'Facebook and Instagram see your real sales', url: SITE + '/services/meta-pixel-capi/', text: 'Each sale counted once, so Facebook and Instagram can learn from the sales your ads really bring.' },
    sgtm: { label: 'Tracking that keeps working', url: SITE + '/services/server-side-tracking/', text: 'Tracking that keeps working when ad blockers and browsers get in the way, with more control over what you share.' },
    enh: { label: 'Show Google which leads became customers', url: SITE + '/services/enhanced-offline-conversions/', text: 'Send your real sales back to Google Ads, so it learns from what matters.' },
    gmc: { label: 'Get your products back on Google', url: SITE + '/services/merchant-center/', text: 'Get your shopping account approved and your products live, so your shopping ads can run.' },
    seo: { label: 'Get found on Google Maps', url: SITE + '/services/local-seo/', text: 'Show up when nearby customers search, and turn those views into calls and bookings.' },
    aeo: { label: 'Get mentioned by ChatGPT', url: SITE + '/services/ai-search-optimization/', text: 'Make your business easy for ChatGPT and Google\u2019s AI answers to understand and mention.' }
  };
  var L = {
    allServices: { label: 'All services', url: SITE + '/services/' },
    cases: { label: 'Case studies', url: SITE + '/results/' },
    upwork: { label: 'Client reviews on Upwork', url: UPWORK },
    wa: { label: 'Message Raju on WhatsApp', url: WA_HELLO },
    email: { label: 'Email ' + EMAIL, url: 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Question from your website') },
    form: { label: 'Contact form', url: SITE + '/contact/' },
    privacy: { label: 'Privacy', url: SITE + '/privacy-policy/' }
  };

  var CHIPS = [
    { id: 'services', label: 'Services' },
    { id: 'cases', label: 'See case studies' },
    { id: 'contact', label: 'Contact / book a call' },
    { id: 'pricing', label: 'Pricing' }
  ];
  var ACTION_CHIPS = { cases: { id: 'cases', label: 'See case studies' }, contact: { id: 'contact', label: 'Contact Raju' }, services: { id: 'services', label: 'Services' } };

  function svc(k) { return { text: S[k].label + ': ' + S[k].text + '\nRead more:', links: [S[k], L.cases, L.wa] }; }
  var ANSWERS = {
    greet: function () {
      return { text: 'Hi! I\u2019m Raju\u2019s AI assistant. Ask me how to get more customers from your ads, or tap a button below.', chips: CHIPS };
    },
    services: function () {
      return { text: 'Raju offers 9 services. Tap one to read more, or ask me about it.', links: [S.ads, S.ga4, S.gtm, S.meta, S.sgtm, S.enh, S.gmc, S.seo, S.aeo, L.allServices], chips: [CHIPS[1], CHIPS[2]] };
    },
    cases: function () {
      return {
        text: 'Here are Raju\u2019s case studies:\n- Online roofing and insulation supplier in Belgium: 120% more sales, and 4 in sales for every 1 spent on ads.\n- Caf\u00e9 in Surry Hills, Sydney: ad clicks down from A$0.37 to A$0.20, and more caf\u00e9 visits at a lower cost.\nRead both on the case studies page:',
        links: [L.cases, L.upwork], chips: [CHIPS[2], CHIPS[0]]
      };
    },
    contact: function () {
      return {
        text: 'The fastest way to reach Raju is WhatsApp. He usually replies within a few hours (he works from Bangladesh, UTC+6). There\u2019s no booking calendar, so to set up a call, just message him and pick a time that suits you.',
        links: [L.wa, L.email, L.form, L.upwork], chips: [CHIPS[1], CHIPS[3]]
      };
    },
    pricing: function () {
      return {
        text: 'The price depends on the service, the size of your account or store, and how much needs fixing. Send Raju your goal on WhatsApp and he\u2019ll send a clear quote before any work starts.',
        links: [L.wa, L.form], chips: [CHIPS[1], CHIPS[0]]
      };
    },
    timeline: function () { return { text: 'A small tracking fix often takes a few days. A full setup that also connects your sales list can take one to two weeks.', links: [L.wa], chips: [CHIPS[3], CHIPS[1]] }; },
    platforms: function () { return { text: 'Raju works with Shopify, WooCommerce, Wix, WordPress and custom sites. For ads, he works with Google Ads and Meta.', links: [L.allServices], chips: [CHIPS[0], CHIPS[1]] }; },
    timezone: function () { return { text: 'Raju is in Bangladesh (UTC+6). He overlaps with US, UK and Australian working hours and usually replies on WhatsApp within a few hours.', links: [L.wa], chips: [CHIPS[2]] }; },
    agency: function () { return { text: 'Yes. Raju works behind the scenes for agencies on tracking and Google Ads, with clear notes your team can reuse.', links: [L.wa, L.allServices], chips: [CHIPS[1], CHIPS[3]] }; },
    guarantee: function () { return { text: 'No honest specialist can promise ad results. What Raju does promise is careful setup, testing and clear reporting, so you know what is working.', links: [L.cases], chips: [CHIPS[1], CHIPS[2]] }; },
    unsure: function () { return { text: 'I\u2019m not sure about that one. Raju can answer it himself on WhatsApp, usually within a few hours.', links: [L.wa, L.email], chips: CHIPS }; }
  };
  var RULES = [
    [/(price|pricing|cost|quote|rate|charge|fee|budget|how much|package)/i, 'pricing'],
    [/(case stud|portfolio|result|example|proof|sample|past work|previous work|review|testimonial|roas)/i, 'cases'],
    [/(guarantee|promise)/i, 'guarantee'],
    [/(agency|agencies|white.?label)/i, 'agency'],
    [/(time ?zone|where are you|location|located|bangladesh|available|hours)/i, 'timezone'],
    [/(how long|how many days|timeline|turnaround|deadline|take to)/i, 'timeline'],
    [/(shopify|woocommerce|wix|wordpress|webflow|platform|cms)/i, 'platforms'],
    [/(merchant|feed|disapprov|suspen)/i, 'gmc'],
    [/(server.?side|sgtm|stape)/i, 'sgtm'],
    [/(enhanced|offline conv|crm|hubspot|salesforce)/i, 'enh'],
    [/(meta|facebook|instagram|pixel|capi|conversions api)/i, 'meta'],
    [/(ga4|google analytics|analytics)/i, 'ga4'],
    [/(gtm|tag manager|consent)/i, 'gtm'],
    [/(local seo|gbp|business profile|map pack|google maps|citation)/i, 'seo'],
    [/(ai search|aeo|geo\b|llm|chatgpt|perplexity)/i, 'aeo'],
    [/(google ads|adwords|ppc|performance max|pmax|shopping ads|search ads|campaign)/i, 'ads'],
    [/(contact|whatsapp|e-?mail|call|book|meeting|talk|hire|reach|phone|upwork)/i, 'contact'],
    [/(service|offer|what do you do|help with|skills)/i, 'services']
  ];
  function localAnswer(q) {
    for (var i = 0; i < RULES.length; i++) {
      if (RULES[i][0].test(q)) { var k = RULES[i][1]; return S[k] ? svc(k) : ANSWERS[k](); }
    }
    return ANSWERS.unsure();
  }

  /* ---------------- links: only Raju's own pages and profiles become clickable ---------------- */
  function allowedLink(u) {
    try {
      if (/^mailto:rajubepari56@gmail\.com/i.test(u)) return true;
      var x = new URL(u);
      if (x.protocol !== 'https:') return false;
      if (x.hostname === 'rajubepari.netlify.app') return true;
      if (x.hostname === 'wa.me' && x.pathname === '/8801710992866') return true;
      if (x.hostname === 'www.upwork.com' && x.pathname.indexOf('/freelancers/~016342bc13e6f8ffb5') === 0) return true;
      if (x.hostname === 'www.linkedin.com' && x.pathname.indexOf('/in/rajubepari0-seo-expert') === 0) return true;
    } catch (e) {}
    return false;
  }
  function linkType(u) {
    if (/^mailto:/i.test(u)) return 'email';
    if (/wa\.me/.test(u)) return 'whatsapp';
    if (/upwork\.com/.test(u)) return 'upwork';
    if (/linkedin\.com/.test(u)) return 'linkedin';
    if (/\/results\//.test(u)) return 'case_studies';
    if (/\/contact\//.test(u)) return 'contact_page';
    if (/\/services\/|google-ads-for|local-seo-for/.test(u)) return 'service_page';
    return 'site_page';
  }

  /* ---------------- analytics ---------------- */
  function dl(event, params) {
    try { window.dataLayer = window.dataLayer || []; var o = { event: event }; for (var k in params) o[k] = params[k]; window.dataLayer.push(o); } catch (e) {}
  }

  /* ---------------- saved state (only for this browser tab visit) ---------------- */
  var KEY = 'raju_chat_v1', SKEY = 'raju_chat_session_v1';
  var state = { msgs: [], open: false, greeted: false };
  try { var saved = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (saved && Array.isArray(saved.msgs)) state = saved; } catch (e) {}
  function save() { try { state.msgs = state.msgs.slice(-40); sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  /* ---------------- styles ---------------- */
  var side = CFG.position;
  var css = [
    '#rc-root,#rc-root *{box-sizing:border-box;font-family:inherit;letter-spacing:normal;text-transform:none}',
    '#rc-root{position:fixed;' + side + ':20px;bottom:20px;z-index:2147483000;font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;font-size:15px;line-height:1.45;color:#111827}',
    '#rc-btn{display:flex;align-items:center;gap:8px;border:0;border-radius:999px;background:var(--rc-c);color:#fff;padding:13px 18px 13px 15px;font-size:15px;font-weight:600;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.22);transition:transform .15s}',
    '#rc-btn:hover{transform:translateY(-2px)}#rc-btn svg{width:22px;height:22px;flex:none}',
    '#rc-root.rc-open #rc-btn{display:none}',
    '#rc-greet{position:absolute;bottom:64px;' + side + ':0;width:270px;background:#fff;border-radius:14px;padding:13px 34px 13px 14px;box-shadow:0 10px 30px rgba(0,0,0,.18);font-size:14px;cursor:pointer;animation:rc-up .25s ease-out}',
    '#rc-greet b{display:block;margin-bottom:2px}',
    '#rc-greet-x{position:absolute;top:6px;right:6px;border:0;background:none;font-size:18px;line-height:1;color:#6b7280;cursor:pointer;padding:4px}',
    '#rc-panel{display:none;flex-direction:column;width:370px;height:560px;max-height:calc(100vh - 40px);background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.28);animation:rc-up .2s ease-out}',
    '#rc-root.rc-open #rc-panel{display:flex}',
    '#rc-head{display:flex;align-items:center;gap:10px;padding:13px 14px;background:var(--rc-c);color:#fff}',
    '#rc-av{width:38px;height:38px;border-radius:50%;object-fit:cover;background:rgba(255,255,255,.25);flex:none;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px}',
    '#rc-head .rc-t{flex:1;min-width:0}#rc-head .rc-t b{display:block;font-size:15px}#rc-head .rc-t span{font-size:12.5px;opacity:.9}',
    '#rc-close{border:0;background:rgba(255,255,255,.18);color:#fff;width:32px;height:32px;border-radius:50%;font-size:20px;line-height:1;cursor:pointer}',
    '#rc-msgs{flex:1;overflow-y:auto;padding:14px;background:#f6f7f9;display:flex;flex-direction:column;gap:10px}',
    '.rc-m{max-width:88%;padding:10px 12px;border-radius:14px;white-space:pre-wrap;word-wrap:break-word;overflow-wrap:anywhere}',
    '.rc-bot{align-self:flex-start;background:#fff;border:1px solid #e5e7eb;border-bottom-left-radius:4px}',
    '.rc-user{align-self:flex-end;background:var(--rc-c);color:#fff;border-bottom-right-radius:4px}',
    '.rc-m a{color:var(--rc-c);text-decoration:underline}.rc-user a{color:#fff}',
    '.rc-links{display:flex;flex-direction:column;gap:6px;margin-top:8px;white-space:normal}',
    '.rc-links a{display:block;text-decoration:none;border:1px solid #e5e7eb;border-radius:10px;padding:8px 10px;background:#f9fafb;color:#111827}',
    '.rc-links a:hover{border-color:var(--rc-c)}.rc-links a b{display:block;font-size:14px;color:var(--rc-c)}.rc-links a small{font-size:11.5px;color:#6b7280;word-break:break-all}',
    '.rc-chips{display:flex;flex-wrap:wrap;gap:6px;align-self:flex-start}',
    '.rc-chip{border:1px solid var(--rc-c);color:var(--rc-c);background:#fff;border-radius:999px;padding:7px 12px;font-size:13.5px;font-weight:600;cursor:pointer}',
    '.rc-chip:hover{background:var(--rc-c);color:#fff}',
    '.rc-typing{align-self:flex-start;background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:12px 14px;display:flex;gap:4px}',
    '.rc-typing i{width:7px;height:7px;border-radius:50%;background:#9ca3af;animation:rc-b 1s infinite}.rc-typing i:nth-child(2){animation-delay:.15s}.rc-typing i:nth-child(3){animation-delay:.3s}',
    '#rc-ts{display:flex;justify-content:center;background:#f6f7f9}#rc-ts:empty{display:none}',
    '#rc-form{display:flex;gap:8px;padding:10px;border-top:1px solid #e5e7eb;background:#fff}',
    '#rc-in{flex:1;min-width:0;border:1px solid #d1d5db;border-radius:12px;padding:10px 12px;font-size:15px;resize:none;height:44px;max-height:110px;color:#111827;background:#fff;outline:none}',
    '#rc-in:focus{border-color:var(--rc-c)}',
    '#rc-send{border:0;border-radius:12px;background:var(--rc-c);color:#fff;width:46px;cursor:pointer;flex:none}#rc-send:disabled{opacity:.5;cursor:default}#rc-send svg{width:20px;height:20px}',
    '#rc-foot{font-size:11.5px;color:#6b7280;text-align:center;padding:0 10px 8px;background:#fff}#rc-foot a{color:#6b7280}',
    '@keyframes rc-up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}',
    '@keyframes rc-b{0%,80%,100%{opacity:.3}40%{opacity:1}}',
    '@media (max-width:480px){#rc-root{' + side + ':12px;bottom:12px}#rc-root.rc-open{left:0;right:0;bottom:0}#rc-panel{width:100vw;height:100dvh;max-height:100dvh;border-radius:0}#rc-greet{width:min(270px,calc(100vw - 24px))}}',
    '@media (prefers-reduced-motion:reduce){#rc-root *{animation:none!important;transition:none!important}}'
  ].join('\n');

  /* ---------------- building the chat ---------------- */
  function el(tag, props, kids) {
    var e = document.createElement(tag);
    if (props) for (var k in props) { if (k === 'text') e.textContent = props[k]; else if (k === 'cls') e.className = props[k]; else e.setAttribute(k, props[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  var ICON_CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';
  var ICON_SEND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg>';

  var root, panel, msgsBox, input, sendBtn, tsBox, greetBox, busy = false;

  function build() {
    var style = el('style', { id: 'rc-style' }); style.textContent = css; document.head.appendChild(style);
    root = el('div', { id: 'rc-root' }); root.style.setProperty('--rc-c', CFG.color);
    var btn = el('button', { id: 'rc-btn', type: 'button', 'aria-label': 'Open chat with Raju\u2019s AI assistant', 'aria-expanded': 'false' });
    btn.innerHTML = ICON_CHAT; btn.appendChild(document.createTextNode('Ask me'));
    btn.addEventListener('click', function () { openChat('button'); });

    var av = el('img', { id: 'rc-av', src: SITE + '/assets/images/raju-avatar.webp', alt: '' });
    av.addEventListener('error', function () { var d = el('div', { id: 'rc-av', text: 'RB' }); av.parentNode.replaceChild(d, av); });
    var close = el('button', { id: 'rc-close', type: 'button', 'aria-label': 'Close chat', text: '\u00d7' });
    close.addEventListener('click', closeChat);
    var head = el('div', { id: 'rc-head' }, [av, el('div', { cls: 'rc-t' }, [el('b', { text: 'Raju\u2019s AI assistant' }), el('span', { text: 'Ask about services, results or pricing' })]), close]);

    msgsBox = el('div', { id: 'rc-msgs', role: 'log', 'aria-live': 'polite' });
    tsBox = el('div', { id: 'rc-ts' });
    input = el('textarea', { id: 'rc-in', rows: '1', maxlength: '500', placeholder: 'Type your question\u2026', 'aria-label': 'Your question' });
    sendBtn = el('button', { id: 'rc-send', type: 'submit', 'aria-label': 'Send' }); sendBtn.innerHTML = ICON_SEND;
    var form = el('form', { id: 'rc-form' }, [input, sendBtn]);
    form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input.value); } });
    input.addEventListener('input', function () { input.style.height = '44px'; input.style.height = Math.min(input.scrollHeight, 110) + 'px'; });
    var foot = el('div', { id: 'rc-foot' });
    foot.appendChild(document.createTextNode('AI answers can be wrong. For a quote, message Raju. '));
    foot.appendChild(el('a', { href: L.privacy.url, text: 'Privacy' }));

    panel = el('div', { id: 'rc-panel', role: 'dialog', 'aria-label': 'Chat with Raju\u2019s AI assistant' }, [head, msgsBox, tsBox, form, foot]);
    root.appendChild(panel); root.appendChild(btn);
    document.body.appendChild(root);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('rc-open')) closeChat(); });

    // Any link on the site to #chat opens the chat.
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest && e.target.closest('a[href$="#chat"]');
      if (!a) return;
      var here = location.href.split('#')[0].replace(/\/$/, '');
      var there = (a.href || '').split('#')[0].replace(/\/$/, '');
      if (there === here) { e.preventDefault(); openChat('link'); }
    });

    if (state.open) openChat('restore');
    else if (!state.greeted && CFG.greetDelay > 0) setTimeout(showGreeting, CFG.greetDelay * 1000);
    if (location.hash === '#chat') openChat('link');
  }

  function showGreeting() {
    if (state.greeted || root.classList.contains('rc-open')) return;
    state.greeted = true; save();
    var x = el('button', { id: 'rc-greet-x', type: 'button', 'aria-label': 'Hide message', text: '\u00d7' });
    greetBox = el('div', { id: 'rc-greet', role: 'button', tabindex: '0' }, [el('b', { text: 'Hi there!' }), document.createTextNode('Questions about Google Ads or tracking? I can help, or show you Raju\u2019s case studies.'), x]);
    x.addEventListener('click', function (e) { e.stopPropagation(); hideGreeting(); });
    greetBox.addEventListener('click', function () { openChat('greeting'); });
    greetBox.addEventListener('keydown', function (e) { if (e.key === 'Enter') openChat('greeting'); });
    root.appendChild(greetBox);
  }
  function hideGreeting() { if (greetBox && greetBox.parentNode) greetBox.parentNode.removeChild(greetBox); greetBox = null; }

  function openChat(how) {
    hideGreeting();
    root.classList.add('rc-open');
    document.documentElement.classList.add('rc-chat-open');
    root.querySelector('#rc-btn').setAttribute('aria-expanded', 'true');
    state.open = true; state.greeted = true;
    if (!state.msgs.length) state.msgs.push(botMsg(ANSWERS.greet()));
    save(); renderAll();
    if (how !== 'restore') { dl('chat_open', { chat_open_from: how }); setTimeout(function () { input.focus(); }, 50); }
  }
  function closeChat() {
    root.classList.remove('rc-open');
    document.documentElement.classList.remove('rc-chat-open');
    root.querySelector('#rc-btn').setAttribute('aria-expanded', 'false');
    state.open = false; save();
  }

  function botMsg(a) { return { role: 'bot', text: a.text, links: a.links || [], chips: a.chips || [] }; }

  // Text with full https links turned into links (only Raju's own pages and profiles).
  function richText(parent, text) {
    var re = /(https:\/\/[^\s<>"]+|rajubepari56@gmail\.com)/g, last = 0, m;
    while ((m = re.exec(text))) {
      var raw = m[0], url = raw, trail = '';
      var t = url.match(/[).,;:!?'"]+$/); if (t) { trail = t[0]; url = url.slice(0, -trail.length); }
      parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      var href = url.indexOf('@') > 0 && url.indexOf('http') !== 0 ? 'mailto:' + url : url;
      if (allowedLink(href)) parent.appendChild(makeLink(href, url));
      else parent.appendChild(document.createTextNode(url));
      if (trail) parent.appendChild(document.createTextNode(trail));
      last = m.index + raw.length;
    }
    parent.appendChild(document.createTextNode(text.slice(last)));
  }
  function makeLink(href, labelNode) {
    var a = el('a', { href: href });
    if (typeof labelNode === 'string') a.textContent = labelNode; else a.appendChild(labelNode);
    var external = !/^https:\/\/rajubepari\.netlify\.app/.test(href) && !/^mailto:/.test(href);
    if (external) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); }
    a.addEventListener('click', function () {
      var p = { link_type: linkType(href) };
      if (/^https:\/\/rajubepari\.netlify\.app/.test(href)) p.link_url = href;
      dl('chat_link_click', p);
    });
    return a;
  }

  function renderAll() {
    msgsBox.innerHTML = '';
    state.msgs.forEach(function (m, i) { renderMsg(m, i === state.msgs.length - 1); });
    scrollDown();
  }
  function renderMsg(m, isLast) {
    var b = el('div', { cls: 'rc-m ' + (m.role === 'user' ? 'rc-user' : 'rc-bot') });
    if (m.role === 'user') b.textContent = m.text; else richText(b, m.text);
    if (m.links && m.links.length) {
      var box = el('div', { cls: 'rc-links' });
      m.links.forEach(function (l) {
        if (!allowedLink(l.url)) return;
        var lab = el('span'); lab.appendChild(el('b', { text: l.label }));
        lab.appendChild(el('small', { text: l.url.replace(/^mailto:/, '').replace(/\?.*$/, '') }));
        box.appendChild(makeLink(l.url, lab));
      });
      b.appendChild(box);
    }
    msgsBox.appendChild(b);
    if (isLast && m.role === 'bot' && m.chips && m.chips.length) {
      var row = el('div', { cls: 'rc-chips' });
      m.chips.forEach(function (c) {
        var chip = el('button', { cls: 'rc-chip', type: 'button', text: c.label });
        chip.addEventListener('click', function () { quick(c); });
        row.appendChild(chip);
      });
      msgsBox.appendChild(row);
    }
  }
  function scrollDown() { msgsBox.scrollTop = msgsBox.scrollHeight; }
  function add(m) { state.msgs.push(m); save(); renderAll(); }
  var typingEl = null;
  function typing(on) {
    if (on && !typingEl) { typingEl = el('div', { cls: 'rc-typing', 'aria-label': 'Typing' }, [el('i'), el('i'), el('i')]); msgsBox.appendChild(typingEl); scrollDown(); }
    if (!on && typingEl) { if (typingEl.parentNode) typingEl.parentNode.removeChild(typingEl); typingEl = null; }
  }

  function quick(c) {
    if (busy) return;
    dl('chat_quick_reply', { chat_topic: c.id });
    add({ role: 'user', text: c.label });
    add(botMsg(ANSWERS[c.id]()));
  }

  /* ---------------- talking to the AI server ---------------- */
  var tsWidget = null, tsWaiter = null;
  function loadTurnstile() {
    return new Promise(function (res, rej) {
      if (window.turnstile) return res();
      var s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true; s.onload = function () { res(); }; s.onerror = function () { rej(new Error('ts-load')); };
      document.head.appendChild(s);
    });
  }
  function humanToken() {
    return loadTurnstile().then(function () {
      return new Promise(function (res, rej) {
        var done = false;
        var timer = setTimeout(function () { if (!done) { done = true; rej(new Error('ts-timeout')); } }, 45000);
        tsWaiter = function (err, token) { if (done) return; done = true; clearTimeout(timer); tsWaiter = null; if (err) rej(err); else res(token); };
        if (tsWidget === null) {
          tsWidget = window.turnstile.render(tsBox, {
            sitekey: CFG.siteKey, action: 'raju_chat', appearance: 'interaction-only', size: 'flexible',
            callback: function (t) { if (tsWaiter) tsWaiter(null, t); },
            'error-callback': function () { if (tsWaiter) tsWaiter(new Error('ts-error')); },
            'expired-callback': function () {}
          });
        } else {
          window.turnstile.reset(tsWidget);
        }
      });
    });
  }
  function getSession(fresh) {
    if (!fresh) {
      try { var s = JSON.parse(sessionStorage.getItem(SKEY) || 'null'); if (s && s.token && s.exp > Date.now() + 30000) return Promise.resolve(s.token); } catch (e) {}
    }
    return humanToken().then(function (token) { return post('/session', { turnstile: token }); }).then(function (r) {
      if (!r.ok || !r.data.session) throw r;
      try { sessionStorage.setItem(SKEY, JSON.stringify({ token: r.data.session, exp: r.data.expiresAt })); } catch (e) {}
      return r.data.session;
    });
  }
  function post(path, body) {
    var ctl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 25000);
    return fetch(CFG.worker + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { clearTimeout(t); return { ok: r.ok, status: r.status, data: d || {} }; }); })
      .catch(function (e) { clearTimeout(t); return { ok: false, status: 0, data: {} }; });
  }
  function historyFor() {
    return state.msgs.slice(0, -1).filter(function (m) { return m.text; }).slice(-6).map(function (m) { return { role: m.role, text: String(m.text).slice(0, 600) }; });
  }
  function askAI(q, retried) {
    return getSession(retried).then(function (session) {
      return post('/chat', { session: session, message: q, history: historyFor() });
    }).then(function (r) {
      if (r.status === 401 && !retried) { try { sessionStorage.removeItem(SKEY); } catch (e) {} return askAI(q, true); }
      return r;
    });
  }

  function ask(raw) {
    var q = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 500);
    if (!q || busy) return;
    input.value = ''; input.style.height = '44px';
    add({ role: 'user', text: q });
    dl('chat_question', { chat_ai: CFG.worker ? 'yes' : 'no' });
    if (!CFG.worker || !CFG.siteKey) { add(botMsg(localAnswer(q))); return; }
    busy = true; sendBtn.disabled = true; typing(true);
    askAI(q, false).then(function (r) {
      typing(false);
      if (r.ok && r.data.reply) {
        var chips = (r.data.actions || []).map(function (a) { return ACTION_CHIPS[a]; }).filter(Boolean);
        add({ role: 'bot', text: String(r.data.reply), links: [], chips: chips });
        return;
      }
      var code = r.data && r.data.error && r.data.error.status;
      dl('chat_ai_error', { chat_error: code || ('http_' + r.status) });
      if (r.status === 429 || code === 'RC_PRIVATE' || code === 'RC_TOO_BIG') {
        add({ role: 'bot', text: String(r.data.error.message || ''), links: [L.wa, L.email], chips: [CHIPS[1]] });
      } else {
        add(botMsg(localAnswer(q)));
      }
    }, function (err) {
      typing(false);
      dl('chat_ai_error', { chat_error: (err && err.message) || (err && err.data && err.data.error && err.data.error.status) || 'session' });
      add(botMsg(localAnswer(q)));
    }).then(function () { busy = false; sendBtn.disabled = false; input.focus(); });
  }

  // For other scripts on the site (the floating "Let's talk" button in effects.js).
  window.RajuChat = {
    open: function (from) { if (root) openChat(typeof from === 'string' ? from : 'api'); },
    close: function () { if (root) closeChat(); },
    isOpen: function () { return !!(root && root.classList.contains('rc-open')); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
