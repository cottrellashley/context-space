import { SHADES } from '@hkp/depths';
import { RIVERED, SHOWN } from '@hkp/grow';
import { HEAD, INK, SHEET_V, STARS } from '../shaders.ts';

/** From a place near the reader to the page. Nearness is kept as a power of ten, so that a leaf and a far hill share one. */
const LENS = `
  uniform mat3 view; uniform vec3 off; uniform vec4 lens; uniform vec2 near;
  vec4 seen(vec3 v) { float w = -v.z, d = clamp((log2(max(w, 1e-12)) - near.x) / (near.y - near.x), 0., 1.) * 2. - 1.; return vec4(v.x * lens.x + w * lens.z, v.y * lens.y + w * lens.w, d * w, w); }`;
/** Far things take on the colour of the sky, and by night everything does a little. */
const AIR = `
  uniform float air, fade, night, glow; uniform vec3 haze;
  vec3 hazy(vec3 c, float d) { c = mix(c, c * vec3(.24, .33, .48) + mix(sea, haze, .5) * .34, night * .82); c = mix(c, c * mix(vec3(1.), hot * 1.25, .35), glow * .5); return mix(c, haze, (1. - exp(-d / air)) * .93); }`;

/** The shades of skin are the ones that the skin has that one goes into. */
const FLESH = `const vec3 SHADES_[${SHADES.length}] = vec3[${SHADES.length}](${SHADES.map(
  (hex) => `vec3(${[1, 3, 5].map((i) => (Number.parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3))})`,
)});`;

/** The sky over the ground: the Sun and the Moon larger than they are, and the stars, which go round the pole. */
export const OVER = [
  SHEET_V,
  `${HEAD}${INK}${STARS}
  in vec2 at; out vec4 o; uniform vec4 lens; uniform mat3 back; uniform vec2 page; uniform vec3 sun, moon, pole, haze, top; uniform float spin, night, glow, fade;
  vec3 round_(vec3 v) { float c = cos(spin), s = sin(spin); return v * c + cross(pole, v) * s + pole * dot(pole, v) * (1. - c); }
  void main() {
    vec3 r = normalize(back * vec3((at - lens.zw) / lens.xy, -1.)); float px = 2. / (lens.y * page.y), e = max(r.y, 0.);
    vec3 c = mix(haze, top, smoothstep(0., .7, e)); float off = acos(clamp(dot(r, sun), -1., 1.));
    c = mix(c, mix(hot, paper, .35), glow * .7 * exp(-off * 2.2) * exp(-e * 2.5));
    c = mix(c, dark > .5 ? ink : mix(ink, paper, .1), stars(round_(r), px) * night * smoothstep(.0, .12, r.y));
    float R = .030, w = px * 1.2;
    float s = smoothstep(R + w, R - w, off); c = mix(c, mix(hi, hot, glow * .6), s); c = mix(c, ink, smoothstep(w * 1.6, w * .4, abs(off - R)) * .7);
    float m = acos(clamp(dot(r, moon), -1., 1.));
    if (m < R + w * 2.) { vec3 d = (r - moon * dot(r, moon)) / R; vec3 n = d - moon * sqrt(max(0., 1. - dot(d, d))); float lit = smoothstep(-.06, .06, dot(n, sun)), k = smoothstep(R + w, R - w, m) * mix(.35, 1., night);
      vec3 pale = dark > .5 ? ink : mix(paper, ice, .2); c = mix(c, mix(mix(c, dark > .5 ? paper : ink, .25), pale, lit), k); c = mix(c, ink, smoothstep(w * 1.6, w * .4, abs(m - R)) * .6 * mix(.35, 1., night)); }
    if (r.y < 0.) c = haze;
    o = vec4(c, 1.) * fade;
  }`,
] as const;

/** So many pieces of line the known waters of one setting can have. */
export const BANKS = 128;

