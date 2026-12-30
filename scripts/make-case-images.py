"""Makes the cafe case study pictures: the share picture for the website and LinkedIn (1200x630)
and the portfolio pictures for Upwork (1600x1200). Not part of the site build.
Run from the project folder:  python3 scripts/make-case-images.py <folder for the Upwork pictures> [path-to-chrome]"""
import base64, io, os, sys
from PIL import Image
from playwright.sync_api import sync_playwright

b64 = lambda p: base64.b64encode(open(p, "rb").read()).decode()
F = {n: b64(f"assets/fonts/{f}.woff2") for n, f in [("H", "space-grotesk"), ("B", "inter")]}
LOGO = open("_includes/logo.html", encoding="utf8").read().replace('width="40" height="40"', 'width="56" height="56"')
CSS = f"""@font-face{{font-family:H;src:url(data:font/woff2;base64,{F['H']});font-weight:300 700}}@font-face{{font-family:B;src:url(data:font/woff2;base64,{F['B']});font-weight:100 900}}
*{{box-sizing:border-box;margin:0}}body{{width:var(--w);height:var(--h);background:radial-gradient(ellipse at 15% 0,rgba(43,47,199,.6),transparent 62%),#0A0B1E;color:#F5F6FF;font-family:H;overflow:hidden;position:relative}}
body::after{{content:"";position:fixed;left:0;right:0;bottom:0;height:10px;background:linear-gradient(90deg,#4285F4 25%,#EA4335 0 50%,#FBBC05 0 75%,#34A853 0)}}
.b{{display:flex;align-items:center;gap:14px;font-size:28px;font-weight:700}}
.note{{font-family:B;color:#B9BCE6}}
.bars{{display:grid;grid-template-columns:repeat(3,1fr);align-items:end}}
.bar{{display:grid;justify-items:center;align-content:end;height:100%}}
.bar b{{font-weight:700}}.bar i{{display:block;width:100%;border-radius:12px 12px 0 0;background:#3A41C9}}.bar.g i{{background:#34A853}}
.bar span{{font-family:B;color:#C9CBEE;font-weight:500}}"""

def bars(top, num, lab, gap):
    out = "".join(f"<div class='bar {g}'><b style='font-size:{num}px'>{v}</b><i style='height:{int(top*v/970)}px;margin-top:8px'></i><span style='font-size:{lab}px;margin-top:12px'>{m}</span></div>"
                  for m, v, g in [("Sep", 441, ""), ("Oct", 933, ""), ("Nov", 970, "g")])
    return f"<div class=bars style='gap:{gap}px'>{out}</div>"

share = f"""<style>:root{{--w:1200px;--h:630px}}{CSS}</style>
<div style="display:grid;grid-template-columns:1fr 440px;gap:48px;height:100%;padding:54px 64px 58px">
<div style="display:flex;flex-direction:column;justify-content:space-between"><div class=b>{LOGO}Raju Bepari</div>
<h1 style="font-size:62px;line-height:1.06;letter-spacing:-.02em">Sydney café: from 441 to 970 store visits a month</h1>
<div><p style="font-size:30px;font-weight:500;line-height:1.35">Google Ads case study. Each visit cost 47% less. Ad spend rose 17%.</p></div></div>
<div style="display:flex;flex-direction:column;justify-content:flex-end">{bars(350, 46, 26, 22)}<p class=note style="font-size:19px;margin-top:20px;text-align:center">Store visits from ads, 2026. Google's estimate.</p></div></div>"""

cover = f"""<style>:root{{--w:1600px;--h:1200px}}{CSS}</style>
<div style="display:flex;flex-direction:column;justify-content:space-between;height:100%;padding:84px 96px 92px">
<h1 style="font-size:92px;line-height:1.06;letter-spacing:-.02em;max-width:1360px">Sydney café: from 441 to 970 store visits a month</h1>
<div style="display:grid;grid-template-columns:760px 1fr;gap:100px;align-items:end">
<div>{bars(470, 66, 34, 34)}<p class=note style="font-size:26px;margin-top:26px">Store visits from ads each month, 2026. Google's own estimate.</p></div>
<div style="display:grid;gap:44px;padding-bottom:52px">
<div><b style="font-size:100px;line-height:1;color:#7FD99A">47% less</b><p style="font-size:34px;margin-top:10px">for each store visit</p></div>
<div><b style="font-size:100px;line-height:1">17% more</b><p style="font-size:34px;margin-top:10px">ad spend</p></div></div></div></div>"""

rows = [("Store visits from ads", "441", "933", "970", "2.2 times"), ("Cost per store visit", "A$7.01", "A$4.23", "A$3.73", "47% lower"),
        ("All conversions", "668", "1,130", "1,076", "61% more"), ("Cost per conversion", "A$4.63", "A$3.49", "A$3.36", "27% lower"), ("Ad spend", "A$3,093", "A$3,942", "A$3,620", "17% more")]
