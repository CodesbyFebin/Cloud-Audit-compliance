#!/usr/bin/env python3
"""Generate the social preview image (og.png) and favicon referenced by every page.

The 149 content pages reference /og.png in both <img> and og:image, but the file
was missing from the repository, so every share card and inline preview was broken.
Run: python3 scripts/build_og.py
"""
from PIL import Image, ImageDraw, ImageFont
import pathlib

OUT = pathlib.Path(__file__).resolve().parent.parent / "frontend"
W, H = 1200, 630

BG = (11, 14, 20)
CARD = (18, 24, 38)
LINE = (38, 49, 74)
TEXT = (232, 236, 244)
MUTED = (148, 163, 184)
ACCENT = (79, 142, 247)
GREEN = (34, 197, 94)


def font(size, bold=False):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for c in candidates:
        try:
            return ImageFont.truetype(c, size)
        except OSError:
            continue
    return ImageFont.load_default()


img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)

# subtle grid
for x in range(0, W, 40):
    d.line([(x, 0), (x, H)], fill=(16, 21, 32))
for y in range(0, H, 40):
    d.line([(0, y), (W, y)], fill=(16, 21, 32))

# accent bar
d.rectangle([0, 0, 10, H], fill=ACCENT)

# brand
d.text((72, 64), "AuditCompliance.cloud", font=font(30, True), fill=TEXT)

# headline
d.text((72, 150), "Continuous audit evidence", font=font(62, True), fill=TEXT)
d.text((72, 224), "for AI agents and MCP servers", font=font(62, True), fill=ACCENT)

# subhead
d.text((72, 320), "One evidence core mapped to seven frameworks.", font=font(28), fill=MUTED)
d.text((72, 358), "Auditor-ready exports, append-only audit trail.", font=font(28), fill=MUTED)

# framework chips
chips = ["SOC 2", "ISO 27001", "ISO 42001", "HIPAA", "GDPR", "DPDP", "EU AI Act"]
x, y = 72, 428
f = font(22, True)
for chip in chips:
    tw = d.textlength(chip, font=f)
    w = tw + 36
    if x + w > W - 72:
        x, y = 72, y + 58
    d.rounded_rectangle([x, y, x + w, y + 46], radius=23, fill=CARD, outline=LINE)
    d.text((x + 18, y + 12), chip, font=f, fill=TEXT)
    x += w + 12

# status strip
d.rounded_rectangle([72, 552, W - 72, 600], radius=10, fill=CARD, outline=LINE)
d.ellipse([92, 566, 108, 582], fill=GREEN)
d.text((120, 562), "Kochi, India  ·  serving India and global teams  ·  auditcompliance.cloud", font=font(20), fill=MUTED)

img.save(OUT / "og.png", optimize=True)

# favicon: 64x64 rounded square with "AC"
fav = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
fd = ImageDraw.Draw(fav)
fd.rounded_rectangle([0, 0, 63, 63], radius=14, fill=BG)
fd.rectangle([0, 0, 5, 63], fill=ACCENT)
fd.text((17, 16), "AC", font=font(28, True), fill=TEXT)
fav.save(OUT / "favicon.ico", sizes=[(64, 64), (32, 32), (16, 16)])
fav.save(OUT / "favicon.png")

print("wrote", OUT / "og.png", OUT / "favicon.ico", OUT / "favicon.png")
