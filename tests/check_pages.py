"""Visit every view of a built folder at several widths; report console errors, sideways overflow and stray punctuation.
usage: python3 tests/check_pages.py <built folder> [widths,comma] [scheme]"""
import functools, http.server, json, socketserver, sys, threading, pathlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(sys.argv[1]).resolve()
widths = [int(x) for x in (sys.argv[2] if len(sys.argv) > 2 else "320,390,768,1024,1360").split(",")]
scheme = sys.argv[3] if len(sys.argv) > 3 else "light"
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
data = json.load(open(root / "data.json", encoding="utf-8"))
views = ["map"] + ["plate-" + p["id"] for p in data["plates"]] + ["space", "map--plate-fields", "library", "books", "studies"] + [n["id"] for n in data["nodes"]]
CHECK = """()=>{
  const W = document.documentElement.clientWidth, out = {over: document.documentElement.scrollWidth - W, wide: [], stray: 0, strayEx: []};
  document.querySelectorAll('main *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width > 0 && r.right > W + 1) { let p = e.parentElement, clipped = false; while (p && p !== document.body) { const cs = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) { clipped = true; break; } p = p.parentElement; } if (!clipped && out.wide.length < 4) out.wide.push([e.tagName + '.' + String(e.className && e.className.baseVal !== undefined ? 'svg' : e.className).slice(0, 30), Math.round(r.right), (e.textContent || '').slice(0, 40)]); } });
  // punctuation that starts a line right after a formula
  document.querySelectorAll('main .katex').forEach(k => { if (k.closest('.katex-display')) return; let u = k; while (u.parentElement && u.parentElement.tagName === 'SPAN' && !u.parentElement.className && u.parentElement.childNodes.length === 1) u = u.parentElement; const n = u.nextSibling; if (n && n.nodeType === 3 && /^[.,;:!?)\\]]/.test(n.nodeValue) && !u.parentElement.classList.contains('nowrap')) { out.stray++; if (out.strayEx.length < 3) out.strayEx.push(k.textContent.slice(0, 30) + ' | ' + n.nodeValue.slice(0, 12)); } });
  return out; }"""
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for w in widths:
        ctx = browser.new_context(viewport={"width": w, "height": 900}, color_scheme=scheme, is_mobile=w < 600, has_touch=w < 600)
        page = ctx.new_page()
        logs = []
        page.on("console", lambda m: m.type == "error" and logs.append(m.text[:200]))
        page.on("pageerror", lambda e: logs.append("pageerror " + str(e)[:300]))
        page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(f"http://127.0.0.1:{port}/") or r.request.url.startswith("data:") else r.abort())
        page.goto(f"http://127.0.0.1:{port}/index.html"); page.wait_for_timeout(900)
        bad = 0
        for v in views:
            page.evaluate("(h)=>{location.hash=h}", v); page.wait_for_timeout(450)
            page.evaluate("()=>window.scrollTo(0, document.body.scrollHeight)"); page.wait_for_timeout(250)
            r = page.evaluate(CHECK)
            if r["over"] > 1 or r["wide"] or r["stray"] or logs:
                bad += 1
                print(w, v, "over", r["over"], r["wide"], "stray", r["stray"], r["strayEx"], logs[:3])
            logs.clear()
        print(f"width {w}: {len(views)} views, {bad} with findings")
        ctx.close()
    browser.close()
srv.shutdown()
