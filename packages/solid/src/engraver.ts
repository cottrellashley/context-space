import { DOUBLINGS, SEEN } from './field.ts';
import { type Grade, gradesOf, orderOf, type Room, roomOf } from './grades.ts';
import { BENDS, type Bend, type Lay, MAPPING } from './mapping.ts';
import type { Grains, Line, Many, Piece, Real, Skin, Solid, Tint, Wash, Wave } from './parts.ts';
import { COPY, GRAIN } from './parts.ts';
import { type Shape, STRIDE } from './shapes.ts';
import { type Run, type Sight, Sorter } from './sight.ts';
import { type Mat, STILL, type Vec } from './space.ts';

type Colour = readonly [number, number, number];
export interface Surface {
  readonly dark: boolean;
  readonly washes: Readonly<Record<Wash, Colour>>;
  readonly lines: Readonly<Record<Line, Colour>>;
  /** The colours of matter, life, mind and mathematics in the field. */
  readonly phases: readonly [Colour, Colour, Colour, Colour];
}

/** Where a thing is on the page, how tall it is there, and how it is turned. */
export interface Stand {
  readonly at: readonly [x: number, y: number, z: number];
  readonly px: number;
  readonly turn: Mat;
  /** How much of it there is, from 0 to 1. What is less than all there is drawn paler, as paper shows through. */
  readonly ink: number;
  /**
   * How many pixels the eye is from the middle, if the reader can go into the thing. Then what comes too close dissolves,
   * and what is behind the eye is not drawn. Without it the thing is looked at from outside.
   */
  readonly far?: number;
}

export interface Flow {
  readonly key: string;
  readonly lines: Float32Array;
  readonly wash: Float32Array;
}

const SKINS: Readonly<Record<Skin, number>> = {
  plain: 0,
  earth: 1,
  star: 2,
  moon: 3,
  bands: 4,
  folds: 5,
  glass: 6,
  void: 7,
  field: 8,
};
/** So many waves can go through a field at once. */
const WAVES = 3;
/** From how many heights away a thing is looked at. */
const FAR = 5;
const LIGHT: Vec = [-0.52, 0.6, 0.61];

const HEAD = `#version 300 es
  precision highp float;
  uniform vec2 page; uniform float dpr;
  vec4 onPage(vec2 p, float z) { return vec4(p.x * dpr / page.x * 2. - 1., 1. - p.y * dpr / page.y * 2., clamp(-z / 3000., -1., 1.), 1.); }`;
const STAND = `
  uniform vec3 at; uniform float px, far; uniform mat3 turn; out float close_;
  vec4 stood(vec3 v) { close_ = 0.; if (far > 0.) { v = turn * v * px; close_ = v.z / far; float f = far / max(.04 * far, far - v.z); return vec4(at.x + v.x * f, at.y - v.y * f, at.z + 2900. * (v.z < 0. ? v.z / (far - v.z) : min(close_, 1.)), f); }
    v = turn * v * px; float f = ${FAR}. * px / max(.6 * px, ${FAR}. * px - v.z); return vec4(at.x + v.x * f, at.y - v.y * f, at.z + v.z, f); }`;

/** A number as a shader wants it. */
const real = (n: number): string => n.toFixed(4);
/**
 * How a field trembles, as height and as slope along x and along y. `x` is in page heights and `tall` is the page in the
 * lengths that it trembles by. It does so by about one of them over every distance, so from far off it is smooth. `heave` in
 * `field.ts` gives the same height, to a tenth of a pixel, so that things can be put on it. Change both or neither.
 */
const HEAVE = `
  float rolled(int a, int b, int c) { uint h = ((uint(a) ^ 0x9e3779b9u) * 0x85ebca6bu) ^ uint(b); h = ((h ^ (h >> 15)) * 0xc2b2ae35u) ^ uint(c); h = (h ^ (h >> 13)) * 0x27d4eb2fu; h = (h ^ (h >> 15)) * 0x85ebca6bu; return float((h ^ (h >> 16)) >> 8) / 16777216.; }
  vec4 corners(ivec2 i, int salt) { return vec4(rolled(i.x, i.y, salt), rolled(i.x + 1, i.y, salt), rolled(i.x, i.y + 1, salt), rolled(i.x + 1, i.y + 1, salt)); }
  vec3 heave(vec2 x, float tall) {
    vec3 sum = vec3(0.);
    for (int j = 0; j < ${DOUBLINGS}; j++) {
      float wide = exp2(float(j)), on = wide / tall, seen = smoothstep(${real(SEEN[0])}, ${real(SEEN[1])}, on) * (1. - smoothstep(${real(SEEN[2])}, ${real(SEEN[3])}, on)); if (seen <= 0.) continue;
      float a = float(j) * .7 + .3, ca = cos(a), sa = sin(a), t = sec * 1.1 / sqrt(sqrt(wide)), k = floor(t), s = t - k; s = s * s * (3. - 2. * s);
      vec2 y = vec2(ca * x.x + sa * x.y, ca * x.y - sa * x.x) / on, i = floor(y), f = y - i, u = f * f * (3. - 2. * f), du = 6. * f * (1. - f); ivec2 I = ivec2(i);
      vec4 c = mix(corners(I, int(k) * 7919 + j * 31), corners(I, (int(k) + 1) * 7919 + j * 31), s) * 2. - 1.;
      float low = mix(c.x, c.y, u.x), top = mix(c.z, c.w, u.x); vec2 d = vec2(du.x * mix(c.y - c.x, c.w - c.z, u.y), du.y * (top - low));
      sum += seen * min(.62, .2 + .2 * float(j)) / tall * vec3(mix(low, top, u.y), vec2(ca * d.x - sa * d.y, sa * d.x + ca * d.y) / on);
    }
    return sum;
  }`;

