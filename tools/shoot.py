"""Render a built folder (or a single html file) headlessly and save screenshots.
usage: python3 tools/shoot.py <built folder or index.html> <outdir> <spec.json>
spec: [{"name", "hash", "w", "h", "dpr", "scheme": "light|dark", "mobile": bool, "full": bool,
        "scroll": px | "sel:<css>", "wait": ms, "clip_sel": css, "eval": js, "init": js, "wait2": ms, "motion": "reduce"}]
The folder is served from a local port; every request to any other host is refused.
"""
import functools, http.server, json, os, socketserver, sys, threading, pathlib
from playwright.sync_api import sync_playwright

target, outdir, spec = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
os.makedirs(outdir, exist_ok=True)
tp = pathlib.Path(target).resolve()
root, page_name = (tp, "index.html") if tp.is_dir() else (tp.parent, tp.name)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{port}/{page_name}"

def handle(route):
    url = route.request.url
    if url.startswith(f"http://127.0.0.1:{port}/") or url.startswith("data:"):
        return route.continue_()
    return route.abort()

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for s in spec:
        ctx = browser.new_context(viewport={"width": s.get("w", 1280), "height": s.get("h", 800)},
                                  device_scale_factor=s.get("dpr", 1), color_scheme=s.get("scheme", "light"),
                                  is_mobile=s.get("mobile", False), has_touch=s.get("mobile", False),
                                  reduced_motion=s.get("motion", "no-preference"))
        page = ctx.new_page()
        logs = []
        page.on("console", lambda m: m.type in ("error", "warning") and logs.append(f"[{m.type}] {m.text[:300]}"))
        page.on("pageerror", lambda e: logs.append("[pageerror] " + str(e)[:600]))
        page.on("requestfailed", lambda r: (not r.url.startswith("data:")) and logs.append("[failed] " + r.url[:120]))
        page.route("**/*", handle)
        if s.get("init"):
            page.add_init_script(s["init"])
        page.goto(base + ("#" + s["hash"] if s.get("hash") else ""))
        page.wait_for_timeout(s.get("wait", 900))
        if s.get("eval"):
            try:
                r = page.evaluate(s["eval"])
                if r is not None: print(s["name"], "eval ->", json.dumps(r)[:4000])
            except Exception as e:
                print(s["name"], "eval failed", str(e)[:400])
            page.wait_for_timeout(s.get("wait2", 400))
        sc = s.get("scroll")
        if isinstance(sc, (int, float)):
            page.evaluate(f"window.scrollTo(0,{sc})"); page.wait_for_timeout(450)
        elif isinstance(sc, str) and sc.startswith("sel:"):
            page.evaluate("(q)=>{const e=document.querySelector(q); if(e){e.scrollIntoView({block:'start'}); window.scrollBy(0,-70)}}", sc[4:]); page.wait_for_timeout(s.get("wait2", 600))
        path = os.path.join(outdir, s["name"] + ".png")
        if s.get("clip_sel"):
            el = page.query_selector(s["clip_sel"])
            if el: el.screenshot(path=path)
            else: print(s["name"], "clip_sel not found")
        else:
            page.screenshot(path=path, full_page=bool(s.get("full")))
        dims = page.evaluate("()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,sh:document.documentElement.scrollHeight})")
        print(s["name"], dims, ("| " + " || ".join(logs[:8])) if logs else "")
        ctx.close()
    browser.close()
srv.shutdown()
