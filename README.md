# Prismfang

Single-file HTML blade/tile game. `game/index.html` is the playable build (v2.0.1); GitHub Actions publishes it to GitHub Pages together with optional recorded SFX layers.

## What changed in v1.7

| Area | Change |
|---|---|
| Signature move | Aim phase shows a faint **MARK** preview on the tile your lead blade will hit. Each recall in a cycle pays more (score, combo +2, bigger boom). New **sealed prism** (level 4+): outgoing blades bounce off and plant a mark; only recalled blades or blasts break it. |
| Cause → effect | Armored/sealed tiles get a glyph, gates always show `×N` with a ring, recalling blades draw a tether to their target, bonus tiles release a real blade that you catch. |
| Audio | Optional Sonniss recorded layers under every key sound, music **ducking** on big hits, a pentatonic pitch ladder across the combo, rising clink into a deep boom on recall. |
| Fair failure | Catch window +6 px (+4 px per previous fail of that level, up to +20), one free catch-save per round after 3 fails, and a miss cue (`SO CLOSE ◀` / `MISSED ▶`). |
| Earlier | Combo counter that resets on a miss, finisher slow-mo on the last wave of a level. |

## Contact-only damage (v2.0.1)

In level mode a tile loses HP only when a blade body overlaps it that frame (outgoing or returning). The neighbour "CHAIN" blast, the automatic mark seeding in levels 1-2 and the first-run finale chain are gone. Explosive tiles (and their blast) only exist from level 3. Open the game with `#debug` in the URL to turn on a guard that logs `NON-CONTACT DAMAGE` to the console if any tile is damaged without a blade overlapping it (or a whitelisted special, level 3+).

## Recorded audio (Sonniss GDC bundle)

Audio is never committed. The workflow reads **only the needed files** out of a remote zip using HTTP range requests (`remotezip`), trims and peak-normalises them with ffmpeg, and publishes them next to `index.html`. With no audio the game uses its built-in synthesised sounds.

The workflow defaults to the five official [GDC 2026 bundle](https://gdc.sonniss.com/) parts. To use others, set the repo variable `SONNISS_ZIP_URL` (space-separated) or fill the field in **Run workflow**. Change a sound by editing its file list in `audio/picks.json`..

If the host does not support range requests the script falls back to downloading one part in full.

[License](https://sonniss.com/gdc-bundle-license/): use inside a game is allowed; redistributing the sounds as files or a pack is not.

## Portals and playtesting

- Portal uploads and music: `docs/PORTALS.md`.
- Playtest guide: `docs/PLAYTEST.md`.

## Layout

```
game/index.html            built game
game/addon.js              portal mode, challenge, clip, playtest log
audio/picks.json           sound name -> exact Sonniss files
scripts/fetch_audio.py     range-reads and converts chosen SFX
scripts/build_portal.py    Poki and generic portal builds
.github/workflows/         build + deploy
```
