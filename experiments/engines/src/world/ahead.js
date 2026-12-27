// Decides what to load. The view is at one event, and we know or can guess the next ones. Every parcel says where and when its things
// are and how large the largest is, so it is easy to tell how large it would be on the screen at an event. What is largest comes first;
// when the room is full, what matters least makes way.
import { axes, direction, dot, EARTH } from './event.js';
import { HOUSES, PAGE } from './chip.js';
import { GRADES } from './forms.js';

const bytesOf = (o) => Object.values(o).reduce((s, a) => s + a.byteLength, 0), COUNT = 6, SEEN = 0.8; // requests under way at once per place's kind; in pixels, what is too small to be seen
export class Ahead {
  constructor(chip, folder, forms, threads = 3) {
    this.forms = forms; this.chip = chip; this.folder = folder; this.parcels = []; this.under = 0; this.jobs = new Map(); this.next = 0; this.log = { fetched: 0, bytes: 0, late: [], dropped: 0 };
    this.threads = [...Array(threads)].map(() => { const w = new Worker(new URL('./loader.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data: { id, out, error } }) => { const j = this.jobs.get(id); this.jobs.delete(id); if (error) j.fail(new Error(error)); else j.done(out); }; return w; });
    this.free = { things: [...Array(chip.room.things).keys()].reverse(), buildings: [...Array(chip.room.buildings).keys()].reverse() }; this.held = { things: new Map(), buildings: new Map() };
  }
  ask(kind, job) { const id = this.next++; return new Promise((done, fail) => { this.jobs.set(id, { done, fail }); this.threads[id % this.threads.length].postMessage({ id, kind, ...job }); }); }
  /** Reads the list of a place's parcels. */
  async open(place, slot) {
    const { raw } = await this.ask('raw', { url: `${this.folder}${place.name}/index.gz` }), d = new DataView(raw.buffer), n = place.count, A = axes(place.lon, place.lat), o = direction(place.lon, place.lat);
    for (let i = 0; i < n; i++) { const p = i * place.row, f = (k) => d.getFloat32(p + k, true); this.parcels.push({ place, slot, A, o, kind: d.getUint8(p) ? 'buildings' : 'things', layer: d.getUint8(p + 1), count: d.getUint16(p + 2, true), x: f(4), z: f(8), wide: f(12), low: f(16), high: f(20), from: f(24), to: f(28), large: f(32), least: f(36), walls: d.getUint16(p + 40, true), roofs: d.getUint16(p + 42, true), url: `${this.folder}${place.name}/p${i}.gz`, page: -1, state: 'away', worth: 0, now: 0 }); }
  }
  /** Things that stand on their own, each with a form of its own: what people add to the world. */
  lay(list) { this.clear = list.flatMap((t) => t.clear.map((c) => ({ slot: t.slot, c }))); for (const t of list) this.parcels.push({ single: t, place: t.place, slot: t.slot, kind: 'things', layer: 0, count: 1, walls: 0, roofs: 0, x: t.x, z: t.z, wide: 0, low: t.y, high: t.y + t.high, from: t.from, to: t.to + 0.2, large: t.r, least: 0, page: -1, state: 'away', worth: 0, now: 0 }); }
  /** How large the largest thing of a parcel is on the screen for an eye, in pixels. 0 if nothing of it is there or can be seen. */
  size(p, eye) {
    if (eye.when + eye.margin < p.from || eye.when - eye.margin >= p.to) return 0;
    const [x, y, z] = eye.in[p.slot], dx = Math.max(p.x - x, 0, x - p.x - p.wide), dz = Math.max(p.z - z, 0, z - p.z - p.wide), dy = Math.max(p.low - y, 0, y - p.high), d = Math.max(1, Math.hypot(dx, dy, dz)), px = (p.large * eye.focal) / d;
    if (p.layer >= 1 && p.layer <= 3 && Math.min(1, Math.max(0.1, (eye.focal * 5) / d / 4.5)) < p.least) return 0; // of the trees far away only a few stand for all
    return px;
  }
  /** `eyes` are the event we are at and those that are likely to come, each with how much it counts. */
  look(eyes) {
    const want = [], now = eyes[0]; let late = 0, missing = 0; for (const f of this.forms.all.values()) { f.need = GRADES; f.worth = 0; }
    for (const p of this.parcels) { p.now = this.size(p, now); let w = p.now; for (let i = 1; i < eyes.length; i++) w = Math.max(w, this.size(p, eyes[i]) * eyes[i].counts); p.worth = w < SEEN ? 0 : w; if (p.worth && p.state === 'away') want.push(p); if (p.single && p.worth && p.f) { const g = p.single.finer.findIndex((s) => w * 1.25 > s); p.f.need = Math.min(p.f.need, g < 0 ? GRADES - 1 : g); p.f.worth = Math.max(p.f.worth, w); }
      if (p.now > 1.5 && (p.state !== 'here' || (p.f && !p.f.grades.some(Boolean)))) { missing++; late = Math.max(late, p.now); } }
    want.sort((a, b) => b.worth - a.worth);
    for (const p of want) {
      if (this.under >= COUNT * this.threads.length) break;
      if (!this.free[p.kind].length && !this.drop(p.kind, p.worth)) continue;
      if (p.single) this.set(p); else this.fetch(p);
    }
    // forms: the coarsest grade first, then the one that is needed
    for (const f of [...this.forms.all.values()].filter((q) => q.file && !q.busy && q.need < this.forms.best(q)).sort((a, b) => b.worth - a.worth)) { if (this.under >= COUNT * this.threads.length) break; this.bring(f, f.grades.some(Boolean) ? f.need : GRADES - 1); }
    this.late = late; this.missing = missing; this.wanted = want.length; return late;
  }
  /** Frees the room of whatever matters least. Never of something that can be seen. */
  drop(kind, worth) { let least = null; for (const p of this.held[kind].values()) if (p.state === 'here' && p.now < SEEN && (!least || p.worth < least.worth)) least = p; if (!least || least.worth * 1.3 >= worth) return false; this.held[kind].delete(least.page); this.free[kind].push(least.page); least.page = -1; least.state = 'away'; this.log.dropped++; if (least.f) { if (!--least.f.used) this.forms.drop(least.f); least.f = null; } return true; }
  /** Puts a single thing in its place. That is sixteen bytes; its form comes on its own. */
  set(p) {
    const t = p.single, f = this.forms.open(t.form, { y: t.mid, r: t.reach, what: 3, from: t.finer, spin: t.spin }); if (!f) return; f.file ??= t; f.used++; p.f = f; p.page = this.free.things.pop(); this.held.things.set(p.page, p); p.state = 'here';
    const per = Math.min(100, 65000 / Math.max(1, Math.min(t.to, 3000) - t.from)), end = t.to > 2900 ? 65535 : Math.round((t.to - t.from) * per) + 1, size = 200, n = p.page;
    this.chip.write(this.chip.things, n * PAGE * 16, new Uint32Array([0, 1 << 16, end | (t.own << 24), size | (size << 8) | (size << 16) | (f.number << 24)])); p.told = () => this.chip.write(this.chip.pagesOf.things, n * 48, new Float32Array([t.x, t.z, 0, t.y, t.from - 1 / per, per, t.size / size, this.clock(), t.slot, 1, t.turn, Math.max(t.takes, 1e-3)])); p.told();
  }
  /** Fetches one grade of a form. If there is no room for it, those that need their fine grades least give them up. */
  async bring(f, g) {
    f.busy = true; this.under++; const t = f.file;
    try {
      const out = await this.ask('form', { url: `${this.folder}added/${t.form}.${g}.gz`, part: t.grades[g] }), bytes = bytesOf(out); this.log.fetched++; this.log.bytes += bytes;
      this.chip.put(() => { f.busy = false; if (this.forms.all.get(f.name) !== f) return; const first = !f.grades.some(Boolean); while (!this.forms.put(f, g, out)) if (!this.spare(f)) { f.busy = true; setTimeout(() => { f.busy = false; }, 4000); return; } if (first) for (const p of this.held.things.values()) if (p.f === f) p.told(); }, bytes, f.worth);
    } catch (e) { console.log('lost', t.form, g, String(e)); setTimeout(() => { f.busy = false; }, 4000); } finally { this.under--; }
  }
  spare(but) { let least = null; for (const f of this.forms.all.values()) if (f.file && f !== but && this.forms.best(f) < Math.min(f.need, GRADES - 1) && f.worth * 1.3 < but.worth && (!least || f.worth < least.worth)) least = f; if (!least) return false; this.forms.drop(least, Math.min(least.need, GRADES - 1)); return true; }
  async fetch(p) {
    p.state = 'coming'; p.page = this.free[p.kind].pop(); this.held[p.kind].set(p.page, p); this.under++;
    try {
      const tick = [p.place.tick?.[0] ?? 0, p.place.tick?.[1] ?? 100], clear = (this.clear ?? []).filter(({ slot, c: [x0, z0, x1, z1, w, a, b] }) => slot === p.slot && b > p.from && a < p.to && Math.max(x0, x1) + w > p.x - 40 && Math.min(x0, x1) - w < p.x + p.wide + 40 && Math.max(z0, z1) + w > p.z - 40 && Math.min(z0, z1) - w < p.z + p.wide + 40).map(({ c }) => c);
      const out = await this.ask(p.kind, { url: p.url, count: p.count, walls: p.walls, roofs: p.roofs, box: [p.x, p.z, p.wide], tick, clear }), n = p.page, C = this.chip, bytes = p.kind === 'things' ? out.things.byteLength : out.houses.byteLength + out.walls.byteLength + out.roofs.byteLength; this.log.fetched++; this.log.bytes += bytes;
      C.put(() => {
        if (p.kind === 'things') C.write(C.things, n * PAGE * 16, out.things); else { C.write(C.houses, n * HOUSES * 48, out.houses); C.write(C.walls, n * PAGE * 16, out.walls); C.write(C.roofs, n * PAGE * 16, out.roofs); }
        C.write(C.pagesOf[p.kind], n * 48, new Float32Array([p.x, p.z, p.wide, p.low, p.place.tick?.[0] ?? 0, p.place.tick?.[1] ?? 100, p.place.tick?.[2] ?? 0.01, this.clock(), p.slot, p.count, p.kind === 'things' ? 0 : p.walls, p.kind === 'things' ? 0 : p.roofs])); p.state = 'here'; if (p.now > 1.5) this.log.late.push(+p.now.toFixed(1));
      }, bytes, p.worth);
    } catch (e) { console.log('lost', p.url, String(e)); this.held[p.kind].delete(p.page); this.free[p.kind].push(p.page); p.page = -1; p.state = 'away'; } finally { this.under--; }
  }
  /** Which forms may have to be drawn now: those of the places of which the chip holds anything, and those of the single things on it. */
  sorts() { const near = new Set(), own = new Set(); for (const p of this.held.things.values()) if (p.single) { if (p.now > 0) own.add(p.f); } else near.add(p.place); const key = [...[...near].map((p) => p.name).sort(), ...[...own].map((f) => f.number).sort(), this.forms.stamp].join(' '); if (key !== this.sortKey) { this.sortKey = key; this.sortList = [...new Set([...near].flatMap((p) => p.sorts ?? []))].map((n) => this.forms.kit[n]).concat([...own]); } return { key, list: this.sortList ?? [] }; }
  clock() { return 0; }
}
/** Where an eye is, in metres from the middle of each place. */
export const inside = (places, at) => places.map(({ A, lon, lat }) => { const o = direction(lon, lat); return [dot(A[0], at), dot(A[1], at) - EARTH * dot(A[1], o), dot(A[2], at)]; });
