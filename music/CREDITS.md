# Music

`theme.ogg` — the gameplay loop the build ships as `audio/music.ogg`.

| | |
|---|---|
| Track | *deadly_contracts-loop1* (one of the "Retro Synthwave Loops") |
| Author | Tomasz Kucza (Magnesus) |
| Source | https://opengameart.org/content/retro-synthwave-loops |
| Licence | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Required credit | `Music: Tomasz Kucza (magnesus) — CC BY 4.0` |
| Length / tempo | 53.0 s, 112 BPM, 48 kHz stereo Vorbis |
| Loop | Cut by the author as a seamless loop (measured seam discontinuity 0.005 against a p99 sample step of 0.142), so the file is shipped **byte-for-byte** and never re-encoded |
| Why this one | brightest of the five pack loops (2.4 kHz spectral centroid) and the fastest of the long ones, which suits the neon-prism look |

CC BY 4.0 allows commercial use, modification and redistribution **with attribution**, so the credit above has to stay visible:

- in the game: **Settings → ⚙ → Music**, bottom line;
- in this file;
- in the repo README.

`music/` is a drop-in folder: `scripts/fetch_audio.py` copies anything named `music/theme.(ogg|mp3|wav|flac|m4a)` into the build and lists it in `audio/manifest.json` under `music`, which the engine picks up instead of its built-in synthesised music (`R1`). No music file means the game still has a soundtrack — the synth fallback.

## Why not Sonniss for this

The Sonniss GDC bundle the SFX come from is a sound-effects bundle; it is not a music library, and its licence allows use inside a game but forbids redistributing the files as audio. So:

- **SFX** → Sonniss, fetched at build time by `scripts/fetch_audio.py` (never committed).
- **Music** → openly licensed track committed to `music/` with its credit, because a redistributable licence is what lets it live in the repo at all.

If you later commission or buy a track, drop it in as `music/theme.ogg` and update this file — nothing else changes.
