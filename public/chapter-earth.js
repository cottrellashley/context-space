/* The first chapter: a star gathers its planets, and the third of them becomes the Earth and the Moon.

   A chapter is what happens on one sheet of time. It is a function of one number, `j`, from 0 when the sheet comes to the top to 1 when the
   next is about to, so it runs either way and can rest anywhere. The clock only turns what is turning. It happens in space, and `earthStage` says where
   everything is and where it is seen from.

   Everything is made of the same grains. They are the cloud, then the disc, then the planets; what the collision throws off is grains
   again, and they become the Moon. So nothing has to be faded in.

     EARTH_CHAPTER            its beats: when each begins, the date, and what is said
     earthChapter(solid)      { draw(f) } the grains, on a canvas of solid things (solid.js)
     earthStage(j, sec, at)   where everything is at a moment, and the camera */

const EARTH_CHAPTER = {
  sheet: 6, long: 10, hit: 0.68,          // which sheet, and how many sheets' worth of scrolling it takes
  // j, billions of years ago, its name, and what is said
  beats: [
    [0.00, "A cloud", "Gas and dust that older stars left behind begin to fall together."],
    [0.11, "It turns", "As it falls it turns faster, and it flattens into a disc."],
    [0.26, "A star lights", "The middle shrinks, grows hot and shines."],
    [0.33, "The giants gather", "Far out there is ice. Jupiter and Saturn grow first, and take gas."],
    [0.43, "Worlds of stone", "The gas is gone. Near the Sun only stone and iron are left to gather."],
    [0.51, "The third one out", "Thousands of collisions build it. It is liquid rock all the way round."],
    [0.645, "The collision", "Another young planet strikes it a glancing blow."],
    [0.72, "The Moon", "What was thrown off goes round as a ring, and the ring gathers into the Moon."],
    [0.81, "A skin of stone", "The surface cools and cracks and sinks, and cools again."],
    [0.88, "The late impacts", "Rocks that were left over still fall on both, fewer and fewer. The Moon keeps the scars."],
    [0.955, "The Earth", "It takes its place on the chart."],
  ],
  // from docs/journey.md in the science of the journey. The date of the collision is a choice inside a range
  dates: [[0, 4.568], [0.26, 4.567], [0.33, 4.566], [0.43, 4.563], [0.51, 4.55], [0.645, 4.51], [0.68, 4.5], [0.81, 4.498], [0.87, 4.45], [0.91, 4.25], [0.94, 3.92], [1, 3.8]],
};