const SOLID_V = `${HEAD}${STAND}
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 o; layout(location=3) in vec2 c; layout(location=4) in vec3 e; layout(location=5) in vec4 copy; layout(location=6) in vec4 spin;
  uniform vec3 where, size; uniform mat3 own; uniform float hull, sec; uniform vec4 lamp, how; uniform int skin;${HEAVE}
  out vec3 N, Q, L, E; out vec2 C;
  vec3 spun(vec3 v) { return v + 2. * cross(spin.xyz, cross(spin.xyz, v) + spin.w * v); }
  void main() {
    vec3 P = p, M = n; if (skin == 8 && how.w > 0.) { vec3 f = heave(p.xy, how.w); P.z += f.x; M = normalize(vec3(-f.yz, 1.)); }
    vec3 v = where + own * (copy.xyz + copy.w * spun(P * size)); vec4 s = stood(v);
    N = turn * normalize(own * spun(M / max(size, vec3(1e-5)))); Q = p; C = c * copy.w * max(size.x, max(size.y, size.z)); E = e;
    L = lamp.w > .5 ? turn * normalize(lamp.xyz - v) : vec3(${LIGHT.join(', ')});
    // what comes too near loses its outline first, or the reader would look into it from behind
    if (hull > 0. && far > 0.) close_ = max(close_, ((turn * (where + own * copy.xyz)).z + copy.w * max(size.x, max(size.y, size.z))) * px / far);
    if (hull > 0.) { vec2 d = (turn * (own * spun(o / max(size, vec3(1e-5))))).xy; s.xy += vec2(d.x, -d.y) / max(length(d), 1e-4) * hull * min(1., length(d) * 9.); s.z -= 1.5; }
    gl_Position = onPage(s.xy, s.z);
  }`;

