/** All the drawing here is ink on paper or chalk on a board. It is the mini-map's way of drawing, for a real camera. */
const HEAD = `#version 300 es
  precision highp float; precision highp sampler3D;`;
/** Colours and the line itself, which keeps its distance on the page: where a thing grows, new lines come in between the old. */
const INK = `
  uniform vec3 paper, ink, sea, life, ice, ochre, matter, deep, hot, core; uniform float dark, dpr, sec;
  float cutw(float c, float t, float gap, float w) {
    float s = log2(max(w, 1e-9) * gap * dpr), k = exp2(ceil(s)), more = ceil(s) - s, v = c / k, f = w / k * 1.5;
    float a = 1. - abs(fract(v) - .5) * 2., b = 1. - abs(fract(v + .5) - .5) * 2.;
    float u = t * mix(1., .5, more), w2 = t * .5 * more, one = smoothstep(u + f, u - f, a), two = smoothstep(w2 + f, w2 - f, b) * smoothstep(0., .25, more);
    return max(one, two) * smoothstep(1.4, .7, f) * smoothstep(.0, .07, t);
  }
  float cut(float c, float t, float gap) { return cutw(c, t, gap, fwidth(c)); }
  vec3 fire(float g) { return g < .5 ? mix(deep, hot, g * 2.) : mix(hot, core, g * 2. - 1.); }`;

export const SHEET_V = `${HEAD}
  out vec2 at; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); at = p; gl_Position = vec4(p, 1., 1.); }`;

export const SKY_F = `${HEAD}${INK}
  in vec2 at; out vec4 o; uniform vec4 lens; uniform mat3 back; uniform vec3 up, sun, moon; uniform float alt, air, veil, glow, wet, rain; uniform sampler3D rock;
  void main() {
    vec3 ray = normalize(back * vec3((at - lens.zw) / lens.xy, -1.)); float s = dot(ray, up), dip = acos(clamp(6.371e6 / (6.371e6 + alt), 0., 1.)), el = asin(clamp(s, -1., 1.)) + dip;
    vec3 c = paper; float k = 0.;
    float here = air * smoothstep(-.02, .0, el + .02);
    if (here > .003) {
      // warm where the lava lights the steam from below, and paler above
      float low = exp(-max(el, 0.) * 5.5), day = clamp(dot(sun, up) * 3. + .35, 0., 1.), near = pow(max(dot(ray, sun), 0.), 14.);
      vec3 warm = mix(mix(deep, hot, .35), mix(ochre, paper, .3), 1. - dark);
      vec3 base = mix(paper, mix(warm, mix(sea, paper, .4), wet), (dark > .5 ? .62 : .42) * low * (.35 + .65 * max(glow, wet * .8)));
      base = mix(base, mix(hot, core, .5), (.5 * near + .3 * pow(max(dot(ray, sun), 0.), 90.)) * day * (1. - .4 * dark) * exp(-max(el, 0.) * 1.5));
      c = mix(c, base, here);
      // banks of steam, far away near the horizon and overhead further up
      float e = max(el, .012); vec3 flat_ = ray - up * s; vec3 q = flat_ / (e + .09) * .20 + up * (sec * .004);
      vec4 a = textureLod(rock, q + vec3(sec * .0016, 0., 0.), 2.), b = textureLod(rock, q * 2.7 + a.gbr * .12 - vec3(sec * .003, 0., 0.), 1.2);
      float f = a.g * .68 + b.b * .32, bank = smoothstep(.47 - .07 * rain, .66, f) * smoothstep(-.005, .10, el), edge = smoothstep(.07, .0, abs(f - .53)) * smoothstep(.0, .12, el);
      float lit = clamp(.5 + 3.2 * (f - textureLod(rock, q + vec3(sec * .0016, 0., 0.) + sun * .03, 2.).g), 0., 1.);
      float t = dark > .5 ? .05 + .36 * bank * (.35 + .65 * lit) + .16 * low + .20 * near * day : .10 * low + .46 * bank * (1. - .75 * lit) + .10 * (1. - low) + .10 * rain;
      c = mix(c, mix(dark > .5 ? mix(ink, warm, .55) : paper, warm, .25 * glow * low), bank * lit * (dark > .5 ? .13 : .5) * here);
      float y = (el + .010 * (a.g - .5) * smoothstep(.0, .25, el)) * lens.y * 400.;
      k = cutw(y, clamp(t, 0., .8) * here, 3.4, fwidth(el) * lens.y * 400.) * (dark > .5 ? .62 : .72);
      vec3 pen = dark > .5 ? mix(ink, core, .35 * low * glow) : mix(ink, deep, .35 * low * glow);
      c = mix(c, pen, k);
    }
    o = vec4(c, 1.) * max(veil, 0.);
  }`;

