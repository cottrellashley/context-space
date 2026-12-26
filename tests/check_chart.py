"""Exercise the chart the atlas opens on: how it is drawn, the rule of time, the plates as doors, the pages of the plates,
and the addresses that worked before the atlas was split.
usage: python3 tests/check_chart.py <built folder> [width] [height] [mobile 0|1] [scheme light|dark]"""
import os, functools, http.server, json, socketserver, sys, threading, pathlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(sys.argv[1]).resolve()
W = int(sys.argv[2]) if len(sys.argv) > 2 else 1360; H = int(sys.argv[3]) if len(sys.argv) > 3 else 820
mobile = len(sys.argv) > 4 and sys.argv[4] == "1"
scheme = sys.argv[5] if len(sys.argv) > 5 else "light"
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
init = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures", "init_wilson.js")).read()
data = json.load(open(root / "data.json", encoding="utf-8"))
SP, PL = data["space"], data["plates"]
drawn = [p for p in PL if not p.get("planned")]
ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"]
num = {p["id"]: ROMAN[i] for i, p in enumerate(PL)}
part_plate = {r["id"]: r["plate"] for r in data["regions"]}
plate_of = {n["id"]: part_plate[n["region"]] for n in data["nodes"]}
base = f"http://127.0.0.1:{port}/index.html"
fails = 0
def check(name, ok, extra=""):
    global fails
    if not ok: fails += 1
    print(("PASS  " if ok else "FAIL  ") + name + (("  -> " + str(extra)) if extra != "" and not ok else ""))
def gate(r):
    if r.request.url.startswith(f"http://127.0.0.1:{port}/") or r.request.url.startswith("data:"): r.continue_()
    else: r.abort()
# names that are on the sheet and showing, as the ink of their letters
OVER = """(()=>{const vis=(e)=>{for(let n=e;n&&n.nodeType===1&&n.tagName!=='svg';n=n.parentNode){const c=getComputedStyle(n); if(c.display==='none'||+c.opacity<0.05) return false;} return true};
  const els=[...document.querySelectorAll('.space-map .part-name, .space-map .part-blurb, .space-map .sp-mark-t, .space-map .lab, .space-map .here-lab')].filter(vis); const t=els.map(e=>e.getBoundingClientRect()); const out=[];
  for(let i=0;i<t.length;i++) for(let j=i+1;j<t.length;j++){const a=t[i],b=t[j]; if(a.width&&b.width&&a.left<b.right-1&&a.right>b.left+1&&a.top+3<b.bottom-2&&a.bottom-2>b.top+3) out.push(els[i].textContent+' / '+els[j].textContent);} return out})()"""