const SOLID_F = `#version 300 es
  precision highp float; in vec3 N, Q, L, E; in vec2 C; out vec4 o_;
  uniform vec3 wash, ink, paper, hot, warm, sea, life, ice, ochre; uniform vec4 how; uniform highp int skin; uniform float hull, bare, dpr, gap, sec, solid, dark, kick; uniform sampler2D map; uniform float px, big; uniform vec4 waves[${WAVES}], tints[${WAVES}];
  float loose = 1.;
  float h(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 x) { return .55 * n3(x) + .28 * n3(x * 2.03 + 3.1) + .17 * n3(x * 4.1 + 7.7); }
  float crack(vec3 x) { vec3 i = floor(x), f = fract(x); float a = 9., b = 9.; for (int X = -1; X < 2; X++) for (int Y = -1; Y < 2; Y++) for (int Z = -1; Z < 2; Z++) { vec3 g = vec3(X, Y, Z), q = g + .5 + .42 * sin(sec * .1 + 6.28 * vec3(h(i + g), h(i + g + 5.2), h(i + g + 9.7))) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else b = min(b, d); } return sqrt(b) - sqrt(a); }
  // lines at an even distance on the page, whatever the size and the turning. Where a thing grows, new lines come in between the old
  float cut(float c, float t) {
    float w = max(fwidth(c), 1e-24), s = log2(w * gap * loose * dpr), k = exp2(ceil(s)), more = ceil(s) - s, v = c / k, f = w / k * .75;
    float a = abs(fract(v) - .5) * 2., b = abs(fract(v + .5) - .5) * 2.; a = 1. - a; b = 1. - b; f *= 2.;
    float u = t * mix(1., .5, more), w2 = t * .5 * more, one = smoothstep(u + f, u - f, a), two = smoothstep(w2 + f, w2 - f, b) * smoothstep(0., .25, more);
    return max(one, two) * smoothstep(1.4, .7, f) * smoothstep(.0, .07, t);
  }
  uniform mat3 turn, own; in float close_;
  void main() {
    if (close_ > .6 && skin != 8) { float k = smoothstep(.6, .84, close_); vec2 g = floor(gl_FragCoord.xy / max(1., dpr)); if (k > .98 || h(vec3(g, 3.)) < k) discard; }
    float rim = 0., pixel = 1., opened = skin == 6 ? dot(normalize(Q), how.y > 1.5 ? vec3(0., 0., 1.) : how.y > .5 ? normalize((transpose(turn) * vec3(0., 0., 1.)) * own) : normalize(vec3(.28, .22, 1.))) : -1.; if (skin == 6) { rim = acos(clamp(opened, -1., 1.)) - acos(clamp(1. - how.x, -1., 1.)); pixel = max(fwidth(rim), 1e-6); if (rim < 0.) discard; }
    if (hull > 0.) { if (how.y > .5 && skin == 6 && close_ > .3) discard; o_ = vec4(ink, 1.) * solid; return; }
    if (bare > 0.) { o_ = vec4(0.); return; }
    if (skin == 7) { o_ = vec4(vec3(.035, .04, .045), 1.) * solid; return; }
    vec3 n = normalize(N); float face = gl_FrontFacing ? 1. : -1.; n *= face; vec3 l = normalize(L), c = wash, q = Q; float lum = dot(n, l), ring = 0., glow = 0., bump = 0., thin = 1., least = 0.; vec2 d = C;
    if (skin == 1) {
      vec3 u = normalize(q); float lat = asin(clamp(u.y, -1., 1.)), lon = atan(-u.z, u.x), m = fbm(u * 2.3 + vec3(sec * .03, 0., 0.)), flow = fbm(u * 2.6 + m * 1.5 + vec3(0., sec * .03, 0.)), k = crack(u * 2.7 + .3 * m), skinned = smoothstep(.02, .12, k - mix(.62, -.1, how.y)) * smoothstep(0., .12, how.y);
      vec2 uv = vec2(lon / 6.2831853 + .5, .5 - lat / 3.14159265); vec4 t = textureLod(map, uv, 0.); float e = .0035 * 220. / max(px, 60.);
      float land = smoothstep(.42, .58, t.r) * step(.001, how.z), coast = 0.; for (int i = 0; i < 4; i++) { vec2 g = vec2(i == 0 ? e : i == 1 ? -e : 0., i == 2 ? e * 2. : i == 3 ? -e * 2. : 0.); coast = max(coast, abs(textureLod(map, uv + g, 0.).r - t.r)); }
      vec3 dry = mix(ochre, life, clamp(t.g * 1.3, 0., 1.)), rock = mix(mix(warm, hot, smoothstep(.36, .72, flow)), mix(paper, ink, .16), skinned); rock = mix(rock, mix(warm, hot, .5), (1. - smoothstep(0., mix(.2, .06, how.y), k)) * how.x);
      c = mix(rock, mix(mix(paper, sea, .95), dry, land), how.z); float cold = smoothstep(how.w + .05, how.w - .03, (1.5708 - abs(lat)) / 1.5708 + .05 * (m - .5)); c = mix(c, ice, cold * how.z); ring = max(coast * how.z * .9, how.y * (1. - how.z) * .55 * (1. - smoothstep(0., .05, k)));
      glow = how.x * (1. - skinned); bump = (land * .16 - .10 + .3 * (flow - .5) * (land + how.x)) * (1. - cold); d.x += (flow - .5) * .25 * (how.x + .3 * land);
    } else if (skin == 2) { float f = fbm(normalize(q) * 3. + vec3(0., sec * .1, 0.)); c = mix(wash, mix(hot, warm, how.x), mix(.28, .8, how.x) * smoothstep(.45, .75, f)); glow = 1.; lum = 1. - .5 * smoothstep(.55, .1, n.z); }
    else if (skin == 3) { vec3 u = normalize(q); float f = fbm(u * 2.2 + 4.); c = mix(c, mix(paper, ink, .28), smoothstep(.52, .6, f) * how.z); c = mix(c, mix(warm, hot, smoothstep(.4, .65, f)), how.x); glow = how.x; for (int i = 0; i < 14; i++) { float a = float(i); vec3 v = normalize(vec3(h(vec3(a, 1.3, 2.)), h(vec3(a, 4.7, 1.)), h(vec3(a, 9.1, 6.))) - .5); float w = .08 + .16 * h(vec3(a, 2., 8.)), g = distance(u, v) / w; ring = max(ring, (1. - smoothstep(0., .16, abs(g - 1.))) * how.y * .8); bump += .2 * (1. - smoothstep(.8, 1., g)) * how.y; } }
    else if (skin == 4) { float b = .5 + .5 * sin(q.y * 17. + 2. * fbm(q * 2.)); c = mix(paper, wash, .4 + .6 * b); bump = .22 * (b - .5) * how.x; }
    else if (skin == 5) {
      vec3 u = q * 3.7; vec3 w = vec3(n3(u + 9.), n3(u + 21.), n3(u + 33.)) - .5; float f = n3(u * 1.15 + w * 2.4) , g = abs(sin(f * 15.)); float groove = smoothstep(.42, .0, g) * how.x; ring = smoothstep(.20, .02, g / (1. + .2 * fwidth(g))) * how.x; bump = groove * .45; d.x += f * .5 * how.x;
      float wave = smoothstep(.16, .0, abs(distance(q, vec3(.7, .3, .2)) - how.y)); c = mix(c, mix(wash, ink, .4), wave * .8);
    } else if (skin == 6) { ring = how.z > 0. ? 1. - smoothstep(how.z * .6, how.z, rim) : 1. - smoothstep(dpr, 1.7 * dpr, rim / pixel); if (face < 0.) { lum = lum * .4 + .25; c = mix(wash, paper, .55); } }
    else if (skin == 8) {
      // which way the reader is, and how the sheet lies, as the sheet itself has it
      vec3 V = vec3(0., 0., 1.) * (turn * own), m = n * (turn * own); V *= V.z < 0. ? -1. : 1.; m *= m.z < 0. ? -1. : 1.;
      vec2 x = q.xy, slope = -m.xy / max(m.z, .12); float r = max(length(x), 1e-5), one = max(length(dFdx(x)), length(dFdy(x))), lift = 0., veil = 1. - smoothstep(.4, 1., length(x / how.yz));
      // a ring at every power of ten, and the lines go over it
      float w = fract(log(2. * r) / 2.302585 + how.x + .5) - .5, e = w / .016, crest = exp(-e * e), there = smoothstep(10., 50., r / one); lift += .006 * r * crest * there; slope -= x / r * e * crest * .33 * there;
      ring = (1. - smoothstep(.35 * dpr, 1.1 * dpr, abs(w) * 2.302585 * r / max(length(vec2(dFdx(r), dFdy(r))), 1e-9))) * .55 * there * veil;
      for (int i = 0; i < ${WAVES}; i++) {
        vec4 W = waves[i]; float much = tints[i].a; if (much <= 0.) continue;
        float a = dot(x, W.yz), b = dot(x, vec2(-W.z, W.y)), side = b / max(2.6 * W.x, .8 * one), on = exp(-side * side) * much, seen = smoothstep(2.5, 7., W.x / one), turns = 6.28318 * a / W.x - sec * 1.5;
        // from far off it is a thread, and close by the lines of the field go up and down with it. The middle stays where it is
        lift += seen * W.w * W.x * (on * sin(turns) - much * sin(-sec * 1.5)); slope += W.yz * on * seen * 6.28318 * W.w * cos(turns); c = mix(c, tints[i].rgb, on * mix(.45, .32 + .2 * sin(turns), seen));
      }
      m = normalize(vec3(-slope, 1.)); lum = mix(.38, dot(m, vec3(-.86, .34, .38)), veil); c = mix(paper, c, veil);
      d = (x + lift * V.xy / max(V.z, .3)).yx * exp2(fract(how.x * 3.3219281)); n = vec3(0., 0., 1.); loose = 1.7 * pow(max(1. - close_, .2), -.6); thin = mix(.6, .5, dark) * veil; least = .05 * veil;
    }
    // ink where the light does not reach, and on the blackboard chalk where it does
    float shade = clamp(.40 - .62 * lum + bump + .12 * smoothstep(.45, .1, n.z), 0., 1.), lit = clamp(.10 + .52 * lum - bump * .8, 0., 1.), t = mix(shade, lit, dark); t *= (1. - .85 * glow) * thin; t = clamp(t * mix(.72, 1.05, smoothstep(20., 160., big)), least, .93);
    float k = cut(d.x, t); k = max(k, cut(d.y, clamp((t - .56) * 1.5, 0., .8)));
    c = mix(c, mix(c, dark > .5 ? paper : ink, mix(.22, .55, dark)), smoothstep(.15, -.7, lum) * (1. - glow)); c = mix(c, paper, .30 * smoothstep(.55, 1., lum) * (1. - glow) * (1. - dark));
    vec3 ew = E / max(fwidth(E), vec3(1e-6)); float eg = 1. - smoothstep(.5 * dpr, 1.0 * dpr, min(ew.x, min(ew.y, ew.z))); if (E.x + E.y + E.z > 26.) eg = 0.;
    k = max(max(k * .9, ring), eg * .85 * smoothstep(5., 26., big));
    o_ = vec4(mix(c, mix(ink, hot * .5, glow * .5), k), 1.) * solid;
  }`;

