# Prismfang

Single-file HTML blade/tile game. `game/index.html` is the playable build (v2.2.0); GitHub Actions publishes it to GitHub Pages together with optional recorded SFX layers.

## Bosses

Every 5th level is a boss fight (levels 5, 10, 15, 20, 25, 30, then the cycle repeats): The Devourer, Twin Wardens, Mirror Sovereign, Hive Mother, Magnet Core, Prismfang. A boss that reaches the red line costs a life and is pushed back; it never disappears. See `docs/CHANGES.md` for each boss's rules.

## What changed in v2.2.0

A free **Living blade** cosmetic brings the attached four-form design into gameplay. It folds while held, opens into curved fangs when thrown, reverses into hooks on return, and stretches two fangs to hunt marked tiles. Shape changes ease between forms; the existing six blade cosmetics remain available. Living blade is the default for new saves and is added free to existing saves without replacing a player's explicitly equipped shape.

## What changed in v2.1.0

Six blade shapes, picked in **Shop → Cosmetics → Blade Shape**. Prism shard is the default and free; the others cost gems.

| Blade | Cost |
|---|---|
| Prism shard (default) | free |
| Twin fang | 60 |
| Chakram | 90 |
| Lotus star | 90 |
| Aurora disc | 120 |
| Tri-wing | 120 |

Every shape is tinted by the blade's state (cyan out, pink returning, violet hunting a mark, orange heavy), so the pink blades you must catch still read the same whichever shape is equipped. The choice and ownership are saved with the other cosmetics (old saves fall back to Prism shard). Names are translated (ES, PT, HI). Gameplay is unchanged.

## What changed in v2.0.1

Tiles now lose HP only when a blade physically overlaps them. The chain reaction is still a feature (it starts by itself, same `CHAIN xN` text, sounds, particles, score and combo), but it is carried by short-lived **chain bolts** instead of instant distance damage.

| Area | Change |
|---|---|
| Chain hit (level mode) | Hitting a tile no longer damages neighbours within 70 px. It fires one bolt (700 px/s, max 0.5 s) at each, and a neighbour loses HP only when its bolt lands. `CHAIN xN`, the chain tone and `bestChain` update when the bolts land. |
| Explosive tile | Instead of damaging same-row tiles within 150 px at once, it fires one bolt per tile (2 damage on contact). |
| Bolts | Not player blades: they cannot be caught, never count toward hand, lives or `endCycle`, spawn no child blades and plant no marks. A bolt is removed after one landing or when it expires. Mirror, armored and sealed tiles do not react to bolts (sealed tiles are never targeted); a non-vulnerable devourer swallows the bolt. |
| Recall | Unchanged: a marked tile detonates only when a returning blade overlaps it. |
| Lesson | The first-run finale chain now runs through the same bolts. |
| Debug | With `#debug` in the URL, `hitPrism` logs `NON-CONTACT DAMAGE <id>` if a tile loses HP with no blade or bolt overlap that frame (the Shockwave perk is whitelisted). |

The Shockwave perk (every Nth round) is unchanged.

## What changed in v1.7

| Area | Change |
|---|---|
| Signature move | Aim phase shows a faint **MARK** preview on the tile your lead blade will hit. Each recall in a cycle pays more (score, combo +2, bigger boom). New **sealed prism** (level 4+): outgoing blades bounce off and plant a mark; only recalled blades or blasts break it. |
| Cause → effect | Armored/sealed tiles get a glyph, gates always show `×N` with a ring, recalling blades draw a tether to their target, bonus tiles release a real blade that you catch. |
| Audio | Optional Sonniss recorded layers under every key sound, music **ducking** on big hits, a pentatonic pitch ladder across the combo, rising clink into a deep boom on recall. |
| Fair failure | Catch window +6 px (+4 px per previous fail of that level, up to +20), one free catch-save per round after 3 fails, and a miss cue (`SO CLOSE ◀` / `MISSED ▶`). |
| Earlier | Combo counter that resets on a miss, finisher slow-mo on the last wave of a level. |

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