with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": W, "height": H}, is_mobile=mobile, has_touch=mobile, color_scheme=scheme)
    page = ctx.new_page(); logs = []
    page.on("console", lambda m: m.type in ("error", "warning") and logs.append(f"[{m.type}] {m.text[:300]}"))
    page.on("pageerror", lambda e: logs.append("[pageerror] " + str(e)[:600]))
    page.route("**/*", gate)
    ev = page.evaluate; wait = page.wait_for_timeout
    n = lambda sel: ev("(s)=>document.querySelectorAll(s).length", sel)
    shown = lambda sel: ev("(s)=>[...document.querySelectorAll(s)].filter(e=>getComputedStyle(e).display!=='none').length", sel)
    settime = lambda v: ev("(v)=>{const r=document.querySelector('.when-in'); r.value=String(v); r.dispatchEvent(new Event('input',{bubbles:true}));}", v)
    clean = "[...document.querySelectorAll('*')].filter(e=>e.style&&e.style.viewTransitionName).length===0 && document.querySelectorAll('.vt-ghost').length===0"

    # --- the front page is the chart
    page.goto(base); wait(1300)
    keys0 = ev("Object.keys(localStorage).sort()")
    check("the front page is one chart", n(".home .space-map svg") == 1 and n(".home .plate") == 1 and ev("(document.querySelector('main h1')||{}).textContent") == "Theory Space")
    check("drawn with the plates' own marks", n(".space-map .stream") > 25 and n(".space-map .edge") == len(SP["edges"]) and n(".space-map .sp-shore") >= 1)
    check("two axes, each named", n(".space-map .sp-axis") == 1 and n(".space-map .sp-axis-head") == 2 and ev("[...document.querySelectorAll('.space-map .part-name')].map(e=>e.textContent)")[:2] == ["Complexity", "Scale"] and n(".space-map .sp-pow") == len(SP["ticks"]))
    names = ev("[...document.querySelectorAll('.space-map .part-name')].map(e=>e.textContent)")
    check("six levels are named up the complexity axis, and mathematics under the ground", names[2:] == ["Fields and particles", "Matter", "Molecules", "Life", "Minds", "Cultures", "Mathematics"], names)
    check("each plate is a disc with its numeral, in order", n(".space-map .node") == len(PL) and ev("[...document.querySelectorAll('.space-map .sp-num')].map(e=>e.textContent).join(',')") == ",".join(ROMAN[:len(PL)]))
    check("plates not yet drawn are dashed, and still open", n(".space-map .node.planned") == len(PL) - len(drawn) and n(".space-map .node[role=link]") == len(PL))
    check("the rock and the brain stand at the same size, the brain higher", ev("(()=>{const f=(t)=>[...document.querySelectorAll('.sp-mark')].find(g=>g.textContent===t).querySelector('circle'); return f('a rock').getAttribute('cx')===f('a brain').getAttribute('cx') && +f('a brain').getAttribute('cy') < +f('a rock').getAttribute('cy')})()"))
    check("no name is set over another", ev(OVER) == [], ev(OVER))
    check("the plates are listed in words, and the routes", n(".plates-list li") == len(PL) and n(".plates-list a.space-pl") == len(PL) and n(".ways li") == len(data["routes"]))

    # --- the rule of time
    RG = SP["ranges"]
    check("the rule of time has a stop for each stretch and stands at the whole", ev("+document.querySelector('.when-in').max") == len(RG) - 1 and ev("+document.querySelector('.when-in').value") == SP["start"] and ev("document.querySelector('.when-name').textContent") == RG[SP["start"]]["name"])
    check("every stretch hangs from one end", [r["side"] for r in RG] == ["first"] * SP["start"] + ["all"] + ["last"] * (len(RG) - SP["start"] - 1))
    widths, tops, marks, over, said = [], [], [], [], True
    for i, r in enumerate(RG):
        settime(i); wait(650)
        widths.append(float(ev("document.querySelector('.space-map clipPath rect').getAttribute('width')"))); tops.append(float(ev("document.querySelector('.space-map clipPath rect').getAttribute('y')")))
        marks.append(shown(".space-map .sp-mark"))
        said = said and ev("document.querySelector('.when-name').textContent") == r["name"] and ev("document.querySelector('.chart-story').textContent").replace("\u2019", "'").startswith(r["name"] + ".")
        o = ev(OVER)
        if o: over.append((i, o))
    k = SP["start"]
    check("each stop names its stretch and tells its story", said)
    check("in the first stretches the mountain rises and the horizon moves out", widths[:k + 1] == sorted(widths[:k + 1]) and tops[:k + 1] == sorted(tops[:k + 1], reverse=True) and marks[:k + 1] == sorted(marks[:k + 1]), [widths, tops, marks])
    check("from the whole onward nothing is cut away", len(set(widths[k:])) == 1 and len(set(tops[k:])) == 1)
    check("at no stop is one name set over another", not over, over[:3])
    settime(0); wait(650)
    check("the first stop: only fields, as far as the horizon", shown(".space-map .sp-mark") == 0 and n(".space-map .sp-level.off") == 5 and ev("document.querySelector('.space-map .sp-far').getAttribute('d')") != "" and n(".space-map .node.quiet") == 0)
    check("mathematics is there at every date", ev("getComputedStyle([...document.querySelectorAll('.space-map .part-name')].pop()).opacity") == "1")
    settime(len(RG) - 1); wait(650)
    check("the last stop: the plates of physics stand back, and the page says why", n(".space-map .node.quiet") == len(PL) - 1 and "No plate is drawn" in ev("document.querySelector('.chart-story').textContent") and shown(".space-map .node") == len(PL))
    # by hand: a touch on the rule goes to the nearest stop; the keyboard steps it
    box = page.locator(".when-rule svg").bounding_box()
    at = lambda i: box["x"] + box["width"] * (7 + (i + 1) / (len(RG) + 1) * (300 - 14)) / 300
    page.mouse.click(at(2) + 3, box["y"] + box["height"] / 2); wait(650)
    check("a touch on the rule goes to the nearest stop", ev("+document.querySelector('.when-in').value") == 2 and ev("document.querySelector('.when-name').textContent") == RG[2]["name"], ev("document.querySelector('.when-in').value"))
    page.keyboard.press("ArrowRight"); wait(650)
    check("the arrow keys step it", ev("+document.querySelector('.when-in').value") == 3 and ev("document.querySelector('.when-name').textContent") == RG[3]["name"], ev("document.activeElement && document.activeElement.className"))
    page.mouse.move(at(1), box["y"] + box["height"] / 2); page.mouse.down(); page.mouse.move(at(6) + 2, box["y"] + box["height"] / 2, steps=6); page.mouse.up(); wait(650)
    check("it can be dragged", ev("+document.querySelector('.when-in').value") == 6, ev("document.querySelector('.when-in').value"))

    # --- narrow screens: the chart is wider than its window, as the plates are
    sw, cw = ev("document.querySelector('.space-map').scrollWidth"), ev("document.querySelector('.space-map').clientWidth")
    if sw > cw + 4:
        check("the miniature shows where the window is", ev("document.querySelector('.chart .plate-wrap').classList.contains('panned')") and ev("getComputedStyle(document.querySelector('.chart .plate-over')).display") != "none")
        if cw >= 380:
            check("the first view holds every plate", ev("""(()=>{const s=document.querySelector('.space-map').getBoundingClientRect(); return [...document.querySelectorAll('.space-map .node .disc')].every(e=>{const b=e.getBoundingClientRect(); return b.left>=s.left&&b.right<=s.right})})()"""))
        check("the rule of time stands above the chart", ev("getComputedStyle(document.querySelector('.when')).position") != "absolute")
    else:
        check("the whole chart is in view, with no miniature", not ev("document.querySelector('.chart .plate-wrap').classList.contains('panned')"))
        check("the rule of time lies over the sky, clear of the mountain", ev("""(()=>{const w=document.querySelector('.when').getBoundingClientRect(); const hit=[...document.querySelectorAll('.space-map .sp-shore, .space-map .stream, .space-map text, .space-map .disc')].filter(e=>{const c=getComputedStyle(e); if(c.display==='none') return false; const b=e.getBoundingClientRect(); return b.width&&b.left<w.right&&b.right>w.left&&b.top<w.bottom&&b.bottom>w.top&&!(e.classList.contains('sp-shore')||e.classList.contains('stream'))}); return getComputedStyle(document.querySelector('.when')).position==='absolute'&&hit.length===0})()"""))
    check("the page itself does not slide sideways", ev("document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1"))

    # --- a plate is a door
    first = drawn[0]
    ev("(id)=>document.querySelector(`.space-map .node[data-plate=\"${id}\"]`).dispatchEvent(new MouseEvent('click',{bubbles:true}))", first["id"]); wait(1200)
    check("picking a plate opens its own page", ev("location.hash") == "#plate-" + first["id"] and ev("(document.querySelector('main h1')||{}).textContent") == first["name"] and n(".pl-page .plate svg") == 1 and ev("window.scrollY") < 5, ev("location.hash"))
    check("the page has one map, and the chart in miniature with this plate marked", n("main .plate") == 1 and n(".pl-world svg .lc-n.here") == 1 and n(".pl-world svg .lc-n") == len(PL))
    check("its ideas are listed part by part", n(".pl-contents .part") == len([r for r in data["regions"] if r["plate"] == first["id"]]) and n(".pl-contents .part li") == len([x for x in plate_of.values() if x == first["id"]]))
    check("what is still to come is listed with its sources", n(".tocome li") == len(first.get("to_come", [])) and n(".tocome small a") > 0)
    check("nothing is left behind by the move", ev(clean))
    page.go_back(); wait(1200)
    check("back returns to the chart, at the stretch it was left on", ev("location.hash") in ("", "#map") and n(".home .space-map svg") == 1 and ev("+document.querySelector('.when-in').value") == 6 and ev(clean))
    last = drawn[-1]
    ev("(id)=>document.querySelector(`.space-map .node[data-plate=\"${id}\"]`).focus()", last["id"]); page.keyboard.press("Enter"); wait(1200)
    check("a plate opens from the keyboard", ev("location.hash") == "#plate-" + last["id"] and ev("(document.querySelector('main h1')||{}).textContent") == last["name"].replace("&", "&"))
    todo = next(p for p in PL if p.get("planned"))
    ev("(h)=>{location.hash=h}", "plate-" + todo["id"]); wait(1000)
    check("a plate not drawn yet says so and lists what it will hold", n("main .plate") == 0 and n(".pl-none") == 1 and n(".tocome li") == len(todo["to_come"]) and n(".pl-world svg .lc-n.here") == 1)
    ev("document.querySelector('.pl-world').click()"); wait(1200)
    check("the miniature leads back to the chart", n(".home .space-map svg") == 1 and ev("location.hash") == "#map")
    ev("document.querySelectorAll('.plates-list a.space-pl')[2].click()"); wait(1200)
    check("the list of plates opens a plate too", ev("location.hash") == "#plate-" + PL[2]["id"])
    ev("document.querySelector('.pl-ends a.next').click()"); wait(1200)
    check("a plate's page leads on to the next plate", ev("location.hash") == "#plate-" + PL[3]["id"] and ev("window.scrollY") < 5)
    page.keyboard.press("m"); wait(400)
    check("on a plate's page m brings its map into view, no sheet", n(".msheet") == 0)

    # --- the addresses that worked before
    for old, new, what in (("space", "map", ".home .space-map svg"), ("map--plate-fields", "plate-integral", ".pl-page .plate svg"), ("map--plate-geometry", "plate-geometry", ".pl-page .plate svg"), ("plate-fields", "plate-integral", ".pl-page .plate svg")):
        page.goto(base + "#" + old); page.reload(); wait(1200)
        check(f"the old address #{old} still opens, as #{new}", ev("location.hash") == "#" + new and n(what) == 1, ev("location.hash"))
    check("nothing was saved by looking", ev("Object.keys(localStorage).sort()") == keys0, [keys0, ev("Object.keys(localStorage).sort()")])

    # --- from a page: the small map has two levels, and the sheet leads on to the plate and to the chart
    page.goto(base + "#curvature"); page.reload(); wait(1500)
    check("the small map on a page shows the chart over the plate", n(".minimap .mm-world svg .lc-n.here") == 1 and n(".minimap .locator.main > svg .lc-n.here") == 1 and ev("(document.querySelector('.mm-zoom path').getAttribute('d')||'').length") > 20)
    check("the two lines open the plate's mark on the chart out into the plate", ev("""(()=>{const d=document.querySelector('.mm-zoom path').getAttribute('d').match(/-?[\\d.]+/g).map(Number); const z=document.querySelector('.mm-zoom').getBoundingClientRect(), k=z.width/document.querySelector('.mm-zoom').viewBox.baseVal.width;
      const dot=document.querySelector('.mm-world .lc-n.here').getBoundingClientRect(), loc=document.querySelector('.locator.main > svg').getBoundingClientRect();
      const x=z.left+d[0]*k, y=z.top+d[1]*k, lx=z.left+d[2]*k, ly=z.top+d[3]*k, rx=z.left+d[6]*k;
      return Math.abs(x-(dot.left+dot.width/2))<2 && Math.abs(y-(dot.top+dot.height/2))<2 && Math.abs(lx-loc.left)<2 && Math.abs(ly-loc.top)<2 && Math.abs(rx-loc.right)<2})()"""))
    check("the head names the plate, and links to its page", ev("document.querySelector('.l-pl').textContent") == "Geometry & topology" and ev("document.querySelector('.l-pl').getAttribute('href')") == "#plate-geometry" and ev("document.querySelector('.l-where .code').textContent").startswith(num["geometry"] + "."))
    page.keyboard.press("m"); wait(900)
    check("the sheet has a tab for each drawn plate", n(".msheet-plates button") == len(drawn) and ev("document.querySelector('.msheet-plates button[aria-pressed=true]').dataset.plate") == "geometry")
    check("and ways out to the plate's page and to the chart", n(".msheet a[href=\"#plate-geometry\"]") == 1 and n(".msheet a[href=\"#map\"]") == 1)
    ev("document.querySelector('.msheet-plates button[data-plate=\"flow\"]').click()"); wait(500)
    check("turning to another plate in the sheet draws that plate", n(".msheet .plate .node") == len([x for x in plate_of.values() if x == "flow"]) and n(".msheet a[href=\"#plate-flow\"]") == 1)
    ev("document.querySelector('.msheet a[href=\"#map\"]').click()"); wait(1200)
    check("the chart opens with the sheet put away", ev("location.hash") == "#map" and n(".msheet") == 0 and n(".home .space-map svg") == 1)
    check("the plate last read is marked on it", n(".space-map .node.here") == 1 and ev("document.querySelector('.space-map .node.here').dataset.plate") == "geometry" and ev("document.querySelector('.space-map .here-lab').textContent") == "You left off here" and ev(OVER) == [], ev(OVER))
    ev("document.querySelector('.space-map .node.here').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); wait(1200)
    check("and on that plate, the page last read", ev("document.querySelector('.pl-page .node.here')?.dataset.id") == "curvature" and ev("document.querySelector('.pl-page .here-lab').textContent") == "You left off here")
    ev("document.querySelector('.pl-page .plate .node[data-id=\"curvature\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); wait(1300)
    check("a point on a plate opens its page", ev("location.hash") == "#curvature" and ev(clean))

    # --- a reader with a history
    page2 = ctx.new_page(); page2.on("pageerror", lambda e: logs.append("[pageerror] " + str(e)[:600])); page2.route("**/*", gate)
    page2.add_init_script("if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');" + init + "}")
    page2.goto(base + "#space"); page2.wait_for_timeout(1500)
    here = page2.evaluate("JSON.parse(localStorage.getItem('ts.progress.v1')).last")
    check("saved progress shows on the chart: the plate left off on", page2.evaluate("document.querySelectorAll('.space-map .node.here').length") == 1 and page2.evaluate("document.querySelector('.space-map .node.here').dataset.plate") == plate_of[here], [here, plate_of.get(here)])
    check("and in the list of plates: what has been read", "0 opened" not in page2.evaluate("document.querySelector('.plates-list li').textContent"))
    check("the route being followed is named with its plates", page2.evaluate("[...document.querySelectorAll('.ways li')].filter(li=>li.textContent.includes('You are on this route')).length") == 1)
    check("no console errors", not logs, logs[:6])
    b.close()
print(("ALL PASS" if not fails else f"{fails} FAILED") + f"  ({W}x{H}{' mobile' if mobile else ''}, {scheme})")
srv.shutdown()
