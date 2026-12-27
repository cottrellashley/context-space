import { COASTS } from '@hkp/grow';
import { GLOBES } from './globes.ts';
import { MOON } from './moon.ts';

/** Ink on paper, or chalk on a board. The hatching and the colours are those of the mini-map, for a real camera. */
export const HEAD = `#version 300 es
  precision highp float; precision highp int; precision highp sampler2D;`;
export const INK = `
  uniform vec3 paper, ink, sea, life, ice, ochre, matter, warm, mind, maths, deep, hot, core, hi; uniform float dark, dpr, sec;
  uniform vec3 lamp;
  float cutw(float c, float t, float gap, float w) {
    float s = log2(max(w, 1e-9) * gap * dpr), k = exp2(ceil(s)), more = ceil(s) - s, v = c / k, f = w / k * 1.5;
    float a = 1. - abs(fract(v) - .5) * 2., b = 1. - abs(fract(v + .5) - .5) * 2.;
    float u = t * mix(1., .5, more), w2 = t * .5 * more, one = smoothstep(u + f, u - f, a), two = smoothstep(w2 + f, w2 - f, b) * smoothstep(0., .25, more);
    return max(one, two) * smoothstep(1.4, .7, f) * smoothstep(.0, .07, t);
  }
  float cut(float c, float t, float gap) { return cutw(c, t, gap, fwidth(c)); }
  vec3 fire(float g) { return g < .5 ? mix(deep, hot, g * 2.) : mix(hot, core, g * 2. - 1.); }
  float hash(vec3 p) { p = fract(p * .3183099 + vec3(.71, .113, .419)); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p) { return noise(p) * .54 + noise(p * 2.03 + 7.) * .27 + noise(p * 4.1 + 3.) * .13 + noise(p * 8.3) * .06; }
  // ink where the light does not reach, and on the blackboard chalk where it does, in lines along which some number stays the same
  vec3 ruled(vec3 c, vec3 n, float bump, float much, float l, float w) {
    float lum = dot(n, lamp), t = mix(clamp(.34 - .66 * lum + bump + .10 * smoothstep(.45, .1, n.z), 0., .9), clamp(.05 + .42 * lum - bump * .8, 0., .8), dark) * much, k = cutw(l, t, dark > .5 ? 5. : 4.6, w);
    c = mix(c, mix(c, dark > .5 ? paper : ink, dark > .5 ? .55 : .20), smoothstep(.15, -.75, lum));
    return mix(c, ink, k * (dark > .5 ? .42 : .8));
  }
  // On what is round the lines go round with the light
  vec3 across_() { return normalize(cross(lamp, vec3(.12, .2, 1.))); }
  // The last number is how close to each other the lines are at most, for land that is nearly even
  vec3 toned(vec3 c, vec3 n, float bump, float much, float least) {
    float l = asin(clamp(dot(n, across_()), -.9995, .9995)) * 60. + bump * 2.; return ruled(c, n, bump, much, l, max(fwidth(l), least));
  }
  vec3 toned(vec3 c, vec3 n, float bump, float much) { return toned(c, n, bump, much, 0.); }`;

export const SHEET_V = `${HEAD}
  out vec2 at; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); at = p; gl_Position = vec4(p, 0., 1.); }`;

export const STARS = `
  // a star for each small piece of the sky, at the same place whichever way it is reached
  float stars(vec3 d, float px) {
    float k = 0.; 
    for (int i = 0; i < 2; i++) { float N = i == 0 ? 26. : 57.; vec3 p = d * N, c = floor(p); float h = hash(c + float(i) * 31.);
      if (h > (i == 0 ? .86 : .91)) { vec3 s = normalize(c + .5 + (vec3(hash(c + 3.), hash(c + 5.), hash(c + 9.)) - .5) * .5); float e = distance(d, s), r = px * (.7 + 1.5 * pow(hash(c + 11.), 6.)) * (i == 0 ? 1.1 : .75); k = max(k, smoothstep(r + px * .6, r - px * .6, e) * (i == 0 ? .8 : .55)); } }
    return k;
  }`;

export const SKY = [
  SHEET_V,
  `${HEAD}${INK}${STARS}
  in vec2 at; out vec4 o; uniform vec4 lens; uniform mat3 back; uniform float fade;
  void main() { vec3 r = normalize(back * vec3((at - lens.zw) / lens.xy, -1.)); o = vec4(ink, 1.) * stars(r, 2. / (lens.y * page_h())) * fade; }`.replace(
    'void main',
    'uniform vec2 page; float page_h() { return page.y; } void main',
  ),
] as const;

