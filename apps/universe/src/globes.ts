/**
 * What Mars, Venus and a planet of another star look like, as real globes: worked out for each point of the ball, so
 * that they hold as the reader turns them and comes close.
 *
 * It goes into the shader for round things after its ink. Kinds 5, 6 and 7 are Mars, Venus and the far planet. `age` is
 * thousands of millions of years before today, and `size` how many pixels the ball's radius takes.
 *
 * On Mars the places are true: the volcanoes, the canyon, the great basins and the dark lands stand where they are.
 * Whether it ever had a northern sea is disputed, so that is only a pale wash inside a broken line.
 * On Venus only the clouds are drawn, since they are all that can be seen. They lean back from the equator as the real
 * ones do. Nobody has seen TRAPPIST-1 e, so its globe is left as an unfinished drawing: how far each part is from the
 * point under its star, and nothing about its land.
 */
export const GLOBES = `
  uniform float age;
  vec3 put(float lon, float lat) { vec2 a = radians(vec2(lon, lat)); return vec3(cos(a.y) * cos(a.x), sin(a.y), -cos(a.y) * sin(a.x)); }
  // how far from a place, in degrees
  float off_(vec3 l, float lon, float lat) { return degrees(2. * asin(min(1., distance(l, put(lon, lat)) * .5))); }
  float blot(vec3 l, float lon, float lat, float r, float rag) { return smoothstep(1.1, .7, off_(l, lon, lat) / r + rag); }
  float stroke_(float d, float w) { float f = fwidth(d); return smoothstep(f * (w + .6), f * max(w - .6, 0.), abs(d)); }
  // the same, where the width of a pixel is worked out: next to the edge of a cell it cannot be measured
  float ring_(float d, float f, float w) { return smoothstep(f * (w + .6), f * max(w - .6, 0.), abs(d)); }
  float along(vec3 l, vec3 a, vec3 b) { vec3 d = b - a; return degrees(distance(l, normalize(a + d * clamp(dot(l - a, d) / dot(d, d), 0., 1.)))); }
  // rings of ink, heavier on the side that is in shadow, and nothing that would bend the hatching
  float craters(vec3 l, float N, float many, vec3 light, float size, out float hollow) {
    vec3 p = l * N, k = floor(p), s = k + .5 + (vec3(hash(k), hash(k + 4.), hash(k + 8.)) - .5) * .4; hollow = 0.;
    if (hash(k + 15.) > many) return 0.;
    float r = .1 + .28 * pow(hash(k + 2.), 2.), big = size * r / N, side = dot(normalize(p - s), light), d = distance(p, s) / r + .1 * (noise(p * 6. / r * .3) - .5);
    hollow = smoothstep(1., .75, d) * smoothstep(-.2, .8, side); float f = 1. / max(big * dpr, .5), w = clamp(big * .05, .5, 1.5) * (.35 + .9 * smoothstep(-.3, .7, side));
    return (ring_(d - 1., f, w) * mix(.3, 1., smoothstep(-.4, .5, side)) + .4 * ring_(d - .78, f, .5) * smoothstep(.2, .7, side) * smoothstep(9., 18., big)) * smoothstep(2.5, 7., big);
  }
  // a volcano: a wide low cone with a hollow at the top, and the runs of old lava down its sides
  void cone(vec3 l, float lon, float lat, float r, vec3 light, float size, inout float bump, inout float line) {
    float d = off_(l, lon, lat) / r; if (r < .2 || d > 1.6) return;
    vec3 top = put(lon, lat), way = normalize(l - top), east = normalize(cross(vec3(0., 1., 0.), top)), north = cross(top, east);
    float turn_ = atan(dot(way, north), dot(way, east)), rag = .34 * (fbm(l * 21.) - .5) + .1 * (noise(l * 60.) - .5), side = -dot(way, light), seen = smoothstep(2., 7., size * radians(r));
    bump += .16 * side * smoothstep(1.05, .8, d + rag) * smoothstep(.2, .35, d);
    float run = stroke_(abs(fract(turn_ * 5.4113 + rag * .8) - .5) - .25, .55) * step(.36 + .3 * hash(vec3(floor(turn_ * 10.8226 + rag * 1.6), lon, 1.)), d) * step(d + rag, .92) * smoothstep(22., 50., size * radians(r));
    line = max(line, seen * max(max(stroke_(d + rag - 1., .5 + .9 * smoothstep(-.3, .8, side)) * mix(.35, .95, smoothstep(-.5, .5, side)), stroke_(d - .17 + rag * .12, .8)), run * mix(.25, .8, smoothstep(-.4, .6, side))));
  }
  void mars(vec3 l, vec3 light, float size, inout vec3 c, inout float bump, inout float line, inout float glow) {
    float g = fbm(l * 4.), rag = (g - .5) * 2.1 + (fbm(l * 17.) - .5) * .7, lat = degrees(asin(clamp(l.y, -1., 1.)));
    vec3 sand = mix(ochre, hot, .34), dust = mix(sand, paper, .42), rock = mix(mix(sand, deep, .35), ink, .34);
    if (dark > .5) { dust = mix(sand, core, .22); rock = mix(sand, paper, .5); }
    c = mix(sand, dust, smoothstep(.35, .7, fbm(l * 2.1 + 5.)));
    // the south is high and old, the north low and smooth
    float north = lat - 6. - 22. * (fbm(l * 1.4 + 2.) - .5) * 2.; float old = smoothstep(6., -10., north);
    float shade = max(blot(l, 69., 9., 11., rag), blot(l, 72., -2., 7., rag)); shade = max(shade, blot(l, 330., 46., 20., rag)); shade = max(shade, blot(l, 0., -4., 8., rag)); shade = max(shade, blot(l, 25., -10., 13., rag));
    shade = max(shade, blot(l, 325., -27., 22., rag)); shade = max(shade, blot(l, 130., -20., 17., rag)); shade = max(shade, blot(l, 155., -28., 18., rag)); shade = max(shade, blot(l, 200., -32., 20., rag)); shade = max(shade, blot(l, 270., -26., 7., rag)); shade = max(shade, blot(l, 100., 48., 14., rag));
    c = mix(c, rock, shade * .5 * smoothstep(3.6, 2.6, age));
    float in1, in2, in3; line = craters(l, 3.1, .75 * old, light, size, in1); line = max(line, craters(l, 7.3, .62 * old + .08, light, size, in2)); line = max(line, craters(l, 17., .4 * old + .06, light, size, in3) * .85);
    if (size > 500.) { float in4; line = max(line, craters(l, 43., .3 * old + .08, light, size, in4) * .8); in3 = max(in3, in4); }
    line *= .8; float hollow = max(in1, max(in2, in3)); c = mix(c, rock, hollow * .32); bump = (fbm(l * 5.) - .5) * .3;
    float hit = smoothstep(4.1, 4.05, age), basin = off_(l, 70.5, -42.4) / 19. + rag * .16, argyre = off_(l, 316., -49.7) / 12. + rag * .16;
    float low = max(smoothstep(1., .8, basin), smoothstep(1., .8, argyre)) * hit; c = mix(c, dust, low * .75);
    line = max(line, hit * .5 * max(stroke_(basin - 1., 1.), stroke_(argyre - 1., .8)));
    float wet = smoothstep(4.1, 3.9, age) * smoothstep(3.45, 3.7, age);
    if (wet > 0.) {
      float sea_ = smoothstep(1., 3., north - 9.); c = mix(c, mix(sea, paper, .25), wet * .62 * sea_); bump *= 1. - wet * sea_ * .85;
      float round_ = atan(-l.z, l.x) * 38.; line = max(line, wet * .7 * stroke_(north - 10., 1.1) * step(.42, fract(round_)));
      float v = abs(noise(l * 13. + g * 2.) - .5), river = smoothstep(1.5, .4, v / fwidth(v)) * smoothstep(.42, .55, noise(l * 3.1 + 20.)) * old * smoothstep(50., 120., size);
      c = mix(c, dark > .5 ? sea : mix(sea, ink, .55), wet * river * .8); c = mix(c, sea, wet * low * .4);
    }
    float grown = smoothstep(4., 3.6, age), high = smoothstep(3.7, 2.5, age);
    cone(l, 226.2, 18.65, 5.6 * high, light, size, bump, line); cone(l, 255.9, 11.9, 4. * grown, light, size, bump, line); cone(l, 247., 1.5, 3.4 * grown, light, size, bump, line); cone(l, 239.1, -8.4, 4. * grown, light, size, bump, line); cone(l, 147.2, 25., 3.6 * grown, light, size, bump, line);
    float open = smoothstep(3.8, 3.4, age); if (open > 0.) {
      float d = min(min(along(l, put(265., -6.5), put(283., -8.)), along(l, put(283., -8.), put(300., -12.5))), along(l, put(300., -12.5), put(322., -10.))); d += (fbm(l * 24.) - .5) * 2.6;
      d = min(d, along(l, put(284., -5.5), put(292., -6.)) + (noise(l * 40.) - .5)); float w = (1.2 + 1.5 * noise(l * 7. + 4.)) * open, in_ = smoothstep(w, w * .6, d); c = mix(c, mix(deep, ink, dark > .5 ? .0 : .45), in_ * .75); bump += in_ * .2; line = max(line * (1. - in_), .8 * stroke_(d - w, .8) * smoothstep(40., 90., size));
    }
    float cap = max(lat - 80. + rag * 5., -lat - 85. + rag * 4.); float white = smoothstep(-.6, .6, cap) * smoothstep(3.9, 3., age); c = mix(c, ice, white); bump = mix(bump, 0., white); line *= 1. - white; line = max(line, .6 * stroke_(cap, .9) * smoothstep(3.9, 3., age) * smoothstep(30., 80., size));
  }
  void venus(vec3 l, inout vec3 c, inout float bump, inout float line) {
    float lat = asin(clamp(l.y, -1., 1.)), a = abs(lat), way = atan(-l.z, l.x) - 1.5 * pow(a, 1.25) + sec * .03;
    vec3 r = vec3(cos(way) * cos(lat), 0., sin(way) * cos(lat));
    float big = fbm(r * 1.5 + vec3(0., lat * 1.6, 0.)), fine = fbm(r * 2.6 + vec3(3., lat * 8. + big * 3., 1.)), y = big * .62 + fine * .38;
    vec3 pale = dark > .5 ? mix(core, warm, .35) : mix(warm, paper, .55), dull = dark > .5 ? mix(ochre, core, .3) : mix(ochre, warm, .4);
    c = mix(pale, dull, smoothstep(.38, .66, y)); float polar = smoothstep(.98, 1.2, a + (fine - .5) * .3); c = mix(c, pale, polar * .8);
    // each band is ruled along its length, and the ruling thins out where the cloud is bright
    bump = (y - .5) * .16; float k = degrees(lat) * .9 + (big - .5) * 4.5; line = cut(k, clamp((y - .47) * 1.5, 0., .3), 1.) * .55 * (1. - polar);
  }
  void unseen(vec3 l, inout vec3 c, inout float bump, inout float line) {
    float a = degrees(acos(clamp(l.x, -1., 1.))), day = smoothstep(100., 20., a), turn_ = atan(l.z, l.y);
    c = mix(mix(paper, matter, .42), mix(paper, hot, .5), day); bump = -.12;
    float gap = abs(fract(a / 15. - .5) - .5) * 15., n = floor(a / 15. + .5), f = fwidth(a), dash = step(.45, fract(turn_ * max(2., floor(26. * sin(radians(n * 15.)))) / 6.2831853));
    line = smoothstep(f * 1.6, f * .4, gap) * dash * .55 * step(.5, n) * step(n, 11.5); line = max(line, smoothstep(f * 2., f * .8, abs(a - 90.)) * .85); line = max(line, smoothstep(2.4, 1.6, a) * .9);
  }
  void mercury(vec3 l, vec3 light, float size, inout vec3 c, inout float bump, inout float line) {
    float g = fbm(l * 3.), rag = (g - .5) * 2.; vec3 rock = dark > .5 ? mix(matter, paper, .25) : mix(matter, ink, .16), pale = mix(matter, paper, dark > .5 ? .0 : .5);
    c = mix(pale, rock, smoothstep(.35, .7, g)); bump = (fbm(l * 5.) - .5) * .3;
    float in1, in2, in3; line = craters(l, 3.3, .8, light, size, in1); line = max(line, craters(l, 7.7, .7, light, size, in2)); line = max(line, craters(l, 18., .5, light, size, in3) * .85);
    // lava filled the greatest basin and the plains of the north
    float basin = off_(l, 162.7, 30.5) / 18. + rag * .08, plain_ = max(smoothstep(1., .85, basin), smoothstep(58., 66., degrees(asin(clamp(l.y, -1., 1.))) + rag * 9.)) * smoothstep(3.95, 3.7, age);
    c = mix(c, pale, plain_ * .8); line *= 1. - .75 * plain_; c = mix(c, rock, max(in1, max(in2, in3)) * .35 * (1. - plain_));
    line = max(line, .8 * stroke_(basin - 1., 1.1) * smoothstep(3.95, 3.8, age));
  }
  // the giants have no ground: what is seen is cloud, drawn out along the winds
  float belt(float lat, float a, float b, float soft) { return smoothstep(a - soft, a + soft, lat) * smoothstep(b + soft, b - soft, lat); }
  void giant(int kind, vec3 l, float size, inout vec3 c, inout float bump, inout float line, inout float glow) {
    float lat = degrees(asin(clamp(l.y, -1., 1.))), lon = atan(-l.z, l.x), jet = sin(radians(lat) * 13.) * .02 * sec, turn_ = lon + jet;
    vec3 w = vec3(cos(turn_), 0., sin(turn_)) * cos(radians(lat)); float curl = fbm(w * 5. + vec3(0., lat * .16, 0.)) - .5, fine = fbm(w * 9. + vec3(2., lat * .7 + curl * 5., 1.)) - .5, easy = noise(w * 3. + vec3(0., lat * .06, 4.)) - .5;
    if (kind == 9) {
      float y = lat + curl * 5. + fine * 2.2, b = belt(y, 7., 17., 1.) + .9 * belt(y, -20., -8., 1.) + .55 * belt(y, 24., 29., .9) + .5 * belt(y, -34., -28., 1.) + .4 * belt(y, 36., 41., 1.2) + .35 * belt(y, -45., -40., 1.2), cap = smoothstep(48., 66., abs(lat) + curl * 8.);
      vec3 zone = dark > .5 ? mix(ochre, core, .5) : mix(ochre, paper, .62), dull = dark > .5 ? mix(ochre, deep, .42) : mix(mix(ochre, hot, .5), ink, .1);
      c = mix(zone, dull, clamp(b * (.8 + 1.1 * fine), 0., 1.)); c = mix(c, mix(matter, dull, .35), cap * .7);
      // the great storm has been watched since 1831, and is getting smaller
      float spot = smoothstep(2.3e-7, 1.8e-7, age), wide = mix(17., 10., smoothstep(1.6e-7, 0., age)); vec2 d = vec2(degrees(atan(sin(lon - .1), cos(lon - .1))) * cos(radians(lat)) / wide, (lat + 22.) / 6.2); float q = length(d), in_ = smoothstep(1.02, .94, q) * spot;
      c = mix(c, zone, smoothstep(1.5, 1.15, q) * spot * .8); c = mix(c, dark > .5 ? mix(hot, deep, .2) : mix(hot, deep, .28), in_ * .85);
      bump = b * .1 * (1. - in_); float k = lat * .8 + easy * 4.; line = cut(k, clamp(b * .3 - .04, 0., .3), 1.) * .6 * (1. - smoothstep(1.4, 1.1, q) * spot);
      line = max(line, spot * smoothstep(20., 50., size) * max(stroke_(q - 1., 1.), .55 * stroke_(q - .62 + .1 * curl, .7)));
    } else if (kind == 10) {
      float y = lat + curl * 2.4 + fine * .8, b = .5 + .5 * sin(y * .42 + 1.1 * sin(y * .15)); vec3 pale = dark > .5 ? mix(warm, core, .45) : mix(warm, paper, .5), dull = dark > .5 ? mix(ochre, warm, .5) : mix(ochre, warm, .55);
      c = mix(pale, dull, b * .75); bump = b * .07; line = cut(lat * .7 + easy * 1.5, b * .2, 1.) * .5;
      // six straight winds go round its north pole
      float a = lon * 6. / 6.2831853, six = (90. - lat) / cos((fract(a) - .5) * 1.0471976); line = max(line, stroke_(six - 12.5, .9) * .7 * smoothstep(60., 140., size) * step(60., lat));
    } else {
      bool far = kind == 12; float b = .5 + .5 * sin((lat + curl * 3.) * (far ? .2 : .12) + 1.); vec3 pale = far ? mix(sea, ice, .15) : mix(sea, ice, .5), dull = far ? mix(sea, mind, .5) : mix(sea, ice, .15);
      if (dark > .5) { pale = far ? mix(sea, ink, .22) : mix(sea, ink, .5); dull = far ? mix(sea, mind, .35) : mix(sea, ink, .3); }
      c = mix(pale, dull, b); bump = b * .04; line = cut(lat * .6 + easy * 1.5, b * (far ? .18 : .09), 1.) * .45;
      if (far) { float wisp = smoothstep(.13, .24, fine) * (belt(lat, -48., -24., 6.) + .6 * belt(lat, 22., 36., 5.)); c = mix(c, ice, wisp * .9); line *= 1. - wisp; }
    }
    // while they were gathering they were hot, and shone by themselves
    float young_ = smoothstep(4.44, 4.56, age); c = mix(c, fire(clamp(.35 + curl, 0., 1.)), young_ * .6); glow = max(glow, young_ * .5);
  }
  void globe(int kind, vec3 l, vec3 light, float size, inout vec3 c, inout float bump, inout float line, inout float glow) {
    if (kind == 5) mars(l, light, size, c, bump, line, glow); else if (kind == 6) venus(l, c, bump, line); else if (kind == 8) mercury(l, light, size, c, bump, line); else if (kind > 8) giant(kind, l, size, c, bump, line, glow); else unseen(l, c, bump, line);
    // the first few tens of millions of years, while the ground is still melted
    float heat = kind == 7 || kind > 8 ? 0. : smoothstep(4.42, 4.53, age); if (heat > 0.) {
      float g = fbm(l * 3.1), cell = abs(noise(l * 7. + g * 2.) - .5), crack = smoothstep(.07, .015, cell + .05 * noise(l * 21.)), lava = clamp(max(crack, smoothstep(.62 - .5 * heat, .72 - .4 * heat, g + .1)), 0., 1.) * heat;
      c = mix(c, mix(mix(paper, matter, .8), ochre, .4), heat); c = mix(c, fire(clamp(.25 + .8 * g * heat + .3 * crack, 0., 1.)), lava); bump = mix(bump, (g - .5) * .5, heat); line *= 1. - heat; glow = max(glow, lava * .8);
    }
  }`;
