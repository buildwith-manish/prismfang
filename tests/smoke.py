"""Smoke test: open each build, throw, play for a while, fail on errors or a dead game.

Usage: python tests/smoke.py [site_dir ...]     (default: game)
CI runs it on dist, portal/poki and portal/web. A folder whose index.html loads the Poki
SDK also gets the Poki checks (with a mock SDK, so the test never touches the network).
On failure a screenshot and the browser log go to tests/out/ for the workflow to upload.
"""
import functools, http.server, json, pathlib, re, sys, threading, time
from playwright.sync_api import sync_playwright

OUT = pathlib.Path(__file__).parent / "out"
POKI_JS = "https://game-cdn.poki.com/scripts/v2/poki-sdk.js"
MOCK_SDK = """
window.__poki = [];
const log = (n) => window.__poki.push(n);
window.PokiSDK = {
  init: () => (log('init'), Promise.resolve()),
  gameLoadingFinished: () => log('gameLoadingFinished'),
  gameplayStart: () => log('gameplayStart'),
  gameplayStop: () => log('gameplayStop'),
  commercialBreak: (cb) => { log('commercialBreak'); try { cb && cb(); } catch (e) {} return Promise.resolve(); },
  rewardedBreak: (cb) => { log('rewardedBreak'); try { cb && cb(); } catch (e) {} return Promise.resolve(true); },
};
"""
# Optional files: the Sonniss download may fail in CI, and the game then falls back to built-in sounds.
OPTIONAL = re.compile(r"/audio/|/music/|favicon|/sw\.js$|manifest\.webmanifest$")


def serve(folder):
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=folder)
    handler.log_message = lambda *a: None
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def check_audio_manifest(folder, problems):
    """Every sound file named in audio/manifest.json must exist (a half-fetched set is a bug)."""
    manifest = pathlib.Path(folder, "audio", "manifest.json")
    if not manifest.exists():
        print("  note: no audio/manifest.json, the game uses built-in sounds")
        return
    names = []
    def walk(x):
        if isinstance(x, str) and re.search(r"\.(mp3|ogg|wav|m4a)$", x, re.I): names.append(x)
        elif isinstance(x, dict): [walk(v) for v in x.values()]
        elif isinstance(x, list): [walk(v) for v in x]
    walk(json.loads(manifest.read_text()))
    missing = [n for n in names if not any(pathlib.Path(folder, *p, n).exists() for p in ((), ("audio",)))]
    if missing:
        problems.append(f"audio manifest names files that are missing: {missing[:5]}")
    print(f"  audio: {len(names)} files named, {len(missing)} missing")


def run(folder):
    name = pathlib.Path(folder).as_posix().replace("/", "_")
    poki = POKI_JS in pathlib.Path(folder, "index.html").read_text(encoding="utf-8")
    print(f"== {folder} ({'poki' if poki else 'no poki sdk'})")
    problems, log = [], []
    check_audio_manifest(folder, problems)
    server = serve(folder)
    base = f"http://127.0.0.1:{server.server_port}"
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 420, "height": 800})
        page.on("pageerror", lambda e: problems.append(f"page error: {e}"))
        page.on("console", lambda m: (log.append(f"[{m.type}] {m.text}"),
                                      m.type == "error" and "Failed to load resource" not in m.text and problems.append(f"console error: {m.text}")))
        def bad_response(r):
            if r.url.startswith(base) and r.status >= 400 and not OPTIONAL.search(r.url):
                problems.append(f"{r.status} for {r.url[len(base):]}")
        page.on("response", bad_response)
        page.on("requestfailed", lambda r: r.url.startswith(base) and not OPTIONAL.search(r.url) and problems.append(f"request failed: {r.url[len(base):]}"))
        if poki:
            page.route(POKI_JS, lambda route: route.fulfill(content_type="application/javascript", body=MOCK_SDK))
        try:
            play(page, base, poki, problems)
        except Exception as err:  # timeouts and failed waits end up here
            problems.append(f"{type(err).__name__}: {str(err).splitlines()[0]}")
        if problems:
            OUT.mkdir(exist_ok=True)
            try: page.screenshot(path=str(OUT / f"{name}.png"))
            except Exception: pass
            (OUT / f"{name}.log").write_text("\n".join(log + ["", *problems]))
        browser.close()
    server.shutdown()
    return problems