/** Round things. Near ones are met by a ray, and far ones are a circle on the page. */
export const BALL = [
  `${HEAD}
  uniform vec4 lens; uniform vec3 mid; uniform vec2 page; out vec2 q; 
  void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; float r = mid.z * 1.25 + 14.; vec2 p = mid.xy + q * r; q *= r; gl_Position = vec4(p.x / page.x * 2. - 1., 1. - p.y / page.y * 2., 0., 1.); }`,
  `${HEAD}${INK}${GLOBES}${MOON}
  float lump(vec3 p) { float a = length(p - vec3(-.42, .03, 0.)) - .53, b = length((p - vec3(.5, -.04, .02)) * vec3(1., 1.08, 1.)) - .44; float h = clamp(.5 + .5 * (b - a) / .16, 0., 1.); return mix(b, a, h) - .16 * h * (1. - h) - (fbm(p * 3.4) - .5) * .13; }
  in vec2 q; out vec4 o; uniform int kind; uniform float fade, near, heat, wet, frostN, frostS, frostly, young, blue, red, coarse; uniform vec3 mid, wash, c0; uniform mat3 body; uniform vec4 lens; uniform vec2 page;
  void main() {
    vec3 n; float e, px = 1. / mid.z;
    if (near > .5) {
      vec2 p = mid.xy + vec2(q.x, q.y); vec3 r = normalize(vec3((vec2(p.x / page.x * 2. - 1., 1. - p.y / page.y * 2.) - lens.zw) / lens.xy, -1.));
      float b = dot(r, c0); vec3 m = c0 - r * b; float d = length(m); float cc = length(c0), rim = 1. ; float h = max(1. - d * d, 0.); 
      vec3 s = r * (b - sqrt(h)) - c0; n = d < 1. ? normalize(s) : normalize(-m); e = (d - 1.) / fwidth(d);
    } else { vec2 u = vec2(q.x, -q.y) * px; float d = length(u); n = vec3(u, sqrt(max(1. - d * d, 0.))); if (kind == 1 && coarse > 0.) { vec3 w = vec3(u / max(d, 1e-3), 0.) * body; d -= coarse * .16 * (noise(w * 1.7 + sec * .07) - .5) + coarse * .05 * (noise(w * 5. - sec * .1) - .5); n = vec3(u, sqrt(max(1. - d * d, 0.))); } e = (d - 1.) * mid.z; if (d >= 1.) n = vec3(u / d, 0.); }
    if (kind == 3) { // a comet: two lumps that stuck together, met by walking along the ray
      vec2 u = vec2(q.x, -q.y) * px; float z = 1.3, low = 9.; vec3 at;
      for (int i = 0; i < 26; i++) { at = vec3(u, z) * body; float s = lump(at); low = min(low, s); if (s < .002 || z < -1.3) break; z -= s * .8; }
      e = low < .003 ? -9. : low * mid.z; vec2 h = vec2(.01, 0.); n = body * normalize(vec3(lump(at + h.xyy), lump(at + h.yxy), lump(at + h.yyx)) - lump(at)) ;
      if (low < .003) e = -min(9., max(n.z, 0.) * max(n.z, 0.) * .5 * mid.z);
    }
    float in_ = smoothstep(.6, -.6, e * dpr), edge = smoothstep(1.5, .3, abs(e) * 1. - .1) ; vec3 l = n * body; vec3 c = wash; float bump = 0., much = smoothstep(6., 40., mid.z), glow = 0., line = 0.;
    if (kind == 1) { // a sun
      float many = mix(5., 1.9, coarse); float g = fbm(l * many + vec3(0., sec * .05, 0.)), f = pow(max(n.z, 0.), .6); float lit = clamp(.35 + .5 * f + (g - .5) * (.5 + .7 * coarse) - .55 * young - .3 * red, 0., 1.);
      c = mix(fire(lit), core, .25 * f * (1. - young) * (1. - red));
      vec3 cool = dark > .5 ? mix(mix(sea, ink, .3), ink, .75 * lit) : mix(mix(sea, ink, .28), mix(sea, ice, .75), lit); c = mix(c, cool, blue);
      float k = cut(asin(clamp(l.y, -.999, .999)) * 40. + g * many, clamp(.55 - .6 * f + (g - .5) * .8 + .14 * red, .04, .8), 5.) * much; c = mix(c, blue > .5 ? mix(sea, dark > .5 ? paper : ink, .65) : dark > .5 ? deep : mix(deep, ink, .3), k * .75); glow = 1.;
    } else if (kind == 2) { // the Moon
      moon(l, transpose(body) * lamp, mid.z, c, bump, line, glow);
    } else if (kind == 4) { // the Earth, before its lands are laid on it
      float g = fbm(l * 3.1), cell = abs(noise(l * 7. + g * 2.) - .5), crack = smoothstep(.07, .015, cell + .05 * noise(l * 21.)); vec3 rock = mix(mix(paper, matter, .8), ochre, .35 + .3 * g);
      float lava = clamp(max(crack, smoothstep(.62 - .5 * heat, .72 - .4 * heat, g + .1)) * smoothstep(.0, .12, heat), 0., 1.);
      c = mix(rock, sea, wet); c = mix(c, fire(clamp(.25 + .8 * g * heat + .3 * crack * heat, 0., 1.)), lava * (1. - wet)); bump = (g - .5) * .5 * (1. - wet); glow = lava * (1. - wet) * .8;
      // far from any coast the sea is ruled as an old chart is
      float s = asin(clamp(l.y, -1., 1.)) * 57.29578; float edgeN = frostN + (fbm(l * 6.) - .5) * 14. * smoothstep(0., 8., frostN) , edgeS = frostS + (fbm(l * 6. + 9.) - .5) * 14. * smoothstep(0., 8., frostS);
      float white = max(smoothstep(-.4, .4, s - edgeN), smoothstep(-.4, .4, -s - edgeS)) * frostly; c = mix(c, ice, white * .92);
      much *= .82;
    } else if (kind > 4) globe(kind, l, transpose(body) * lamp, mid.z, c, bump, line, glow);
    else { bump = (fbm(l * 5.) - .5) * .4; }
    vec3 t = toned(c, n, bump, much * (1. - glow)); t = mix(t, c, glow); t = mix(t, ink, line * much / .82 * (dark > .5 ? .6 : .9)); t = mix(t, ink, edge * smoothstep(3., 8., mid.z) * (kind == 1 ? .55 : .95));
    float a = max(in_, edge * step(3., mid.z)); if (mid.z < 3.) t = kind == 1 ? mix(dark > .5 ? core : hot, dark > .5 ? ink : sea, blue) : ink;
    o = vec4(t * a, a) * fade;
  }`,
] as const;

