# Prismfang

Single-file HTML blade/tile game. `game/index.html` is the playable build (v1.7); GitHub Actions publishes it to GitHub Pages together with optional recorded SFX layers.

## What changed in v1.7

| Area | Change |
|---|---|
| Signature move | Aim phase shows a faint **MARK** preview on the tile your lead blade will hit. Each recall in a cycle pays more (score, combo +2, bigger boom). New **sealed prism** (level 4+): outgoing blades bounce off and plant a mark; only recalled blades or blasts break it. |
| Cause → effect | Armored/sealed tiles get a glyph, gates always show `×N` with a ring, recalling blades draw a tether to their target, bonus tiles release a real blade that you catch. |
| Audio | Optional Sonniss recorded layers under every key sound, music **ducking** on big hits, a pentatonic pitch ladder across the combo, rising clink into a deep boom on recall. |
| Fair failure | Catch window +6 px (+4 px per previous fail of that level, up to +20), one free catch-save per round after 3 fails, and a miss cue (`SO CLOSE ◀` / `MISSED ▶`). |
| Earlier | Combo counter that resets on a miss, finisher slow-mo on the last wave of a level. |

## Recorded audio (Sonniss GDC bundle)

Audio is never committed. The workflow reads **only the needed files** out of a remote zip using HTTP range requests (`remotezip`), trims/normalises them with ffmpeg, and publishes them next to `index.html`. With no audio the game uses its built-in synthesised sounds.

The workflow defaults to the five official [GDC 2026 bundle](https://gdc.sonniss.com/) parts. To use others, set the repo variable `SONNISS_ZIP_URL` (space-separated) or fill the field in **Run workflow**. Download the `sonniss-candidates` artifact to see which files matched each sound, then pin favourites under `explicit` in `audio/picks.json`.

If the host does not support range requests the script falls back to downloading one part in full.

[License](https://sonniss.com/gdc-bundle-license/): use inside a game is allowed; redistributing the sounds as files or a pack is not.

## Phones and playtesting

- Android test build: Actions -> **Android test APK** -> Run workflow, then download `prismfang-debug-apk`.
- iOS needs a Mac with Xcode: `cd mobile && npm install && npx cap add ios && npx cap sync ios`.
- Playtest guide: `docs/PLAYTEST.md`.

## Layout

```
game/index.html            built game
game/addon.js              challenge, clip, haptics, playtest log
mobile/                    Capacitor wrapper
audio/picks.json           sound name -> keywords / pinned files
scripts/fetch_audio.py     range-reads and converts chosen SFX
.github/workflows/         build + deploy to Pages
```
