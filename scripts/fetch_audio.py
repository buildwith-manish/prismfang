#!/usr/bin/env python3
"""Pick game SFX out of a Sonniss GDC zip WITHOUT downloading the whole archive.

remotezip reads the zip's central directory and then fetches only the byte ranges of the
files we choose (needs a server that supports HTTP Range). If Range is unsupported the script
falls back to a full download to a temp file.

Output: <out>/audio/*.mp3 (mono, trimmed, peak-normalised, plus optional music) + manifest.json
The game works without any of this (it falls back to its built-in synthesised sounds).
"""
import argparse, glob, json, os, re, shutil, subprocess, sys, tempfile, time, zipfile

AUDIO_EXT = (".wav", ".flac", ".ogg", ".mp3", ".aif", ".aiff")
TRIES = 3
BUDGET_S = 600  # after this, one attempt per file
MAX_SRC_BYTES = 40 * 1024 * 1024  # skip huge ambiences

def warn(msg): print(f"::warning::{msg}", flush=True)

def remote_zip(url):
    from remotezip import RemoteZip
    z = RemoteZip(url, timeout=45)   # without this a stalled Drive read hangs the job
    z.source_url = url
    return z

def open_zips(urls, locals_):
    """Return ([ZipFile], [temp paths]). Range reads only; a full download is a last resort for ONE part."""
    if locals_:
        return [zipfile.ZipFile(p) for p in locals_], []
    zips = []
    for url in urls:
        try:
            zips.append(remote_zip(url))
        except Exception as e:                  # no Range support / not reachable
            warn(f"Range read failed for {url} ({e})")
    if zips or not urls:
        return zips, []
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".zip"); tmp.close()
    warn("Falling back to a full download of the first part only")
    subprocess.run(["curl", "-L", "--fail", "--retry", "3", "-o", tmp.name, urls[0]], check=True)
    return [zipfile.ZipFile(tmp.name)], [tmp.name]

def convert(src, dst, max_s, peak_db):
    """Trim leading silence, cut to length, fade, then peak-normalise (loudnorm is unreliable on short hits)."""
    fade = max(0.04, min(0.3, max_s * 0.3))
    tmp = dst + ".wav"
    af = f"silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:{max_s},afade=t=out:st={max_s - fade:.3f}:d={fade:.3f}"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-ac", "1", "-ar", "44100", "-af", af, "-c:a", "pcm_f32le", tmp], check=True)
    probe = subprocess.run(["ffmpeg", "-i", tmp, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True, check=True)
    peak = float(re.search(r"max_volume: (-?[\d.]+) dB", probe.stderr).group(1))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", f"volume={peak_db - peak:.2f}dB", "-c:a", "libmp3lame", "-q:a", "4", dst], check=True)
    os.remove(tmp)

def add_music(outdir, manifest):
    """Optional background track: music/theme.(mp3|wav|ogg|flac|m4a) in the repo."""
    for src in sorted(glob.glob("music/theme.*")):
        if src.lower().endswith((".mp3", ".wav", ".ogg", ".flac", ".m4a")):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-vn", "-af", "loudnorm=I=-20:TP=-2", "-ar", "44100",
                            "-c:a", "libmp3lame", "-b:a", "128k", os.path.join(outdir, "music.mp3")], check=True)
            manifest["music"] = ["music.mp3"]
            return

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default=os.environ.get("SONNISS_ZIP_URL", ""))
    ap.add_argument("--local-zip", nargs="*", default=[])
    ap.add_argument("--picks", default="audio/picks.json")
    ap.add_argument("--out", default="dist")
    a = ap.parse_args()
    cfg = json.load(open(a.picks))
    outdir = os.path.join(a.out, "audio"); os.makedirs(outdir, exist_ok=True)
    manifest = {}
    add_music(outdir, manifest)
    zips, temps = open_zips(a.url.split(), a.local_zip)
    owner = {i.filename: (z, i) for z in zips for i in z.infolist()}
    names = [n for n, (_, i) in owner.items() if n.lower().endswith(AUDIO_EXT) and 0 < i.file_size <= MAX_SRC_BYTES]
    print(f"{len(names)} usable audio files in archive")
    with open(os.path.join(a.out, "files.txt"), "w") as f:
        f.writelines(f"{n}|{owner[n][1].file_size // 1024}\n" for n in names)
    work = tempfile.mkdtemp()
    deadline = time.monotonic() + BUDGET_S
    where = {n: z for n, (z, _) in owner.items()}
    for name, spec in cfg["sfx"].items():
        for n, path in enumerate(spec["files"]):
            if path not in owner:
                warn(f"{name}: not in archive: {path}"); continue
            dst = f"{name}_{n}.mp3"
            for attempt in range(1, TRIES + 1):
                try:
                    z = where[path]
                    src = z.extract(path, work)
                    convert(src, os.path.join(outdir, dst), spec["max_seconds"], spec["peak_db"])
                    manifest.setdefault(name, []).append(dst)
                    with open(os.path.join(outdir, "manifest.json"), "w") as mf:
                        json.dump(manifest, mf)   # keep partial results if the step is stopped
                    os.remove(src)
                    break
                except Exception as ex:
                    if attempt == TRIES or time.monotonic() > deadline:
                        warn(f"{path}: {ex}"); break
                    # Google Drive sometimes refuses a range read: wait, then reconnect
                    print(f"retry {attempt} for {path}: {ex}", flush=True)
                    time.sleep(5 * attempt)
                    url = getattr(z, "source_url", None)
                    if url:
                        try:
                            fresh = remote_zip(url)
                            where.update({k: fresh for k, v in where.items() if v is z})
                        except Exception as again:
                            print(f"reconnect failed: {again}", flush=True)
    json.dump(manifest, open(os.path.join(outdir, "manifest.json"), "w"), indent=1)
    shutil.rmtree(work, ignore_errors=True)
    for t in temps: os.remove(t)
    print("manifest:", json.dumps(manifest))
    return 0

if __name__ == "__main__":
    sys.exit(main())