const TURN = `
  uniform mat3 frame; uniform vec3 c0; uniform vec4 lens; uniform sampler2D turns; uniform int kind; uniform float when, soft; uniform vec3 eye;
  vec3 carried(vec3 p, float plate) { if (kind != 0) return p; vec4 q = texelFetch(turns, ivec2(int(plate), 0), 0); return p + 2. * cross(q.xyz, cross(q.xyz, p) + q.w * p); }
  vec3 brought(vec3 p, float plate) { vec4 q = texelFetch(turns, ivec2(int(plate), 0), 0); return p + 2. * cross(-q.xyz, cross(-q.xyz, p) + q.w * p); }
  float there(vec3 t) { return kind == 0 || kind == 1 && t.y > t.z ? step(when, t.y) * step(t.z, when) : kind == 4 ? (fract(t.y) > .1 ? smoothstep(t.y - .3, t.y + soft, when) : step(t.y, when)) * (fract(t.z) > .1 ? 1. - smoothstep(t.z - .2 - soft, t.z - .2, when) : step(when, t.z - .0001)) : 1.; }
  vec4 laid(vec3 n) { vec3 v = c0 + frame * n; return vec4(v.x * lens.x - v.z * lens.z, v.y * lens.y - v.z * lens.w, 0., -v.z); }`;

/** A coast as an engraver of charts draws it, `d` pixels from the shore: a line, and finer ones that follow it out to sea. */
const COAST = `
  uniform float line;
  float coast(float d, float w, float front, float l, float fine) {
    float g = d / (3.4 * mix(.7, 1., front) + d * .10), f = abs(fract(g) - .5), k = smoothstep(l, l + .8, d) > .5 ? smoothstep(.22 + fine, .42 + fine, f) * smoothstep(w, w * .3, d) * (dark > .5 ? .34 : .4) : 1.;
    k = max(k, smoothstep(l + .7, l - .4, d)); return d < 2.2 && d > l + .7 ? 0. : k; }`;
/** How much of the ground between two plates each of them had, in kilometres. All of it was land if they were near each other,
 * and the further inland their edge was, the further apart they could be. Where a sea opens it opens at once and not in shreds. */
const FOLDED = `
  float folded(float apart, float far) { float most = 700. + 2. * clamp(far, 0., 900.); return mix(apart * .5 + 100., 330., smoothstep(most, most + 200., apart)) * (1. - smoothstep(most + 800., max(3000., most + 1200.), apart)); }`;
/** How far apart two lines of sight meet the ball, against how far they would at its middle, so that lines come closer at its rim. */
const FRONT = `
  float front_(vec3 a) { return mix(.22, 1., smoothstep(.0, .75, dot(a, normalize(eye - a)))); }`;

/** Where the coasts of today are drawn from the finer map, so much of the coarser one is left. It stays a little way over the edge. */
const LEFT = `
  uniform sampler2D left; uniform int masked;
  float left_(vec3 h) {
    if (masked == 0) return 1.;
    vec2 u = vec2(degrees(atan(-h.z, h.x)) + 180., 90. - degrees(asin(clamp(h.y, -1., 1.)))) / 5., e = vec2(.006 / max(.05, length(h.xz)), .006); ivec2 n = textureSize(left, 0); float k = 0.;
    for (int i = 0; i < 4; i++) { ivec2 at = ivec2(floor(u + e * (vec2(i & 1, i >> 1) * 2. - 1.))); k = max(k, texelFetch(left, ivec2((at.x + n.x) % n.x, clamp(at.y, 0, n.y - 1)), 0).r); }
    return k;
  }`;
