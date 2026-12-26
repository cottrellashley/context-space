// The page: what is looked at, what a hand does to it, and one frame after another.
import { makeCamera, clamp, mix, step } from "./camera.js";
import { makeClock, LAST } from "./clock.js";
import { makeField } from "./field.js";
import { makeInk } from "./ink.js";
import { makeString } from "./string.js";
import { makeWorld } from "./world.js";

const $ = (id) => document.getElementById(id), root = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)");
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const [D, picture] = await Promise.all([fetch("data/space.json").then((r) => r.json()), load("data/earth.png"), document.fonts.load('16px "TS Small"').catch(() => 0), document.fonts.load('16px "TS Caps"').catch(() => 0), document.fonts.load('italic 16px "TS Small"').catch(() => 0), document.fonts.load('30px "TS Display"').catch(() => 0)]);

const cam = makeCamera(), clock = makeClock(D.ago), ink = makeInk($("ink"), D), string = makeString();
let field = null; try { field = makeField($("field"), picture); } catch (e) { console.error(e); } if (!field) $("field").hidden = true;
const S = { cam, clock, string, sec: 0, still: false, lit: new Set(), over: null, idea: null, path: null, journey: 0, pinching: false, world: null, inMaths: false, u: null, rows: 12, pick: null, quiet: [] };
let K, W, H, dpr, hues, run = 0, pick = null, tie = { reach: [0, 0, 60], charges: [], on: 0 }, seen = { hits: [], room: [] }, finger = { x: 0, y: 0, g: 0, to: 0 }, homeAt = { x: 0, y: 0 };

