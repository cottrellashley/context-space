// Decides what to load. The view is at one event, and we know or can guess the next ones. Every parcel says where and when its things
// are and how large the largest is, so it is easy to tell how large it would be on the screen at an event. What is largest comes first;
// when the room is full, what matters least makes way.
import { axes, direction, dot, EARTH } from './event.js';
import { HOUSES, PAGE } from './chip.js';

const COUNT = 6, SEEN = 0.8; // requests under way at once per place's kind; in pixels, what is too small to be seen
export class Ahead {
  constructor(chip, folder, threads = 3) {
    this.chip = chip; this.folder = folder; this.parcels = []; this.under = 0; this.jobs = new Map(); this.next = 0; this.log = { fetched: 0, bytes: 0, late: [], dropped: 0 };
    this.threads = [...Array(threads)].map(() => { const w = new Worker(new URL('./loader.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data: { id, out, error } }) => { const j = this.jobs.get(id); this.jobs.delete(id); if (error) j.fail(new Error(error)); else j.done(out); }; return w; });
    this.free = { things: [...Array(chip.room.things).keys()].reverse(), buildings: [...Array(chip.room.buildings).keys()].reverse() }; this.held = { things: new Map(), buildings: new Map() };
  }
  ask(kind, job) { const id = this.next++; return new Promise((done, fail) => { this.jobs.set(id, { done, fail }); this.threads[id % this.threads.length].postMessage({ id, kind, ...job }); }); }
  /** Reads the list of a place's parcels. */
  async open(place, slot) {
    const { raw } = await this.ask('raw', { url: `${this.folder}${place.name}/index.gz` }), d = new DataView(raw.buffer), n = place.count, A = axes(place.lon, place.lat), o = direction(place.lon, place.lat);
    for (let i = 0; i < n; i++) { const p = i * place.row, f = (k) => d.getFloat32(p + k, true); this.parcels.push({ place, slot, A, o, kind: d.getUint8(p) ? 'buildings' : 'things', layer: d.getUint8(p + 1), count: d.getUint16(p + 2, true), x: f(4), z: f(8), wide: f(12), low: f(16), high: f(20), from: f(24), to: f(28), large: f(32), least: f(36), walls: d.getUint16(p + 40, true), roofs: d.getUint16(p + 42, true), url: `${this.folder}${place.name}/p${i}.gz`, page: -1, state: 'away', worth: 0, now: 0 }); }
  }
  /** How large the largest thing of a parcel is on the screen for an eye, in pixels. 0 if nothing of it is there or can be seen. */
  size(p, eye) {
    if (eye.when + eye.margin < p.from || eye.when - eye.margin >= p.to) return 0;
    const [x, y, z] = eye.in[p.slot], dx = Math.max(p.x - x, 0, x - p.x - p.wide), dz = Math.max(p.z - z, 0, z - p.z - p.wide), dy = Math.max(p.low - y, 0, y - p.high), d = Math.max(1, Math.hypot(dx, dy, dz)), px = (p.large * eye.focal) / d;
    if (p.layer >= 1 && p.layer <= 3 && Math.min(1, Math.max(0.1, (eye.focal * 5) / d / 4.5)) < p.least) return 0; // of the trees far away only a few stand for all
    return px;
  }
  /** `eyes` are the event we are at and those that are likely to come, each with how much it counts. */
  look(eyes) {
    const want = [], now = eyes[0]; let late = 0, missing = 0;
    for (const p of this.parcels) { p.now = this.size(p, now); let w = p.now; for (let i = 1; i < eyes.length; i++) w = Math.max(w, this.size(p, eyes[i]) * eyes[i].counts); p.worth = w < SEEN ? 0 : w; if (p.worth && p.state === 'away') want.push(p); if (p.now > 1.5 && p.state !== 'here') { missing++; late = Math.max(late, p.now); } }
    want.sort((a, b) => b.worth - a.worth);
    for (const p of want) {
      if (this.under >= COUNT * this.threads.length) break;
      if (!this.free[p.kind].length && !this.drop(p.kind, p.worth)) continue;
      this.fetch(p);
    }
    this.late = late; this.missing = missing; this.wanted = want.length; return late;
  }
  /** Frees the room of whatever matters least. Never of something that can be seen. */
  drop(kind, worth) { let least = null; for (const p of this.held[kind].values()) if (p.state === 'here' && p.now < SEEN && (!least || p.worth < least.worth)) least = p; if (!least || least.worth * 1.3 >= worth) return false; this.held[kind].delete(least.page); this.free[kind].push(least.page); least.page = -1; least.state = 'away'; this.log.dropped++; return true; }
  async fetch(p) {
    p.state = 'coming'; p.page = this.free[p.kind].pop(); this.held[p.kind].set(p.page, p); this.under++;
    try {
      const out = await this.ask(p.kind, { url: p.url, count: p.count, walls: p.walls, roofs: p.roofs }), n = p.page, C = this.chip, bytes = p.kind === 'things' ? out.things.byteLength : out.houses.byteLength + out.walls.byteLength + out.roofs.byteLength; this.log.fetched++; this.log.bytes += bytes;
      C.put(() => {
        if (p.kind === 'things') C.write(C.things, n * PAGE * 16, out.things); else { C.write(C.houses, n * HOUSES * 48, out.houses); C.write(C.walls, n * PAGE * 16, out.walls); C.write(C.roofs, n * PAGE * 16, out.roofs); }
        C.write(C.pagesOf[p.kind], n * 48, new Float32Array([p.x, p.z, p.wide, p.low, p.place.tick?.[0] ?? 0, p.place.tick?.[1] ?? 100, p.place.tick?.[2] ?? 0.01, this.clock(), p.slot, p.count, p.walls, p.roofs])); p.state = 'here'; if (p.now > 1.5) this.log.late.push(+p.now.toFixed(1));
      }, bytes, p.worth);
    } catch (e) { console.log('lost', p.url, String(e)); this.held[p.kind].delete(p.page); this.free[p.kind].push(p.page); p.page = -1; p.state = 'away'; } finally { this.under--; }
  }
  /** Which sorts of things may be on the chip now: those of the places of which it holds anything. */
  sorts() { const near = new Set(); for (const p of this.held.things.values()) near.add(p.place); const key = [...near].map((p) => p.name).sort().join(' '); if (key !== this.sortKey) { this.sortKey = key; this.sortSet = new Set([...near].flatMap((p) => p.sorts ?? [])); } return { key, set: this.sortSet ?? new Set() }; }
  clock() { return 0; }
}
/** Where an eye is, in metres from the middle of each place. */
export const inside = (places, at) => places.map(({ A, lon, lat }) => { const o = direction(lon, lat); return [dot(A[0], at), dot(A[1], at) - EARTH * dot(A[1], o), dot(A[2], at)]; });
