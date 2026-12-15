"""Fast syntax gate for the built game: a brace slip in the bundler output ships a blank screen.

Runs `node --check` on the inline module script of each build, before the slower
browser tests. The smoke test would also catch it, but this says exactly what broke.

Usage: python tests/syntax.py [site_dir ...]     (default: game)
"""
import pathlib, subprocess, sys, tempfile


def check(folder):
    index = pathlib.Path(folder, "index.html")
    if not index.is_file():
        print(f"== {folder}\n  FAIL: no index.html")
        return ["missing build"]
    html = index.read_text(encoding="utf-8")
    open_tag = '<script type="module" crossorigin>'
    problems = []
    if html.count(open_tag) != 1:
        return [f"expected one module script, found {html.count(open_tag)}"]
    start = html.index(open_tag) + len(open_tag)
    end = html.index("</script>", start)
    with tempfile.NamedTemporaryFile("w", suffix=".mjs", delete=False) as f:
        f.write(html[start:end])
        tmp = f.name
    out = subprocess.run(["node", "--check", tmp], capture_output=True, text=True)
    print(f"== {folder}: {'module syntax ok' if out.returncode == 0 else 'SYNTAX ERROR'}")
    if out.returncode:
        problems.append(out.stderr.strip().splitlines()[0] if out.stderr else "node --check failed")
        print("\n".join(out.stderr.strip().splitlines()[:6]))
    return problems


if __name__ == "__main__":
    failed = False
    for folder in sys.argv[1:] or ["game"]:
        failed |= bool(check(folder))
    sys.exit(1 if failed else 0)
