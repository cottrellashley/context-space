// The names in the picture, and the card that tells more. What people have added says its name while it is in view: the few that matter
// most carry it, and so does whatever lies under the pointer. A click goes there. Nothing here knows any thing by name.
import { NOW } from './event.js';
import { named } from './line.js';

const MOST = 4, LEAST = 30, UP = 20; // how many names at once; how large a thing must be in the picture to carry one, and how far above it the name stands, in pixels
/** When a thing was made and how long it stood, in a few words. */
export function life(a, when = NOW) {
  const from = Math.min(...a.forms.map((f) => f.from)), done = Math.max(...a.forms.map((f) => f.from + f.takes)), to = Math.max(...a.forms.map((f) => f.to)), long = done - from > 1.2, [p, q, r] = [from, done, to].map((y) => named(y + 0.001));
  if (when < done - 0.02 && long) return `being built, from ${p} to ${q}`; if (to < NOW) return `${p} to ${r}`; return long ? `built from ${p} to ${q}` : `since ${p}`;
}
export class Names {
  constructor(U, M, view, card, chosen) {
    Object.assign(this, { U, M, card, chosen, over: null, of: null, pool: new Map() }); this.box = document.createElement('div'); this.box.id = 'names'; view.append(this.box); this.lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.box.append(this.lines);
  }
  /** The thing under a point of the picture, for the hand. */
  point(x, y) { const a = this.U.at_(x, y); this.over = a; return a; }
  /** Goes to a thing and tells what it is. */
  choose(a, go = true) {
    this.of = a; const c = this.card; c.hidden = !a; this.chosen?.(a); if (!a) return; c.innerHTML = ''; const add = (tag, text, to = c) => { const e = document.createElement(tag); e.textContent = text; to.append(e); return e; }, head = add('p', ''); add('b', a.name, head); head.append(' '); this.gloss = add('i', life(a, this.U.event.when), head); add('p', [a.say, a.note].filter(Boolean).join(' ')); this.links = add('p', '');
    const from = [a.source, ...a.forms.map((f) => f.model)].filter(Boolean); for (const [i, s] of from.entries()) { const l = add('a', s.title, this.links); l.href = s.url; l.target = '_blank'; l.rel = 'noreferrer'; if (s.terms) this.links.append(`, ${s.terms}`); if (i < from.length - 1) this.links.append('. '); }
    const shut = add('button', 'close', this.links); shut.addEventListener('click', () => this.choose(null)); if (go) this.M.go(this.U.facing_(a));
  }
  step() {
    const { U } = this, all = U.seen(), when = U.event.when; if (this.of && !all.some((s) => s.a === this.of) && !this.M.route) this.choose(null); if (this.of) { const t = life(this.of, when); if (this.gloss.textContent !== t) this.gloss.textContent = t; }
    // the thing under the pointer and the chosen one come first, then what matters most
    const [W, H] = U.size, want = all.filter((s) => s.a === this.over || s.a === this.of || (s.size > LEAST && s.size < H * 3 && U.event.scale < (s.a.matters?.across ?? 3000) * 1.3)).sort((p, q) => (q.a === this.over) - (p.a === this.over) || (q.a === this.of) - (p.a === this.of) || (q.a.matters?.over ?? 0) - (p.a.matters?.over ?? 0));
    const taken = [], show = new Map(); for (const s of want) {
      if (show.size >= MOST && s.a !== this.over) break; let n = this.pool.get(s.a.id); if (!n) { const b = document.createElement('button'); b.textContent = s.a.name; const i = document.createElement('i'); b.append(i); b.addEventListener('click', () => { this.choose(s.a); b.blur(); }); this.box.append(b); const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); this.lines.append(l); n = { b, i, l, wide: b.offsetWidth, alpha: 0 }; this.pool.set(s.a.id, n); }
      const more = s.a === this.over ? life(s.a, when) : when < Math.max(...s.a.forms.map((f) => f.from + f.takes)) - 0.02 ? 'being built' : ''; if (n.i.textContent !== more) { n.i.textContent = more; n.wide = n.b.offsetWidth; }
      const x = Math.min(W - n.wide / 2 - 10, Math.max(n.wide / 2 + 10, s.x)), y = Math.max(16, s.y - UP - 11), box = [x - n.wide / 2 - 10, y - 17, x + n.wide / 2 + 10, y + 17]; if (s.x < -40 || s.x > W + 40 || s.y > H + 20) continue; if (taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue; taken.push(box); show.set(s.a.id, { x, y, s, n });
    }
    for (const [id, n] of this.pool) {
      const p = show.get(id); n.alpha += ((p ? 1 : 0) - n.alpha) * 0.16; if (n.alpha < 0.02) { if (!p) { n.b.style.visibility = 'hidden'; n.l.style.opacity = 0; continue; } } n.b.style.visibility = 'visible'; n.b.style.opacity = n.l.style.opacity = n.alpha.toFixed(3); if (!p) continue;
      n.b.style.transform = `translate(${(p.x - n.wide / 2).toFixed(1)}px, ${(p.y - 12).toFixed(1)}px)`; n.b.classList.toggle('over', p.s.a === this.over); for (const [k, v] of [['x1', p.x], ['y1', p.y + 12], ['x2', p.s.x], ['y2', Math.max(p.y + 12, p.s.y - 3)]]) n.l.setAttribute(k, v.toFixed(1));
    }
  }
}
