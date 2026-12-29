#!/usr/bin/env python3
"""Elevating CHRIST music reel from carousel slides (owner, 11 Dec 2026).

Owner: "in Elevating Christ posts on Instagram/Facebook there should be background music, we have Khushkhabri /
Agape Prem, add according to the posts." Instagram and Facebook can't put music on photo posts through the API, so
the owner chose to post every carousel as a Reel: the slides one after another (soft zoom, crossfades) on a 9:16
canvas with one of the church's own songs underneath.

Usage:
  python3 reel.py --slides OUTDIR --music MUSICDIR [--song auto|khushkhabri|agape-prem] [--job job.json]

Reads OUTDIR/slide-N.jpg (1080x1350) and MUSICDIR/songs.json + the song files it names. Writes OUTDIR/reel.mp4 and
adds {"reel": "reel.mp4", "song": id, "reelSeconds": n} to OUTDIR/result.json. Never touches the slides.
Exit 0 on success, 1 on any failure (the carousel still stands without a reel).
"""
import argparse, json, os, re, subprocess, sys, tempfile
from PIL import Image, ImageEnhance, ImageFilter

W, H = 1080, 1920
SW, SH = 1080, 1350
FPS = 30
FADE = 0.7

# Which song fits the post. Christmas / nativity / good-news posts get Khushkhabri ("good news", our Christmas
# song); love, grace, the cross and everything else get Agape Prem ("God's love").
CHRISTMAS = [
    'christmas', 'xmas', 'advent', 'nativity', 'emmanuel', 'immanuel', 'manger', 'shepherd', 'good news', 'saviour is born',
    'savior is born',
    'क्रिसमस', 'बड़ा दिन', 'खुशखबरी', 'ख़ुशख़बरी', 'शुभ संदेश', 'जन्म', 'चरवाह', 'मरियम', 'यूसुफ', 'सराय', 'चरनी',
    'इम्मानुएल', 'उद्धारकर्ता', 'शमौन', 'स्वर्गदूत', 'तारा', 'ज्योतिषी',
]
CHRISTMAS_REFS = re.compile(r'(लूका\s*[12]:|मत्ती\s*[12]:|यशायाह\s*(7:14|9:[2-7])|मीका\s*5:2|Luke\s*[12]:|Matthew\s*[12]:|Isaiah\s*(7:14|9:[2-7]))', re.I)


def pick_song(job, songs):
    text = (str(job.get('title', '')) + ' ' + str(job.get('slideText', ''))).lower()
    if CHRISTMAS_REFS.search(text) or any(w in text for w in CHRISTMAS):
        return 'khushkhabri' if 'khushkhabri' in songs else next(iter(songs))
    return 'agape-prem' if 'agape-prem' in songs else next(iter(songs))


def frame(slide_path, out_path):
    """The slide on a 9:16 canvas over a blurred, slightly darkened copy of itself."""
    s = Image.open(slide_path).convert('RGB').resize((SW, SH), Image.LANCZOS)
    bg = s.resize((int(SW * H / SH), H), Image.LANCZOS)
    left = (bg.width - W) // 2
    bg = bg.crop((left, 0, left + W, H)).filter(ImageFilter.GaussianBlur(40))
    bg = ImageEnhance.Brightness(bg).enhance(0.8)
    # a little above centre: Instagram's caption and buttons cover the bottom ~400 px of a Reel
    bg.paste(s, (0, 180))
    bg.save(out_path, quality=95)


def durations(n):
    # Cover 4 s, verse/text slides 6 s (time to read Hindi + English), last slide 5 s.
    return [4.0] + [6.0] * max(0, n - 2) + ([5.0] if n > 1 else [])


def run(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode != 0:
        raise RuntimeError(p.stderr[-1500:])
    return p


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--slides', required=True)
    ap.add_argument('--music', required=True)
    ap.add_argument('--song', default='auto')
    ap.add_argument('--job')
    a = ap.parse_args()
    res_path = os.path.join(a.slides, 'result.json')
    result = json.load(open(res_path, encoding='utf-8')) if os.path.exists(res_path) else {}
    try:
        job = json.load(open(a.job, encoding='utf-8')) if a.job else {}
        songs = json.load(open(os.path.join(a.music, 'songs.json'), encoding='utf-8'))
        song = a.song if a.song in songs else pick_song(job, songs)
        cfg = songs[song]
        names = sorted((n for n in os.listdir(a.slides) if re.fullmatch(r'slide-\d+\.jpg', n)), key=lambda n: int(re.findall(r'\d+', n)[0]))
        if len(names) < 2:
            raise RuntimeError('fewer than 2 slides')
        durs = durations(len(names))
        total = sum(durs) - FADE * (len(names) - 1)
        with tempfile.TemporaryDirectory() as tmp:
            ins, parts = [], []
            for i, (n, d) in enumerate(zip(names, durs)):
                f = os.path.join(tmp, f'f{i}.jpg')
                frame(os.path.join(a.slides, n), f)
                ins += ['-loop', '1', '-t', f'{d:.2f}', '-i', f]
                frames = int(round(d * FPS))
                # gentle push-in (zoom 1.00 -> 1.04) on a 2x canvas so the motion stays smooth
                parts.append(f'[{i}:v]scale={W*2}:{H*2},zoompan=z=\'1+0.04*on/{frames}\':x=\'iw/2-(iw/zoom/2)\':y=\'ih/2-(ih/zoom/2)\':d={frames}:s={W}x{H}:fps={FPS},setsar=1,format=yuv420p[v{i}]')
            chain, last, t = [], 'v0', 0.0
            for i in range(1, len(names)):
                t += durs[i - 1] - FADE
                chain.append(f'[{last}][v{i}]xfade=transition=fade:duration={FADE}:offset={t:.2f}[x{i}]')
                last = f'x{i}'
            audio_in = len(names)
            # first preferred start (e.g. the chorus) that leaves room for the whole video; the song loops if a very
            # long carousel outlasts the cut
            length = float(cfg.get('length', 0)) or 1e9
            starts = [float(s) for s in cfg.get('starts', [cfg.get('start', 0)])]
            start = next((s for s in starts if s + total <= length), 0.0)
            if start + total > length:
                ins += ['-stream_loop', '-1']
            afilter = (f'[{audio_in}:a]atrim=start={start}:duration={total:.2f},asetpts=PTS-STARTPTS,'
                       f'afade=t=in:st=0:d=1.2,afade=t=out:st={max(0, total - 2.5):.2f}:d=2.5,'
                       f'loudnorm=I=-16:TP=-1.5:LRA=11[a]')
            fc = ';'.join(parts + chain + [afilter])
            out = os.path.join(a.slides, 'reel.mp4')
            run(['ffmpeg', '-y', '-loglevel', 'error', *ins, '-i', os.path.join(a.music, cfg['file']),
                 '-filter_complex', fc, '-map', f'[{last}]', '-map', '[a]',
                 '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', str(FPS),
                 '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-t', f'{total:.2f}', '-movflags', '+faststart', out])
        result.update({'reel': 'reel.mp4', 'song': song, 'songTitle': cfg.get('title', song), 'reelSeconds': round(total, 1)})
        code = 0
    except Exception as e:  # the carousel stays usable; n8n falls back to the slides
        result.update({'reel': None, 'reelError': str(e)[:500]})
        code = 1
    json.dump(result, open(res_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(json.dumps({k: result.get(k) for k in ('reel', 'song', 'reelSeconds', 'reelError')}, ensure_ascii=False))
    sys.exit(code)


if __name__ == '__main__':
    main()