const GRAIN_V = `${HEAD}${STAND}
  layout(location=0) in vec3 p; layout(location=1) in vec3 d; layout(location=2) in vec2 k; uniform float width; out float a; out vec2 on; out float half_;
  void main() {
    vec4 A = stood(p - d * k.x); float was = close_; vec4 B = stood(p + d * k.x); if (max(was, close_) > .9) { gl_Position = vec4(2., 2., 2., 1.); return; } vec2 u = B.xy - A.xy; float l = length(u); u = l > .01 ? u / l : vec2(1., 0.); float e = float(gl_VertexID / 2), s = float(gl_VertexID % 2) * 2. - 1.; half_ = width * .5 * (far > 0. ? 1. : clamp(px / 190., .55, 1.5)) * mix(.8, 1.2, A.w - .5);
    vec2 P = mix(A.xy - u * half_, B.xy + u * half_, e) + vec2(-u.y, u.x) * s * (half_ + .8); on = vec2(s * (half_ + .8), 0.); a = k.y; gl_Position = onPage(P, mix(A.z, B.z, e));
  }`;
const GRAIN_F = `#version 300 es
  precision highp float; in float a, half_, close_; in vec2 on; out vec4 o; uniform vec3 wash; uniform float solid, dpr;
  void main() { float k = smoothstep(half_ + .6 / dpr, half_ - .6 / dpr, abs(on.x)) * a * solid * smoothstep(.85, .5, close_); if (k < .02) discard; o = vec4(wash * k, k); }`;

const FIELD_V = `${HEAD}
  layout(location=0) in vec4 ab; layout(location=1) in vec4 q; layout(location=2) in vec4 z; layout(location=3) in vec4 phase; ${MAPPING}
  out vec4 tint; out vec2 on; out float along, seed, quick, room;
  void main() {
    vec2 a = bent(laid(ab.xy)), b = bent(laid(ab.zw)), d = b - a; float l = max(length(d), 1e-3), was = max(length(ab.zw - ab.xy), 1e-3); vec2 n_ = vec2(-(ab.w - ab.y), ab.z - ab.x) / was; d /= l;
    // how far the next line has come to be from this one
    vec2 m = laid((ab.xy + ab.zw) * .5 + n_ * 3.) - laid((ab.xy + ab.zw) * .5); room = abs(dot(m, vec2(-d.y, d.x))) / 3.;
    float e = float(gl_VertexID / 2), s = float(gl_VertexID % 2) * 2. - 1.; vec2 P = mix(a - d * .3, b + d * .3, e) + vec2(-d.y, d.x) * s * 4.;
    gl_Position = onPage(P, -2990.); on = vec2(s * 4., mix(z.x, z.y, e)); along = mix(q.x, q.y, e); seed = q.z; quick = q.w; tint = phase;
  }`;
const FIELD_F = `#version 300 es
  precision highp float; in vec4 tint; in vec2 on; in float along, seed, quick, room; out vec4 o; uniform vec3 c0, c1, c2, c3; uniform float dpr, sec, strong, k;
  void main() {
    float gap = 190. + 150. * seed, s = fract((along - sec * (5. + 4. * seed) * quick) / gap + seed * 7.) * gap, open = clamp(sqrt(room), .5, 2.2), head = s < 7. ? (7. - s) * .36 * open : 0., wave = .5 + .5 * sin(along / 120. - sec * .22 * quick + seed * 20.);
    // a line that has more room is a little heavier, and lines that are pressed together share the ink of one
    float w = max(.40 * mix(.9, 1.35, clamp(open - 1., 0., 1.)), head * .8), a = smoothstep(w + .55 / dpr + .25, w - .25, abs(on.x)), t = tint.x + tint.y + tint.z + tint.w; vec3 c = (c0 * tint.x + c1 * tint.y + c2 * tint.z + c3 * tint.w) / max(t, .01);
    a *= mix(1., on.y, smoothstep(2.5, 1.2, room)) * strong * k * mix(.6, 1., wave) * (head > 0. ? 1.3 : 1.) * clamp(room * 1.15, .12, 1.) * clamp(t * 1.6, .35, 1.); if (a < .003) discard; o = vec4(c * a, a);
  }`;
