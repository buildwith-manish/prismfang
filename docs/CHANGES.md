# Changes

## 2.0.1
- Fix: tiles no longer break without a blade touching them. Level mode now damages a tile only when a blade overlaps it (outgoing or returning).
  - Removed the neighbour damage loop on an outgoing hit (`CHAIN xN`, its sound, `bestChain` update and the "Tiles bounce blades!" hint).
  - `seedMarks()` does nothing in level mode below level 3; marks come only from `plantMark()` on a real blade contact.
  - Explosive tiles are plain tiles in levels 1-2 (no spawn, no blast); from level 3 they behave as before. Endless/daily unchanged.
  - First run: the finale chain that blasted the whole board is gone. The lesson board is rebuilt (9 tiles): the first blade clips the hp-3 front tile (it survives and is marked), breaks the tile next to it, and the blade that spawns recalls the marked tile. One RECALL, then control returns to the player.
- Debug: open with `#debug` to log `NON-CONTACT DAMAGE <tile id>` (console.error) when `hitPrism` runs without a blade overlapping the tile or a whitelisted special.
- No changes to audio, portal builds, daily challenge or the `echoblade-*` save keys.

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
