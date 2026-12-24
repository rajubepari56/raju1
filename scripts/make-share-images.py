"""Makes the pictures shown when a page or blog post is shared (1200x630). Not part of the site build.
Needs Playwright with Chromium and Pillow.  Run from the project folder:  python3 scripts/make-share-images.py [path-to-chrome]"""
import glob, html, io, os, re, sys, base64
from PIL import Image
from playwright.sync_api import sync_playwright

b64 = lambda p: base64.b64encode(open(p, "rb").read()).decode()
FONT, PHOTO = b64("assets/fonts/schibsted.woff2"), b64("assets/images/raju.webp")
CSS = f"""@font-face{{font-family:S;src:url(data:font/woff2;base64,{FONT});font-weight:400 900}}
*{{box-sizing:border-box;margin:0}}body{{width:1200px;height:630px;background:#fff;color:#101B33;font-family:S;display:grid;grid-template-columns:minmax(0,1fr) 400px;overflow:hidden}}
.t{{min-width:0;padding:72px 32px 64px 72px;display:flex;flex-direction:column;justify-content:space-between}}h1{{font-size:70px;line-height:1.04;letter-spacing:-.035em;font-weight:700;text-wrap:balance}}h1.long{{font-size:54px}}
p{{font-size:30px;font-weight:600}}p span{{background:#FFE168;padding:3px 8px;margin-left:-8px}}.b{{font-size:34px;letter-spacing:-.02em;font-weight:700;margin-bottom:8px}}
.r{{background:#2B3CCB}}.r img{{width:630px;height:630px;margin-left:-115px;display:block}}"""

def page(title):
    return f"<style>{CSS}</style><div class=t><h1 class='{'long' if len(title) > 30 else ''}'>{html.escape(title)}</h1><div><p class=b>Raju Bepari</p><p><span>Google Ads and tracking</span></p></div></div><div class=r><img src='data:image/webp;base64,{PHOTO}'></div>"

jobs = [("assets/images/og-image.jpg", "Know which ads bring you customers")]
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