const WASH_V = `${HEAD}
  layout(location=0) in vec2 p; layout(location=1) in vec4 phase; ${MAPPING} uniform vec3 c0, c1, c2, c3; uniform float k, tint; out vec4 col;
  void main() { gl_Position = onPage(laid(p), -2995.); float t = phase.x + phase.y + phase.z + phase.w; col = vec4((c0 * phase.x + c1 * phase.y + c2 * phase.z + c3 * phase.w) / max(t, .01), t * t * tint * k); }`;
const WASH_F = `#version 300 es
  precision highp float; in vec4 col; out vec4 o; void main() { float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5) - .5, a = col.a + n / 255.; o = vec4(col.rgb * a, a); }`;

interface Program {
  readonly p: WebGLProgram;
  readonly u: (name: string) => WebGLUniformLocation | null;
}
type Uniform = number | readonly number[] | Float32Array;
interface Held {
  readonly vao: WebGLVertexArrayObject;
  readonly buffer: WebGLBuffer;
  version: number;
  count: number;
}
/** A shape on the graphics chip. */
interface Net extends Omit<Held, 'count'> {
  /** The triangles of all its grades, one grade after another. */
  readonly order: WebGLBuffer;
  /** Whether its corners are counted in four bytes or in two. */
  wide: boolean;
  parts: readonly { readonly from: number; readonly count: number }[];
  offs: readonly number[];
  room: Room;
  /** What its triangles were made from, for a shape that changes. */
  shape: Shape;
}
/** The copies of a shape that are on the page now. */
interface Crowd extends Omit<Held, 'count'> {
  /** From where they were looked at when they were chosen. */
  seen: readonly number[];
  runs: readonly Run[];
  was: Uint8Array;
  /** At which copy the chip begins to read. */
  from: number;
}
/** One surface that is on the page, with what is drawn of it. */
interface Drawn {
  readonly solid: Solid;
  readonly net: Net;
  readonly crowd: Crowd | undefined;
  readonly grade: number;
  readonly size: Vec;
  readonly big: number;
}
/** What has fewer corners than this is always drawn in full. */
const SIMPLE = 40;
/** Where a thing is larger than this on the screen, its coarser grades need not be known yet. */
const LARGE = 700;

const REAL = new Map<string, Colour>();
/** So much of a real colour is left on the blackboard, where things are lit by less. */
const LIT = 0.5;
function one({ washes, dark }: Surface, t: Wash | Real): Colour {
  if (t[0] !== '#') return washes[t as Wash];
  const key = dark ? t : `${t} on paper`;
  let c = REAL.get(key);
  if (!c) {
    const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(t.slice(i, i + 2), 16) / 255) as [
      number,
      number,
      number,
    ];
    c = dark ? mixed(washes.paper, [r, g, b], LIT) : [r, g, b];
    REAL.set(key, c);
  }
  return c;
}
const NOWHERE: Vec = [0, 0, 0];
/** Whether two shapes have their corners joined in the same way. */
const alike = (a: Shape, b: Shape): boolean =>
  a.corners.length === b.corners.length &&
  a.loose.length === b.loose.length &&
  a.sheets.length === b.sheets.length &&
  a.sheets.every((s, i) => s.rows === b.sheets[i]!.rows && s.cols === b.sheets[i]!.cols);
const mixed = (a: Colour, b: Colour, u: number): Colour => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
  a[2] + (b[2] - a[2]) * u,
];
const tint = (surface: Surface, t: Tint): Colour =>
  typeof t === 'string' ? one(surface, t) : mixed(one(surface, t[0]), one(surface, t[1]), t[2]);

/** Draws everything that is solid, and the field behind it, on one canvas and with one depth. */
export class Engraver {
  readonly #gl: WebGL2RenderingContext;
  readonly #canvas: HTMLCanvasElement;
  #solid!: Program;
  #grain!: Program;
  #field!: Program;
  #wash!: Program;
  #held = new Map<string, Held>();
  #nets = new Map<string, Net>();
  #crowds = new Map<string, Crowd>();
  readonly #sorter = new Sorter();
  #maps = new Map<string, { readonly texture: WebGLTexture; version: number }>();
  #none!: WebGLTexture;
  #surface: Surface;
  #dpr = 1;
  #sec = 0;
  #size: readonly [number, number] = [1, 1];
  /** The page was taken away from the graphics chip and given back. */
  onrestored: (() => void) | undefined;

