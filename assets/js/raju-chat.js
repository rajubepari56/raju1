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
  var AI = !!(CFG.worker && CFG.siteKey), NAME = AI ? 'Raju\u2019s AI assistant' : 'Raju\u2019s assistant';   // without the AI, the answers are written by Raju
  var L = {
    allServices: { label: 'All services', url: SITE + '/services/' },
    check: { label: 'Free website check', url: SITE + '/tracking-checker/' },
    book: { label: 'Book a free 30-minute call', url: 'https://calendly.com/rajubepari/30min' },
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

  // Buttons that lead from one answer to the next.
  var C = {
    sales: { id: 'sales', label: 'I want more sales' }, leads: { id: 'leads', label: 'I want more leads' }, adsRun: { id: 'adsRun', label: 'My ads are running' }, adsNone: { id: 'adsNone', label: 'I have no ads yet' },
    clicks: { id: 'clicks', label: 'Clicks, but no customers' }, which: { id: 'which', label: 'I can\u2019t tell which ad works' }, match: { id: 'match', label: 'My numbers don\u2019t match' }, maps: { id: 'maps', label: 'Not found on Google Maps' },
    rejected: { id: 'rejected', label: 'Products rejected' }, fast: { id: 'fast', label: 'How fast can it work?' }, spend: { id: 'spend', label: 'How much should I spend?' }, price: { id: 'pricing', label: 'Pricing' }, call: { id: 'contact', label: 'Book a free call' }, proof: { id: 'cases', label: 'See case studies' }
  };

  function svc(k) { return { text: S[k].label + ': ' + S[k].text + '\nRead more:', links: [S[k], L.cases, L.wa] }; }
  var ANSWERS = {
    greet: function () {
      return { text: 'Hi! I\u2019m ' + NAME + '. What would you like to improve? Tap one, or type your question.', chips: [C.sales, C.leads, C.which, C.maps, C.price] };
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
        text: 'The fastest way to reach Raju is WhatsApp. He usually replies within a few hours (he works from Bangladesh, UTC+6). You can also pick a time for a free 30-minute call yourself.',
        links: [L.wa, L.book, L.email, L.form], chips: [CHIPS[1], CHIPS[3]]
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
    sales: function () { return { text: 'Low sales usually come from one of three things:\n- The wrong people see your ads or your website.\n- People visit, but the page does not make them buy.\n- Sales are not counted properly, so the budget goes to the wrong ads.\nThe free website check shows which one to look at first. Are you running ads now?', links: [L.check, S.ads], chips: [C.adsRun, C.adsNone, C.fast] }; },
    leads: function () { return { text: 'To get more leads, Raju works in this order:\n- Show your ads to people who are searching for your service now.\n- Stop paying for searches that never bring a customer.\n- Count every call and form, so Google learns who your real customers are.\nAre you running ads now?', links: [S.ads, L.check], chips: [C.adsRun, C.adsNone, C.fast] }; },
    fast: function () { return { text: 'Here is an honest answer. For Google Ads, the first check takes 2 to 3 days and the first changes usually go live within about a week. You can often see early signs in a few weeks, because Google needs time to learn. Nobody can promise a number of leads or sales in one week. If it is urgent, message Raju today and tell him what you sell and where.', links: [L.wa, L.book], chips: [C.adsRun, C.adsNone, C.price] }; },
    adsRun: function () { return { text: 'Good, then there is something to improve right away. Which one sounds most like you?', links: [L.check], chips: [C.clicks, C.which, C.match, C.rejected] }; },
    adsNone: function () { return { text: 'Then you can start the right way. Before you spend anything, three things should be ready:\n- One clear page for what you sell.\n- Calls, forms and sales counted correctly.\n- A short list of the searches your buyers really use.\nTell Raju what you sell and where, and he will say whether ads make sense for you.', links: [L.wa, L.book, S.ads], chips: [C.spend, C.price, C.proof] }; },
    clicks: function () { return { text: 'If you get clicks but few customers, the ads are often showing for the wrong searches, or the page does not match what people looked for. Raju checks the real search words, blocks the ones that waste money and makes the ads learn from real leads and sales.', links: [S.ads, L.check, L.cases], chips: [C.call, C.price, C.fast] }; },
    which: function () { return { text: 'That is a counting problem, and it can be fixed. Raju sets up your website so every call, form and sale is counted once, next to the ad that brought it. Then you know which ad to keep and which one to stop.', links: [S.gtm, L.check], chips: [C.call, C.price, C.proof] }; },
    match: function () { return { text: 'Small differences between reports are normal. Big ones usually mean that something is missing or counted twice. Raju compares your reports with your real orders or leads, finds the reason and fixes it.', links: [S.ga4, S.sgtm, L.check], chips: [C.call, C.price] }; },
    maps: function () { return { text: 'To show up on Google Maps you need a complete Google profile, real reviews and clear pages for your service and area. Raju improves all three, so nearby customers can find you and call you.', links: [S.seo, L.wa], chips: [C.call, C.price] }; },
    rejected: function () { return { text: 'Google always has a reason for rejected products or a suspended account, but its message is often unclear. Raju finds the exact reason, fixes it on your website and in the account, and then asks Google for a new review.', links: [S.gmc, L.wa], chips: [C.call, C.price] }; },
    spend: function () { return { text: 'It depends on what one customer is worth to you and how much a click costs in your area, so a fixed number would be a guess. You pay Google directly and set the daily limit yourself. In a free call Raju can look at your market and suggest a safe amount to start with.', links: [L.book, L.wa], chips: [C.price, C.proof] }; },
    trust: function () { return { text: 'You can check Raju\u2019s work before you decide: his Upwork profile shows client reviews, and the results page has case studies with real numbers. You get a written quote before work starts, and your accounts stay in your name.', links: [L.upwork, L.cases], chips: [C.call, C.price] }; },
    access: function () { return { text: 'Your ad and analytics accounts stay in your name. You give Raju access to the accounts he works on, and you can remove it at any time. Please never send passwords in this chat.', links: [L.wa], chips: [C.call, C.price] }; },
    who: function () { return { text: 'Raju Bepari is an independent Google Ads and tracking specialist with 7+ years of hands-on digital marketing experience. He works alone, so the person you talk to is the person who does the work.', links: [{ label: 'About Raju', url: SITE + '/about/' }, L.upwork], chips: [CHIPS[0], C.proof, C.call] }; },
    rivals: function () { return { text: 'The free website check compares your website with a competitor\u2019s. It shows what they have and you don\u2019t, and what to fix first. It takes about a minute.', links: [L.check], chips: [C.sales, C.leads] }; },
    site: function () { return { text: 'Raju\u2019s main work is ads, tracking and local SEO. For your website he can tell you what stops visitors from calling or buying. Start with the free check, or send him your address.', links: [L.check, L.wa], chips: [CHIPS[0], C.price] }; },
    thanks: function () { return { text: 'You\u2019re welcome! If you want Raju to look at your ads himself, message him or book a free call.', links: [L.wa, L.book], chips: [CHIPS[0], C.proof] }; },
    hello: function () { return { text: 'Hello! What would you like to improve?', chips: [C.sales, C.leads, C.which, C.maps, C.price] }; },
    unsure: function () { return { text: 'I want to give you a useful answer. Which of these is closest to your question? You can also ask Raju directly on WhatsApp.', links: [L.wa], chips: [C.sales, C.leads, C.which, C.maps, C.price] }; }
  };
  // The first line that fits wins, so the special questions come before the general ones. Common Bangla words written in English letters are included.
  var RULES = [
    [/^\W*(hi+|hello|hey|salam|assalamu.*|good (morning|evening|afternoon)|yo|hola)\W*$/i, 'hello'],
    [/^\W*(ok(ay)?[ ,]*)?(thanks?|thank you|thx|dhonnobad|great|nice|cool|bye)\b.{0,20}$/i, 'thanks'],
    [/(guarantee|promise|guaranty)/i, 'guarantee'],
    [/(password|access|safe|secur|my account stay|own the account)/i, 'access'],
    [/(trust|scam|fake|legit|genuine|why (should|choose|hire)|biswas)/i, 'trust'],
    [/(with[ie]n|in) (a|one|1|2|two|few|\d+)?\s*(day|week|month)|\b(fast|quick|quickly|urgent|asap|immediately|how soon|tara ?tari|joldi)\b|(how soon|when will i see)/i, 'fast'],
    [/(how long|how many days|timeline|turnaround|deadline|take to|koto ?din)/i, 'timeline'],
    [/(ad|ads|daily|monthly|google|start(ing)?) (budget|spend)|(how much|what).{0,25}\b(spend|invest)\b|minimum budget/i, 'spend'],
    [/(price|pricing|cost|quote|\brates?\b|charge|\bfees?\b|budget|how much|package|koto taka|\btaka\b|\bdam\b|\u09A6\u09BE\u09AE|\u099F\u09BE\u0995\u09BE)/i, 'pricing'],
    [/(agency|agencies|white.?label)/i, 'agency'],
    [/(merchant|\bfeed\b|disapprov|suspen|reject|products? not (show|approv))/i, 'rejected'],
    [/(competitor|compare|rival)/i, 'rivals'],
    [/(which|what) (ad|ads|campaign|keyword)s?\b.{0,25}(work|bring|best)|can.?t tell|don.?t know (which|what|where).{0,30}(work|from|ad)/i, 'which'],
    [/(don.?t|do not|not|doesn.?t|never) (match|add up)|mismatch|wrong (number|data|report)|double count|duplicate|numbers? (is|are) (wrong|different)|missing (sale|order|conversion|purchase)/i, 'match'],
    [/(click|traffic|visitor).{0,40}\b(no|not|but|few|without|nai|zero)\b|\b(waste|wasting|losing money|low roas)\b|\bads?\b.{0,12}not work/i, 'clicks'],
    [/(near ?by|google maps?|map pack|local seo|\bgbp\b|business profile|citation|local customers)/i, 'maps'],
    [/(case stud|portfolio|result|example|proof|sample|past work|previous work|review|testimonial|\broas\b)/i, 'cases'],
    [/(server.?side|sgtm|stape|ad ?block)/i, 'sgtm'],
    [/(enhanced|offline conv|\bcrm\b|hubspot|salesforce)/i, 'enh'],
    [/(ai search|\baeo\b|\bgeo\b|\bllm|chatgpt|perplexity|gemini)/i, 'aeo'],
    [/(\bpixel\b|\bcapi\b|conversions api|\bmeta\b|facebook|instagram)/i, 'meta'],
    [/(ga4|google analytics|analytics)/i, 'ga4'],
    [/(gtm|tag manager|consent|tracking|conversion)/i, 'gtm'],
    [/(no ads|not running|never (run|ran|tried)|new business|just start|want to start|start(ing)? (ads|google|a business))/i, 'adsNone'],
    [/(\bleads?\b|enquir|inquir|more calls?|phone calls?|no calls?|booking|appointment|\bclients?\b|customers?|\bcustomar|\u09B2\u09BF\u09A1|\u0995\u09BE\u09B8\u09CD\u099F\u09AE\u09BE\u09B0)/i, 'leads'],
    [/(\bsales?\b|\bsells?\b|selling|\borders?\b|revenue|\bprofit|\bgrow|bikri|bechakena|\u09B8\u09C7\u09B2|\u09AC\u09BF\u0995\u09CD\u09B0\u09BF|business (is )?(slow|down|bad))/i, 'sales'],
    [/(google ads|adwords|\bppc\b|performance max|pmax|shopping ads|search ads|campaign|\bads?\b)/i, 'ads'],
    [/(shopify|woocommerce|\bwix\b|wordpress|webflow|platform|\bcms\b)/i, 'platforms'],
    [/(time ?zone|where (are you|is raju|do you)|location|located|bangladesh|working hours|open now)/i, 'timezone'],
    [/(who (are|is)|about (you|raju)|experience|your name|certif)/i, 'who'],
    [/(contact|whatsapp|e-?mail|\bcall\b|\bbook\b|meeting|\btalk\b|\bhire\b|reach|phone|number|upwork|calendly|jogajog)/i, 'contact'],
    [/(\bseo\b|rank|google search)/i, 'maps'],
    [/(website|web ?site|landing page|\bpage\b)/i, 'site'],
    [/(service|offer|what do you do|help|skills|ki koren)/i, 'services']
  ];
  function localAnswer(q) {
    for (var i = 0; i < RULES.length; i++) {
      if (RULES[i][0].test(q)) { var k = RULES[i][1]; return ANSWERS[k] ? ANSWERS[k]() : svc(k); }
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
      if (x.hostname === 'calendly.com' && x.pathname.indexOf('/rajubepari/30min') === 0) return true;
      if (x.hostname === 'wa.me' && x.pathname === '/8801710992866') return true;
      if (x.hostname === 'www.upwork.com' && x.pathname.indexOf('/freelancers/~016342bc13e6f8ffb5') === 0) return true;
      if (x.hostname === 'www.linkedin.com' && x.pathname.indexOf('/in/rajubepari0-seo-expert') === 0) return true;
    } catch (e) {}
    return false;
  }
  function linkType(u) {
    if (/^mailto:/i.test(u)) return 'email';
    if (/wa\.me/.test(u)) return 'whatsapp';
    if (/calendly\.com/.test(u)) return 'booking';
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
    var btn = el('button', { id: 'rc-btn', type: 'button', 'aria-label': 'Open chat with ' + NAME, 'aria-expanded': 'false' });
    btn.innerHTML = ICON_CHAT; btn.appendChild(document.createTextNode('Ask me'));
    btn.addEventListener('click', function () { openChat('button'); });

    var av = el('img', { id: 'rc-av', src: SITE + '/assets/images/raju-avatar.webp', alt: '' });
    av.addEventListener('error', function () { var d = el('div', { id: 'rc-av', text: 'RB' }); av.parentNode.replaceChild(d, av); });
    var close = el('button', { id: 'rc-close', type: 'button', 'aria-label': 'Close chat', text: '\u00d7' });
    close.addEventListener('click', closeChat);
    var head = el('div', { id: 'rc-head' }, [av, el('div', { cls: 'rc-t' }, [el('b', { text: NAME }), el('span', { text: 'Ask about services, results or pricing' })]), close]);

    msgsBox = el('div', { id: 'rc-msgs', role: 'log', 'aria-live': 'polite' });
    tsBox = el('div', { id: 'rc-ts' });
    input = el('textarea', { id: 'rc-in', rows: '1', maxlength: '500', placeholder: 'Type your question\u2026', 'aria-label': 'Your question' });
    sendBtn = el('button', { id: 'rc-send', type: 'submit', 'aria-label': 'Send' }); sendBtn.innerHTML = ICON_SEND;
    var form = el('form', { id: 'rc-form' }, [input, sendBtn]);
    form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input.value); } });
    input.addEventListener('input', function () { input.style.height = '44px'; input.style.height = Math.min(input.scrollHeight, 110) + 'px'; });
    var foot = el('div', { id: 'rc-foot' });
    foot.appendChild(document.createTextNode(AI ? 'AI answers can be wrong. For a quote, message Raju. ' : 'Quick answers. For a quote, message Raju. '));
    foot.appendChild(el('a', { href: L.privacy.url, text: 'Privacy' }));

    panel = el('div', { id: 'rc-panel', role: 'dialog', 'aria-label': 'Chat with ' + NAME }, [head, msgsBox, tsBox, form, foot]);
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
  var tsWidget = null, tsWaiter = null, tsLate = null, tsNote = null, tsMore = null;
  // Most visitors never see the check. When Cloudflare wants a click, say why and give them time.
  function askHuman(on) {
    if (on && !tsNote) { tsNote = el('p', { id: 'rc-ts-note', text: 'One quick check before I answer. Please tick the box below.' }); tsBox.parentNode.insertBefore(tsNote, tsBox); }
    if (!on && tsNote) { tsNote.parentNode.removeChild(tsNote); tsNote = null; }
  }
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
    if (tsLate && Date.now() - tsLate.at < 240000) { var late = tsLate.t; tsLate = null; return Promise.resolve(late); }
    return loadTurnstile().then(function () {
      return new Promise(function (res, rej) {
        var done = false;
        var giveUp = function () { if (!done) { done = true; tsWaiter = null; askHuman(false); rej(new Error('ts-timeout')); } }, timer = setTimeout(giveUp, 45000);
        tsMore = function () { if (!done) { clearTimeout(timer); timer = setTimeout(giveUp, 180000); } };
        tsWaiter = function (err, token) { if (done) return; done = true; clearTimeout(timer); tsWaiter = null; if (err) rej(err); else res(token); };
        if (tsWidget === null) {
          tsWidget = window.turnstile.render(tsBox, {
            sitekey: CFG.siteKey, action: 'raju_chat', appearance: 'interaction-only', size: 'flexible',
            callback: function (t) { askHuman(false); if (tsWaiter) tsWaiter(null, t); else tsLate = { t: t, at: Date.now() }; },
            'before-interactive-callback': function () { askHuman(true); if (tsMore) tsMore(); },
            'error-callback': function () { askHuman(false); if (tsWaiter) tsWaiter(new Error('ts-error')); },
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