// ---------------------------------------------------------------- the page and its colours
const hex = (s) => { const n = parseInt(s.trim().slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
function recolour() { K = ink.inks(); const v = (n) => hex(getComputedStyle(root).getPropertyValue("--" + n)); hues = { cPaper: v("paper"), cInk: v("ink"), cLine: v("line"), cMaths: v("maths"), cMathsWash: v("t-flat"), cHi: v("hi"), cSea: v("g-sea"), cLand: v("g-land"), cBare: v("g-bare"), cWarm: v("g-warm"), cMatter: v("t-matter") }; }
function measure() {
  const w0 = S.world, k = w0 ? cam.k : 1; W = innerWidth; H = innerHeight; dpr = Math.min(W * H > 1.6e6 ? 1.5 : 2, devicePixelRatio || 1); const desk = W >= 900 && H >= 560, wide = W / H > 1.02;
  if (!w0 || w0.wide !== wide) { D.maps = structuredClone(D.maps0 || (D.maps0 = structuredClone(D.maps))); S.world = makeWorld(D, wide); }
  const w = S.world; cam.w = W; cam.h = H; ink.size(W, H, dpr); if (field) field.size(W, H, dpr);
  S.u = desk ? { text: 14.5, small: 13.5, caps: 14.5, big: 25, head: 24, lean: 9, wide: true } : { text: 13, small: 11.5, caps: 12, big: 20, head: 22, lean: 0.6, wide: false };
  S.u.bar = desk ? 52 : 44;
  if (W < 350) Object.assign(S.u, { small: 10.5, caps: 11, text: 12.5, big: 18 });
  const left = desk ? 292 : S.u.small + S.u.big + 14, right = desk ? 60 + S.u.lean * 9 : 12, top = desk ? 54 : 46, low = desk ? 72 : wide ? 60 : S.u.small + S.u.big + 92, rows = clamp((H - top - low) * 0.024, 10, 16.5);
  cam.home = Math.min((W - left - right) / w.W, (H - top - low - S.u.head - rows * 9) / w.H); S.rows = rows;
  const cw = w.W * cam.home, x0 = left + Math.max(0, (W - left - right - cw) / 2), all = rows * 9 + S.u.head + w.H * cam.home, y0 = top + rows * 9 + S.u.head + Math.max(0, (H - top - low - all) * (desk ? 0.5 : 0.35));
  homeAt = { x: (W / 2 - x0) / cam.home, y: (H / 2 - y0) / cam.home, s: cam.home };
  cam.least = Math.min(W * 0.96 / (w.maths.r - w.maths.l), H * 0.86 / (w.maths.b + 70)); cam.most = cam.home * 90;
  if (!w0 || Math.abs(k - 1) < 0.02) Object.assign(cam, homeAt); else cam.s = cam.home * k;
}

// ---------------------------------------------------------------- going somewhere
const go = (to, o) => { cam.fly(to, { still: S.still, ...o }); };
const home = () => { S.idea = null; choose(null); go(homeAt); tell(); };
const toThing = (th) => { const s = Math.min(W * 0.52, H * 0.36) / th.s * (th.globe ? 1.25 : 1); go({ x: th.x, y: th.y + H * (th.globe ? 0.05 : 0.10) / s, s: Math.min(s, cam.most) }); };
const toBox = (x, y, w, h, o) => { const s = Math.min(W * 0.88 / w, H * 0.60 / h); go({ x, y: y + H * 0.05 / s, s: clamp(s, cam.least, cam.most) }, o); };
const toGround = () => { const m = S.world.maths; choose(null); S.idea = null; go({ x: (m.l + m.r) / 2, y: (m.b - 60) / 2, s: cam.least }); };
const toMap = (id) => { const m = S.world.maps.find((q) => q.id === id); choose(null); S.idea = null; const s = Math.min(W * 0.86 / m.w, H * 0.62 / m.h), z = Math.max(s, (S.u.wide ? 0.9 : 0.82) / m.s), wide = z > s * 1.05; go({ x: wide ? m.x - m.w / 2 + W * 0.40 / z : m.x, y: m.y + H * 0.02 / z, s: z }); at = "map-" + id; tell(); };
const toString = () => { const z = S.world.string; choose(null); S.idea = null; go({ x: (z.ax + z.bx) / 2, y: z.y + H * 0.02 / cam.s * 0, s: W * (S.u.wide ? 0.56 : 0.80) / (z.bx - z.ax) }); at = "string"; tell(); };
function toViolin() {       // the line goes ahead, and the page follows it
  choose(null); S.idea = null; at = "violin"; S.journey = 0.001; tell(); const t0 = S.sec, th = S.world.violin; clock.play = 0; clock.to = 0; go({ x: th.x - th.s * 0.02, y: th.y + H * 0.04 / (H * 0.62 / th.s / 1.0), s: Math.min(H * 0.62, W * 0.9) / th.s }, { rho: 1.5, most: 5200 }); S.trip = { t0, long: S.still ? 0.01 : 2.6 };
}

// ---------------------------------------------------------------- what is chosen, and what it is tied to
function choose(f, th) {
  pick = S.pick = f ? { field: f, th } : null; S.lit = new Set(); tie.on = 0; if (!f) return; const t = clock.t, ties = [];
  for (const [k, n] of Object.entries(D.ties)) { const [a, b] = k.split(" "); if (a === f || b === f) ties.push([a === f ? b : a, n]); }
  const spot = (g) => S.world.find(S.world.main[g]), live = ties.filter(([g]) => spot(g) && S.world.here(t, spot(g)) > 0.5).sort((a, b) => b[1] - a[1]).slice(0, 12), sum = live.reduce((a, q) => a + q[1], 0), k = Math.min(1, 34 / sum);
  pick.ties = live.map(([g, n]) => [g, n, Math.max(1, Math.round(n * k))]); S.lit = new Set([f, ...live.map((q) => q[0])]); tie.on = 1; tie.reach[0] = 0; tie.from = th;
}
let at = "home", said = "", now0 = "";
const and = (l) => (l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " and " + l[l.length - 1]);
function tell() {
  const say = $("say"), p = (s) => `<p>${s}</p>`; let h = "";
  const site = (hash, words) => `<a href="/#${hash}">${words}</a>`;
  if (S.idea) { const n = S.idea.node; h = `<h1>${n.title}</h1>` + p(n.short || "This one is not written yet.") + p((n.written ? site(n.id, "Read the lesson") : "") + `<button data-do="path">Light the way here</button>`); }
  else if (at === "string") h = `<h1>Waves</h1>` + p("Take hold of the line, pull it aside and let go.") + p(`<button data-do="violin">Follow it into music</button>` + site("plates--waves", "The plate"));
  else if (at === "violin") h = `<h1>The same line</h1>` + p("On a violin it is a string. Pluck it here.") + p(site("plates--harmony", "Harmony and counterpoint") + `<button data-do="string">Go back along it</button>`);
  else if (at.startsWith("map-")) h = `<h1>${at === "map-geometry" ? "Geometry and topology" : "Field theory"}</h1>` + p(`Each idea leans on the ones before it. Touch one.`);
  else if (at === "lap") h = `<h1>Mathematical physics</h1>` + p("The floor of physics, and the shore of mathematics. It is one place with two ways in.") + p(`<button data-do="string">Waves</button><button data-do="ground">All of mathematics</button>`);
  else if (at === "ground") h = `<h1>Mathematics</h1>` + p("The physical world touches only its upper edge.") + p(`<button data-do="lap">Where they meet</button>`);
  else if (at === "earth") { const t = clock.t; h = `<h1>${t < 0.5 ? "The Earth" : clock.when()}</h1>` + p(t < 0.5 ? "Scroll to take it back." : t < 2.62 ? "The same coasts, and no lights." : t < 2.97 ? "The land drifts together. The way it moved between two maps is a guess here." : t < 3.6 ? "The land lies close together." : t < 4.5 ? "Ice reaches far from the poles. How the land lay is a guess here." : t < 5.5 ? "Almost all sea." : t < 6.1 ? "Still hot, and struck by rocks." : "It is not there yet."); }
  else if (pick) { const f = D.fields[pick.field], l = (pick.ties || []).slice(0, 3).map((q) => D.fields[q[0]].name); h = `<h1>${f.name}</h1>` + p(f.say) + (l.length ? p(`Tied most to ${and(l)}.`) : "") + (at === "thing" ? "" : p(`<button data-do="in">Go in</button>`)); }
  else { const i = Math.round(clock.t), sh = D.sheets[i]; h = clock.play || cam.k > 1.6 ? "" : p(i ? sh.say : "Scroll for time. Pinch or press plus to go closer. Touch anything.") + (i ? p(`<button data-do="today">Back to today</button>`) : ""); }
  if (h !== said) { said = h; say.innerHTML = h; }
  const box = (e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; }; if (now0 !== said + W + H + $("mini").hidden) { now0 = said + W + H + $("mini").hidden; S.quiet = (h ? [box(say)] : []).concat($("mini").hidden ? [] : [box($("mini"))]); }
}
const acts = { violin: toViolin, string: toString, ground: () => { at = "ground"; toGround(); tell(); }, lap: toLap, today: () => clock.push(-LAST), in: () => { const th = pick.th; at = th.globe ? "earth" : "thing"; toThing(th); tell(); }, path: () => light(S.idea) };
function toLap() { const w = S.world, z = w.wide ? 1.45 : 1.14; choose(null); S.idea = null; at = "lap"; S.lit.add("lap"); go({ x: w.wide ? w.W * 0.42 : w.W / 2, y: w.H, s: cam.home * z }); tell(); }
function light(q) { const ids = new Set(), all = q.map.nodes, walk = (i) => { if (!all[i] || ids.has(i)) return; ids.add(i); all[i].needs.forEach(walk); }; walk(q.node.id); S.path = { map: q.map.id, ids }; }
$("say").addEventListener("click", (e) => { const b = e.target.closest("[data-do]"); if (b) acts[b.dataset.do](); });

// ---------------------------------------------------------------- the hand
function under(x, y) { let best = null, least = 1e9; for (const h of seen.hits) { if (x < h.x || x > h.x + h.w || y < h.y || y > h.y + h.h) continue; const d = Math.hypot(x - h.x - h.w / 2, (y - h.y - h.h / 2)) * (h.first ? 0.2 : h.plate ? 0.3 : 1) ; if (d < least) { least = d; best = h; } } return best; }
const sheetAt = (x, y) => { if (cam.k > 1.6) return null; const a = cam.X(0) - 40; if (x < a || x > cam.X(S.world.W) + 120) return null; const q = (S.world.touch || []).find((s) => y >= s.y && y < s.y + s.h); return q ? q.i : null; };
function touch(x, y) {
  const h = under(x, y); if (!h) { const i = sheetAt(x, y); if (i != null) { clock.play = 0; clock.to = i; return; } if (pick || S.idea) { choose(null); S.idea = null; if (at === "thing") at = "home"; tell(); } return; }
  if (h.idea) { S.idea = Object.assign(new String(h.idea.id), { node: h.idea, map: h.map }); ideaOn = h.idea.id; tell(); return; }
  if (h.plate) { if (h.plate === "geometry" || h.plate === "fieldtheory") toMap(h.plate); else location.href = "/#plates--" + h.plate; return; }
  if (h.waves) return toString(); if (h.lap) return toLap(); if (h.ground) return acts.ground(); if (h.string) return;
  if (h.on === "ground") { const p = S.world.ground.map((g) => [Math.hypot(g.x - h.th.x, g.y - h.th.y), g]).sort((a, b) => a[0] - b[0])[0][1]; if (p.id === "geometry") return toMap("geometry"); go({ x: h.th.x, y: h.th.y, s: Math.max(cam.s, cam.home * 2) }); return; }
  if (pick && pick.field === h.field && cam.k < 2.2) { pick.th = h.th; acts.in(); return; }
  S.idea = null; at = cam.k > 2.2 ? "thing" : "home"; choose(h.field, h.th || S.world.find(S.world.main[h.field])); if (h.th && h.th.globe && cam.k > 2.2) at = "earth"; tell();
}
let ideaOn = null;
const pad = $("hand"), down = new Map(); let grip = null, idle = 0;
const ruled = () => (S.inMaths && cam.k > 0.6) || cam.k < 0.8;                                      // ideas have no date, so there a finger only moves the page
const pull = (dy) => clock.push(dy * (0.0125 / (1 + Math.max(0, Math.log2(cam.k)) * 0.75)));          // the clock slows as one comes closer
pad.addEventListener("pointerdown", (e) => {
  if (e.button) return; clock.play = 0; down.set(e.pointerId, [e.clientX, e.clientY]); try { pad.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ }
  finger = { x: e.clientX, y: e.clientY, g: finger.g, to: 1 }; if (down.size === 2) { if (string.held) string.free(); const [a, b] = [...down.values()]; grip = { two: true, d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; S.pinching = true; cam.flight = null; return; }
  const h = under(e.clientX, e.clientY); grip = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: null, t: e.timeStamp, mouse: e.pointerType === "mouse", string: h && h.string };
  if (cam.flight) { cam.flight = null; grip.caught = true; }
});
pad.addEventListener("pointermove", (e) => {
  const x = e.clientX, y = e.clientY; if (e.pointerType === "mouse" || down.has(e.pointerId)) { finger.x = x; finger.y = y; finger.to = 1; }
  if (!down.has(e.pointerId)) { const h = under(x, y), i = h ? null : sheetAt(x, y); S.over = i === Math.round(clock.t) ? null : i; pad.style.cursor = h && h.string ? "grab" : h || S.over != null ? "pointer" : ""; return; }
  down.set(e.pointerId, [x, y]); if (!grip) return; idle = 0;
  if (grip.two) { if (down.size < 2) return; const [a, b] = [...down.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; cam.pan(mx - grip.x, my - grip.y); cam.zoom(d / grip.d, mx, my); grip.d = d; grip.x = mx; grip.y = my; return; }
  if (grip.string) { const [A, B] = grip.string, dx = B[0] - A[0], dy = B[1] - A[1], l2 = dx * dx + dy * dy, px = x - A[0], py = y - A[1]; string.pull((px * dx + py * dy) / l2, clamp((dx * py - dy * px) / l2, -0.12, 0.12)); grip.moved = "string"; return; }
  if (!grip.moved) { if (Math.hypot(x - grip.x0, y - grip.y0) < 7) return; const flat = Math.abs(x - grip.x0) > Math.abs(y - grip.y0); grip.moved = ruled() || (grip.mouse && cam.k > 1.15) ? "page" : flat && cam.k > 1.15 ? "side" : "time"; }
  const dx = x - grip.x, dy = y - grip.y; grip.x = x; grip.y = y; if (grip.moved === "page") cam.pan(dx, dy); else if (grip.moved === "side") cam.pan(dx, 0); else pull(dy);
});
function up(e) { if (!down.delete(e.pointerId)) return; finger.to = e.pointerType === "mouse" ? 1 : 0; const g = grip; if (down.size) { const [p] = [...down.values()]; grip = { x: p[0], y: p[1], x0: p[0], y0: p[1], moved: "none" }; return; } grip = null; S.pinching = false; if (string.held) { string.free(); return; } if (g && !g.two && !g.moved && !g.caught && e.type === "pointerup") touch(e.clientX, e.clientY); }
pad.addEventListener("pointerup", up); pad.addEventListener("pointercancel", up); pad.addEventListener("pointerleave", () => { finger.to = 0; S.over = null; });
pad.addEventListener("wheel", (e) => { e.preventDefault(); idle = 0; const k = e.deltaMode ? 24 : 1, dy = clamp(e.deltaY * k, -120, 120); clock.play = 0; if (e.ctrlKey || e.metaKey) { cam.zoom(Math.exp(-dy * 0.011), e.clientX, e.clientY); } else if (ruled()) cam.pan(-e.deltaX * k, -dy); else { if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && cam.k > 1.15) cam.pan(-e.deltaX * k, 0); else pull(dy * 0.62); } }, { passive: false });
for (const n of ["gesturestart", "gesturechange"]) document.addEventListener(n, (e) => e.preventDefault());
const closer = (f) => { const to = clamp(cam.s * f, cam.least, cam.most), u = f > 1 && pick && pick.th ? pick.th : null; go({ x: u ? mix(cam.x, u.x, 0.7) : cam.x, y: u ? mix(cam.y, u.y, 0.7) : cam.y, s: to }); if (f < 1 && Math.abs(to / cam.home - 1) < 0.5 && cam.s > cam.home) home(); if (f < 1 && cam.k <= 1.05) acts.ground(); };
pad.addEventListener("keydown", (e) => { const f = { ArrowUp: () => clock.push(1), ArrowDown: () => clock.push(-1), "+": () => closer(1.9), "=": () => closer(1.9), "-": () => closer(1 / 1.9), Escape: home, ArrowLeft: () => cam.pan(70, 0), ArrowRight: () => cam.pan(-70, 0) }[e.key]; if (f) { e.preventDefault(); clock.play = 0; f(); } });
$("in").onclick = () => closer(1.9); $("out").onclick = () => closer(1 / 1.9); $("home").onclick = $("mini").onclick = () => { at = "home"; home(); };
$("play").onclick = () => { if (clock.play) { clock.play = 0; return; } at = "home"; home(); clock.set(LAST); clock.play = 0.62; tell(); };
$("surface").onclick = () => { const s = K.dark ? "paper" : "board"; root.dataset.surface = s; try { localStorage.setItem("ts.surface.v1", s); } catch (e) { /* it lasts as long as the page */ } recolour(); };
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolour); addEventListener("resize", measure);
$("list").innerHTML = Object.entries(D.fields).map(([k, f]) => `<li><button data-field="${k}">${f.name}</button></li>`).join("");
$("list").addEventListener("click", (e) => { const f = e.target.dataset.field; if (!f) return; if (f === "mathematics" || f === "logic") return acts.ground(); at = "home"; choose(f, S.world.find(S.world.main[f])); tell(); });

// ---------------------------------------------------------------- one frame
function earthNow(e) {
  const t = clock.t, S1 = (a, b) => step(a, b, t), hot = S1(5.15, 5.95), sea = S1(4.35, 5.0), ice = S1(3.45, 3.95) * (1 - S1(4.15, 4.6));
  return { ...e, turn: (S.still ? 0.35 : S.sec * 0.055) + 0.2 + t * 1.3, state: [hot, clamp(clock.years() / 1.5e8, 0, 1), sea * 0.40 - 0.02 * S1(2, 3) * (1 - sea), mix(0.13 * (1 - S1(2.2, 3)), 0.66, ice)], state2: [1 - hot, S1(2.2, 3), 1 - S1(3.25, 3.7), 1 - S1(0.05, 0.9)] };
}
let last = 0, slow = 0, quiet = 0; const times = [];
function frame(now) {
  requestAnimationFrame(frame); const ms = Math.min(64, now - last || 16); last = now; S.still = still.matches; if (document.hidden) return;
  S.sec += S.still ? 0 : ms / 1000; idle += ms; const flew = cam.tick(ms); clock.tick(ms, cam.k < 1.4 && !grip && idle > 160); string.tick(ms);
  const w = S.world, k = cam.k; S.inMaths = cam.y > w.H * 1.02; if (S.trip) { S.journey = clamp((S.sec - S.trip.t0) / S.trip.long, 0.001, 1); if (S.still) S.journey = 1; } if (at !== "violin" && at !== "string") { S.trip = null; S.journey = 0; }
  // what the place is called follows from where one is, when nothing was chosen
  if (!flew && !cam.flight) { const e = w.earth, onEarth = Math.hypot(cam.x - e.x, cam.y - e.y) < e.s * 0.7 && e.s * cam.s > 130; if (onEarth) at = "earth"; else if (at === "earth") at = "home"; if (k < 0.7) at = "ground"; else if (at === "ground" && k > 0.8) at = "home"; if (k < 1.3 && ["thing", "string", "violin", "lap", "map-geometry", "map-fieldtheory"].includes(at) && !(at === "lap" && k > 1.08)) { at = "home"; S.idea = null; } }
  if (S.idea && !at.startsWith("map-")) S.idea = null;
  tell();
  finger.g += (finger.to - finger.g) * (1 - Math.exp(-ms / 160)); const speed = Math.min(6, Math.abs(clock.v)); run += ms / 1000 * (S.still ? 0 : 0.55 + speed * 1.6);
  const idea = S.idea; S.idea = idea ? ideaOn : null; seen = ink.draw(S); S.idea = idea; if (finger.g > 0.02 && !S.still) seen.room.unshift([finger.x, finger.y, 40 * finger.g, 40 * finger.g]);
  if (field) {
    // time runs out into one point: the lines of the field, which came in level from far away, come from the first thing there was
    const t = clock.t, u = step(6.6, 9, t), P = w.find("particle"), px = cam.X(P.x), py = cam.Y(P.y), S0 = S.u.wide ? 13 : 10, angle = -0.20, k2 = k / Math.pow(2, Math.floor(Math.log2(k))), gap = S0 * k2; let pole = null;
    if (t > 6.6) { const far = W * (Math.exp(7 * (1 - u)) - 1), N = Math.max(Math.round(Math.PI * 1.1 * W / S0 / 4) * 4, Math.PI * 2 * far / gap); pole = [px - Math.cos(angle) * far, py - Math.sin(angle) * far, N / Math.pow(2, Math.floor(Math.log2(k))) , cam.X(w.W * 0.6), cam.Y(w.H * 0.6)]; if (far < 1) pole[2] = Math.round(pole[2]); }
    if (tie.on && pick) { const f = (g) => (g === pick.field && pick.th && pick.th.to === 0 ? pick.th : w.find(w.main[g])), all = [f(pick.field), ...pick.ties.map((q) => f(q[0]))], q0 = pick.ties.reduce((a, q) => a + q[2], 0); tie.charges = pick.ties.length ? all.map((th, i) => [cam.X(th.x), cam.Y(th.y), i ? -pick.ties[i - 1][2] : q0, th.s * cam.s * 0.56]) : []; tie.reach[0] += ms * (S.still ? 99 : 1.15) * (0.4 + tie.reach[0] / 420); }
    tie.reach[1] += ((tie.on ? 1 : 0) - tie.reach[1]) * (1 - Math.exp(-ms / (tie.on ? 90 : 170))); tie.reach[2] = S.u.wide ? 90 : 62;
    const calm = [cam.Y(w.H), cam.Y(0), 0.05, 0.92 + speed * 0.07], live = string.live ? (() => { const v = at === "violin"; const h = seen.hits.find((q) => q.string && (v ? q.string[0][0] !== cam.X(w.string.ax) : q.string[0][0] === cam.X(w.string.ax))); return h ? { ends: [...h.string[0], ...h.string[1]], humps: [...string.humps].map((x) => x * Math.hypot(h.string[1][0] - h.string[0][0], h.string[1][1] - h.string[0][1])) } : null; })() : null;
    field.draw({ cam, sec: S.sec, run, heavy: 1 + speed * 0.09, dark: K.dark, gap: S0, angle, calm, pole, things: seen.room, maths: [cam.X(w.maths.l), cam.Y(w.maths.t), cam.X(w.maths.r), cam.Y(w.maths.b)], mathsOn: 1 - step(7.2, 8.6, t) * 0.0, tie: tie.charges.length ? tie : null, string: live, earth: seen.earth ? earthNow(seen.earth) : null, inks: hues });
  }
  const onMaths = cam.Y(w.maths.t) < H - 70 && cam.Y(w.maths.b) > H; if (onMaths !== S.wet) { S.wet = onMaths; root.style.setProperty("--under", onMaths ? "var(--t-flat)" : "var(--paper)"); }
  const m = (k > 1.35 || S.inMaths) && !(k < 0.8); $("mini").hidden = !m; if (m) ink.mini($("mini").firstElementChild, S); $("play").hidden = m; $("play").textContent = clock.play ? "Stop" : "Play"; $("in").disabled = cam.s >= cam.most * 0.99; $("out").disabled = cam.s <= cam.least * 1.02;
  if (!flew && !S.pinching && cam.s < cam.least) cam.s += (cam.least - cam.s) * 0.2;
  // a phone that cannot keep up draws fewer dots, and keeps the movement
  times.push(ms); if (times.length > 50) { const mean = times.sort((a, b) => a - b)[25]; times.length = 0; quiet = mean; if (mean > 24 && dpr > 1.25 && ++slow > 1) { dpr = Math.max(1.25, dpr * 0.82); ink.size(W, H, dpr); if (field) field.size(W, H, dpr); slow = 0; } }
}
recolour(); measure(); if (!still.matches && !/[#&]still/.test(location.hash)) { clock.set(LAST); clock.play = 1.15; } tell(); requestAnimationFrame(frame);
window.__field = { S, cam, clock, acts, choose, toThing, toMap, tell, go, home, get pace() { return quiet; }, string, set at(v) { at = v; }, get at() { return at; } };
