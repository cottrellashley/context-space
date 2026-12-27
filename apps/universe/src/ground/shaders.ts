import { HEAD, INK } from '../shaders.ts';

/** From a place near the reader to the page. Nearness is kept as a power of ten, so that a leaf and a far hill share one. */
const LENS = `
  uniform mat3 view; uniform vec3 off; uniform vec4 lens; uniform vec2 near;
  vec4 seen(vec3 v) { float w = -v.z, d = clamp((log2(max(w, 1e-12)) - near.x) / (near.y - near.x), 0., 1.) * 2. - 1.; return vec4(v.x * lens.x + w * lens.z, v.y * lens.y + w * lens.w, d * w, w); }`;
/** Far things take on the colour of the page. */
const AIR = `
  uniform float air, fade;
  vec3 hazy(vec3 c, float d) { return mix(c, paper, (1. - exp(-d / air)) * .93); }`;

export const LAND = [
  `${HEAD}${LENS}
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 c; layout(location=3) in vec2 g; out vec3 N, P; out vec4 share; out vec2 at; out float far;
  void main() { vec3 v = view * (p + off); N = n; P = p; share = c; at = g; far = length(p + off); gl_Position = seen(v); }`,
  `${HEAD}${INK}${AIR}
  in vec3 N, P; in vec4 share; in vec2 at; in float far; out vec4 o; uniform mat3 view; uniform float high, crowns, warmth, streets; uniform vec2 field, corner; uniform vec3 mid_; uniform vec4 banks[24]; uniform float wides[24]; uniform int many; uniform vec2 wooded; uniform float spread;
  // the same chance and the same winding of the banks as in setting.ts, so that the water ends where the land does
  float chance(int x, int y, int k) { int h = x * 374761393 + y * 668265263 + k * 2147483589; h = (h ^ int(uint(h) >> 13)) * 1274126177; h ^= int(uint(h) >> 16); h *= -2048144777; uint u = uint(h); return float(u ^ (u >> 13)) / 4294967296.; }
  float wave(vec2 p, int k) { vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.); int x = int(i.x), y = int(i.y); return mix(mix(chance(x, y, k), chance(x + 1, y, k), f.x), mix(chance(x, y + 1, k), chance(x + 1, y + 1, k), f.x), f.y) * 2. - 1.; }
  float bank(vec2 w) { float k = min(length(w) / 900., 1.), d = 1e9; w += 130. * k * vec2(wave(w / 700., 5), wave(w / 700., 6)); for (int i = 0; i < many; i++) { vec2 a = banks[i].xy, b = banks[i].zw - a; d = min(d, length(w - a - b * clamp(dot(w - a, b) / dot(b, b), 0., 1.)) - wides[i]); } return d; }
  float worley(vec2 x, out vec2 to) { vec2 i = floor(x), f = fract(x); float d = 9.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 g = vec2(a, b), q = g + .5 + .8 * (vec2(hash(vec3(i + g, 1.)), hash(vec3(i + g, 2.))) - .5) - f; float e = dot(q, q); if (e < d) { d = e; to = q; } } return sqrt(d); }
  // the woods and the fields are worked out here as well as in coverAt, or the mesh would draw them out along its rings
  vec4 grown(vec2 w, vec4 c) {
    float near = length(w + vec2(0., 10.)), px = length(fwidth(w)), open = smoothstep(170., 70., length(vec2(w.x * .8, w.y - 40.))) * 1.4;
    float u = .5 + .5 * wave(w / 620., 11) * smoothstep(190., 60., px) + .22 * wave(w / 170., 12) * smoothstep(60., 18., px) - open, soft = .05 + px / 320.;
    float wood = smoothstep(1. - wooded.x - soft, 1. - wooded.x + soft, u * .8 + .1) * (1. - c.z) * smoothstep(2., 9., near);
    ivec2 i = ivec2(floor((w - corner) / field)); float f = step(chance(i.x, i.y, 21), wooded.y); f = mix(f, wooded.y, smoothstep(18., 55., px));
    return vec4(wood, f * (1. - wood) * (1. - c.z) * smoothstep(60., 120., near), c.zw);
  }
  void main() {
    vec3 n = normalize(N); vec2 w = at, real = P.xz + mid_.xy; float px = max(length(fwidth(w)), 1e-6), bump = 0., line = 0.; vec4 cover = grown(real, share);
    vec3 grass = mix(mix(ochre, paper, .35), life, mix(.62, .9, warmth)), c = grass;
    c = mix(c, mix(ochre, paper, .3), .35 * smoothstep(.45, .7, noise(vec3(w / 60., 2.))));
    // fields that are ploughed, and those that are left for hay
    vec2 id = floor((real - corner) / field), in_ = fract((real - corner) / field) * field; float h = hash(vec3(id, 4.)), way = h > .5 ? in_.x : in_.y, k = cover.y;
    vec3 crop = h < .3 ? mix(ochre, hot, .25) : h < .6 ? mix(ochre, paper, .25) : mix(life, paper, .3);
    c = mix(c, crop, k * .85); line = max(line, k * cut(way * 1.2, .34, 5.) * step(h, .75) * .7);
    float hedge = min(min(in_.x, field.x - in_.x), min(in_.y, field.y - in_.y)); line = max(line, k * smoothstep(px * 1.1 + .4, px * .3, hedge) * .8);
    c = mix(c, mix(life, paper, .22 * (1. - dark)), .85 * smoothstep(30., 110., px));
    // streets between the houses
    vec2 b = fract(w / vec2(${(1040 / 8).toFixed(1)}, 95.)) * vec2(130., 95.); float street = min(min(b.x, 130. - b.x), min(b.y, 95. - b.y)) - 5.;
    c = mix(c, street < 0. ? mix(ochre, paper, .55) : mix(mix(matter, paper, .5), warm, .25), cover.z); line = max(line, cover.z * smoothstep(px * 1.2, 0., abs(street)) * .6);
    // roofs, from too far off to see a house
    vec2 r = fract(w / 9.) - .5; float roof = step(2., street) * smoothstep(.5, 1.5, px) * cover.z; c = mix(c, mix(hot, matter, .35 + .4 * hash(vec3(floor(w / 9.), 1.))), roof * .7);
    // the wood from above: one round crown for each tree
    vec2 to; float d = worley(w / 10., to), show = cover.x * crowns; float grain = smoothstep(4.5, 1.2, px);
    vec3 dome = normalize(vec3(-to.x * 1.5, .75, -to.y * 1.5)); vec3 m = normalize(mix(n, dome, show * grain * .95)); 
    vec3 leafy = mix(life, mix(life, ink, dark > .5 ? -.12 : .22), hash(vec3(floor(w / 23.), 5.)) * .6); leafy = mix(leafy, mix(life, ochre, .55), .45 * step(.86, hash(vec3(floor(w / 10.), 6.))));
    c = mix(c, leafy, cover.x * mix(.92, .12, smoothstep(30., 110., px))); line = max(line, show * grain * smoothstep(.5, .74, d) * .6); bump += show * (noise(vec3(w / 41., 9.)) - .5) * .35;
    // close by, the ground itself
    float close = smoothstep(.12, .015, px); bump += close * (fbm(vec3(w * 2.2, 1.)) - .5) * .7 * (1. - cover.w); 
    float fine = smoothstep(.02, .003, px); bump += fine * (fbm(vec3(w * 17., 3.)) - .5) * .5; c = mix(c, mix(ochre, ink, .25), close * .4 * smoothstep(.5, .68, noise(vec3(w * 1.3, 8.))));
    vec3 v = view * m; vec3 t = toned(c, v, bump * (dark > .5 ? .4 : 1.), dark > .5 ? .3 : .72); 
    // water is ruled, and moves a little
    float shore = bank(real), wet = max(fwidth(shore), .02), e = smoothstep(wet, -wet, shore);
    if (e > .0 || shore < wet * 3.) { vec3 s = mix(sea, paper, .25); float u = w.y * .16 + 1.6 * noise(vec3(w * .012, sec * .05)) + .3 * noise(vec3(w * .11, sec * .3)); s = mix(s, ink, cut(u * 3., .22 + .16 * noise(vec3(w * .02, 4.)), 7.) * .5); t = mix(t, s, e); line = max(line * (1. - e), smoothstep(wet * 1.6, wet * .5, abs(shore)) * .75); }
    t = mix(t, ink, line * (dark > .5 ? .4 : .62)); t = hazy(t, far); o = vec4(t, 1.) * fade * smoothstep(spread, spread * .15, length(real));
  }`,
] as const;