export const LAND_V = `${HEAD}
  layout(location=0) in vec3 p; layout(location=1) in vec3 dp; layout(location=2) in vec3 n; layout(location=3) in vec3 dn; layout(location=4) in vec4 e;
  uniform vec3 off; uniform mat3 view; uniform vec4 lens; uniform vec2 near, reach; 
  out vec3 L, N, W; out vec2 E;
  void main() {
    float d = length(p + off), m = clamp((d / reach.x - .58) / .34, 0., 1.) * reach.y; vec3 q = p + dp * m, w = q + off, v = view * w; float z = -v.z;
    L = q; N = n + dn * m; W = w; E = mix(e.xy, e.zw, m);
    gl_Position = vec4(v.x * lens.x + lens.z * z, v.y * lens.y + lens.w * z, (z * (near.y + near.x) - 2. * near.x * near.y) / (near.y - near.x), z);
  }`;

export const LAND_F = `${HEAD}${INK}
  in vec3 L, N, W; in vec2 E; out vec4 o;
  uniform vec3 mid, sun, from, moonAt; uniform vec3 co[12]; uniform float c0, focal, alt, old, melt, wet, frost, glow, thickAir, live, moonlit; uniform vec4 ring[4]; uniform vec3 F_, R_; uniform vec2 site;
  uniform sampler3D rock; uniform sampler2D map, skin;
  const float CELLS_ = 8.;
  vec4 at(int k, vec3 l, float g) { float c = .5 * exp2(2. * float(k)) * CELLS_; return textureLod(rock, co[k] + l / c, max(0., log2(g / c * 96.))); }
  void main() {
    float dist = length(W), f = dist / focal, g = min(length(fwidth(L)), f * 14.); vec3 up = normalize(mid + L / 6.371e6), n = normalize(N), eye = -W / dist; float h = E.x;
    float want = clamp(log2(sqrt(f * max(g, f)) * 120. / .5) * .5, 0., 9.99); int k = int(want); float fr = want - float(k); 
    vec4 a = at(k, L, g), b = at(k + 1, L, g), d = at(k + 2, L, g);
    float bumps = mix(a.g, b.g, fr) - .5, big = mix(b.b, d.b, fr) - .5;
    // which of it is liquid, and which is rock
    float edge = max(fwidth(h), 1e-4), liquid = smoothstep(edge, -edge, h + (bumps * .5) * min(1.5, f * 60.));
    vec2 uv = vec2(atan(-up.z, up.x) / 6.2831853 + .5, .5 - asin(clamp(up.y, -1., 1.)) / 3.14159265); vec4 t = textureLod(map, uv, 0.); float px = f / 6.371e6, coast = 0., land = smoothstep(.42, .58, t.r);
    if (old < 1.) { float s = max(.0016, px * .22); for (int i = 0; i < 4; i++) { vec2 q = vec2(i == 0 ? s : i == 1 ? -s : 0., i == 2 ? s * 2. : i == 3 ? -s * 2. : 0.); coast = max(coast, abs(textureLod(map, uv + q, 0.).r - t.r)); } }
    float turn = smoothstep(old - .12, old + .12, .5 + (d.g - .5) * 1.4); turn = old <= 0. ? 1. : old >= 1. ? 0. : turn;
    liquid = mix(liquid, 1. - land, turn); n = normalize(mix(n, up, max(liquid, turn)));
    // the skin of the lava: thin near the reader where it is worked out, and by chance further away
    vec2 lc = vec2(dot(L, F_), dot(L, R_)) + site; vec2 sv = lc / ${(144 * 3.2).toFixed(1)} + .5; float inn = live * smoothstep(.5, .36, max(abs(sv.x - .5), abs(sv.y - .5))); vec4 sk = texture(skin, sv);
    float open = mix(.16 + .75 * smoothstep(.02, .22, big), .07 + 1.05 * sk.r * sk.r, inn), rip = 0.;
    for (int i = 0; i < 4; i++) if (ring[i].w > .0) { float r = distance(lc, ring[i].xy), w = 3.5 + ring[i].z * .06; float e = exp(-pow((r - ring[i].z) / w, 2.)) * ring[i].w; rip += e * sin((r - ring[i].z) * 1.4 / (1. + w * .1)); open += e * .8; }
    open *= mix(.35, 1., melt); float w = .30 * open + .03;
    float ga = 1. - smoothstep(w * .35, w, a.r + .10 * bumps), gb = 1. - smoothstep(w * .5, w * 1.1, b.r + .07 * bumps), gc = 1. - smoothstep(w * .55, w * 1.15, d.r + .05 * bumps);
    float seam = max(max(ga * (1. - fr) * .8, gb), gc * fr), lava = seam * melt * liquid * (1. - turn);
    lava = max(lava, max(smoothstep(.35, .75, E.y + bumps * .5), 0.) * (.45 + .55 * gb + .3 * bumps) * (1. - turn) * (.25 + .75 * melt)); lava = max(lava, sk.g * inn * (1. - turn) * (.7 + .5 * gb));
    float lip = (1. - turn) * liquid * melt * max(smoothstep(.0, .5, ga) * smoothstep(1., .5, ga) * (1. - fr), smoothstep(.0, .5, gb) * smoothstep(1., .5, gb));
    // what it is made of
    vec3 crust = mix(paper, ink, dark > .5 ? .13 + .05 * b.a : .20 + .10 * b.a), stone = mix(mix(paper, matter, .8), ochre, .22 + .25 * b.b); stone = mix(stone, ink, dark > .5 ? .06 : .05);
    vec3 dry = mix(ochre, life, clamp(t.g * 1.3, 0., 1.)), water = mix(mix(sea, paper, .1), mix(sea, life, .4), 1. - turn), c = mix(mix(stone, dry, turn), mix(crust, water, max(wet, turn)), liquid);
    float cold = smoothstep(frost + .05, frost - .03, (1.5708 - abs(asin(clamp(up.y, -1., 1.)))) / 1.5708 + .06 * big) * turn; c = mix(c, ice, cold); lava *= 1. - max(wet * liquid, 0.);
    // light: the Sun, a little from the Moon, and from below the lava itself
    float day = smoothstep(-.12, .12, dot(up, sun)), lum = dot(n, sun) * mix(day, 1., turn) - (1. - day) * .25 * (1. - turn) + moonlit * .35 * max(dot(n, moonAt), 0.) * (1. - day), under = glow * melt * (1. - turn) * (1. - liquid) * clamp(.75 - .55 * dot(n, up) + .2, 0., 1.) * exp(-max(h, 0.) / (22. + dist * .035)) * smoothstep(3e5, 3e4, alt);
    float close = smoothstep(6e4, 5e3, alt), cr = (1. - smoothstep(.012, .075 + .07 * bumps, mix(b.r, d.r, fr))) * (1. - turn) * close * .8 * smoothstep(9., 3., g / f), relief = (bumps * .5 + (b.r - .3) * .16 * (1. - liquid) * close) * (1. - .85 * cold) * mix(1., .35, turn);
    float still = max(wet, turn) * liquid; relief *= 1. - .8 * still;
    float shade = clamp(.42 - .58 * lum + relief, 0., 1.), lit = clamp(.11 + .50 * lum - relief * .7, 0., 1.), tone = mix(shade, lit, dark) + mix(-.25, .35, dark) * under;
    if (still > .0 && turn < 1.) { float sp = pow(max(dot(reflect(-sun, up), eye), 0.), 60.); tone = mix(tone, mix(.36 - .3 * sp, .16 + .5 * sp, dark), still * (1. - turn)); }
    tone *= 1. - .92 * lava; tone = clamp(tone, 0., .9);
    // the lines go round the hills and lie flat on the plains
    float swell = still * (1. - turn) * (sin(dot(lc, vec2(.21, .08)) - sec * 1.4) + .6 * sin(dot(lc, vec2(-.11, .27)) - sec * 1.6)) * .5 * smoothstep(1500., 100., dist);
    float cc = c0 + dot(L, vec3(0., 1., 0.)) + (h > 0. ? h * 1.7 * smoothstep(1.5e5, 2e4, alt) : 0.) * (1. - turn) + swell, gap = 3.1 + .5 * smoothstep(900., 60., dist);
    cc += bumps * min(f * 26., 1.5e5) * .55 * (1. - still); float kk = cut(cc, tone, gap);
    float c2 = dot(L, F_ + R_ * .4) + bumps * f * 20.; kk = max(kk, cut(c2, clamp((tone - .52) * 1.5, 0., .8), gap));
    kk = max(kk * .88, cr * .8 * (1. - lava) * (1. - still)); kk = max(kk, coast * turn * .9); kk = max(kk, lip * .8); kk = max(kk, smoothstep(.15, .5, abs(rip)) * .5 * liquid);
    float shoreline = (1. - turn) * smoothstep(2.2 * edge, .6 * edge, abs(h)) * .8 * smoothstep(2e6, 3e5, alt); kk = max(kk, shoreline);
    kk = max(kk, smoothstep(.16, .03, dot(n, eye)) * (1. - liquid) * .75);
    c = mix(c, mix(c, dark > .5 ? paper : ink, mix(.18, .5, dark)), smoothstep(.15, -.7, lum)); c = mix(c, paper, .30 * smoothstep(.55, 1., lum) * (1. - dark)); c = mix(c, mix(hot, deep, .4), under * .42); c = mix(c, mix(paper, ink, dark > .5 ? .02 : .5), sk.b * inn * .5 * (1. - lava));
    vec3 pen = mix(ink, mix(ink, core, .65), dark * under); pen = mix(pen, mix(deep, ink, .35), (1. - dark) * under * .5);
    c = mix(c, pen, kk * (dark > .5 ? .86 : .92)); float heat = clamp(.02 + .42 * lava + .75 * big + .3 * bumps + .35 * open + .5 * sk.g * inn, 0., 1.);
    vec3 melted = fire(heat); melted = mix(melted, fire(max(0., heat - .38)), cut(dot(L, R_) + bumps * f * 60. + big * f * 90., .34 * (1.1 - heat), gap * 1.3) * .8); c = mix(c, melted, smoothstep(.14, .34, lava)); 
    // the air between
    float path = 1. - exp(-pow(dist / mix(3.2e4, 1.5e4, wet), 1.15)); path *= thickAir; float low = .35 + .65 * max(glow, wet * .8); vec3 warm = mix(mix(deep, hot, .35), mix(ochre, paper, .3), 1. - dark);
    vec3 far = mix(paper, mix(warm, mix(sea, paper, .4), wet), (dark > .5 ? .62 : .42) * low); c = mix(c, far, path * .93 * (1. - .55 * lava));
    // from space, the edge of the world is where its air is seen through
    float rim = smoothstep(.0, .22, dot(up, eye)); c = mix(mix(ink, mix(hot, core, .3), melt * (1. - turn) * dark), c, mix(1., smoothstep(.02, .12, rim), smoothstep(1e6, 6e6, alt)));
    o = vec4(c, 1.);
  }`;

