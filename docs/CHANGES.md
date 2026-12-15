# Changes

## Unreleased
- **Six distinct bosses** in level mode, every 5th level (cycle repeats after level 30, the Devourer coming back faster and hungrier). Names follow the concept art:
  - L5 **The Devourer** (jaw timing, unchanged rules)
  - L10 **Twin Wardens**: core is shielded until both swaying wardens fall; then its shield pulses open and shut. Recall-detonating a ward still chips the core (RECALL BREACH).
  - L15 **Mirror Sovereign**: sways side to side behind four orbiting mirrors that bounce outgoing blades (only returning blades hurt them); at half health it raises more mirrors.
  - L20 **Hive Mother**: four orbiting larvae regrow one per round; at half health it splits and sends out extra brood.
  - L25 **Magnet Core**: strong magnetic pull bends your blades; orbiting sealed pods must be broken with the recall (bounce, mark, return). The core is exposed once only two pods remain.
  - L30 **Prismfang**: three phases (fangs open then snap shut and swallow blades, from phase 2 it spawns drones, phase 3 is faster); fangs and eye show the window.
- Every level boss: HP bar, name in the HUD ("BOSS · NAME"), intro tip, death moment (hit-stop, rings, screen flash, minions shatter), more intense music, spawns lower so the HUD no longer clips the art.
- **Bosses can no longer be skipped.** A boss reaching the red line costs a life and is pushed back three rows (before: it vanished and the level was won).
- Translations for the new messages (ES, PT, HI).
- Balance: tuned with a headless auto-player (aims, times jaw/fang windows and catches) so each boss is winnable but costs lives.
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