/** Lands, lakes, ice, how people lived and nations: flat pieces that lie on the ball. */
export const LAND = [
  `${HEAD}${TURN}${COASTS}${FOLDED}
  layout(location=0) in vec3 p; layout(location=1) in vec3 t; out vec3 n, home; out vec4 seam; out float well; flat out vec3 own; flat out float life_; flat out vec4 way;
  uniform sampler2D ways; uniform vec2 row; uniform float up;
  void main() {
    n = carried(p, t.x); home = p; own = kind == 4 ? vec3(floor(t.x), t.yz) : t; life_ = there(t); way = vec4(0.); well = fract(t.x) * 2.; seam = vec4(0.);
    if (kind == 0 && t.x > 1024.) {
      // between two plates that lie next to each other today there was more ground, and it has been folded up since
      float mine = mod(t.x, 1024.); vec3 a = carried(p, mine), b = carried(p, floor(t.x / 1024.) - 1.); float apart = max(length(a - b) * 6371., .001), far = plain(p), mid = folded(apart, far), go = fract(t.x) < .5 ? 0. : mid < apart * .5 ? min(apart, mid + 200.) : apart;
      n = normalize(mix(a, b, go / apart)); home = brought(n, mine); well = 1.; seam = vec4(far, go, apart, fract(t.x * 4.) > .25 ? 0. : 50.);
    }
    if (kind == 3) way = mix(texelFetch(ways, ivec2(int(t.x), int(row.x)), 0), texelFetch(ways, ivec2(int(t.x), min(int(row.x) + 1, int(row.y >= 0. ? row.x + 1. : row.x))), 0), max(row.y, 0.));
    gl_Position = life_ > .002 ? laid(n) : vec4(2., 2., 2., 1.);
  }`,
  `${HEAD}${INK}${COAST}${COASTS}${FOLDED}${LEFT}
  in vec3 n, home; in vec4 seam; in float well; flat in vec3 own; flat in float life_; flat in vec4 way; out vec4 o; uniform mat3 frame; uniform int kind, mode; uniform vec3 eye; uniform float green, frostN, frostS, frostly, chosen, fade, big, wet, wide, relief, risen, seas, size, tinted; uniform sampler2D high, tints;${FRONT}
  // The land as high as it is today. It is found by where it lies today, and leans with the plate that carries it.
  float even(vec3 v) { return fwidth(asin(clamp(dot(v, across_()), -.9995, .9995))) * 60. * 1.9 * risen; }
  float high_; // on the blackboard plains are quiet, so that the lit side of a mountain stands out
  float chalk(float much) { return mix(much, mix(much * .4, 1.15, high_), dark * risen); }
  float peaks(vec3 u, vec3 v, out vec3 t, out float white) {
    vec3 h = normalize(home); vec4 r = textureLod(high, vec2(atan(-h.z, h.x) / 6.2831853 + .5, .5 - asin(clamp(h.y, -1., 1.)) / 3.14159265), max(0., log2(230. / size)));
    vec3 e = normalize(vec3(u.z, 0., -u.x) + 1e-5), up = cross(u, e); vec2 s = (r.xy - .502) * 2. * risen; float rough = r.z * risen; high_ = mix(1., smoothstep(.16, .5, rough + length(s)), dark);
    float fine = smoothstep(300., 1400., size), a = noise(h * 90.), b = noise(h * 230. + a * 2.), c = noise(h * 700. + b * 3.); float ridge = 1. - abs(2. * mix(mix(a, b, .5), c, .3 * smoothstep(1500., 6000., size)) - 1.) * 2.;
    vec2 d = clamp(vec2(dFdx(ridge), dFdy(ridge)) * size * dpr * .007, -1.4, 1.4) * rough * smoothstep(.06, .22, rough) * fine;
    t = normalize(v - (frame * e * s.x + frame * up * s.y) * mix(4.4, 2.6, fine) * high_ - vec3(d, 0.) * high_); white = smoothstep(.54, .72, r.w + (ridge - .5) * .16) * risen;
    return clamp((ridge - .55) * rough * mix(.5, .25, fine), -.5, .5) * high_ * mix(1., 1.8, dark);
  }
  vec3 wash(float id) { float h = hash(vec3(id * 1.37, id * .73, 5.)); return h < .27 ? ochre : h < .52 ? warm : h < .76 ? mind : maths; }
  void main() {
    // what is painted later finds here where there is land, and nations go on from their own edge to a shore near it
    gl_FragDepth = kind == 1 ? own.x : kind == 2 ? step(own.x, 1.5) : kind == 3 ? .9 : kind == 4 ? well < .001 ? .9 : .46 - .45 * well : 0.;
    vec3 u = normalize(n); if (dot(u, eye) < 1.) discard;
    vec3 v = frame * u; float a = 1., shore = 0.; vec3 c;
    if (seas > .5) {
      // what is land goes by the older maps, and so do the lines along its coast, which are drawn first
      // and by where the piece ends, if nothing lies next to it
      vec3 h = normalize(home); float base = seam.z > 0. ? min(seam.x + (3. * seam.x + 60.) * smoothstep(0., 150., min(seam.y, seam.z - seam.y)), folded(seam.z, seam.x) - min(seam.y, seam.z - seam.y)) : plain(h), rest = seam.z > 0. ? seam.z - seam.y : mode == 2 ? 1e3 : well * 39., ends = seam.z > 0. ? min(seam.w, rest) : rest, km = length(vec2(dFdx(base), dFdy(base))) * dpr, least = min(length(dFdx(h)), length(dFdy(h))) * 6371. * dpr; ends -= least * line;
      if (mode == 1) {
        float d = -min(inland(h, base, least, 3.), ends) / max(km, least * .5), front = front_(u), w = wide * front; if (d > (seam.z > 0. ? line + 1. : w) || d < -4.) discard; d = max(d, 0.);
        float k = coast(d, w, front, line, 0.) * smoothstep(0., .8, well); gl_FragDepth = d / (wide + 2.); o = vec4(ink * k, k) * fade; return;
      }
      gl_FragDepth = mode == 2 ? .8 : (seam.z > 0. ? .1 : 0.) + .5 * max(1. - (seam.z > 0. ? min(seam.w, rest) : rest) / 38.9, 0.); float in_ = min(inland(h, base, least, 6.), ends), d = in_ / max(length(vec2(dFdx(in_), dFdy(in_))) * dpr, least * .15); a = smoothstep(-.5, .5, d * dpr); shore = smoothstep(line + .7, line - .4, abs(d)); if (a + shore < .01) discard;
    }
    float lat = asin(clamp(u.y, -1., 1.)) * 57.29578;
    if (kind == 1) { a = left_(normalize(home)); if (a < .004) discard; }
    if (kind <= 1) {
      float g = fbm(u * 9.), hi_ = fbm(u * 26. + g), dry = smoothstep(9., 17., abs(lat)) * smoothstep(40., 27., abs(lat));
      c = mix(mix(ochre, paper, .25), life, clamp(green * 1.5 - dry * .75 * smoothstep(.30, .46, g + .12) + (hi_ - .5) * .5, 0., 1.)); c = mix(c, mix(mix(paper, matter, .8), ochre, .4), .5 * (1. - smoothstep(0., .12, green)));
      float eN = frostN + (fbm(u * 6.) - .5) * 14. * smoothstep(0., 8., frostN), eS = frostS + (fbm(u * 6. + 9.) - .5) * 14. * smoothstep(0., 8., frostS);
      c = mix(c, ice, max(smoothstep(-.4, .4, lat - eN + 3.), smoothstep(-.4, .4, -lat - eS + 3.)) * frostly * .95);
      // of the land round the South Pole hardly anything is free of ice today
      if (kind == 1) c = mix(c, ice, step(lat, -60.) * (1. - frostly));
      vec3 t; float white, b = peaks(u, v, t, white); c = mix(c, ice, white * .9); c = toned(c, t, (hi_ - .5) * mix(.55, .05, dark * risen) * relief * (1. - white * .7) + b, chalk(.82), even(v));
    } else if (kind == 2) { c = toned(own.x < 1.5 ? sea : ice, v, 0., .7); a = own.x < 1.5 ? left_(normalize(home)) : .94; if (a < .004) discard; }
    else if (kind == 3) {
      // small strokes, closer together where more of the land was used. How many of them there are in a degree goes up by
      // steps, and between two of these the one goes and the other comes
      float s = asin(clamp(u.y, -1., 1.)) * 57.29578, east = atan(-u.z, u.x) * 57.29578, at = floor(big), late = smoothstep(.25, .75, big - at), dy = fwidth(s); c = ink; a = 0.;
      for (int i = 0; i < 2; i++) {
        float many = exp2((at + float(i)) * .5), part = i == 0 ? 1. - late : late; if (part < .01) continue;
        vec2 g = vec2(east * cos(floor(s * many) / many / 57.29578), s) * many, id = floor(g), f = fract(g) - .5; float h = hash(vec3(id, 3. + at + float(i))), h2 = hash(vec3(id, 8.)), w = dy * many;
        float farm = way.r, herd = way.g * .8; f += (vec2(h, h2) - .5) * .35; bool plough = h2 * (farm + herd) < farm; float d = plough ? max(abs(f.y) - .10, abs(f.x) - .30) : length(f) - .15;
        float k = smoothstep(w, -w, d) * step(h, max(farm, herd) * .95) * .8 * smoothstep(.5, .25, w) * part;
        if (k > a) { a = k; c = plough ? (dark > .5 ? mix(ochre, hot, .6) : mix(ochre, deep, .75)) : mix(ink, life, .3); }
      }
    } else if (tinted > .5) {
      // the land is coloured for what is known of the state, and where two things hold side by side, in stripes of both
      int k = int(own.x + .5); vec4 one = texelFetch(tints, ivec2(k, 0), 0), two = texelFetch(tints, ivec2(k, 1), 0);
      float s = dot(normalize(home), vec3(.62, .54, .57)) * exp2(floor(log2(size / 6.))), w = fwidth(s) * 1.2, f = abs(fract(s) - .5);
      c = mix(one.rgb, two.rgb, smoothstep(.25 - w, .25 + w, f)); if (own.x == chosen) c = mix(hi, paper, dark > .5 ? .45 : .1);
      vec3 t; float white, b = peaks(u, v, t, white); c = toned(c, t, b, chalk(.5), even(v)); a = .93 * life_;
    } else { c = own.x == chosen ? mix(hi, paper, dark > .5 ? .45 : .1) : mix(wash(own.x), paper, dark > .5 ? .0 : .08); if (dark > .5 && own.x != chosen) c *= 1.25; vec3 t; float white, b = peaks(u, v, t, white); c = mix(c, ice, white * .8); c = toned(c, t, (fbm(u * 26.) - .5) * mix(.4, .05, dark * risen) * relief + b, chalk(.6), even(v)); a = .93 * life_; }
    o = vec4(mix(c * a, ink, shore), max(a, shore)) * fade;
  }`,
] as const;