const { earthStage, earthChapter } = (() => {
  const { look, turn: turned, unit, seen } = SPACE;
  const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
  // a value that goes from one mark to the next: [j, value], ...
  const along = (marks, j) => { let i = 1; while (i < marks.length - 1 && marks[i][0] < j) i++; return mix(marks[i - 1][1], marks[i][1], ss(marks[i - 1][0], marks[i][0], j)); };
  const ORBITS = [0.17, 0.235, 0.31, 0.385, 0.55, 0.71, 0.85, 0.97], BODY = [0.018, 0.027, 0.029, 0.021, 0.076, 0.063, 0.042, 0.040], FIRST = [2.1, 0.4, 5.3, 3.3, 1.2, 4.1, 2.7, 5.9], HIT = 0.68;
  // when each gathers. Jupiter and Saturn come first, because they had to take their gas before it was gone
  const GATHER = [[0.42, 0.500], [0.415, 0.502], [0.41, 0.505], [0.425, 0.506], [0.325, 0.410], [0.335, 0.420], [0.36, 0.445], [0.37, 0.455]];
  const spin = (r) => 0.17 / Math.pow(r, 1.5), SUN = 0.085, ROLL = 0.12, STRUCK = unit([0.72, 0.62, 0.34]), BESIDE = 2.55;       // BESIDE: where the Sun stands from the young Earth, to its left and a little nearer than it
  // the camera: how high it stands, how far round it has gone and how close it is
  const HIGH = [[0, 0.10], [0.13, 0.22], [0.26, 0.40], [0.35, 0.58], [0.43, 0.48], [0.50, 0.24], [0.56, 0.16], [0.64, 0.30], [0.70, 0.26], [0.765, 0.46], [0.86, 0.22], [1, 0.24]], NEAR = [[0, 1], [0.17, 0.92], [0.28, 1.12], [0.38, 1], [0.5, 1.06]];
  // `at`: { cx, cy, R, re, earth: [x, y, s], yaw, pitch } in pixels: the middle of the scene, the reach of the disc, the size of the Earth in it, the place on the chart where it ends, and how far the reader has turned it
  function earthStage(j, sec, at) {
    const home = ss(0.945, 1, j), turn = sec * 0.9 + j * 34, fly = ss(0.505, 0.615, j), aim = ss(0.49, 0.565, j), mine = (at.yaw || 0) * (1 - home), tip = (at.pitch || 0) * (1 - home);
    const pitch = clamp(along(HIGH, j) + tip, -0.2, 1.35), planets = ORBITS.map((r, k) => { const a = FIRST[k] + spin(r) * turn, g = ss(GATHER[k][0], GATHER[k][1], j); return { k, a, g, p: [Math.cos(a) * r, 0, Math.sin(a) * r], r: BODY[k] * Math.cbrt(g) }; }), P3 = planets[2];
    // it goes round the Sun as the chapter goes on, and then round with the young Earth, so that the light stays on one side of it
    const free = 0.5 - j * 1.5, held = P3.a + Math.PI - BESIDE, yaw = Math.atan2(mix(Math.sin(free), Math.sin(held), aim), mix(Math.cos(free), Math.cos(held), aim)) + mine;
    const F = mix(at.R * 2.7, at.re * 8.5, fly), to = [mix(at.cx, at.earth[0], home), mix(at.cy, at.earth[1], home)], size = Math.exp(mix(Math.log(at.R * along(NEAR, j)), Math.log(at.re / BODY[2]), fly)) * mix(1, at.earth[2] * 0.5 / at.re, home) * (1 + 0.1 * ss(0.6, 0.72, j) * (1 - home));
    const wide = look(yaw, pitch, mix(ROLL, 0.06, fly)), close = look(mine + (j - 0.7) * 0.5, pitch, 0.06), target = P3.p.map((v) => v * aim), place = (v) => turned(wide, v.map((x, i) => (x - target[i]) * size));
    // a planet has the light of the Sun, and a little of the light of the page, or the near ones would be all night
    for (const p of planets) { const v = place(p.p), q = seen(to, F, v); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.s = p.r * size * q[3]; p.light = unit(mix3(unit(turned(wide, p.p.map((x) => -x))), [-0.45, 0.55, 0.7], 0.6)); }
    const sv = place([0, 0, 0]), sq = seen(to, F, sv), lit = ss(0.245, 0.315, j), S = { x: sq[0], y: sq[1], z: sq[2], f: sq[3], v: sv, size, r: SUN * size * sq[3] * Math.cbrt(lit), lit };
    const E = { x: P3.x, y: P3.y, z: P3.z, r: P3.s, light: unit(mix3(P3.light, turned(close, unit([Math.cos(BESIDE), 0.5, Math.sin(BESIDE)])), aim)), on: j > 0.505, spin: sec * 0.10 + j * 22, hit: turned(close, STRUCK),
      blow: ss(HIT, HIT + 0.006, j) * (1 - ss(HIT + 0.01, HIT + 0.06, j)), flash: ss(HIT - 0.002, HIT + 0.002, j) * (1 - ss(HIT + 0.004, HIT + 0.034, j)), heat: 1 - ss(0.755, 0.885, j), crust: ss(0.755, 0.885, j), fire: ss(HIT, HIT + 0.004, j) * (1 - ss(HIT + 0.02, 0.80, j)), last: ss(0.94, 1, j), scars: ss(0.86, 0.95, j) };
    // round the Earth everything is measured in Earths
    const round = (v) => { const w = turned(close, v.map((x) => x * E.r)), q = seen([E.x, E.y], F, w); return { x: q[0], y: q[1], z: w[2] + E.z, f: q[3] }; };
    const w = (j - 0.622) / (HIT - 0.622), way = 1 - clamp(w), T = Object.assign(round(STRUCK.map((x, i) => x * 1.36 + way * [2.5, 0.75, 3.1][i] + way * way * [2.2, 0.3, 1.6][i])), { on: w > 0 && j < HIT + 0.012, sink: ss(HIT, HIT + 0.012, j) }); T.r = E.r * 0.52 * T.f * (1 - T.sink);
    const m = ss(0.735, 0.825, j), rho = mix(mix(2.25, 2.75, ss(0.8, 0.93, j)), 1.62, home), ma = 0.6 + turn * 0.42, M = Object.assign(round([Math.cos(ma) * rho, Math.cos(ma) * 0.12 * rho, Math.sin(ma) * rho]), { g: m, rho, a: ma }); M.r = E.r * 0.273 * Math.cbrt(m) * M.f;
    return { j, sec, turn, S, planets, E, T, M, F, to, target, size, wide, close, fly, home, round, place: (v) => { const w = place(v), q = seen(to, F, w); return { x: q[0], y: q[1], z: w[2], f: q[3] }; } };
  }
  const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

  function earthChapter(solid) {
    const { gl } = solid, GRAIN = `#version 300 es
    precision highp float;
    layout(location=0) in vec4 h; layout(location=1) in vec4 k;
    ${SPACE.glsl}
    uniform float j, turn, sec, px, size, many; uniform vec2 to, head; uniform vec3 from, target, E, M, struck, ink, warm, cold, gold; uniform vec4 Mo; uniform mat3 wide, close; uniform float orbit[8], first[8]; uniform vec2 gather[8]; uniform int part; uniform vec4 ringed, blast;
    out vec4 col; out float across;
    const float PI = 3.14159265;
    float ss(float a, float b, float v) { return smoothstep(a, b, v); }
    float spin(float r) { return .17 / pow(r, 1.5); }
    float bell(float a, float b) { return sqrt(-2. * log(max(a, 1e-3))) * cos(2. * PI * b); }
    float kind;                                                                    // how far out it is, or how fresh
    // Each gives a place on the page, how near it is, and how much of it is seen. First the cloud, then the disc, then a planet
    vec4 disc(float J, float T, out float f_) {
      vec3 c = vec3(bell(h.x, h.y) * .42, bell(h.z, h.w) * .22, bell(h.y, h.z) * .36);
      for (int i = 0; i < 3; i++) { float f = pow(1.9, float(i)); c += .115 / f * vec3(sin(c.y * 6.5 * f + sec * .16 + 1.3 * f), cos(c.x * 5.2 * f - sec * .13 + 2.1 * f), sin(c.x * 4.7 * f + sec * .11 + 4.2 * f)); }                      // the cloud has a slow weather of its own
      float r = .10 + .97 * pow(k.x, .72), late = k.y * .05, f = ss(.075 + late, .255 + late, J); int n = 0; float best = 9.; for (int i = 0; i < 8; i++) { float d = abs(r - orbit[i]) / (.3 + orbit[i]); if (d < best) { best = d; n = i; } }
      bool belt = (r > .435 && r < .485) || r > 1.03; float rn = belt ? r : orbit[n], sun = step(k.z, .30), gas = (1. - sun) * step(k.w, .42);
      float g = belt ? 0. : ss(gather[n].x - .01 + h.w * .025, gather[n].y - .02 + h.w * .025, J);
      float a0 = atan(c.z, c.x), ra = length(c.xz), rel = mod(a0 - first[n] + 41. * PI, 2. * PI) - PI, orb = belt ? a0 + spin(r) * T : first[n] + spin(rn) * T + rel * pow(1. - g, 1.3);
      // it winds up as it falls in
      float a = a0 + (orb - a0) * f * f + (f - f * f) * f * (2.4 + 1.1 / (r + .12)), q = mix(ra, mix(r, rn, ss(0., .75, g)), f);
      float fall = sun * ss(.12 + h.x * .10, .27 + h.x * .03, J); q *= 1. - fall * .985; a += fall * 5.;
      float blown = gas * ss(.385 + r * .03, .455 + r * .035, J); q += blown * (1.0 + h.y * .9);
      // a disc is thicker further out, and is never quite flat
      float y = mix(c.y, ((h.w - .5) * .16 * r * (1. - g) + .022 * sin(a * 2. + r * 7. - T * .1) * r) * (1. + 2.5 * blown), f);
      vec3 p = vec3(cos(a) * q, y, sin(a) * q);
      float come = ss(-.12 + h.z * .10, -.03 + h.z * .115, J), here = come * (1. - ss(.8, 1., fall)) * (1. - ss(.0, .85, blown)) * (1. - ss(.86, 1., g)) * ss(0., .012, J - h.z * .05);
      vec4 s = seen(to, wide * ((p - target) * size)); kind = r; f_ = s.w;
      // the cloud comes in out of the galaxy
      vec2 lead = from.xy + vec2(bell(h.y, h.x), bell(h.w, h.z)) * from.z; float w = ss(h.z * .06, .055 + h.z * .06, J); s.xy = mix(lead, s.xy, w) + vec2(0., -sin(w * PI) * .22 * size);
      return vec4(s.xyz, here * step(.01, s.w));
    }
    // round the Earth, in Earths
    vec4 near_(vec3 p, float here, out float f_) { vec3 v = close * (p * E.z); vec4 s = seen(E.xy, v); f_ = s.w; return vec4(s.xy, v.z + Mo.w, here * step(.01, s.w)); }
    // what the collision throws off: a plume, then a ring, then the Moon
    vec4 burst(out float f_) {
      vec3 n = blast.xyz, side = normalize(cross(n, vec3(.3, .9, .2))), up2 = cross(n, side); float a = 6.283 * h.x, o = .35 + .75 * h.y, v = (.7 + 1.9 * h.z * h.z); vec3 d = normalize(n + o * (cos(a) * side + sin(a) * up2)); float t = blast.w, up_ = v * t - 1.15 * t * t;
      kind = 1. - ss(.2, 1.4, t); return near_(normalize(n + d * o * v * t * .55) * (1. + max(0., up_)), step(0., up_) * step(.001, t), f_); }
    vec4 thrown(float J, float T, out float f_) {
      float age = J - .68, out_ = 1. - exp(-age * 95. * (.35 + 1.5 * h.z)), far_ = step(.40, k.y), a0 = atan(struck.z, struck.x) + (k.z - .5) * (.35 + 1.5 * (1. - h.z) * ss(0., .014, age)), round_ = (.45 + 2.0 * h.x) * ss(-.004, .030, age) + 6.283 * h.y * ss(.006, .058, age);
      float ring = 1.55 + 1.15 * pow(k.x, 1.2), g = ss(.715 + h.z * .03, .785 + h.z * .02, J), back = (1. - far_) * ss(.010, .045 + .02 * h.w, age), rho = 1.02 + (ring * mix(1., 1.75, (1. - far_) * h.w) - 1.) * out_ * (1. + .8 * h.w * (1. - ss(0., .035, age))); rho = mix(rho, .7, back);
      float w = .42 * T * mix(pow(2.25 / ring, 1.5), 1., ss(0., .6, g)) * ss(.012, .062, age), a = a0 + round_ + w; float rel = mod(a - Mo.y + 61. * PI, 2. * PI) - PI; a = Mo.y + rel * pow(1. - g, 1.2); rho = mix(rho, Mo.x, ss(0., .8, g));
      float flat_ = ss(0., .05, age), y = mix(struck.y / length(struck.xz) * (1. + 1.1 * (h.w - .5) * out_), .12 * cos(a) + (h.w - .5) * .07 * (1. - g), flat_);
      vec3 p = mix(normalize(vec3(cos(a), y, sin(a))), vec3(cos(a), y, sin(a)), flat_) * rho; kind = 1. - ss(0., .07, age);
      return near_(p, step(0., age) * (1. - ss(.75, 1., back)) * (1. - ss(.86, 1., g)), f_);
    }
    // rocks still falling on it, all the time that the chapter rests there. Some come from behind the reader
    vec4 falling(float J, float T, float d, out float f_) {
      float early = ss(.555, .60, J) * (1. - ss(.63, .655, J)), late = ss(.868, .895, J) * mix(1., .3, ss(.895, .945, J)) * (1. - ss(.945, .96, J)), many_ = max(early, late), t = fract(sec * (.32 + .3 * h.x) + h.y) + d;
      vec3 dir = normalize(h.z < .72 ? vec3(-.75 + (h.w - .5) * .6, .72 + (k.y - .5) * .7, .15 + (k.x - .5) * 1.5) : vec3(.85, -.40 + (h.w - .5) * .7, (k.y - .5) * 1.4)), hit = normalize(dir + .8 * (vec3(k.z, h.x, fract(k.x * 7.)) - .5)); float go = clamp(t / .82, 0., 1.);
      bool moon = k.x > .86 && late > 0.; vec3 c = moon ? Mo.x * vec3(cos(Mo.y), .12 * cos(Mo.y), sin(Mo.y)) : vec3(0.); kind = 1.;
      return near_(c + hit * (moon ? .27 : 1.) + dir * (1. - go) * (3.4 + k.z), step(k.w, many_ * .6) * ss(0., .12, t) * (1. - step(.82, t)), f_);
    }
    // the light of the Sun: strokes that stand out of it on every side. e is which end
    vec4 ray(float e, out float f_) {
      float i = float(gl_InstanceID), y = 1. - 2. * (i + .5) / many, a = i * 2.39996; vec3 d = vec3(cos(a) * sqrt(1. - y * y), y, sin(a) * sqrt(1. - y * y)), v = wide * d; float lit = M.x, long_ = mod(i, 3.) < 1. ? 1.95 : mod(i, 3.) < 2. ? 1.58 : 1.42;
      vec4 s = seen(to, wide * ((d * (.085 * lit) * mix(1.22, mix(1.22, long_ + .03 * sin(sec * 1.7 + i * 2.1), lit), e) - target) * size)); f_ = s.w; kind = 0.;
      return vec4(s.xyz, lit * step(.01, s.w) * (1. - smoothstep(.25, .62, abs(v.z))));
    }
    // the ring of the second of the giants
    vec4 hoop(float T, out float f_) { float r = mix(1.45, 2.35, k.x); r += .12 * step(1.95, r); float a = 2. * PI * h.x + 2.5 * T / pow(r, 1.5); vec3 p = r * vec3(cos(a), .42 * sin(a + .6), sin(a)); vec4 s = seen(ringed.xy, wide * (p * ringed.z)); f_ = s.w; kind = .3; return vec4(s.xy, s.z + ringed.w, step(.01, s.w)); }
    void main() {
      float f_, g_; vec4 a, b; float J = j + .0006, T = turn + .05;
      if (part == 0) { a = disc(j, turn, f_); b = disc(J, T, g_); } else if (part == 1) { a = thrown(j, turn, f_); b = thrown(J, T, g_); } else if (part == 2) { a = falling(j, turn, 0., f_); b = falling(j, turn, .03, g_); } else if (part == 3) { a = ray(0., f_); b = ray(1., g_); } else if (part == 5) { a = burst(f_); b = a; b.xy += normalize(a.xy - E.xy + .01) * 4.; } else { a = hoop(turn, f_); b = hoop(turn + .03, g_); }
      vec2 d = b.xy - a.xy; float v = length(d); d = v > 1e-3 ? d / v : vec2(1., 0.);
      vec2 c = vec2(float(gl_VertexID / 2) - .5, float(gl_VertexID % 2) - .5); across = c.y * 2.;
      float dash = part == 2 ? (10. + 26. * k.z) * f_ : part == 3 ? v : part == 4 ? clamp(v * 1.5, 1., 7.) : clamp(v * (part == 1 ? 2.2 : 3.2), 1.1, (part == 1 ? mix(4., 22., k.w * k.w) : 9.) * f_) * mix(.6, 1.25, h.x), thick = (part == 3 ? 1.0 : mix(.65, 1.25, k.w * k.w)) * px * mix(1., f_, .8);
      vec2 P = (part == 3 ? (a.xy + b.xy) * .5 : a.xy) + d * c.x * dash * (part == 3 ? 1. : px) + vec2(-d.y, d.x) * c.y * (thick + 1. / dpr);
      gl_Position = a.w > .004 ? onPage(P, a.z) : vec4(2., 2., 2., 1.);
      float hot = part == 0 ? ss(.18, .30, j) * (1. - ss(.10, .42, kind)) : part == 1 || part == 5 ? kind : part == 2 ? .8 : 0., ice = part == 0 ? ss(.33, .40, j) * ss(.46, .56, kind) : part == 4 ? .5 : 0.;
      // what is further away is fainter, as in a drawing of hills
      float air = part == 3 ? 1. : clamp(mix(.30, 1., (f_ - .62) / .62), .22, 1.25) * (1. - ss(1.7, 2.6, f_));
      col = vec4(mix(mix(ink, warm, hot * .85), cold, ice * .75 * step(.4, h.y)), a.w * (part == 0 ? mix(.56, .84, ss(.1, .3, j)) * mix(1., .55, k.w) : part == 3 ? 1. : .85) * air);
      if (part == 0) col.a *= 1. - ss(.545, .60, j);
      if (part == 1) { float fresh = 1. - ss(.0, .05, j - .68); col.rgb = mix(mix(col.rgb, gold, fresh * step(.62, h.y)), ink, .55 * step(h.w, .22) * fresh); col.a *= mix(.62, 1., k.w * k.w) * mix(1., .72, ss(.03, .06, j - .68)); }
      col.a = min(1., col.a) * (P.y < head.x ? .5 : P.y < head.y ? .14 : 1.);                      // the date stays readable
    }`;
    const DASH = `#version 300 es
    precision mediump float; in vec4 col; in float across; out vec4 o; void main() { float a = col.a * smoothstep(1., .35, abs(across)); o = vec4(col.rgb * a, a); }`;
    const G = solid.program(GRAIN, DASH), vao = gl.createVertexArray(), buf = gl.createBuffer(), MOST = 15000;
    { let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, d = new Float32Array(MOST * 8).map(rnd); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } }
    // f: { stage, inks, dpr, from: [x, y, spread], head: [top, foot] of the heading, many, px }, and what the reader has thrown (bodies.js)
    function draw(f) {
      if (gl.isContextLost()) return;
      const { stage: s, inks: I } = f, { j, S, E, T, M, planets } = s, page = solid.page(f.dpr, s.F), base = Object.assign({ px: f.px, sec: s.sec, ink: I.ink, paper: I.paper, warm: I.warm, hot: I.hot, stone: I.stone, cold: I.cold, chalk: I.chalk }, page);
      const ball = (b, o) => solid.ball(Object.assign({}, base, { at: [b.x, b.y, b.r], deep: b.z, turned: s.close, axis: [-0.32, 0.947, 0], light: E.light }, o));
      // the Sun and what goes round it. When the camera is with the Earth they are out of the picture
      if (S.lit > 0 && s.fly < 0.9 && S.f > 0) ball(S, { turned: s.wide, axis: [0, 1, 0], shine: 1, light: [0, 0, 1], spin: s.sec * 0.05 });
      const giants = planets.filter((p) => p.g > 0.02 && s.fly < 0.75 && !(p.k === 2 && E.on));
      for (const p of giants) ball({ x: p.x, y: p.y, z: p.z, r: Math.max(0.9, p.s) * (1 - ss(0.45, 0.75, s.fly)) }, { turned: s.wide, light: p.light, axis: p.k === 5 ? [0, 0.92, 0.39] : [0.1, 0.995, 0], seed: p.k * 3, spin: s.turn * 0.4, bands: p.k > 3 ? 1 : 0, crust: 1, heat: p.k === 1 ? 0.45 : 0.12 });
      if (E.on) {
        ball(E, { reach: E.flash > 0 ? 2.6 : 1.2, heat: E.heat, crust: E.crust, scars: E.scars, blow: E.blow + (f.ring || 0), flash: E.flash, spin: E.spin, fire: E.fire, last: E.last, hit: f.ring && !E.blow ? f.where : [E.hit[0], E.hit[1]], spots: f.spots });
        if (T.on) ball(T, { heat: 0.55, crust: 0.72, seed: 9, spin: s.sec * 0.2 });
        if (M.g > 0.02) ball(M, { heat: 1 - E.crust, crust: 0.6 + 0.4 * E.crust, scars: E.scars, seed: 4, spin: 1 });
      }
      for (const b of f.stones || []) ball(b, { heat: 0.35, crust: 0.6, seed: b.seed, spin: s.sec * 1.3 });
      gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.bindVertexArray(vao);
      const rings = planets[5]; solid.set(G, Object.assign({ j, turn: s.turn, sec: s.sec, px: f.px, size: s.size, to: s.to, head: f.head, from: f.from, target: s.target, E: [E.x, E.y, E.r], M: [Math.cbrt(S.lit), 0, 0], Mo: [M.rho, M.a, 0, E.z], struck: STRUCK, ink: I.ink, warm: I.hot, cold: I.cold, gold: I.warm, wide: s.wide, close: s.close, ringed: [rings.x, rings.y, rings.s, rings.z], blast: f.blast || [0, 0, 1, 0] }, page));
      gl.uniform1fv(G.u("orbit"), ORBITS); gl.uniform2fv(G.u("gather"), GATHER.flat()); gl.uniform1fv(G.u("first"), FIRST);
      const grains = (part, n) => { gl.uniform1i(G.u("part"), part); gl.uniform1f(G.u("many"), n); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(MOST, n)); };
      if (j < 0.60) grains(0, f.many);
      if (S.lit > 0 && s.fly < 0.9 && S.f > 0) grains(3, 128);
      if (rings.g > 0.3 && s.fly < 0.6) grains(4, Math.round(420 * ss(0.3, 1, rings.g)));
      if (E.on && j > HIT && j < 0.84) grains(1, Math.round(f.many * 0.42));
      if (E.on && j > 0.55) grains(2, 420);
      if (E.on && f.blast && f.blast[3] < 2.4) grains(5, 260);
    }
    return { draw };
  }
  return { earthStage, earthChapter };
})();