export const LAND = [
  `${HEAD}${LENS}
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 c; layout(location=3) in vec3 b; layout(location=4) in vec4 e; layout(location=5) in vec4 f; layout(location=6) in vec4 g; uniform mat3 own; uniform vec3 moved; out vec3 N, P; out vec2 here; out vec3 edge; out vec4 share, bare, aside, half_; out float far, deep_;
  void main() { vec3 q = own * p, v = view * (q + off); N = own * n; P = q + moved; share = c; bare = e; aside = f; half_ = g; edge = b; here = vec2(p.x, -p.z); far = length(q + off); deep_ = -v.z; gl_Position = vec4(v.x * lens.x - v.z * lens.z, v.y * lens.y - v.z * lens.w, 0., -v.z); }`,
  `${HEAD}${INK}${AIR}
  in vec3 N, P; in vec4 share, bare, aside, half_; in vec2 here; in vec3 edge; in float far, deep_; out vec4 o; uniform mat3 view; uniform vec2 near; uniform float high, crowns, warmth, snow, autumn; uniform vec2 field, corner; uniform vec4 streets; uniform vec2 along; uniform vec4 banks[${BANKS}]; uniform vec4 wides[${BANKS / 4}]; uniform int many; uniform float cell; uniform float spread, level;
  // the net knows how far a bank is only as well as its cells are wide, so close to one it is measured on the line itself
  float bank(vec2 w, float near) { if (near > cell * 2.) return near; float d = 1e9; for (int i = 0; i < many; i++) { vec2 a = banks[i].xy, b = banks[i].zw - a; d = min(d, length(w - a - b * clamp(dot(w - a, b) / dot(b, b), 0., 1.)) - wides[i / 4][i % 4]); } return d; }
  ${RIVERED}
  // how far it is to the edge of a clod, and which way its middle lies
  float clods(vec2 x, out vec2 to) { vec2 i = floor(x), f = fract(x); float d = 9., e = 9.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 g = vec2(a, b), q = g + .5 + .8 * (vec2(hash(vec3(i + g, 1.)), hash(vec3(i + g, 2.))) - .5) - f; float k = dot(q, q); if (k < d) { e = d; d = k; to = q; } else e = min(e, k); } return sqrt(e) - sqrt(d); }
  float worley(vec2 x, out vec2 to) { vec2 i = floor(x), f = fract(x); float d = 9.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 g = vec2(a, b), q = g + .5 + .8 * (vec2(hash(vec3(i + g, 1.)), hash(vec3(i + g, 2.))) - .5) - f; float e = dot(q, q); if (e < d) { d = e; to = q; } } return sqrt(d); }
  void main() {
    // a square can be larger than the page, so how near it is has to be worked out at every point and not only at its corners
    gl_FragDepth = clamp((log2(max(deep_, 1e-12)) - near.x) / (near.y - near.x), 0., 1.);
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
    c = mix(c, mix(ochre, paper, .25), autumn * .3 * (1. - clamp(open.x + open.y + open.z, 0., 1.)));
    // snow lies deepest in the hollows
    float lies = snow * smoothstep(.15, .5, snow * 1.1 + .5 * noise(vec3(w / 23., 4.)) - .35 + .15 * noise(vec3(w / 3., 6.))); c = mix(c, mix(dark > .5 ? mix(paper, ink, .55) : paper, ice, .35), lies * .92); line *= 1. - lies * .7;
    // streets between the houses
    vec2 way2 = mat2(cos(along.x), -sin(along.x), sin(along.x), cos(along.x)) * here + streets.zw, b = mod(way2, streets.xy); float street = min(min(b.x, streets.x - b.x), min(b.y, streets.y - b.y)) - along.y / 2.;
    c = mix(c, street < 0. ? mix(ochre, paper, .55) : mix(mix(matter, paper, .5), warm, .25), cover.z); line = max(line, cover.z * smoothstep(px * 1.2, 0., abs(street)) * .6);
    // roofs, from too far off to see a house
    vec2 r = fract(w / 9.) - .5; float roof = step(2., street) * smoothstep(.5, 1.5, px) * cover.z; c = mix(c, mix(hot, matter, .35 + .4 * hash(vec3(floor(w / 9.), 1.))), roof * .7);
    // the wood from above: one round crown for each tree
    vec2 to; float d = worley(w / 10., to), show = cover.x * crowns; float grain = smoothstep(4.5, 1.2, px);
    vec3 dome = normalize(vec3(-to.x * 1.5, .75, -to.y * 1.5)); vec3 m = normalize(mix(n, dome, show * grain * .95)); 
    vec3 leafy = mix(life, mix(life, ink, dark > .5 ? -.12 : .22), hash(vec3(floor(w / 23.), 5.)) * .6); leafy = mix(leafy, mix(life, ochre, .55), .45 * step(.86, hash(vec3(floor(w / 10.), 6.))));
    leafy = mix(leafy, mix(hot, ochre, .5 + .4 * hash(vec3(floor(w / 10.), 9.))), autumn * .75); leafy = mix(leafy, mix(matter, paper, .55), lies * .7);
    c = mix(c, leafy, cover.x * mix(mix(.3, .92, smoothstep(.02, .6, px)), .12, smoothstep(30., 110., px))); line = max(line, show * grain * smoothstep(.5, .74, d) * .6); bump += show * (noise(vec3(w / 41., 9.)) - .5) * .35 * smoothstep(40., 12., px);
    // close by, the ground itself
    float close = smoothstep(.12, .015, px); bump += close * (fbm(vec3(w * 2.2, 1.)) - .5) * .7 * (1. - cover.w); 
    float fine = smoothstep(.02, .003, px); bump += fine * (fbm(vec3(w * 17., 3.)) - .5) * .5; c = mix(c, mix(ochre, ink, .25), (1. - open.z) * (1. - lies) * close * .4 * smoothstep(.5, .68, noise(vec3(w * 1.3, 8.))));
    // and closer still, clods and stones and what lies between them, down to the crumbs that the way in begins with
    float loose = (1. - open.z) * (1. - cover.w) * (1. - lies); if (px < .02 && loose > .01) for (int k = 0; k < 6; k++) { float s = .5 * pow(.33, float(k)), big = s / px, there = smoothstep(14., 50., big) * smoothstep(1400., 420., big) * loose; if (there < .01) continue;
      vec2 q = mat2(.8, .6, -.6, .8) * w / s + float(k) * 7.3, near; float gap = clods(q + .22 * vec2(noise(vec3(q * 2.1, 1.)), noise(vec3(q * 2.1, 2.))), near), own = hash(vec3(floor(q + near + .5), 7.));
      vec2 tilt = transpose(mat2(.8, .6, -.6, .8)) * near; m = normalize(m + vec3(-tilt.x, 0., -tilt.y) * there * 1.5); c = mix(c, mix(mix(matter, ochre, .5), own > .5 ? paper : ink, own > .5 ? .5 * own : .3 * (.5 - own)), there * .4); line = max(line, there * smoothstep(2.4 / big, .7 / big, gap) * .85); }
    // snow and ice lie in drifts, and in smaller ones on those
    float drift = max(open.z, lies) * (1. - cover.w); if (px < .03 && drift > .01) for (int k = 0; k < 7; k++) { float s = 1.6 * pow(.36, float(k)), big = s / px, there = smoothstep(30., 90., big) * smoothstep(1500., 450., big) * drift; if (there < .01) continue;
      vec2 q = mat2(.9, .43, -.43, .9) * w / s + float(k) * 5.1; float h = noise(vec3(q * vec2(.8, 1.7), 3.)) + .35 * noise(vec3(q * 2.9, 4.)); bump += there * (h - .67) * .9; line = max(line, there * cut(h * 7. + q.y * .6, .1, 9.) * .5); }
    // mountains: the side away from the light is dark, and bare steep rock shows its layers. From far off they are drawn steeper than they are
    vec3 n_ = normalize(n * vec3(1. + 1.8 * smoothstep(6., 60., px), 1., 1. + 1.8 * smoothstep(6., 60., px)));
    float rough = smoothstep(.03, .22, 1. - n_.y) * (1. - cover.w), steep = smoothstep(.12, .32, 1. - n.y) * (1. - .7 * cover.x) * smoothstep(1.5, 5., px + length(P.y - level) / 400.);
    m = normalize(mix(m, n_, rough));
    float turn_ = dot(view * m, lamp), away = rough * smoothstep(.62, .05, turn_) * smoothstep(-1., 6., px), to_ = rough * smoothstep(.7, .98, turn_);
    c = mix(c, mix(mix(matter, ink, .55), sea, .25), away * (dark > .5 ? .5 : .55)); c = mix(c, dark > .5 ? mix(c, ink, .5) : paper, to_ * (dark > .5 ? .35 : .5));
    float layer = P.y + 60. * noise(vec3(w / 700., 3.)) + 14. * noise(vec3(w / 90., 4.)); line = max(line * (1. - steep * .5), steep * cut(layer / 34., .1 + .3 * away, 3.) * (.35 + .5 * away));
    vec3 v = view * m; vec3 t = toned(c, v, bump * (dark > .5 ? .4 : 1.), dark > .5 ? .3 : .72); 
    // water is ruled, and moves a little. Where the bank is suddenly far away another kind of country begins, and there is no shore
    float shore = min(bank(real, edge.x), edge.z), wet = clamp(fwidth(shore), .02, max(px * 1.5, .02)), e = max(smoothstep(wet, -wet, shore), max(cover.w, rivered(aside, half_, px)));
    if (e > .0 || shore < wet * 3.) { vec3 s = mix(sea, paper, .25); float u = w.y * .16 + 1.6 * noise(vec3(w * .012, sec * .05)) + .3 * noise(vec3(w * .11, sec * .3)); s = mix(s, ink, cut(u * 3., .22 + .16 * noise(vec3(w * .02, 4.)), 7.) * .5 * smoothstep(110., 45., px) * smoothstep(.006, .02, px));
      // from close by there are smaller waves on those, each kind with a wind of its own, down to ripples of a few millimetres
      if (px < .04) for (int k = 0; k < 6; k++) { float s_ = .62 * pow(.3, float(k)), big = s_ / px, there = smoothstep(16., 60., big) * smoothstep(1600., 420., big); if (there < .01) continue; float a = .5 * sin(float(k) * 2.4 + .4), go = sec * .22 / sqrt(s_);
        vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * w / s_; float h = noise(vec3(q * vec2(.55, 1.25) + vec2(0., go * .5), go * .35)) + .4 * noise(vec3(q * vec2(1.5, 2.9) - vec2(go * .3, 0.), go * .6 + 4.));
        s = mix(s, mix(paper, sea, dark > .5 ? .75 : .1), there * smoothstep(.88, 1.12, h) * .75); s = mix(s, mix(sea, ink, .22), there * smoothstep(.55, .3, h) * .45); s = mix(s, ink, there * cut(h * 5.5 + q.y * .35, .1 + .2 * smoothstep(.9, .4, h), 9.) * .45); }
      t = mix(t, s, e); line = max(line * (1. - e), smoothstep(wet * 1.6, wet * .5, abs(shore)) * .75); }
    t = mix(t, ink, line * (dark > .5 ? .4 : .62)); t = hazy(t, far / (1. + max(P.y - level, 0.) / 500. + rough)); o = vec4(t, 1.) * fade * smoothstep(spread, spread * .15, length(real));
  }`,
] as const;