/** Lines on the ball. Each writes how far it is from its middle as its depth, so the nearest line wins, and lines that
 * follow a coast at a distance come out whole, as an engraver of charts would draw them. */
export const EDGE = [
  `${HEAD}${TURN}${COASTS}${FRONT}${LEFT}
  layout(location=0) in vec3 p; layout(location=1) in vec3 r; layout(location=2) in vec3 t; uniform vec2 page; uniform float wide, dpr, seas, widest; uniform int mode; out vec2 q; flat out vec2 room; flat out float l_, w_; out float alive; flat out float front;
  void main() {
    float mine = mod(t.x, 1024.); vec3 a = carried(p, mine), b = carried(r, mine); alive = there(t); q = vec2(0.); l_ = 0.; if (kind == 1) alive *= left_(normalize(p + r));
    // the edge of a plate is a coast only where the land of that age reaches it, and where no other plate is near that lies next to it today
    if (seas > .5 && alive > .002) alive *= step(0., min(plain(p), plain(r))) * (t.x > 1024. ? step(800., length(a - carried(p, floor(t.x / 1024.) - 1.)) * 6371.) : 1.);
    if (alive < .002 || dot(a, eye) < 1. || dot(b, eye) < 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    vec4 A = laid(a), B = laid(b); vec2 u = A.xy / A.w * page * .5, v = B.xy / B.w * page * .5, d = v - u; float l = length(d); d = l > 1e-4 ? d / l : vec2(1., 0.);
    // a fine coast says how much open water there is where a piece of it begins and where it ends, and a river how wide it is
    front = front_(a); room = (mode == 2 ? vec2(t.x / 1.2742e7) : kind == 1 && t.x > 0. ? vec2(floor(t.x) / 1023., fract(t.x)) * widest : vec2(1e4)) * lens.y * page.y * .5 / vec2(A.w, B.w);
    w_ = mode == 2 ? wide : max(min(wide * front, max(room.x, room.y) * 1.3), 1.6); float w = w_ + 1.5; vec2 s = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec2 at = mix(u - d * w, v + d * w, s.x) + vec2(-d.y, d.x) * (s.y * 2. - 1.) * w; q = vec2(mix(-w, l + w, s.x), (s.y * 2. - 1.) * w); l_ = l;
    gl_Position = vec4(at / page * 2., 0., 1.);
  }`,
  `${HEAD}${INK}${COAST}
  in vec2 q; flat in vec2 room; flat in float l_, w_; in float alive; flat in float front; out vec4 o; uniform float wide, fade; uniform int mode;
  void main() {
    // the borders of nations are drawn over what is painted already, and only on land
    float on = clamp(q.x, 0., l_), d = length(vec2(q.x - on, q.y)); if (d > w_ + 1.) discard;
    // and a river is only drawn over water that is too narrow to be seen without it
    gl_FragDepth = mode == 1 ? .99 - .04 * d / (wide + 2.) : mode == 2 ? (room.x > 2. ? .999 - .008 * d / (wide + 2.) : 1.) : d / (wide + 2.);
    // where there is little water the shore is drawn with a finer pen, or nothing of the water would be left
    float free = mix(room.x, room.y, on / max(l_, 1e-3));
    float k = (mode == 0 ? coast(d, min(wide * front, free * .85), front, line * mix(.3, 1., smoothstep(1.5, 11., free)), room.x < 9e3 ? .07 : 0.) : smoothstep(line + .6, line - .5, d)) * alive;
    if (k < .01) { if (mode == 0) { o = vec4(0.); return; } discard; }
    o = vec4((mode == 2 ? dark > .5 ? mix(sea * vec3(1.4, 2., 2.4), ink, .15) : sea * vec3(.22, .48, .74) : ink) * k, k) * fade;
  }`,
] as const;