/** Many of one shape: each has its place, its size, which way it is turned, and its colour. */
export const STAND = [
  `${HEAD}${LENS}
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 o; layout(location=3) in vec2 c; layout(location=4) in vec3 e;
  layout(location=5) in vec3 a; layout(location=6) in vec3 s; layout(location=7) in vec3 y; layout(location=8) in vec3 w;
  uniform mat3 own; uniform vec2 page; uniform float hull, reach, sec, sway; out vec3 N, Q, E, tint; out vec2 C; out float far, seed;
  void main() {
    float d = length(a + off), grown = smoothstep(reach, reach * .72, d); mat3 t = mat3(cos(y.x), 0., -sin(y.x), 0., 1., 0., sin(y.x), 0., cos(y.x));
    vec3 q = own * p * s * mix(1., grown, y.z); float wind = sway * p.y * p.y * s.y; q.x += wind * .012 * sin(sec * 1.3 + y.y * 6. + a.x * .07); q.z += wind * .008 * sin(sec * 1.7 + y.y * 9.);
    vec3 v = view * (t * q + a + off); N = view * t * normalize(own * n / max(s, vec3(1e-6))); Q = p; C = c; E = e; tint = w; far = length(v); seed = y.y;
    gl_Position = grown < .02 && y.z > .5 ? vec4(2., 2., 2., 1.) : seen(v);
    if (hull > 0.) { vec2 u = (view * t * own * o).xy; gl_Position.xy += u / max(length(u), 1e-4) * min(1., length(u) * 8.) * hull / page * 2. * gl_Position.w; gl_Position.z += 2e-4 * gl_Position.w; }
  }`,
  `${HEAD}${INK}${AIR}
  in vec3 N, Q, E, tint; in vec2 C; in float far, seed; out vec4 o; uniform int kind; uniform float hull; uniform float lobes;
  float worley(vec2 x) { vec2 i = floor(x), f = fract(x); float d = 9., e = 9.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 g = vec2(a, b), q = g + .5 + .75 * (vec2(hash(vec3(i + g, 1.)), hash(vec3(i + g, 2.))) - .5) - f; float k = dot(q, q); if (k < d) { e = d; d = k; } else e = min(e, k); } return sqrt(e) - sqrt(d); }
  void main() {
    if (hull > 0.) { o = vec4(hazy(ink, far), 1.) * fade; return; }
    vec3 n = normalize(N); if (!gl_FrontFacing && kind == 3) n = -n; vec3 c = tint; float bump = 0., line = 0.;
    if (kind == 1) { // a crown: the light catches one bunch of leaves and not the next
      bump = (fbm(Q * 9. + seed * 7.) - .5) * 1.1; float g = noise(Q * 26. + seed * 9.); c = mix(c, mix(c, paper, .4), smoothstep(.55, .8, g) * .6); }
    else if (kind == 2) { // boards, bricks and slates
      vec3 w = E / max(fwidth(E), vec3(1e-6)); line = (1. - smoothstep(.4, 1.3, min(w.x, min(w.y, w.z)))) * step(E.x + E.y + E.z, 26.); }
    else if (kind == 3) { // a leaf and its veins, the large ones and then finer and finer nets of them
      vec2 u = vec2(C.x + .55, abs(C.y)); float px = max(length(fwidth(C)), 1e-9), rib = u.y - .0055 * (1.15 - u.x);
      float N1 = lobes > .5 ? lobes * 2. : 11., s = (u.x - u.y * (lobes > .5 ? .75 : .55)) * N1, side_ = abs(fract(s) - .5) / N1 * .8;
      float v2 = side_ - .0024 * (1. - u.y * 3.2);
      vec2 q = C + .004 * vec2(noise(vec3(C * 60., 1.)), noise(vec3(C * 60., 2.)));
      float v3 = worley(q * vec2(46., 60.)) / 50. - .0006, v4 = worley(q * 210.) / 210. - .00014, v5 = worley(q * 900.) / 900. - .00003;
      float a = smoothstep(px, -px, rib), b = smoothstep(px, -px, v2), e = smoothstep(px, -px, v3) * smoothstep(.004, .0012, px), f = smoothstep(px, -px, v4) * smoothstep(.0009, .0002, px), g = smoothstep(px, -px, v5) * smoothstep(.0002, .00005, px);
      c = mix(c, mix(c, ochre, .3), .5 * noise(vec3(C * 14., 5.))); c = mix(c, mix(c, paper, .55), max(max(a, b * .9), max(e * .8, max(f * .75, g * .75)))); 
      float skin = smoothstep(.00012, .00004, px); if (skin > 0.) { float w6 = worley(q * 2700.); c = mix(c, ink, skin * .22 * smoothstep(.22, .04, w6)); c = mix(c, mix(c, paper, .5), skin * .5 * hash(vec3(floor(q * 1300.), 3.))); }
      bump = smoothstep(.00025, .002, px) * (.1 * smoothstep(.02, 0., v2) - .3 * smoothstep(.006, .0, v3) * smoothstep(.004, .001, px) + (fbm(vec3(C * 40., 2.)) - .5) * .4); line = smoothstep(px * 1.8, px * .4, abs(rib)) * .55; line = max(line, smoothstep(px * 1.6, px * .3, abs(v2)) * .4 * smoothstep(.006, .001, px)); }
    if (kind == 3) { c = dark > .5 ? min(c * 1.45, vec3(1.)) : mix(c, ink, .1); line = max(line, smoothstep(2.2, .8, E.x / max(fwidth(E.x), 1e-6)) * .9); }
    vec3 t = toned(c, n, bump * (dark > .5 && kind == 3 ? .3 : 1.), dark > .5 && kind == 3 ? .25 : .85); t = mix(t, ink, line * (dark > .5 ? .5 : .8)); o = vec4(hazy(t, far), 1.) * fade;
  }`,
] as const;
