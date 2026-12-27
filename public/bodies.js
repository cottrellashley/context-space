/* What the reader throws into the scene.

   A rock is let go near where the finger was, on a course that would nearly keep it there, and then only gravity moves it: that of the Sun
   while the planets gather, and that of the Earth and the Moon once the camera is with them. It goes round, falls in or gets away. Nothing about
   it is decided beforehand. The pull is the one that the planets and the Moon in the scene already obey, so a rock beside one keeps step with it.

     bodiesOf()   { toss(stage, x, y), go(dt, j, sec), shown(stage), trails(c, stage, colour), clear, age } */

function bodiesOf() {
  "use strict";
  const SUN = 0.153 ** 2, EARTH = 0.378 ** 2 * 2.6 ** 3, MOST = 14, STEP = 1 / 240;
  const back = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]], len = (v) => Math.hypot(v[0], v[1], v[2]), scale = (v, k) => v.map((x) => x * k), plus = (a, b, k = 1) => a.map((x, i) => x + b[i] * k);
  let rocks = [], spots = [], blast = null, ring = 0, speed = 0, where = [0, 1], last = null; const me = { age: 9 };
  const around = (j) => (j < 0.5 ? "sun" : j > 0.6 ? "earth" : null), moonAt = (s) => { const a = s.M.a, r = s.M.rho; return [Math.cos(a) * r, Math.cos(a) * 0.12 * r, Math.sin(a) * r]; };
  me.toss = (s, x, y) => {
    const home = around(s.j); if (!home) return; if (rocks.length >= MOST) rocks.shift(); const chance = Math.random(), seed = Math.random() * 40; let p, v;
    if (home === "sun") {
      // where the line of sight through the finger meets the plane of the planets
      const eye = back(s.wide, [0, 0, s.F / s.size]), d = plus(back(s.wide, [(x - s.to[0]) / s.size, (s.to[1] - y) / s.size, 0]), eye, -1), k = Math.abs(d[1]) > 1e-3 ? -eye[1] / d[1] : 1; p = plus(eye, d, k > 0 && k < 3 ? k : 1); const r = Math.max(0.12, len(p)); if (r > 1.6) return;
      v = scale([-p[2] / r, 0.12 * (chance - 0.5), p[0] / r], Math.sqrt(SUN / r) * (0.72 + 0.5 * chance));
    } else {
      const u = [(x - s.E.x) / s.E.r, (s.E.y - y) / s.E.r], r = Math.hypot(u[0], u[1]);
      if (r < 1) { const n = [u[0], u[1], Math.sqrt(1 - r * r)]; p = back(s.close, plus(scale(n, 1), [1.2 * (chance - 0.3), 1.6, 3.4])); v = scale(plus(back(s.close, n), p, -1), 1.5); }      // straight at it, from beside the reader
      else { p = back(s.close, [u[0], u[1], 0]); const q = back(s.close, [-u[1] / r, u[0] / r, (chance - 0.5) * 0.9]); v = scale(q, -Math.sqrt(EARTH / r) * (0.62 + 0.42 * chance)); }
    }
    rocks.push({ home, p, v, seed, big: 0.7 + 0.6 * chance, was: [], t: 0 });
  };
  const pull = (home, p, moon) => { const r = len(p), k = -(home === "sun" ? SUN : EARTH) / (r * r * r); let a = scale(p, k); if (home === "earth" && moon) { const d = plus(p, moon, -1), q = Math.max(0.2, len(d)); a = plus(a, d, -EARTH * 0.0123 / (q * q * q)); } return a; };
  function struck(b, s) {
    if (b.home === "sun") return; const n = scale(b.p, 1 / len(b.p)), a = s.E.spin, c = Math.cos(a), i = Math.sin(a), hard = Math.min(1, len(b.v) / 3.2) * b.big;
    // the place that was struck goes round with the ball
    spots.push({ d: [c * n[0] - i * n[2], n[1], i * n[0] + c * n[2]], w: 1 }); if (spots.length > 4) spots.shift(); blast = [...n, 0.001]; me.age = 0; const f = SPACE.turn(s.close, n); where = [f[0], f[1]]; speed += 1.3 * hard;
  }
  me.go = (dt, j) => {
    const home = around(j); if (rocks.length && rocks.some((b) => b.home !== home)) rocks = rocks.filter((b) => b.home === home); me.age += dt; if (blast) blast[3] += dt * 1.1; for (const o of spots) o.w *= Math.exp(-dt * 0.42); spots = spots.filter((o) => o.w > 0.02);
    // a ball that is struck rings, and the ringing dies away
    for (let t = dt; t > 0; t -= STEP) { speed += (-170 * ring - 3.4 * speed) * STEP; ring += speed * STEP; }
    if (!last) return; const moon = last.M.g > 0.4 ? moonAt(last) : null, edge = home === "sun" ? 0.085 : 1;
    rocks = rocks.filter((b) => {
      // leapfrog, in small steps
      for (let t = dt; t > 0; t -= STEP) { b.v = plus(b.v, pull(b.home, b.p, moon), STEP / 2); b.p = plus(b.p, b.v, STEP); b.v = plus(b.v, pull(b.home, b.p, moon), STEP / 2); if (len(b.p) < edge) { struck(b, last); return false; } if (moon && Math.hypot(...plus(b.p, moon, -1)) < 0.27) return false; }
      b.t += dt; if (!b.was.length || len(plus(b.p, b.was[b.was.length - 1], -1)) > (home === "sun" ? 0.018 : 0.06)) b.was.push(b.p); if (b.was.length > 46) b.was.shift(); return len(b.p) < (home === "sun" ? 2.6 : 9) && b.t < 90;
    });
  };
  const put = (s, b, p) => (b.home === "sun" ? s.place(p) : s.round(p));
  me.shown = (s) => { last = s; const S4 = new Float32Array(16); spots.forEach((o, i) => S4.set([...o.d, o.w], i * 4)); return { stones: rocks.map((b) => { const q = put(s, b, b.p); return { x: q.x, y: q.y, z: q.z, r: Math.max(1.6, (b.home === "sun" ? s.size * 0.013 : s.E.r * 0.055) * b.big * q.f), seed: b.seed }; }), spots: S4, blast, ring: Math.abs(ring) > 0.0005 ? ring : 0, where }; };
  me.places = (s) => rocks.map((b) => put(s, b, b.p));
  // where each has been, thinner the longer ago
  me.trails = (c, s, colour) => {
    c.save(); c.strokeStyle = colour; c.lineCap = "round";
    for (const b of rocks) { const P = b.was.concat([b.p]).map((p) => put(s, b, p)), ball = b.home === "sun" ? { x: s.S.x, y: s.S.y, z: s.S.z, r: s.S.r } : s.E; for (let i = 1; i < P.length; i++) { const a = P[i - 1], q = P[i], k = i / P.length; if (q.z < ball.z && Math.hypot(q.x - ball.x, q.y - ball.y) < ball.r) continue; c.globalAlpha = k * k * 0.8; c.lineWidth = (0.4 + 1.0 * k) * Math.min(1.6, q.f); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(q.x, q.y); c.stroke(); } }
    c.restore();
  };
  me.clear = () => { rocks = []; spots = []; blast = null; ring = speed = 0; me.age = 9; last = null; };
  return me;
}