def colours(page, timeout=4000):
    """Distinct colours on the canvas, waiting for the first painted frame.

    A slow CI runner can answer `phase === 'ready'` before requestAnimationFrame has
    drawn anything, which used to fail the blank-screen check with a game that was
    perfectly fine (seen on ubuntu-24.04 runners, 2026-12-15).
    """
    deadline = time.time() + timeout / 1000
    while True:
        n = page.evaluate(COLOURS)
        if n >= 8 or time.time() > deadline:
            return n
        page.wait_for_timeout(100)


STATE = "({phase: __pf.phase, score: __pf.score, round: __pf.round, lives: __pf.lives, hand: __pf.hand, level: __pf.level})"
# distinct colours in a sample of the canvas: a blank or black screen has almost none
COLOURS = """() => { const c = document.querySelector('canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const seen = new Set(); for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); return seen.size; }"""


def play(page, base, poki, problems):
    page.goto(f"{base}/index.html#debug")
    page.wait_for_function("window.__pf && __pf.phase === 'ready'", timeout=30000)
    s = page.evaluate(STATE)
    if not (s["hand"] >= 1 and isinstance(s["lives"], int) and 1 <= s["lives"] <= 9):
        problems.append(f"bad start state: {s}")
    if colours(page) < 8:
        problems.append("the canvas looks blank at the start")

    page.mouse.click(210, 650)
    page.wait_for_function("__pf.phase !== 'ready'", timeout=5000)           # the throw happened
    page.wait_for_function("__pf.score > 0", timeout=30000)                  # and hit something
    seen, last, ended = [], page.evaluate(STATE), False
    for i in range(14):
        page.keyboard.press("Space")
        page.wait_for_timeout(1500)
        s = page.evaluate(STATE)
        if s["score"] < last["score"]: problems.append(f"score went down: {last} -> {s}")
        if not (isinstance(s["lives"], int) and 0 <= s["lives"] <= 9): problems.append(f"bad lives: {s}")
        seen.append((s["score"], s["round"], s["phase"]))
        last = s
        if s["phase"] not in ("ready", "flying"):  # the level was won or lost: a valid end for a blind player
            ended = True
            break
    print("  end state:", last)
    if not ended and len(set(seen[4:])) < 2:
        problems.append(f"the game looks frozen: {seen[-1]} for the last {len(seen) - 4} checks")
    if last["round"] < 2:
        problems.append(f"no progress in 20 seconds of play: {last}")
    if colours(page) < 8:
        problems.append("the canvas looks blank at the end")
    if poki: poki_checks(page, problems)
    elif page.evaluate("typeof window.PokiSDK") != "undefined":
        problems.append("a build without the Poki SDK still has PokiSDK")


def poki_checks(page, problems):
    calls = lambda: page.evaluate("window.__poki")
    page.wait_for_function("window.__poki.includes('gameLoadingFinished')", timeout=10000)
    if "init" not in calls(): problems.append("Poki: init was never called")
    # a later level starts with an ad break
    page.evaluate("localStorage.setItem('pf-taught', '1')")
    page.evaluate("__pf.startLevel(2)")
    page.wait_for_function("window.__poki.includes('commercialBreak') && __pf.phase === 'ready'", timeout=10000)
    # out of lives: offer a rewarded ad, then continue with one life
    page.evaluate("__pf.lives = 0; __pf.finishLevel(false)")
    page.get_by_text("Watch an ad: 1 more life").click(timeout=5000)
    page.wait_for_function("window.__poki.includes('rewardedBreak') && __pf.lives === 1 && __pf.phase === 'ready'", timeout=10000)
    print("  poki calls:", sorted(set(calls())))


if __name__ == "__main__":
    failed = False
    for folder in sys.argv[1:] or ["game"]:
        problems = run(folder)
        for pr in problems: print("  FAIL:", pr)
        print("  ok" if not problems else "  failed")
        failed |= bool(problems)
    sys.exit(1 if failed else 0)