/** Many small strokes at true places: stars, dust, galaxies and paths. */
export const GRAIN = [
  `${HEAD}
  layout(location=0) in vec3 p; layout(location=1) in vec3 d; layout(location=2) in vec4 s; // half length, width in pixels, how dark, heat
  uniform mat3 view; uniform vec3 off; uniform vec4 lens; uniform vec2 page; uniform float size, wide, least, most; out vec2 q; flat out vec4 w; flat out float l_;
  void main() {
    vec3 a = view * (p * size + off - d * s.x * size), b = view * (p * size + off + d * s.x * size); w = s; q = vec2(0.); l_ = 0.;
    float zn = -1e-7 * max(1., length(off)); if (a.z > zn && b.z > zn) { gl_Position = vec4(2., 2., 2., 1.); return; }
    if (a.z > zn) a = mix(b, a, (zn - b.z) / (a.z - b.z)); if (b.z > zn) b = mix(a, b, (zn - a.z) / (b.z - a.z));
    vec2 u = (a.xy / -a.z * lens.xy + lens.zw) * page * .5, v = (b.xy / -b.z * lens.xy + lens.zw) * page * .5; vec2 e = v - u; float l = length(e); 
    if (most > 0. && l > most) { vec2 m = (u + v) * .5; e *= most / l; u = m - e * .5; v = m + e * .5; l = most; }
    if (l > 6. * max(page.x, page.y)) { gl_Position = vec4(2., 2., 2., 1.); return; }
    e = l > 1e-3 ? e / l : vec2(1., 0.); float h = s.y * wide * .5, r = h + 1.; if (l < least) { vec2 m = (u + v) * .5; u = m - e * least * .5; v = m + e * least * .5; l = least; }
    vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec2 at = mix(u - e * r, v + e * r, k.x) + vec2(-e.y, e.x) * (k.y * 2. - 1.) * r; q = vec2(mix(-r, l + r, k.x), (k.y * 2. - 1.) * r); l_ = l; w.y = h; gl_Position = vec4(at / page * 2., 0., 1.);
  }`,
  `${HEAD}${INK}
  in vec2 q; flat in vec4 w; flat in float l_; out vec4 o; uniform float fade;
  void main() { float d = length(vec2(q.x - clamp(q.x, 0., l_), q.y)); float k = smoothstep(w.y + .6, w.y - .6, d) * w.z * fade; if (k < .01) discard; o = vec4((w.w < 0. ? ink : w.w > 1.5 ? hi : fire(w.w)) * k, k); }`,
] as const;

/**
 * There are about as many stars and galaxies in the lists for each step of distance, so the further out they are the thinner
 * they lie. Of each step only so many are drawn that they lie evenly in the view, and more come one by one as it closes in.
 * Lengths are in heights of the eye, and `rank` is 1 for those that have been there longest and 0 for one that just comes.
 */
const ROUND_US = `
  uniform mat3 view; uniform vec3 off; uniform vec4 lens; uniform vec2 page; uniform float size, grown, full, power, fade;
  vec3 at_(vec3 p, float loose) { return p * size * mix(1., grown, loose * smoothstep(1.5, 6., length(p))); }
  float near_(vec3 at, float order, out float rank) {
    float r = min(length(at) * full, 999.); rank = 1. - order / pow(max(r, 1e-3), power); float k = clamp(rank * 5., 0., 1.) * smoothstep(12., 4., r); rank = clamp(rank, 0., 1.); return k; }
  vec2 onPage(vec3 v) { return (v.xy / -v.z * lens.xy + lens.zw) * page * .5; }`;

/** Stars and far galaxies: dots and short strokes. A star is also drawn when it is bright enough to be seen from where the eye is. */
export const LIGHTS = [
  `${HEAD}${ROUND_US}
  layout(location=0) in vec3 p; layout(location=1) in vec3 d; layout(location=2) in vec4 s; // how bright or how dark, which of its step, warm or blue, whether space carries it along
  uniform float most, limit, close; out vec2 q; flat out float l_; flat out vec3 w;
  void main() {
    vec3 at = at_(p, s.w), v = view * (at + off); float far = length(v), rank, near = near_(at, s.y, rank);
    q = vec2(0.); l_ = 0.; w = vec3(0.); gl_Position = vec4(2., 2., 2., 1.); if (v.z > -1e-4 * far) return;
    float light = clamp((limit - s.x - 2.17147 * log(far)) / 7., 0., 1.);
    float R = max(light > 0. ? .5 + 2.2 * pow(light, 1.3) : 0., near > 0. ? (.5 + 1.1 * pow(rank, 5.)) * clamp(inversesqrt(far), .8, 1.7) : 0.);
    float k = max(light > 0. ? .35 + .65 * light : 0., near * (limit < -50. ? s.x * (.4 + .6 * rank) * clamp(1.45 - .5 * far, .3, 1.) : .3 + .6 * rank)) * smoothstep(close, close * 2., far) * smoothstep(.02, .06, far) * fade; if (k < .02) return;
    vec2 c = onPage(v); vec3 e_ = view * (d * size); vec2 e = (e_.xy + v.xy / -v.z * e_.z) / -v.z * lens.xy * page * .5; float l = length(e); e = l > 1e-3 ? e / l : vec2(1., 0.); l = min(l, most); R = mix(R, min(R * .8, 1.1), smoothstep(1., 4., l));
    vec2 u = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; q = u * vec2(l + R + 1., R + 1.); l_ = l; w = vec3(R, k, s.z); gl_Position = vec4((c + e * q.x + vec2(-e.y, e.x) * q.y) / page * 2., 0., 1.);
  }`,
  `${HEAD}${INK}
  in vec2 q; flat in float l_; flat in vec3 w; out vec4 o;
  void main() {
    // a stroke is made with a nib: it swells and ends in a point
    float t = q.x / (l_ + w.x), R = w.x * mix(1., sqrt(max(0., 1. - t * t)), clamp(l_ - 1., 0., 1.)), e = length(vec2(max(abs(q.x) - l_, 0.), q.y)), b = .3 + .4 / dpr, k = smoothstep(R + b, R - b, e) * w.y; if (k < .01) discard; o = vec4((w.z > 0. ? mix(ink, fire(.5), w.z) : mix(ink, sea, -w.z)) * k, k); }`,
] as const;