table = f"""<style>:root{{--w:1600px;--h:1200px}}{CSS}
table{{border-collapse:collapse;width:100%;font-size:40px}}th{{text-align:right;font-weight:500;color:#B9BCE6;font-size:32px;padding:0 0 22px}}td{{text-align:right;padding:30px 0;border-top:2px solid rgba(167,169,214,.28);font-weight:500}}td:first-child{{text-align:left}}td:last-child{{color:#7FD99A;font-weight:700}}tr:last-child td:last-child{{color:#F5F6FF}}</style>
<div style="display:flex;flex-direction:column;justify-content:space-between;height:100%;padding:84px 96px 92px">
<h1 style="font-size:78px;letter-spacing:-.02em">Month by month, 2026</h1>
<table><tr><th></th><th>September</th><th>October</th><th>November</th><th>Change</th></tr>{''.join('<tr>'+''.join(f'<td>{c}</td>' for c in r)+'</tr>' for r in rows)}</table>
<p class=note style="font-size:27px;line-height:1.5">Numbers from the café's Google Ads account, in Australian dollars. Store visits are Google's own estimate, not till receipts.</p></div>"""

steps = [("Counted real customers", "Store visits and table bookings became the main goals, not button taps."), ("Reached people nearby", "Performance Max showed the café to people close to it, mostly on Google Maps."),
         ("Split the search ads", "Breakfast and brunch, lunch and bowls, and coffee each got their own ads."), ("Matched the opening hours", "Daytime ads ran while the café was open. Evening ads asked for bookings."),
         ("Blocked wasted searches", "More than 250 searches to avoid, such as far-away suburbs and job searches."), ("Moved the money step by step", "The old campaign went from A$1,089 a month to A$92, then I turned it off.")]
work = f"""<style>:root{{--w:1600px;--h:1200px}}{CSS}</style>
<div style="display:flex;flex-direction:column;justify-content:space-between;height:100%;padding:84px 96px 100px">
<h1 style="font-size:78px;letter-spacing:-.02em">What I changed in the account</h1>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:62px 84px">{''.join(f'<div style="border-top:3px solid #4B53E6;padding-top:24px"><h2 style="font-size:44px">{a}</h2><p class=note style="font-size:31px;line-height:1.45;margin-top:12px;color:#D5D7F5">{b}</p></div>' for a, b in steps)}</div></div>"""

pbars = "".join(f"<div class='bar {g}'><b style='font-size:44px'>{v}%</b><i style='height:{int(340*float(v.replace(',', ''))/1352)}px;margin-top:8px'></i><span style='font-size:26px;margin-top:12px'>{m}</span></div>"
                for m, v, g in [("Sep", "783", ""), ("Oct", "1,204", ""), ("Nov", "1,352", "g")])
pmax = f"""<style>:root{{--w:1200px;--h:630px}}{CSS}</style>
<div style="display:grid;grid-template-columns:1fr 470px;gap:44px;height:100%;padding:54px 64px 58px">
<div style="display:flex;flex-direction:column;justify-content:space-between"><div class=b>{LOGO}Raju Bepari</div>
<h1 style="font-size:60px;line-height:1.06;letter-spacing:-.02em">Performance Max: 783% to 1,352% ROAS in three months</h1>
<p style="font-size:29px;font-weight:500;line-height:1.35">Café in Sydney. Each store visit cost 29% less.</p></div>
<div style="display:flex;flex-direction:column;justify-content:flex-end"><div class=bars style="gap:18px">{pbars}</div><p class=note style="font-size:19px;margin-top:20px;text-align:center">ROAS by month, 2026. Uses a set value for each visit.</p></div></div>"""

out = sys.argv[1]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=sys.argv[2] if len(sys.argv) > 2 else None)
    for path, doc, w, h in [("assets/images/cafe-share.jpg", share, 1200, 630), ("assets/images/cafe-pmax-share.jpg", pmax, 1200, 630), (f"{out}/1-cover.png", cover, 1600, 1200), (f"{out}/2-month-by-month.png", table, 1600, 1200), (f"{out}/3-what-i-changed.png", work, 1600, 1200)]:
        g = b.new_page(viewport={"width": w, "height": h})
        g.set_content(doc); g.evaluate("document.fonts.ready"); g.wait_for_timeout(150)
        over = g.evaluate("[document.documentElement.scrollWidth, document.documentElement.scrollHeight]")
        im = Image.open(io.BytesIO(g.screenshot())).convert("RGB")
        im.save(path, **({"quality": 88} if path.endswith("jpg") else {}))
        print(path, over); g.close()
    for n, (m, t) in enumerate([("09", "september"), ("10", "october"), ("11", "november")], 4):
        Image.open(f"assets/images/cafe-2026-{m}-clicks.webp").convert("RGB").resize((1984, 656), Image.LANCZOS).save(f"{out}/{n}-google-ads-{t}.png")
