"""Makes the pictures shown when a page or blog post is shared (1200x630). Not part of the site build.
Needs Playwright with Chromium and Pillow.  Run from the project folder:  python3 scripts/make-share-images.py [path-to-chrome]"""
import glob, html, io, os, re, sys, base64
from PIL import Image
from playwright.sync_api import sync_playwright

b64 = lambda p: base64.b64encode(open(p, "rb").read()).decode()
HEAD, MONO, PHOTO = b64("assets/fonts/space-grotesk.woff2"), b64("assets/fonts/jetbrains-mono.woff2"), b64("assets/images/raju.webp")
LOGO = open("_includes/logo.html", encoding="utf8").read().replace('width="40" height="40"', 'width="64" height="64"')
CSS = f"""@font-face{{font-family:"Space Grotesk";src:url(data:font/woff2;base64,{HEAD});font-weight:300 700}}@font-face{{font-family:M;src:url(data:font/woff2;base64,{MONO});font-weight:100 800}}
*{{box-sizing:border-box;margin:0}}body{{width:1200px;height:630px;background:radial-gradient(ellipse at 15% 0,rgba(43,47,199,.6),transparent 62%),#0A0B1E;color:#F5F6FF;font-family:"Space Grotesk";display:grid;grid-template-columns:minmax(0,1fr) 440px;overflow:hidden}}
.t{{min-width:0;padding:64px 20px 60px 68px;display:flex;flex-direction:column;justify-content:space-between}}h1{{font-size:68px;line-height:1.06;letter-spacing:-.02em;font-weight:700;text-wrap:balance}}h1.long{{font-size:53px}}
.b{{display:flex;align-items:center;gap:16px;font-size:32px;font-weight:700}}.m{{font:500 24px M;color:#FBBC05}}
.r{{display:grid;place-items:center;padding-right:60px}}.r img{{width:370px;height:370px;border-radius:34px;border:1px solid rgba(167,169,214,.4);box-shadow:0 30px 90px rgba(43,47,199,.7)}}
body::after{{content:"";position:fixed;left:0;right:0;bottom:0;height:10px;background:linear-gradient(90deg,#4285F4 25%,#EA4335 0 50%,#FBBC05 0 75%,#34A853 0)}}"""

def page(title):
    return f"<style>{CSS}</style><div class=t><div class=b>{LOGO}Raju Bepari</div><h1 class='{'long' if len(title) > 30 else ''}'>{html.escape(title)}</h1><p class=m>&gt; Google Ads and tracking</p></div><div class=r><img src='data:image/webp;base64,{PHOTO}'></div>"

jobs = [("assets/images/og-image.jpg", "Google Ads, Conversion Tracking & Web Analytics")]
for f in sorted(glob.glob("_posts/*.md")):
    title = re.search(r"^title:\s*(.+)$", open(f, encoding="utf8").read(), re.M).group(1).strip().strip("\"'").replace("''", "'")
    jobs.append((f"assets/images/blog/{os.path.basename(f)[11:-3]}.jpg", title))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=sys.argv[1] if len(sys.argv) > 1 else None)
    g = b.new_page(viewport={"width": 1200, "height": 630})
    for out, title in jobs:
        g.set_content(page(title)); g.evaluate("document.fonts.ready"); g.wait_for_timeout(60)
        im = Image.open(io.BytesIO(g.screenshot())).convert("RGB")
        im.save(out, quality=86)
        if "/blog/" in out: im.save(out[:-3] + "webp", quality=82)
        print(out)
