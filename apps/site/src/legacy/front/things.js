/* The things on the front page, drawn as an engraver would: a contour, a flat wash laid a little out of register as on a hand-coloured
   plate, and tone made of lines and dots. Each is a function of a canvas context whose origin is the middle of the thing, its height in
   pixels, the time in seconds, the colours (see readInks in drawing.js), and `g`, how much of it there is yet, from 0 to 1. Each comes
   in its own way: a tree branches, a city goes up house by house, a ship sails in. At 1 a drawing is complete, and moves only with the
   time. Nothing here knows about the page. */
const things = (() => {
  const TAU = Math.PI * 2;
  // numbers that look random and are the same every time
  const seeded = (n) => () => { n |= 0; n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const once = (f) => { let v; return () => v || (v = f()); };
  // the weight of the line for a thing of this height: finer when it is small, and never so fine that it goes grey
  const weight = (s) => Math.max(0.8, Math.min(1.6, 0.42 + s / 72));
  const pts = (P, s) => P.map(([x, y]) => [x * s, y * s]), pairs = (L) => { const o = []; for (let i = 0; i < L.length; i += 2) o.push([L[i], L[i + 1]]); return o; };
  const mirror = (R) => [...R, ...R.slice().reverse().map(([x, y]) => [-x, y])];
  function poly(c, P, close = true) { P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (close) c.closePath(); }
  // a smooth curve through the points
  function flow(c, P, close) {
    const n = P.length, at = (i) => close ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]; c.moveTo(P[0][0], P[0][1]);
    for (let i = 0; i < (close ? n : n - 1); i++) { const a = at(i - 1), b = at(i), d = at(i + 1), e = at(i + 2); c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); }
    if (close) c.closePath();
  }
  // a shape in paper, so that what is behind does not show, and then its wash
  function body(c, s, K, tone, path, off = [0.035, 0.03]) {
    c.fillStyle = K.paper; c.beginPath(); path(); c.fill(); if (!tone) return;
    c.save(); c.beginPath(); path(); c.clip(); c.translate(off[0] * s, off[1] * s); c.beginPath(); path(); c.fillStyle = tone; c.fill(); c.restore();
  }
  const line = (c, w, col, path) => { c.beginPath(); path(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
  // tone: parallel lines, kept inside a shape
  function hatch(c, s, clip, ang, gap, w, col, a = 1) {
    c.save(); c.beginPath(); clip(); c.clip(); c.rotate(ang); c.beginPath(); gap = Math.max(gap, 1.7); for (let y = -s; y < s; y += gap) { c.moveTo(-s, y); c.lineTo(s, y); } c.lineWidth = w; c.strokeStyle = col; c.globalAlpha *= a; c.stroke(); c.restore();
  }
  const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }, speck = (c, x, y, r) => r < 0.75 ? c.fillRect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8) : dot(c, x, y, r);
  // everything but a disc: the shaded side of a round thing
  const moon = (c, s, r, dx, dy) => { c.rect(-s, -s, 2 * s, 2 * s); c.moveTo(dx + r, dy); c.arc(dx, dy, r, 0, TAU, true); };
  const turn = (v, a, b) => { const x = v[0] * Math.cos(a) + v[2] * Math.sin(a), z = -v[0] * Math.sin(a) + v[2] * Math.cos(a); return [x, v[1] * Math.cos(b) - z * Math.sin(b), v[1] * Math.sin(b) + z * Math.cos(b)]; };
  // land or sea, from a mask of two degrees to a cell
  const masks = new Map();
  function landOf(G) {
    if (!masks.has(G)) { const b = atob(G.b), m = new Uint8Array(G.w * G.h); for (let i = 0; i < m.length; i++) m[i] = b.charCodeAt(i >> 3) >> (7 - (i & 7)) & 1; masks.set(G, (lon, lat) => m[Math.min(G.h - 1, Math.floor((90 - lat) / 180 * G.h)) * G.w + ((Math.floor((lon + 180) / 360 * G.w) % G.w) + G.w) % G.w]); }
    return masks.get(G);
  }

  // ---- coming into being
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), mixed = (a, b, u) => a + (b - a) * u;
  const stage = (g, a, b) => { const u = clamp01((g - a) / (b - a)); return u * u * (3 - 2 * u); };              // from a to b of the way, eased at both ends
  const nth = (g, i, n, soft = 2) => clamp01((g * (n - 1 + soft) - i) / soft);                                    // the i-th of n pieces, one after another
  const slow = (u) => 1 - Math.pow(1 - clamp01(u), 3);                                                           // fast at first, and then it settles
  const past = (u) => (u >= 1 ? 1 : u <= 0 ? 0 : 1 + 2.3 * Math.pow(u - 1, 3) + 1.3 * Math.pow(u - 1, 2));       // a little past the mark, and back to it
  const bounce = (x) => { const n = 7.5625, d = 2.75; return x < 1 / d ? n * x * x : x < 2 / d ? n * (x -= 1.5 / d) * x + 0.75 : x < 2.5 / d ? n * (x -= 2.25 / d) * x + 0.9375 : n * (x -= 2.625 / d) * x + 0.984375; };
  // The plain ways of coming, for a thing that is not made of parts. Each moves the pen before the thing is drawn, and the caller puts it
  // back. Nothing is ever half transparent: ink is there or it is not
  const about = (c, s, x, y, kx, ky = kx) => { c.translate(x * s, y * s); c.scale(kx, ky); c.translate(-x * s, -y * s); };
  const comes = {
    bloom(c, s, g, spin = 0.6) { const k = past(g); c.rotate(-spin * (1 - slow(g))); c.scale(k, k); },
    drop(c, s, g, from = 0.8) { const k = past(clamp01(g / 0.22)); c.translate(0, -from * s * (1 - bounce(clamp01(g)))); c.scale(k, k); },
    nearer(c, s, g, dx, dy = 0, x = 0, y = 0.47) { const u = slow(g); c.translate(dx * s * (1 - u), dy * s * (1 - u)); about(c, s, x, y, Math.min(1, u * 1.04)); },
    swing(c, s, g, a, x, y) { const k = slow(g * 1.2); c.translate(x * s, y * s); c.rotate(a * (1 - past(g))); c.scale(k, k); c.translate(-x * s, -y * s); },
    sprout(c, s, g, x, y, a = -0.7) { const k = past(g); c.translate(x * s, y * s); c.rotate(a * (1 - slow(g))); c.scale(k, k); c.translate(-x * s, -y * s); },
    built(c, s, g, top, foot) { const y = mixed(foot, top, stage(g, 0, 1)); c.beginPath(); c.rect(-3 * s, y * s, 6 * s, (foot - y) * s); c.clip(); },
    opened(c, s, g) { c.scale(past(g), 0.86 + 0.14 * slow(g)); },
    // a planet turns, and its new face comes round the edge of it
    round(c, s, g) { const r = s * 0.53, u = stage(g, 0, 1), q = Math.cos(Math.PI * u) * r; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); c.ellipse(0, 0, Math.abs(q), r, 0, Math.PI / 2, -Math.PI / 2, q > 0); c.closePath(); c.clip(); },
  };
  // the part of a line between two fractions of its length
  function between(P, a, b) {
    let n = 0; const D = [0]; for (let i = 1; i < P.length; i++) D.push(n += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    a = clamp01(a) * n; b = clamp01(b) * n; const o = [], at = (d) => { let i = 1; while (i < P.length - 1 && D[i] < d) i++; const u = (d - D[i - 1]) / (D[i] - D[i - 1] || 1); return [mixed(P[i - 1][0], P[i][0], u), mixed(P[i - 1][1], P[i][1], u)]; };
    if (b - a < 1e-6) return o; o.push(at(a)); for (let i = 0; i < P.length; i++) if (D[i] > a && D[i] < b) o.push(P[i]); o.push(at(b)); return o;
  }

  // ---- worked out once
  const cloud = once(() => { const r = seeded(4), o = []; let k = 0; while (o.length < 330 && k++ < 60000) { const q = r() * 8.6, p = q * q * (2 - q) * (2 - q) * Math.exp(-q); if (r() * 1.55 < p * (q < 2 ? 6.5 : 1)) o.push([q / 8.6, r() * TAU, r() < 0.5 ? 1 : -1, 0.6 + r() * 0.6]); } return o; });
  const stars = once(() => {
    const r = seeded(17), o = [], g = () => (r() + r() + r() - 1.5) / 1.5;
    for (let i = 0; i < 620; i++) { const u = Math.pow(r(), 0.62), q = 0.10 + 0.90 * u, th = Math.log(q / 0.10) * 1.95 + (i % 2) * Math.PI + g() * (0.62 - 0.22 * u); o.push([q * (1 + g() * 0.05), th, r() < 0.07 ? 1.5 : 0.7 + r() * 0.45]); }
    for (let i = 0; i < 230; i++) o.push([Math.pow(r(), 0.75) * 0.98, r() * TAU, 0.5 + r() * 0.25]);
    for (let i = 0; i < 170; i++) o.push([Math.abs(g()) * 0.17, r() * TAU, 0.85]);
    return o;
  });
  const oak = once(() => {
    const r = seeded(9), B = [], L = [];
    (function grow(x, y, a, l, d) { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l, bend = (r() - 0.5) * l * 0.25; B.push([x, y, (x + x1) / 2 - Math.sin(a) * bend, (y + y1) / 2 + Math.cos(a) * bend, x1, y1, d]);
      if (d >= 6 || l < 0.03) { for (let i = 0; i < 5; i++) L.push([x1 + (r() - 0.5) * 0.1, y1 + (r() - 0.5) * 0.09, 0.5 + r() * 0.6]); return; }
      const n = d < 1 ? 3 : r() < 0.4 ? 3 : 2; for (let i = 0; i < n; i++) grow(x1, y1, a + (i / (n - 1) - 0.5) * 2 * (d < 1 ? 0.62 : 0.52) + (r() - 0.5) * 0.35, l * (0.66 + r() * 0.16), d + 1);
    })(0, 0.5, -Math.PI / 2, 0.27, 0);
    return { B, L };
  });
  const tracks = once(() => { // charged particles in a magnetic field: they lose speed, so they curl in
    const run = (x, y, a, k, grow, n) => { const P = [[x, y]]; for (let i = 0; i < n; i++) { a += k * 0.012; k *= grow; x += Math.cos(a) * 0.012; y += Math.sin(a) * 0.012; P.push([x, y]); } return P; };
    return [[1.15, run(-0.64, 0.17, -0.10, 0.05, 1, 28)], [1, run(-0.305, 0.13, -0.58, 0.14, 1, 76)], [1, run(-0.305, 0.13, 0.36, -0.22, 1, 74)], [0.85, run(-0.305, 0.13, -0.98, 5.6, 1.0112, 176)], [0.85, run(-0.305, 0.13, 0.86, -6.6, 1.0126, 150)], [0.8, run(-0.305, 0.13, -1.75, -1.4, 1.004, 46)], [0.75, run(0.17, 0.02, -0.02, -1.2, 1.012, 42)], [0.75, run(0.17, 0.02, 0.16, 1.5, 1.012, 40)]];
  });
  const ico = once(() => { const f = (1 + Math.sqrt(5)) / 2, V = []; for (const a of [-1, 1]) for (const b of [-f, f]) V.push([0, a, b], [a, b, 0], [b, 0, a]); const E = [], n = Math.hypot(1, f), F = []; const near = (i, j) => Math.abs(Math.hypot(V[i][0] - V[j][0], V[i][1] - V[j][1], V[i][2] - V[j][2]) - 2) < 1e-6; for (let i = 0; i < 12; i++) for (let j = 0; j < i; j++) if (near(i, j)) { E.push([i, j]); for (let k = 0; k < j; k++) if (near(i, k) && near(j, k)) F.push([i, j, k]); } return { V: V.map((v) => v.map((q) => q / n)), E, F }; });
  const spray = once(() => { const r = seeded(31), o = []; for (let i = 0; i < 900; i++) { const a = r() * TAU, q = 0.30 + 0.27 * Math.pow(r(), 0.8); o.push([Math.cos(a) * q * 1.02, Math.sin(a) * q * 1.08 + 0.02, 0.5 + r() * 0.8]); } return o; });
  const spiral = once(() => { const n = 23 * 23, isP = (k) => { if (k < 2) return false; for (let d = 2; d * d <= k; d++) if (k % d === 0) return false; return true; }, o = []; let x = 0, y = 0, dx = 1, dy = 0, run = 1, left = 1, turns = 0; for (let k = 1; k <= n; k++) { o.push([x, y, isP(k)]); x += dx; y += dy; if (--left === 0) { [dx, dy] = [dy, -dx]; if (++turns % 2 === 0) run++; left = run; } } return o; });
  const storm = once(() => { let x = 0.6, y = 1, z = 22; const o = [], h = 0.006; for (let i = 0; i < 3600; i++) { const dx = 10 * (y - x), dy = x * (28 - z) - y, dz = x * y - 8 / 3 * z; x += dx * h; y += dy * h; z += dz * h; if (i > 300) o.push([x / 46 + y / 260, 0.53 - z / 48]); } return o; });
  const pits = [[-0.20, -0.16, 0.13], [0.16, 0.12, 0.10], [0.10, -0.26, 0.07], [-0.12, 0.22, 0.09], [0.29, -0.09, 0.06], [-0.34, 0.08, 0.055], [-0.02, -0.02, 0.05], [0.02, 0.37, 0.05], [0.30, 0.25, 0.05]];

  return {
    // ================= simple things, from the smallest to the largest
    particle(c, s, t, K, g = 1) { // two particles meet, and what comes of it curls in a magnetic field. At rest it happens again every few seconds
      const w = weight(s), k = 0.98 * s, every = 6.2, n = Math.floor(t / every), q = t - n * every, T = tracks(), on = [[0, 0.3], [0.3, 0.8], [0.3, 0.8], [0.3, 1], [0.3, 1], [0.3, 0.7], [0.6, 1], [0.6, 1]];
      const event = (n, g, a) => {
        c.save(); c.globalAlpha *= a; if (n % 2) { c.translate(0, 0.26 * k); c.scale(1, -1); } c.lineCap = "round"; c.lineJoin = "round";
        T.forEach(([u, P], i) => { const m = Math.ceil(P.length * clamp01((g - on[i][0]) / (on[i][1] - on[i][0]))); if (m > 1) line(c, w * u, K.ink, () => poly(c, pts(m < P.length ? P.slice(0, m) : P, k), false)); });
        if (g > 0.28) { c.fillStyle = K.ink; dot(c, -0.305 * k, 0.13 * k, w * 1.5); } c.restore();
      };
      // the last one is still fading as the next begins, so that the place is never empty
      if (g >= 1 && n > 0 && q < 1.3) { if (q < 0.9) event(n - 1, 1, 1 - q / 0.9); event(n, clamp01((q - 0.15) / 1.15), 1); } else event(n, g, 1);
    },
    atom(c, s, t, K, g = 1) { // the cloud of an electron, closing in on its nucleus
      c.fillStyle = K.ink; const k = Math.max(0.5, s / 74), e = slow(g), R = s * 0.56 * (1 + 0.8 * (1 - e)), P = cloud(), n = P.length * g; let i = 0, j = 0;
      for (const [q, a, d, r] of P) { if (++j > n) break; if (s < 64 && i++ % 5 > 2 && q > 0.24) continue; const an = a + d * (t * 0.13 + (e - 1) * 1.6) / (0.3 + q); speck(c, Math.cos(an) * q * R, Math.sin(an) * q * R, r * k * (0.86 + 0.24 * Math.sin(t * 2.4 + j * 1.7))); }
      dot(c, 0, 0, Math.max(1.3, s * 0.035) * past(clamp01(g * 2.5)));
    },
    molecule(c, s, t, K, g = 1) { // caffeine, one atom after another
      const w = weight(s), k = s * 0.24, A = [["C", 0, 1], ["C", 0.866, 0.5], ["C", 0.866, -0.5], ["N", 0, -1], ["C", -0.866, -0.5], ["N", -0.866, 0.5], ["O", 0, 2.02], ["O", -1.75, -1.0], ["C", -1.75, 1.0], ["C", 0, -2.02], ["N", 1.817, 0.809], ["C", 2.405, 0], ["N", 1.817, -0.809], ["C", 2.13, 1.77]], B = [[0, 1], [1, 2, 1], [2, 3], [3, 4], [4, 5], [5, 0], [0, 6, 1], [4, 7, 1], [5, 8], [3, 9], [1, 10], [10, 11], [11, 12, 1], [12, 2], [10, 13]];
      c.save(); c.rotate(-0.24 + 0.06 * Math.sin(t * 0.6) - 0.8 * (1 - slow(g))); const u = (i) => past(nth(g, i, A.length, 5)), p = (i) => [(A[i][1] - 0.33 + 0.045 * Math.sin(t * 2.3 + i * 1.9)) * k, (-A[i][2] + 0.045 * Math.cos(t * 2 + i * 2.7)) * k]; c.lineCap = "round";
      for (const [i, j, two] of B) { const m = Math.min(1, u(i), u(j)); if (m <= 0) continue; const a = p(i), e = p(j), b = [mixed(a[0], e[0], m), mixed(a[1], e[1], m)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * k * 0.10, ny = -(b[0] - a[0]) / l * k * 0.10; line(c, w * 0.95, K.ink, () => { for (const d of two ? [-1, 1] : [0]) { c.moveTo(a[0] + nx * d, a[1] + ny * d); c.lineTo(b[0] + nx * d, b[1] + ny * d); } }); }
      A.forEach(([e], i) => { const [x, y] = p(i), r = k * (e === "C" ? 0.34 : 0.37) * u(i), ball = () => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }; if (r <= 0) return; if (e === "C") { c.fillStyle = K.ink; c.beginPath(); ball(); c.fill(); c.fillStyle = K.paper; c.beginPath(); c.arc(x - r * 0.32, y - r * 0.34, r * 0.24, 0, TAU); c.fill(); } else { body(c, r, K, e === "O" ? K.tone.warm : K.tone.matter, ball, [0, 0]); line(c, w * 0.95, K.ink, ball); } });
      c.restore();
    },
    snowflake(c, s, t, K, g = 1) { // its arms grow outward, and branch as they go
      const w = weight(s), e = slow(g); c.save(); c.rotate(t * 0.08 - 0.9 * (1 - e)); c.lineCap = "round";
      for (let k = 0; k < 6; k++) { c.save(); c.rotate(k * TAU / 6); line(c, w, K.ink, () => { c.moveTo(0, 0); c.lineTo(0, -s * 0.5 * e); });
        line(c, w * 0.72, K.ink, () => { for (const [u, l0] of [[0.17, 0.07], [0.27, 0.125], [0.36, 0.1], [0.43, 0.055]]) { const l = l0 * stage(g, u * 1.5, u * 1.5 + 0.35); if (l > 0) for (const d of [-1, 1]) { c.moveTo(0, -s * u); c.lineTo(d * s * l * 0.866, -s * (u + l * 0.5)); } } if (g > 0.3) { c.moveTo(-s * 0.052, -s * 0.09); c.lineTo(0, -s * 0.12); c.lineTo(s * 0.052, -s * 0.09); } }); c.restore(); }
      c.restore();
    },
    stone(c, s, t, K, g = 1) { if (g < 1) comes.drop(c, s, g);
      const w = weight(s), O = pts([[-0.60, 0.33], [-0.655, 0.06], [-0.44, -0.23], [-0.10, -0.37], [0.27, -0.33], [0.53, -0.10], [0.665, 0.17], [0.55, 0.36], [0.06, 0.405], [-0.38, 0.39]], s), [a, b, d, e] = pts([[-0.20, -0.11], [0.21, -0.13], [0.15, 0.16], [-0.30, 0.15]], s), out = () => poly(c, O); c.lineJoin = "round"; c.lineCap = "round";
      body(c, s, K, K.tone.matter, out);
      c.save(); c.beginPath(); out(); c.clip();
      hatch(c, s, () => poly(c, [b, O[5], O[6], O[7], d]), 1.05, s * 0.040, w * 0.6, K.ink, 0.9);
      hatch(c, s, () => poly(c, [e, d, O[7], O[8], O[9], O[0]]), 0.10, s * 0.044, w * 0.55, K.ink, 0.75);
      hatch(c, s, () => poly(c, [a, b, d, e]), -0.95, s * 0.075, w * 0.45, K.ink, 0.55);
      hatch(c, s, () => poly(c, [O[4], O[5], b]), 1.05, s * 0.062, w * 0.5, K.ink, 0.7);
      line(c, w * 0.75, K.ink, () => { poly(c, [O[2], a, b, O[4]], false); poly(c, [O[3], a, e, O[0]], false); poly(c, [b, d, e], false); poly(c, [b, O[5]], false); poly(c, [d, O[7]], false); poly(c, [O[1], e], false); });
      c.restore(); line(c, w * 1.2, K.ink, out);
    },
    person(c, s, t, K, u = 1) { // walking, seen from the side
      if (u < 1) comes.nearer(c, s, u, -0.7); const g = Math.sin(t * 3.3), limb = (x, y, a, l, r0, r1) => { const X = x + Math.sin(a) * l, Y = y + Math.cos(a) * l, nx = Math.cos(a), ny = -Math.sin(a); c.beginPath(); c.moveTo(x + nx * r0, y + ny * r0); c.lineTo(X + nx * r1, Y + ny * r1); c.arc(X, Y, r1, -a, -a + Math.PI); c.lineTo(x - nx * r0, y - ny * r0); c.arc(x, y, r0, -a + Math.PI, -a + TAU); c.fill(); return [X, Y]; };
      c.save(); c.scale(s, s); c.fillStyle = K.person || K.ink; const hip = [0, 0.005];
      const leg = (a, k, foot) => { const q = limb(hip[0], hip[1], a, 0.225, 0.047, 0.031), f = limb(q[0], q[1], a - k, 0.225, 0.031, 0.016); limb(f[0], f[1], Math.PI / 2 + foot, 0.062, 0.017, 0.010); };
      const arm = (a, k) => { const q = limb(0.004, -0.292, a, 0.145, 0.024, 0.017), f = limb(q[0], q[1], a + k, 0.135, 0.017, 0.011); dot(c, f[0], f[1], 0.014); };
      arm(-0.36 * g - 0.02, 0.22); leg(0.40 * g, 0.10 + 0.28 * Math.max(0, -g), 0.10 * g); leg(-0.40 * g, 0.10 + 0.28 * Math.max(0, g), -0.10 * g);
      c.beginPath(); flow(c, [[-0.030, -0.350], [0.020, -0.352], [0.050, -0.300], [0.062, -0.225], [0.046, -0.130], [0.048, -0.040], [0.046, 0.028], [0, 0.046], [-0.050, 0.030], [-0.058, -0.030], [-0.040, -0.130], [-0.054, -0.225], [-0.056, -0.300]], true); c.fill();
      limb(0.002, -0.335, Math.PI - 0.12, 0.05, 0.024, 0.021); c.beginPath(); c.ellipse(0.014, -0.432, 0.047, 0.060, 0.16, 0, TAU); c.fill(); c.beginPath(); c.moveTo(0.055, -0.440); c.lineTo(0.070, -0.420); c.lineTo(0.052, -0.408); c.fill(); arm(0.36 * g + 0.02, 0.26); c.restore();
    },
    earth(c, s, t, K, g = 1, G = K.geo) { if (g < 1) comes.round(c, s, g);
      const r = s * 0.5, w = weight(s), l0 = 0.12 - t * 0.09, b0 = 0.36, sb = Math.sin(b0), cb = Math.cos(b0), disc = () => { c.moveTo(r, 0); c.arc(0, 0, r, 0, TAU); }, on = landOf(G.mask);
      body(c, s, K, K.tone.sea, disc, [0.05, 0.04]);
      const at = (lon, lat) => { const l = lon * Math.PI / 180 - l0, b = lat * Math.PI / 180, x = Math.cos(b) * Math.sin(l), y0 = Math.sin(b), z0 = Math.cos(b) * Math.cos(l); return [x * r, -(y0 * cb - z0 * sb) * r, y0 * sb + z0 * cb]; };
      const land = (x, y) => { const X = x / r, Y = -y / r, q = 1 - X * X - Y * Y; if (q <= 0) return 0; const z = Math.sqrt(q), y0 = Y * cb + z * sb, z0 = z * cb - Y * sb; return on((Math.atan2(X, z0) + l0) * 180 / Math.PI, Math.asin(y0) * 180 / Math.PI); };
      const gap = Math.max(1.8, s * 0.034), ca = Math.cos(-0.5), sa = Math.sin(-0.5), st = Math.max(0.9, s * 0.014);
      c.lineCap = "butt"; line(c, w * 0.62, K.ink, () => { for (let v = -r; v < r; v += gap) { let pen = false; for (let u = -r; u <= r; u += st) { const x = u * ca - v * sa, y = u * sa + v * ca, l = land(x, y); if (l && !pen) { c.moveTo(x, y); pen = true; } else if (!l && pen) { c.lineTo(x, y); pen = false; } } } });
      c.lineJoin = "round"; line(c, w * 0.72, K.ink, () => { for (const L of G.land) { const n = L.length; let pen = false; for (let i = 0; i <= n; i += 2) { const p = at(L[i % n], L[(i + 1) % n]); if (p[2] > 0.03) { pen ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); pen = true; } else pen = false; } } });
      c.save(); c.beginPath(); disc(); c.clip(); hatch(c, s, () => moon(c, s, r * 1.10, -r * 0.30, -r * 0.24), 0.62, s * 0.032, w * 0.55, K.ink, 0.75); c.restore(); line(c, w * 1.15, K.ink, disc);
    },
    sun(c, s, t, K, g = 1) { // it lights, and then it shines
      if (g < 0.04) return; const r = s * 0.235 * past(stage(g, 0, 0.6)), far = stage(g, 0.35, 1), w = weight(s), disc = () => { c.moveTo(r, 0); c.arc(0, 0, r, 0, TAU); }; c.lineCap = "round";
      for (let i = 0; i < 48; i++) { const a = i / 48 * TAU + t * 0.03, long = i % 4 === 0 ? 1 : i % 2 === 0 ? 0.70 : 0.42, l = (0.07 + 0.17 * long) * (1 + 0.13 * Math.sin(t * 1.7 + i * 2.4)) * far; if (l > 0) line(c, w * (i % 4 === 0 ? 0.95 : 0.6), K.ink, () => { c.moveTo(Math.cos(a) * r * 1.20, Math.sin(a) * r * 1.20); c.lineTo(Math.cos(a) * (r * 1.20 + l * s), Math.sin(a) * (r * 1.20 + l * s)); }); }
      body(c, s, K, K.tone.warm, disc); c.save(); c.beginPath(); disc(); c.clip(); hatch(c, s, () => moon(c, s, r, -r * 0.22, -r * 0.22), 0.7, s * 0.034, w * 0.55, K.ink, 0.7); c.restore(); line(c, w * 1.1, K.ink, disc);
    },
    galaxy(c, s, t, K, g = 1) { // it winds itself out from the middle
      c.save(); c.rotate(-0.40); c.fillStyle = K.ink; const k = Math.max(0.42, s / 104), e = slow(g), sp = t * 0.10 - 2.6 * (1 - e), R = s * 0.68 * (0.1 + 0.9 * e), n = stars().length * clamp01(g * 1.25); let i = 0, j = 0;
      for (const [q, th, r] of stars()) { if (++j > n) break; if (s < 72 && i++ % 5 > 2 && r < 1.4) continue; const a = th - sp; speck(c, Math.cos(a) * q * R, Math.sin(a) * q * R * 0.44, r * k); }
      { const m = past(clamp01(g * 2)); c.beginPath(); c.ellipse(0, 0, s * 0.062 * m, s * 0.040 * m, 0, 0, TAU); c.fill(); } c.restore();
    },

    // ================= living things
    dna(c, s, t, K, g = 1) { // it is written from one end to the other
      const w = weight(s), A = s * 0.15, n = 72, tw = 1.55, ph = t * 0.7; c.save(); c.rotate(0.42); c.lineCap = "round";
      const at = (i, o) => { const u = i / n, a = u * TAU * tw + ph + o; return [Math.sin(a) * A, (u - 0.5) * s * 1.06, Math.cos(a)]; };
      line(c, w * 0.7, K.ink, () => { for (let i = 3; i < n * g; i += 5) { const a = at(i, 0), b = at(i, 2.5); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } });
      const strand = (front, o) => { for (let i = 0; i < n * g; i++) { const a = at(i, o), b = at(i + 1, o); if ((a[2] + b[2] > 0) === front) { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } } };
      for (const o of [0, 2.5]) line(c, w * 0.95, K.ink, () => strand(false, o)); for (const o of [0, 2.5]) { c.lineCap = "butt"; line(c, w * 3.8, K.paper, () => strand(true, o)); c.lineCap = "round"; line(c, w * 1.7, K.ink, () => strand(true, o)); }
      c.restore();
    },
    cell(c, s, t, K, g = 1) { if (g < 1) comes.bloom(c, s, g, 0.5);
      const w = weight(s), n = 12, rim = (g) => { const P = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = 1 + 0.05 * Math.sin(a * 3 + t * 0.8) + 0.03 * Math.sin(a * 5 - t * 0.6); P.push([Math.cos(a) * s * 0.58 * q * g, Math.sin(a) * s * 0.47 * q * g]); } return P; }, R = rim(1), out = () => flow(c, R, true);
      body(c, s, K, K.tone.life, out); line(c, w * 1.15, K.ink, out); const I = rim(0.92); line(c, w * 0.5, K.ink, () => flow(c, I, true));
      const nx = -0.10 * s, ny = 0.01 * s, nr = 0.19 * s, nuc = () => { c.moveTo(nx + nr, ny); c.ellipse(nx, ny, nr, nr * 0.92, 0, 0, TAU); }; c.fillStyle = K.paper; c.beginPath(); nuc(); c.fill(); hatch(c, s, nuc, 0.7, s * 0.042, w * 0.55, K.ink, 0.7); line(c, w * 0.9, K.ink, nuc); c.fillStyle = K.ink; dot(c, nx + nr * 0.2, ny - nr * 0.15, nr * 0.32);
      for (const [r0, a0, a1] of [[1.28, -0.9, 0.9], [1.5, -0.7, 0.75], [1.72, -0.45, 0.6]]) line(c, w * 0.6, K.ink, () => c.ellipse(nx, ny, nr * r0, nr * r0 * 0.92, 0, a0, a1));
      for (const [x, y, a] of [[0.36, -0.16, 0.5], [0.33, 0.21, -0.5], [-0.30, -0.27, -0.45], [-0.12, 0.33, 0.15]]) { c.save(); c.translate(x * s, y * s); c.rotate(a + 0.1 * Math.sin(t + x * 9)); line(c, w * 0.7, K.ink, () => c.ellipse(0, 0, s * 0.078, s * 0.036, 0, 0, TAU)); if (s > 44) line(c, w * 0.5, K.ink, () => { for (let i = -2; i <= 2; i++) { c.moveTo(i * s * 0.024, -s * 0.026); c.lineTo(i * s * 0.024, s * 0.018); } }); c.restore(); }
      for (const [x, y] of [[0.12, 0.34], [0.45, 0.03], [-0.42, 0.10], [0.06, -0.37]]) line(c, w * 0.55, K.ink, () => c.arc(x * s, y * s, s * 0.022, 0, TAU));
    },
    ant(c, s, t, K, u = 1) {
      const w = weight(s); c.save(); c.rotate(0.5); if (u < 1) comes.nearer(c, s, u, 0, 0.9, 0, 0); c.lineCap = "round"; c.lineJoin = "round"; const g = (i) => 0.035 * Math.sin(t * 6 + i * 2.1);
      line(c, w * 0.85, K.ink, () => { for (const d of [-1, 1]) { for (const [i, y, kx, ky, fx, fy] of [[0, -0.07, 0.17, -0.20, 0.31, -0.33], [1, -0.02, 0.21, 0.00, 0.37, 0.03], [2, 0.03, 0.17, 0.14, 0.31, 0.36]]) { c.moveTo(d * 0.03 * s, y * s); c.lineTo(d * kx * s, (ky + g(i + d)) * s); c.lineTo(d * fx * s, (fy + g(i + d) * 1.4) * s); } c.moveTo(d * 0.03 * s, -0.27 * s); c.lineTo(d * 0.10 * s, -0.37 * s); c.lineTo(d * (0.15 + g(d) * 0.4) * s, -0.47 * s); } });
      c.fillStyle = K.ink; for (const [y, rx, ry] of [[-0.215, 0.072, 0.082], [-0.04, 0.048, 0.105], [0.215, 0.092, 0.145]]) { c.beginPath(); c.ellipse(0, y * s, rx * s, ry * s, 0, 0, TAU); c.fill(); }
      line(c, w * 0.6, K.paper, () => { for (const y of [0.13, 0.19, 0.25]) { c.moveTo(0.08 * s, y * s + 0.012 * s); c.ellipse(0, y * s, 0.082 * s, 0.03 * s, 0, 0.3, Math.PI - 0.3); } }); c.restore();
    },
    leaf(c, s, t, K, g = 1) {
      const w = weight(s), N = 26; c.save(); if (g < 1) comes.sprout(c, s, g, -0.40, 0.52); c.rotate(0.05 * Math.sin(t * 0.9) + 0.02 * Math.sin(t * 2.3)); const mid = (u) => [(-0.30 + 0.62 * u + 0.10 * Math.sin(u * Math.PI)) * s, (0.40 - 0.88 * u) * s];
      const half = (d) => { const P = []; for (let i = 0; i <= N; i++) { const u = i / N, p = mid(u), q = mid(Math.min(1, u + 0.01)), r = mid(Math.max(0, u - 0.01)), l = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1, wd = 0.275 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.86) * s; P.push([p[0] + d * (q[1] - r[1]) / l * wd, p[1] - d * (q[0] - r[0]) / l * wd]); } return P; };
      const A = half(1), B = half(-1), M = []; for (let i = 0; i <= N; i++) M.push(mid(i / N)); const out = () => poly(c, [...A, ...B.slice().reverse()]); body(c, s, K, K.tone.life, out);
      const vein = (d, u) => { const i = Math.round(u * N), j = Math.min(N, i + Math.round(N * 0.17)), a = M[i], b = (d > 0 ? A : B)[j]; c.moveTo(a[0], a[1]); c.quadraticCurveTo((a[0] + b[0]) / 2 + (M[j][0] - a[0]) * 0.10, (a[1] + b[1]) / 2 + (M[j][1] - a[1]) * 0.02, b[0], b[1]); };
      const fine = s > 90 ? 46 : 24; c.save(); c.globalAlpha *= 0.85; line(c, w * 0.45, K.ink, () => { for (let i = 1; i < fine; i++) vein(-1, 0.03 + 0.80 * i / fine); }); c.restore(); line(c, w * 0.72, K.ink, () => { for (let i = 0; i < 7; i++) for (const d of [1, -1]) vein(d, 0.07 + i * 0.112); });
      c.lineJoin = "round"; c.lineCap = "round"; line(c, w * 1.05, K.ink, out); const st = mid(0); line(c, w * 1.3, K.ink, () => poly(c, [[st[0] - 0.10 * s, st[1] + 0.12 * s], st, ...M], false)); c.restore();
    },
    tree(c, s, t, K, g = 1) { // branch by branch, and then the leaves
      const { B, L } = oak(), w = weight(s), tall = g < 1 ? g * 9.5 : 99, leaves = L.length * stage(g, 0.62, 1), sway = (x, y) => [x * s * 0.94 + (0.5 - y) * s * (0.013 * Math.sin(t * 0.8 + y * 3) + 0.005 * Math.sin(t * 2.1 + x * 5)), y * s]; c.lineCap = "round";
      c.save(); const crown = 0.6 + 0.4 * stage(g, 0.4, 1); c.scale(crown, crown); c.fillStyle = K.tone.life; c.beginPath(); flow(c, pts([[-0.46, -0.03], [-0.44, -0.24], [-0.22, -0.42], [0.06, -0.48], [0.34, -0.36], [0.52, -0.12], [0.50, 0.08], [0.20, 0.02], [-0.10, 0.04], [-0.30, 0.08]], s * 1.02), true); if (g > 0.4) c.fill(); c.restore();
      for (const [x, y, mx, my, x1, y1, d] of B) { const u = clamp01(tall - d); if (u <= 0) continue; const a = sway(x, y), e = sway(x1, y1), n = sway(mx, my), b = u < 1 ? [mixed(a[0], e[0], u), mixed(a[1], e[1], u)] : e, m = u < 1 ? [mixed(a[0], n[0], u), mixed(a[1], n[1], u)] : n; line(c, w * Math.max(0.42, 3.0 * Math.pow(0.63, d)) * (g < 1 ? 0.5 + 0.5 * stage(g, 0, 0.8) : 1), K.ink, () => { c.moveTo(a[0], a[1]); c.quadraticCurveTo(m[0], m[1], b[0], b[1]); }); }
      c.fillStyle = K.ink; let i = 0; for (const [x, y, r] of L) { if (++i > leaves) break; const p = sway(x, y); speck(c, p[0], p[1], r * Math.max(0.48, s / 85) * 0.72); }
    },

    // ================= minds, and what they make
    brain(c, s, t, K, g = 1) { // it folds in on itself. At rest something is always running along one of the folds
      if (g < 1) comes.bloom(c, s, g, 0);
      const k = s / 80, w = weight(s), G = K.geo.brain, ink = K.mind || K.ink, at = (L) => pairs(L).map(([x, y]) => [(x - 50) * k, (y - 42) * k]); c.lineJoin = "round"; c.lineCap = "round";
      const stem = at([58, 60, 61, 70, 66, 82, 74, 82, 73, 72, 74, 62]), cb = () => { c.moveTo(45 * k, 20 * k); c.ellipse(31 * k, 20.5 * k, 14 * k, 9.4 * k, -0.18, 0, TAU); }, out = at(G.outline), rim = () => poly(c, out);
      body(c, s, K, K.tone.mind, () => flow(c, stem, true)); hatch(c, s, () => flow(c, stem, true), 1.3, s * 0.036, w * 0.55, ink, 0.7); line(c, w, ink, () => flow(c, stem));
      body(c, s, K, K.tone.mind, cb); hatch(c, s, cb, -0.12, s * 0.030, w * 0.55, ink, 0.9); line(c, w, ink, cb);
      body(c, s, K, K.tone.mind, rim, [0.03, 0.035]); G.folds.forEach((L, i) => { if (i < G.folds.length * stage(g, 0.3, 1)) line(c, w * 0.82, ink, () => flow(c, at(L))); }); if (g >= 1) for (let i = 0; i < 4; i++) { const p = t * 0.62 + i * 0.27, n = Math.floor(p), u = p - n, L = between(at(G.folds[(n * 11 + i * 17) % G.folds.length]), u * 1.6 - 0.6, u * 1.6); if (L.length > 1) line(c, w * 1.9, ink, () => poly(c, L, false)); } line(c, w * 1.3, ink, () => flow(c, at(G.sylvian))); line(c, w, ink, () => flow(c, at(G.central))); line(c, w * 1.25, ink, rim);
    },
    book(c, s, t, K, g = 1) { // it opens, and now and then a page is turned
      if (g < 1) comes.opened(c, s, g); const w = weight(s), k = s * 1.22, ink = K.mind || K.ink; c.lineJoin = "round"; c.lineCap = "round";
      const page = (d, o = 0) => { c.moveTo(0, -0.215 * k); c.bezierCurveTo(d * 0.10 * k, -0.315 * k, d * 0.30 * k, -0.300 * k, d * 0.50 * k, -0.235 * k); c.lineTo(d * 0.50 * k, (0.205 + o) * k); c.bezierCurveTo(d * 0.30 * k, (0.140 + o) * k, d * 0.10 * k, (0.125 + o) * k, 0, (0.225 + o) * k); };
      for (const o of [0.075, 0.05, 0.025, 0]) for (const d of [-1, 1]) { body(c, s, K, o ? null : K.tone.mind, () => page(d, o)); line(c, w * (o === 0.075 ? 1.15 : o ? 0.5 : 0.95), ink, () => page(d, o)); }
      const y = (u, v) => { const top = -0.215 - 0.090 * Math.sin(Math.pow(u, 0.7) * Math.PI) - 0.02 * u, bot = 0.225 - 0.085 * Math.sin(Math.pow(u, 0.75) * Math.PI) - 0.02 * u; return (top + (bot - top) * v) * k; }, rows = s < 60 ? 6 : 9;
      line(c, w * 0.62, ink, () => { for (const d of [-1, 1]) for (let i = 0; i < rows; i++) { const v = (i + 1) / (rows + 1), first = d < 0 && i < rows * 0.42, u0 = d < 0 ? (first ? 0.14 : 0.14) : 0.14, u1 = d < 0 ? (first ? 0.44 : 0.88) : (i === rows - 1 ? 0.5 : 0.88); for (let j = 0; j <= 8; j++) { const u = u0 + (u1 - u0) * j / 8; j ? c.lineTo(d * u * 0.5 * k, y(u, v)) : c.moveTo(d * u * 0.5 * k, y(u, v)); } } });
      c.save(); c.fillStyle = ink; c.font = `${0.26 * k}px "TS Display", "TS Roman", serif`; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillText("A", -0.345 * k, y(0.69, 0.47)); c.restore();
      hatch(c, s, () => { c.moveTo(0, -0.215 * k); c.bezierCurveTo(0.03 * k, -0.25 * k, 0.05 * k, -0.265 * k, 0.075 * k, -0.27 * k); c.lineTo(0.075 * k, 0.155 * k); c.bezierCurveTo(0.05 * k, 0.17 * k, 0.03 * k, 0.19 * k, 0, 0.225 * k); c.closePath(); }, 1.2, s * 0.045, w * 0.5, ink, 0.55); line(c, w, ink, () => { c.moveTo(0, -0.215 * k); c.lineTo(0, 0.225 * k); });
      const turn = (t % 7.5) / 1.4; if (g >= 1 && t > 7 && turn < 1) {
        const a = stage(turn, 0, 1) * Math.PI, x = Math.cos(a), up = Math.sin(a), d = x < 0 ? -1 : 1, leafy = () => { c.moveTo(0, -0.215 * k); c.bezierCurveTo(x * 0.10 * k, (-0.315 - 0.03 * up) * k, x * 0.32 * k, (-0.300 - 0.10 * up) * k, x * 0.50 * k, (-0.235 - 0.13 * up) * k); c.lineTo(x * 0.50 * k, (0.205 - 0.13 * up) * k); c.bezierCurveTo(x * 0.32 * k, (0.140 - 0.10 * up) * k, x * 0.10 * k, (0.125 - 0.03 * up) * k, 0, 0.225 * k); c.closePath(); };
        body(c, s, K, K.tone.mind, leafy, [0, 0]); const at = (u, v) => [x * u * 0.5 * k, y(u, v) - 0.13 * up * Math.pow(u, 1.3) * k];
        line(c, w * 0.62, ink, () => { for (let i = 0; i < rows; i++) { const v = (i + 1) / (rows + 1), u1 = d < 0 ? (i < rows * 0.42 ? 0.44 : 0.88) : i === rows - 1 ? 0.5 : 0.88; for (let j = 0; j <= 8; j++) { const q = at(0.14 + (u1 - 0.14) * j / 8, v); j ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } } });
        if (d < 0) { const q = at(0.69, 0.47); c.save(); c.translate(q[0], q[1]); c.scale(-x, 1); c.fillStyle = ink; c.font = `${0.26 * k}px "TS Display", "TS Roman", serif`; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillText("A", 0, 0); c.restore(); }
        line(c, w * 0.95, ink, leafy);
      }
    },
    violin(c, s, t, K, g = 1) {
      const w = weight(s), k = s * 1.16, ink = K.mind || K.ink; c.save(); if (g < 1) comes.swing(c, s, g, -1.1, 0.24, -0.42); c.rotate(0.52 + 0.022 * Math.sin(t * 1.1)); c.lineJoin = "round"; c.lineCap = "round";
      const side = [[0, -0.052], [0.052, -0.066], [0.118, -0.050], [0.153, 0.000], [0.150, 0.062], [0.118, 0.108], [0.140, 0.138], [0.100, 0.165], [0.089, 0.210], [0.103, 0.250], [0.152, 0.272], [0.178, 0.318], [0.188, 0.375], [0.160, 0.440], [0.090, 0.480], [0, 0.488]], P = pts(mirror(side).slice(1, -1), k), out = () => flow(c, [[0, -0.052 * k], ...P.slice(0, 14), [0, 0.488 * k], ...P.slice(16)], true);
      body(c, s, K, K.tone.mind, out); c.save(); c.beginPath(); out(); c.clip(); hatch(c, s, () => { c.moveTo(0.02 * k, 0.5 * k); c.lineTo(0.3 * k, 0.5 * k); c.lineTo(0.3 * k, -0.1 * k); c.lineTo(0.10 * k, -0.06 * k); c.lineTo(0.05 * k, 0.21 * k); c.lineTo(0.11 * k, 0.33 * k); c.closePath(); }, 0.55, s * 0.034, w * 0.5, ink, 0.7); c.restore(); line(c, w * 1.1, ink, out);
      c.fillStyle = ink; c.beginPath(); poly(c, pts([[-0.017, -0.37], [0.017, -0.37], [0.026, 0.115], [-0.026, 0.115]], k)); c.fill(); c.beginPath(); poly(c, pts([[-0.022, 0.300], [0.022, 0.300], [0.036, 0.425], [-0.036, 0.425]], k)); c.fill();
      line(c, w * 0.9, ink, () => { c.moveTo(-0.017 * k, -0.37 * k); c.lineTo(-0.014 * k, -0.44 * k); c.moveTo(0.017 * k, -0.37 * k); c.lineTo(0.014 * k, -0.44 * k); for (let i = 0; i <= 26; i++) { const a = i / 26 * 8.4 - 1.2, q = (0.032 - 0.026 * i / 26) * k; i ? c.lineTo(Math.cos(a) * q, -0.462 * k + Math.sin(a) * q) : c.moveTo(Math.cos(a) * q, -0.462 * k + Math.sin(a) * q); } for (const [y, d] of [[-0.392, -1], [-0.402, 1], [-0.418, -1], [-0.428, 1]]) { c.moveTo(0, y * k); c.lineTo(d * 0.055 * k, (y - 0.006) * k); } });
      line(c, w * 0.42, ink, () => { for (const d of [-1.5, -0.5, 0.5, 1.5]) { c.moveTo(d * 0.012 * k, 0.115 * k); c.lineTo(d * 0.018 * k, 0.232 * k); c.lineTo(d * 0.012 * k, 0.300 * k); } }); line(c, w * 1.2, ink, () => { c.moveTo(-0.046 * k, 0.232 * k); c.lineTo(0.046 * k, 0.232 * k); });
      line(c, w * 0.9, ink, () => { for (const d of [-1, 1]) { c.moveTo(d * 0.058 * k, 0.180 * k); c.bezierCurveTo(d * 0.034 * k, 0.176 * k, d * 0.090 * k, 0.272 * k, d * 0.062 * k, 0.272 * k); } }); c.restore();
    },
    phone(c, s, t, K, g = 1) { // it comes up into the hand, and lights
      if (g < 1) comes.nearer(c, s, g, 0, 0.3);
      const h = s, b = s * 0.49, r = s * 0.082, m = s * 0.024, box = (x, y, W, H, q) => { c.moveTo(x + q, y); c.arcTo(x + W, y, x + W, y + H, q); c.arcTo(x + W, y + H, x, y + H, q); c.arcTo(x, y + H, x, y, q); c.arcTo(x, y, x + W, y, q); c.closePath(); };
      c.fillStyle = K.mind || K.ink; c.beginPath(); box(-b / 2, -h / 2, b, h, r); c.fill(); c.fillStyle = K.paper; c.beginPath(); box(-b / 2 + m, -h / 2 + m, b - 2 * m, h - 2 * m, r - m); c.fill();
      if (K.screen && g > 0.45) { c.save(); c.clip(); c.globalAlpha *= stage(g, 0.45, 0.9); K.screen(c, -b / 2 + m, -h / 2 + m, b - 2 * m, h - 2 * m, t); c.restore(); }
      c.fillStyle = K.mind || K.ink; c.beginPath(); box(-s * 0.055, -h / 2 + m * 2.1, s * 0.11, s * 0.026, s * 0.013); c.fill();
    },
    temple(c, s, t, K, g = 1) { // from the ground up
      if (g < 1) comes.built(c, s, g, -0.5, 0.52);
      const w = weight(s), ink = K.mind || K.ink, q = (x, y, W, H) => c.rect(x * s, y * s, W * s, H * s); c.lineJoin = "miter"; const n = 6, x0 = -0.50, step = 1.0 / (n - 1) * 0.90, cw = 0.088;
      const ped = () => poly(c, pts([[-0.62, -0.18], [0, -0.45], [0.62, -0.18]], s)), all = () => { q(-0.64, 0.36, 1.28, 0.055); q(-0.68, 0.415, 1.36, 0.06); q(-0.60, 0.305, 1.20, 0.055); q(-0.60, -0.18, 1.20, 0.10); for (let i = 0; i < n; i++) q(x0 + i * step + 0.05 - cw / 2, -0.08, cw, 0.385); };
      body(c, s, K, K.tone.mind, ped); body(c, s, K, K.tone.mind, all, [0, 0]);
      hatch(c, s, () => { for (let i = 0; i < n - 1; i++) q(x0 + i * step + 0.05 + cw / 2, -0.08, step - cw, 0.385); }, 0, s * 0.026, w * 0.55, ink, 0.95);
      line(c, w * 0.45, ink, () => { for (let i = 0; i < n; i++) for (const d of [-0.16, 0.12, 0.30]) { const x = (x0 + i * step + 0.05 + cw * d) * s; c.moveTo(x, -0.05 * s); c.lineTo(x, 0.30 * s); } });
      hatch(c, s, () => poly(c, pts([[-0.42, -0.205], [0, -0.385], [0.42, -0.205]], s)), 0.9, s * 0.036, w * 0.5, ink, 0.75); line(c, w * 0.6, ink, () => poly(c, pts([[-0.45, -0.205], [0, -0.395], [0.45, -0.205]], s)));
      line(c, w * 0.55, ink, () => { for (let i = 0; i < 13; i++) { const x = (-0.54 + i * 0.09) * s; c.moveTo(x, -0.135 * s); c.lineTo(x, -0.085 * s); } c.moveTo(-0.60 * s, -0.135 * s); c.lineTo(0.60 * s, -0.135 * s); });
      line(c, w * 0.95, ink, () => { all(); ped(); });
    },
    ship(c, s, t, K, g = 1) { // it sails in, and lets its sails down
      const w = weight(s), ink = K.mind || K.ink, down = stage(g, 0.2, 0.9); if (g < 1) comes.nearer(c, s, g, 1.1); c.save(); c.translate(0, s * 0.016 * Math.sin(t * 1.3)); c.rotate(0.032 * Math.sin(t * 0.9)); c.lineJoin = "round"; c.lineCap = "round";
      line(c, w * 1.0, ink, () => { for (const [x, y] of [[-0.30, -0.36], [0.02, -0.50], [0.30, -0.34]]) { c.moveTo(x * s, 0.24 * s); c.lineTo(x * s, y * s); } c.moveTo(0.44 * s, 0.15 * s); c.lineTo(0.66 * s, 0.02 * s); });
      const sail = (x, y, W, H0) => { const H = H0 * (0.12 + 0.88 * down), P = () => { c.moveTo((x - W / 2) * s, y * s); c.lineTo((x + W / 2) * s, y * s); c.quadraticCurveTo((x + W / 2 + 0.075) * s, (y + H * 0.55) * s, (x + W / 2 + 0.01) * s, (y + H) * s); c.quadraticCurveTo((x + 0.05) * s, (y + H * 0.86) * s, (x - W / 2 + 0.01) * s, (y + H) * s); c.quadraticCurveTo((x - W / 2 + 0.065) * s, (y + H * 0.5) * s, (x - W / 2) * s, y * s); c.closePath(); }; body(c, s, K, K.tone.mind, P); c.save(); c.beginPath(); P(); c.clip(); hatch(c, s, () => c.rect((x + W * 0.10) * s, y * s, W * s, H * s), Math.PI / 2, s * 0.034, w * 0.45, ink, 0.7); c.restore(); line(c, w * 0.85, ink, P); };
      sail(-0.32, -0.30, 0.22, 0.19); sail(-0.34, -0.08, 0.28, 0.23); sail(0, -0.43, 0.24, 0.20); sail(-0.01, -0.20, 0.32, 0.33); sail(0.28, -0.28, 0.20, 0.17); sail(0.28, -0.08, 0.25, 0.22);
      const J = () => poly(c, pts([[0.44, -0.14], [0.655, 0.02], [0.45, 0.13]], s)); body(c, s, K, K.tone.mind, J); line(c, w * 0.8, ink, J);
      const hull = () => { c.moveTo(-0.60 * s, 0.13 * s); c.lineTo(-0.40 * s, 0.15 * s); c.quadraticCurveTo(0, 0.26 * s, 0.50 * s, 0.14 * s); c.quadraticCurveTo(0.46 * s, 0.34 * s, 0.36 * s, 0.40 * s); c.lineTo(-0.46 * s, 0.40 * s); c.quadraticCurveTo(-0.56 * s, 0.30 * s, -0.60 * s, 0.13 * s); c.closePath(); }; c.fillStyle = K.paper; c.beginPath(); hull(); c.fill(); hatch(c, s, hull, -0.02, s * 0.036, w * 0.8, ink, 1); line(c, w * 1.1, ink, hull); c.restore();
      line(c, w * 0.7, ink, () => { for (const [y, a0, b, v] of [[0.42, -0.72, 0.68, 0.05], [0.465, -0.52, 0.80, 0.035], [0.505, -0.66, 0.40, 0.06]]) for (let x = a0 - ((t * v) % 0.14) + 0.07; x < b - 0.05; x += 0.14) { c.moveTo(x * s, y * s); c.quadraticCurveTo((x + 0.035) * s, (y - 0.022) * s, (x + 0.07) * s, y * s); c.quadraticCurveTo((x + 0.105) * s, (y + 0.02) * s, (x + 0.125) * s, y * s); } });
    },
    city(c, s, t, K, g = 1) { // one house after another
      const w = weight(s), ink = K.mind || K.ink, base = 0.44 * s, T = [[-0.66, 0.13, 0.30], [-0.52, 0.12, 0.52], [-0.39, 0.10, 0.38], [-0.28, 0.15, 0.70], [-0.12, 0.10, 0.46], [-0.01, 0.17, 0.92], [0.17, 0.12, 0.58], [0.30, 0.15, 0.76], [0.46, 0.10, 0.42], [0.57, 0.12, 0.27]]; c.lineJoin = "round";
      const up = (i) => past(nth(g, [3, 8, 1, 5, 2, 7, 4, 6, 0, 9][i], 10, 5)); T.forEach(([x, W, H], i) => { const h = H * s * 0.92 * up(i), X = x * s, Y = base - h, B = W * s, all = () => c.rect(X, Y, B, h); body(c, s, K, i % 3 ? null : K.tone.mind, all, [0, 0]); hatch(c, s * 2, () => c.rect(X + B * 0.55, Y, B * 0.45, h), i % 2 ? 0 : Math.PI / 2, s * 0.034, w * 0.5, ink, 0.8); line(c, w * 0.85, ink, () => { all(); c.moveTo(X + B * 0.55, Y); c.lineTo(X + B * 0.55, base); }); if (s > 60 && g >= 1) { c.fillStyle = ink; for (let y = Y + s * 0.05; y < base - s * 0.03; y += s * 0.055) for (let k = 0; k < 2; k++) c.fillRect(X + B * (0.13 + k * 0.2), y, B * 0.09, s * 0.02); } });
      line(c, w, ink, () => { if (g > 0.85) { c.moveTo(0.075 * s, base - 0.846 * s); c.lineTo(0.075 * s, base - 0.95 * s); } const e = slow(g * 2.5); c.moveTo(-0.74 * s * e, base); c.lineTo(0.76 * s * e, base); });
    },
    eye(c, s, t, K, g = 1) { // it opens, looks about, and blinks
      const w = weight(s), ink = K.mind || K.ink, k = s * 1.02, b = (t + 1.4) % 5.1, shut = g >= 1 && b < 0.26 ? Math.sin(b / 0.26 * Math.PI) : 0, o = g < 1 ? past(stage(g, 0.1, 0.9)) : 1 - 0.94 * shut, U = (hi, lo) => mixed(lo, hi, o) * k; if (g < 1) c.scale(slow(g / 0.25), 1);
      c.lineCap = "round"; c.lineJoin = "round"; const over = () => { c.moveTo(-0.62 * k, 0.09 * k); c.bezierCurveTo(-0.40 * k, U(-0.24, 0.26), 0.16 * k, U(-0.42, 0.36), 0.60 * k, 0.02 * k); }, lid = () => { over(); c.bezierCurveTo(0.30 * k, 0.30 * k, -0.28 * k, 0.36 * k, -0.62 * k, 0.09 * k); c.closePath(); };
      const look = (n) => 0.075 * Math.sin(n * 2.6 + Math.sin(n * 5.1)), n = Math.floor(t / 1.7), u = stage(t / 1.7 - n, 0, 0.13), x = (0.03 + mixed(look(n - 1), look(n), u)) * k, y = -0.015 * k, r = 0.235 * k;
      c.fillStyle = K.paper; c.beginPath(); lid(); c.fill(); c.save(); c.beginPath(); lid(); c.clip(); c.fillStyle = K.tone.mind; dot(c, x, y, r); line(c, w * 0.6, ink, () => { const n = s > 60 ? 56 : 34; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = i % 3 ? 0.62 : 0.48; c.moveTo(x + Math.cos(a) * r * q, y + Math.sin(a) * r * q); c.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95); } }); line(c, w * 1.05, ink, () => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }); c.fillStyle = ink; dot(c, x, y, r * 0.44); c.fillStyle = K.paper; dot(c, x - r * 0.26, y - r * 0.30, r * 0.16);
      if (o > 0.6) hatch(c, s, () => { over(); c.bezierCurveTo(0.20 * k, U(-0.27, 0.36), -0.34 * k, U(-0.12, 0.28), -0.62 * k, 0.09 * k); c.closePath(); }, -0.5, s * 0.032, w * 0.5, ink, 0.8); c.restore(); line(c, w * 0.8, ink, lid); line(c, w * 1.5, ink, over);
      line(c, w * 0.7, ink, () => { c.moveTo(-0.50 * k, U(-0.14, -0.06)); c.bezierCurveTo(-0.24 * k, U(-0.38, -0.24), 0.20 * k, U(-0.46, -0.30), 0.58 * k, U(-0.12, -0.06)); }); line(c, w * 0.55, ink, () => { c.moveTo(-0.30 * k, 0.33 * k); c.quadraticCurveTo(0.08 * k, 0.40 * k, 0.40 * k, 0.24 * k); });
    },
    // ================= mathematics
    icosahedron(c, s, t, K, g = 1) { // it spins up out of nothing
      if (g < 1) comes.bloom(c, s, g, 0); const { V, E, F } = ico(), a = 0.35 + t * 0.32 - 4 * (1 - slow(g)), P = V.map((v) => turn(v, a, 0.42)), w = weight(s), ink = K.maths || K.ink, q = (i) => [P[i][0] * s * 0.52, P[i][1] * s * 0.52]; c.lineCap = "round"; c.lineJoin = "round";
      for (const f of F) { const [A, B, C] = f.map((i) => P[i]), z = A[2] + B[2] + C[2]; if (z <= 0) continue; const lx = A[0] + B[0] + C[0], ly = A[1] + B[1] + C[1], d = (lx * 0.5 + ly * 0.7 + 0.2); c.fillStyle = K.paper; c.beginPath(); poly(c, f.map(q)); c.fill(); c.fillStyle = K.tone.maths; c.beginPath(); poly(c, f.map(q)); c.save(); c.globalAlpha *= Math.max(0.25, Math.min(1, 0.55 + d * 0.4)); c.fill(); c.restore(); if (d > 0.45) hatch(c, s, () => poly(c, f.map(q)), 0.9, s * 0.040, w * 0.5, ink, Math.min(0.9, d * 0.6)); }
      for (const back of [true, false]) { c.save(); if (back) c.globalAlpha *= 0.45; line(c, w * (back ? 0.5 : 1.05), ink, () => { for (const [i, j] of E) { if ((P[i][2] + P[j][2] < -0.05) !== back) continue; const A = q(i), B = q(j); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); } }); c.restore(); }
    },
    trefoil(c, s, t, K, g = 1) { if (g < 1) comes.bloom(c, s, g, 1.6);
      const w = weight(s), ink = K.maths || K.ink, n = 150, P = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU, v = turn([(Math.sin(a) + 2 * Math.sin(2 * a)) / 3, (Math.cos(a) - 2 * Math.cos(2 * a)) / 3, -Math.sin(3 * a) / 3], t * 0.25, 0.25); P.push([v[0] * s * 0.5, v[1] * s * 0.5, v[2]]); }
      const O = []; for (let i = 0; i < n; i++) O.push([i, (P[i][2] + P[i + 1][2]) / 2]); O.sort((a, b) => a[1] - b[1]); c.lineCap = "butt"; const T = s * 0.085;
      for (const [i] of O) { const a = P[i], b = P[i + 1], dx = (b[0] - a[0]) * 0.4, dy = (b[1] - a[1]) * 0.4; line(c, T + w * 1.6, ink, () => { c.moveTo(a[0] - dx, a[1] - dy); c.lineTo(b[0] + dx, b[1] + dy); }); line(c, T, K.tone.mathsFlat || K.paper, () => { c.moveTo(a[0] - dx * 1.6, a[1] - dy * 1.6); c.lineTo(b[0] + dx * 1.6, b[1] + dy * 1.6); }); }
    },
    quantifiers(c, s, t, K, g = 1) { // an A is turned over and an E is turned round, which is where the two signs come from
      c.fillStyle = K.maths || K.ink; c.textAlign = "center"; c.textBaseline = "middle"; const f = `${s * 0.72}px KaTeX_Main, "TS Roman", serif`, a = stage(g, 0, 0.6), b = stage(g, 0.4, 1);
      if (a > 0) { const z = past(clamp01(g / 0.3)); c.save(); c.translate(-s * 0.20, 0); c.rotate(Math.PI * (1 - a)); c.scale(z, z); c.font = f; c.fillText("∀", 0, 0); c.restore(); }
      if (b > 0) { const z = past(clamp01((g - 0.4) / 0.25)); c.save(); c.translate(s * 0.30, 0); c.scale(z * (2 * b - 1 || 0.01), z); c.font = f; c.fillText("∃", 0, 0); c.restore(); }
    },

    // ================= what stood in the same places before
    earlierEarth(c, s, t, K, g = 1) { this.earth(c, s, t, K, g, K.geo.old); },
    // the Earth before there was anyone to map it: hot at first and struck by rocks, then under one ocean
    youngEarth(c, s, t, K, g = 1) { if (g < 1) comes.bloom(c, s, g, 2.4); const r = s * 0.5, w = weight(s), disc = () => { c.moveTo(r, 0); c.arc(0, 0, r, 0, TAU); }; body(c, s, K, K.tone.warm, disc, [0.05, 0.04]); c.save(); c.beginPath(); disc(); c.clip();
      const sh = ((t * 0.012 + 0.5) % 1 + 1) % 1; for (const [x, y, q] of pits) for (const d of [-1.1, 0, 1.1]) { const X = x + d + (sh - 0.5) * 1.1, f = Math.sqrt(Math.max(0, 1 - 4 * X * X)); if (f < 0.15) continue; const ring = () => c.ellipse(Math.sin(X * 3) * 0.5 / Math.sin(1.5) * s, y * s, Math.max(0.5, q * f * s), q * s * 0.92, 0, 0, TAU); line(c, w * 0.75, K.ink, ring); if (s > 40) hatch(c, s, ring, 0.7, s * 0.034, w * 0.5, K.ink, 0.6); }
      line(c, w * 0.6, K.ink, () => { for (const [y, a] of [[-0.36, 0.2], [0.30, 0.3], [0.06, 0.24]]) { c.moveTo(-0.4 * s, (y + 0.05) * s); c.bezierCurveTo(-a * s, (y - 0.08) * s, a * 0.4 * s, (y + 0.12) * s, 0.42 * s, y * s); } });
      hatch(c, s, () => { c.rect(-s, -s, 2 * s, 2 * s); c.moveTo(-r * 0.30 + r * 1.1, -r * 0.24); c.arc(-r * 0.30, -r * 0.24, r * 1.1, 0, TAU, true); }, 0.62, s * 0.032, w * 0.55, K.ink, 0.8); c.restore(); line(c, w * 1.15, K.ink, disc); },
    oceanEarth(c, s, t, K, g = 1) { if (g < 1) comes.round(c, s, g); const r = s * 0.5, w = weight(s), disc = () => { c.moveTo(r, 0); c.arc(0, 0, r, 0, TAU); }; body(c, s, K, K.tone.sea, disc, [0.05, 0.04]); c.save(); c.beginPath(); disc(); c.clip();
      const n = 11; line(c, w * 0.55, K.ink, () => { for (let i = 0; i < n; i++) { const y = (i + 0.5) / n * 2 - 1, half = Math.sqrt(1 - y * y); for (let j = -8; j < 9; j++) { const x = (j + (i % 2) * 0.5) * 0.24 + ((t * 0.02) % 0.24), l = 0.06 + 0.05 * ((i * 7 + j * 13 + 40) % 5) / 4; if (Math.abs(x) + l > half * 0.97 || (i * 5 + j * 3 + 90) % 7 < 3) continue; const X = x * r, Y = y * r; c.moveTo(X - l * r, Y); c.quadraticCurveTo(X - l * r * 0.5, Y - 0.035 * r, X, Y); c.quadraticCurveTo(X + l * r * 0.5, Y + 0.035 * r, X + l * r, Y); } } });
      for (const [x, y, q] of [[-0.12, -0.12, 0.10], [0.20, 0.16, 0.07]]) { const isle = () => flow(c, pts([[x - q, y + 0.03], [x - q * 0.5, y - q * 0.5], [x + q * 0.3, y - q * 0.6], [x + q, y], [x + q * 0.4, y + q * 0.5]], s), true); body(c, s, K, K.tone.matter, isle, [0, 0]); hatch(c, s, isle, -0.5, s * 0.03, w * 0.6, K.ink); line(c, w * 0.75, K.ink, isle); }
      hatch(c, s, () => { c.rect(-s, -s, 2 * s, 2 * s); c.moveTo(-r * 0.30 + r * 1.1, -r * 0.24); c.arc(-r * 0.30, -r * 0.24, r * 1.1, 0, TAU, true); }, 0.62, s * 0.032, w * 0.55, K.ink, 0.75); c.restore(); line(c, w * 1.15, K.ink, disc); },
    jellyfish(c, s, t, K, u = 1) { if (u < 1) comes.nearer(c, s, u, 0, 0.5, 0, 0); const w = weight(s), g = 0.05 * Math.sin(t * 2.2), b = 0.36 - g * 0.6; c.lineCap = "round"; c.lineJoin = "round";
      line(c, w * 0.75, K.ink, () => { for (let i = 0; i < 9; i++) { const x = (-0.29 + i * 0.0725) * (b / 0.36), L = 0.30 + 0.17 * Math.sin(i * 2.3 + 1); c.moveTo(x * s, -0.05 * s); for (let k = 1; k <= 14; k++) { const u = k / 14; c.lineTo((x * (1 - 0.15 * u) + 0.034 * Math.sin(u * 9 + i * 1.7 - t * 2.4) * u) * s, (-0.05 + u * (L + 0.12)) * s); } } });
      line(c, w * 1.2, K.ink, () => { for (const x of [-0.06, 0.05]) { c.moveTo(x * s, -0.08 * s); for (let k = 1; k <= 12; k++) { const u = k / 12; c.lineTo((x + 0.045 * Math.sin(u * 7 + x * 40 - t * 2)) * s, (-0.08 + u * 0.38) * s); } } });
      const bell = () => { c.moveTo(-b * s, -0.06 * s); c.bezierCurveTo(-b * 1.02 * s, -0.34 * s, -b * 0.55 * s, -0.5 * s, 0, -0.5 * s); c.bezierCurveTo(b * 0.55 * s, -0.5 * s, b * 1.02 * s, -0.34 * s, b * s, -0.06 * s); for (let i = 0; i < 6; i++) { const x0 = b - i * b / 3, x1 = b - (i + 1) * b / 3; c.quadraticCurveTo((x0 + x1) / 2 * s, 0.015 * s, x1 * s, -0.06 * s); } c.closePath(); };
      body(c, s, K, K.tone.life, bell); line(c, w * 0.6, K.ink, () => { for (const k of [-0.62, -0.3, 0, 0.3, 0.62]) { c.moveTo(k * b * 0.24 * s, -0.485 * s); c.quadraticCurveTo(k * b * 1.35 * s, -0.36 * s, k * b * 1.12 * s, -0.05 * s); } }); c.save(); c.beginPath(); bell(); c.clip(); hatch(c, s, () => c.rect(b * 0.42 * s, -s, s, s), 0.9, s * 0.036, w * 0.5, K.ink, 0.7); c.restore(); line(c, w * 1.1, K.ink, bell); },
    dinosaur(c, s, t, K, g = 1) { // a sauropod on its way to the left; s is its height, and it is about twice as long
      if (g < 1) comes.nearer(c, s, g, 0.8);
      const w = weight(s), k = s, nod = 0.014 * Math.sin(t * 0.9); c.lineJoin = "round"; c.lineCap = "round"; let step = 0;
      const leg = (x, y, h, r, f, q) => { const on = 0.045 * Math.sin(t * 1.5 + step++ * 1.7), lean = (P) => P.map(([a, b]) => [a + on * Math.max(0, (b - y) / h), b]), L = pts(lean([[x - r, y], [x - r * 0.96 + q, y + h * 0.30], [x - f * 0.92 + q, y + h * 0.66], [x - f * 1.02, y + h * 0.93], [x - f * 1.12, y + h]]), k), R = pts(lean([[x + f * 0.86, y + h], [x + f * 0.80, y + h * 0.90], [x + f * 0.86 + q, y + h * 0.62], [x + r * 0.94 + q, y + h * 0.30], [x + r, y]]), k); return { all: () => { flow(c, L); R.forEach((p) => c.lineTo(p[0], p[1])); c.closePath(); }, open: () => { flow(c, L); c.lineTo(R[0][0], R[0][1]); for (let i = 0; i < R.length - 1; i++) { const a = R[i], b = R[i + 1]; c.quadraticCurveTo(a[0] + (b[0] - a[0]) * 0.35, (a[1] + b[1]) / 2, b[0], b[1]); } } }; };
      for (const P of [leg(-0.13, 0.16, 0.31, 0.085, 0.048, 0.0), leg(0.33, 0.10, 0.37, 0.105, 0.052, -0.012)]) { body(c, s, K, K.tone.life, P.all, [0, 0]); hatch(c, s, P.all, 1.2, s * 0.03, w * 0.55, K.ink, 0.85); line(c, w * 0.95, K.ink, P.open); }
      const O = pts([[-0.905, -0.445 + nod], [-0.885, -0.492 + nod], [-0.815, -0.505 + nod], [-0.755, -0.480 + nod], [-0.70, -0.405], [-0.60, -0.235], [-0.47, -0.085], [-0.33, -0.030], [-0.16, -0.095], [0.05, -0.150], [0.24, -0.130], [0.40, -0.035], [0.56, 0.060], [0.76, 0.115], [0.98, 0.120], [1.12, 0.090], [0.98, 0.150], [0.76, 0.165], [0.58, 0.150], [0.44, 0.165], [0.30, 0.215], [0.08, 0.245], [-0.14, 0.225], [-0.31, 0.165], [-0.46, 0.060], [-0.60, -0.095], [-0.715, -0.300], [-0.765, -0.405 + nod], [-0.825, -0.425 + nod]], k), out = () => flow(c, O, true);
      body(c, s, K, K.tone.life, out); c.save(); c.beginPath(); out(); c.clip(); hatch(c, s * 1.2, () => { c.moveTo(-0.75 * k, -0.36 * k); c.quadraticCurveTo(-0.5 * k, 0.09 * k, -0.2 * k, 0.12 * k); c.quadraticCurveTo(0.1 * k, 0.17 * k, 0.42 * k, 0.08 * k); c.lineTo(1.1 * k, 0.125 * k); c.lineTo(1.1 * k, 0.4 * k); c.lineTo(-0.6 * k, 0.4 * k); c.closePath(); }, 1.0, s * 0.032, w * 0.55, K.ink, 0.8); hatch(c, s, () => flow(c, pts([[-0.14, -0.05], [0.06, -0.10], [0.24, -0.07], [0.16, 0.0], [-0.06, 0.02]], k), true), 0.25, s * 0.05, w * 0.4, K.ink, 0.6); c.restore(); line(c, w * 1.15, K.ink, out);
      for (const P of [leg(-0.255, 0.11, 0.39, 0.100, 0.054, 0.004), leg(0.215, 0.06, 0.44, 0.135, 0.060, -0.016)]) { c.fillStyle = K.tone.life; c.beginPath(); P.all(); c.fill(); c.save(); c.beginPath(); P.all(); c.clip(); hatch(c, s, () => { c.rect(-s, 0.22 * s, 3 * s, s); }, 1.2, s * 0.058, w * 0.5, K.ink, 0.5); c.restore(); c.save(); c.beginPath(); c.rect(-2 * s, 0.17 * s, 4 * s, s); c.clip(); line(c, w * 1.05, K.ink, P.open); c.restore(); }
      c.fillStyle = K.ink; dot(c, -0.825 * k, (-0.468 + nod) * k, Math.max(0.9, s * 0.012)); line(c, w * 0.6, K.ink, () => { c.moveTo(-0.90 * k, (-0.447 + nod) * k); c.lineTo(-0.835 * k, (-0.440 + nod) * k); }); },
    handAxe(c, s, t, K, g = 1) { // a hand axe, flaked from a stone
      if (g < 1) comes.drop(c, s, g, 0.6);
      const w = weight(s), O = pts([[0.02, -0.50], [0.13, -0.34], [0.22, -0.14], [0.285, 0.10], [0.25, 0.32], [0.10, 0.46], [-0.08, 0.48], [-0.24, 0.36], [-0.29, 0.14], [-0.22, -0.12], [-0.10, -0.36]], s), M = pts([[0.02, -0.36], [0.055, -0.12], [0.035, 0.10], [-0.03, 0.27]], s), out = () => poly(c, O), ink = K.mind || K.ink; c.lineJoin = "round"; c.lineCap = "round"; body(c, s, K, K.tone.matter, out);
      const F = [[O[0], O[1], M[0]], [O[1], O[2], M[1], M[0]], [O[2], O[3], M[2], M[1]], [O[3], O[4], M[3], M[2]], [O[4], O[5], M[3]], [O[5], O[6], M[3]]]; F.forEach((f, i) => hatch(c, s, () => poly(c, f), [0.5, 0.2, -0.15, -0.5, -1.0, 1.5][i], s * 0.036, w * 0.55, ink, 0.85)); hatch(c, s, () => poly(c, [O[8], O[9], M[1], M[2]]), 0.3, s * 0.07, w * 0.45, ink, 0.5);
      line(c, w * 0.75, ink, () => { poly(c, [O[0], ...M, O[6]], false); for (const [i, m] of [[1, 0], [2, 1], [3, 2], [4, 3], [10, 0], [9, 1], [8, 2], [7, 3]]) { c.moveTo(O[i][0], O[i][1]); c.quadraticCurveTo((O[i][0] + M[m][0]) / 2, (O[i][1] + M[m][1]) / 2 + s * 0.045, M[m][0], M[m][1]); } }); line(c, w * 1.15, ink, out); },
    handprint(c, s, t, K, g = 1) { // a hand stencilled on a cave wall: the colour is blown round it, and then it is taken away
      const w = weight(s), ink = K.mind || K.ink, k = s * 0.94, shape = () => { c.moveTo(-0.10 * k, 0.46 * k); c.bezierCurveTo(-0.13 * k, 0.32 * k, -0.17 * k, 0.24 * k, -0.17 * k, 0.12 * k);
        const f = [[-0.155, 0.02, -0.235, -0.20, 0.036], [-0.070, -0.02, -0.095, -0.36, 0.038], [0.018, -0.03, 0.026, -0.41, 0.039], [0.100, -0.005, 0.142, -0.33, 0.037]]; for (const [x, y, X, Y, r] of f) { const a = Math.atan2(Y - y, X - x), nx = -Math.sin(a) * r * k, ny = Math.cos(a) * r * k; c.lineTo(x * k + nx * -1, y * k + ny * -1); c.lineTo(X * k - nx, Y * k - ny); c.arc(X * k, Y * k, r * k, a - Math.PI / 2, a + Math.PI / 2); c.lineTo(x * k + nx, y * k + ny); }
        c.lineTo(0.155 * k, 0.10 * k); c.lineTo(0.285 * k, -0.045 * k); c.arc(0.315 * k, -0.018 * k, 0.040 * k, -2.4, 0.85); c.quadraticCurveTo(0.24 * k, 0.19 * k, 0.13 * k, 0.30 * k); c.quadraticCurveTo(0.10 * k, 0.38 * k, 0.105 * k, 0.46 * k); c.closePath(); };
      c.save(); c.fillStyle = K.tone.ochre || K.tone.warm; c.beginPath(); c.ellipse(0, 0.0, 0.52 * s, 0.55 * s, 0, 0, TAU); c.globalAlpha *= 0.55 * stage(g, 0.1, 0.8); c.fill(); c.restore(); c.fillStyle = K.ochre || ink; const small = s < 60, blown = spray().length * clamp01(g * 1.4); spray().forEach(([x, y, r], i) => { if (i > blown || small && i % 2) return; const z = Math.max(0.42, s / 110) * r; c.fillRect(x * s - z / 2, y * s - z / 2, z * 1.3, z * 1.3); });
      if (g < 0.35) return; if (g < 1) about(c, k, 0, 0.46, past(stage(g, 0.35, 0.85))); c.fillStyle = K.paper; c.beginPath(); shape(); c.fill(); line(c, w * 0.8, K.ochre || ink, shape); },
    town(c, s, t, K, g = 1) { // a town of mud brick around its ziggurat
      if (g < 1) comes.built(c, s, g, -0.52, 0.48);
      const w = weight(s), ink = K.mind || K.ink; c.lineJoin = "round"; const B = (x0, x1, y0, y1, d = 0.03) => { const P = () => poly(c, pts([[x0 + d, y0], [x1 - d, y0], [x1, y1], [x0, y1]], s)); body(c, s, K, K.tone.mind, P, [0, 0]); return P; };
      for (const [x0, x1, y0, y1] of [[-0.24, 0.24, -0.34, -0.14], [-0.40, 0.40, -0.14, 0.09], [-0.58, 0.58, 0.09, 0.38]]) { const P = B(x0, x1, y0, y1, 0.035); hatch(c, s, () => poly(c, pts([[x0 + (x1 - x0) * 0.62, y0], [x1 - 0.035, y0], [x1, y1], [x0 + (x1 - x0) * 0.62, y1]], s)), 0, s * 0.036, w * 0.55, ink, 0.85); line(c, w * 0.5, ink, () => { for (let x = x0 + 0.09; x < x1 - 0.05; x += 0.085) { c.moveTo(x * s, (y0 + 0.03) * s); c.lineTo(x * s, (y1 - 0.02) * s); } }); line(c, w, ink, P); }
      { const P = B(-0.10, 0.10, -0.48, -0.34, 0.01); line(c, w, ink, P); c.fillStyle = ink; c.fillRect(-0.025 * s, -0.43 * s, 0.05 * s, 0.09 * s); }
      const st = () => poly(c, pts([[-0.055, -0.34], [0.055, -0.34], [0.10, 0.38], [-0.10, 0.38]], s)); body(c, s, K, null, st); hatch(c, s, st, 0, s * 0.032, w * 0.6, ink); line(c, w * 0.9, ink, st);
      for (const [x, y, W, H] of [[-0.72, 0.24, 0.20, 0.20], [-0.56, 0.30, 0.16, 0.14], [0.50, 0.26, 0.18, 0.18], [0.36, 0.32, 0.17, 0.12]]) { const P = () => c.rect(x * s, y * s, W * s, H * s); body(c, s, K, null, P); hatch(c, s, () => c.rect((x + W * 0.6) * s, y * s, W * 0.4 * s, H * s), 0, s * 0.036, w * 0.5, ink, 0.8); line(c, w * 0.85, ink, P); c.fillStyle = ink; c.fillRect((x + W * 0.22) * s, (y + H * 0.45) * s, W * 0.2 * s, H * 0.55 * s); } line(c, w, ink, () => { c.moveTo(-0.78 * s, 0.44 * s); c.lineTo(0.78 * s, 0.44 * s); }); },
    tablet(c, s, t, K, g = 1) { // a clay tablet, filled a line at a time
      if (g < 1) comes.bloom(c, s, clamp01(g * 2), 0.4); const w = weight(s), ink = K.mind || K.ink, out = () => flow(c, pts([[-0.46, -0.36], [0, -0.42], [0.44, -0.37], [0.50, 0], [0.46, 0.36], [0, 0.42], [-0.45, 0.37], [-0.50, 0]], s), true), r = seeded(5); c.save(); c.rotate(-0.06); body(c, s, K, K.tone.mind, out); c.save(); c.beginPath(); out(); c.clip();
      const rows = s < 44 ? 4 : 6, h = 0.72 / rows; line(c, w * 0.5, ink, () => { for (let i = 1; i < rows; i++) { c.moveTo(-0.47 * s, (-0.36 + i * h) * s); c.lineTo(0.47 * s, (-0.36 + i * h) * s); } }); c.fillStyle = ink; const wedge = (x, y, a, l) => { c.save(); c.translate(x * s, y * s); c.rotate(a); c.beginPath(); c.moveTo(-0.020 * s, 0); c.lineTo(0.020 * s, 0); c.lineTo(0, 0.030 * s); c.closePath(); c.fill(); c.fillRect(-0.0055 * s, 0.02 * s, 0.011 * s, l * s); c.restore(); }; for (let i = 0; i < rows; i++) for (let x = -0.40; x < 0.40; x += 0.075 + r() * 0.045) { const q = r(); if (g < 1 && i + (x + 0.4) / 0.8 > rows * stage(g, 0.3, 1)) continue; wedge(x, -0.36 + i * h + h * 0.20, q < 0.62 ? 0 : -1.57, h * 0.5); if (q > 0.35) wedge(x + 0.03, -0.36 + i * h + h * 0.36, q < 0.7 ? -0.75 : 0, h * 0.34); }
      hatch(c, s, () => { c.moveTo(0.5 * s, -0.5 * s); c.lineTo(0.5 * s, 0.5 * s); c.lineTo(-0.5 * s, 0.5 * s); c.lineTo(-0.44 * s, 0.35 * s); c.quadraticCurveTo(0.30 * s, 0.42 * s, 0.42 * s, -0.34 * s); c.closePath(); }, 0.8, s * 0.032, w * 0.5, ink, 0.7); c.restore(); line(c, w * 1.15, ink, out); c.restore(); },
    boat(c, s, t, K, g = 1) { // a reed boat with one square sail
      const w = weight(s), ink = K.mind || K.ink; if (g < 1) comes.nearer(c, s, g, 1.1); c.save(); c.translate(0, s * 0.016 * Math.sin(t * 1.3)); c.rotate(0.035 * Math.sin(t * 0.9)); c.lineJoin = "round"; c.lineCap = "round"; line(c, w, ink, () => { c.moveTo(-0.02 * s, 0.26 * s); c.lineTo(-0.02 * s, -0.50 * s); }); line(c, w * 0.5, ink, () => { c.moveTo(-0.02 * s, -0.48 * s); c.lineTo(-0.52 * s, 0.10 * s); c.moveTo(-0.02 * s, -0.48 * s); c.lineTo(0.55 * s, 0.10 * s); });
      const sail = () => { c.moveTo(-0.30 * s, -0.42 * s); c.lineTo(0.28 * s, -0.42 * s); c.quadraticCurveTo(0.42 * s, -0.12 * s, 0.30 * s, 0.10 * s); c.quadraticCurveTo(0, 0.04 * s, -0.28 * s, 0.10 * s); c.quadraticCurveTo(-0.18 * s, -0.16 * s, -0.30 * s, -0.42 * s); c.closePath(); }; body(c, s, K, K.tone.mind, sail); c.save(); c.beginPath(); sail(); c.clip(); hatch(c, s, () => c.rect(0.04 * s, -s, s, 2 * s), Math.PI / 2, s * 0.034, w * 0.45, ink, 0.7); c.restore(); line(c, w * 0.95, ink, sail);
      const hull = () => { c.moveTo(-0.62 * s, -0.02 * s); c.quadraticCurveTo(-0.44 * s, 0.24 * s, 0, 0.25 * s); c.quadraticCurveTo(0.46 * s, 0.24 * s, 0.64 * s, -0.04 * s); c.quadraticCurveTo(0.52 * s, 0.40 * s, 0.10 * s, 0.41 * s); c.lineTo(-0.12 * s, 0.41 * s); c.quadraticCurveTo(-0.52 * s, 0.40 * s, -0.62 * s, -0.02 * s); c.closePath(); }; c.fillStyle = K.paper; c.beginPath(); hull(); c.fill(); hatch(c, s, hull, 0, s * 0.034, w * 0.7, ink, 0.95); line(c, w * 0.8, ink, () => { for (const x of [-0.38, -0.2, 0.02, 0.22, 0.4]) { c.moveTo(x * s, 0.2 * s); c.lineTo(x * 0.94 * s, 0.41 * s); } }); line(c, w * 1.1, ink, hull); c.restore(); line(c, w * 0.7, ink, () => { for (const [y, a0, b, v] of [[0.43, -0.70, 0.70, 0.05], [0.475, -0.50, 0.55, 0.035]]) for (let x = a0 - ((t * v) % 0.14) + 0.07; x < b - 0.05; x += 0.14) { c.moveTo(x * s, y * s); c.quadraticCurveTo((x + 0.035) * s, (y - 0.022) * s, (x + 0.07) * s, y * s); c.quadraticCurveTo((x + 0.105) * s, (y + 0.02) * s, (x + 0.125) * s, y * s); } }); },
    lyre(c, s, t, K, g = 1) { if (g < 1) comes.swing(c, s, g, 0.9, 0, 0.48); const w = weight(s), ink = K.mind || K.ink; c.lineJoin = "round"; c.lineCap = "round"; const box = () => { c.moveTo(-0.30 * s, 0.16 * s); c.quadraticCurveTo(0, 0.10 * s, 0.30 * s, 0.16 * s); c.quadraticCurveTo(0.36 * s, 0.44 * s, 0.12 * s, 0.48 * s); c.lineTo(-0.12 * s, 0.48 * s); c.quadraticCurveTo(-0.36 * s, 0.44 * s, -0.30 * s, 0.16 * s); c.closePath(); };
      line(c, w * 0.5, ink, () => { for (let i = 0; i < 7; i++) { const d = (i - 3) / 3; c.moveTo(d * 0.24 * s, -0.37 * s); c.lineTo(d * 0.10 * s, 0.36 * s); } }); for (const d of [-1, 1]) { const arm = () => { c.moveTo(d * 0.29 * s, 0.18 * s); c.bezierCurveTo(d * 0.50 * s, -0.06 * s, d * 0.22 * s, -0.20 * s, d * 0.36 * s, -0.48 * s); c.lineTo(d * 0.41 * s, -0.46 * s); c.bezierCurveTo(d * 0.30 * s, -0.18 * s, d * 0.58 * s, -0.02 * s, d * 0.31 * s, 0.24 * s); c.closePath(); }; body(c, s, K, K.tone.mind, arm, [0, 0]); if (d > 0) hatch(c, s, arm, 0.5, s * 0.03, w * 0.5, ink, 0.8); line(c, w * 0.95, ink, arm); }
      line(c, w * 2.6, ink, () => { c.moveTo(-0.42 * s, -0.385 * s); c.lineTo(0.42 * s, -0.385 * s); }); body(c, s, K, K.tone.mind, box); c.save(); c.beginPath(); box(); c.clip(); hatch(c, s, () => c.rect(0.06 * s, 0, s, s), 0.9, s * 0.034, w * 0.5, ink, 0.8); c.restore(); line(c, w * 1.1, ink, box); line(c, w * 0.5, ink, () => { for (let i = 0; i < 7; i++) { const d = (i - 3) / 3; c.moveTo(d * 0.135 * s, 0.14 * s); c.lineTo(d * 0.10 * s, 0.36 * s); } }); line(c, w * 1.2, ink, () => { c.moveTo(-0.13 * s, 0.36 * s); c.lineTo(0.13 * s, 0.36 * s); }); },
    dolmen(c, s, t, K, g = 1) { const w = weight(s), ink = K.mind || K.ink; c.lineJoin = "round"; c.lineCap = "round"; let laid = 0; const S = (P, dark) => { const i = laid++, u = nth(g, i, 4, 2); if (u <= 0) return; c.save(); if (u < 1 && i < 3) { c.beginPath(); c.rect(-s, -s, 2 * s, 1.445 * s); c.clip(); c.translate(0, 0.5 * s * (1 - slow(u))); } else if (u < 1) { c.translate(0, -0.3 * s * (1 - bounce(u))); about(c, s, 0, -0.17, past(clamp01(u / 0.3))); } const Q = pts(P, s), out = () => flow(c, Q, true); body(c, s, K, K.tone.mind, out, [0.02, 0.02]); c.save(); c.beginPath(); out(); c.clip(); const xs = P.map((p) => p[0]), a = Math.min(...xs), b = Math.max(...xs); hatch(c, s, () => c.rect((a + (b - a) * dark) * s, -s, s, 2 * s), 0.95, s * 0.036, w * 0.55, ink, 0.85); c.restore(); line(c, w * 1.05, ink, out); c.restore(); };
      S([[0.02, -0.02], [0.16, -0.04], [0.17, 0.2], [0.15, 0.40], [0.01, 0.40], [0.0, 0.2]], 0.1); S([[-0.46, -0.06], [-0.27, -0.07], [-0.23, 0.18], [-0.25, 0.44], [-0.47, 0.44], [-0.50, 0.16]], 0.55); S([[0.32, -0.06], [0.50, -0.05], [0.55, 0.18], [0.52, 0.44], [0.31, 0.44], [0.28, 0.18]], 0.45); S([[-0.66, -0.16], [-0.40, -0.32], [0.04, -0.36], [0.46, -0.30], [0.70, -0.14], [0.50, -0.02], [0, -0.03], [-0.50, 0.0]], 0.62);
      line(c, w * 0.8, ink, () => { c.moveTo(-0.76 * s, 0.445 * s); c.lineTo(0.76 * s, 0.445 * s); for (const x of [-0.70, -0.60, -0.14, -0.06, 0.62, 0.70]) { c.moveTo(x * s, 0.445 * s); c.lineTo((x - 0.02) * s, 0.38 * s); c.moveTo(x * s, 0.445 * s); c.lineTo((x + 0.02) * s, 0.37 * s); } }); },
    tokens(c, s, t, K, g = 1) { // clay tokens for counting: a cone, a ball, a disc and a tetrahedron
      const w = weight(s), ink = K.maths || K.ink; c.lineJoin = "round"; const put = (path, ang = 0.7) => { body(c, s, K, K.tone.maths, path, [0.02, 0.02]); line(c, w * 1.05, ink, path); };
      const piece = (i, x, y, f) => { const u = nth(g, i, 4, 2); if (u <= 0) return; c.save(); if (u < 1) about(c, s, x, y, past(u)); f(); c.restore(); };
      piece(0, -0.30, -0.04, () => { const cone = () => { c.moveTo(-0.30 * s, -0.46 * s); c.lineTo(-0.06 * s, -0.04 * s); c.quadraticCurveTo(-0.30 * s, 0.06 * s, -0.54 * s, -0.04 * s); c.closePath(); }; put(cone); hatch(c, s, () => { c.moveTo(-0.30 * s, -0.46 * s); c.lineTo(-0.06 * s, -0.04 * s); c.lineTo(-0.24 * s, 0.02 * s); c.closePath(); }, 0.4, s * 0.034, w * 0.5, ink, 0.8); });
      piece(1, 0.28, -0.22, () => { const ball = () => { c.moveTo(0.48 * s, -0.22 * s); c.arc(0.28 * s, -0.22 * s, 0.20 * s, 0, TAU); }; put(ball); c.save(); c.beginPath(); ball(); c.clip(); hatch(c, s, () => { c.rect(-s, -s, 2 * s, 2 * s); c.moveTo(0.43 * s, -0.27 * s); c.arc(0.23 * s, -0.27 * s, 0.20 * s, 0, TAU, true); }, 0.7, s * 0.032, w * 0.5, ink, 0.85); c.restore(); line(c, w * 0.6, ink, () => { c.moveTo(0.10 * s, -0.24 * s); c.quadraticCurveTo(0.28 * s, -0.14 * s, 0.47 * s, -0.24 * s); }); });
      piece(2, -0.27, 0.34, () => { const side = () => { c.moveTo(-0.50 * s, 0.26 * s); c.lineTo(-0.50 * s, 0.34 * s); c.ellipse(-0.27 * s, 0.34 * s, 0.23 * s, 0.12 * s, 0, Math.PI, 0, true); c.lineTo(-0.04 * s, 0.26 * s); c.closePath(); }, top = () => { c.moveTo(-0.04 * s, 0.26 * s); c.ellipse(-0.27 * s, 0.26 * s, 0.23 * s, 0.12 * s, 0, 0, TAU); }; put(side); hatch(c, s, side, Math.PI / 2, s * 0.034, w * 0.5, ink, 0.8); put(top); line(c, w * 0.7, ink, () => { c.moveTo(-0.45 * s, 0.26 * s); c.lineTo(-0.09 * s, 0.26 * s); c.moveTo(-0.27 * s, 0.165 * s); c.lineTo(-0.27 * s, 0.355 * s); }); });
      piece(3, 0.32, 0.46, () => { const L = () => poly(c, pts([[0.30, 0.10], [0.10, 0.42], [0.36, 0.48]], s)), R = () => poly(c, pts([[0.30, 0.10], [0.36, 0.48], [0.54, 0.34]], s)); put(L); put(R); hatch(c, s, R, -0.6, s * 0.034, w * 0.55, ink, 0.9); }); },

    // ================= for the leaf beside the chart
    // Every path between two events, drawn close where the paths agree and far apart where they do not, with the straight one inked over
    // them. Eight are heavier than the rest: they are the ways through the lessons, and `K.way` is the one with the reader's mark on it
    histories(c, s, t, K, g = 1) {
      const w = weight(s), N = 43, A = [-1.26, 0.27], B = [1.26, -0.27], nx = 0.21, ny = 0.98, M = 44, inks = [K.ink, K.ink2, K.muted, K.rule], ways = 8;
      const at = (a, i, u) => { const b = Math.sin(Math.PI * u), o = b * (0.6 * Math.sign(a) * Math.pow(Math.abs(a), 1.3) + 0.06 * Math.sin(TAU * u + i * 1.3 + t * 0.42) + 0.036 * Math.sin(3 * Math.PI * u - i * 2.1 - t * 0.3)); return [(A[0] + (B[0] - A[0]) * u + nx * o) * s, (A[1] + (B[1] - A[1]) * u + ny * o) * s]; };
      const trace = (a, i, u1) => { for (let j = 0; j <= M; j++) { const p = at(a, i, u1 * j / M); j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } };
      const way = (j) => { const a = (j + 0.5) / ways * 2 - 1; return [Math.sign(a) * Math.pow(Math.abs(a), 0.86) * 0.97, 100 + j * 3]; }, gone = (a) => stage(g, 0.22 * Math.abs(a), 0.78 + 0.22 * Math.abs(a));
      c.lineCap = "round"; c.lineJoin = "round";
      for (let k = 3; k >= 0; k--) line(c, w * (0.36 + 0.04 * (3 - k)), inks[k], () => { for (let i = 0; i < N; i++) { const a = i / (N - 1) * 2 - 1, z = Math.abs(a); if ((z > 0.72 ? 3 : z > 0.42 ? 2 : z > 0.18 ? 1 : 0) === k && gone(a) > 0) trace(a, i, gone(a)); } });
      if (K.way >= 0) { const [a, i] = way(K.way); line(c, w * 5.2, K.hi, () => trace(a, i, gone(a))); }
      for (let j = 0; j < ways; j++) { const [a, i] = way(j); if (gone(a) > 0) line(c, w * (j === K.way ? 1.5 : 0.92), K.ink, () => trace(a, i, gone(a))); }
      line(c, w * 1.75, K.ink, () => { const u = stage(g, 0, 0.7), p = at(0, 0, 0); c.moveTo(p[0], p[1]); c.lineTo((A[0] + (B[0] - A[0]) * u) * s, (A[1] + (B[1] - A[1]) * u) * s); });
      // someone is always on the way along each
      for (let j = 0; j < ways; j++) { const [a, i] = way(j), u = (t * 0.075 + j * 0.382) % 1; if (u > gone(a) || u < 0.03 || u > 0.97) continue; const p = at(a, i, u); c.fillStyle = K.paper; dot(c, p[0], p[1], w * 2.5); c.fillStyle = j === K.way ? K.hi : K.paper; c.strokeStyle = K.ink; c.lineWidth = w * 0.95; c.beginPath(); c.arc(p[0], p[1], w * 1.9, 0, TAU); c.fill(); c.stroke(); }
      c.fillStyle = K.ink; dot(c, A[0] * s, A[1] * s, w * 3.1 * stage(g, 0, 0.12)); dot(c, B[0] * s, B[1] * s, w * 3.1 * stage(g, 0.86, 1));
    },

    // What a bubble chamber keeps: the same meeting of two particles over and over, each of them in its own moment
    chamber(c, s, t, K, g = 1) {
      [[-0.17, 0.02, 1.12, 0, 0], [0.50, -0.50, 0.55, 0.42, 2.1], [0.52, 0.42, 0.62, -0.38, 7.9], [-0.62, 0.54, 0.46, 0.16, 5.2], [-0.42, -0.58, 0.44, -0.5, 9.8]].forEach(([x, y, k, a, late], i) => {
        const u = stage(g, i * 0.11, 0.56 + i * 0.11); if (u <= 0) return;
        c.save(); c.translate(x * s, y * s); c.rotate(a); things.particle(c, s * k, t + late, K, u); c.restore();
      });
    },

    // The cube of the laws, turning: the three constants along the heavier edges, and a theory at every corner
    cube(c, s, t, K, g = 1) {
      const w = weight(s), a = 0.55 + t * 0.22, tilt = 0.40, r = s * 0.315, V = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1, z = i & 4 ? 1 : -1, X = x * Math.cos(a) + z * Math.sin(a), Z = z * Math.cos(a) - x * Math.sin(a); return [X * r, (-y * Math.cos(tilt) + Z * Math.sin(tilt)) * r, Z * Math.cos(tilt) + y * Math.sin(tilt)]; });
      const back = V.reduce((m, v, i) => (v[2] < V[m][2] ? i : m), 0), bits = (i) => (i & 1) + (i >> 1 & 1) + (i >> 2 & 1), there = (i) => stage(g, bits(i) * 0.24, bits(i) * 0.24 + 0.28);
      c.lineCap = "round"; c.lineJoin = "round";
      for (const hidden of [true, false]) for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) { if (i & b || (i === back || (i | b) === back) !== hidden) continue; const u = there(i), p = V[i], q = V[i | b]; if (u <= 0) continue; line(c, w * (i ? 0.95 : 1.9) * (hidden ? 0.8 : 1), hidden && i ? K.rule2 || K.muted : K.ink, () => { c.moveTo(p[0], p[1]); c.lineTo(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u); }); }
      V.forEach(([x, y], i) => { const u = i ? past(stage(g, bits(i) * 0.24 + 0.02, bits(i) * 0.24 + 0.24)) : stage(g, 0, 0.1); if (u <= 0) return; c.fillStyle = i === 3 ? K.hi || K.ink : K.paper; c.strokeStyle = K.ink; c.lineWidth = w * 1.05; c.beginPath(); c.arc(x, y, s * 0.036 * u, 0, TAU); c.fill(); c.stroke(); });
    },

    // ================= more, for the page of one field
    pendulum(c, s, t, K, g = 1) { // a pendulum clock
      if (g < 1) comes.built(c, s, g, -0.55, 0.5);
      const w = weight(s), a = 0.26 * Math.sin(t * 3.1), cx = 0, cy = -0.24 * s, r = 0.165 * s; c.lineJoin = "round"; c.lineCap = "round";
      const box = () => { c.moveTo(-0.235 * s, 0.48 * s); c.lineTo(-0.235 * s, -0.40 * s); c.quadraticCurveTo(-0.17 * s, -0.41 * s, 0, -0.52 * s); c.quadraticCurveTo(0.17 * s, -0.41 * s, 0.235 * s, -0.40 * s); c.lineTo(0.235 * s, 0.48 * s); c.closePath(); }, glass = () => c.rect(-0.165 * s, -0.045 * s, 0.33 * s, 0.445 * s);
      body(c, s, K, K.tone.matter, box); c.save(); c.beginPath(); box(); c.clip(); hatch(c, s, () => c.rect(0.165 * s, -0.5 * s, 0.2 * s, s), 0.8, s * 0.034, w * 0.5, K.ink, 0.8); c.restore(); line(c, w * 1.1, K.ink, box); c.fillStyle = K.paper; c.beginPath(); glass(); c.fill(); c.save(); c.beginPath(); glass(); c.clip();
      const bx = Math.sin(a) * 0.40 * s, by = cy + Math.cos(a) * 0.49 * s; line(c, w * 0.9, K.ink, () => { c.moveTo(cx, cy); c.lineTo(bx, by); }); body(c, s, K, K.tone.warm, () => { c.moveTo(bx + 0.072 * s, by); c.arc(bx, by, 0.072 * s, 0, TAU); }, [0.01, 0.01]); line(c, w, K.ink, () => c.arc(bx, by, 0.072 * s, 0, TAU)); c.restore(); line(c, w * 0.8, K.ink, glass);
      body(c, s, K, null, () => c.arc(cx, cy, r, 0, TAU)); line(c, w, K.ink, () => c.arc(cx, cy, r, 0, TAU)); line(c, w * 0.75, K.ink, () => { for (let i = 0; i < 12; i++) { const q = i / 12 * TAU, k = i % 3 ? 0.84 : 0.72; c.moveTo(cx + Math.cos(q) * r * k, cy + Math.sin(q) * r * k); c.lineTo(cx + Math.cos(q) * r * 0.92, cy + Math.sin(q) * r * 0.92); } });
      line(c, w * 1.25, K.ink, () => { c.moveTo(cx, cy); c.lineTo(cx - r * 0.38, cy - r * 0.30); c.moveTo(cx, cy); c.lineTo(cx + r * 0.36, cy - r * 0.58); }); c.fillStyle = K.ink; dot(c, cx, cy, w * 1.2); },
    primes(c, s, t, K, u = 1) { const ink = K.maths || K.ink, small = s < 60, m = small ? 7 : 11, g = s / (2 * m + 1), n = (2 * m + 1) * (2 * m + 1) * u; let i = 0; c.fillStyle = ink; for (const [x, y, p] of spiral()) { if (++i > n) break; if (Math.abs(x) > m || Math.abs(y) > m) continue; const r = p ? g * 0.42 : small ? 0 : Math.max(0.3, g * 0.09); if (r) dot(c, x * g, y * g, r); } line(c, weight(s) * 0.8, ink, () => c.rect(-g * 0.62, -g * 0.62, g * 1.24, g * 1.24)); },
    attractor(c, s, t, K, g = 1) { const ink = K.maths || K.ink, P = storm(), w = weight(s), n = P.length, i = g < 1 ? Math.floor(n * 0.6 * g) : Math.floor(t * 90) % n, st = s < 60 ? 2 : 1, at = (q) => [P[q][0] * s, P[q][1] * s - 0.02 * s]; c.lineJoin = "round"; c.save(); c.globalAlpha *= 0.9; line(c, w * 0.42, ink, () => { for (let q = 0; q < (s < 60 ? n * 0.6 : n) * g; q += st) { const p = at(q); q ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } }); c.restore(); const p = at(i); c.fillStyle = K.tone.warm; dot(c, p[0], p[1], w * 2.3); line(c, w * 0.9, ink, () => c.arc(p[0], p[1], w * 2.3, 0, TAU)); },
    dice(c, s, t, K, g = 1) { if (g < 1) { comes.drop(c, s, g, 0.7); c.rotate(-0.8 * (1 - slow(g))); } const ink = K.maths || K.ink, w = weight(s); c.lineJoin = "round"; const die = (X, Y, q, F, turn) => { const u = [Math.cos(0.42 + turn) * q, Math.sin(0.42 + turn) * q * 0.62], v = [-Math.cos(0.62 - turn) * q, Math.sin(0.62 - turn) * q * 0.62], z = [0, q * 0.94], O = [X, Y - q * 0.62], at = (a, b, d) => [O[0] + u[0] * a + v[0] * b + z[0] * d, O[1] + u[1] * a + v[1] * b + z[1] * d];
        const face = (A) => () => poly(c, A), top = face([at(0, 0, 0), at(1, 0, 0), at(1, 1, 0), at(0, 1, 0)]), L = face([at(0, 1, 0), at(1, 1, 0), at(1, 1, 1), at(0, 1, 1)]), R = face([at(1, 0, 0), at(1, 1, 0), at(1, 1, 1), at(1, 0, 1)]); body(c, s, K, null, top); body(c, s, K, K.tone.maths, L, [0, 0]); body(c, s, K, K.tone.maths, R, [0, 0]); hatch(c, s * 1.2, R, 1.1, s * 0.036, w * 0.5, ink, 0.75); for (const f of [top, L, R]) line(c, w * 1.05, ink, f);
        c.fillStyle = ink; const PIP = { 1: [[0.5, 0.5]], 2: [[0.27, 0.27], [0.73, 0.73]], 3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]], 4: [[0.27, 0.27], [0.27, 0.73], [0.73, 0.27], [0.73, 0.73]], 5: [[0.25, 0.25], [0.25, 0.75], [0.5, 0.5], [0.75, 0.25], [0.75, 0.75]], 6: [[0.27, 0.22], [0.27, 0.5], [0.27, 0.78], [0.73, 0.22], [0.73, 0.5], [0.73, 0.78]] }, r = q * 0.085; const put = (list, f) => { for (const [a, b] of list) { const p = f(a, b); dot(c, p[0], p[1], r); } }; put(PIP[F[0]], (a, b) => at(a, b, 0)); put(PIP[F[1]], (a, b) => at(a, 1, b)); put(PIP[F[2]], (a, b) => at(1, a, b)); };
      die(0.24 * s, -0.20 * s, 0.40 * s, [3, 5, 1], 0.06); die(-0.20 * s, 0.13 * s, 0.44 * s, [6, 2, 4], -0.05); },
    saturn(c, s, t, K, g = 1) { if (g < 1) comes.bloom(c, s, g, 1.2); const w = weight(s), r = 0.30 * s, disc = () => { c.moveTo(r, 0); c.arc(0, 0, r, 0, TAU); }; c.save(); c.rotate(-0.36); const ring = (a0, a1) => { for (const [k, q] of [[1.36, 0.8], [1.60, 0.55], [1.80, 0.55], [2.02, 1.05]]) line(c, w * q, K.ink, () => c.ellipse(0, 0, r * k, r * k * 0.27, 0, a0, a1)); }; ring(Math.PI, TAU);
      body(c, s, K, K.tone.warm, disc, [0.03, 0.03]); c.save(); c.beginPath(); disc(); c.clip(); line(c, w * 0.55, K.ink, () => { for (const y of [-0.72, -0.5, -0.3, -0.12, 0.42, 0.62]) { c.moveTo(-r, y * r); c.quadraticCurveTo(0, (y + 0.20) * r, r, y * r); } }); hatch(c, s, () => { c.rect(-s, -s, 2 * s, 2 * s); c.moveTo(-r * 0.24 + r, -r * 0.2); c.arc(-r * 0.24, -r * 0.2, r, 0, TAU, true); }, 0.9, s * 0.032, w * 0.55, K.ink, 0.8); c.restore(); line(c, w * 1.1, K.ink, disc);
      c.fillStyle = K.paper; c.beginPath(); c.ellipse(0, 0, r * 2.02, r * 2.02 * 0.27, 0, 0, Math.PI); c.ellipse(0, 0, r * 1.36, r * 1.36 * 0.27, 0, Math.PI, 0, true); c.closePath(); c.fill(); c.fillStyle = K.tone.warm; c.save(); c.globalAlpha *= 0.55; c.fill(); c.restore(); ring(0, Math.PI); c.restore(); },
    chip(c, s, t, K, g = 1) { if (g < 1) comes.bloom(c, s, g, 0.8); const w = weight(s), ink = K.mind || K.ink, a = 0.33, P = () => c.rect(-a * s, -a * s, 2 * a * s, 2 * a * s), n = 8; c.lineJoin = "miter"; line(c, w * 1.5, ink, () => { for (let i = 0; i < n; i++) { const q = (-a + 0.045 + i * (2 * a - 0.09) / (n - 1)) * s; for (const d of [-1, 1]) { c.moveTo(q, d * a * s); c.lineTo(q, d * 0.47 * s); c.moveTo(d * a * s, q); c.lineTo(d * 0.47 * s, q); } } }); body(c, s, K, K.tone.mind, P); line(c, w * 1.15, ink, P);
      const D = () => c.rect(-0.155 * s, -0.155 * s, 0.31 * s, 0.31 * s); line(c, w * 0.5, ink, () => { for (let i = 0; i < n; i++) { const q = -a + 0.045 + i * (2 * a - 0.09) / (n - 1), e = -0.13 + i * 0.26 / (n - 1); for (const d of [-1, 1]) { c.moveTo(q * s, d * a * s); c.lineTo(q * s, d * 0.265 * s); c.lineTo(e * s, d * 0.20 * s); c.lineTo(e * s, d * 0.155 * s); c.moveTo(d * a * s, q * s); c.lineTo(d * 0.265 * s, q * s); c.lineTo(d * 0.20 * s, e * s); c.lineTo(d * 0.155 * s, e * s); } } }); c.fillStyle = K.paper; c.beginPath(); D(); c.fill(); hatch(c, s, () => c.rect(-0.155 * s, -0.155 * s, 0.16 * s, 0.31 * s), 0, s * 0.03, w * 0.55, ink, 0.9); hatch(c, s, () => c.rect(0.02 * s, 0.0, 0.135 * s, 0.155 * s), Math.PI / 2, s * 0.03, w * 0.55, ink, 0.9); line(c, w * 0.9, ink, () => { D(); c.moveTo(0.012 * s, -0.155 * s); c.lineTo(0.012 * s, 0.155 * s); c.moveTo(0.012 * s, 0); c.lineTo(0.155 * s, 0); }); line(c, w * 0.7, ink, () => c.arc(-0.27 * s, -0.27 * s, 0.022 * s, 0, TAU)); },
    coins(c, s, t, K, g = 1) { const w = weight(s), ink = K.mind || K.ink; const coin = (x, y, r, mark) => { const h = 0.075 * s, e = r * 0.36, side = () => { c.moveTo(x - r, y); c.lineTo(x - r, y + h); c.ellipse(x, y + h, r, e, 0, Math.PI, 0, true); c.lineTo(x + r, y); c.closePath(); }, top = () => { c.moveTo(x + r, y); c.ellipse(x, y, r, e, 0, 0, TAU); }; body(c, s, K, K.tone.mind, side, [0, 0]); hatch(c, s, side, Math.PI / 2, s * 0.030, w * 0.5, ink, 0.85); line(c, w * 0.95, ink, side); body(c, s, K, mark ? K.tone.mind : null, top, [0.012, 0.008]); line(c, w * 0.95, ink, top); if (mark) line(c, w * 0.6, ink, () => { c.moveTo(x + r * 0.78, y); c.ellipse(x, y, r * 0.78, e * 0.76, 0, 0, TAU); }); }; const fall = (i, n, f) => { const u = nth(g, i, n, 2); if (u <= 0) return; c.save(); if (u < 1) { c.translate(0, -0.45 * s * (1 - bounce(u))); about(c, s, i < 7 ? -0.24 : 0.27, 0.3 - (i % 7) * 0.09, past(clamp01(u / 0.3))); } f(); c.restore(); }; for (let i = 0; i < 3; i++) fall(7 + i, 10, () => coin(0.27 * s, (0.30 - i * 0.082) * s, 0.25 * s, i === 2)); for (let i = 0; i < 7; i++) fall(i, 10, () => coin((-0.24 + 0.012 * Math.sin(i * 2.4)) * s, (0.33 - i * 0.098) * s, 0.27 * s, i === 6)); },
    braces(c, s, t, K, g = 1) { if (g < 1) comes.opened(c, s, g); c.fillStyle = K.maths || K.ink; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `${s * 0.80}px KaTeX_Main, "TS Roman", serif`; c.fillText("{∅}", 0, 0); },
    searchTree(c, s, t, K, g = 1) { // a tree of choices, with one way down it being followed
      if (g < 1) comes.built(c, s, 1, -0.5, mixed(-0.5, 0.5, stage(g, 0, 1)));
      const w = weight(s), ink = K.mind || K.ink, V = [[0, -0.38], [-0.29, -0.06], [0.29, -0.06], [-0.44, 0.30], [-0.15, 0.30], [0.15, 0.30], [0.44, 0.30]], E = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]], k = Math.floor(t * 0.7) % 4, on = [0, k < 2 ? 1 : 2, 3 + k], P = pts(V, s), r = 0.088 * s; for (const [i, j] of E) line(c, w * (on.includes(i) && on.includes(j) ? 1.6 : 0.8), ink, () => { c.moveTo(P[i][0], P[i][1]); c.lineTo(P[j][0], P[j][1]); }); P.forEach((p, i) => { const q = () => { c.moveTo(p[0] + r, p[1]); c.arc(p[0], p[1], r, 0, TAU); }; body(c, s, K, on.includes(i) ? K.tone.mind : null, q, [0, 0]); line(c, w, ink, q); if (on.includes(i)) { c.fillStyle = ink; dot(c, p[0], p[1], r * 0.36); } }); },
    painting(c, s, t, K, g = 1) { // a framed picture, hung on its nail
      if (g < 1) comes.swing(c, s, g, 0.5, 0, -0.5);
      const w = weight(s), ink = K.mind || K.ink, R = (x, y, W, H) => () => c.rect(x * s, y * s, W * s, H * s); c.lineJoin = "miter"; body(c, s, K, K.tone.mind, R(-0.58, -0.44, 1.16, 0.88), [0, 0]); for (const P of [[[-0.58, -0.44], [0.58, -0.44], [0.46, -0.32], [-0.46, -0.32]], [[0.58, -0.44], [0.58, 0.44], [0.46, 0.32], [0.46, -0.32]]]) hatch(c, s, () => poly(c, pts(P, s)), P[1][1] < 0 ? 0 : Math.PI / 2, s * 0.032, w * 0.5, ink, 0.7); c.fillStyle = K.paper; c.beginPath(); R(-0.46, -0.32, 0.92, 0.64)(); c.fill(); c.save(); c.beginPath(); R(-0.46, -0.32, 0.92, 0.64)(); c.clip();
      c.fillStyle = K.tone.warm; dot(c, 0.20 * s, -0.10 * s, 0.10 * s); line(c, w * 0.7, ink, () => c.arc(0.20 * s, -0.10 * s, 0.10 * s, 0, TAU)); const hill = (P, a) => { const q = () => poly(c, pts(P, s)); c.fillStyle = K.paper; c.beginPath(); q(); c.fill(); hatch(c, s, q, a, s * 0.036, w * 0.5, ink, 0.8); line(c, w * 0.85, ink, q); }; hill([[-0.5, 0.12], [-0.22, -0.20], [-0.05, 0.02], [0.05, -0.06], [0.50, 0.24], [0.50, 0.4], [-0.5, 0.4]], 0.9); line(c, w * 0.55, ink, () => { for (const [y, a, b] of [[0.17, -0.44, 0.44], [0.215, -0.3, 0.36], [0.26, -0.40, 0.42]]) { c.moveTo(a * s, y * s); c.lineTo(b * s, y * s); } }); c.restore(); line(c, w * 0.8, ink, R(-0.46, -0.32, 0.92, 0.64)); line(c, w * 1.15, ink, R(-0.58, -0.44, 1.16, 0.88)); line(c, w * 0.6, ink, () => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(a * 0.58 * s, b * 0.44 * s); c.lineTo(a * 0.46 * s, b * 0.32 * s); } }); },
    crowd(c, s, t, K, g = 1) { [[-0.30, 0.86, 0.7], [0.30, 0.90, 2.0], [0, 1, 0]].forEach(([x, k, p], i) => { c.save(); c.translate(x * s, (1 - k) * 0.47 * s); this.person(c, s * k, t + p, K, nth(g, i, 3, 2)); c.restore(); }); },
  };
})();

