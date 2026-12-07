"""Draw Hinglish arrow callouts on each screenshot and assemble the walkthrough PDF.

Usage: python build.py <screenshots dir> <annotated output dir> <output pdf>
Screenshots come from capture.js (PNG + JSON of element boxes, any pixel density).
Notes (text + target points, in 1440px-wide page coordinates) live in notes.py.
"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from notes import PAGES  # noqa: E402

RAW, ANN, PDF = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(ANN, exist_ok=True)

# Tall pages are split into parts (page y positions, CSS px) so each part prints bigger
SPLITS = {
    "01-public-landing": [985],
    "07-donor-new-donation": [1010],
    "16-ngo-find-food": [880],
    "18-ngo-my-requests": [1285],
    "24-admin-dashboard": [1058],
}

BOX_RED = (214, 40, 40)
ARROW = (255, 82, 82)
FONT_FILE, BOLD_FILE = r"C:\Windows\Fonts\seguisb.ttf", r"C:\Windows\Fonts\segoeuib.ttf"
MARGIN, PAD, GAP, LINE, FSIZE = 380, 14, 12, 35, 27  # all in CSS px; multiplied by pixel density


def wrap(draw, text, width, font):
    lines, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=font) <= width:
            cur = t
        else:
            lines.append(cur)
            cur = w
    lines.append(cur)
    return lines


def layout(draw, items, font, k):
    """Place label boxes beside their targets; overlapping boxes form a group centred on its targets."""
    raw = []
    for num, (x, y, text) in items:
        lines = wrap(draw, text, (MARGIN - 2 * PAD - 70) * k, font)
        raw.append([num, x, y, lines, (len(lines) * LINE + 2 * PAD) * k])
    clusters = []
    for r in raw:
        clusters.append([r[2] * k - r[4] / 2, r[4], [r]])
        while len(clusters) > 1:
            a, b = clusters[-2], clusters[-1]
            if a[0] + a[1] + GAP * k <= b[0]:
                break
            members = a[2] + b[2]
            total = sum(m[4] for m in members) + GAP * k * (len(members) - 1)
            centre = sum(m[2] * k for m in members) / len(members)
            clusters[-2:] = [[centre - total / 2, total, members]]
    boxes, y_next = [], 20 * k
    for start, _, members in clusters:
        y = max(start, y_next)
        for num, x, ty, lines, h in members:
            boxes.append((num, x, ty, lines, y, h))
            y += h + GAP * k
        y_next = y
    return boxes, y_next


def arrow(draw, x1, y1, x2, y2, k):
    draw.line([(x1, y1), (x2, y2)], fill=(0, 0, 0, 120), width=int(7 * k))
    draw.line([(x1, y1), (x2, y2)], fill=ARROW + (235,), width=int(3 * k))
    ang = math.atan2(y2 - y1, x2 - x1)
    L = 22 * k
    pts = [(x2, y2),
           (x2 - L * math.cos(ang - 0.40), y2 - L * math.sin(ang - 0.40)),
           (x2 - L * math.cos(ang + 0.40), y2 - L * math.sin(ang + 0.40))]
    draw.polygon(pts, fill=ARROW + (255,), outline=(255, 255, 255, 255))


SKIP_TAGS = {"nav", "aside", "header", "table"}


def find_element(els, x, y):
    """Smallest recorded element containing the point (ignores page-size containers)."""
    best = None
    for e in els:
        if e["tag"] in SKIP_TAGS:
            continue
        if not (e["x"] <= x <= e["x"] + e["w"] and e["y"] <= y <= e["y"] + e["h"]):
            continue
        area = e["w"] * e["h"]
        if area > 1100 * 460:
            continue
        if best is None or area < best["w"] * best["h"]:
            best = e
    return best


def annotate(name, part, notes, y0, y1):
    """notes: list of (num, note-tuple) whose target lies in [y0, y1). Returns the saved JPEG path."""
    full = Image.open(os.path.join(RAW, name + ".png")).convert("RGB")
    k = full.width / 1440  # pixel density of the capture
    shot = full.crop((0, int(y0 * k), full.width, int(min(y1 * k, full.height))))
    W, H = shot.size
    font = ImageFont.truetype(FONT_FILE, int(FSIZE * k))
    numf = ImageFont.truetype(BOLD_FILE, int(23 * k))
    tmp = ImageDraw.Draw(shot)

    local = [(n, (nt[0], nt[1] - y0, nt[2])) for n, nt in notes]
    opts = {n: (nt[3] if len(nt) > 3 else "") for n, nt in notes}
    side_of = {n: ("L" if "L" in o else "R" if "R" in o else ("L" if dict(notes)[n][0] < 720 else "R"))
               for n, o in opts.items()}
    left = sorted([t for t in local if side_of[t[0]] == "L"], key=lambda t: t[1][1])
    right = sorted([t for t in local if side_of[t[0]] == "R"], key=lambda t: t[1][1])
    lb, lend = layout(tmp, left, font, k)
    rb, rend = layout(tmp, right, font, k)

    M = int(MARGIN * k)
    CH = int(max(H, lend, rend) + 20 * k)
    img = Image.new("RGB", (W + 2 * M, CH), (255, 255, 255))
    img.paste(shot, (M, 0))
    d = ImageDraw.Draw(img)
    d.rectangle([M - 1, 0, M + W, H], outline=(160, 160, 160), width=int(2 * k))
    els = json.load(open(os.path.join(RAW, name + ".json"), encoding="utf-8"))["els"]
    ov = Image.new("RGBA", img.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)

    for side, boxes in (("L", lb), ("R", rb)):
        for num, x, y, lines, by, h in boxes:
            bx = 10 * k if side == "L" else M + W + 10 * k
            bw = M - 20 * k
            d.rounded_rectangle([bx, by, bx + bw, by + h], int(12 * k), fill=(255, 246, 246), outline=BOX_RED,
                                width=int(3 * k))
            cx, cy = bx + (PAD + 18) * k, by + (PAD + 17) * k
            d.ellipse([cx - 18 * k, cy - 18 * k, cx + 18 * k, cy + 18 * k], fill=BOX_RED)
            d.text((cx, cy), str(num), font=numf, fill="white", anchor="mm")
            for i, ln in enumerate(lines):
                d.text((bx + (PAD + 46) * k, by + PAD * k + i * LINE * k), ln, font=font, fill=(30, 30, 30))
            sx = bx + bw if side == "L" else bx
            sy = by + h / 2
            e = None if "D" in opts[num] else find_element(els, x, y + y0)
            if e:
                # Outline the element and stop the arrow at its edge, so its text stays readable
                ex, ey, ew, eh = M + e["x"] * k, (e["y"] - y0) * k, e["w"] * k, e["h"] * k
                od.rounded_rectangle([ex - 4 * k, ey - 4 * k, ex + ew + 4 * k, ey + eh + 4 * k], int(8 * k),
                                     outline=ARROW + (245,), width=int(3 * k))
                tx = ex - 6 * k if side == "L" else ex + ew + 6 * k
                ty = min(max(sy, ey + 6 * k), ey + eh - 6 * k)
                if e["h"] < 60:
                    ty = ey + eh / 2
            else:
                tx, ty = M + x * k, y * k
                r = 9 * k
                od.ellipse([tx - r, ty - r, tx + r, ty + r], fill=ARROW + (255,), outline=(255, 255, 255, 255),
                           width=int(3 * k))
                tx += (-12 if side == "L" else 12) * k
            arrow(od, sx, sy, tx, ty, k)
    img = Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB")
    out = os.path.join(ANN, f"{name}{'-part' + str(part) if part else ''}.jpg")
    img.save(out, quality=88, optimize=True)
    return out


def parts_of(name, notes):
    """Split a tab into (part number, y0, y1, numbered notes) chunks."""
    h = json.load(open(os.path.join(RAW, name + ".json"), encoding="utf-8"))["height"]
    cuts = [0] + SPLITS.get(name, []) + [h]
    numbered = list(enumerate(notes, 1))
    out = []
    for i in range(len(cuts) - 1):
        y0, y1 = cuts[i], cuts[i + 1]
        mine = [(n, nt) for n, nt in numbered if y0 <= nt[1] < y1]
        out.append((i + 1 if len(cuts) > 2 else 0, y0, y1, mine))
    return out


# ---------- PDF (A4 landscape) ----------
pdfmetrics.registerFont(TTFont("Segoe", r"C:\Windows\Fonts\segoeui.ttf"))
pdfmetrics.registerFont(TTFont("SegoeB", BOLD_FILE))
pdfmetrics.registerFontFamily("Segoe", normal="Segoe", bold="SegoeB", italic="Segoe", boldItalic="SegoeB")
GREEN, DARK, GREY, NAVY = HexColor("#15803d"), HexColor("#111827"), HexColor("#4b5563"), HexColor("#0b1220")
PW, PH = landscape(A4)
M = 28
body = ParagraphStyle("b", fontName="Segoe", fontSize=10.5, leading=15, textColor=DARK)
small = ParagraphStyle("s", fontName="Segoe", fontSize=10, leading=14, textColor=DARK)

c = canvas.Canvas(PDF, pagesize=(PW, PH))
c.setTitle("FoodShare – App Walkthrough (Hinglish)")


def para(text, style, x, y, w):
    p = Paragraph(text, style)
    _, h = p.wrap(w, 1000)
    p.drawOn(c, x, y - h)
    return y - h


def footer(n):
    c.setFont("Segoe", 8.5)
    c.setFillColor(GREY)
    c.drawString(M, 14, "FoodShare – Food Waste Redistribution Platform · App walkthrough (dark mode)")
    c.drawRightString(PW - M, 14, f"Page {n}")


# Plan the pages first so the contents page can list page numbers
plan = []  # (index, name, section, title, desc, part, total_parts, y0, y1, notes)
for i, (name, sec, title, desc, notes) in enumerate(PAGES):
    parts = parts_of(name, notes)
    for part, y0, y1, mine in parts:
        plan.append((i, name, sec, title, desc, part, len(parts), y0, y1, mine))
first_page = {}
for pno, p in enumerate(plan, 3):
    first_page.setdefault(p[0], pno)

# Cover
c.setFillColor(NAVY)
c.rect(0, PH - 215, PW, 215, fill=1, stroke=0)
c.setFillColor(GREEN)
c.rect(0, PH - 219, PW, 4, fill=1, stroke=0)
c.setFillColor(white)
c.setFont("SegoeB", 30)
c.drawString(M + 10, PH - 80, "FoodShare")
c.setFont("Segoe", 16)
c.drawString(M + 10, PH - 106, "Food Waste Redistribution Platform (MERN)")
c.setFont("SegoeB", 21)
c.drawString(M + 10, PH - 160, "App Walkthrough – har tab ka kaam")
c.setFont("Segoe", 13)
c.drawString(M + 10, PH - 184, "Dark mode screenshots + arrows ke saath Hinglish explanation")
colw = (PW - 2 * M - 30) / 2
y = PH - 250
y = para("Is document mein FoodShare app ka har tab ek-ek karke chalaya gaya hai. Har page par us tab ka "
         "<b>dark mode</b> screenshot hai, aur <b>laal (red) arrows</b> batate hain ki screen ka kaunsa hissa kya "
         "kaam karta hai. Lambe pages do parts mein hain taaki screenshot bada aur saaf dikhe. PDF mein zoom karke "
         "har detail padh sakte ho (screenshots high resolution mein hain).", body, M, y, colw) - 10
y = para("<b>Poora flow (ek line mein):</b> Donor listing publish karta hai → NGO request bhejta hai → Donor approve "
         "karta hai → NGO self-pickup ya volunteer choose karta hai → Volunteer task accept karke pickup &amp; "
         "deliver karta hai → NGO receipt confirm karta hai → Donation <i>Completed</i>.", body, M, y, colw) - 10
y = para("<b>Demo login (password: Demo@1234):</b> donor@demo.test · ngo@demo.test · volunteer@demo.test · "
         "admin@demo.test", small, M, y, colw) - 4
para("Screenshots local app se liye gaye hain (npm run db:local → npm run seed → npm run dev, "
     "http://localhost:5173).", small, M, y, colw)
x2 = M + colw + 30
y = para("<b>Roles (kaun kya karta hai):</b>", body, x2, PH - 250, colw) - 4
for t in [
    "<b>Donor</b> – restaurant / hotel / hostel / ghar jiske paas extra khana hai; listing banata hai aur requests "
    "approve karta hai.",
    "<b>NGO / Recipient</b> – paas ka khana dhoondhta hai, request bhejta hai, aur khana milne par confirm karta hai.",
    "<b>Volunteer</b> – approved khana donor se uthata hai aur NGO tak deliver karta hai.",
    "<b>Admin</b> – users, donations, requests, deliveries aur complaints manage karta hai.",
]:
    y = para("• " + t, body, x2 + 6, y, colw - 6) - 5
footer(1)
c.showPage()

# Contents (two columns)
c.setFont("SegoeB", 20)
c.setFillColor(DARK)
c.drawString(M, PH - 50, "Contents")
entries, section = [], None
for i, (name, sec, title, _, _) in enumerate(PAGES):
    if sec != section:
        section = sec
        entries.append(("sec", sec, None))
    entries.append(("item", f"{i + 1}. {title}", first_page[i]))
col_x, colw = [M, M + (PW - 2 * M) / 2 + 15], (PW - 2 * M) / 2 - 15
y, col = PH - 82, 0
for kind, text, pno in entries:
    if kind == "sec" and y < 90 and col == 0:
        y, col = PH - 82, 1
    if kind == "sec":
        y -= 4
        c.setFont("SegoeB", 11.5)
        c.setFillColor(GREEN)
        c.drawString(col_x[col], y, text)
        y -= 16
    else:
        c.setFont("Segoe", 10.5)
        c.setFillColor(DARK)
        c.drawString(col_x[col] + 12, y, text)
        c.drawRightString(col_x[col] + colw, y, str(pno))
        y -= 14.5
footer(2)
c.showPage()

# One or more pages per tab
for pno, (i, name, sec, title, desc, part, total, y0, y1, mine) in enumerate(plan, 3):
    img_path = annotate(name, part, mine, y0, y1)
    c.setFillColor(NAVY)
    c.rect(0, PH - 24, PW, 24, fill=1, stroke=0)
    c.setFillColor(HexColor("#4ade80"))
    c.setFont("SegoeB", 10)
    c.drawString(M, PH - 16, sec.upper())
    c.setFillColor(DARK)
    c.setFont("SegoeB", 17)
    heading = f"{i + 1}. {title}" + (f"  (part {part}/{total})" if part else "")
    c.drawString(M, PH - 50, heading)
    y = para("<b>Ye page kya karta hai:</b> " + desc, body, M, PH - 58, PW - 2 * M) - 8
    im = Image.open(img_path)
    iw, ih = im.size
    s = min((PW - 2 * M) / iw, (y - 26) / ih)
    w, h = iw * s, ih * s
    c.drawImage(img_path, (PW - w) / 2, y - h, w, h)
    footer(pno)
    c.showPage()
    print("page", pno, name, part or "")

c.save()
print("saved", PDF)
