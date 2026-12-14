#!/usr/bin/env python3
"""Pick game SFX out of a Sonniss GDC zip WITHOUT downloading the whole archive.

remotezip reads the zip's central directory and then fetches only the byte ranges of the
files we choose (needs a server that supports HTTP Range). If Range is unsupported the script
falls back to a full download to a temp file.

Output: <out>/audio/*.wav (mono, trimmed, normalised) + manifest.json + candidates.md
The game works without any of this (it falls back to its built-in synthesised sounds).
"""
import argparse, json, os, re, shutil, subprocess, sys, tempfile, zipfile

AUDIO_EXT = (".wav", ".flac", ".ogg", ".mp3", ".aif", ".aiff")
MAX_SRC_BYTES = 40 * 1024 * 1024  # skip huge ambiences

def warn(msg): print(f"::warning::{msg}", flush=True)

def score(path, keywords):
    p = path.lower()
    s = 0
    for i, k in enumerate(keywords):
        if k in p:
            s += 10 - i          # earlier keywords weigh more
    return s

def open_zips(urls, locals_):
    """Return ([ZipFile], [temp paths]). Range reads only; a full download is a last resort for ONE part."""
    if locals_:
        return [zipfile.ZipFile(p) for p in locals_], []
    zips = []
    for url in urls:
        try:
            from remotezip import RemoteZip
            zips.append(RemoteZip(url))
        except Exception as e:                  # no Range support / not reachable
            warn(f"Range read failed for {url} ({e})")
    if zips or not urls:
        return zips, []
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".zip"); tmp.close()
    warn("Falling back to a full download of the first part only")
    subprocess.run(["curl", "-L", "--fail", "--retry", "3", "-o", tmp.name, urls[0]], check=True)
    return [zipfile.ZipFile(tmp.name)], [tmp.name]

def convert(src, dst, max_s):
    fade = max(0.05, min(0.25, max_s * 0.3))
    af = f"silenceremove=start_periods=1:start_threshold=-50dB,atrim=0:{max_s},afade=t=out:st={max(0, max_s - fade):.3f}:d={fade:.3f},loudnorm=I=-18:TP=-2:LRA=7"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-ac", "1", "-ar", "32000",
                    "-af", af, "-t", str(max_s), "-c:a", "pcm_s16le", dst], check=True)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default=os.environ.get("SONNISS_ZIP_URL", ""))
    ap.add_argument("--local-zip", nargs="*", default=[])
    ap.add_argument("--picks", default="audio/picks.json")
    ap.add_argument("--out", default="dist")
    a = ap.parse_args()
    if not a.url.strip() and not a.local_zip:
        warn("SONNISS_ZIP_URL not set - building without recorded SFX layers (game uses built-in sounds).")
        return 0
    cfg = json.load(open(a.picks))
    outdir = os.path.join(a.out, "audio"); os.makedirs(outdir, exist_ok=True)
    zips, temps = open_zips(a.url.split(), a.local_zip)
    owner = {i: z for z in zips for i in z.infolist()}   # which archive holds each entry
    entries = [i for i in owner if i.filename.lower().endswith(AUDIO_EXT) and 0 < i.file_size <= MAX_SRC_BYTES]
    print(f"{len(entries)} usable audio files in archive")
    os.makedirs(a.out, exist_ok=True)
    with open(os.path.join(a.out, "files.txt"), "w") as f:
        f.writelines(f"{e.filename}|{e.file_size // 1024}\n" for e in entries)
    manifest, report = {}, ["# Sonniss candidates\n", "Pin favourites under `explicit` in `audio/picks.json`.\n"]
    work = tempfile.mkdtemp()
    for name, spec in cfg["sfx"].items():
        pinned = cfg.get("explicit", {}).get(name)
        ranked = sorted(entries, key=lambda e: (-score(e.filename, spec["keywords"]), e.file_size))
        ranked = [e for e in ranked if score(e.filename, spec["keywords"]) > 0]
        report.append(f"\n## {name}\n")
        for e in ranked[:8]:
            report.append(f"- `{e.filename}` ({e.file_size/1024:.0f} KB)")
        chosen = [e for p in pinned for e in entries if e.filename == p] if pinned else ranked[:spec["count"]]
        if not chosen:
            warn(f"no match for '{name}' - keeping built-in sound"); continue
        for n, e in enumerate(chosen):
            try:
                src = owner[e].extract(e, work)
                dst_name = f"{name}_{n}.wav"
                convert(src, os.path.join(outdir, dst_name), spec["max_seconds"])
                manifest.setdefault(name, []).append(dst_name)
                os.remove(src)
            except Exception as ex:
                warn(f"{e.filename}: {ex}")
    json.dump(manifest, open(os.path.join(outdir, "manifest.json"), "w"), indent=1)
    open(os.path.join(a.out, "candidates.md"), "w").write("\n".join(report))
    shutil.rmtree(work, ignore_errors=True)
    for t in temps: os.remove(t)
    print("manifest:", json.dumps(manifest))
    return 0

if __name__ == "__main__":
    sys.exit(main())
