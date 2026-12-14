"""Open the game, throw, and fail on any page error. Usage: python tests/smoke.py [site_dir]"""
import functools, http.server, sys, threading
from playwright.sync_api import sync_playwright

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=sys.argv[1] if len(sys.argv) > 1 else "game")
handler.log_message = lambda *a: None
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 420, "height": 800})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(f"http://127.0.0.1:{server.server_port}/index.html#debug")
    page.wait_for_function("window.__pf && __pf.phase === 'ready'", timeout=15000)
    page.mouse.click(210, 650)
    page.wait_for_function("__pf.score > 0", timeout=15000)
    for _ in range(12):
        page.keyboard.press("Space")
        page.wait_for_timeout(1500)
    state = page.evaluate("({phase: __pf.phase, score: __pf.score, round: __pf.round, lives: __pf.lives})")
    browser.close()

print(state, "errors:", errors)
sys.exit(1 if errors else 0)
