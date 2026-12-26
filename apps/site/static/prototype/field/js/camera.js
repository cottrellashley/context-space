// One camera for everything: the middle of the page in world units, and how many pixels a unit is.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, u) => a + (b - a) * u;
export const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
export const step = (a, b, v) => ease((v - a) / (b - a));

export function makeCamera() {
  const cam = { x: 0, y: 0, s: 1, home: 1, w: 1, h: 1, least: 0.1, most: 100, flight: null, rest: null };
  cam.X = (x) => (x - cam.x) * cam.s + cam.w / 2;
  cam.Y = (y) => (y - cam.y) * cam.s + cam.h / 2;
  cam.at = (px, py) => [(px - cam.w / 2) / cam.s + cam.x, (py - cam.h / 2) / cam.s + cam.y];
  Object.defineProperty(cam, "k", { get: () => cam.s / cam.home });
  // closer or further, with the place under the finger kept where it is. Past either end it gives a little
  cam.zoom = (f, px, py) => { const [x, y] = cam.at(px, py); cam.flight = null; cam.s = clamp(cam.s * f, cam.least * 0.8, cam.most * 1.15); cam.x = x - (px - cam.w / 2) / cam.s; cam.y = y - (py - cam.h / 2) / cam.s; };
  cam.pan = (dx, dy) => { cam.flight = null; cam.x -= dx / cam.s; cam.y -= dy / cam.s; };
  // a flight that pulls back as far as it has to, so that where it goes can be seen on the way (van Wijk and Nuij, 2003)
  cam.fly = (to, o = {}) => {
    const w0 = cam.w / cam.s, w1 = cam.w / to.s, x0 = cam.x, y0 = cam.y, dx = to.x - x0, dy = to.y - y0, d = Math.hypot(dx, dy), rho = o.rho || 1.25, r2 = rho * rho; let S, at;
    if (o.still) { Object.assign(cam, { x: to.x, y: to.y, s: to.s, flight: null }); if (o.then) o.then(); return; }
    if (d < 1e-6 * w0) { S = Math.log(w1 / w0) / rho; at = (u) => [to.x, to.y, w0 * Math.exp(rho * u * S)]; if (!S) { if (o.then) o.then(); return; } } else {
      const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * d * d) / (2 * w0 * r2 * d), b1 = (w1 * w1 - w0 * w0 - r2 * r2 * d * d) / (2 * w1 * r2 * d), q0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), q1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1); S = (q1 - q0) / rho;
      at = (u) => { const s = u * S, c = Math.cosh(q0), v = w0 / (r2 * d) * (c * Math.tanh(rho * s + q0) - Math.sinh(q0)); return [x0 + v * dx, y0 + v * dy, w0 * c / Math.cosh(rho * s + q0)]; };
    }
    cam.flight = { at, u: 0, long: clamp(Math.abs(S) * 620, 500, o.most || 3200), to, then: o.then };
  };
  cam.tick = (ms) => {
    const f = cam.flight; if (!f) return false; f.u = Math.min(1, f.u + ms / f.long);
    const e = f.u < 0.5 ? 4 * f.u ** 3 : 1 - (-2 * f.u + 2) ** 3 / 2, [x, y, w] = f.at(e); cam.x = x; cam.y = y; cam.s = cam.w / w;
    if (f.u === 1) { Object.assign(cam, { x: f.to.x, y: f.to.y, s: f.to.s, flight: null }); if (f.then) f.then(); } return true;
  };
  return cam;
}
