#!/usr/bin/env python3
"""Fold the site into one self-contained HTML file (JS inlined, music embedded).

Why: game/index.html pulls feel.js and addon.js as separate files, and the music
arrives through audio/manifest.json. That is the right shape for a portal upload, but
it cannot be opened from a sandboxed preview, a file:// URL or an email attachment.

    python scripts/build_single_file.py                 -> prismfang-play.html
    python scripts/build_single_file.py --out /tmp/x.html --no-music

The result behaves like the real build: same engine, same recorded SFX (they are
already data URIs in ECHO_CONFIG), same music, and it still only starts audio after
the first tap.
"""
import argparse, base64, pathlib, sys

GAME = pathlib.Path("game")
DEFAULT_MUSIC = pathlib.Path("music/theme.ogg")


def build(out, music_path):
    html = (GAME / "index.html").read_text(encoding="utf-8")

    for name in ("feel.js", "addon.js"):
        tag = f'<script src="{name}"></script>'
        if html.count(tag) != 1:
            sys.exit(f"index.html layout changed: expected exactly one {tag}")
        body = (GAME / name).read_text(encoding="utf-8")
        html = html.replace(tag, f"<script>\n/* --- {name} (inlined) --- */\n{body}\n</script>")

    # a web manifest and service worker are meaningless in a single file
    html = html.replace('<link rel="manifest" href="manifest.webmanifest">', "")

    if music_path and pathlib.Path(music_path).exists():
        b64 = base64.b64encode(pathlib.Path(music_path).read_bytes()).decode()
        credits = (pathlib.Path("music/CREDITS.md").read_text(encoding="utf-8")
                   if pathlib.Path("music/CREDITS.md").exists() else "")
        credit = "Tomasz Kucza (magnesus) - CC BY 4.0 - opengameart.org/content/retro-synthwave-loops"
        if credits and "Tomasz Kucza" not in credits:
            credit = "see music/CREDITS.md"
        inject = (
            f'<script>\n/* Music: {credit}\n'
            "   Embedded as a data URI so this file plays with no server and no network. */\n"
            f'window.PF_MUSIC_DATA = "data:audio/ogg;base64,{b64}";\n</script>\n'
        )
        anchor = "<script>\n/* --- feel.js (inlined) --- */"
        if html.count(anchor) != 1:
            sys.exit("could not find the insertion point for the music")
        html = html.replace(anchor, inject + anchor)
        print(f"music: embedded {pathlib.Path(music_path).name} ({len(b64) * 3 // 4 // 1024} KB)")
    else:
        print("music: none embedded, the game uses its built-in synth bed")

    pathlib.Path(out).write_text(html, encoding="utf-8")
    print(f"wrote {out} ({len(html.encode()) // 1024} KB)")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="prismfang-play.html")
    ap.add_argument("--music", default=str(DEFAULT_MUSIC))
    ap.add_argument("--no-music", action="store_true")
    a = ap.parse_args()
    build(a.out, None if a.no_music else a.music)
