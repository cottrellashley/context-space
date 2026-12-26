"""Exercise the wayfinding: locator, route line, map sheet, bar, keys. Prints PASS/FAIL per check.
usage: python3 tests/check_wayfinding.py <built folder> [width] [height] [mobile 0|1] [motion reduce|no-preference]"""
import functools, http.server, json, os, socketserver, sys, threading, pathlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(sys.argv[1]).resolve()
W = int(sys.argv[2]) if len(sys.argv) > 2 else 1360; H = int(sys.argv[3]) if len(sys.argv) > 3 else 820
mobile = len(sys.argv) > 4 and sys.argv[4] == "1"
motion = sys.argv[5] if len(sys.argv) > 5 else "no-preference"
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
init = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "init_wilson.js")).read()
fails = 0
def check(name, ok, extra=""):
    global fails
    if not ok: fails += 1
    print(("PASS  " if ok else "FAIL  ") + name + (("  -> " + str(extra)) if extra != "" and not ok else ""))
with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": W, "height": H}, is_mobile=mobile, has_touch=mobile, reduced_motion=motion)
    page = ctx.new_page(); logs = []
    page.on("console", lambda m: m.type in ("error", "warning") and logs.append(f"[{m.type}] {m.text[:300]}"))
    page.on("pageerror", lambda e: logs.append("[pageerror] " + str(e)[:600]))
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(f"http://127.0.0.1:{port}/") or r.request.url.startswith("data:") else r.abort())
    page.add_init_script("if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');" + init + "}")
    ev = page.evaluate; wait = page.wait_for_timeout
    page.goto(f"http://127.0.0.1:{port}/index.html#fixed-points"); wait(1200)
    wide = W >= 1180
    # --- the head of a page
    check("locator is on the page", ev("!!document.querySelector('.locator.main > svg')"))
    check("locator sits in the rail on a wide screen, in the head otherwise", ev("!!document.querySelector('.rail .locator.main')") == wide and ev("!!document.querySelector('.l-top .locator.main')") == (not wide))
    check("one here mark, on the right point", ev("document.querySelectorAll('.locator.main > svg .lc-n.here').length") == 1)
    check("arrows in and out are drawn (one in and two out on this plate)", ev("document.querySelectorAll('.locator.main .lc-e.hot').length") == 3)
    check("what it leans on from another plate is named with the plate", "on Plate III, Renormalization" in ev("document.querySelector('.l-links').textContent"))
    check("the small map has two levels: the chart with this plate marked, over the plate", ev("document.querySelectorAll('.minimap .mm-world svg .lc-n.here').length") == 1 and ev("document.querySelectorAll('.minimap .mm-world svg .lc-n').length") == 7 and ev("(document.querySelector('.mm-zoom path').getAttribute('d')||'').length") > 20)
    check("the chart in the small map leads to the front page", ev("document.querySelector('.mm-world').getAttribute('href')") == "#map")
    check("locator marks have a size", ev("+document.querySelector('.locator.main .lc-n.here').getAttribute('r')") > 5)
    check("route line names the route and the stop", ev("document.querySelector('.l-head .rline-k').textContent.replace(/\\s+/g,' ')") == "Wilson’s waystop 7 of 13", ev("document.querySelector('.l-head .rline-k').textContent"))
    check("thirteen stops, one current", ev("document.querySelectorAll('.l-head .rline-stops li').length") == 13 and ev("document.querySelectorAll('.l-head .rline-stops [aria-current=step]').length") == 1)
    check("before and next are named", ev("[...document.querySelectorAll('.l-head .rline-ends a span')].map(e=>e.textContent).join('|')") == "Block spins|Power counting")
    check("where-line names the plate and the part", ev("document.querySelector('.l-pl').textContent") == "The flow" and ev("document.querySelector('.l-part').textContent") == "Wilson’s picture" and ev("document.querySelector('.l-where .code').textContent") == "IV.3", ev("document.querySelector('.l-where').textContent"))
    # --- change route in place
    y0 = ev("scrollY")
    ev("document.querySelector('.l-head .rline-also .in-btn').click()"); wait(250)
    check("switching route changes the line, not the page", ev("document.querySelector('.l-head .rline-k b').textContent") == "Straight to renormalization" and ev("location.hash") == "#fixed-points" and ev("scrollY") == y0, ev("document.querySelector('.l-head .rline-k').textContent"))
    check("the choice is stored", ev("JSON.parse(localStorage.getItem('ts.progress.v1')).route") == "straight")
    check("the foot follows the new route", "Straight to renormalization" in ev("document.querySelector('.onward .rline-k').textContent"))
    check("last stop of that route: no next link, says so", ev("!document.querySelector('.onward-next')") and "last stop" in ev("document.querySelector('.onward-done').textContent"))
    ev("[...document.querySelectorAll('.l-head .rline-also .in-btn')].find(a=>a.textContent.includes('Wilson')).click()"); wait(250)
    check("and back again", ev("document.querySelector('.l-head .rline-k b').textContent") == "Wilson’s way" and ev("!!document.querySelector('.onward-next')"))
    # --- the sheet
    ev("document.querySelector('.locator.main').click()"); wait(700)
    check("the locator opens the map", ev("!!document.querySelector('.msheet [role=dialog]')"))
    check("you are here is marked on it", ev("document.querySelector('.msheet .node.here')?.dataset.id") == "fixed-points" and ev("document.querySelector('.msheet .here-lab').textContent") == "You are here")
    check("the here point is on screen", ev("(()=>{const b=document.querySelector('.msheet .node.here .disc').getBoundingClientRect();return b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight})()"))
    check("the page behind does not scroll", ev("getComputedStyle(document.documentElement).overflow") == "hidden")
    check("the followed route is drawn where it crosses this plate", ev("document.querySelectorAll('.msheet .route-stop').length") == 5 and "You are following it" in ev("document.querySelector('.msheet-route').textContent") and "five on this plate" in ev("document.querySelector('.msheet-route').textContent"), ev("document.querySelector('.msheet-route').textContent"))
    check("focus is inside the sheet", ev("document.querySelector('.msheet').contains(document.activeElement)"))
    panned = ev("document.querySelector('.msheet .plate-wrap').classList.contains('panned')")
    check("navigator shows exactly when the map is larger than its window", panned == ev("(()=>{const p=document.querySelector('.msheet .plate');return p.scrollWidth>p.clientWidth+2||p.scrollHeight>p.clientHeight+2})()"))
    if panned:
        pos = "(()=>{const p=document.querySelector('.msheet .plate');return p.scrollLeft+','+p.scrollTop})()"
        x0 = ev(pos)
        box = page.locator(".msheet .plate-nav").bounding_box()
        page.mouse.click(box["x"] + 12, box["y"] + 10); wait(200)
        x1 = ev(pos)
        page.mouse.click(box["x"] + box["width"] - 12, box["y"] + box["height"] - 10); wait(200)
        check("touching the navigator moves the map", ev(pos) != x1 or x1 != x0)
    # draw another route and follow it from here
    ev("[...document.querySelectorAll('.msheet .routes-pick button')].find(b=>b.dataset.r==='all-flow').click()"); wait(200)
    check("another route can be drawn", ev("document.querySelectorAll('.msheet .route-stop').length") == 5 and ev("!!document.querySelector('.msheet-route .link-btn')"))
    ev("document.querySelector('.msheet-route .link-btn').click()"); wait(700)
    check("follow it from here: sheet closes, the line changes, same page", ev("!document.querySelector('.msheet')") and ev("document.querySelector('.l-head .rline-k b').textContent") == "The flow, in order" and ev("location.hash") == "#fixed-points")
    check("page scrolls again", ev("getComputedStyle(document.documentElement).overflow") != "hidden")
    ev("[...document.querySelectorAll('.l-head .rline-also .in-btn')].find(a=>a.textContent.includes('Wilson')).click()"); wait(200)
    # keys
    page.keyboard.press("m"); wait(700)
    check("m opens the map", ev("!!document.querySelector('.msheet')"))
    page.keyboard.press("]"); wait(300)
    check("] does nothing while the map is open", ev("location.hash") == "#fixed-points")
    for _ in range(40): page.keyboard.press("Tab")
    check("Tab stays inside the sheet", ev("document.querySelector('.msheet').contains(document.activeElement)"))
    page.keyboard.press("Escape"); wait(700)
    check("Esc closes it", ev("!document.querySelector('.msheet')"))
    # pick the page being read: just closes
    page.keyboard.press("m"); wait(700)
    ev("document.querySelector('.msheet .node.here').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); wait(700)
    check("picking the page being read closes the map and stays", ev("!document.querySelector('.msheet')") and ev("location.hash") == "#fixed-points")
    # pick another
    ev("document.querySelector('.nav a[data-nav=map]').click()"); wait(700)
    check("Map in the bar opens it too", ev("!!document.querySelector('.msheet')"))
    ev("document.querySelector('.msheet .node[data-id=\"eft\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); wait(1100)
    check("picking an idea goes there, at the top", ev("location.hash") == "#eft" and ev("!document.querySelector('.msheet')") and ev("scrollY") == 0 and ev("document.querySelector('h1').textContent").startswith("Effective"))
    check("no names or stand-ins left behind", ev("[...document.querySelectorAll('*')].filter(e=>e.style&&e.style.viewTransitionName).length") == 0 and ev("document.querySelectorAll('.vt-ghost').length") == 0)
    # bar while reading
    ev("window.scrollTo(0, 1800)"); wait(500)
    check("bar names the page once the title is gone", ev("document.getElementById('bar').classList.contains('scrolled')") and ev("getComputedStyle(document.getElementById('here')).visibility") == "visible" and "Effective field theory" in ev("document.getElementById('here').textContent"))
    if W <= 760:
        check("phone: the miniature docks in the bar, the other links step aside", ev("getComputedStyle(document.querySelector('.nav-map')).display") != "none" and ev("getComputedStyle(document.querySelector('.nav a[data-nav=library]')).display") == "none")
    ev("document.getElementById('here').click()"); wait(700)
    check("the title in the bar opens the map", ev("!!document.querySelector('.msheet')"))
    page.keyboard.press("Escape"); wait(600)
    check("closing keeps the reading position", abs(ev("scrollY") - 1800) < 3, ev("scrollY"))
    ev("window.scrollTo(0, 0)"); wait(400)
    if W <= 760:
        check("phone: at the top the links are back", ev("getComputedStyle(document.querySelector('.nav a[data-nav=library]')).display") != "none" and ev("getComputedStyle(document.querySelector('.nav-map')).display") == "none")
    # foot of the page
    check("the foot offers the next stop on the route", ev("document.querySelector('.onward-next b').textContent") == "The idea of renormalization" and "stop 10 of 13" in ev("document.querySelector('.onward-next small').textContent"))
    ev("document.querySelector('.feel .btn').click()"); wait(250)
    check("marking it understood still works and redraws the foot", ev("document.querySelector('.feel .btn').getAttribute('aria-pressed')") == "true" and ev("JSON.parse(localStorage.getItem('ts.progress.v1')).nodes.eft.status") == "got" and ev("!!document.querySelector('.onward-next')"))
    ev("document.querySelector('.onward-next').click()"); wait(1100)
    check("next goes on along the route", ev("location.hash") == "#renormalization-idea" and ev("scrollY") == 0)
    page.keyboard.press("["); wait(1000)
    check("[ goes back along the route", ev("location.hash") == "#eft")
    # off the route
    ev("location.hash='counterterms'"); wait(1000)
    check("a page off the route says so and falls back to reading order", "not a stop on Wilson’s way" in ev("document.querySelector('.rline-also').textContent") and ev("document.querySelector('.l-head .rline-k b').textContent") == "Renormalization, in order")
    # library: the sheet marks where you left off
    ev("location.hash='library'"); wait(900)
    page.keyboard.press("m"); wait(700)
    check("from the library the map marks where you left off", ev("document.querySelector('.msheet .here-lab')?.textContent") == "You left off here" and ev("document.querySelector('.msheet .node.here')?.dataset.id") == "counterterms")
    ev("document.querySelector('.msheet-front[href=\"#map\"]').click()"); wait(1000)
    check("the link to the whole atlas leaves the sheet for the front page", ev("location.hash") == "#map" and ev("!document.querySelector('.msheet')") and ev("!!document.querySelector('.home')"))
    check("the chart marks the plate you left off on", ev("document.querySelector('.home .node.here')?.dataset.plate") == "renormalization")
    page.keyboard.press("m"); wait(500)
    check("on the front page m brings the chart into view, no sheet", ev("!document.querySelector('.msheet')") and ev("(()=>{const b=document.querySelector('.home .chart').getBoundingClientRect();return b.top<innerHeight&&b.bottom>0})()"))
    # chart -> plate -> lesson
    ev("document.querySelector('.home .space-map .node[data-plate=\"flow\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); wait(1200)
    check("a plate on the chart opens its page, with the route drawn on it", ev("location.hash") == "#plate-flow" and ev("document.querySelectorAll('.pl-page .route-stop').length") == 5 and ev("document.querySelector('.pl-page .routes-pick button[aria-pressed=true]')?.dataset.r") == "wilson")
    check("the route is written out with its stops on other plates marked", ev("document.querySelectorAll('.pl-route .route-stops li').length") == 13 and ev("document.querySelectorAll('.pl-route .stop-pl').length") == 8, ev("document.querySelectorAll('.pl-route .stop-pl').length"))
    ev("document.querySelector('.pl-page .plate .node[data-id=\"wilson\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); wait(1200)
    check("a point on the plate opens its page", ev("location.hash") == "#wilson" and ev("document.querySelector('.l-pl').textContent") == "The flow")
    check("nothing left behind after the moves", ev("[...document.querySelectorAll('*')].filter(e=>e.style&&e.style.viewTransitionName).length") == 0 and ev("document.querySelectorAll('.vt-ghost').length") == 0 and ev("document.querySelectorAll('.map-tip').length") == 0, ev("document.querySelectorAll('.map-tip').length"))
    check("no console errors", not logs, " || ".join(logs[:6]))
    print(f"{'ALL PASS' if not fails else str(fails) + ' FAILED'}  ({W}x{H}{' mobile' if mobile else ''}, motion {motion})")
    b.close()
srv.shutdown()