  static on(canvas: HTMLCanvasElement, surface: Surface): Engraver | undefined {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      depth: true,
      powerPreference: 'low-power',
    });
    return gl ? new Engraver(canvas, gl, surface) : undefined;
  }

  private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, surface: Surface) {
    this.#canvas = canvas;
    this.#gl = gl;
    this.#surface = surface;
    this.#start();
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      this.#start();
      this.onrestored?.();
    });
  }

  set surface(surface: Surface) {
    this.#surface = surface;
  }

  #start(): void {
    const gl = this.#gl;
    this.#held.clear();
    this.#nets.clear();
    this.#crowds.clear();
    this.#maps.clear();
    this.#solid = this.#program(SOLID_V, SOLID_F);
    this.#grain = this.#program(GRAIN_V, GRAIN_F);
    this.#field = this.#program(FIELD_V, FIELD_F);
    this.#wash = this.#program(WASH_V, WASH_F);
    this.#none = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.#none);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);
    // a thing that has no copies is the one copy of itself
    gl.vertexAttrib4f(5, 0, 0, 0, 1);
    gl.vertexAttrib4f(6, 0, 0, 0, 1);
  }

  #program(vertex: string, fragment: string): Program {
    const gl = this.#gl;
    const p = gl.createProgram()!;
    for (const [type, text] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error(gl.getShaderInfoLog(shader) ?? 'A shader did not compile.');
      }
      gl.attachShader(p, shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getProgramInfoLog(p) ?? 'Two shaders do not fit together.');
    }
    const found = new Map<string, WebGLUniformLocation | null>();
    return {
      p,
      u: (name) => {
        if (!found.has(name)) found.set(name, gl.getUniformLocation(p, name));
        return found.get(name) ?? null;
      },
    };
  }

  #set(program: Program, values: Readonly<Record<string, Uniform>>): void {
    const gl = this.#gl;
    for (const [name, value] of Object.entries(values)) {
      const u = program.u(name);
      if (!u) continue;
      if (typeof value === 'number') gl.uniform1f(u, value);
      else if (value.length === 9) gl.uniformMatrix3fv(u, true, value);
      else if (value.length === 2) gl.uniform2fv(u, value);
      else if (value.length === 3) gl.uniform3fv(u, value);
      else gl.uniform4fv(u, value);
    }
  }

  /**
   * A clean page. `sec` is for what moves by itself. When pages of several sizes are drawn in turn on one canvas, it is
   * `kept` as large as the largest, and a smaller page is in its lower left corner.
   */
  begin(width: number, height: number, dpr: number, sec: number, kept = false): void {
    const gl = this.#gl;
    const [w, h] = [Math.round(width * dpr), Math.round(height * dpr)];
    const { width: W, height: H } = this.#canvas;
    if (kept ? W < w || H < h : W !== w || H !== h)
      [this.#canvas.width, this.#canvas.height] = kept ? [Math.max(W, w), Math.max(H, h)] : [w, h];
    this.#size = [w, h];
    this.#dpr = dpr;
    this.#sec = sec;
    gl.viewport(0, 0, w, h);
    gl.disable(gl.SCISSOR_TEST);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  /** Keeps what is drawn next inside a part of the page: left, top, width, height. Without one it is all of it again. */
  within(box: readonly [number, number, number, number] | undefined): void {
    const gl = this.#gl;
    if (!box) {
      gl.disable(gl.SCISSOR_TEST);
      return;
    }
    const [x, y, w, h] = box.map((v) => Math.round(v * this.#dpr)) as [number, number, number, number];
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x, this.#canvas.height - y - h, w, h);
  }

  get #page(): Record<string, Uniform> {
    return { page: this.#size, dpr: this.#dpr, sec: this.#sec };
  }

  #vertices(
    key: string,
    version: number,
    data: Float32Array,
    count: number,
    parts: readonly number[],
    each: boolean,
  ): Held {
    const gl = this.#gl;
    let held = this.#held.get(key);
    if (!held) {
      held = { vao: gl.createVertexArray()!, buffer: gl.createBuffer()!, version: Number.NaN, count: 0 };
      this.#held.set(key, held);
      gl.bindVertexArray(held.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, held.buffer);
      const stride = parts.reduce((a, b) => a + b, 0) * 4;
      let from = 0;
      parts.forEach((n, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, from);
        if (each) gl.vertexAttribDivisor(i, 1);
        from += n * 4;
      });
    }
    if (held.version !== version) {
      gl.bindBuffer(gl.ARRAY_BUFFER, held.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      held.version = version;
    }
    held.count = count;
    return held;
  }

  /** Where the numbers of a corner are found. */
  #corners(buffer: WebGLBuffer): void {
    const gl = this.#gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    let from = 0;
    [3, 3, 3, 2, 3].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, from);
      from += n * 4;
    });
  }

  /** A shape, and its coarser grades too if it is `small` on the page. */
  #net(shape: Shape, small: boolean): Net {
    const gl = this.#gl;
    let net = this.#nets.get(shape.key);
    if (!net) {
      net = {
        ...{ vao: gl.createVertexArray()!, buffer: gl.createBuffer()!, order: gl.createBuffer()! },
        ...{ version: Number.NaN, wide: false, parts: [], offs: [], room: roomOf(shape), shape },
      };
      this.#nets.set(shape.key, net);
      gl.bindVertexArray(net.vao);
      this.#corners(net.buffer);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, net.order);
    }
    const changes = shape.version !== 0;
    if (net.version !== shape.version) {
      const known = changes && !!net.parts.length && alike(net.shape, shape);
      gl.bindBuffer(gl.ARRAY_BUFFER, net.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, shape.corners, changes ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      net.version = shape.version;
      net.shape = shape;
      net.room = roomOf(shape);
      if (!known) this.#order(net, [{ order: orderOf(shape), off: 0 }]);
    }
    // what changes is drawn in full
    if (small && !changes && net.parts.length === 1 && shape.corners.length > SIMPLE * STRIDE) {
      const grades = gradesOf(shape);
      if (grades.length > 1) this.#order(net, grades);
    }
    return net;
  }
  #order(net: Net, grades: readonly Grade[]): void {
    const gl = this.#gl;
    let from = 0;
    net.parts = grades.map(({ order }) => {
      const part = { from, count: order.length };
      from += order.length;
      return part;
    });
    net.offs = grades.map((g) => g.off);
    net.wide = grades[0]!.order.BYTES_PER_ELEMENT === 4;
    const all = net.wide ? new Uint32Array(from) : new Uint16Array(from);
    grades.forEach(({ order }, i) => {
      all.set(order, net.parts[i]!.from);
    });
    gl.bindVertexArray(net.vao);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, all, gl.STATIC_DRAW);
  }

  /** The copies of a shape that are on the page, for the graphics chip. */
  #crowd(key: string, net: Net, many: Many, where: Vec, own: Mat, size: Vec, s: Sight): Crowd {
    const gl = this.#gl;
    let crowd = this.#crowds.get(key);
    if (!crowd) {
      crowd = {
        ...{ vao: gl.createVertexArray()!, buffer: gl.createBuffer()!, version: Number.NaN },
        ...{ seen: [], runs: [], was: new Uint8Array(many.count), from: -1 },
      };
      this.#crowds.set(key, crowd);
      gl.bindVertexArray(crowd.vao);
      this.#corners(net.buffer);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, net.order);
      for (const i of [5, 6]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribDivisor(i, 1);
      }
    }
    const seen = [
      ...[many.count, net.offs.length, s.px, s.far, s.dpr, s.at[0]!, s.at[1]!, ...s.page],
      ...[...s.turn, ...where, ...own, ...size],
    ];
    if (crowd.version === many.version && seen.every((v, i) => v === crowd.seen[i])) return crowd;
    if (crowd.was.length < many.count) crowd.was = new Uint8Array(many.count);
    crowd.runs = this.#sorter.sort(many, where, own, size, { ...net.room, offs: net.offs }, s, crowd.was);
    crowd.version = many.version;
    crowd.seen = seen;
    const count = crowd.runs.reduce((n, r) => n + r.count, 0);
    if (count) {
      gl.bindBuffer(gl.ARRAY_BUFFER, crowd.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.#sorter.data.subarray(0, count * COPY), gl.DYNAMIC_DRAW);
    }
    return crowd;
  }

  /** Puts the shapes of a thing on the graphics chip that will be drawn soon, so that it does not wait for them then. */
  ready(pieces: readonly Piece[]): void {
    if (this.#gl.isContextLost()) return;
    for (const p of pieces) if ('shape' in p && !p.shape.version) this.#net(p.shape, true);
  }

  /** The field. `flows` are the ages that are seen now and how much of each. */
  field(
    flows: readonly (readonly [Flow, number])[],
    lay: Lay,
    bends: readonly Bend[],
    look: { readonly strong: number; readonly tint: number },
  ): void {
    const gl = this.#gl;
    if (gl.isContextLost()) return;
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    const where = new Float32Array(BENDS * 4);
    const how = new Float32Array(BENDS * 2);
    bends.slice(0, BENDS).forEach((b, i) => {
      where.set([b.at[0], b.at[1], b.reach, b.pull], i * 4);
      how.set([b.ring, b.push], i * 2);
    });
    const [c0, c1, c2, c3] = this.#surface.phases;
    const same = {
      ...this.#page,
      box: lay.box,
      lay: [...lay.focus, ...lay.centre],
      depth: lay.depth,
      c0,
      c1,
      c2,
      c3,
      ...look,
    };
    for (const program of [this.#wash, this.#field]) {
      gl.useProgram(program.p);
      this.#set(program, same);
      gl.uniform4fv(program.u('bendAt'), where);
      gl.uniform2fv(program.u('bendHow'), how);
      for (const [flow, k] of flows) {
        if (k < 0.01) continue;
        this.#set(program, { k });
        if (program === this.#wash) {
          const v = this.#vertices(`${flow.key}/wash`, 0, flow.wash, flow.wash.length / 6, [2, 4], false);
          gl.bindVertexArray(v.vao);
          gl.drawArrays(gl.TRIANGLES, 0, v.count);
        } else {
          const v = this.#vertices(
            `${flow.key}/lines`,
            0,
            flow.lines,
            flow.lines.length / 16,
            [4, 4, 4, 4],
            true,
          );
          gl.bindVertexArray(v.vao);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, v.count);
        }
      }
    }
  }

  /** One thing, with everything that it is made of. */
  thing(id: string, pieces: readonly Piece[], stand: Stand): void {
    const gl = this.#gl;
    if (gl.isContextLost() || stand.ink < 0.01 || stand.px < 1) return;
    gl.enable(gl.DEPTH_TEST);
    const place = {
      ...this.#page,
      at: stand.at,
      px: stand.px,
      turn: stand.turn,
      solid: stand.ink,
      far: stand.far ?? 0,
    };
    const drawn = this.#seen(pieces, stand);
    if (drawn.length && stand.ink < 0.99) {
      // what is only partly there is one thing to look through: first which of its surfaces is in front, then the colours
      gl.colorMask(false, false, false, false);
      this.#solids(drawn, stand, place, true);
      gl.colorMask(true, true, true, true);
    }
    if (drawn.length) this.#solids(drawn, stand, place, false);
    pieces.forEach((p, i) => {
      if ('grains' in p && p.count) this.#grains(`${id}/${i}`, p, place);
    });
  }

  /** What is on the page of all the surfaces of a thing, and how finely each has to be drawn. */
  #seen(pieces: readonly Piece[], stand: Stand): Drawn[] {
    const { px, turn, at } = stand;
    const dpr = this.#dpr;
    const page = [this.#size[0] / dpr, this.#size[1] / dpr] as const;
    const sight: Sight = { at, page, px, turn, far: stand.far || FAR * px, into: !!stand.far, dpr };
    const crowds = new Set<string>();
    const all: Drawn[] = [];
    for (const solid of pieces) {
      if (!('shape' in solid) || (solid.many && !solid.many.count) || !solid.shape.corners.length) continue;
      const size: Vec =
        typeof solid.size === 'number' ? [solid.size, solid.size, solid.size] : (solid.size ?? [1, 1, 1]);
      const most = Math.max(...size);
      const big = most * px * (solid.fine ?? 1);
      if (big < 0.25) continue;
      const net = this.#net(solid.shape, most * px * dpr * roomOf(solid.shape).reach < LARGE);
      const where = solid.at ?? NOWHERE;
      const own = solid.turn ?? STILL;
      if (!solid.many) {
        const grade = this.#sorter.one(where, own, size, { ...net.room, offs: net.offs }, sight);
        if (grade >= 0) all.push({ solid, net, crowd: undefined, grade, size, big });
        continue;
      }
      let key = `${solid.many.key}/of/${solid.shape.key}`;
      while (crowds.has(key)) key += '/more';
      crowds.add(key);
      const crowd = this.#crowd(key, net, solid.many, where, own, size, sight);
      if (crowd.runs.length) all.push({ solid, net, crowd, grade: 0, size, big });
    }
    return all;
  }

  /** Draws them. If it is `bare`, only what is in front of what, for which the outlines are not needed. */
  #solids(all: readonly Drawn[], stand: Stand, place: Record<string, Uniform>, bare: boolean): void {
    const gl = this.#gl;
    const { washes: w, lines, dark } = this.#surface;
    const S = this.#solid;
    gl.useProgram(S.p);
    this.#set(S, {
      ...place,
      paper: w.paper,
      hot: w.hot,
      warm: w.warm,
      sea: w.sea,
      life: w.life,
      ice: w.ice,
      ochre: w.ochre,
      gap: Math.max(2.4, Math.min(3.6, 2.2 + stand.px / 300)),
      dark: dark ? 1 : 0,
      bare: bare ? 1 : 0,
    });
    gl.depthMask(true);
    for (const { solid: s, net, crowd, grade, size, big } of all) {
      this.#set(S, {
        where: s.at ?? NOWHERE,
        size,
        own: s.turn ?? STILL,
        wash: tint(this.#surface, s.wash),
        ink: lines[s.line ?? 'ink'],
        how: s.how ?? [0, 0, 0, 0],
        lamp: s.lamp ? [...s.lamp, 1] : [0, 0, 0, 0],
        big,
      });
      gl.uniform1i(S.u('skin'), SKINS[s.skin ?? 'plain']);
      if (s.skin === 'field') this.#waves(S, s.waves ?? []);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, s.map ? this.#map(s.map) : this.#none);
      gl.bindVertexArray((crowd ?? net).vao);
      const line = (s.outline ?? 1) * Math.max(0.55, Math.min(1.35, 0.4 + big / 160));
      if (line > 0 && s.outline !== 0 && !bare) {
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.FRONT);
        this.#set(S, { hull: line });
        this.#draw(net, crowd, grade);
        gl.disable(gl.CULL_FACE);
      }
      this.#set(S, { hull: 0 });
      if (s.skin !== 'glass' && s.skin !== 'field') {
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
      }
      this.#draw(net, crowd, grade);
      gl.disable(gl.CULL_FACE);
    }
  }
  #waves(program: Program, waves: readonly Wave[]): void {
    const gl = this.#gl;
    const how = new Float32Array(WAVES * 4);
    const tints = new Float32Array(WAVES * 4);
    waves.slice(0, WAVES).forEach((w, i) => {
      how.set([w.long, Math.cos(w.way), Math.sin(w.way), w.high], i * 4);
      tints.set([...tint(this.#surface, w.wash), w.much], i * 4);
    });
    gl.uniform4fv(program.u('waves[0]'), how);
    gl.uniform4fv(program.u('tints[0]'), tints);
  }
  #draw(net: Net, crowd: Crowd | undefined, grade: number): void {
    const gl = this.#gl;
    const [type, bytes] = net.wide ? [gl.UNSIGNED_INT, 4] : [gl.UNSIGNED_SHORT, 2];
    if (!crowd) {
      const { from, count } = net.parts[grade]!;
      gl.drawElements(gl.TRIANGLES, count, type, from * bytes);
      return;
    }
    for (const run of crowd.runs) {
      if (crowd.from !== run.from) {
        gl.bindBuffer(gl.ARRAY_BUFFER, crowd.buffer);
        gl.vertexAttribPointer(5, 4, gl.FLOAT, false, COPY * 4, run.from * COPY * 4);
        gl.vertexAttribPointer(6, 4, gl.FLOAT, false, COPY * 4, run.from * COPY * 4 + 16);
        crowd.from = run.from;
      }
      const { from, count } = net.parts[run.grade]!;
      gl.drawElementsInstanced(gl.TRIANGLES, count, type, from * bytes, run.count);
    }
  }

  #map(map: NonNullable<Solid['map']>): WebGLTexture {
    const gl = this.#gl;
    let held = this.#maps.get(map.key);
    if (!held) {
      held = { texture: gl.createTexture()!, version: Number.NaN };
      this.#maps.set(map.key, held);
    }
    gl.bindTexture(gl.TEXTURE_2D, held.texture);
    if (held.version !== map.version) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map.image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      held.version = map.version;
    }
    return held.texture;
  }

  #sent = 0;
  #grains(key: string, g: Grains, place: Record<string, Uniform>): void {
    const gl = this.#gl;
    const G = this.#grain;
    const v = this.#vertices(
      key,
      ++this.#sent,
      g.grains.subarray(0, g.count * GRAIN),
      g.count,
      [3, 3, 2],
      true,
    );
    gl.useProgram(G.p);
    this.#set(G, { ...place, wash: tint(this.#surface, g.wash), width: g.width ?? 1.3 });
    gl.depthMask(false);
    gl.bindVertexArray(v.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, v.count);
    gl.depthMask(true);
  }

  /** Forget the lines of an age, or the shapes and strokes of a thing, that will not be seen again. */
  forget(key: string): void {
    for (const all of [this.#held, this.#nets, this.#crowds] as Map<string, Held | Net | Crowd>[])
      for (const [part, held] of all) {
        if (!part.startsWith(`${key}/`)) continue;
        this.#gl.deleteBuffer(held.buffer);
        if ('order' in held) this.#gl.deleteBuffer(held.order);
        this.#gl.deleteVertexArray(held.vao);
        all.delete(part);
      }
  }

  stop(): void {
    this.onrestored = undefined;
    this.#gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
