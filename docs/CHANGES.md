# Changes

## Unreleased
- Music is fetched on the first tap, not at load: `loadLayers` now defers the `music` layer to `unlockAudio`, so a 1.15 MB track no longer competes with the first frame on a slow connection (measured: only `audio/manifest.json` is requested before the tap, `music.ogg` after it). The `.mp3` fallback is opt-in (`PF_MUSIC_MP3=1`) because it doubled the music payload for browsers that cannot decode Vorbis; without it the Poki build is 1599 KB.
- `tests/syntax.py` runs `node --check` on the bundled module and joins the CI gate before the smoke test, so a brace slip in the built file fails in a second with the exact error instead of shipping a blank screen.
- Real music. `music/theme.ogg` is a 53 s seamless synthwave loop by Tomasz Kucza (magnesus), CC BY 4.0, from OpenGameArt's "Retro Synthwave Loops" (credit is also in Settings and in `music/CREDITS.md`). It was picked out of the five loops in that pack for being the brightest (2.4 kHz spectral centroid) and fastest of the long ones, and its loop seam measures 0.005 against a p99 sample step of 0.142, so it does not click. `scripts/fetch_audio.py` now copies an `.ogg` into the build byte-for-byte (no re-encode, so the seam survives), still transcodes other formats, and adds an `.mp3` fallback when ffmpeg is present; the manifest lists the ogg first. The engine keeps manifest order per layer, plays the first music entry that decodes and upgrades from the synth bed to the recorded track when the buffer arrives after the first tap (`onMusicLoaded`), so it works on slow connections and on browsers without Vorbis. No file = the built-in synth music, as before. Sonniss stays SFX-only: its licence allows in-game use but not redistributing the files, which a committed music track needs.
- Single-file export: `scripts/build_single_file.py` writes `prismfang-play.html` (~2 MB) with `feel.js`, `addon.js` and the music inlined, for `file://`, attachments and sandboxed previews with no server and no network. The track is passed as `window.PF_MUSIC_DATA`, which the engine decodes alongside the rest.
- Smoke test no longer fails on a slow first frame: the blank-screen check now waits up to 4 s for the canvas to paint instead of sampling once right after `phase === 'ready'`, which reported "the canvas looks blank at the start" on the CI runner while the game was drawing fine.
- Deploy unblocked: the build workflow ran on `ubuntu-latest`, which moved to Ubuntu 26.04 on 2026-12-15, where Playwright 1.55 cannot install Chromium ("Failed to install browsers / Playwright does not support chromium on ubuntu26.04-x64"). Every run since at least 2026-12-14 died at the Playwright step, before the smoke test, so nothing reached GitHub Pages. The job is pinned to `ubuntu-24.04` now, and the browser install falls back to `playwright install chromium` when the `--with-deps` apt path is unavailable, so a future image change cannot block the deploy again.
- Aim line is now tested, not assumed: `tests/aim.py` throws a real blade and compares every sampled position with the path the dotted preview drew (empty board with a wall and ceiling bounce, a face bounce off a mirror tile, and a 1 HP break - the preview's break ring must point at a tile that really breaks). Drift limit 6 px; it currently measures 0-1.7 px. CI runs it on `dist` and the Poki build before deploying, so a change to `stepBlade`, `pfHit` or the reflection maths that the preview does not follow fails the build instead of shipping a line that lies.
- Level recap: the level result screen now carries a compact stat line under the stars: `6/7 waves · ×4 best chain · 3 perfect catches · no blades lost · replay for 3 stars`. Counters are per level (`lvStats`: perfect catches, best chain from the chain bolts, times all blades were lost) and reset on every run; the level result object gains `recap`, `waves` and `totalWaves`. Stars themselves are unchanged (they are lives left). The recap words are translated (ES, PT, HI).
- Progression and retention: the main menu now shows the next unlock as a goal (`42 more gems → Prism skin`, or `You can afford Dual blades in the Shop` when you can pay for it) using the same cheapest-next-item rule the game-over screen already used, and a daily streak chip (`4-day streak · play today to keep it`) whenever the player has a streak. The Daily challenge button also appears for anyone with an active streak, not only from level 4. The streak chip is translated (ES, PT, HI).
- Visual identity: tile HP numbers are 21 px (26 px on the boss) in a 900-weight face with a 4 px dark outline and a soft shadow, so they stay legible on a phone against a bright tile. The title screen no longer sits on a flat near-black layer: the menu overlay is a radial gradient that lets the slow animated field behind it (drifting prisms, stars, glow) show through, with the logo and PLAY kept on the solid centre.
- Sound starts after the first tap, not at load: the audio engine is no longer created while the page is loading. The first pointer down, key press or touch creates and resumes the AudioContext (`unlockAudio`), decodes the recorded layers and sound samples that were fetched in the meantime, and starts the music that `startRun` had asked for. Until then `tone()` and `playLayer()` are silent no-ops, so no synth note and no recorded layer can fire before a gesture and the browser's "AudioContext was not allowed to start" warnings are gone. Listener is removed in `destroy()`.
- One new idea per level, taught safely first (level mode): wave 2 of levels 3, 4, 6 and 7 is a calm wave that holds a single new mechanic, alone among easy tiles, with a one-line banner naming it. Level 3 teaches the mirror prism (2 HP, so your blade bounces off it once and you see the dotted line bend), level 4 the sealed prism (1 HP, only a recalled blade breaks it), level 6 the magnet prism and level 7 the armored prism. Random specials are suppressed on that wave so the new idea is the only thing to look at; from then on it joins the normal mix. Armored tiles no longer appear before level 7, and every other special keeps its old schedule. Long banners (this one and the older BLADE/SEALED/MAGNET/SHIELD lines) now shrink to fit the screen instead of running off both edges.
- Game feel (new `game/feel.js`, hooked from `addon.js`; wraps engine methods, so physics, scoring and levels are unchanged; reduce-motion turns off freeze and shake):
  - Hit impact: every tile that loses HP freezes the game for 30-42 ms (46-60 ms on a break; the freeze deepens with the chain and never fires back to back), shakes the screen (grows with chain, and with combo on breaks), flashes the tile and sprays shards away from the face that was struck.
  - Break pop: a bright pop flash in the tile's colour, an expanding ring (plus a gold ring from combo 4) and a score float that punches in and grows with the combo (20 to 38 px). The engine's plain `+N` float is replaced; other floats (gems, CHAIN, RECALL) are untouched.
  - Pitch ladder: each hit in a chain is one step up a two-octave pentatonic ladder (A4-based, -3 to +16 semitones, then it alternates the top notes). Applies to recorded layers (`ladderRate`) and to the synth fallback (a bell note on every hit and break; the break keeps a fixed low crunch). Walls tick softly on the note the chain plays next. A chain resets on a new throw, a lost combo or after 1.8 s without a hit. Audio is never created by this code, so sound still starts after the first tap.
- Aim preview shows the real path: the dotted line now follows the lead blade through wall bounces and tile bounces (up to 3 bounces ahead, fading) and ends with a ring where the blade will break a tile, turn back at the top, or be stopped. It runs the same hit test (`pfHit`), face normals and reflection maths as `stepBlade`, including mirror (x1.05), sealed, armored, magnet pull, shields and the devourer. Side blades of a fan show a short faint line. Visual only; gameplay is unchanged.
- Accurate blade reflection: tiles are now hit and bounced using their real drawn outline (diamond, hexagon, octagon or pentagon for the world) instead of an invisible circle, so a blade leaves a face at the mirror angle of how it arrived (angle in = angle out, speed unchanged) and is placed on the surface rather than nudged a fixed 5 px. Applies to normal tiles, sealed tiles and mirror tiles (mirror keeps its x1.05 speed gain; it used to flip only the x velocity). Walls and the top edge now mirror the overshoot instead of clamping to the edge. A blade already moving away from a face is no longer flipped back into it. Devourer keeps its circular hitbox.
- Blade physics: `toReturn()` no longer snaps the blade to a new heading in one frame. It keeps its current heading (speed capped at 480 px/s) and the existing turn-rate steering curls it into the return path. Added a top-edge ceiling: a blade reaching y=8 reflects downward instead of flying off screen.
- Devourer (level 5 boss) redraw: eyes follow your cradle and change with the jaw (narrow on telegraph, red when open), horned layered body with highlight, idle breathing and orbiting shards, squash on hit, cracks at 66% and 33% HP, HP bar, drop-in entrance with ring and shake, bigger death flash and hitstop. Reduce-motion turns off the movement. Hitbox and gameplay are unchanged.

## 2.2.0
- Added the free **Living blade** cosmetic inspired by the supplied four-form prototype; it is the default for new saves and is unlocked in existing saves while preserving any explicitly equipped blade.
- Held blades fold into a compact crystal; outgoing blades open into curved fangs; returning blades flip into hooks; marked-target returns use two extended hunting fangs.
- Form changes ease over 260 ms per blade. The existing six selectable blade cosmetics remain unchanged.
- Added Living blade localization (ES, PT, HI).

## 2.1.0
- Six selectable blade shapes in Shop > Cosmetics > Blade Shape: Prism shard (default, free), Twin fang (60), Chakram (90), Lotus star (90), Aurora disc (120), Tri-wing (120).
- Sprites are drawn per shape and cached per shape, colour and size (`PF_drawBlade`, `bladeSprite`). State colours are unchanged, so catchable pink blades stay recognisable.
- Save: `cosmetics.blade` and `cosmetics.ownedBlades` (missing in older saves, defaults to `shard`).
- `buyCosmetic` / `equipCosmetic` accept the `blade` kind (`setCos`). Shop swatch for blades is a small icon.
- Translations for the new names (ES, PT, HI).

## 2.0.1
- Tiles lose HP only when a blade (or chain bolt) overlaps them. Nothing damages a tile at a distance any more.
- Chain reaction kept as a feature, now physical: a hit tile fires a chain bolt (700 px/s, lives at most 0.5 s) at each live, unsealed tile within 70 px; the neighbour takes 1 damage when its bolt lands. `CHAIN xN` (N = 1 + bolts that landed), the chain tone and `bestChain` update when the bolts land, with the text at the last tile hit.
- Explosive tiles fire one bolt per same-row tile within 150 px (2 damage on contact) instead of damaging them at once.
- Bolts are not player blades: not catchable, not in the hand count, lives or `endCycle`, no child blades, no marks. One bolt hits one tile once and is then removed. Bolts ignore mirror, armored and sealed reactions; a non-vulnerable devourer swallows a bolt. `endCycle` waits for bolts in flight. `seedMarks` skips a tile that an in-flight bolt will kill.
- First-run lesson finale runs through the same bolts (no direct `hitPrism` calls).
- Recall unchanged: `detonate` only runs when a returning blade overlaps the marked tile.
- Shockwave perk unchanged.
- Debug (`#debug` in the URL): `hitPrism` logs `NON-CONTACT DAMAGE <id>` when a tile loses HP without a blade or bolt overlap that frame (perk blast whitelisted).

## 2.0.0
- First run: opens straight into level 1 with one guided throw that ends in a recall chain ("Tap to throw").
- Daily challenge is part of the main menu (the floating button is gone).
- Level map and shop appear from level 3; daily challenge and Daily Top 10 from level 4 (a challenge link still shows the daily).

## 1.9.0
- 24 sounds, each pinned to a chosen Sonniss file (was keyword matching); SFX limiter.
- Optional looping music from `music/theme.*`.
- Poki and generic portal builds. APK workflow and Capacitor project removed.

## 1.8.0
- Daily challenge button (the daily mode had no menu entry).
- Score challenge links, "your best run" ghost, best-throw video clip (no sound) to share or save.
- Detonating a marked boss weak point also damages the boss (RECALL BREACH).
- Capacitor project with native haptics and a manual Android APK workflow; installable web app with offline fallback.
- `?playtest=1` local session log; docs/PLAYTEST.md.

## 1.7.0
- Mark preview in aim phase; escalating recall payoff; sealed prism (level 4+).
- Gate/shield/tether feedback; armored and sealed glyphs.
- Recorded-SFX layer loader (`audio/manifest.json`), music ducking, combo pitch ladder.
- Catch forgiveness with per-level assist after repeated fails; miss cues.

## 1.6.8
- Bonus tile releases a real blade; spiral clink + boom; combo escalation; finisher slow-mo on the last wave.
- Fixed: recorded SFX never loaded (field name clash with the renderer). Workflow now defaults to the official GDC 2026 parts.