/** Many of one shape: each has its place, its size, which way it is turned, and its colour. */
/** By how much somebody who is gone up to lifts the head, and around which height, as a part of the whole. */
export const [LOOK, NECK] = [0.5, 0.875];
export const STAND = [
  `${HEAD}${LENS}${SHOWN}
  layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 o; layout(location=3) in vec2 c; layout(location=4) in vec3 e;
  layout(location=5) in vec3 a; layout(location=6) in vec3 s; layout(location=7) in vec3 y; layout(location=8) in vec3 w; layout(location=9) in vec2 g;
  uniform mat3 own; uniform vec2 page; uniform vec2 walk; uniform float hull, reach, sec, sway, fine, roam, gone, up, shade, stay, beats, beat, rise; uniform vec3 sun; out vec3 N, Q, E, M, tint; out vec2 C; out float far, seed;
  const float LOOK = ${LOOK.toFixed(3)}, NECK = ${NECK.toFixed(3)};
  void main() {
    vec3 A = a; float yaw = y.x, leg = 0., step_ = 0.;
    // what walks goes about on a crooked round of its own, and stands still now and then
    if (roam > 0.) { float u = gone + y.y * 50., k = u - (beats > 0. ? 0. : sin(u)), f = y.y * 9.; vec2 q = vec2(cos(k) + .45 * cos(2.3 * k + f), sin(k) + .45 * sin(1.7 * k + f)) * roam, r = vec2(-sin(k) - 1.035 * sin(2.3 * k + f), cos(k) + .765 * cos(1.7 * k + f)); q *= 1. - stay; A += vec3(q.x, dot(g, q), q.y); yaw += (mod(atan(-r.y, r.x) - yaw + 3.14159, 6.28318) - 3.14159) * (1. - stay); leg = k * roam * 7. / s.y; step_ = (.5 - .5 * cos(u)) * (1. - stay); }
    // and whoever is in a story walks as that says
    else if (walk.y > 0.) { leg = walk.x; step_ = walk.y; }
    float d = length(A + off), grown = y.z > 1.5 ? shown(y.z - 2., d, fine) : smoothstep(reach, reach * .72, d), broad = max(s.y, .4 * s.x), big = y.z > 1.5 ? drawn(broad, d, fine, 7.) / broad : 1.; mat3 t = mat3(cos(yaw), 0., -sin(yaw), 0., 1., 0., sin(yaw), 0., cos(yaw));
    vec3 p_ = p; if (roam > 0. || walk.y > 0.) { if (beats > 0.) p_.y += c.y * mix(.18, sin(beat + y.y * 40.), beats > .7 ? beats : smoothstep(.9 - beats * 1.6, 1.1 - beats * 1.6, sin(gone * 2.3 + y.y * 60.) * .5 + .5)); else p_.x += sin(leg) * c.y * step_; }
    // whoever is gone up to looks up at the eye
    vec3 n_ = n, o_ = o; if (stay > 0. && s.x < s.y * .5) { float t = stay * LOOK * smoothstep(.855, .885, p.y), c_ = cos(t), s_ = sin(t), r = s.y / s.x; vec2 h = vec2(p.x, (p.y - NECK) * r), m = vec2(n.x, n.y / r); p_.x += c_ * h.x - s_ * h.y - p.x; p_.y = NECK + (s_ * h.x + c_ * h.y) / r; n_ = vec3(c_ * m.x - s_ * m.y, (s_ * m.x + c_ * m.y) * r, n.z); m = vec2(o.x, o.y / r); o_ = vec3(c_ * m.x - s_ * m.y, (s_ * m.x + c_ * m.y) * r, o.z); }
    // when one age gives way to another all of it goes down or comes up, each thing at a moment of its own
    float up_ = up * smoothstep(0., 1., rise * 1.6 - .6 * fract(y.y * 31.7));
    vec3 q = own * p_ * s * big * up_ * mix(1., grown, min(y.z, 1.)); float wind = sway * p.y * p.y * s.y; q.x += wind * .012 * sin(sec * 1.3 + y.y * 6. + a.x * .07); q.z += wind * .008 * sin(sec * 1.7 + y.y * 9.);
    M = q; vec3 h = t * q; if (shade > 0.) { vec2 z = h.xz - sun.xz / max(sun.y, .1) * max(h.y, 0.); h = vec3(z.x, dot(g, z) + .05 + d * .002, z.y); }
    vec3 v = view * (h + A + off); N = view * t * normalize(own * n_ / max(s, vec3(1e-6))); Q = p; C = c; E = e; tint = w; far = length(v); seed = y.y;
    gl_Position = (grown < .02 && y.z > .5) || up_ < .02 ? vec4(2., 2., 2., 1.) : seen(v);
    if (hull > 0.) { vec2 u = (view * t * own * o_).xy; gl_Position.xy += u / max(length(u), 1e-4) * min(1., length(u) * 8.) * hull / page * 2. * gl_Position.w; gl_Position.z += 2e-4 * gl_Position.w; }
  }`,
  `${HEAD}${INK}${AIR}
  in vec3 N, Q, E, M, tint; in vec2 C; in float far, seed; out vec4 o; uniform int kind; uniform float hull, lobes, clear, bush, leaves, turned, snow, shade;
  ${FLESH}
  const vec3 BARK_ = vec3(.52, .45, .38);
  float worley(vec2 x) { vec2 i = floor(x), f = fract(x); float d = 9., e = 9.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 g = vec2(a, b), q = g + .5 + .75 * (vec2(hash(vec3(i + g, 1.)), hash(vec3(i + g, 2.))) - .5) - f; float k = dot(q, q); if (k < d) { e = d; d = k; } else e = min(e, k); } return sqrt(e) - sqrt(d); }
  // the same, but it comes round again after so many
  float plates(vec2 x, float n) { vec2 i = floor(x), f = fract(x); float d = 9., e = 9.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 g = vec2(a, b), h = vec2(mod(i.x + g.x, n), i.y + g.y), q = g + .5 + .8 * (vec2(hash(vec3(h, 1.)), hash(vec3(h, 2.))) - .5) - f; float k = dot(q, q); if (k < d) { e = d; d = k; } else e = min(e, k); } return sqrt(e) - sqrt(d); }
  // the same net, with the way in which it is further from the border, and how a cushion leans that lies on each of its cells
  vec3 net(vec2 x) { vec2 i = floor(x), f = fract(x), p = vec2(1.), r = p; float d = 9., e = 9.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) { vec2 g = vec2(a, b), q = g + .5 + .75 * (vec2(hash(vec3(i + g, 1.)), hash(vec3(i + g, 2.))) - .5) - f; float k = dot(q, q); if (k < d) { e = d; r = p; d = k; p = q; } else if (k < e) { e = k; r = q; } } d = sqrt(d); e = sqrt(e); return vec3(e - d, p / max(d, 1e-4) - r / max(e, 1e-4)); }
  vec2 swell(vec3 n) { return n.yz * (1. - min(n.x / .5, 1.)); } float heap(vec3 n) { float w = min(n.x, .5); return w - w * w; }
  void main() {
    // what would stand right before the eye on its way down opens, so that nothing hides the ground
    if ((kind < 3 || (kind > 4 && kind < 7)) && far < clear * (hull > 0. ? 3. : 1.4) && far < clear * (hull > 0. ? 3. : .6 + .8 * noise(Q * 14. + seed * 5.))) discard;
    // and so does a bush that stands beside somebody who is gone up to
    if (kind != 3 && kind != 4 && bush > 0. && far < bush * (hull > 0. ? 1.2 : .7 + .5 * noise(Q * 14. + seed * 5.))) discard;
    // a tree without its leaves has branches that part again and again on the way out, and from far off it is a pale haze
    float haze_ = 0.; if (kind == 1 && leaves < .98) {
      if (hull > 0. && leaves < .5) discard;
      vec3 d = Q - vec3(0., .22, 0.); float round_ = max(length(d.xz), .04), a = atan(d.z, d.x) / 6.28318, px = length(fwidth(Q)) / round_ / 6.28318, bend = noise(Q * 6. + seed * 11.) * .09 + noise(Q * 17. + seed * 5.) * .035; bool twig = false;
      for (float n = 11.; n < 100.; n *= 2.) { float p = px * n; if (p > .3) break; twig = twig || abs(fract((a + bend) * n) - .5) < max(.05, p * .75); }
      haze_ = smoothstep(.012, .03, px); if (!twig && haze_ < .5 && noise(Q * 23. + seed * 11.) * .6 + noise(Q * 61.) * .4 > .1 + .94 * leaves) discard; }
    // shadows: the darker one stays, so that two of them are no darker than one
    if (shade > 0.) { vec3 k = dark > .5 ? mix(paper, life, .16) : mix(mix(life, ink, .30), paper, .12); o = vec4(mix(vec3(1.), k, shade * exp(-far / air * 1.5)), 1.); return; }
    if (hull > 0.) { o = vec4(hazy(ink, far), 1.) * fade; return; }
    vec3 n = normalize(N); if (!gl_FrontFacing && kind == 3) n = -n; vec3 c = tint; float bump = 0., line = 0., hatch = 0.;
    if (kind == 1) { // a crown: the light catches one bunch of leaves and not the next
      bump = (fbm(Q * 9. + seed * 7.) - .5) * 1.1; float g = noise(Q * 26. + seed * 9.); c = mix(c, mix(c, paper, .4), smoothstep(.55, .8, g) * .6);
      c = mix(c, mix(hot, ochre, fract(seed * 7.)), turned * .85); c = mix(c, mix(mix(mix(matter, ochre, .35), ink, dark > .5 ? .2 : .55), mix(BARK_, paper, .25), haze_), smoothstep(.5, .1, leaves)); c = mix(c, dark > .5 ? mix(paper, ink, .6) : paper, snow * mix(.12, .8, leaves) * smoothstep(.1, .6, Q.y + .3 * g)); }
    else if (kind == 2) { // boards, bricks and slates
      vec3 w = E / max(fwidth(E), vec3(1e-6)); line = (1. - smoothstep(.4, 1.3, min(w.x, min(w.y, w.z)))) * step(E.x + E.y + E.z, 26.); }
    else if (kind == 7) { // bark: plates that are longer than wide, with cracks between them, and finer ones in those
      vec2 u = vec2(C.x * 26. / 6.28318 + .8 * noise(vec3(3. * cos(C.x), 3. * sin(C.x), C.y * .9 + seed)), C.y * .8); float px = max(length(fwidth(u)), 1e-6), g = plates(u, 26.), g2 = plates(u * vec2(3., 5.), 78.), g3 = plates(u * vec2(13., 21.), 338.);
      c = mix(c, mix(c, paper, .35), smoothstep(.1, .6, g) * noise(vec3(u * 2., 3.)) * .8); c = mix(c, mix(c, ink, dark > .5 ? -.25 : .5), smoothstep(.2, .02, g) * smoothstep(.5, .1, px));
      bump = -.9 * smoothstep(.22, .02, g) * smoothstep(.4, .08, px) - .5 * smoothstep(.16, .02, g2) * smoothstep(.14, .03, px) - .35 * smoothstep(.14, .02, g3) * smoothstep(.035, .008, px) + (fbm(vec3(u * vec2(5., 1.6), 1.)) - .5) * .5;
      line = smoothstep(px * 1.6, px * .5, g - .03) * smoothstep(.3, .1, px) * .7; }
    else if (kind > 4) { // an animal, or a person and their clothes: a number that comes with each part says which it is
      float m = C.x, all = float(SHADES_.length()); int shade_ = int(clamp(seed, 0., .999) * all); float own = fract(seed * all);
      if (abs(m) < 1. || abs(m - 50.) < 2. || abs(m - 30.) < 1. || abs(m - 40.) < 1.) bump = kind == 5 ? (fbm(Q * vec3(26., 60., 60.)) - .5) * .5 : (fbm(vec3(Q.x * 9. + Q.z * 9., Q.y * 2.6, Q.z * 7. + seed * 9.)) - .5) * .8;
      if (abs(m - 50.) < 2. && sin((m - 50.) * 62. + Q.y * 5. + 2. * noise(Q * 7.)) > .05) c = mix(ink, paper, dark > .5 ? .75 : .12);
      if (abs(m - 40.) < 1.) { float px = length(fwidth(Q)); vec2 u = vec2(Q.x * 1.3 + Q.y * .4, Q.y + Q.z); c = mix(c, mix(c, ink, dark > .5 ? -.35 : .55), smoothstep(.1, .45, sin(Q.x * 44. + 5. * noise(Q * 9. + seed * 7.)) + noise(Q * 31.) - .7) * smoothstep(-.4, .4, n.y + .3) * .7); bump -= .5 * smoothstep(.12, .02, worley(u * 90.)) * smoothstep(.006, .002, px); }
      if (abs(m - 30.) < 1.) c = mix(mix(c, ink, dark > .5 ? -.0 : .4), matter, .3);
      if (abs(m - 99.) < 1.) c = dark > .5 ? mix(paper, ink, .06) : mix(ink, paper, .06);
      if (abs(m + 99.) < 1.) c = vec3(.80, .70, .50);
      if (abs(m - 110.) < 1.) c = dark > .5 ? vec3(.86, .84, .78) : vec3(.95, .93, .87);
      vec3 flesh = SHADES_[shade_]; if (abs(m - 70.) < 1.) { c = flesh; bump = (fbm(Q * 30.) - .5) * .12; }
      if (abs(m - 80.) < 1.) c = mix(flesh, vec3(.55, .2, .18), .42);
      if (abs(m - 60.) < 1.) { c = shade_ < 5 || own < .3 ? vec3(.11, .08, .07) : own < .7 ? vec3(.29, .18, .11) : own < .9 ? vec3(.55, .38, .2) : vec3(.6, .58, .55); bump = (fbm(vec3(Q.x * 60., Q.y * 12., Q.z * 60.)) - .5) * .7; } }
    else if (kind == 4) c = mix(c, mix(core, hi, .5), step(.35, fract(seed * 13.)) * night);
    else if (kind == 3) { // a leaf and its veins, the large ones and then finer and finer nets of them
      vec2 u = vec2(C.x + .55, abs(C.y)); float px = max(length(fwidth(C)), 1e-9), thick = .0055 * (1.15 - u.x), rib = u.y - thick, down = C.y < 0. ? -1. : 1.;
      float N1 = lobes > .5 ? lobes * 2. : 11., slant = lobes > .5 ? .75 : .55, s = (u.x - u.y * slant) * N1, side_ = abs(fract(s) - .5) / N1 * .8, thin = .0024 * (1. - u.y * 3.2);
      float v2 = side_ - thin; vec2 away = vec2(1., -slant * down) * (fract(s) < .5 ? -.876 : .876);
      vec2 q = C + .004 * vec2(noise(vec3(C * 60., 1.)), noise(vec3(C * 60., 2.)));
      vec3 w3 = net(q * vec2(46., 60.)), w4 = net(q * 210.), w5 = net(q * 900.); float v3 = w3.x / 50. - .0006, v4 = w4.x / 210. - .00014, v5 = w5.x / 900. - .00003;
      float a = smoothstep(px, -px, rib), b = smoothstep(px, -px, v2), e = smoothstep(px, -px, v3) * smoothstep(.004, .0012, px), f = smoothstep(px, -px, v4) * smoothstep(.0009, .0002, px), g = smoothstep(px, -px, v5) * smoothstep(.0002, .00005, px);
      c = mix(c, mix(c, ochre, .3), .5 * noise(vec3(C * 14., 5.))); c = mix(c, mix(c, paper, .55), max(max(a, b * .9), max(e * .8, max(f * .75, g * .75)))); 
      float skin = smoothstep(.00012, .00004, px); vec3 w6 = vec3(1., 0., 0.); if (skin > 0.) { w6 = net(q * 2700.); c = mix(c, ink, skin * .22 * smoothstep(.22, .04, w6.x)); c = mix(c, mix(c, paper, .5), skin * .5 * hash(vec3(floor(q * 1300.), 3.))); }
      // the blade swells between the veins of every size, and the large ones are cords that lie in it
      vec2 lie = .6 * (v2 < rib ? away : vec2(0., down)) * (1. - min(max(min(v2, rib), 0.) / .034, 1.)) + .42 * swell(w3) * smoothstep(.0022, .0006, px) + .36 * swell(w4) * smoothstep(.0005, .00014, px) + .32 * swell(w5) * smoothstep(.00012, .00003, px);
      float r = min(side_ / thin, .97); lie = mix(lie, -away * 1.1 * r / sqrt(1. - r * r), b); r = min(u.y / thick, .97); lie = mix(lie, vec2(0., -down) * 1.1 * r / sqrt(1. - r * r) + .3 * swell(w5) * smoothstep(.00012, .00003, px), a); lie += .34 * swell(w6) * skin;
      n = normalize(n - vec3(dot(lie, dFdx(C)), dot(lie, dFdy(C)), 0.) * 1.414 / px);
      // fine lines run along with the veins and over what swells, and across the cords
      float b2 = 1. - min(max(min(v2, rib), 0.) / .034, 1.), rise = .0102 * (1. - b2 * b2) + .0084 * heap(w3) + .0017 * heap(w4) + .00036 * heap(w5) + .00013 * heap(w6) * skin;
      float over = u.x - u.y * slant + .85 * rise; over = b > .5 ? u.y * 1.2 + .8 * thin * sqrt(max(0., 1. - side_ * side_ / (thin * thin))) + rise : over; over = a > .5 ? u.x + .8 * thick * sqrt(max(0., 1. - r * r)) + rise : over;
      float lum = dot(n, lamp), t = mix(clamp(.52 - .60 * lum, 0., .85), clamp(.04 + .34 * lum, 0., .7), dark); hatch = cut(over, t, dark > .5 ? 5. : 4.6) * smoothstep(.0045, .002, px);
      bump = smoothstep(.00025, .002, px) * (fbm(vec3(C * 40., 2.)) - .5) * .3; line = smoothstep(px * 1.8, px * .4, abs(rib)) * .55; line = max(line, smoothstep(px * 1.6, px * .3, abs(v2)) * .5 * (1. - a) * smoothstep(.006, .001, px)); }
    if (kind == 3) { c = dark > .5 ? min(c * 1.45, vec3(1.)) : mix(c, ink, .1); line = max(line, smoothstep(2.2, .8, E.x / max(fwidth(E.x), 1e-6)) * .9); }
    // a wall or a roof is flat, and as dark at one end as at the other, so it is ruled straight across
    bool flat_ = kind == 2 || kind == 4; float down = M.y + .6 * (M.x + M.z); vec3 t = flat_ ? ruled(c, n, 0., .62, down, fwidth(down) * .7) : toned(c, n, bump * (dark > .5 && kind == 3 ? .3 : 1.), kind == 3 ? .25 * smoothstep(.002, .0045, length(fwidth(C))) : .85); t = mix(t, ink, max(line * (dark > .5 ? .5 : .8), hatch * (dark > .5 ? .4 : .72))); t = hazy(t, far); if (kind == 4) t = mix(t, mix(core, hi, .5), .85 * step(.35, fract(seed * 13.)) * night); o = vec4(t, 1.) * fade;
  }`,
] as const;
