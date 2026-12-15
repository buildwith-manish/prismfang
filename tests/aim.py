"""Aim-line truth test: the dotted preview must not lie about where the blade goes.

The preview (`aimBouncePreview`) and the real blade (`stepBlade`) are two different
pieces of code. They agree only as long as both use the same hit test (`pfHit`), the
same face normals and the same reflection maths. This test throws a real blade and
compares every sampled position with the path the preview promised.

Cases:
  empty   no tiles: the line must follow the wall/ceiling reflections to the top
  graze   one mirror tile clipped off-centre: the line must follow the tile bounce,
          including the mirror's x1.05 speed gain
  break   one 1 HP tile in the line: the preview ends with a "break" ring, so that
          tile must really be destroyed on the blade's first contact

Hits on a tile's exact vertex are not covered on purpose: the reflection normal there
depends on which side of the corner the sample lands, so even two honest simulators
diverge. The cases here are the ones a player aims at: straight lines, wall bounces,
face bounces and breaks.

Usage: python tests/aim.py [site_dir ...]     (default: game)
Fails (exit 1) when the blade leaves the drawn path by more than TOLERANCE pixels.
"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright

TOLERANCE = 6.0  # px on the 480x760 design canvas

THROW = """
async ({ mode, offset }) => {
  const pf = window.__pf, floor = 736 - 24, speed = 580;
  pf.startLevel(1);
  pf.px = 240; pf.target = 240; pf.time = 0;          // steady aim, straight up
  pf.prisms = []; pf.shields = []; pf.gates = []; pf.bolts = []; pf.boss = null;
  if (mode === 'graze') pf.prisms = [{ id: 900, x: 240 + offset, y: 420, ty: 420, hp: 3, max: 3,
                                       flash: 0, kind: 'mirror', hitThisRound: false, untouched: 0 }];
  if (mode === 'break') pf.prisms = [{ id: 901, x: 240, y: 420, ty: 420, hp: 1, max: 1,
                                       flash: 0, kind: 'normal', hitThisRound: false, untouched: 0 }];
  const pred = pf.aimBouncePreview(pf.px, floor, -Math.PI / 2, 3);
  pf.throwBlades();
  const blade = pf.blades[0], path = [];
  for (let i = 0; i < 200; i++) {
    pf.update(1 / 60);
    const b = pf.blades.find((x) => x === blade);
    if (!b) break;                                    // returned home or died
    path.push([b.x, b.y]);
    if (b.ret) break;
  }
  return { pts: pred.pts, end: pred.end, tile: pred.tile ? pred.tile.id : null,
           launch: [pf.px, floor],
           path, alive: pf.prisms.map((p) => p.id) };
}
"""


def dist_to_path(p, poly):
    """Shortest distance from point p to the polyline the preview drew."""
    best = 1e9
    for (ax, ay), (bx, by) in zip(poly, poly[1:]):
        dx, dy = bx - ax, by - ay
        L2 = dx * dx + dy * dy or 1e-9
        t = max(0.0, min(1.0, ((p[0] - ax) * dx + (p[1] - ay) * dy) / L2))
        best = min(best, ((p[0] - (ax + t * dx)) ** 2 + (p[1] - (ay + t * dy)) ** 2) ** 0.5)
    return best


def check(pg, mode, offset, problems, want_end=None):
    r = pg.evaluate(THROW, {"mode": mode, "offset": offset})
    poly, path = r["pts"], [r["launch"], *r["path"]]
    if len(path) < 5:
        problems.append(f"{mode}: the blade never flew ({len(path)} samples)")
        return
    # Compare only inside the span the preview promised. The drawn line stops at the
    # ceiling, at a break, when it runs out of budget or when the blade leaves
    # downward, while the real blade keeps flying (below the floor, past the budget).
    end = r["end"]
    span = sum(((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5 for a, b in zip(poly, poly[1:]))
    inside, walked = [path[0]], 0.0
    for a, b in zip(path, path[1:]):
        walked += ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5
        if walked > span:
            break
        inside.append(b)
    worst = max((dist_to_path(p, poly) for p in inside), default=0.0)
    print(f"  {mode}{'' if not offset else f' (offset {offset})'}: {len(path)} samples, "
          f"worst drift {worst:.2f} px on {len(poly) - 1} segment(s), end {end and end['k']}")
    if worst > TOLERANCE:
        bad = max(inside, key=lambda q: dist_to_path(q, poly))
        print("    worst sample", [round(v, 1) for v in bad],
              "drawn path ends", [[round(v, 1) for v in q] for q in poly[-2:]])
        problems.append(f"{mode}: the aim line lied by {worst:.1f} px (limit {TOLERANCE})")
    if want_end and (not end or end["k"] != want_end):
        problems.append(f"{mode}: preview ended with {end and end['k']}, expected {want_end}")


def run(folder):
    if not pathlib.Path(folder, "index.html").is_file():
        print(f"== {folder}\n  FAIL: no index.html in {folder}")
        return ["missing build"]
    print(f"== {folder}")
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=folder)
    handler.log_message = lambda *a: None
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    problems = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 480, "height": 760})
        page.on("pageerror", lambda e: problems.append(f"page error: {e}"))
        page.goto(f"{base}/index.html#debug")
        page.wait_for_function("window.__pf && __pf.phase === 'ready'", timeout=30000)
        check(page, "empty", 0, problems, want_end="return")
        check(page, "graze", 10, problems)
        check(page, "graze", 12, problems)
        check(page, "break", 0, problems, want_end="break")
        # the preview must also promise the break it ends on: that tile is gone
        r = page.evaluate(THROW, {"mode": "break", "offset": 0})
        if r["tile"] and r["tile"] in r["alive"]:
            problems.append("break: the preview pointed at a tile that is still standing")
        browser.close()
    server.shutdown()
    for pr in problems:
        print("  FAIL:", pr)
    print("  ok" if not problems else "  failed")
    return problems


if __name__ == "__main__":
    failed = False
    for folder in sys.argv[1:] or ["game"]:
        failed |= bool(run(folder))
    sys.exit(1 if failed else 0)
