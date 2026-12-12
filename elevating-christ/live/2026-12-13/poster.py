#!/usr/bin/env python3
"""13 Dec 2026 poster (owner: 'make it like a poster', no 'फिर'): post 1080x1350 + story 1080x1920."""
import os, importlib.util
D = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('mk', os.path.join(D, 'make.py'))
from PIL import Image, ImageDraw, ImageFont, ImageFilter
NAVY = (16, 32, 63); NAVY2 = (28, 52, 98); GOLD = (201, 162, 39); GOLDL = (231, 199, 102); WHITE = (255, 255, 255); RED = (220, 38, 38)
F = lambda w, s: ImageFont.truetype(os.path.join(D, 'fonts', f'Baloo2_{w}.ttf'), s, layout_engine=ImageFont.Layout.RAQM)
logo = Image.open(os.path.join(D, 'logo.webp')).convert('RGBA')

def bg(w, h):
    im = Image.new('RGB', (w, h), NAVY)
    g = Image.new('L', (w, h), 0); gd = ImageDraw.Draw(g)
    r = int(w * 0.9); gd.ellipse((w // 2 - r, -r, w // 2 + r, int(r * 0.9)), fill=190)
    g = g.filter(ImageFilter.GaussianBlur(w // 5))
    im.paste(Image.new('RGB', (w, h), NAVY2), (0, 0), g)
    rays = Image.new('L', (w, h), 0); rd = ImageDraw.Draw(rays)
    for i in range(-7, 8):
        rd.polygon([(w // 2, -h // 8), (w // 2 + i * w // 6 - w // 34, h), (w // 2 + i * w // 6 + w // 34, h)], fill=26)
    rays = rays.filter(ImageFilter.GaussianBlur(w // 28))
    im.paste(Image.new('RGB', (w, h), GOLDL), (0, 0), rays)
    return im

def ctext(d, y, t, f, fill, W):
    d.text((W / 2, y), t, font=f, fill=fill, anchor='mt'); return y + f.size * 1.12

def badge(d, cx, y, s):
    f = F('800ExtraBold', s); tw = d.textlength('LIVE', font=f); dot = int(s * .42); px = int(s * .55); h = int(s * 1.45)
    w = px * 2 + dot + int(s * .35) + tw; x = cx - w / 2
    d.rounded_rectangle((x, y, x + w, y + h), radius=h // 2, fill=RED)
    d.ellipse((x + px, y + h / 2 - dot / 2, x + px + dot, y + h / 2 + dot / 2), fill=WHITE)
    d.text((x + px + dot + int(s * .35), y + h / 2), 'LIVE', font=f, fill=WHITE, anchor='lm'); return y + h

def poster(W, H, name, top):
    im = bg(W, H); d = ImageDraw.Draw(im)
    y = top
    L = logo.resize((190, 190), Image.LANCZOS); im.paste(L, ((W - 190) // 2, y), L); y += 220
    y = ctext(d, y, 'रविवार', F('800ExtraBold', 150), WHITE, W) - 30
    y = ctext(d, y, 'आराधना', F('800ExtraBold', 190), WHITE, W) - 10
    y = ctext(d, y, 'SUNDAY WORSHIP', F('700Bold', 62), GOLDL, W) + 34
    # date / time strip
    d.rounded_rectangle((70, y, W - 70, y + 150), radius=75, fill=GOLD)
    d.text((W / 2, y + 48), 'कल · 13 दिसंबर', font=F('700Bold', 50), fill=NAVY, anchor='mm')
    d.text((W / 2, y + 108), 'सुबह 9:00 बजे', font=F('800ExtraBold', 66), fill=NAVY, anchor='mm')
    y += 150 + 44
    y = ctext(d, y, 'स्तुति  ·  आराधना  ·  परमेश्वर का वचन', F('700Bold', 50), WHITE, W) + 34
    # two ways to join
    gap = 30; cw = (W - 140 - gap) / 2; ch = 190
    for i, (big, small, fill, ink, ink2) in enumerate([('चर्च में आएं', 'Come to church', (255, 255, 255), NAVY, (70, 80, 100)),
                                                       ('YouTube पर', 'Watch online', NAVY, WHITE, GOLDL)]):
        x = 70 + i * (cw + gap)
        d.rounded_rectangle((x, y, x + cw, y + ch), radius=34, fill=fill, outline=GOLD, width=4)
        if i == 1:
            badge(d, x + cw / 2, y + 18, 24); d.text((x + cw / 2, y + 96), big, font=F('800ExtraBold', 52), fill=ink, anchor='mm')
        else:
            d.text((x + cw / 2, y + 80), big, font=F('800ExtraBold', 54), fill=ink, anchor='mm')
        d.text((x + cw / 2, y + 152), small, font=F('600SemiBold', 34), fill=ink2, anchor='mm')
    y += ch + 40
    ctext(d, y, 'youtube.com/@ElevatingCHRIST', F('700Bold', 46), GOLDL, W)
    im.save(os.path.join(D, name), quality=92)

poster(1080, 1350, 'post.jpg', 60)
poster(1080, 1920, 'story.jpg', 400)
print('ok')