export const BALL_V = `${HEAD}
  uniform vec4 lens; uniform vec2 page; uniform vec3 at; uniform float dpr; out vec2 q; void main() { vec2 p = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.; q = p * (1. + 3. / at.z); vec2 s = at.xy + q * at.z; gl_Position = vec4(s.x / page.x * 2. - 1., 1. - s.y / page.y * 2., 0., 1.); q.y = -q.y; }`;
export const BALL_F = `${HEAD}${INK}
  in vec2 q; out vec4 o; uniform vec3 at, light, wash; uniform mat3 turn; uniform int kind; uniform float hotness, pits, fade, haze; uniform sampler3D rock;
  float h1(float n) { return fract(sin(n * 91.7) * 43758.5); }
  void main() {
    float r = length(q), aa = 1. / (at.z * dpr), in_ = smoothstep(1. + aa, 1. - aa, r); if (r > 1. + 2. * aa) discard;
    vec3 n = vec3(q, sqrt(max(0., 1. - r * r))), u = turn * n; float lum = dot(n, light), glow = 0., bump = 0., ring = 0.; vec3 c = wash; float big = at.z * 2.;
    if (kind == 1) { float f = textureLod(rock, u * .3 + sec * .01, 1.).g; c = mix(wash, hot, .3 * smoothstep(.5, .7, f)); lum = 1. - .5 * smoothstep(.55, .1, n.z); glow = 1.; }
    if (kind == 2) {
      vec4 a = textureLod(rock, u * .42, max(0., log2(40. / at.z))), b = textureLod(rock, u * 1.05 + .3, max(0., log2(96. / at.z))); float w = .05 + .13 * hotness * smoothstep(.45, .7, a.g), s = max(1. - smoothstep(w * .4, w, a.r), .8 * (1. - smoothstep(w * .3, w * .8, b.r))) * hotness;
      bump = (a.g - .5) * .5 + (b.b - .5) * .3; glow = s; c = mix(mix(paper, ink, dark > .5 ? .30 : .12), mix(paper, ink, dark > .5 ? .18 : .22), smoothstep(.45, .6, a.b)); 
      for (int i = 0; i < 16; i++) { float a_ = float(i); vec3 v = normalize(vec3(h1(a_ + .3), h1(a_ + 7.1), h1(a_ + 3.7)) - .5); float w_ = .07 + .2 * h1(a_ + 9.9), g = distance(u, v) / w_; ring = max(ring, (1. - smoothstep(0., .14, abs(g - 1.))) * pits * .7); bump += .25 * (1. - smoothstep(.8, 1., g)) * pits; }
    }
    if (kind == 3) { float b = .5 + .5 * sin(u.y * 17. + 2. * textureLod(rock, u * .3, 1.).g); c = mix(paper, wash, .4 + .6 * b); bump = .2 * (b - .5); }
    float shade = clamp(.40 - .62 * lum + bump + .12 * smoothstep(.45, .1, n.z), 0., 1.), lit = clamp(.10 + .56 * lum - bump * .8, 0., 1.), t = mix(shade, lit, dark) * (1. - .85 * glow); t = clamp(t * mix(.72, 1.05, smoothstep(20., 160., big)), 0., .93);
    float lat = asin(clamp(u.y, -1., 1.)) + bump * .06, k = cutw(lat, t, 3., 1. / (at.z * dpr) / max(.25, sqrt(1. - u.y * u.y * .9))); float lo = atan(u.x, u.z); k = max(k, cutw(lo, clamp((t - .56) * 1.5, 0., .8), 3., 1. / (at.z * dpr) / max(.3, n.z)));
    c = mix(c, mix(c, dark > .5 ? paper : ink, mix(.22, .5, dark)), smoothstep(.15, -.7, lum) * (1. - glow)); c = mix(c, paper, .3 * smoothstep(.55, 1., lum) * (1. - glow) * (1. - dark));
    float rim = smoothstep(1. - 1.6 * dpr * aa * clamp(.4 + big / 160., .55, 1.35), 1. - .5 * aa, r); k = max(max(k * .9, ring * (1. - glow)), rim);
    c = mix(c, kind == 1 ? mix(ink, hot * .5, .5) : ink, k * mix(1., .25, kind == 2 ? glow : 0.)); if (kind == 2) c = mix(c, fire(.25 + .6 * glow), smoothstep(.2, .6, glow) * (1. - rim));
    c = mix(c, paper, haze * .35); o = vec4(c, 1.) * in_ * fade;
  }`;

