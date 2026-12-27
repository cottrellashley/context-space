/* The field: the space that everything on the chart is in.

   It is one flow. At every place it goes the way that things came out of one another near there, and its lines are closer where more of
   that happened. No line belongs to a pair of things. Its colour is that of what lives there, and one colour turns into the next.

   It knows what stands in it. A heavy thing draws the lines in, a thing that turns carries them round, and the marks on them go at the speed
   at which things change there. Bodies that move draw it in as they go: a pull is a `lens` that closes instead of opening.

   Space can stretch. A `lens` is a change of coordinates round a place: what is in the middle is drawn larger, so the lines there part and
   thin out, and at the rim everything is where it was. The chart puts its own things through the same change (`bend`), so a thing that opens
   makes room among its neighbours and in the field with one and the same mapping.

     flowOf(spec)      the lines and the colours for one age, worked out once
     bend(lenses, p)   where a place is after the stretching: [x, y, how much larger]
     flowField(solid)    { hold(key, flow), has, forget, draw(f) } on the canvas of solid things */

// lens: { x, y, r, open: 0 to 1.1, or less than 0 for a pull, twist: radians, wave: [how far it has gone, how strong] }. It is gone through twice, so that the middle can grow five times
const bend = (lenses, p) => {
  let [x, y] = p, grown = 1;
  for (const l of lenses) for (let i = 0; i < 2; i++) { const dx = x - l.x, dy = y - l.y, q = (dx * dx + dy * dy) / (l.r * l.r); if (q >= 1) break; const k = (1 - q) * (1 - q), m = 1 + l.open * k; x = l.x + dx * m; y = l.y + dy * m; grown *= m; }
  return [x, y, grown];
};

