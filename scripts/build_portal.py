#!/usr/bin/env python3
"""Make portal uploads from the built site: portal/poki (with Poki SDK) and portal/web (no SDK)."""
import pathlib, shutil

src = pathlib.Path("dist")
html = (src / "index.html").read_text(encoding="utf-8")
addon = '<script src="addon.js"></script>'
link = '<link rel="manifest" href="manifest.webmanifest">'
assert html.count(addon) == 1 and html.count(link) == 1, "index.html layout changed"
for name in ("poki", "web"):
    out = pathlib.Path("portal") / name
    shutil.rmtree(out, ignore_errors=True)
    shutil.copytree(src, out, ignore=shutil.ignore_patterns("sw.js", "manifest.webmanifest", "icon-*.png", "files.txt", "candidates.md"))
    head = f'<script>window.PF_PORTAL="{name}"</script>\n'
    if name == "poki":
        head += '<script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>\n'
    (out / "index.html").write_text(html.replace(link, "").replace(addon, head + addon), encoding="utf-8")
    print(name, sum(p.stat().st_size for p in out.rglob("*") if p.is_file()) // 1024, "KB")