/** A stroke between two places in front of the eye. */
export const STROKE_V = `${HEAD}
  layout(location=0) in vec3 a; layout(location=1) in vec3 b; layout(location=2) in vec4 how; uniform vec4 lens; uniform vec2 page, near; uniform float dpr; out vec2 on; out vec4 w;
  vec4 put(vec3 v) { float z = -v.z; return vec4(v.x * lens.x + lens.z * z, v.y * lens.y + lens.w * z, near.y > 0. ? (z * (near.y + near.x) - 2. * near.x * near.y) / (near.y - near.x) : -z, z); }
  void main() {
    vec4 A = put(a), B = put(b); vec2 p = A.xy / A.w * page * .5, q = B.xy / B.w * page * .5, u = q - p; float l = length(u); u = l > .01 ? u / l : vec2(1., 0.); float e = float(gl_VertexID / 2), s = float(gl_VertexID % 2) * 2. - 1., hw = how.x * .5; 
    vec2 P = mix(p - u * hw, q + u * hw, e) + vec2(-u.y, u.x) * s * (hw + .8); vec4 C = e < .5 ? A : B; gl_Position = vec4(P / (page * .5) * C.w, C.z, C.w); on = vec2(s * (hw + .8), hw); w = vec4(how.yzw, e);
  }`;
export const STROKE_F = `${HEAD}${INK}
  in vec2 on; in vec4 w; out vec4 o; void main() { float k = smoothstep(on.y + .6 / dpr, on.y - .6 / dpr, abs(on.x)) * w.x * (w.z > 0. ? mix(1. - w.z, 1., w.w) : 1.); if (k < .01) discard; vec3 c = w.y < 0. ? ink : fire(w.y); o = vec4(c * k, k); }`;