// spec: { w, h, links: [[ax, ay, bx, by]], marks: [[x, y, r, phase, how much, pull, turn]], words: [[x, y, half, tall]], near, far (between lines), sigma }
function flowOf(spec) {
  const { w, h, links, marks, words, near, far, sigma } = spec, C = 8, nx = Math.ceil(w / C) + 2, ny = Math.ceil(h / C) + 2, VX = new Float32Array(nx * ny), VY = new Float32Array(nx * ny), HOW = new Float32Array(nx * ny);
  const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // each descent is a bow of eight places with a way to go at each
  const bows = []; for (const [ax, ay, bx, by] of links) { const dx = bx - ax, dy = by - ay, long = Math.hypot(dx, dy) || 1, cx = (ax + bx) / 2 + dy * 0.16, cy = (ay + by) / 2 - dx * 0.16 * Math.sign(dx || 1); for (let i = 0; i < 8; i++) { const s = (i + 0.5) / 8, tx = 2 * (1 - s) * (cx - ax) + 2 * s * (bx - cx), ty = 2 * (1 - s) * (cy - ay) + 2 * s * (by - cy), l = Math.hypot(tx, ty) || 1; bows.push([(1 - s) * (1 - s) * ax + 2 * s * (1 - s) * cx + s * s * bx, (1 - s) * (1 - s) * ay + 2 * s * (1 - s) * cy + s * s * by, tx / l, ty / l, Math.min(1.6, long / 110)]); } }
  const tight = 1 / (2 * sigma * sigma), loose = tight / 9; let most = 0.001;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = i * C, y = j * C, u = x / w, v = y / h; let vx = 0.10 + 0.05 * Math.sin(v * 5.1 + 1), vy = -0.09 + 0.07 * Math.sin(u * 4.3 + v * 2.2), how = 0;
    for (const b of bows) { const dx = x - b[0], dy = y - b[1], q = dx * dx + dy * dy, a = b[4] * (Math.exp(-q * tight) + 0.10 * Math.exp(-q * loose)); vx += a * b[2]; vy += a * b[3]; how += a; }
    // a heavy thing draws the flow in, and a thing that turns carries it round
    for (const m of marks) if (m[5] || m[6]) { const dx = x - m[0], dy = y - m[1], s = m[2] * 2.1 + 16, r = Math.hypot(dx, dy) || 1, e = Math.exp(-r * r / (2 * s * s)) * Math.min(1, r / m[2] || 0), g = 0.4 + Math.hypot(vx, vy); vx += e * g * (-(m[5] || 0) * dx - (m[6] || 0) * dy) / r; vy += e * g * (-(m[5] || 0) * dy + (m[6] || 0) * dx) / r; }
    const l = Math.hypot(vx, vy) || 1, k = j * nx + i; VX[k] = vx / l; VY[k] = vy / l; HOW[k] = how; if (how > most) most = how;
  }
  const at = (F, x, y) => { const a = Math.max(0, Math.min(nx - 1.001, x / C)), b = Math.max(0, Math.min(ny - 1.001, y / C)), i = a | 0, j = b | 0, s = a - i, t = b - j, k = j * nx + i; return (F[k] * (1 - s) + F[k + 1] * s) * (1 - t) + (F[k + nx] * (1 - s) + F[k + nx + 1] * s) * t; };
  const apart = (x, y) => far + (near - far) * Math.sqrt(Math.min(1, at(HOW, x, y) / most * 1.5));
  // lines that keep their distance from one another (after Jobard and Lefer), each begun beside one that is there
  const G = near, gx = Math.ceil(w / G) + 1, gy = Math.ceil(h / G) + 1, held = Array.from({ length: gx * gy }, () => []), lines = [];
  const free = (x, y, d, own) => { const a = Math.max(0, ((x - d) / G) | 0), b = Math.min(gx - 1, ((x + d) / G) | 0), c = Math.max(0, ((y - d) / G) | 0), e = Math.min(gy - 1, ((y + d) / G) | 0); for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) for (const p of held[j * gx + i]) if (p[2] !== own && (p[0] - x) ** 2 + (p[1] - y) ** 2 < d * d) return false; return true; };
  const STEP = 4, seeds = [[w * 0.5, h * 0.62], [w * 0.2, h * 0.3], [w * 0.8, h * 0.8]]; let n = 0;
  while (seeds.length && lines.length < 420 && n++ < 9000) {
    const [sx, sy] = seeds.shift(); if (sx < 0 || sy < 0 || sx > w || sy > h || !free(sx, sy, apart(sx, sy), -1)) continue;
    const id = lines.length, half = (sign) => { const o = []; let x = sx, y = sy, px = 0, py = 0; for (let i = 0; i < 260; i++) { let vx = at(VX, x, y), vy = at(VY, x, y); const mx = x + vx * sign * STEP / 2, my = y + vy * sign * STEP / 2; vx = at(VX, mx, my) * sign; vy = at(VY, mx, my) * sign; const l = Math.hypot(vx, vy); if (l < 0.25 || i && (vx * px + vy * py) / l < 0.5) break; px = vx / l; py = vy / l; x += px * STEP; y += py * STEP; if (x < -4 || y < -4 || x > w + 4 || y > h + 4 || !free(x, y, apart(x, y) * 0.5, id)) break; if (i > 40 && Math.hypot(x - sx, y - sy) < STEP * 2) break; o.push([x, y]); } return o; };
    const a = half(-1), b = half(1), P = [...a.reverse(), [sx, sy], ...b]; if (P.length < 9) continue;
    lines.push(P); P.forEach(([x, y], i) => { if (x >= 0 && y >= 0 && x <= w && y <= h) held[((y / G) | 0) * gx + ((x / G) | 0)].push([x, y, id]); if (i % 5 === 2 && i + 1 < P.length) { const dx = P[i + 1][0] - x, dy = P[i + 1][1] - y, l = Math.hypot(dx, dy) || 1, d = apart(x, y) * 1.02; seeds.push([x - dy / l * d, y + dx / l * d], [x + dy / l * d, y - dx / l * d]); } });
  }
  // which life is lived where: matter, life, mind, mathematics. And how quiet it has to be, near a thing and behind a word
  const R = Math.max(w, h) * 0.13, phase = (x, y) => { const o = [0, 0, 0, 0]; for (const m of marks) o[m[3]] += (m[4] || 1) * Math.exp(-((x - m[0]) ** 2 + (y - m[1]) ** 2) / (2 * R * R)); const s = o[0] + o[1] + o[2] + o[3], k = 1 / (s + 0.16); return o.map((v) => v * k); };
  const quiet = (x, y) => { let q = 1; for (const m of marks) if (m[2]) q = Math.min(q, 0.10 + 0.90 * smooth(m[2] * 0.72, m[2] * 1.5, Math.hypot(x - m[0], y - m[1]))); for (const b of words) q = Math.min(q, smooth(1, 1.7, Math.hypot((x - b[0]) / b[2], (y - b[1]) / b[3]))); return q; };
  // stone is slow, life is quicker, and what people make is quickest of all. Mathematics does not change
  const QUICK = [0.6, 1.1, 2, 0.1], S = []; lines.forEach((P, id) => { const seed = (id * 0.61803) % 1, N = P.length - 1, tail = (i) => Math.min(1, Math.min(i, N - i) / 7), Q = P.map(([x, y], i) => [x, y, quiet(x, y) * tail(i), phase(x, y)]), mean = Q.reduce((a, p) => a + p[3][0] * QUICK[0] + p[3][1] * QUICK[1] + p[3][2] * QUICK[2] + p[3][3] * QUICK[3], 0) / Q.length; for (let i = 0; i < N; i += 2) { const a = Q[i], b = Q[Math.min(N, i + 2)]; S.push(a[0], a[1], b[0], b[1], i * STEP, Math.min(N, i + 2) * STEP, seed, 0.25 + mean, a[2], b[2], 0, 0, ...a[3]); } });
  const wash = [], M = 36, K = 48; for (let j = 0; j < K; j++) for (let i = 0; i < M; i++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { const x = (i + a) / M * (w + 80) - 40, y = (j + b) / K * (h + 80) - 40; wash.push(x, y, ...phase(x, y)); }
  return { lines: new Float32Array(S), wash: new Float32Array(wash), count: lines.length };
}

