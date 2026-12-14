# Elevating CHRIST background music (owner, 11 Dec 2026)

The church's own songs, cut for use under carousel Reels (`tools/ec-carousel/reel.py` on main):
- `khushkhabri.m4a`: Khushkhabri, official video t3cSAljxU3k, 0:51–2:21 (chorus onward). Christmas / nativity / good news.
- `agape-prem.m4a`: Agape Prem, R--8YYZDOPw, 0:36–2:08 (preferred start 48 s = loudest chorus). Love, grace, cross, everything else.
- `khushkhabri-instrumental.m4a`: Khushkhabri instrumental interlude, t3cSAljxU3k 2:06–4:14 (no vocals). **Default bed under speech** in sermon reels and long videos (owner, 14 Dec 2026). Mix about 17 dB under the voice (bed loudnorm -31 LUFS under -14 LUFS speech).
`songs.json` lists them for the renderer. To add a song: cut a 60–120 s part with the hook (AAC 192k, 48 kHz), add it here
and to songs.json, and add its keywords in reel.py `pick_song`. Only the church's own music.
