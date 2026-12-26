/* The first chapter: a star gathers its planets, and the third of them becomes the Earth and the Moon.

   A chapter is what happens on one sheet of time. It is a function of one number, `j`, from 0 when the sheet comes to the top to 1 when the
   next is about to, so it runs either way and can rest anywhere. The clock only turns what is turning. Everything here is in units of the
   scene and is placed on the chart by `stage`.

   Everything is made of the same grains. They are the cloud, then the disc, then the planets; what the collision throws off is grains
   again, and they become the Moon. So nothing has to be faded in.

     EARTH_CHAPTER            its beats: when each begins, the date, and what is said
     earthChapter(gl)         { draw(f) } the grains and the young Earth, on the canvas of the threads
     earthStage(j, sec, at)   where everything is at a moment, for that and for the drawings on top */

const EARTH_CHAPTER = {
  sheet: 6, long: 10,          // which sheet, and how many sheets' worth of scrolling it takes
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
  const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
  const ORBITS = [0.17, 0.235, 0.31, 0.385, 0.55, 0.71, 0.85, 0.97], BODY = [0.010, 0.016, 0.017, 0.012, 0.048, 0.041, 0.027, 0.026], FIRST = [2.1, 0.4, 5.3, 3.3, 1.2, 4.1, 2.7, 5.9], GATHER = [[0.42, 0.500], [0.415, 0.502], [0.41, 0.505], [0.425, 0.506], [0.325, 0.410], [0.335, 0.420], [0.36, 0.445], [0.37, 0.455]], FLAT = 0.37, TILT = -0.13, HIT = 0.68;
  const spin = (r) => 0.17 / Math.pow(r, 1.5);
  // `at`: { cx, cy, R, re, sun: [x, y, s], earth: [x, y, s] } in pixels: the middle of the scene, the reach of the disc, the size of the Earth in it, and the two places on the chart where they end
  function earthStage(j, sec, at) {
    const go = ss(0.50, 0.605, j), home = ss(0.945, 1, j), turn = sec * 0.9 + j * 34, cos = Math.cos(TILT), sin = Math.sin(TILT);
    // the system draws back to where the Sun stands on the chart while its third planet comes forward
    const near = Math.sin(clamp((j - 0.47) / 0.13) * Math.PI) * 0.28, S = { x: mix(at.cx, at.sun[0], go), y: mix(at.cy, at.sun[1], go), R: mix(at.R, at.sun[2] * 1.15, go) * (1 + near) };
    const round = (r, a, o = S) => { const x = Math.cos(a) * r * o.R, y = Math.sin(a) * r * o.R * FLAT; return [o.x + x * cos - y * sin, o.y + x * sin + y * cos, Math.sin(a)]; };
    const planets = ORBITS.map((r, k) => { const g = ss(GATHER[k][0], GATHER[k][1], j), a = FIRST[k] + spin(r) * turn, [x, y, z] = round(r, a); return { x, y, z, r: BODY[k] * S.R * 1.25 * Math.cbrt(g), a, g, k }; });
    const p3 = planets[2], out = ss(0.51, 0.605, j), big = at.re * mix(0.86, 1, ss(0.6, 0.7, j)) , blow = ss(HIT, HIT + 0.006, j) * (1 - ss(HIT + 0.01, HIT + 0.06, j));
    const E = { x: mix(mix(p3.x, at.cx, out), at.earth[0], home), y: mix(mix(p3.y, at.cy, out), at.earth[1], home), r: mix(mix(p3.r, big, out), at.earth[2] * 0.5, home), blow, flash: ss(HIT - 0.002, HIT + 0.002, j) * (1 - ss(HIT + 0.004, HIT + 0.034, j)), on: j > 0.505, spin: sec * 0.10 + j * 22,
      heat: 1 - ss(0.755, 0.885, j), crust: ss(0.755, 0.885, j), fire: ss(HIT, HIT + 0.004, j) * (1 - ss(HIT + 0.02, 0.80, j)), last: ss(0.94, 1, j), scars: ss(0.86, 0.95, j) };
    // the one that strikes it
    const w = (j - 0.625) / (HIT - 0.625), way = 1 - clamp(w), T = { r: at.re * 0.52, x: E.x + (0.93 + way * way * 3.4 + way * 1.4) * at.re * 1.12, y: E.y - (0.86 + way * 0.75 - way * way * 0.1) * at.re * 0.98, on: w > 0 && j < HIT + 0.012, sink: ss(HIT, HIT + 0.012, j) };
    // and what is made of it
    const m = ss(0.735, 0.825, j), rho = mix(mix(2.25, 2.75, ss(0.8, 0.93, j)), 1.62, home), ma = 0.6 + turn * 0.42, M = { g: m, rho, a: ma, r: E.r * 0.273 * Math.cbrt(m), x: E.x + Math.cos(ma) * rho * E.r * 0.98 + Math.sin(ma) * E.r * 0.10, y: E.y + Math.sin(ma) * rho * E.r * 0.30 - Math.cos(ma) * E.r * 0.24, z: Math.sin(ma) };
    return { j, sec, turn, S, planets, E, T, M, go, home, sun: ss(0.245, 0.315, j), FLAT, TILT, ORBITS, GATHER, HIT };
  }

  function earthChapter(gl) {
    const GRAIN = `#version 300 es
    precision highp float;
    layout(location=0) in vec4 h; layout(location=1) in vec4 k;
    uniform vec2 page; uniform float dpr, j, turn, sec, tilt, flat_, px; uniform vec3 S, from; uniform vec4 E, M; uniform float orbit[8], first[8]; uniform vec2 gather[8]; uniform int part; uniform vec3 ink, warm, cold, gold; uniform vec2 head;
    out vec4 col; out float across;
    const float PI = 3.14159265;
    float ss(float a, float b, float v) { return smoothstep(a, b, v); }
    float spin(float r) { return .17 / pow(r, 1.5); }
    float bell(float a, float b) { return sqrt(-2. * log(max(a, 1e-3))) * cos(2. * PI * b); }
    vec2 tip(vec2 p) { return vec2(p.x * cos(tilt) - p.y * sin(tilt), p.x * sin(tilt) + p.y * cos(tilt)); }
    // where a grain is: in the cloud, then in the disc, then in a planet. x, y in pixels, and how much of it is seen
    vec4 disc(float J, float T) {
      vec3 c = vec3(bell(h.x, h.y) * .40, bell(h.z, h.w) * .24, bell(h.y, h.z) * .3);
      for (int i = 0; i < 3; i++) { float f = pow(1.9, float(i)); c.xy += .115 / f * vec2(sin(c.y * 6.5 * f + sec * .16 + 1.3 * f), cos(c.x * 5.2 * f - sec * .13 + 2.1 * f)); }                      // the cloud has a slow weather of its own
      float r = .10 + .97 * pow(k.x, .72), late = k.y * .05, f = ss(.075 + late, .255 + late, J); int n = 0; float best = 9.; for (int i = 0; i < 8; i++) { float d = abs(r - orbit[i]) / (.3 + orbit[i]); if (d < best) { best = d; n = i; } }
      bool belt = (r > .435 && r < .485) || r > 1.03; float rn = belt ? r : orbit[n], sun = step(k.z, .30), gas = (1. - sun) * step(k.w, .42);
      float g = belt ? 0. : ss(gather[n].x - .01 + h.w * .025, gather[n].y - .02 + h.w * .025, J);
      float a0 = atan(c.y, c.x), ra = length(c.xy), rel = mod(a0 - first[n] + 40. * PI, 2. * PI) - PI, orb = belt ? a0 + spin(r) * T : first[n] + PI + rel * pow(1. - g, 1.3) + PI * 0. + spin(rn) * T;
      if (!belt) orb = first[n] + spin(rn) * T + rel * pow(1. - g, 1.3);
      // it winds up as it falls in
      float wind = f * (2.4 + 1.1 / (r + .12)), a = mix(a0, orb, f) - (1. - f) * f * wind * 1.6, q = mix(ra, mix(r, rn, ss(0., .75, g)), f);
      a = a0 + (orb - a0) * f * f + (f - f * f) * wind;
      float fall = sun * ss(.12 + h.x * .10, .27 + h.x * .03, J); q *= 1. - fall * .985; a += fall * 5.;
      float blown = gas * ss(.385 + r * .03, .455 + r * .035, J); q += blown * (1.0 + h.y * .9);
      float z = mix(c.y, (h.w - .5) * .035 * (.4 + r), f), depth = sin(a) * q;
      vec2 p = vec2(cos(a) * q, mix(c.y, depth * flat_ - z * .9, f)); p.x = mix(c.x, p.x, f);
      float come = ss(-.12 + h.z * .10, -.03 + h.z * .115, J - .0), seen = come * (1. - ss(.8, 1., fall)) * (1. - ss(.0, .85, blown)) * (1. - ss(.86, 1., g));
      // the cloud comes in along the thread it is made of
      vec2 at = S.xy + tip(p) * S.z, lead = from.xy + vec2(bell(h.y, h.x), bell(h.w, h.z)) * from.z; float w = ss(h.z * .06, .055 + h.z * .06, J); at = mix(lead, at, w) + vec2(0., -sin(w * PI) * .22 * S.z);
      seen *= ss(0., .012, J - h.z * .05);
      return vec4(at, seen, r);
    }
    // what the collision throws off, round the Earth (E: x, y, r and how long ago)
    vec4 thrown(float J, float T) {
      float age = J - .68, out_ = 1. - exp(-age * 95. * (.35 + 1.5 * h.z)), far = step(.40, k.y), a0 = -.86 + (k.z - .5) * (.35 + 1.5 * (1. - h.z) * ss(0., .014, age)), round_ = (.55 + 2.2 * h.x) * ss(-.004, .030, age) + 6.283 * h.y * ss(.006, .058, age);
      float ring = 1.55 + 1.15 * pow(k.x, 1.2), g = ss(.715 + h.z * .03, .785 + h.z * .02, J), back = (1. - far) * ss(.010, .045 + .02 * h.w, age), rho = 1.02 + (ring * mix(1., 1.75, (1. - far) * h.w) - 1.) * out_ * (1. + .8 * h.w * (1. - ss(0., .035, age))); rho = mix(rho, .7, back);
      float w = .42 * T * mix(pow(2.25 / ring, 1.5), 1., ss(0., .6, g)) * ss(.012, .062, age), a = a0 + round_ + w; float rel = mod(a - M.w + 61. * PI, 2. * PI) - PI; a = M.w + rel * pow(1. - g, 1.2); rho = mix(rho, M.z, ss(0., .8, g));
      float lift = (1. - ss(0., .045, age)); float rise = (h.w - .5) * mix(.05, 1.0, lift) * out_;
      vec2 p = vec2(cos(a) * rho * .98 + sin(a) * .10, sin(a) * rho * mix(.30, .95, lift) - cos(a) * .24 * (1. - lift) + rise * .6) * E.z;
      float hidden = step(sin(a), 0.) * step(length(p), E.z * .99) * (1. - lift);
      return vec4(E.xy + p, step(0., age) * (1. - ss(.75, 1., back)) * (1. - ss(.86, 1., g)) * (1. - hidden), 1. - ss(0., .07, age));
    }
    // rocks still falling on it, all the time that the chapter rests there
    vec4 falling(float J, float T, float d) {
      float early = ss(.555, .60, J) * (1. - ss(.63, .655, J)), late = ss(.868, .895, J) * mix(1., .3, ss(.895, .945, J)) * (1. - ss(.945, .96, J)), many = max(early, late), t = fract(sec * (.32 + .3 * h.x) + h.y) + d, a = (h.z < .72 ? -2.35 : .55) + (h.w - .5) * .75, b = a + (k.y - .5) * 2.3;
      bool moon = k.x > .86 && late > 0.; vec2 c = moon ? M.xy : E.xy; float r = moon ? E.z * .27 : E.z; vec2 hit = c + vec2(cos(b), sin(b)) * r * (.35 + .6 * k.y), dir = normalize(vec2(cos(a), sin(a) * .8)); float go = clamp(t / .82, 0., 1.);
      return vec4(hit + dir * (1. - go) * E.z * (3.4 + k.z), step(k.w, many * .6) * ss(0., .12, t) * (1. - step(.82, t)), 1.);
    }
    vec4 where(float J, float T, float d) { return part == 0 ? disc(J, T) : part == 1 ? thrown(J, T) : falling(J, T, d); }
    void main() {
      vec4 a = where(j, turn, 0.), b = part == 2 ? where(j, turn, .03) : where(j + .0006, turn + .05, 0.); vec2 d = b.xy - a.xy; float v = length(d); d = v > 1e-3 ? d / v : vec2(1., 0.);
      float dash = part == 2 ? 10. + 26. * k.z : clamp(v * (part == 1 ? 2.2 : 3.2), 1.1, part == 1 ? mix(4., 22., k.w * k.w) : 9.) * mix(.6, 1.25, h.x), wide = mix(.65, 1.25, k.w * k.w) * px;
      vec2 c = vec2(float(gl_VertexID / 2) - .5, float(gl_VertexID % 2) - .5); across = c.y * 2.; vec2 P = a.xy + d * c.x * dash * px + vec2(-d.y, d.x) * c.y * (wide + 1. / dpr);
      gl_Position = vec4(P.x * dpr / page.x * 2. - 1., 1. - P.y * dpr / page.y * 2., 0., 1.);
      float hot = part == 0 ? ss(.18, .30, j) * (1. - ss(.10, .42, a.w)) : part == 1 ? a.w : .8, ice = part == 0 ? ss(.33, .40, j) * ss(.46, .56, a.w) : 0.;
      col = vec4(mix(mix(ink, warm, hot * .85), cold, ice * .75 * step(.4, h.y)), a.z * (part == 0 ? mix(.34, .74, ss(.1, .3, j)) * mix(1., .55, k.w) : .85));
      if (part == 0) col.a *= 1. - ss(.60, .68, j);
      if (part == 1) { float fresh = 1. - ss(.0, .05, j - .68); col.rgb = mix(mix(col.rgb, gold, fresh * step(.62, h.y)), ink, .55 * step(h.w, .22) * fresh); col.a *= mix(.62, 1., k.w * k.w) * mix(1., .72, ss(.03, .06, j - .68)); }
      col.a *= 1. - .86 * step(head.x, P.y) * step(P.y, head.y);                      // the date stays readable
    }`;
    const DASH = `#version 300 es
    precision mediump float; in vec4 col; in float across; out vec4 o; void main() { float a = col.a * smoothstep(1., .35, abs(across)); o = vec4(col.rgb * a, a); }`;
    const BALL = `#version 300 es
    precision highp float; uniform vec2 page; uniform float dpr; uniform vec3 at; uniform float reach; out vec2 p; void main() { p = (vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.) * reach; vec2 P = (at.xy + p * at.z) * dpr; gl_Position = vec4(P.x / page.x * 2. - 1., 1. - P.y / page.y * 2., 0., 1.); }`;
    // the young Earth and what struck it, cut as an engraver would: lines that follow the ball and swell where it is dark
    const ROCK = `#version 300 es
    precision highp float; in vec2 p; out vec4 o; uniform vec3 at, ink, paper, warm, hot, stone, light; uniform float dpr, sec, heat, crust, scars, spin, blow, flash, seed, px, fire, last;
    float h(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    float fbm(vec3 x) { return .53 * n(x) + .27 * n(x * 2.03 + 3.1) + .13 * n(x * 4.1 + 7.7) + .07 * n(x * 8.3); }
    // the plates of the first crust: how far a place is from the nearest crack
    float crack(vec3 x) { vec3 i = floor(x), f = fract(x); float a = 9., b = 9.; for (int X = -1; X < 2; X++) for (int Y = -1; Y < 2; Y++) for (int Z = -1; Z < 2; Z++) { vec3 g = vec3(X, Y, Z), q = g + .5 + .42 * sin(sec * .12 + 6.28 * vec3(h(i + g), h(i + g + 5.2), h(i + g + 9.7))) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else b = min(b, d); } return sqrt(b) - sqrt(a); }
    void main() {
      // the blow runs round it
      float a = atan(p.y, p.x), L = length(p), rim = 1. + blow * (.10 * cos(2. * (a + .72)) + .018 * sin(3. * a + sec * 2.) ) , r = L / rim, e = fwidth(L) * .9;
      float in_ = 1. - smoothstep(1. - e, 1. + e, r);
      float glow = 0.; if (r > 1.) { float cell = a * 34., id = floor(cell), at_ = fract(cell) - .5, w = h(vec3(id, 3., 1.)), near = pow(.5 + .5 * cos(a + .76), 2.2), long_ = .06 + near * (.25 + 1.25 * w * w); glow = flash * step(r, 1. + long_) * smoothstep(.34 * (1. - (r - 1.) / long_), .0, abs(at_ + (w - .5) * .3)) * smoothstep(.02, .10, near); }
      if (in_ + glow < .004) discard;
      vec3 N = vec3(p / rim, 0.); N.z = sqrt(max(0., 1. - min(1., r * r))); vec3 Q = N; float t = .32; Q.xy = mat2(cos(t), sin(t), -sin(t), cos(t)) * Q.xy; Q.xz = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * Q.xz; Q += seed;
      float melt = fbm(Q * 2.1 + vec3(sec * .05, -sec * .035, 0.)), flow = fbm(Q * 2.4 + melt * 1.6 + vec3(0., sec * .045, 0.)), c = crack(Q * 2.7 + .35 * melt), skin = smoothstep(.02, .12, c - mix(.62, -.10, crust)) * smoothstep(0., .12, crust), lum = dot(N, light);
      float tone = clamp(.60 - .62 * lum + .34 * (flow - .5) * heat, 0., 1.) + smoothstep(.72, 1., r) * .12;
      vec3 wash = mix(paper, mix(warm, hot, smoothstep(.42 - .30 * fire, .72 - .1 * fire, flow)), max(heat, .28 * (1. - crust)) * mix(.95, .6, smoothstep(.2, .9, lum))); float seam = 1. - smoothstep(.0, mix(.20, .07, crust), c);
      wash = mix(wash, stone, skin * mix(.95, .8, crust)); wash = mix(wash, warm, last * .42); wash = mix(wash, mix(warm, hot, .6), seam * smoothstep(.1, .4, crust) * mix(1., .3, smoothstep(.9, 1., crust)) * (1. - .8 * scars));
      // craters, one after another
      float pit = 0., ring = 0.; if (scars > 0.) for (int i = 0; i < 16; i++) { float f = float(i); vec3 d = normalize(vec3(h(vec3(f, 1.3, 2.)), h(vec3(f, 4.7, 1.)), h(vec3(f, 9.1, 6.))) - .5); float w = (.10 + .16 * h(vec3(f, 2., 8.))) * smoothstep(f / 17., f / 17. + .06, scars), g = distance(normalize(Q - seed), d) / max(w, .001); if (g < 1.4) { pit = max(pit, (1. - smoothstep(.80, 1., g)) * step(.001, w)); ring = max(ring, 1. - smoothstep(0., .13, abs(g - 1.))); } }
      tone += pit * .26 * (1. - .5 * lum); 
      // the lines go round it, are pushed about by what is under them, and are thick where it is dark
      float step_ = 3.3 * px / at.z, lat = asin(clamp(N.y * .94 + N.x * .22, -1., 1.)) + (flow - .5) * mix(.10, .42, heat) + pit * .05, v = lat / step_, fw = fwidth(v), ln = abs(fract(v) - .5) * 2.; float th = clamp(tone * 1.05 - .16, 0., .94), cut = smoothstep(th + fw, th - fw, ln) * step(.02, th) * smoothstep(1.1, .5, fw);
      float mer = atan(N.x * .97 - N.y * .22, N.z + .25) / step_ * .8 + flow, fm = fwidth(mer), lm = abs(fract(mer) - .5) * 2., tm = clamp((tone - .72) * 1.5, 0., .7); cut = max(cut, smoothstep(tm + fm, tm - fm, lm) * step(.01, tm) * smoothstep(1.1, .4, fm));
      cut = max(cut, max(ring * .75, seam * skin * .5 * smoothstep(.85, 1., crust)));
      float edge = smoothstep(1. - 1.7 * px / at.z - e, 1. - 1.7 * px / at.z + e * .5, r); vec3 k = mix(wash, mix(ink, hot * .45, heat * (1. - smoothstep(0., .6, tone)) * .4), max(cut * .92, edge)); k = mix(k, paper, flash * .75 * smoothstep(1.7, .2, distance(p, vec2(.72, -.68))));
      o = vec4(k, 1.) * in_ + vec4(mix(ink, hot, .35), 1.) * glow * .8 * (1. - in_);
    }`;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const pr = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const at = {}; return { p, u: (k) => (k in at ? at[k] : (at[k] = gl.getUniformLocation(p, k))) }; };
    const G = pr(GRAIN, DASH), B = pr(BALL, ROCK), vao = gl.createVertexArray(), none = gl.createVertexArray(), buf = gl.createBuffer(), MOST = 15000;
    { let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, d = new Float32Array(MOST * 8).map(rnd); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } }
    // f: { stage, inks, dpr, w, h, from: [x, y, spread], many, px }
    function draw(f) {
      const { stage: s, inks: I } = f, { j, S, E, T, M } = s; gl.disable(gl.SCISSOR_TEST); gl.useProgram(G.p); gl.bindVertexArray(vao);
      const set = (P, o) => { for (const k in o) { const v = o[k], u = P.u(k); if (typeof v === "number") gl.uniform1f(u, v); else gl["uniform" + v.length + "fv"](u, v); } };
      set(G, { page: [gl.canvas.width, gl.canvas.height], dpr: f.dpr, j, turn: s.turn, sec: s.sec, tilt: s.TILT, flat_: s.FLAT, px: f.px, S: [S.x, S.y, S.R], from: f.from, E: [E.x, E.y, E.r, 0], M: [M.x, M.y, M.rho, M.a], ink: I.ink, warm: I.hot, cold: I.cold, gold: I.warm, head: f.head });
      gl.uniform1fv(G.u("orbit"), s.ORBITS); gl.uniform2fv(G.u("gather"), s.GATHER.flat()); gl.uniform1fv(G.u("first"), s.planets.map((p) => p.a - 0.17 / Math.pow(s.ORBITS[p.k], 1.5) * s.turn));
      const grains = (part, n) => { gl.useProgram(G.p); gl.bindVertexArray(vao); gl.uniform1i(G.u("part"), part); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(MOST, n)); };
      if (j < 0.68) grains(0, f.many);
      const ball = (x, y, r, o) => { gl.useProgram(B.p); gl.bindVertexArray(none); set(B, Object.assign({ page: [gl.canvas.width, gl.canvas.height], dpr: f.dpr, at: [x, y, r], reach: 1.35, sec: s.sec, px: f.px, ink: I.ink, paper: I.paper, warm: I.warm, hot: I.hot, stone: I.stone, light: [-0.62, -0.42, 0.66], blow: 0, flash: 0, scars: 0, crust: 0, heat: 1, seed: 0, spin: 0, fire: 0, last: 0 }, o)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      const moon = () => { if (M.g > 0.02) ball(M.x, M.y, M.r, { heat: 1 - s.E.crust, crust: 0.6 + 0.4 * s.E.crust, scars: s.E.scars, seed: 4, spin: 1 }); };
      if (E.on) {
        if (M.z < 0) moon();
        ball(E.x, E.y, E.r, { reach: E.flash > 0 ? 2.6 : 1.35, heat: E.heat, crust: E.crust, scars: E.scars, blow: E.blow, flash: E.flash, spin: E.spin, fire: E.fire, last: E.last });
        if (T.on) ball(T.x, T.y, T.r * (1 - T.sink), { heat: 0.55, crust: 0.72, seed: 9, spin: s.sec * 0.2 });
        if (j > 0.68 && j < 0.84) grains(1, f.many * 0.42);
        if (M.z >= 0) moon();
        if (j > 0.55) grains(2, 420);
      }
    }
    return { draw };
  }
  return { earthStage, earthChapter };
})();
