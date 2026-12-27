import { RIVERED, SHOWN } from '@hkp/grow';
import { HEAD, INK } from '../shaders.ts';

/** From a place near the reader to the page. Nearness is kept as a power of ten, so that a leaf and a far hill share one. */
const LENS = `
  uniform mat3 view; uniform vec3 off; uniform vec4 lens; uniform vec2 near;
  vec4 seen(vec3 v) { float w = -v.z, d = clamp((log2(max(w, 1e-12)) - near.x) / (near.y - near.x), 0., 1.) * 2. - 1.; return vec4(v.x * lens.x + w * lens.z, v.y * lens.y + w * lens.w, d * w, w); }`;
/** Far things take on the colour of the page. */
const AIR = `
  uniform float air, fade;
  vec3 hazy(vec3 c, float d) { return mix(c, paper, (1. - exp(-d / air)) * .93); }`;

/** So many pieces of line the known waters of one setting can have. */
export const BANKS = 128;

export const LAND = [
  `${HEAD}${LENS}
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 c; layout(location=3) in vec3 b; layout(location=4) in vec4 e; layout(location=5) in vec4 f; layout(location=6) in vec4 g; uniform mat3 own; uniform vec3 moved; out vec3 N, P; out vec2 here; out vec3 edge; out vec4 share, bare, aside, half_; out float far;
  void main() { vec3 q = own * p, v = view * (q + off); N = own * n; P = q + moved; share = c; bare = e; aside = f; half_ = g; edge = b; here = vec2(p.x, -p.z); far = length(q + off); gl_Position = seen(v); }`,
  `${HEAD}${INK}${AIR}
  in vec3 N, P; in vec4 share, bare, aside, half_; in vec2 here; in vec3 edge; in float far; out vec4 o; uniform mat3 view; uniform float high, crowns, warmth; uniform vec2 field, corner; uniform vec4 streets; uniform vec2 along; uniform vec4 banks[${BANKS}]; uniform vec4 wides[${BANKS / 4}]; uniform int many; uniform float cell; uniform float spread;
  // the net knows how far a bank is only as well as its cells are wide, so close to one it is measured on the line itself
  float bank(vec2 w, float near) { if (near > cell * 2.) return near; float d = 1e9; for (int i = 0; i < many; i++) { vec2 a = banks[i].xy, b = banks[i].zw - a; d = min(d, length(w - a - b * clamp(dot(w - a, b) / dot(b, b), 0., 1.)) - wides[i / 4][i % 4]); } return d; }
  ${RIVERED}
  float worley(vec2 x, out vec2 to) { vec2 i = floor(x), f = fract(x); float d = 9.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 g = vec2(a, b), q = g + .5 + .8 * (vec2(hash(vec3(i + g, 1.)), hash(vec3(i + g, 2.))) - .5) - f; float e = dot(q, q); if (e < d) { d = e; to = q; } } return sqrt(d); }
  void main() {
    vec3 n = normalize(N); vec2 w = P.xz, real = w; float px = max(length(fwidth(w)), 1e-6), bump = 0., line = 0.; vec4 e4 = clamp(max(fwidth(share), vec4(edge.y * .5)), .004, .5), cover = smoothstep(.5 - e4, .5 + e4, share);
    vec3 grass = mix(mix(ochre, paper, .35), life, mix(.62, .9, warmth)), c = grass;
    c = mix(c, mix(ochre, paper, .3), .35 * smoothstep(.45, .7, noise(vec3(w / 60., 2.))));
    // where nothing grows: sand in long ripples, broken rock, ice with a few cracks, and wet ground
    vec4 e5 = clamp(max(fwidth(bare), vec4(edge.y * .5)), .02, .5), open = smoothstep(.5 - e5, .5 + e5, bare);
    c = mix(c, mix(ochre, paper, .45), open.x); line = max(line, open.x * cut((w.y * .9 + 9. * noise(vec3(w / 47., 5.)) + 60. * noise(vec3(w / 420., 6.))) * .09, .16, 6.) * .3);
    c = mix(c, mix(mix(matter, paper, .5), ochre, .3), open.y); bump += open.y * (fbm(vec3(w / 34., 2.)) - .5) * .9 * smoothstep(20., 5., px);
    c = mix(c, mix(paper, sea, .16), open.z); line = max(line, open.z * cut((w.x * .5 + w.y + 90. * noise(vec3(w / 300., 7.))) * .008, .05, 3.) * .35);
    c = mix(c, mix(life, sea, .4), open.w * .8); line = max(line, open.w * cut(w.y * .12 + 2. * noise(vec3(w / 30., 8.)), .2, 5.) * .35);
    // fields that are ploughed, and those that are left for hay
    vec2 id = floor((real - corner) / field), in_ = fract((real - corner) / field) * field; float h = hash(vec3(id, 4.)), way = h > .5 ? in_.x : in_.y, k = cover.y;
    vec3 crop = h < .3 ? mix(ochre, hot, .25) : h < .6 ? mix(ochre, paper, .25) : mix(life, paper, .3);
    c = mix(c, crop, k * .85); line = max(line, k * cut(way * 1.2, .34, 5.) * step(h, .75) * .7);
    float hedge = min(min(in_.x, field.x - in_.x), min(in_.y, field.y - in_.y)); line = max(line, k * smoothstep(px * 1.1 + .4, px * .3, hedge) * .8 * smoothstep(45., 14., px));
    c = mix(c, mix(life, paper, .22 * (1. - dark)), .85 * smoothstep(30., 110., px) * (1. - clamp(open.x + open.y + open.z, 0., 1.)));
    // streets between the houses
    vec2 way2 = mat2(cos(along.x), -sin(along.x), sin(along.x), cos(along.x)) * here + streets.zw, b = mod(way2, streets.xy); float street = min(min(b.x, streets.x - b.x), min(b.y, streets.y - b.y)) - along.y / 2.;
    c = mix(c, street < 0. ? mix(ochre, paper, .55) : mix(mix(matter, paper, .5), warm, .25), cover.z); line = max(line, cover.z * smoothstep(px * 1.2, 0., abs(street)) * .6);
    // roofs, from too far off to see a house
    vec2 r = fract(w / 9.) - .5; float roof = step(2., street) * smoothstep(.5, 1.5, px) * cover.z; c = mix(c, mix(hot, matter, .35 + .4 * hash(vec3(floor(w / 9.), 1.))), roof * .7);
    // the wood from above: one round crown for each tree
    vec2 to; float d = worley(w / 10., to), show = cover.x * crowns; float grain = smoothstep(4.5, 1.2, px);
    vec3 dome = normalize(vec3(-to.x * 1.5, .75, -to.y * 1.5)); vec3 m = normalize(mix(n, dome, show * grain * .95)); 
    vec3 leafy = mix(life, mix(life, ink, dark > .5 ? -.12 : .22), hash(vec3(floor(w / 23.), 5.)) * .6); leafy = mix(leafy, mix(life, ochre, .55), .45 * step(.86, hash(vec3(floor(w / 10.), 6.))));
    c = mix(c, leafy, cover.x * mix(mix(.3, .92, smoothstep(.02, .6, px)), .12, smoothstep(30., 110., px))); line = max(line, show * grain * smoothstep(.5, .74, d) * .6); bump += show * (noise(vec3(w / 41., 9.)) - .5) * .35 * smoothstep(40., 12., px);
    // close by, the ground itself
    float close = smoothstep(.12, .015, px); bump += close * (fbm(vec3(w * 2.2, 1.)) - .5) * .7 * (1. - cover.w); 
    float fine = smoothstep(.02, .003, px); bump += fine * (fbm(vec3(w * 17., 3.)) - .5) * .5; c = mix(c, mix(ochre, ink, .25), close * .4 * smoothstep(.5, .68, noise(vec3(w * 1.3, 8.))));
    vec3 v = view * m; vec3 t = toned(c, v, bump * (dark > .5 ? .4 : 1.), dark > .5 ? .3 : .72); 
    // water is ruled, and moves a little
    float shore = min(bank(real, edge.x), edge.z), wet = max(fwidth(shore), .02), e = max(smoothstep(wet, -wet, shore), max(cover.w, rivered(aside, half_, px)));
    if (e > .0 || shore < wet * 3.) { vec3 s = mix(sea, paper, .25); float u = w.y * .16 + 1.6 * noise(vec3(w * .012, sec * .05)) + .3 * noise(vec3(w * .11, sec * .3)); s = mix(s, ink, cut(u * 3., .22 + .16 * noise(vec3(w * .02, 4.)), 7.) * .5 * smoothstep(110., 45., px)); t = mix(t, s, e); line = max(line * (1. - e), smoothstep(wet * 1.6, wet * .5, abs(shore)) * .75); }
    t = mix(t, ink, line * (dark > .5 ? .4 : .62)); t = hazy(t, far); o = vec4(t, 1.) * fade * smoothstep(spread, spread * .15, length(real));
  }`,
] as const;