/**
 * Galaxies from far off, each with its kind and from the side that it shows: balls, lenses, spirals, spirals with a bar and
 * some without a form. They are drawn larger than they are, as planets are on a map of the Solar System.
 */
export const GALAXIES = [
  `${HEAD}${ROUND_US}
  layout(location=0) in vec3 p; layout(location=1) in vec3 d; layout(location=2) in vec4 s; // how dark, which of its step, its kind, whether space carries it along
  out vec2 q; flat out vec4 w; flat out float turn;
  void main() {
    vec3 at = at_(p, s.w), v = view * (at + off); float far = length(v), rank, near = near_(at, s.y, rank), wide = length(d);
    q = vec2(0.); w = vec4(0.); turn = 0.; gl_Position = vec4(2., 2., 2., 1.); if (v.z > -1e-4 * far || near < .01) return;
    float real = wide * size / -v.z * lens.y * page.y * .5, drawn = (.9 + (s.z > 4.5 ? .4 : 4.6) * pow(rank, 3.)) * mix(.55, 1., smoothstep(2e-4, 6e-3, wide)) * smoothstep(110., 30., length(p)) + .55, R = pow(pow(real, 4.) + pow(drawn, 4.), .25) * clamp(inversesqrt(far), .8, 1.6);
    float k = near * s.x * (.45 + .55 * rank) * clamp(1.5 - .4 * far, .35, 1.) * smoothstep(.02, .06, far) * smoothstep(17., 11., real) * fade; if (k < .02) return;
    // seen from the side it is not quite flat
    vec3 n = view * (d / wide); vec2 e = length(n.xy) > 1e-3 ? normalize(n.xy) : vec2(0., 1.); float c = dot(n, v) / far, thin = s.z < .5 ? sqrt(c * c * .45 + .55) : sqrt(c * c * .97 + .03);
    vec2 u = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * (R + 1.) / R; q = u * vec2(c < 0. ? 1. : -1., 1.); w = vec4(R, k, s.z, thin); turn = fract(dot(p, vec3(17., 31., 47.))) * 6.2832; gl_Position = vec4((onPage(v) + (vec2(e.y, -e.x) * u.x + e * u.y * mix(1., thin, step(3., R * 2.))) * R) / page * 2., 0., 1.);
  }`,
  `${HEAD}${INK}
  in vec2 q; flat in vec4 w; flat in float turn; out vec4 o;
  void main() {
    float r = length(q), px = 1. / w.x, b = (.3 + .4 / dpr) * px, in_ = smoothstep(1. + b, 1. - b, r), k, core = 0.; if (in_ < .01) discard;
    float shape = smoothstep(2., 3.4, w.x), a = atan(q.y, q.x);
    // a ball is drawn by lines of the same brightness, which lie closer together towards its middle
    if (w.z < .5) { float n = clamp(w.x * .42, 1.5, 5.), g = pow(r, .7) * n, f = 1.5 * px * n; k = mix(1., max(smoothstep(.42 + f, .42 - f, g), smoothstep(.30 + f, .30 - f, abs(fract(g + .1) - .5) * 1.6) * mix(.75, .3, r)), shape); }
    else if (w.z > 3.5) { float g = noise(vec3(q * 2.6 + turn, turn)); k = mix(1., smoothstep(.75, .1, r + g * .75 - .3), shape); }
    else {
      float bar = w.z > 2.5 ? .38 : .14, s = 2. * (a - turn + (r > bar ? log(r / bar) / (w.z > 2.5 ? .36 : .29) : 0.)), arm = cos(s), f = min(2.6 * px / max(r, .15), 1.);
      k = w.z < 1.5 ? .5 * (1. - r) + .15 : mix(.18, smoothstep(.25 - f, .25 + f, arm) * mix(1., .45, r), smoothstep(bar * .8, bar * 1.2, r)); core = smoothstep(.26, .12, r); if (w.z > 2.5) { vec2 m = vec2(cos(turn), sin(turn)); core = max(core, smoothstep(bar + .1, bar - .1, abs(dot(q, m))) * smoothstep(.13, .05, abs(dot(q, vec2(-m.y, m.x))))); }
      k = mix(1., max(k, core), shape);
    }
    k *= in_ * w.y; if (k < .01) discard; o = vec4(mix(ink, fire(.55), core * shape * .55) * k, k);
  }`,
] as const;

/**
 * The black hole. For every point of the page a ray of light is followed back through the bent space round it, as
 * Schwarzschild worked it out for a hole that does not turn, until it falls in, gets away, or crosses the ring of gas.
 * Lengths are in halves of the hole's radius.
 */