function flowField(solid) {
  const { gl } = solid, LENSES = 12, WARP = `
    uniform vec4 lens[${LENSES}]; uniform vec4 more[${LENSES}];
    vec4 bend(vec2 p) {
      float grown = 1., close_ = 1.;
      for (int n = 0; n < ${LENSES}; n++) { vec4 l = lens[n]; if (l.z < 1.) continue;
        for (int i = 0; i < 2; i++) { vec2 d = p - l.xy; float q = dot(d, d) / (l.z * l.z); if (q >= 1.) break; float k = (1. - q) * (1. - q), m = 1. + l.w * k, a = more[n].x * k * .5; p = l.xy + mat2(cos(a), sin(a), -sin(a), cos(a)) * d * m; grown *= m; close_ *= min(1., 1. + l.w * (1. - q) * (1. - 5. * q)); }
        vec2 d = p - l.xy; float r = length(d), w = (r - more[n].y) / 34.; p += d / max(r, 1.) * more[n].z * exp(-w * w); }                      // a blow goes through it as a ring
      return vec4(p, grown, close_);
    }`;
  const VS = `#version 300 es
    precision highp float; layout(location=0) in vec4 ab; layout(location=1) in vec4 q; layout(location=2) in vec4 z; layout(location=3) in vec4 phase;
    ${SPACE.glsl} ${WARP}
    uniform vec2 at; uniform vec3 zoom; out vec4 col_; out vec2 on; out float along, seed, thin, tight, quick;
    void main() {
      vec4 A = bend(ab.xy + at), B = bend(ab.zw + at); vec2 a = zoom.xy + (A.xy - zoom.xy) * zoom.z, b = zoom.xy + (B.xy - zoom.xy) * zoom.z, d = b - a; float l = max(length(d), 1e-3); d /= l;
      float e = float(gl_VertexID / 2), side = float(gl_VertexID % 2) * 2. - 1.; vec2 P = mix(a - d * .3, b + d * .3, e) + vec2(-d.y, d.x) * side * 3.2;
      gl_Position = onPage(P, 0.); on = vec2(side * 3.2, mix(z.x, z.y, e)); along = mix(q.x, q.y, e); seed = q.z; thin = mix(A.z, B.z, e); tight = min(A.w, B.w); quick = q.w; col_ = phase;
    }`, FS = `#version 300 es
    precision highp float; in vec4 col_; in vec2 on; in float along, seed, thin, tight, quick; out vec4 o; uniform vec3 c0, c1, c2, c3, ink; uniform float dpr, sec, strong, k;
    void main() {
      // a mark goes along each line, the way that things came. It is all that moves when nobody is there
      // where space is pressed together the ink is shared out, so the rim is no darker than the rest
      float gap = 210. + 160. * seed, s = fract((along - sec * (5. + 4. * seed) * quick) / gap + seed * 7.) * gap, head = s < 7. ? (7. - s) * .36 : 0., wave = .5 + .5 * sin(along / 120. - sec * .22 * quick + seed * 20.);
      float half_ = max(.42, head * .8), a = smoothstep(half_ + .55 / dpr + .25, half_ - .25, abs(on.x)); float t = col_.x + col_.y + col_.z + col_.w; vec3 c = mix(ink, (c0 * col_.x + c1 * col_.y + c2 * col_.z + c3 * col_.w) / max(t, .01), .25 + .75 * t);
      a *= on.y * strong * k * mix(.62, 1., wave) * (head > 0. ? 1.35 : 1.) * mix(1., .72, clamp(thin - 1., 0., 1.)) * clamp(tight, .16, 1.); if (a < .003) discard; o = vec4(c * a, a);
    }`;
  const WS = `#version 300 es
    precision highp float; layout(location=0) in vec2 p; layout(location=1) in vec4 phase; ${SPACE.glsl} ${WARP} uniform vec2 at; uniform vec3 zoom; uniform vec3 c0, c1, c2, c3; uniform float k, tint; out vec4 col;
    void main() { vec4 A = bend(p + at); gl_Position = onPage(zoom.xy + (A.xy - zoom.xy) * zoom.z, 0.); float t = phase.x + phase.y + phase.z + phase.w; col = vec4((c0 * phase.x + c1 * phase.y + c2 * phase.z + c3 * phase.w) / max(t, .01), t * t * tint * k); }`, WF = `#version 300 es
    precision mediump float; in vec4 col; out vec4 o; void main() { float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5) - .5, a = col.a + n / 255.; o = vec4(col.rgb * a, a); }`;
  const P = solid.program(VS, FS), W = solid.program(WS, WF), kept = new Map();
  const vertex = (data, stride, parts, each) => { const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); let o = 0; parts.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, o * 4); if (each) gl.vertexAttribDivisor(i, 1); o += n; }); return { vao, buf, n: data.length / stride }; };
  return {
    hold(key, flow) { kept.set(key, [vertex(flow.lines, 16, [4, 4, 4, 4], true), vertex(flow.wash, 6, [2, 4], false)]); },
    has: (key) => kept.has(key),
    forget() { for (const v of kept.values()) for (const b of v) { gl.deleteBuffer(b.buf); gl.deleteVertexArray(b.vao); } kept.clear(); },
    // f: { ages: [[key, how much]], at: [x, y], clip: [x, y, w, h], zoom: [x, y, k], lenses, phases: four colours, ink, sec, strong, tint, dpr }
    draw(f) {
      if (gl.isContextLost()) return; const [x, y, w, h] = f.clip.map((v) => Math.round(v * f.dpr)); if (w < 1 || h < 1) return;
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, gl.canvas.height - y - h, w, h);
      const L = new Float32Array(LENSES * 4), M = new Float32Array(LENSES * 4); f.lenses.slice(0, LENSES).forEach((l, i) => { L.set([l.x, l.y, l.r, l.open], i * 4); M.set([l.twist || 0, ...(l.wave || [0, 0]), 0], i * 4); });
      const same = Object.assign({ at: f.at, zoom: f.zoom, sec: f.sec, strong: f.strong, tint: f.tint, ink: f.ink, c0: f.phases[0], c1: f.phases[1], c2: f.phases[2], c3: f.phases[3] }, solid.page(f.dpr, 1000));
      for (const [Q, i] of [[W, 1], [P, 0]]) { solid.set(Q, same); gl.uniform4fv(Q.u("lens"), L); gl.uniform4fv(Q.u("more"), M); for (const [key, k] of f.ages) { const v = kept.get(key); if (!v || k < 0.01) continue; gl.uniform1f(Q.u("k"), k); gl.bindVertexArray(v[i].vao); if (i) gl.drawArrays(gl.TRIANGLES, 0, v[i].n); else gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, v[i].n); } }
      gl.disable(gl.SCISSOR_TEST);
    },
  };
}