/** Many of one shape: each has its place, its size, which way it is turned, and its colour. */
export const STAND = [
  `${HEAD}${LENS}${SHOWN}
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 o; layout(location=3) in vec2 c; layout(location=4) in vec3 e;
  layout(location=5) in vec3 a; layout(location=6) in vec3 s; layout(location=7) in vec3 y; layout(location=8) in vec3 w;
  uniform mat3 own; uniform vec2 page; uniform float hull, reach, sec, sway, fine; out vec3 N, Q, E, tint; out vec2 C; out float far, seed;
  void main() {
    float d = length(a + off), grown = y.z > 1.5 ? shown(y.z - 2., d, fine) : smoothstep(reach, reach * .72, d), big = y.z > 1.5 ? drawn(s.y, d, fine, 7.) / s.y : 1.; mat3 t = mat3(cos(y.x), 0., -sin(y.x), 0., 1., 0., sin(y.x), 0., cos(y.x));
    vec3 q = own * p * s * big * mix(1., grown, min(y.z, 1.)); float wind = sway * p.y * p.y * s.y; q.x += wind * .012 * sin(sec * 1.3 + y.y * 6. + a.x * .07); q.z += wind * .008 * sin(sec * 1.7 + y.y * 9.);
    vec3 v = view * (t * q + a + off); N = view * t * normalize(own * n / max(s, vec3(1e-6))); Q = p; C = c; E = e; tint = w; far = length(v); seed = y.y;
    gl_Position = grown < .02 && y.z > .5 ? vec4(2., 2., 2., 1.) : seen(v);
    if (hull > 0.) { vec2 u = (view * t * own * o).xy; gl_Position.xy += u / max(length(u), 1e-4) * min(1., length(u) * 8.) * hull / page * 2. * gl_Position.w; gl_Position.z += 2e-4 * gl_Position.w; }
  }`,
  `${HEAD}${INK}${AIR}
  in vec3 N, Q, E, tint; in vec2 C; in float far, seed; out vec4 o; uniform int kind; uniform float hull, lobes, clear;
  float worley(vec2 x) { vec2 i = floor(x), f = fract(x); float d = 9., e = 9.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 g = vec2(a, b), q = g + .5 + .75 * (vec2(hash(vec3(i + g, 1.)), hash(vec3(i + g, 2.))) - .5) - f; float k = dot(q, q); if (k < d) { e = d; d = k; } else e = min(e, k); } return sqrt(e) - sqrt(d); }
  void main() {
    // what would stand right before the eye on its way down opens, so that nothing hides the ground
    if (kind < 3 && far < clear * (hull > 0. ? 3. : 1.4) && far < clear * (hull > 0. ? 3. : .6 + .8 * noise(Q * 14. + seed * 5.))) discard;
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