export const HEART = [
  `${HEAD}
  uniform vec3 mid; uniform vec2 page; out vec2 q; void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec2 p = mid.xy + q * mid.z; gl_Position = vec4(p.x / page.x * 2. - 1., 1. - p.y / page.y * 2., 0., 1.); }`,
  `${HEAD}${INK}${STARS}
  in vec2 q; out vec4 o; uniform vec3 mid, from; uniform mat3 back; uniform vec4 lens, mate; uniform vec2 page; uniform float fade, went, starry, gas;
  // the gas goes round faster the nearer it is, so what is drawn on it is wound up and made afresh, twice over
  float cloud(float r, float a, float s) { float k = 0.; float w = pow(r, -1.5); for (int i = 0; i < 2; i++) { float t = went / 260. + float(i) * .5, f = fract(t), id = floor(t); float b = a - w * (f - .5) * 260. ; k += noise(vec3(cos(b) * r * s + id * 7., sin(b) * r * s, id * 3. + float(i) * 11.)) * (1. - abs(f * 2. - 1.)); } return k; }
  void main() {
    vec2 p = mid.xy + q * mid.z; vec3 d = normalize(back * vec3((vec2(p.x / page.x * 2. - 1., 1. - p.y / page.y * 2.) - lens.zw) / lens.xy, -1.)), x = from;
    vec3 first = d; const float OUT = 34.; float b = dot(x, d), far = dot(x, x), cl = far - b * b; vec4 c = vec4(0.); float edge = smoothstep(1., .82, length(q));
    if (far > OUT * OUT) { float h = OUT * OUT - cl; if (h < 0. || b > 0.) { discard; } x += d * (-b - sqrt(h)); }
    vec3 L = cross(x, d); float h2 = dot(L, L), low = 1e9; bool fell = false; float y0 = x.y;
    for (int i = 0; i < 220; i++) {
      float r2 = dot(x, x), r = sqrt(r2); low = min(low, r); if (r < 2.02) { fell = true; break; } if (r > OUT * 1.02 && dot(x, d) > 0.) break;
      float s = clamp(r * .075, .06, 1.9) * (r < 4. ? .55 : 1.); vec3 g = -3. * h2 * x / (r2 * r2 * r); d += g * s * .5; vec3 n = x + d * s; float m2 = dot(n, n); d += -3. * h2 * n / (m2 * m2 * sqrt(m2)) * s * .5;
      if (x.y * n.y < 0.) {
        vec3 z = mix(x, n, x.y / (x.y - n.y)); float R = length(z.xz);
        if (R > 6. && R < 27. && c.a < .97) {
          float a = atan(-z.z, z.x), v = inversesqrt(R), g0 = sqrt(1. - 3. / R); vec3 go = normalize(vec3(-z.z, 0., z.x)) * -1.; go = vec3(-sin(a), 0., -cos(a));
          float shift = g0 / (1. + v * dot(normalize(d), go)); float k = cloud(R, a, .55), fine = cloud(R, a, 1.7); 
          float lit = pow(shift, 3.) * pow(6. / R, 1.1) * (1. - sqrt(6. / R) * .88) * 5.2 * (.45 + 1.1 * k); lit = clamp(lit, 0., 1.35);
          float px = length(vec2(dFdx(R), dFdy(R))); float rim = smoothstep(27., 19., R + k * 5.) * smoothstep(6., 6.5, R);
          float w = max(1.2 * 2. / (page.y * lens.y) * sqrt(far) * (1. + .5 * abs(normalize(d).y) ), 1e-4) / max(abs(normalize(d).y), .10);
          float line = cutw((R + (k - .5) * 1.1) * 3., clamp(.16 + .62 * (dark > .5 ? lit : 1. - lit * .8) + (fine - .5) * .5, .05, .9), 3.6, w * 3.);
          vec3 wash_ = fire(clamp(lit * .82, 0., 1.)); vec3 col = dark > .5 ? mix(wash_ * (.42 + .3 * lit), mix(wash_, core, .45 * lit), line) : mix(mix(wash_, paper, .12), mix(deep, ink, .72), line * .8);
          float A = rim * clamp(.62 + lit, 0., .97) * gas; c.rgb += (1. - c.a) * A * col; c.a += (1. - c.a) * A;
        }
      }
      x = n;
    }
    vec3 hole = dark > .5 ? paper * .16 : ink;
    if (fell) { c.rgb += (1. - c.a) * hole; c.a = 1.; }
    else {
      float bent = 1. - smoothstep(.9990, .99999, dot(normalize(d), first)); float px = 2. / (lens.y * page.y); float k = stars(normalize(d), px * 1.15) * starry; vec4 s = vec4(mix(paper, ink, k), 1.); 
      // the star beside it is seen wherever a bent ray ends on it, so it is drawn out round the hole
      vec3 e = normalize(d); float m = acos(clamp(dot(e, mate.xyz), -1., 1.)) / acos(clamp(mate.w, -1., 1.));
      if (mate.w < 1.) { float w = fwidth(m), on = smoothstep(1. + w, 1. - w, m), z = sqrt(max(0., 1. - m * m)); float v = asin(clamp(e.y, -1., 1.)) * 46.; float l = cutw(v + noise(e * 9.) * 1.4, clamp(.62 - .4 * z, .1, .7), 3.6, fwidth(v)); vec3 f_ = dark > .5 ? mix(mix(paper, ink, .30 + .34 * z), ink, l * .55) : mix(mix(paper, sea, .22), ink, l * .55); s.rgb = mix(s.rgb, mix(f_, ink, smoothstep(1. - 5. * w, 1. - 2. * w, m) * .8), on); }
      // light that went nearly all the way round makes one thin bright line about the hole
      float ring_ = smoothstep(3.22, 3.02, low) ; s.rgb = mix(s.rgb, dark > .5 ? core : hot, ring_ * .85);
      s *= edge; c += (1. - c.a) * s;
    }
    o = c * fade;
  }`,
] as const;
