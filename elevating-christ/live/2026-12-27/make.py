#!/usr/bin/env python3
"""Sunday 27 Dec 2026 YouTube live: thumbnail (1280x720), feed post (1080x1350), story/status (1080x1920)."""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

D = os.path.dirname(os.path.abspath(__file__)); A = '/home/claude/elevating-christ/ops/video/assets'
NAVY = (16, 32, 63); NAVY2 = (28, 52, 98); GOLD = (201, 162, 39); GOLDL = (231, 199, 102); WHITE = (255, 255, 255); RED = (220, 38, 38)
F = lambda w, s: ImageFont.truetype(os.path.join(A, f'Baloo2_{w}.ttf'), s, layout_engine=ImageFont.Layout.RAQM)
logo = Image.open('/home/claude/elevating-christ/ops/live/obs/logo-hd.webp').convert('RGBA')


def bg(w, h):
    im = Image.new('RGB', (w, h), NAVY)
    g = Image.new('L', (w, h), 0); gd = ImageDraw.Draw(g)
    r = int(max(w, h) * 0.75)
    gd.ellipse((w // 2 - r, -r // 2 - r // 3, w // 2 + r, r + r // 3), fill=170)
    g = g.filter(ImageFilter.GaussianBlur(max(w, h) // 6))
    im.paste(Image.new('RGB', (w, h), NAVY2), (0, 0), g)
    # soft light rays from the top
    rays = Image.new('L', (w, h), 0); rd = ImageDraw.Draw(rays)
    for i in range(-6, 7):
        rd.polygon([(w // 2, -h // 6), (w // 2 + i * w // 7 - w // 40, h), (w // 2 + i * w // 7 + w // 40, h)], fill=22)
    rays = rays.filter(ImageFilter.GaussianBlur(w // 30))
    im.paste(Image.new('RGB', (w, h), GOLDL), (0, 0), rays)
    return im


def center(d, y, txt, f, fill, w):
    tw = d.textlength(txt, font=f)
    d.text(((w - tw) / 2, y), txt, font=f, fill=fill)
    return y + f.size * 1.18


def live_badge(d, x, y, s, centerx=None):
    f = F('800ExtraBold', s)
    txt = 'LIVE'
    tw = d.textlength(txt, font=f)
    dot = int(s * 0.42); padx = int(s * 0.55); h = int(s * 1.45)
    wbox = padx * 2 + dot + int(s * 0.35) + tw
    if centerx is not None: x = centerx - wbox / 2
    d.rounded_rectangle((x, y, x + wbox, y + h), radius=h // 2, fill=RED)
    cy = y + h / 2
    d.ellipse((x + padx, cy - dot / 2, x + padx + dot, cy + dot / 2), fill=WHITE)
    d.text((x + padx + dot + int(s * 0.35), cy), txt, font=f, fill=WHITE, anchor='lm')
    return y + h


def paste_logo(im, size, x, y):
    l = logo.resize((size, size), Image.LANCZOS)
    im.paste(l, (int(x), int(y)), l)


def thumb():
    W, H = 1280, 720
    im = bg(W, H); d = ImageDraw.Draw(im)
    live_badge(d, 60, 52, 46)
    paste_logo(im, 150, W - 200, 34)
    y = 175
    y = center(d, y, 'रविवार आराधना', F('800ExtraBold', 150), WHITE, W) - 10
    y = center(d, y, 'Sunday Worship & Word', F('700Bold', 70), GOLDL, W) + 18
    d.rounded_rectangle((W / 2 - 330, y, W / 2 + 330, y + 92), radius=46, fill=GOLD)
    d.text((W / 2, y + 46), '27 Dec · सुबह 9:30 बजे', font=F('800ExtraBold', 52), fill=NAVY, anchor='mm')
    y += 120
    center(d, y, 'स्तुति, आराधना और परमेश्वर का वचन · Brother CM', F('600SemiBold', 38), WHITE, W)
    im.save(os.path.join(D, 'thumbnail.jpg'), quality=92)


def post(W, H, name, story=False):
    im = bg(W, H); d = ImageDraw.Draw(im)
    y = 120 if not story else 420
    paste_logo(im, 210, (W - 210) / 2, y); y += 250
    y = live_badge(d, 0, y, 50, centerx=W / 2) + 40
    y = center(d, y, 'कल सुबह 9 बजे', F('800ExtraBold', 104), WHITE, W)
    y = center(d, y, 'YouTube पर LIVE', F('800ExtraBold', 104), GOLDL, W) + 10
    y = center(d, y, 'Today · Sunday 27 Dec · 9:30 AM IST', F('700Bold', 50), WHITE, W) + 34
    box_h = 300
    d.rounded_rectangle((90, y, W - 90, y + box_h), radius=36, outline=GOLD, width=4, fill=(20, 40, 78))
    yy = y + 38
    for hi, en in [('सुबह 9 बजे से  स्तुति और आराधना', 'From 9:00 AM · Praise & Worship'), ('फिर  परमेश्वर का वचन', 'Then · The Word of God')]:
        d.text((140, yy), hi, font=F('700Bold', 50), fill=WHITE); yy += 66
        d.text((140, yy), en, font=F('500Medium', 38), fill=GOLDL); yy += 72
    y += box_h + 50
    y = center(d, y, 'परिवार और मित्रों के साथ जुड़ें 🙏'.replace(' 🙏', ''), F('700Bold', 52), WHITE, W)
    y = center(d, y, 'youtube.com/@ElevatingCHRIST', F('700Bold', 48), GOLDL, W)
    if story:
        y += 30; center(d, y, 'Join with family and friends', F('500Medium', 42), WHITE, W)
    im.save(os.path.join(D, name), quality=92)


thumb()
#post(1080, 1350, 'post.jpg')
#post(1080, 1920, 'story.jpg', story=True)
print('ok')


def reminder(W, H, name, story=False):
    im = bg(W, H); d = ImageDraw.Draw(im)
    y = 150 if not story else 460
    paste_logo(im, 210, (W - 210) / 2, y); y += 250
    y = live_badge(d, 0, y, 56, centerx=W / 2) + 46
    y = center(d, y, 'आज सुबह 9 बजे', F('800ExtraBold', 110), WHITE, W)
    y = center(d, y, 'YouTube पर LIVE', F('800ExtraBold', 110), GOLDL, W) + 10
    y = center(d, y, 'Today · 9:00 AM IST · Join us live', F('700Bold', 52), WHITE, W) + 40
    d.rounded_rectangle((W / 2 - 360, y, W / 2 + 360, y + 110), radius=55, fill=GOLD)
    d.text((W / 2, y + 55), 'अभी जुड़ें · Join now', font=F('800ExtraBold', 60), fill=NAVY, anchor='mm')
    y += 160
    y = center(d, y, 'स्तुति, आराधना और परमेश्वर का वचन', F('700Bold', 50), WHITE, W)
    center(d, y + 6, 'youtube.com/@ElevatingCHRIST', F('700Bold', 48), GOLDL, W)
    im.save(os.path.join(D, name), quality=92)


#reminder(1080, 1350, 'reminder-post.jpg')
#reminder(1080, 1920, 'reminder-story.jpg', story=True)
