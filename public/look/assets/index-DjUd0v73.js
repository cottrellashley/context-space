(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var e=365.2425,t=e*86400;1/t,1/t,1/t,60/t,60/t,3600/t,3600/t,1/e,1/e,1/e;var n=`fn air_many(r: f32, mu_sun: f32) -> vec3f {
  return many(vec2f(inset(sun_to(mu_sun), 32.0), inset(sqrt(clamp((r - state.radius) / state.high, 0.0, 1.0)), 32.0))).rgb;
}

/// How gas scatters, by the cosine of the angle.
fn gas_way(c: f32) -> f32 { return 3.0 / (16.0 * PI_AIR) * (1.0 + c * c); }

/// How haze scatters: most of it forward, and a little back.
fn haze_way(c: f32) -> f32 {
  let g = state.haze_forward; let k = 3.0 / (8.0 * PI_AIR) * (1.0 - g * g) / (2.0 + g * g);
  return k * (1.0 + c * c) / pow(max(1.0 + g * g - 2.0 * g * c, 1e-4), 1.5);
}

struct Way { light: vec3f, through: vec3f, depth: f32 }

/// Along a ray, in kilometres. \`r\` and \`mu\` are where it starts, and it is told where the Sun is by its own height
/// (\`mu_sun\`) and by the cosine between ray and Sun. \`far\` can be endless.
fn air_way(r_in: f32, mu_in: f32, mu_sun_in: f32, c: f32, far_in: f32, steps: i32, jitter: f32) -> Way {
  var r = r_in; var mu = mu_in; var mu_sun = mu_sun_in; var start = 0.0;
  let top = air_top(); var out = Way(vec3f(0.0), vec3f(1.0), 0.0);
  let outside = r > top;
  if (outside) {
    let e = air_meet(r, mu, top);
    if (e.x < 0.0 || e.x > far_in) { return out; }
    start = e.x; let q = sqrt(max(r * r + start * start + 2.0 * r * mu * start, 1.0));
    mu_sun = (r * mu_sun + start * c) / q; mu = (r * mu + start) / q; r = top;
  }
  let ground = air_meet(r, mu, state.radius); let leave = air_meet(r, mu, top).y;
  let hits = ground.x > 0.0;
  let far = min(select(leave, ground.x, hits), far_in - start);
  if (far <= 0.0) { return out; }
  let gas = gas_way(c); let haze = haze_way(c);
  // the steps are short where the air is thick: near the eye when the eye is low, and near the ground when it is high
  let low = clamp((r - state.radius) / state.high, 0.0, 1.0);
  let bottom = clamp(-r * mu / far, 0.0, 1.0);                       // where along the way it is lowest
  let split = select(0.0, bottom, low > 0.02);
  var last = 0.0; var weight = 0.0; let h0 = r - state.radius;
  for (var i = 0; i < steps; i++) {
    let x = (f32(i) + 1.0) / f32(steps); let xm = (f32(i) + jitter) / f32(steps);
    let next = far * air_spread(x, split); let t = far * air_spread(xm, split); let dt = next - last; last = next;
    let rr = r * r + t * t + 2.0 * r * mu * t; let q = sqrt(rr);
    let height = (h0 * (2.0 * state.radius + h0) + t * t + 2.0 * r * mu * t) / (q + state.radius);
    let ms = (r * mu_sun + t * c) / q; let m = air_mix(height);
    let sun = air_left(q, ms);
    let source = sun * (m.gas * gas + m.haze * haze) + air_many(q, ms) * (m.gas + m.haze);
    let here = exp(-m.lost * dt); let got = out.through * source * (1.0 - here) / max(m.lost, vec3f(1e-9));
    out.light += got; let g = got.g; out.depth += g * (start + t); weight += g; out.through *= here;
  }
  out.depth = select(start, out.depth / weight, weight > 0.0);
  return out;
}

/// Steps that gather around \`split\`, from 0 to 1.
fn air_spread(x: f32, split: f32) -> f32 {
  let a = sqrt(split); let b = sqrt(1.0 - split); let u = x * (a + b) - a;
  return split + sign(u) * u * u;
}
`,r=`// What the air is made of, and how light goes through it. Everything here is in kilometres.
//
// Three things are in it. Gas scatters blue light more than red. Haze, which is dust, salt and droplets, scatters all
// colours forward. Ozone takes some green and red away high up, which is why the sky after sunset is blue and not green.
// The model is Sébastien Hillaire's, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique", 2020.

const PI_AIR = 3.14159265359;

/// How high the air reaches above the ground.
fn air_top() -> f32 { return state.radius + state.high; }

struct Mix {
  gas: vec3f,
  haze: vec3f,
  /// All that a ray loses here.
  lost: vec3f,
}

/// What is in the air at a height.
fn air_mix(height: f32) -> Mix {
  let h = max(height, 0.0);
  let gas = state.gas * exp(-h / state.gas_high);
  let haze = state.haze * exp(-h / state.haze_high);
  let ozone = state.ozone * max(0.0, 1.0 - abs(h - 25.0) / 15.0);
  return Mix(gas, haze * state.haze_white, gas + haze + ozone);
}

/// Where a ray that starts at r from the middle, with cosine mu to straight up, meets a ball. Less than 0 for never.
fn air_meet(r: f32, mu: f32, ball: f32) -> vec2f {
  let d = r * r * (mu * mu - 1.0) + ball * ball;
  if (d < 0.0) { return vec2f(-1.0); }
  let s = sqrt(d);
  return vec2f(-r * mu - s, -r * mu + s);
}

/// The place in the table \`thin\` for a height and a direction. It has more room near the horizon, where it changes fast.
fn thin_uv(r_in: f32, mu: f32) -> vec2f {
  let bottom = state.radius; let top = air_top();
  let r = clamp(r_in, bottom, top);
  let edge = sqrt(top * top - bottom * bottom);
  let rho = sqrt(max(0.0, r * r - bottom * bottom));
  let d = max(0.0, -r * mu + sqrt(max(0.0, r * r * (mu * mu - 1.0) + top * top)));
  let least = top - r; let most = rho + edge;
  return vec2f((d - least) / max(most - least, 1e-4), rho / edge);
}

fn thin_from(uv: vec2f) -> vec2f {
  let bottom = state.radius; let top = air_top();
  let edge = sqrt(top * top - bottom * bottom);
  let rho = edge * uv.y; let r = sqrt(rho * rho + bottom * bottom);
  let least = top - r; let most = rho + edge; let d = least + uv.x * (most - least);
  let mu = select(clamp((edge * edge - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0), 1.0, d < 1e-4);
  return vec2f(r, mu);
}

/// A table is read from the middle of its first point to the middle of its last.
fn inset(x: f32, n: f32) -> f32 { return (clamp(x, 0.0, 1.0) * (n - 1.0) + 0.5) / n; }
fn outset(i: u32, n: f32) -> f32 { return f32(i) / (n - 1.0); }

/// The height of the Sun in the tables. It has more room where the Sun is low.
fn sun_to(mu: f32) -> f32 { return 0.5 + 0.5 * sign(mu) * sqrt(abs(mu)); }
fn sun_from(x: f32) -> f32 { let y = x * 2.0 - 1.0; return sign(y) * y * y; }
`,i=`/// How much of the Sun is above the edge of the ground, from a height. Half of it at the very edge.
fn air_risen(r: f32, mu: f32) -> f32 {
  let edge = -sqrt(max(0.0, 1.0 - pow(state.radius / max(r, state.radius), 2.0)));
  return smoothstep(-0.0047, 0.0047, mu - edge);
}

/// The sunlight that is left at a height, for a Sun with cosine mu to straight up.
fn air_left(r: f32, mu: f32) -> vec3f {
  let uv = thin_uv(r, mu);
  return thin(vec2f(inset(uv.x, 256.0), inset(uv.y, 64.0))).rgb * air_risen(r, mu);
}
`,a={thin:{size:[256,64],format:`rgba16float`,step:!0},many:{size:[32,32],format:`rgba16float`,step:!0},round_sky:{size:[64,16,3],shape:`stack`,format:`rgba16float`,step:!0}},o=[{fills:`thin`,shader:r+`/// How much light is left after the whole way out of the air.
fn fill(at: vec3u) -> vec4f {
  let c = thin_from(vec2f(outset(at.x, 256.0), outset(at.y, 64.0)));
  let far = max(0.0, air_meet(c.x, c.y, air_top()).y);
  var lost = vec3f(0.0);
  const N = 48;
  for (var i = 0; i < N; i++) {
    let t = (f32(i) + 0.5) / f32(N) * far;
    let r = sqrt(c.x * c.x + t * t + 2.0 * c.x * c.y * t);
    lost += air_mix(r - state.radius).lost * far / f32(N);
  }
  return vec4f(exp(-lost), 1.0);
}
`,when:`state`},{fills:`many`,shader:r+i+`/// Light that has been scattered more than once. It is nearly the same in all directions, so one number for each colour
/// is enough at each height, for each height of the Sun.
fn fill(at: vec3u) -> vec4f {
  let mu_sun = sun_from(outset(at.x, 32.0));
  let r = state.radius + 0.01 + pow(outset(at.y, 32.0), 2.0) * (state.high - 0.02);
  let sun = vec3f(sqrt(max(0.0, 1.0 - mu_sun * mu_sun)), 0.0, mu_sun);
  var second = vec3f(0.0); var again = vec3f(0.0);
  const D = 8;
  for (var a = 0; a < D; a++) { for (var b = 0; b < D; b++) {
    let z = 1.0 - 2.0 * (f32(a) + 0.5) / f32(D); let p = 2.0 * PI_AIR * (f32(b) + 0.5) / f32(D); let s = sqrt(1.0 - z * z);
    let w = vec3f(s * cos(p), s * sin(p), z);
    let ground = air_meet(r, w.z, state.radius); let hits = ground.x > 0.0;
    let far = select(air_meet(r, w.z, air_top()).y, ground.x, hits);
    var through = vec3f(1.0); var one = vec3f(0.0); var full = vec3f(0.0);
    const N = 20;
    for (var i = 0; i < N; i++) {
      let dt = far / f32(N); let t = (f32(i) + 0.5) * dt;
      let q = vec3f(0.0, 0.0, r) + w * t; let rq = length(q); let m = air_mix(rq - state.radius);
      let here = exp(-m.lost * dt); let gone = (1.0 - here) / max(m.lost, vec3f(1e-9)); let scat = m.gas + m.haze;
      one += through * scat * air_left(rq, dot(q, sun) / rq) * gone / (4.0 * PI_AIR);
      full += through * scat * gone;
      through *= here;
    }
    if (hits) {
      let q = vec3f(0.0, 0.0, r) + w * far; let up = normalize(q); let m = dot(up, sun);
      one += through * state.ground * max(m, 0.0) * air_left(state.radius, m) / PI_AIR;
    }
    second += one / f32(D * D); again += full / f32(D * D);
  } }
  return vec4f(second / max(vec3f(0.02), 1.0 - again), 1.0);
}
`,when:`state`},{fills:`round_sky`,shader:r+i+n+`/// The light of the whole sky on three small walls: one faces up, one the Sun's side of the horizon, and one the other side.
fn fill(at: vec3u) -> vec4f {
  let mu_sun = sun_from(outset(at.x, 64.0));
  let r = state.radius + 0.002 + pow(outset(at.y, 16.0), 2.0) * (state.high - 0.01);
  let sun = vec3f(sqrt(max(0.0, 1.0 - mu_sun * mu_sun)), 0.0, mu_sun);
  let wall = array(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), vec3f(-1.0, 0.0, 0.0))[at.z];
  var sum = vec3f(0.0);
  const A = 12; const B = 24;
  for (var a = 0; a < A; a++) { for (var b = 0; b < B; b++) {
    let z = pow((f32(a) + 0.5) / f32(A), 1.5); let dz = 1.5 * pow((f32(a) + 0.5) / f32(A), 0.5) / f32(A);
    let p = 2.0 * PI_AIR * (f32(b) + 0.5) / f32(B); let s = sqrt(1.0 - z * z); let w = vec3f(s * cos(p), s * sin(p), z);
    let face = max(dot(w, wall), 0.0);
    if (face > 0.0) { sum += air_way(r, w.z, mu_sun, dot(w, sun), 1e9, 14, 0.5).light * face * dz * 2.0 * PI_AIR / f32(B); }
  } }
  return vec4f(sum, 1.0);
}
`,when:`state`}],s=r+i+n+`// The light through the air of a globe. All places are in the globe's own space, where 1 is its radius. Light is told as
// everywhere: what comes back from white chalk in today's sunlight is 1.

/// How much of the sunlight reaches a point, 0 to 1 for each colour.
fn air_sun(p: vec3f, toward_sun: vec3f) -> vec3f {
  let r = length(p); return air_left(r * state.radius, dot(p, toward_sun) / r);
}

/// The light of the sky, and of the ground lit by it, that falls on a surface facing n.
fn air_sky(p: vec3f, n: vec3f, toward_sun: vec3f) -> vec3f {
  let r = length(p); let up = p / r; let mu = dot(up, toward_sun);
  let uv = vec2f(inset(sun_to(mu), 64.0), inset(sqrt(clamp((r - 1.0) * state.radius / state.high, 0.0, 1.0)), 16.0));
  let above = round_sky(uv, 0).rgb; let front = round_sky(uv, 1).rgb; let back = round_sky(uv, 2).rgb;
  let level = toward_sun - up * mu; let size = length(level); let side = select(vec3f(0.0), level / size, size > 1e-4);
  let u = dot(n, up); let s = dot(n, side); let rest = max(0.0, 1.0 - u * u - s * s);
  let below = state.ground * (above + max(mu, 0.0) * air_left(r * state.radius, mu));
  // a wall sees half sky and half ground
  let walls = select(back, front, s > 0.0) * s * s + 0.5 * (front + back) * rest + 0.5 * below * (1.0 - u * u);
  return walls + select(below, above, u > 0.0) * u * u;
}

/// What the air adds and takes between a point and \`far\`. An endless far gives the sky itself.
fn air_between(origin: vec3f, toward: vec3f, far: f32, toward_sun: vec3f) -> Glow {
  return air_look(origin, toward, far, toward_sun, 24, 0.5);
}

/// The same, with a say in how many steps it takes and where they start.
fn air_look(origin: vec3f, toward: vec3f, far: f32, toward_sun: vec3f, steps: i32, jitter: f32) -> Glow {
  let r = length(origin); let up = origin / r;
  let w = air_way(r * state.radius, dot(up, toward), dot(up, toward_sun), dot(toward, toward_sun), min(far, 1e6) * state.radius, steps, jitter);
  return Glow(w.light * PI_AIR, w.through, w.depth / state.radius);
}
`,c={radius:`f32`,high:`f32`,gas_high:`f32`,haze_high:`f32`,haze_white:`f32`,haze_forward:`f32`,gas:`vec3f`,haze:`vec3f`,ozone:`vec3f`,ground:`vec3f`},l=(e,t)=>({radius:t/1e3,high:100,gas_high:8,haze_high:1.2,haze_white:.92,haze_forward:.78,gas:[.005802*e.air,.013558*e.air,.0331*e.air],haze:[.0042*e.haze,.00435*e.haze,.0046*e.haze],ozone:[65e-5*e.ozone,.001881*e.ozone,85e-6*e.ozone],ground:[.07,.075,.08]}),u=`// What the ground is made of. The satellite says what colour a place is, ten metres at a time. Everything finer grows
// here from the lie of the land: bare rock where it is steep, earth and stones where it is not.

struct Rough { slope: vec3f, high: f32 }

/// Bumps of all sizes from \`size\` down to what a pixel can show, each \`keep\` times as high as the one before. Each size is
/// turned against the last, so that no grain runs one way.
fn grain(p: vec3f, size: f32, keep: f32, step: f32, count: i32) -> Rough {
  var turns = mat3x3f(1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0); let q = p / size; var s = size; var a = 1.0; var o = Rough(vec3f(0.0), 0.0);
  for (var i = 0; i < count; i++) {
    let much = seen_at(s, step); if (much <= 0.0) { break; }
    let b = bumps(turns * q + f32(i) * vec3f(17.3, 5.1, 11.9), FAR_ROUND); o.slope += (b.xyz * turns) * (s / size) * a * much; o.high += b.w * a * much;
    turns = TWIST * turns; s *= 0.5; a *= keep;
  }
  return o;
}

fn ground(at: Ground, q: vec2f, dx: vec2f, dy: vec2f) -> Surface {
  let land = land_at(q, dx, dy);
  var n = turn(q, land.slope);
  let flat = dot(n, at.up);
  let p = at.metres;
  // built ground: pale dust and roofs, only once it is there
  let modern = eased(1850.0, 2000.0, now.year);
  var colour = mix(land.colour, vec3f(0.36, 0.33, 0.29), land.built * 0.7 * modern);
  var open = land.open; var rough = 0.92;
  let near = eased(900.0, 60.0, at.step * 1800.0);
  // the green of the picture is the shrubs, which stand there by themselves. Under them is earth and dead leaves
  colour = mix(colour, vec3f(0.150, 0.112, 0.078), clamp(land.green * 1.7, 0.0, 0.92) * eased(700.0, 300.0, at.step * 1800.0));
  if (near > 0.0 && at.height > -30.0) {
    let wide = grain(p, 7.0, 0.62, at.step, 4);
    let steep = eased(0.90, 0.62, flat + wide.high * 0.16) ;
    let shore = eased(5.0, 1.2, at.height + wide.high * 2.0);
    let rock = clamp(max(steep, shore) * (1.0 - 0.75 * land.green), 0.0, 1.0);
    // rock: beds that lean, broken across, with a rough face
    let bed = dot(p, normalize(vec3f(0.18, 0.32, 1.0)));
    let fine = grain(p * vec3f(1.0, 1.0, 1.7), 1.3, 0.66, at.step, 8);
    let beds = bumps(vec3f(bed * 2.3 + wide.high * 0.6, p.x * 0.06, p.y * 0.06), FAR_ROUND);
    let split = cells(p * vec3f(0.55, 0.55, 1.1) + fine.slope * 0.05); let crack = eased(0.09, 0.0, split.next - split.near) * seen_at(0.5, at.step) * eased(-0.1, 0.35, wide.high + fine.high * 0.5);
    let stony = cells(p * 5.5 + wide.slope * 0.4); let stones = eased(0.40, 0.24, stony.near / (0.35 + stony.own.z)) * seen_at(0.18, at.step) * eased(0.55, 0.9, stony.own.x) * eased(-0.05, 0.4, wide.high + 0.1);
    let small = grain(p, 0.35, 0.6, at.step, 6);
    // gravel, and the grit between it
    let grit = cells(p * 21.0 + small.slope * 0.2); let gravel = eased(0.46, 0.20, grit.near / (0.45 + 0.8 * grit.own.y)) * seen_at(0.05, at.step) * eased(0.25, 0.75, grit.own.x + 0.5 * wide.high);
    // colours turn round the one that the satellite saw
    let warm = vec3f(1.16, 0.99, 0.78); let cool = vec3f(0.95, 1.0, 1.04);
    var of_rock = colour * mix(warm, cool, eased(-0.25, 0.35, beds.w + wide.high * 0.5)) * (1.12 + 0.5 * fine.high + 0.25 * beds.w) * (1.0 - 0.55 * crack);
    of_rock = mix(of_rock, of_rock * vec3f(0.50, 0.46, 0.40), eased(2.2, 0.4, at.height + wide.high) );            // wet and dark by the water
    var of_earth = colour * (1.0 + 0.35 * small.high + 0.2 * wide.high) * mix(vec3f(1.0), vec3f(1.12, 1.0, 0.86), 0.5 + wide.high);
    of_earth = mix(of_earth, vec3f(0.42, 0.38, 0.32) * (0.75 + 0.5 * stony.own.y), stones * 0.8);
    of_earth *= mix(1.0, mix(0.62, 1.55, grit.own.z), gravel * 0.8);
    colour = mix(colour, mix(of_earth, of_rock, rock), near);
    let bend = mix(small.slope * 0.20 + stony.toward * stones * 1.6 + grit.toward * gravel * 1.1, fine.slope * 0.55 + vec3f(0.0, 0.0, 1.0) * beds.x * 0.25 + (split.toward) * crack * 0.8, rock) * near;
    n = normalize(n - (bend - at.up * dot(bend, at.up)) );
    open *= mix(1.0, mix(clamp(0.92 + 0.45 * small.high, 0.4, 1.0), clamp(0.9 + 0.55 * fine.high, 0.35, 1.0) * (1.0 - 0.6 * crack), rock), near);
    rough = mix(0.95, mix(0.82, 0.35, eased(1.6, 0.2, at.height + wide.high)), rock * near);
  }
  var s = plain(max(colour, vec3f(0.004)), n); s.rough = rough; s.open = clamp(open, 0.05, 1.0);
  return s;
}
`,d=1e9,f=class{grade;corners=[];threes=[];rows=[];stone=-1;middle=[0,0,0];constructor(e=0){this.grade=e}get stones(){return this.stone+1}begin(e,t){this.stone++,this.middle=e;let n=Math.abs(Math.sin(this.stone*91.345+47.853)*43758.5453)%1,r=t.lay;this.rows.push(...e,n),this.rows.push(t.set,t.gone??d,t.back??d,r?r.until:-1e9),this.rows.push(...r?r.at:[0,0,0],0),this.rows.push(...r?r.roll:[0,0,0],0)}corner(e,t,n=0){let r=Math.hypot(...t)||1,i=this.middle;return this.corners.push(e[0]-i[0],e[1]-i[1],e[2]-i[2],t[0]/r,t[1]/r,t[2]/r,n,this.stone),this.corners.length/8-1}face(e,t,n,r){this.threes.push(e,t,n),r!==void 0&&this.threes.push(e,n,r)}sheet(e,t,n,r,i=0,a=1,o=1){let s=g(p(t,e),p(r,e));if(Math.hypot(...s)<1e-9)return;let c=this.corners.length/8;for(let c=0;c<=o;c++)for(let l=0;l<=a;l++){let u=h(e,t,l/a),d=h(r,n,l/a);this.corner(h(u,d,c/o),s,i)}for(let e=0;e<o;e++)for(let t=0;t<a;t++){let n=c+e*(a+1)+t;this.face(n,n+1,n+a+2,n+a+1)}}block(e,t,n=0,r=.008,i=.45){let[a,o]=[e,t];this.grade>0&&(i=this.grade>1?1e9:i*2);let s=this.grade>0?0:Math.min(r,(o[0]-a[0])/3,(o[1]-a[1])/3,(o[2]-a[2])/3),c=[0,1,2].map(e=>Math.max(1,Math.min(6,Math.round((o[e]-a[e])/i)))),l=(e,t,n,r)=>{let i=[0,0,0],[c,l]=[(e+1)%3,(e+2)%3];return i[e]=t?o[e]:a[e],i[c]=n?o[c]-s:a[c]+s,i[l]=r?o[l]-s:a[l]+s,i};for(let e=0;e<3;e++){let[t,r]=[(e+1)%3,(e+2)%3];if(this.sheet(l(e,!0,0,0),l(e,!0,1,0),l(e,!0,1,1),l(e,!0,0,1),n,c[t],c[r]),this.sheet(l(e,!1,0,0),l(e,!1,0,1),l(e,!1,1,1),l(e,!1,1,0),n,c[r],c[t]),!(this.grade>0))for(let i of[0,1])for(let l of[0,1]){let u=(n,c)=>{let u=[0,0,0];return u[e]=c?o[e]-s:a[e]+s,u[t]=n===0?i?o[t]:a[t]:i?o[t]-s:a[t]+s,u[r]=n===0?l?o[r]-s:a[r]+s:l?o[r]:a[r],u};i===l?this.sheet(u(0,0),u(0,1),u(1,1),u(1,0),n,c[e],1):this.sheet(u(1,0),u(1,1),u(0,1),u(0,0),n,c[e],1)}}}drawn(e,t,n,r,i,a=0,o=!0,s=.6){let c=Math.hypot(...p(n,t)),l=this.grade>1?1:Math.max(1,Math.round(c/s/(this.grade+1))),u=(e,t)=>[e[0]+r[0]*t[0]+i[0]*t[1],e[1]+r[1]*t[0]+i[1]*t[1],e[2]+r[2]*t[0]+i[2]*t[1]],d=e.length,f=e=>typeof a==`number`?a:a[e]??0;for(let r=0;r<d;r++){let[i,a]=[e[r],e[(r+1)%d]];this.sheet(u(t,i),u(t,a),u(n,a),u(n,i),f(r),1,l)}if(!o)return;let h=[0,0];for(let t of e)h[0]+=t[0]/d,h[1]+=t[1]/d;let g=p(n,t),_=this.corner(u(n,h),g),v=this.corner(u(t,h),m(g,-1)),[y,b]=[this.corners.length/8,this.corners.length/8+d];for(let t of e)this.corner(u(n,t),g);for(let n of e)this.corner(u(t,n),m(g,-1));for(let e=0;e<d;e++)this.face(_,y+e,y+(e+1)%d),this.face(v,b+(e+1)%d,b+e)}turned(e,t,n=48,r=0){if(!(this.grade>1&&t.every(([e])=>e<.08))){this.grade>0&&(n=Math.min(n,this.grade>1?12:24));for(let i=0;i+1<t.length;i++){let[a,o]=t[i],[s,c]=t[i+1],l=this.corners.length/8;for(let t=0;t<=n;t++){let i=t/n*2*Math.PI,[l,u]=[Math.cos(i),Math.sin(i)],d=[l*(c-o),u*(c-o),a-s];this.corner([e[0]+l*a,e[1]+u*a,e[2]+o],d,r),this.corner([e[0]+l*s,e[1]+u*s,e[2]+c],d,r)}for(let e=0;e<n;e++){let t=l+e*2;this.face(t,t+2,t+3,t+1)}}}}fluted(e,t,n,r,i=!0,a=6){this.grade>0&&(a=this.grade>1?1:2),this.grade>1&&(t=[t[0],t.at(-1)]);let o=2*Math.PI/n,s=(e,t,n)=>{let[i,a]=[t,t+o],s=Math.cos(i)+(Math.cos(a)-Math.cos(i))*n,c=Math.sin(i)+(Math.sin(a)-Math.sin(i))*n,l=t+o/2,u=r*4*n*(1-n);return[(s-Math.cos(l)*u)*e,(c-Math.sin(l)*u)*e]};for(let r=0;r<n;r++){let n=r*o,i=this.corners.length/8;for(let[r,[i,o]]of t.entries())for(let c=0;c<=a;c++){let l=c/a,[u,d]=s(i,n,l),[f,p]=s(i,n,Math.max(0,l-.02)),[m,h]=s(i,n,Math.min(1,l+.02)),[g,_]=[t[Math.max(0,r-1)],t[Math.min(t.length-1,r+1)]],v=(g[0]-_[0])/Math.max(_[1]-g[1],1e-6),[y,b]=[m-f,h-p],x=Math.hypot(y,b);this.corner([e[0]+u,e[1]+d,e[2]+o],[b/x,-y/x,Math.max(-1,Math.min(1,v))])}for(let e=0;e+1<t.length;e++)for(let t=0;t<a;t++){let n=i+e*(a+1)+t;this.face(n,n+1,n+a+2,n+a+1)}}if(i)for(let[r,i]of[[t[0],-1],[t.at(-1),1]]){let t=this.corner([e[0],e[1],e[2]+r[1]],[0,0,i]),a=this.corners.length/8,c=n*3;for(let t=0;t<c;t++){let[n,a]=s(r[0],Math.floor(t/3)*o,t%3/3);this.corner([e[0]+n,e[1]+a,e[2]+r[1]],[0,0,i])}for(let e=0;e<c;e++)i>0?this.face(t,a+e,a+(e+1)%c):this.face(t,a+(e+1)%c,a+e)}}},p=(e,t)=>[e[0]-t[0],e[1]-t[1],e[2]-t[2]],m=(e,t)=>[e[0]*t,e[1]*t,e[2]*t],h=(e,t,n)=>[e[0]+(t[0]-e[0])*n,e[1]+(t[1]-e[1])*n,e[2]+(t[2]-e[2])*n],g=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],_=[31.15,13.48],v=2.522,y=[.36,.36,.38],b=.355,x=.518,S=.481,C=8.024000000000001,w=_[0]/2-.56,T=_[1]/2-.56,E=(e,t)=>{let n=(e-3)*v,r=(2*t-n)/2,i=[-t];for(let n=0;n<e-2;n++)i.push(-t+r+n*v);return[...i,t]},D=E(13,w),ee=E(6,T),O=(e,t,n,r)=>{let i=[t[1],-t[0],0];return{name:e,out:t,along:i,from:n,half:r.at(-1),at:r,put:(e,r,a)=>[t[0]*(n+r)+i[0]*e,t[1]*(n+r)+i[1]*e,a]}},te=[O(`south`,[0,-1,0],T,D),O(`north`,[0,1,0],T,D),O(`east`,[1,0,0],w,ee),O(`west`,[-1,0,0],w,ee)],k=(...e)=>{let t=0x811c9dc5;for(let n of e)t=Math.imul(t^Math.round(n*1e3),16777619);return t^=t>>>13,(((t=Math.imul(t,0x5bd1e995))^t>>>15)>>>0)/4294967296},A={base:-443.9,floor:-443.55,column:-443.3,wall:-443.1,beam:-442.2,frieze:-441.9,eaves:-441.6,gable:-441.35,tile:-441};function j(e,t){if(e===`south`&&t>=2&&t<=10)return{};if(e===`north`){if(t===3)return{};if(t===4||t===5)return{gone:1825.1,back:1958,until:1958};if(t===6||t===7)return{gone:t===7?1690:1759.5,back:1958,until:1958};if(t===2)return{gone:1640,back:1958,until:1958}}return{gone:900+640*k(t,e.length),until:1650}}var ne=(e,t)=>e===`south`&&t>=2&&t<=9||e===`north`&&t>=3&&t<=6,re={north:-3.7,south:-1.35,east:-1.9,west:-3.1};function M(e,t,n,r,i,a){let o=5.534,s=k(t[0],t[1]),c=A.column+.7*s,l=0,u=e=>.5215+e/o*-.12649999999999995,d=r===`porch`?-.2:re[r],f=.3*(k(t[0],3)-.5),p=(e,r,a)=>{let o=1.3+e*1.02+.35*k(r,t[0],t[1]);return{at:[t[0]+n[0]*o+n[1]*o*f,t[1]+n[1]*o-n[0]*o*f,d+a*.92],roll:[n[1]*-1.5708,n[0]*1.5708,(k(r,t[1])-.5)*.9],until:i.until??1650}};for(let n=0;n<9;n++){let r=o/9*(1+.16*(k(n,t[0],t[1])-.5)),s=n===8?o:l+r,[d,f]=[u(l),u(s)],m=a!==void 0&&s<a,h={set:c+n*.03};i.gone!==void 0&&!m&&(h.gone=i.gone+.002*(9-n)),i.back!==void 0&&(h.back=i.back+n*.05),h.gone&&(h.lay=p((l+s)/2,n,d)),e.begin([t[0],t[1],(l+s)/2],h);let g=.006;e.fluted([t[0],t[1],0],[[d-g,l],[d,l+g],[d+(f-d)*.33,l+(s-l)*.33],[d+(f-d)*.67,l+(s-l)*.67],[f,s-g],[f-g,s]],16,.072),l=s}let m={set:c+.27};i.gone!==void 0&&!(a!==void 0&&6.024<a)&&(m.gone=i.gone),i.back!==void 0&&(m.back=i.back+.6),m.gone&&(m.lay=p(5.734,99,.5)),e.begin([t[0],t[1],5.779],m),e.fluted([t[0],t[1],0],[[.389,o],[.395,5.54],[.393,5.609]],16,.072,!1);let h=[[.375,5.609]];for(let e=0;e<4;e++){let[t,n]=[.395+e*.011,5.609+e*.0125];h.push([t+.004,n+.002],[t+.009,n+.0105],[t+.003,n+.0125])}for(let[e,t]of[[0,0],[.3,.27],[.6,.55],[.82,.76],[.94,.88],[1,.95],[.985,1]])h.push([.439+.12899999999999995*e,5.66+.174*t]);e.turned([t[0],t[1],0],h,48),e.block([t[0]-.575,t[1]-.575,5.834],[t[0]+.575,t[1]+.575,6.024],0,.006,.4)}var N=(e,t,n,r,i,a=0,o=.006,s=.6)=>{let[c,l]=[t.put(n[0],r[0],i[0]),t.put(n[1],r[1],i[1])];e.block([Math.min(c[0],l[0]),Math.min(c[1],l[1]),i[0]],[Math.max(c[0],l[0]),Math.max(c[1],l[1]),i[1]],a,o,s)},ie=(e,t,n,r,i,a,o,s)=>{for(let c=0;c<a;c++){let l=t.put(n-o/2+o*(c+.5)/a,r,i);e.turned(l,[[5e-4,-s],[.021,-s],[.017,0]],8)}},ae=(e,t)=>e.name===`north`?12-t:t+1;function oe(e,t){let n=t.name===`north`||t.name===`south`,r=n?t.half+.5:t.half-.5,i=e=>.25*k(e,t.from)+(n?0:.1),a=(e,n,r)=>n+(r-n)*k(e*7.3,t.from,r),o=[6.024,6.86,7.689,C];for(let n=0;n+1<t.at.length;n++){let s=n===0?-r:t.at[n],c=n===t.at.length-2?r:t.at[n+1],l=ae(t,n),u=(s+c)/2,d=ne(t.name,l);for(let n of[0,1]){let r={set:A.beam+i(u)+n*.02},f=d&&n===1&&t.name===`south`&&l!==9;if(!d||f?r.gone=Math.min(a(u,700,1400),...[l,l+1].map(e=>(j(t.name,e).gone??9999)-.01)):t.name===`north`&&l>3&&(r.gone=Math.min(...[l,l+1].map(e=>j(`north`,e).gone??9999))-.01,r.back=1959.2),e.begin(t.put(u,n?.25:-.25,(o[0]+o[1])/2),r),N(e,t,[s,c],n?[.004,.5]:[-.5,-.004],[o[0],o[1]-(n?.076:0)]),n&&N(e,t,[+s,c+0],[.004,.545],[o[1]-.076,o[1]],2,.003,.8),n)for(let n of P(t))n<s||n>=c||(N(e,t,[n-x/2,n+x/2],[.5,.54],[o[1]-.143,o[1]-.076],1,.003),ie(e,t,n,.52,o[1]-.143,6,x,.025))}}let s=P(t);for(let[n,r]of s.entries()){let c={set:A.frieze+i(r),gone:a(r,650,1300)};e.begin(t.put(r,.2,(o[1]+o[2])/2),c);let l=.112,u=x/2,d=[[r-u,.455]],f=x/9;d.push([r-u+f*.75,.5]);for(let e of[-1,1]){let t=r+e*f*1.55;d.push([t-f*.78,.5],[t,.455],[t+f*.78,.5])}d.push([r+u-f*.75,.5],[r+u,.455]);for(let n=0;n+1<d.length;n++){let[r,i]=[d[n],d[n+1]];e.sheet(t.put(i[0],i[1],o[1]),t.put(r[0],r[1],o[1]),t.put(r[0],r[1],o[2]-l),t.put(i[0],i[1],o[2]-l),1,1,2)}for(let n of[-1,1]){let[i,a]=[.455,.1],s=r+n*u;n>0?e.sheet(t.put(s,a,o[1]),t.put(s,i,o[1]),t.put(s,i,o[2]-l),t.put(s,a,o[2]-l),1):e.sheet(t.put(s,i,o[1]),t.put(s,a,o[1]),t.put(s,a,o[2]-l),t.put(s,i,o[2]-l),1)}N(e,t,[r-u-.002,r+u+.002],[.1,.512],[o[2]-l,o[2]],1,.003),N(e,t,[r-u,r+u],[-.5,.1],[o[1],o[2]],0);let p=s[n+1];if(p===void 0)continue;let m=(r+p)/2;e.begin(t.put(m,.2,(o[1]+o[2])/2),{set:A.frieze+i(r)+.02,gone:a(m,650,1300)}),N(e,t,[r+u,p-u],[.1,.425],[o[1],o[2]-.09],0,.002),N(e,t,[r+u,p-u],[.1,.445],[o[2]-.09,o[2]],0,.002),N(e,t,[r+u,p-u],[-.5,.09],[o[1],o[2]],0)}let c=e=>o[2]+.115-(e-.5)*.25,l=.981,u=[[-.5,o[2]],[.48,o[2]],[.525,o[2]+.05],[.53,c(.53)],[.9309999999999999,c(.9309999999999999)],[.9309999999999999,c(l)-.02],[.971,c(l)-.02],[.971,o[3]-.075],[1.006,o[3]-.055],[1.006,o[3]-.02],[.986,o[3]],[-.5,o[3]]],d=[];for(let[e,t]of s.entries())d.push(t),e+1<s.length&&d.push((t+s[e+1])/2);let f=e=>[e[0],e[1],0];for(let r=0;r<d.length;r+=2){let s=r===0?-(t.half+(n?l:.496)):(d[r-1]+d[r])/2,p=r+2>=d.length?t.half+(n?l:.496):(d[r+1]+d[r+2])/2,m={set:A.eaves+i(s),gone:a(s,600,1200)};e.begin(t.put((s+p)/2,.3,(o[2]+o[3])/2),m),e.drawn(u,f(t.put(s,0,0)),f(t.put(p,0,0)),t.out,[0,0,1],[0,0,2,0,2,0,0,0,0,0,0]);for(let n of[d[r],d[r+1]]){if(n===void 0)continue;let[r,i]=[.545,.921],a=x/2,o=e=>c(e)-.05,s=(e,n,r)=>t.put(e,n,r?c(n):o(n));e.sheet(s(n-a,r,!1),s(n-a,i,!1),s(n+a,i,!1),s(n+a,r,!1),1),e.sheet(s(n+a,i,!1),s(n-a,i,!1),s(n-a,i,!0),s(n+a,i,!0),1),e.sheet(s(n-a,i,!1),s(n-a,r,!1),s(n-a,r,!0),s(n-a,i,!0),1),e.sheet(s(n+a,r,!1),s(n+a,i,!1),s(n+a,i,!0),s(n+a,r,!0),1);for(let a of[.17,.5,.83])ie(e,t,n,r+(i-r)*a,o(r+(i-r)*a),6,x,.02)}}}function P(e){let t=e.half+.5-x/2,n=[-t,...e.at.slice(1,-1),t];return n.flatMap((e,t)=>t+1<n.length?[e,(e+n[t+1])/2]:[e])}var F={turn:104.7,long:20.9,wide:11.1};function se(e=0){let t=new f(e);{let e=t,n=(e,t)=>{let n=Math.round(2*e/t);return Array.from({length:n},(t,r)=>[-e+2*e*r/n,-e+2*e*(r+1)/n])},r=(e,t,n)=>e<(t<-5?-7:t>5?-1.5:4.5)+n*1.2-.8*k(e,t)?900+800*k(e,t,n):void 0,i=0;for(let[t,a]of y.entries()){let[o,s]=[_[0]/2+t*b,_[1]/2+t*b],c=t===0?1.18:.72;for(let l of[1,-1]){for(let[u,d]of n(o,v/2)){let n=r((u+d)/2,l*s,t);e.begin([(u+d)/2,l*(s-c/2),i-a/2],{set:A.base+.3-t*.12+.08*k(u,l),...n&&{gone:n}});let o=[l*s,l*(s-c)].sort((e,t)=>e-t);e.block([u+.001,o[0],i-a],[d-.001,o[1],i],0,.007)}for(let[r,u]of n(s-c,v/2)){let n=l<0?900+700*k(r,t):void 0;e.begin([l*(o-c/2),(r+u)/2,i-a/2],{set:A.base+.3-t*.12+.08*k(u,l),...n&&{gone:n}});let s=[l*o,l*(o-c)].sort((e,t)=>e-t);e.block([s[0],r+.001,i-a],[s[1],u-.001,i],0,.007)}}i-=a}let[a,o]=[_[0]/2-1.18,_[1]/2-1.18];for(let[t,r]of n(a,1.02))for(let[i,a]of n(o,1)){let[n,o]=[(t+r)/2,(i+a)/2],s=n<(Math.abs(o)<3.4?6:1)-2.5*k(t,i,3)?850+700*k(t,i):void 0;e.begin([n,o,-.12],{set:A.floor+.2*k(t,i,1),...s&&{gone:s}}),e.block([t+.001,i+.001,-.26],[r-.001,a-.001,0],0,.004,1.1)}let[s,c]=[_[0]/2+2*b+.12,_[1]/2+2*b+.12];for(let t=0;t<7;t++){let[r,i]=[-1.1-(t+1)*.43,-1.1-t*.43];for(let a of[1,-1]){for(let[o,l]of n(s,1.24)){let n=t%2*(l-o)/2;e.begin([(o+l)/2+n,a*(c-.4),(r+i)/2],{set:A.base-.4+t*-.02});let u=[a*(c-.05*k(o,t,a)),a*(c-.8)].sort((e,t)=>e-t);e.block([Math.max(o+n,-s)+.004,u[0],r+.003],[Math.min(l+n,s)-.004,u[1],i],3,.02)}for(let[o,l]of n(c-.8,1.24)){e.begin([a*(s-.4),(o+l)/2,(r+i)/2],{set:A.base-.4+t*-.02});let n=[a*(s-.05*k(l,t,a)),a*(s-.8)].sort((e,t)=>e-t);e.block([n[0],o+.004,r+.003],[n[1],l-.004,i],3,.02)}}}e.begin([0,0,-1.3],{set:A.base-.3}),e.sheet([-s+.5,-c+.5,-1.13],[s-.5,-c+.5,-1.13],[s-.5,c-.5,-1.13],[-s+.5,c-.5,-1.13],4,60,26);let[l,u]=[20.4,10.6];for(let[t,r]of n(l,1.3))for(let[i,a]of n(u,.95)){let[n,o]=[(t+r)/2,(i+a)/2];if(Math.abs(n)<s-.3&&Math.abs(o)<c-.3)continue;let l=o<-8&&n>-8&&k(t,i)>.45;e.begin([n,o,-1.2],{set:A.base-.1+.1*k(t,i),...!l&&{gone:700+900*k(t,i,2)}}),e.block([t+.004,i+.004,-1.32],[r-.004,a-.004,-1.105-.012*k(t,i,5)],3,.015,1.4)}for(let t=0;t<9;t++){let[r,i]=[-1.32-(t+1)*.42,-1.32-t*.42],a=(n,a,o)=>{let s=i>-3-.5*k(o,t)?800+800*k(n[0],n[1],t):void 0;e.begin([(n[0]+a[0])/2,(n[1]+a[1])/2,(r+i)/2],{set:A.base-.6-.02*t,...s&&{gone:s}}),e.block([n[0],n[1],r+.003],[a[0],a[1],i],3,.022,.7)};for(let[e,r]of n(l,1.2))a([e+.004,u-.62,0],[r-.004,u-.04*k(e,t),0],e),t<6&&a([e+.004,-u+.04*k(e,t),0],[r-.004,-u+.62,0],e);for(let[e,r]of n(u-.62,1.2))a([-l+.04*k(r,t),e+.004,0],[-l+.62,r-.004,0],r),t<6&&a([l-.62,e+.004,0],[l-.04*k(r,t),r-.004,0],r)}}for(let e of te){let n=e.name===`north`||e.name===`south`;for(let[r,i]of e.at.entries()){if(!n&&(r===0||r===e.at.length-1))continue;let a=e.put(i,0,0),o=n?e.name===`north`?13-r:r+1:r,s=e.name===`north`&&o===8;M(t,[a[0],a[1]],e.out,e.name,s?{gone:1500,until:1650}:j(e.name,o),s?1.5:void 0)}oe(t,e)}return function(e){let[t,n]=[3.22,4],[r,i]=[D[10],D[2]],a=[.9,...Array.from({length:14},()=>.4137)],o=(t,n,r,i)=>{let a=[(t[0]+n[0])/2,(t[1]+n[1])/2,(t[2]+n[2])/2],o={set:A.wall+r*.055+.03*k(a[0],a[1])};i||(o.gone=1550-40*r-220*k(a[0],a[1],r)),e.begin(a,o),e.block(t,n,0,.005,.7)},s=0;for(let[e,c]of a.entries()){let a=Math.min(s+c,6.694),[l,u]=[i+.92,r-.92],d=Math.round((u-l)/1.26);for(let c of[1,-1]){let f=[c>0?t:-n,c>0?n:-t];o([u+.001,f[0]-.02,s+.001],[r,f[1]+.02,a],e,c>0||e<14),o([i,f[0]-.02,s+.001],[l-.001,f[1]+.02,a],e,!1);for(let t=0;t<d+e%2;t++){let n=e%2?.5:0,r=Math.max(l,l+(t-n)*(u-l)/d),i=Math.min(u,l+(t+1-n)*(u-l)/d);o([r+.001,f[0],s+.001],[i-.001,f[1],a],e,c<0&&e===0&&r>-3)}}for(let[n,r]of[[5.9,!0],[-6.3,!1]])for(let i of[1,-1])for(let c=0;c<3;c++){let l=i*(c*t/3),u=i*((c+1)*t/3);if(r&&c===0&&s<4.7){let t=i*1.15;Math.abs(u)>1.15&&o([n-.4,Math.min(t,u),s+.001],[n+.4,Math.max(t,u),a],e,!1);continue}let[d,f]=[r&&s<4.7&&Math.abs(l)<1.15?i*1.15:l,u].sort((e,t)=>e-t);o([n-.4,d+.001,s+.001],[n+.4,f-.001,a],e,!1)}s=a}for(let[t,n]of[[r,1],[i,-1]]){for(let r of[1,-1]){let i=n>0&&r>0?{}:n>0?{gone:1826.3,until:1826.8}:{gone:1200+200*k(r,9),until:1600};M(e,[t,r*1.27],[n,0,0],`porch`,i)}let r=[-T+.5,-3.6,-1.27,1.27,3.6,T-.5];for(let i=0;i+1<r.length;i++){let a=n>0&&r[i]>=1.27;e.begin([t,(r[i]+r[i+1])/2,6.442],{set:A.beam+.15+.01*i,...!a&&{gone:n>0?1300+200*k(i,4):900+250*k(i,4)}}),e.block([t-.42,r[i]+.002,6.025],[t+.42,r[i+1]-.002,6.86],0,.006),e.begin([t,(r[i]+r[i+1])/2,7.274500000000001],{set:A.frieze+.15+.01*i,gone:700+300*k(i,6)}),e.block([t-.36,r[i]+.002,6.86+.001],[t+.36,r[i+1]-.002,7.689],0,.006)}}let c=7.689-.02;for(let t of[1,-1])for(let n=0;n<24;n++){let r=-w+.6+n*(2*w-1.2)/23;e.begin([r,t*4.8,c],{set:A.eaves+.1+.005*n,gone:560+300*k(n,t)}),e.block([r-.19,t>0?3.9:-T+.48,7.329000000000001],[r+.19,t>0?T-.48:-3.9,c],0,.006,1),e.block([r-.62,t>0?3.9:-T+.48,c],[r+.62,t>0?T-.48:-3.9,7.769],1,.004,1)}}(t),function(e){let t=T+.5+S,n=e=>(t-Math.abs(e))/4;for(let r of[1,-1]){let i=r*(w+.5-.06),a=[-5.9,-4.6,-3.2,-1.9,-.65,.65,1.9,3.2,4.6,5.9];for(let t=0;t+1<a.length;t++){let[o,s]=[a[t],a[t+1]];e.begin([i,(o+s)/2,8.524000000000001],{set:A.gable+.1*k(t,r),gone:560+400*k(t,r,2)});let c=[[o,C],[s,C],[s,C+n(s)]];o<0&&s>0&&c.push([0,C+n(0)]),c.push([o,C+n(o)]);let l=i-r*.45;if(r>0)e.drawn(c,[l,0,0],[i,0,0],[0,1,0],[0,0,1],2);else{let t=c.map(([e,t])=>[-e,t]).reverse();e.drawn(t,[l,0,0],[i,0,0],[0,-1,0],[0,0,1],2)}}let o=w+.5+S;for(let i of[1,-1])for(let a=0;a<6;a++){let[s,c]=[t*(1-a/6),t*(1-(a+1)/6)];e.begin([r*(o-.3),i*(s+c)/2,C+n((s+c)/2)],{set:A.gable+.15+.02*a,gone:540+300*k(a,r,i)});let l=Math.sqrt(17)/4,u=[[w+.5-.06,0],[o-.05,-0],[o-.05,-.025],[o-.01,-.025],[o-.01,.13],[o+.025,.15],[o+.03,.2],[o+.045,.24],[o+.075,.3],[o+.075,.42],[o+.045,.435],[o+.02,.24],[w+.5-.06,.24]].map(([e,t])=>[e,t*l]),[d,f]=[[0,i*s,C+n(s)],[0,i*c,C+n(c)]],p=[0,0,0,2,0,1,0,0,0,0,0,0,0];r*i>0?e.drawn(u,d,f,[r,0,0],[0,0,1],p):e.drawn(u,f,d,[r,0,0],[0,0,1],p)}}}(t),function(e){let t=T+.5+S,n=w+.5+S-.02,r=Math.round(2*n/.6725),i=2*n/r;for(let a of[1,-1]){let o=(e,n,r)=>{let i=4/Math.sqrt(17);return[e,a*(t+.03-n*i),8.044+i/4*n+r]},s=(t+.03)*Math.sqrt(17)/4,c=s/8,l=(t,n,r,i)=>a>0?e.sheet(n,t,i,r):e.sheet(t,n,r,i);for(let t=0;t<8;t++)for(let u=0;u<r;u++){let r=-n+u*i,d=A.tile+t/8*.5+.1*k(u,a)+2e-4*u,f=480+260*k(u,t,a)**.6,[p,m]=[t*c,Math.min((t+1)*c+.05,s)];e.begin(o(r+i/2,(p+m)/2,0),{set:d,gone:f});let h=.055;l(o(r,p,h),o(r+i,p,h),o(r+i,m,.02),o(r,m,.02)),l(o(r,p,0),o(r+i,p,0),o(r+i,p,h),o(r,p,h));let g=.105,[_,v]=[.135,.1];if(l(o(r-g,p,h),o(r,p,_),o(r,m,v),o(r-g,m,.02)),l(o(r,p,_),o(r+g,p,h),o(r+g,m,.02),o(r,m,v)),l(o(r-g,p,0),o(r,p,0),o(r,p,_),o(r-g,p,h)),l(o(r,p,0),o(r+g,p,0),o(r+g,p,h),o(r,p,_)),t>0)continue;let y=[[-.1,0],[-.115,.08],[-.09,.17],[-.045,.235],[0,.26],[.045,.235],[.09,.17],[.115,.08],[.1,0]];for(let e=0;e+1<y.length;e++){let[t,n]=[y[e],y[e+1]];l(o(r+t[0],p-.02,0),o(r+n[0],p-.02,0),o(r+n[0],p-.02,n[1]),o(r+t[0],p-.02,t[1])),l(o(r+t[0],p-.02,t[1]),o(r+n[0],p-.02,n[1]),o(r+n[0],p+.04,n[1]),o(r+t[0],p+.04,t[1]))}}}let a=8.044+(t+.03)/4;for(let t=0;t<r;t++){let[r,o]=[-n+t*i,-n+(t+1)*i];e.begin([(r+o)/2,0,a],{set:A.tile+.75+.002*t,gone:500+200*k(t,5)}),e.drawn([[-.2,0],[.2,0],[.17,.1],[0,.17],[-.17,.1]],[r,0,a],[o,0,a],[0,1,0],[0,0,1],0,!0,1)}}(t),{corners:new Float32Array(t.corners),threes:new Uint32Array(t.threes),rows:new Float32Array(t.rows),stones:t.stones}}var ce=`// The wind, as a hand would draw it: a few long thin strokes that grow along their own way and fade from behind, and
// gusts that run over grass and leaves.

/// The way the wind blows over the cape, from a little east of north.
const WIND_WAY = vec2f(-0.259, -0.966);

/// How hard the wind presses here just now, from -1 to 1. It repeats after sixteen seconds.
fn gust(q: vec2f, beat: f32) -> f32 {
  let bent = noise(vec3f(q / 46.0, 2.0)); let t = beat * 6.2831853 / 16.0; let s = dot(q, WIND_WAY);
  return sin(s * 6.2831853 / 62.0 - t * 2.0 + 3.2 * bent) * (0.55 + 0.45 * sin(s * 6.2831853 / 23.0 - t * 5.0 + 5.0 * bent + q.x * 0.05));
}

struct Breath { at: vec3f, much: f32 }

/// A point of a stroke. \`u\` runs from 0 to 1 along it. \`r\` and \`r2\` belong to the stroke alone. Metres from its middle.
fn breath(u: f32, r: vec3f, r2: vec3f, beat: f32) -> Breath {
  let long = mix(34.0, 80.0, r.x); let s = (u - 0.5) * long; let side = vec2f(-WIND_WAY.y, WIND_WAY.x);
  var x = s; var y = 1.6 * sin(u * 7.0 + r.y * 6.28) * r.z; var z = 1.1 * sin(u * 9.0 + r2.x * 6.28) + 0.8 * u;
  // some of them curl over once
  if (r2.y > 0.55) { let c = clamp((u - 0.52) / 0.20, 0.0, 1.0); let wide = mix(1.3, 2.8, r2.z); x += wide * sin(c * 6.2831853) - c * wide * 0.8; z += wide * (1.0 - cos(c * 6.2831853)) * 0.9; }
  // it grows from its start, and its end follows
  let life = fract(beat / 16.0 * select(1.0, 2.0, r.z > 0.5) + r2.x); let head = life * 2.6; let tail = head - 1.0;
  let much = eased(head, head - 0.12, u) * eased(tail, tail + 0.55, u) * eased(0.0, 0.10, u) * eased(1.0, 0.90, u);
  return Breath(vec3f(WIND_WAY * x + side * y, z), much);
}
`,le=`// Chance that is the same every time: the same place always gets the same numbers.
//
// Everything here can be asked for a number of pixels, \`pixel\`: how wide a pixel is, in the same measure as \`p\`. What
// is finer than that is left out, so nothing sparkles while the view moves.

/// Whole numbers, thoroughly mixed (pcg3d: Jarzynski and Olano, 2020).
fn mixed(p: vec3u) -> vec3u {
  var v = p * 1664525u + 1013904223u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v ^= v >> vec3u(16u);
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return v;
}

/// Three numbers from 0 to 1 for a cell of space.
fn random(cell: vec3i) -> vec3f {
  return vec3f(mixed(bitcast<vec3u>(cell)) >> vec3u(8u)) * (1.0 / 16777216.0);
}

/// Three numbers from 0 to 1 for the thing with this number.
fn random_of(i: u32, seed: u32) -> vec3f {
  return vec3f(mixed(vec3u(i, seed, 7919u)) >> vec3u(8u)) * (1.0 / 16777216.0);
}

fn lean(cell: vec3i, every: vec3i) -> vec3f {
  // whole rounds are taken off, so that the pattern repeats after \`every\` cells
  let c = cell - every * vec3i(floor(vec3f(cell) / vec3f(every)));
  return random(c) * 2.0 - 1.0;
}

/// Soft bumps, one to each 1 of \`p\`. The slope is in xyz, and the height from -1 to 1 in w. Repeats after \`every\`.
fn bumps(p: vec3f, every: vec3i) -> vec4f {
  let cell = vec3i(floor(p));
  let f = p - floor(p);
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  let ga = lean(cell, every);
  let gb = lean(cell + vec3i(1, 0, 0), every);
  let gc = lean(cell + vec3i(0, 1, 0), every);
  let gd = lean(cell + vec3i(1, 1, 0), every);
  let ge = lean(cell + vec3i(0, 0, 1), every);
  let gf = lean(cell + vec3i(1, 0, 1), every);
  let gg = lean(cell + vec3i(0, 1, 1), every);
  let gh = lean(cell + vec3i(1, 1, 1), every);
  let va = dot(ga, f);
  let vb = dot(gb, f - vec3f(1.0, 0.0, 0.0));
  let vc = dot(gc, f - vec3f(0.0, 1.0, 0.0));
  let vd = dot(gd, f - vec3f(1.0, 1.0, 0.0));
  let ve = dot(ge, f - vec3f(0.0, 0.0, 1.0));
  let vf = dot(gf, f - vec3f(1.0, 0.0, 1.0));
  let vg = dot(gg, f - vec3f(0.0, 1.0, 1.0));
  let vh = dot(gh, f - vec3f(1.0, 1.0, 1.0));
  let k1 = vb - va;
  let k2 = vc - va;
  let k3 = ve - va;
  let k4 = va - vb - vc + vd;
  let k5 = va - vc - ve + vg;
  let k6 = va - vb - ve + vf;
  let k7 = -va + vb + vc - vd + ve - vf - vg + vh;
  let height = va + u.x * k1 + u.y * k2 + u.z * k3 + u.x * u.y * k4 + u.y * u.z * k5 + u.z * u.x * k6
    + u.x * u.y * u.z * k7;
  let slope = ga + u.x * (gb - ga) + u.y * (gc - ga) + u.z * (ge - ga) + u.x * u.y * (ga - gb - gc + gd)
    + u.y * u.z * (ga - gc - ge + gg) + u.z * u.x * (ga - gb - ge + gf)
    + u.x * u.y * u.z * (-ga + gb + gc - gd + ge - gf - gg + gh)
    + du * (vec3f(k1, k2, k3) + u.yzx * vec3f(k4, k5, k6) + u.zxy * vec3f(k6, k4, k5) + u.yzx * u.zxy * k7);
  return vec4f(slope, height);
}

const FAR_ROUND: vec3i = vec3i(1048576);

/// Soft bumps, one to each 1 of \`p\`, from -1 to 1 and 0 on average.
fn noise(p: vec3f) -> f32 {
  return bumps(p, FAR_ROUND).w;
}

/// How much of the bumps of this size to show, when a pixel is so wide. 1 when they are large, 0 when they are lost.
fn seen_at(size: f32, pixel: f32) -> f32 {
  return clamp(size / max(pixel, 1e-30) * 0.5 - 0.5, 0.0, 1.0);
}

// each size is turned against the one before it, so that the cells do not line up
const TWIST: mat3x3f = mat3x3f(0.0, 1.6, 1.2, -1.6, 0.72, -0.96, -1.2, -0.96, 1.28);

/// Bumps of every size, each half as high as the one twice as large. Mostly from -0.5 to 0.5, and 0 on average.
fn fbm(p: vec3f, pixel: f32) -> f32 {
  var q = p;
  var w = pixel;
  var high = 0.5;
  var sum = 0.0;
  for (var i = 0; i < 14; i++) {
    let much = seen_at(1.0, w);
    if (much <= 0.0) { break; }
    sum += high * much * noise(q);
    q = TWIST * q + 17.3;
    w *= 2.0;
    high *= 0.5;
  }
  return sum;
}

/// Sharp crests with smooth valleys between them, as mountains have. 0 to about 1.
fn ridges(p: vec3f, pixel: f32) -> f32 {
  var q = p;
  var w = pixel;
  var high = 0.55;
  var last = 1.0;
  var sum = 0.0;
  for (var i = 0; i < 14; i++) {
    let much = seen_at(1.0, w);
    if (much <= 0.0) { break; }
    let r = 1.0 - abs(noise(q)) * 1.7;
    let crest = max(r, 0.0) * max(r, 0.0);
    // there is fine detail on the crests, and little in the valleys
    sum += high * mix(0.35, crest, much) * last;
    last = clamp(crest * 1.6, 0.0, 1.0);
    q = TWIST * q + 11.9;
    w *= 2.0;
    high *= 0.5;
  }
  return sum;
}

struct Cells {
  /// How far it is to the nearest point, and to the second nearest.
  near: f32,
  next: f32,
  /// The way to the nearest point.
  toward: vec3f,
  /// Three numbers that belong to the nearest point.
  own: vec3f,
}

/// Points strewn through space, one to each 1 of \`p\`. For pebbles, cracks, craters, foam and stars.
fn cells(p: vec3f) -> Cells {
  let at = floor(p);
  let f = p - at;
  var found = Cells(9.0, 9.0, vec3f(0.0), vec3f(0.0));
  for (var z = -1; z <= 1; z++) {
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        let step = vec3i(x, y, z);
        let own = random(vec3i(at) + step);
        let toward = vec3f(step) + own - f;
        let d = dot(toward, toward);
        if (d < found.near) {
          found.next = found.near;
          found.near = d;
          found.toward = toward;
          found.own = own;
        } else if (d < found.next) {
          found.next = d;
        }
      }
    }
  }
  found.near = sqrt(found.near);
  found.next = sqrt(found.next);
  found.own = fract(found.own * 71.13 + found.own.yzx * 37.71);
  return found;
}

/// A flow that neither gathers nor thins out, for moving gas and smoke along.
fn swirl(p: vec3f) -> vec3f {
  return cross(bumps(p, FAR_ROUND).xyz, bumps(p + vec3f(31.4, 47.2, -12.7), FAR_ROUND).xyz);
}

/// Bumps on the ground, so many metres across. They fit together all round the globe, at every zoom. The size is taken
/// to the nearest 1, 2, 4 and so on up to 4,096. The slope is for each metre, in the axes of the globe.
fn ground_bumps(at: Ground, size: f32) -> vec4f {
  let s = exp2(clamp(round(log2(size)), -6.0, 12.0));
  let n = bumps(at.metres / s, vec3i(i32(8192.0 / s)));
  return vec4f(n.xyz / s, n.w) * seen_at(s, at.step);
}
`,ue=`// What the shader of every form can use. The engine puts this in front of it, and fills in the values.
//
// A form works in its own space. Its middle is the place of the thing, and 1 is its radius, or a metre if the form
// says so. The axes are those of its frame; on a globe x is east, y is north and z is up. The eye and the lamp are
// given in that space too, so a form never has to know where in the universe it is.
//
// Light is linear, in the colours of Rec. 709. The light of today's Sun at the distance of the Earth, falling straight
// on a surface, is 1, and so is what comes back from white chalk there. Glow is told in that measure too. Give true
// values, however bright. Exposure and tone come after, and are not yours to set.

struct Now {
  /// The decimal year. Good for choosing by. For how far round an orbit is, use \`state\`.
  year: f32,
  /// Years since the Bang.
  bang: f32,
  /// Years that go by in a second. While time is held still, the pace at which it would go on.
  pace: f32,
  /// Years that this one picture covers, and 0 while time is held still. Show the average of whatever is faster.
  shutter: f32,
  /// Seconds for what moves all the time, such as waves and swirl. They come from the date, and stop when it does.
  /// After 4,096 they start again, so let every movement repeat in a power of two.
  beat: f32,
  /// How many seconds of the date one beat stands for.
  stands: f32,
  /// The width of the view, in metres, at the distance of this thing.
  across: f32,
  /// How much of the thing is there, 0 to 1, while it comes into view or leaves it. The engine sees to the fading.
  here: f32,
  /// How many pixels across it is on the screen.
  size: f32,
}

struct Eye {
  at: vec3f,
  /// How wide a pixel is, at distance 1.
  pixel: f32,
  /// The way it looks.
  toward: vec3f,
  /// Metres in 1 of this space.
  unit: f32,
}

/// The star that lights this place.
struct Lamp {
  at: vec3f,
  /// Its own radius.
  radius: f32,
  /// The way to it from the middle of the thing.
  toward: vec3f,
  /// Half the angle it takes up in the sky, in radians, seen from the middle of the thing.
  wide: f32,
  /// What arrives at the middle of the thing, falling straight on it.
  light: vec3f,
}

/// A corner of a shape, before \`place\` moves it.
struct Vertex {
  at: vec3f,
  normal: vec3f,
  uv: vec2f,
  colour: vec4f,
  /// Its number.
  index: u32,
}

/// A spot on a solid, that a pixel sees.
struct Point {
  at: vec3f,
  normal: vec3f,
  uv: vec2f,
  colour: vec4f,
  /// The way to the eye.
  toward: vec3f,
  /// How wide a pixel is here. Leave out what is finer.
  pixel: f32,
  /// Whether its front is seen.
  front: bool,
}

/// What a spot is made of.
struct Surface {
  /// How much of each colour it sends back, 0 to 1.
  colour: vec3f,
  normal: vec3f,
  /// 0 is a mirror, 1 is chalk.
  rough: f32,
  /// 1 for bare metal, and 0 for everything else.
  metal: f32,
  /// Light of its own.
  glow: vec3f,
  /// What comes through from the other side, as in a leaf.
  through: vec3f,
  /// How open it is to the sky, 0 to 1, where it knows better than the engine can see.
  open: f32,
  /// Less than a half is cut away, for parts that say \`cut\`.
  cover: f32,
}

/// A ray through a volume, in its own space.
struct Ray {
  /// Where the eye is.
  origin: vec3f,
  /// Its direction, of length 1.
  toward: vec3f,
  /// Where the ray enters and leaves the volume. It ends early where something solid is in the way.
  near: f32,
  far: f32,
  /// 0 to 1, another one for each pixel and picture. Start this much of a step further on, and no steps can be seen.
  jitter: f32,
  /// How wide the ray is at distance 1.
  pixel: f32,
}

/// What a ray has seen.
struct Glow {
  /// The light that came from it.
  light: vec3f,
  /// How much of what is behind still comes through, 0 to 1.
  through: vec3f,
  /// How far along the ray most of it was. This keeps the picture sharp while the view moves.
  depth: f32,
}

/// A spot on the face of a globe.
struct Ground {
  /// Straight up, in the axes of the globe.
  up: vec3f,
  /// In degrees.
  lon: f32,
  lat: f32,
  /// Metres from the middle of the globe, less a whole number of 8,192 metres. The same spot always gets the same
  /// numbers, and they are exact enough for a grain of sand. Noise for anything smaller than a hill starts here.
  metres: vec3f,
  /// How many metres apart the spots are that are being asked for. Leave out what is finer.
  step: f32,
  /// The tile: its face and level, and where in it, 0 to 1.
  face: u32,
  level: u32,
  uv: vec2f,
  /// For \`ground\` and \`layer\`: the height that was found, in metres, and the slope as a normal in the axes of the globe.
  height: f32,
  normal: vec3f,
}

/// What is seen through something clear, before the clear thing itself is added.
struct Behind {
  /// The light that comes from there.
  light: vec3f,
  /// How far the light went through the clear thing, from there to here, in 1 of this space. On a globe, in metres.
  far: f32,
}

/// A point of light.
struct Spark {
  at: vec3f,
  /// Its radius. It may be far smaller than a pixel: it then gives as much light as it should and no more.
  radius: f32,
  /// The light that leaves its face.
  light: vec3f,
}

/// A spot on a fine line.
struct Thread {
  at: vec3f,
  /// Pixels.
  wide: f32,
  colour: vec3f,
  /// 0 to 1.
  cover: f32,
}

// Set by the engine before it calls a form:
//
//   now    the event
//   eye    who looks
//   lamp   what lights it
//   state  the numbers of the form, as \`gives\` names them
//   entry  for a crowd: \`since\` and \`until\` in years from now (since is less than 0 for what is there already), \`key\`,
//          and the columns that the form reads
//
// And these functions:
//
//   sunlight(p: vec3f) -> vec3f   the light of the lamp that arrives at a point of this space, with air and shadow
//   skylight(n: vec3f) -> vec3f   the light of everything else, falling on a surface that faces n
//
// And this one, in \`seen\` only:
//
//   look_behind(toward: vec3f, far: f32) -> Behind   what is seen along a ray that goes on that way so far, for light
//                                                    that is bent on its way in
//
// More that can be used is in the files beside this one: \`time.wgsl\`, \`noise.wgsl\` and \`light.wgsl\`.

/// A plain surface to start from.
fn plain(colour: vec3f, normal: vec3f) -> Surface {
  return Surface(colour, normal, 0.8, 0.0, vec3f(0.0), vec3f(0.0), 1.0, 1.0);
}

/// Nothing seen: all of what is behind comes through.
fn clear(ray: Ray) -> Glow {
  return Glow(vec3f(0.0), vec3f(1.0), ray.far);
}
`,de=`struct Net { @location(0) at: vec2f, @location(1) node: vec4f }

/// Where a corner of the net stands. Halfway to where the next coarser net begins, it slides onto that net.
fn corner(v: Net, cells: f32) -> vec4f {
  let cell = v.node.z / cells;
  var q = v.node.xy + v.at * v.node.z;
  let d = distance(lay(q, 0.0), F.eye);
  let share = smoothstep(0.72, 0.96, d / v.node.w);
  let odd = fract(v.at * cells * 0.5) * 2.0;
  q -= odd * cell * share;
  return vec4f(q, cell * (1.0 + share), d);
}

`,et=`struct Painted {
  @location(0) colour: vec4f,
  @location(1) normal: vec4f,
  @location(2) more: vec4f,
  @location(3) moved: vec2f,
}

fn paint(s: Surface, kind: f32, now: vec3f, before: vec3f) -> Painted {
  return Painted(vec4f(s.colour, s.open), vec4f(s.normal, s.rough), vec4f(s.through, kind), (now.xy / now.z - before.xy / before.z) * vec2f(0.5, -0.5));
}

`,I=`struct Full { @builtin(position) at: vec4f, @location(0) uv: vec2f }
@vertex fn whole(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}

/// The way from the eye through a spot of the screen.
fn way(uv: vec2f) -> vec3f {
  let c = F.unclip * vec4f(uv * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), 0.5, 1.0); return normalize(c.xyz / c.w);
}
/// A point beside the eye, from its depth.
fn spot_at(uv: vec2f, z: f32) -> vec3f {
  let c = F.unclip * vec4f(uv * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), z, 1.0); return c.xyz / c.w;
}

`,tt=`// Who stands in whose light. \`shade_map\` and \`shade_near\` come from the pass that uses this.

const DISC = array(vec2f(-0.326, -0.406), vec2f(-0.840, -0.074), vec2f(-0.696, 0.457), vec2f(-0.203, 0.621), vec2f(0.962, -0.195), vec2f(0.473, -0.480), vec2f(0.519, 0.767), vec2f(0.185, -0.893), vec2f(0.507, 0.064), vec2f(0.896, 0.412), vec2f(-0.322, -0.933), vec2f(-0.792, -0.598), vec2f(0.053, 0.121), vec2f(-0.150, 0.250), vec2f(0.350, 0.330), vec2f(-0.480, 0.020));

/// How much of the Sun is seen past the things that stand near. The edge of a shadow is softer the farther it falls.
fn past_things(p: vec3f, n: vec3f, spin: f32) -> f32 {
  for (var i = 0; i < 3; i++) {
    let r = F.reach[i]; let texel = 2.0 * r / f32(textureDimensions(shade_map).x);
    let s = F.shade[i] * vec4f(p + n * texel * 1.6, 1.0); let uv = s.xy * vec2f(0.5, -0.5) + 0.5;
    if (all(abs(s.xy) < vec2f(0.96)) && s.z > 0.0 && s.z < 1.0) {
      let turn_ = mat2x2f(cos(spin), sin(spin), -sin(spin), cos(spin)); let deep = 3000.0; let px = vec2f(textureDimensions(shade_map).xy);
      // first find how far away what throws the shadow is
      var sum = 0.0; var hit = 0.0; let look = min(0.0047 * 60.0, r * 0.05) / (2.0 * r);
      for (var k = 0; k < 12; k++) { let d = textureLoad(shade_map, vec2i((uv + turn_ * DISC[k] * look) * px), i, 0); if (d > s.z) { sum += d - s.z; hit += 1.0; } }
      if (hit < 0.5) { return 1.0; }
      let wide = clamp(sum / hit * deep * 0.0047, texel * 0.9, 3.0) / (2.0 * r);
      var lit = 0.0; for (var k = 0; k < 16; k++) { lit += textureSampleCompareLevel(shade_map, shade_near, uv + turn_ * DISC[k] * wide, i, s.z); }
      return lit / 16.0;
    }
  }
  return 1.0;
}

/// How much of the Sun is seen past hills, by walking over the land towards it.
fn past_hills(p: vec3f, start: f32, jitter: f32) -> f32 {
  let q = unlay(p); let h = above_sea(p); let d = F.lamp.xy; let level = length(d); if (F.lamp.z > 0.75) { return 1.0; }
  // only right near the place, where the flat map and the globe agree. Farther off, the slope of the land says enough
  let far = length(q); if (far > 6e5) { return 1.0; }
  let up = normalize(vec3f(p.xy, p.z + F.globe)); let rise = dot(F.lamp.xyz, up); let along = normalize(F.lamp.xyz - up * rise); let to = normalize(vec2f(along.xy));
  let slope = rise / sqrt(max(1e-4, 1.0 - rise * rise)); var seen = 1.0; var t = start * (1.0 + jitter);
  for (var i = 0; i < 22; i++) {
    let g = ground_height(q + to * t, t * 0.12) ; let ray = h + t * slope + t * t / (2.0 * F.globe);
    seen = min(seen, 0.5 + (ray - g) / (t * 0.0093)); if (seen <= 0.0 || ray > 5000.0) { break; }
    t *= 1.45;
  }
  return clamp(seen, 0.0, 1.0);
}
`,nt=`/// Bring any brightness into what a screen can show, and keep the colours true while it does so. This is AgX by Troy
/// Sobotka, with the curve fitted by Benjamin Wrensch, and a little more contrast.
fn agx(c: vec3f) -> vec3f {
  let into = mat3x3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  let back = mat3x3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  let x = clamp((log2(max(into * c, vec3f(1e-10))) + 12.47393) / 16.5, vec3f(0.0), vec3f(1.0)); let x2 = x * x; let x4 = x2 * x2;
  var v = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  let grey_ = dot(v, vec3f(0.2126, 0.7152, 0.0722)); v = pow(max(v, vec3f(0.0)), vec3f(1.22)); v = mix(vec3f(dot(v, vec3f(0.2126, 0.7152, 0.0722))), v, 1.18);
  return max(back * v, vec3f(0.0));
}

`;async function rt(e,t){let n=await navigator.gpu?.requestAdapter({powerPreference:`high-performance`});if(!n)throw Error(`This page needs a browser with WebGPU, such as Chrome, Edge or Safari 26.`);if(!n.features.has(`float32-filterable`))throw Error(`This graphics chip cannot smooth fine heights.`);let r=await n.requestDevice({requiredFeatures:[`float32-filterable`,...n.features.has(`timestamp-query`)?[`timestamp-query`]:[]],requiredLimits:{maxColorAttachmentBytesPerSample:Math.min(n.limits.maxColorAttachmentBytesPerSample,64)}}),i=0;if(r.addEventListener(`uncapturederror`,e=>{i++<3&&console.error(e.error.message)}),r.lost.then(e=>console.error(`lost: ${e.message}`)),!t){let t=e.getContext(`webgpu`),n=navigator.gpu.getPreferredCanvasFormat();return t.configure({device:r,format:n,alphaMode:`opaque`}),{device:r,format:n,target:()=>t.getCurrentTexture(),show:async()=>{}}}let a;return{device:r,format:`rgba8unorm`,target:(e,t)=>((a?.width!==e||a.height!==t)&&(a=r.createTexture({size:[e,t],format:`rgba8unorm`,usage:17})),a),show:async()=>{let[t,n]=[a.width,a.height],i=Math.ceil(t*4/256)*256,o=r.createBuffer({size:i*n,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),s=r.createCommandEncoder();s.copyTextureToBuffer({texture:a},{buffer:o,bytesPerRow:i},[t,n]),r.queue.submit([s.finish()]),await o.mapAsync(GPUMapMode.READ);let c=new Uint8Array(o.getMappedRange()),l=new Uint8ClampedArray(t*n*4);for(let e=0;e<n;e++)l.set(c.subarray(e*i,e*i+t*4),e*t*4);e.getContext(`2d`).putImageData(new ImageData(l,t,n),0,0)}}}async function L(e,t,n){let r=e.createShaderModule({label:t,code:n}),i=(await r.getCompilationInfo()).messages.filter(e=>e.type===`error`);if(i.length===0)return r;let a=n.split(`
`),o=i.map(e=>`${t}:${e.lineNum}:${e.linePos} ${e.message}
    ${a[e.lineNum-1]?.slice(0,300)}`);throw Error(o.join(`
`))}var R={read:4,write:8,draw:16,from:1,to:2};function z(e,t,n,r,i={}){let a=e.createTexture({label:t,size:[n[0],n[1],n[2]??1],format:r,mipLevelCount:i.mips??1,usage:R.read|R.from|R.to|(i.store?R.write:0)|(r===`r32float`&&!i.draw?0:R.draw)});return{texture:a,view:a.createView({dimension:i.stack?`2d-array`:`2d`})}}function B(e,t,n,r){return e.createBuffer({label:t,size:Math.ceil(n/16)*16,usage:r|GPUBufferUsage.COPY_DST})}function V(e,t,n,r){let i=B(e,t,n.byteLength,r);return e.queue.writeBuffer(i,0,n),i}async function it(e){let t=await L(e,`shrink`,`@group(0) @binding(0) var source: texture_2d<f32>; @group(0) @binding(1) var smooth_stop: sampler;
    @vertex fn v(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32((i << 1u) & 2u) * 2.0 - 1.0, f32(i & 2u) * 2.0 - 1.0, 0.0, 1.0); }
    @fragment fn f(@builtin(position) at: vec4f) -> @location(0) vec4f { return textureSampleLevel(source, smooth_stop, at.xy * 2.0 / vec2f(textureDimensions(source)), 0.0); }`),n=e.createSampler({minFilter:`linear`,magFilter:`linear`}),r=new Map;return(i,a)=>{let o=r.get(i.format);o||(o=e.createRenderPipeline({layout:`auto`,vertex:{module:t},fragment:{module:t,targets:[{format:i.format}]}}),r.set(i.format,o));for(let t=0;t<i.depthOrArrayLayers;t++)for(let r=1;r<i.mipLevelCount;r++){let s=e=>i.createView({dimension:`2d`,baseArrayLayer:t,arrayLayerCount:1,baseMipLevel:e,mipLevelCount:1}),c=a.beginRenderPass({colorAttachments:[{view:s(r),loadOp:`clear`,storeOp:`store`}]});c.setPipeline(o),c.setBindGroup(0,e.createBindGroup({layout:o.getBindGroupLayout(0),entries:[{binding:0,resource:s(r-1)},{binding:1,resource:n}]})),c.draw(3),c.end()}}}var H=`struct State { ${Object.entries(c).map(([e,t])=>`${e}: ${t}`).join(`, `)} }
`,at=e=>`${H}@group(0) @binding(${e}) var<uniform> state: State;
`;async function ot(e,t){let n=l({air:1,haze:1,ozone:1},t),r=new Float32Array(24);r.set([n.radius,n.high,n.gas_high,n.haze_high,n.haze_white,n.haze_forward]),r.set(n.gas,8),r.set(n.haze,12),r.set(n.ozone,16),r.set(n.ground,20);let i=B(e,`air`,r.byteLength,GPUBufferUsage.UNIFORM);e.queue.writeBuffer(i,0,r);let s=e.createSampler({minFilter:`linear`,magFilter:`linear`}),c={},u=e.createCommandEncoder();for(let t of o){let n=a[t.fills],r=`shape`in n,[o,l,d=1]=n.size,f=z(e,t.fills,[o,l,d],`rgba16float`,{stack:r,store:!0}),p=Object.keys(c).filter(e=>t.shader.includes(`${e}(vec2f`)),m=p.map((e,t)=>`@group(0) @binding(${t+3}) var ${e}_map: texture_2d<f32>;
fn ${e}(uv: vec2f) -> vec4f { return textureSampleLevel(${e}_map, smooth_stop, uv, 0.0); }`).join(`
`),h=await L(e,t.fills,`${at(0)}@group(0) @binding(1) var made: texture_storage_2d${r?`_array`:``}<rgba16float, write>;
${p.length?`@group(0) @binding(2) var smooth_stop: sampler;`:``}
${m}
${t.shader}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) at: vec3u) {
  if (at.x < ${o}u && at.y < ${l}u) { textureStore(made, at.xy, ${r?`at.z, `:``}fill(at)); }
}`),g=e.createComputePipeline({label:t.fills,layout:`auto`,compute:{module:h}}),_=u.beginComputePass();_.setPipeline(g),_.setBindGroup(0,e.createBindGroup({layout:g.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:i}},{binding:1,resource:f.view},...p.length?[{binding:2,resource:s}]:[],...p.map((e,t)=>({binding:t+3,resource:c[e].view}))]})),_.dispatchWorkgroups(Math.ceil(o/8),Math.ceil(l/8),d),_.end(),c[t.fills]=f}return e.queue.submit([u.finish()]),{numbers:i,tables:c}}async function st(e,t){let n=e.createTexture({label:`rolls`,size:[128,128,128],dimension:`3d`,format:`rgba8unorm`,mipLevelCount:6,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING}),r=(t,n)=>e.createComputePipelineAsync({layout:`auto`,compute:{module:t,entryPoint:n}}),[i,a]=await Promise.all([L(e,`roll`,t).then(e=>r(e,`roll`)),L(e,`roll smaller`,`@group(0) @binding(0) var out: texture_storage_3d<rgba8unorm, write>; @group(0) @binding(1) var source: texture_3d<f32>;
      @compute @workgroup_size(4, 4, 4) fn half(@builtin(global_invocation_id) id: vec3u) {
        var sum = vec4f(0.0); for (var i = 0u; i < 8u; i++) { sum += textureLoad(source, id * 2u + vec3u(i & 1u, (i >> 1u) & 1u, i >> 2u), 0); }
        textureStore(out, id, sum / 8.0);
      }`).then(e=>r(e,`half`))]),o=e=>n.createView({baseMipLevel:e,mipLevelCount:1}),s=e.createCommandEncoder();for(let t=0;t<6;t++){let n=t===0?i:a,r=s.beginComputePass();r.setPipeline(n),r.setBindGroup(0,e.createBindGroup({layout:n.getBindGroupLayout(0),entries:[{binding:0,resource:o(t)},...t>0?[{binding:1,resource:o(t-1)}]:[]]}));let c=Math.ceil((128>>t)/4);r.dispatchWorkgroups(c,c,c),r.end()}return e.queue.submit([s.finish()]),n.createView()}var U=6371e3,W=(e,t,n=1)=>[e[0]+t[0]*n,e[1]+t[1]*n,e[2]+t[2]*n],ct=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],lt=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],ut=e=>Math.hypot(e[0],e[1],e[2]),dt=e=>{let t=ut(e)||1;return[e[0]/t,e[1]/t,e[2]/t]};function en(e,t,n){let r=Math.hypot(e,t),i=r/U,a=r<1e-6?1/U:Math.sin(i)/r,o=Math.sin(i/2);return[e*a*(U+n),t*a*(U+n),n*Math.cos(i)-2*U*o*o]}function tn(e){let t=e[2]+U,n=Math.hypot(e[0],e[1]),r=n<1e-6?0:Math.atan2(n,t)*U/n,i=(ct(e,e)+2*e[2]*U)/(Math.hypot(n,t)+U);return{x:e[0]*r,y:e[1]*r,h:i}}function nn(e,t){let n=new Float64Array(16);for(let r=0;r<4;r++)for(let i=0;i<4;i++){let a=0;for(let n=0;n<4;n++)a+=e[n*4+i]*t[r*4+n];n[r*4+i]=a}return n}function rn(e,t,n,r){let i=1/Math.tan(e/2),a=new Float64Array(16);return a[0]=i/t,a[5]=i,a[8]=-r[0],a[9]=-r[1],a[11]=-1,a[14]=n,a}function an(e,t){let n=dt([-e[0],-e[1],-e[2]]),r=dt(lt(t,n)),i=lt(n,r),a=new Float64Array(16);for(let e=0;e<3;e++)a[e*4]=r[e],a[e*4+1]=i[e],a[e*4+2]=n[e];return a[15]=1,a}function on(e,t,n,r,i){let a=Math.PI/180,o=(23.439-36e-8*e)*a,[s,c,l,u]=[Math.cos(t),Math.sin(t),Math.cos(n),Math.sin(n)],d=Math.atan2(Math.cos(o)*c*l-Math.sin(o)*u,s*l),f=Math.asin(Math.sin(o)*c*l+Math.cos(o)*u),p=(280.46061837+360.98564736629*e+r)*a-d,m=i*a;return[-Math.cos(f)*Math.sin(p),Math.sin(f)*Math.cos(m)-Math.cos(f)*Math.sin(m)*Math.cos(p),Math.sin(f)*Math.sin(m)+Math.cos(f)*Math.cos(m)*Math.cos(p)]}var sn=e=>e.getTime()/864e5-10957.5;function cn(e,t,n){let r=sn(e),i=Math.PI/180,a=(357.529+.98560028*r)*i;return on(r,(280.459+.98564736*r+1.915*Math.sin(a)+.02*Math.sin(2*a))*i,0,t,n)}var ln=[[22,.035,3,900,14],[9,.075,2,900,36],[6,.14,1,420,150]],G=1024;async function un(e,t,n){let r=await fetch(e),i=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream(`deflate`))).arrayBuffer()),a=G*G,o=new Float32Array(a),s=(n-t)/65535;for(let e=0;e<G;e++){let n=0;for(let r=e*G,c=r+G;r<c;r++)n=n+i[r]+i[a+r]*256&65535,o[r]=t+n*s}return o}var dn=async e=>createImageBitmap(await(await fetch(e)).blob(),{premultiplyAlpha:`none`,colorSpaceConversion:`none`});async function er(e,t){let n=await(await fetch(`./ground.json`)).json(),r=n.squares.length,i=Math.log2(n.side)-1,a=z(e,`heights`,[G,G,r],`r32float`,{stack:!0}),o=z(e,`colours`,[n.side,n.side,r],`rgba8unorm-srgb`,{stack:!0,mips:i}),s=z(e,`shapes`,[n.side,n.side,r],`rgba8unorm`,{stack:!0,mips:i}),c=[],l=(t,n,r)=>e.queue.copyExternalImageToTexture({source:n},{texture:t,origin:[0,0,r],premultipliedAlpha:!1},[n.width,n.height]),u=z(e,`globe`,[4096,2048,2],`rgba8unorm-srgb`,{stack:!0,mips:8});await Promise.all([...[`globe`,`clouds`].map(async(e,t)=>l(u.texture,await dn(`./${e}.webp`),t)),...n.squares.map(async(t,n)=>{let[r,i,u]=await Promise.all([un(`./height-${t.k}.bin`,t.low,t.high),dn(`./colour-${t.k}.webp`),dn(`./shape-${t.k}.webp`)]);c[n]=r,e.queue.writeTexture({texture:a.texture,origin:[0,0,n]},r,{bytesPerRow:G*4},[G,G]),l(o.texture,i,n),l(s.texture,u,n)})]);let d=e.createCommandEncoder();for(let e of[o,s,u])t(e.texture,d);return e.queue.submit([d.finish()]),{heights:a,colours:o,shapes:s,globe:u,lon:n.lon,lat:n.lat,height:(e,t)=>{let n=Math.min(Math.max(Math.ceil(Math.log2(Math.max(Math.abs(e),Math.abs(t),1)/128)),0),r-1),i=128*2**n,a=Math.min(Math.max((e/(2*i)+.5)*G-.5,0),1022.999),o=Math.min(Math.max((-t/(2*i)+.5)*G-.5,0),1022.999),s=Math.floor(a),l=Math.floor(o),u=(e,t)=>c[n][t*G+e],d=u(s,l)+(u(s+1,l)-u(s,l))*(a-s);return d+(u(s,l+1)+(u(s+1,l+1)-u(s,l+1))*(a-s)-d)*(o-l)}}}var tr=128*2**18;function nr(e=1){let t=new Float32Array(18818),n=new Uint32Array((96/e)**2*6);for(let e=0;e<97;e++)for(let n=0;n<97;n++)t[(e*97+n)*2]=n/96,t[(e*97+n)*2+1]=e/96;let r=0;for(let t=0;t<96;t+=e)for(let i=0;i<96;i+=e){let a=t*97+i,[o,s]=[e,e*97],c=(i+t)/e%2==0?[a,a+o,a+s+o,a,a+s+o,a+s]:[a,a+o,a+s,a+o,a+s+o,a+s];for(let e of c)n[r++]=e}return{at:t,three:n}}function rr(e,t,n){let r=tn(e),i=Math.sqrt(Math.max(0,2*U*Math.max(r.h,0)+r.h*r.h))+26e4,a=0,o=(s,c,l)=>{let u=Math.min(Math.max(r.x,s),s+l),d=Math.min(Math.max(r.y,c),c+l);if(Math.hypot(u,d)>Math.PI*6371e3*.98)return;let f=en(u,d,0),p=ut([f[0]-e[0],f[1]-e[1],f[2]-e[2]]),m=en(s+l/2,c+l/2,0),h=[m[0]-e[0],m[1]-e[1],m[2]-e[2]],g=Math.min(l,6e3)+80;if(l<5e6){let e=l*.72+g;if(ut(h)-e>i)return;for(let n of t)if(n[0]*h[0]+n[1]*h[1]+n[2]*h[2]<-e)return}let _=l/2;l>6&&p<_*2.6?(o(s,c,_),o(s+_,c,_),o(s,c+_,_),o(s+_,c+_,_)):a*4+4>n.length||(n.set([s,c,l,l*2.6],a*4),a++)};return o(-tr,-tr,tr*2),a}var ir={morning:{at:[36,-37,74.6],to:[4,-2.5,75.8],tall:30,when:`2026-10-01T06:15:00Z`},temple:{at:[48,-62,66],to:[0,0,66],tall:42,when:`2026-09-24T14:45:00Z`},dusk:{at:[70,40,68],to:[-10,-8,66],tall:40,when:`2026-09-24T16:12:00Z`},cape:{at:[420,-760,210],to:[-10,20,45],tall:40,when:`2026-09-24T06:10:00Z`},attica:{at:[9e3,-22e3,9500],to:[-6e3,14e3,0],tall:45,when:`2026-09-24T06:30:00Z`},sea:{at:[-12e4,-52e4,42e4],to:[0,6e4,0],tall:45,when:`2026-09-24T07:30:00Z`},space:{at:[-9e5,-26e5,95e5],to:[1e5,-2e5,0],tall:45,when:`2026-09-24T09:30:00Z`},night:{at:[36,-37,73.6],to:[2,-1,79],tall:30,when:`2026-09-24T18:40:00Z`}},ar=[[0,-444.6],[330,-439.6],[1e3,2026.9]],or=[`January`,`February`,`March`,`April`,`May`,`June`,`July`,`August`,`September`,`October`,`November`,`December`],sr=e=>(e.getTime()/36e5+2)%24;function cr(e){let t=e;return()=>(t=t*1664525+0x3c6ef35f>>>0)/4294967296}function lr(e,t,n,r=7){let i=cr(r),a=[],o=[];for(let r=0;r<e;r++){let s=r*2.39996+i()*.5,c=1-(r+.5)/e*1.08,l=Math.sqrt(Math.max(0,1-c*c)),u=r%4==3?.45+.3*i():.78+.22*i(),d=1+.16*Math.sin(s*3+1.3)+.1*Math.sin(s*5+c*7),f=[Math.cos(s)*l,Math.sin(s)*l,Math.max(c,-.08)],p=[f[0]*u*d,f[1]*u*d,.06+f[2]*u*.78*d],m=[f[0]*.75+(i()-.5)*.9,f[1]*.75+(i()-.5)*.9,.55+i()*.6],h=Math.hypot(...m);for(let e=0;e<3;e++)m[e]/=h;let g=[f[1]*m[2]-f[2]*m[1],f[2]*m[0]-f[0]*m[2],f[0]*m[1]-f[1]*m[0]],_=Math.hypot(...g)||1,v=t*(.75+.5*i()),y=Math.floor(i()*4),b=a.length/8;for(let[e,t]of[[-1,0],[1,0],[1,2],[-1,2]]){for(let n=0;n<3;n++)a.push(p[n]+(g[n]/_*e+m[n]*(t-.7))*v*.5);a.push(...f),a.push((y%2+(n?0:2)+(e+1)/2)/4,(Math.floor(y/2)+1-t/2)/2)}o.push(b,b+1,b+2,b,b+2,b+3)}return{corners:new Float32Array(a),threes:new Uint32Array(o)}}function ur(e=512){let t=new OffscreenCanvas(e*2,e),n=t.getContext(`2d`),r=cr(21),i=e/2,a=(e,t,i,a,o)=>{let s=Math.round(255*r());n.save(),n.translate(e,t),n.rotate(i),n.fillStyle=`rgb(${o} ${s} 0)`,n.beginPath(),n.ellipse(a*.5,0,a*.5,a*.19,0,0,7),n.fill(),n.fillStyle=`rgb(${Math.min(255,o+40)} ${s} 0)`,n.beginPath(),n.ellipse(a*.5,-a*.08,a*.42,a*.09,0,0,7),n.fill(),n.restore()},o=(e,t,i,o,s,c)=>{for(let l=0;l<s;l++){let u=([...Array(s).keys()].sort((e,t)=>Math.abs(t-(s-1)/2)-Math.abs(e-(s-1)/2))[l]/Math.max(s-1,1)-.5)*2,d=i+u*.72+(r()-.5)*.2,f=o*(.9-Math.abs(u)*.3)*(.85+.3*r()),p=(r()-.5)*.7,m=n=>{let r=d+p*n;return[e+Math.sin(r)*f*n,t-Math.cos(r)*f*n,r-Math.PI/2]};n.strokeStyle=`rgb(60 128 255)`,n.lineWidth=Math.max(.7,o/90),n.beginPath(),n.moveTo(e,t);for(let e=.1;e<=.95;e+=.1)n.lineTo(...m(e).slice(0,2));n.stroke();for(let e=.16;e<=1;e+=.052){let[t,n,i]=m(e),u=c+(30+95*e)*(.55+l/s*.45)+60*r();for(let s of[-1,1])a(t,n,i+s*(1-.45*e)+(r()-.5)*.5,o*(.125-.04*e)*(.75+.5*r()),u)}let[h,g,_]=m(.98);a(h,g,_,o*.1,c+170)}};for(let e=0;e<8;e++){let[t,a]=[e%4*i,Math.floor(e/4)*i];if(n.save(),n.beginPath(),n.rect(t+1,a+1,i-2,i-2),n.clip(),e%4<2)o(t+i/2,a+i*.98,0,i*.9,9,0);else for(let e=0;e<46;e++){let n=(r()-.5)*2.3,s=(1-e/46)*.62+.04;o(t+i*(.5+Math.sin(n)*s*.62),a+i*(.99-Math.cos(n)*s*.95),n*.8,i*.3,4,-10+e*.7)}n.restore()}return t}var dr=[[560,.4,16],[150,.68,60],[46,.95,220],[14,1.4,900]];async function ei(e,t,n){let r=new Uint16Array(await(await fetch(`./plants.bin`)).arrayBuffer()),i=r.length/4,a=new ArrayBuffer(i*16),[o,s]=[new Float32Array(a),new Uint16Array(a)],c=[],l=-1;for(let e=0;e<i;e++){let[n,i]=[r[e*4]/32-1024,r[e*4+1]/32-1024],a=t.height(n,i)-.05;o.set([n,i,a],e*4),s.set([r[e*4+2],r[e*4+3]],e*8+6);let u=Math.floor((i+1024)/32)*64+Math.floor((n+1024)/32);u!==l&&(l=u,c.push({first:e,count:0,middle:[Math.floor(n/32)*32+16,Math.floor(i/32)*32+16,a]})),c.at(-1).count++}let u=V(e,`shrubs`,o,GPUBufferUsage.VERTEX),d=dr.map(([t,n],r)=>{let i=lr(t,n,r<1);return{corners:V(e,`shrub`,i.corners,GPUBufferUsage.VERTEX),threes:V(e,`shrub threes`,i.threes,GPUBufferUsage.INDEX),count:i.threes.length}}),f=z(e,`leaves`,[1024,512],`rgba8unorm`,{mips:6});e.queue.copyExternalImageToTexture({source:ur()},{texture:f.texture,premultipliedAlpha:!0},[1024,512]);let p=e.createCommandEncoder();n(f.texture,p),e.queue.submit([p.finish()]);let m=e.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,texture:{}}]});return{layout:m,group:e.createBindGroup({layout:m,entries:[{binding:0,resource:f.view}]}),buffers:[{arrayStride:32,attributes:[{shaderLocation:0,offset:0,format:`float32x3`},{shaderLocation:1,offset:12,format:`float32x3`},{shaderLocation:2,offset:24,format:`float32x2`}]},{arrayStride:16,stepMode:`instance`,attributes:[{shaderLocation:3,offset:0,format:`float32x3`},{shaderLocation:4,offset:12,format:`unorm16x2`}]}],draw(e,t,n,r=0,i){e.setVertexBuffer(1,u);let a=dr.map(()=>[]);for(let e of c){let o=[e.middle[0]-t[0],e.middle[1]-t[1],e.middle[2]-t[2]],s=Math.max(0,Math.hypot(...o)-23);if(s>900||i&&Math.hypot(e.middle[0]-i.at[0],e.middle[1]-i.at[1])>i.reach*1.5+23||n.some(e=>ct(e,o)<-34))continue;let c=dr.findIndex(e=>s<e[2]);a[Math.min(c+r,dr.length-1)].push(e)}for(let[t,n]of d.entries())if(a[t].length!==0){e.setVertexBuffer(0,n.corners),e.setIndexBuffer(n.threes,`uint32`);for(let r of a[t])e.drawIndexed(n.count,r.count,0,0,r.first)}}}}async function ti(e){let t=new Uint8Array(await(await fetch(`./stars.bin`)).arrayBuffer());return{rows:V(e,`stars`,t,GPUBufferUsage.VERTEX),count:t.length/8,layout:[{arrayStride:8,stepMode:`instance`,attributes:[{shaderLocation:0,offset:0,format:`snorm16x4`},{shaderLocation:1,offset:0,format:`uint16x4`}]}]}}var K=[397,61,11],ni=[12,2,.12];function ri(e){let t=Math.sqrt(9.81*e*(1+(e/370)**2)),n=2*Math.PI/4096;return Math.round(t/n)*n}function ii(e,t,n,r){let i=e=>Math.sqrt(9.81/e*(1+(e/370)**2)),a=9.81/n**2*r**2,o=i(e),s=i(a),c=Math.sqrt(.00144)*n*.9,l=Math.exp(-1.25*(a/e)**2),u=.08*(1+4*r**-3),d=(r<1?1.7:1.7+6*Math.log10(r))**Math.exp(-((Math.sqrt(e/a)-1)**2)/(2*u*u)),f=.003*Math.sqrt(r)*(s/o)*l*d*Math.exp(-r/Math.sqrt(10)*(Math.sqrt(e/a)-1)),p=.01*(c<.23?1+Math.log(c/.23):1+3*Math.log(c/.23)),m=.5*Math.max(p,0)*(.23/o)*l*d*Math.exp(-.25*(e/370-1)**2),h=Math.tanh(Math.log(2)/4+4*(o/s)**2.5+c/.23*.13*(.23/o)**2.5);return Math.max(0,(f+m)*(1+h*Math.cos(2*t))/(2*Math.PI*e**4))}function q(e,t,n=1.6){let r=new Float32Array(K.length*256*256*4),i=new Float32Array(K.length*256*256),a=[0,0,0,0],o=0;K.forEach((s,c)=>{let l=function(e){let t=e;return()=>{t=t+0x6d2b79f5|0;let e=Math.imul(t^t>>>15,1|t);return(((e=e+Math.imul(e^e>>>7,61|e)^e)^e>>>14)>>>0)/4294967296}}(1e3+c),u=2*Math.PI/s,d=c===0?0:2*Math.PI/ni[c-1],f=2*Math.PI/ni[c],p=new Float32Array(131072);for(let r=0;r<256;r++)for(let s=0;s<256;s++){let m=(s<128?s:s-256)*u,h=(r<128?r:r-256)*u,g=Math.hypot(m,h),_=r*256+s,v=Math.sqrt(-2*Math.log(Math.max(l(),1e-9))),y=2*Math.PI*l();if(i[c*256*256+_]=ri(g),g<d||g>=f||g===0)continue;let b=Math.atan2(h,m)-t,x=Math.cos(b)>0?1:.12,S=ii(g,b,e,n)*u*u*x*1.8,C=Math.sqrt(S/2);p[_*2]=v*Math.cos(y)*C*Math.SQRT1_2,p[_*2+1]=v*Math.sin(y)*C*Math.SQRT1_2,a[c]+=S*g*g,o+=S}for(let e=0;e<256;e++)for(let t=0;t<256;t++){let n=e*256+t,i=(256-e)%256*256+(256-t)%256;r.set([p[n*2],p[n*2+1],p[i*2],-p[i*2+1]],(c*256*256+n)*4)}});let s=.003+.00512*e;return a[3]=Math.max(.002,s-a[0]-a[1]-a[2]),{first:r,beats:i,steep:a,high:4*Math.sqrt(o)}}async function ai(e,t,n){let r=q(t,n),i=GPUBufferUsage.STORAGE,a=V(e,`first`,r.first,i),o=V(e,`beats`,r.beats,i),s=B(e,`field`,K.length*256*256*32,i),c=B(e,`clock`,16,GPUBufferUsage.UNIFORM),l=z(e,`waves`,[256,256,K.length*2],`rgba16float`,{stack:!0,store:!0,mips:8}),u=l.texture.createView({dimension:`2d-array`,mipLevelCount:1}),d=await L(e,`waves`,`const PATCH = array<f32, 3>(${K.map(e=>e.toFixed(1)).join(`, `)});
// The shape of the sea at any moment. It is a sum of 65,536 waves for each of three patches, and all of them follow from
// the beat alone, so the same moment always has the same sea. After Jerry Tessendorf, "Simulating Ocean Water", 2001.

const SIDE = 256u;
const CHOP = 0.9;                       // how much the crests are pushed together

struct Beat { beat: f32 }
@group(0) @binding(0) var<uniform> clock: Beat;
@group(0) @binding(1) var<storage, read> first: array<vec4f>;
@group(0) @binding(2) var<storage, read> beats: array<f32>;
@group(0) @binding(3) var<storage, read_write> field: array<vec4f>;
@group(0) @binding(4) var waves: texture_storage_2d_array<rgba16float, write>;

fn mul(a: vec2f, b: vec2f) -> vec2f { return vec2f(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
fn by_i(a: vec2f) -> vec2f { return vec2f(-a.y, a.x); }

@compute @workgroup_size(8, 8) fn stir(@builtin(global_invocation_id) at: vec3u) {
  let i = at.z * SIDE * SIDE + at.y * SIDE + at.x; let w = beats[i] * clock.beat; let e = vec2f(cos(w), -sin(w));
  let n = vec2f(vec2i(at.xy) - select(vec2i(0), vec2i(256), at.xy >= vec2u(128u))); let k = n * 6.28318530718 / PATCH[at.z]; let l = max(length(k), 1e-6);
  let h = mul(first[i].xy, e) + mul(first[i].zw, vec2f(e.x, -e.y));
  // two real fields go into one complex one: aside east and north, height and shear, slope east and north, squeeze
  let across = by_i(h) / l; let slope = by_i(h);
  let a = across * k.x + by_i(across * k.y); let b = h + by_i(h * k.x * k.y / l);
  let c = slope * k.x + by_i(slope * k.y); let d = -(h * k.x * k.x + by_i(h * k.y * k.y)) / l;
  field[2u * i] = vec4f(a, b); field[2u * i + 1u] = vec4f(c, d);
}

// a quick Fourier sum along one line of 256, all of it inside the fast memory of the chip
var<workgroup> line: array<array<vec4f, 256>, 2>;
override ALONG = 1u;                    // 1 for rows, 256 for columns

@compute @workgroup_size(128) fn sum(@builtin(local_invocation_index) me: u32, @builtin(workgroup_id) which: vec3u) {
  let row = which.x + which.y * 64u; let half = which.z & 1u; let base = (which.z >> 1u) * SIDE * SIDE + row * select(SIDE, 1u, ALONG != 1u);
  line[0][me] = field[2u * (base + me * ALONG) + half]; line[0][me + 128u] = field[2u * (base + (me + 128u) * ALONG) + half];
  workgroupBarrier();
  for (var s = 0u; s < 8u; s++) {
    let p = 1u << s; let k = me & (p - 1u); let a = 3.14159265359 * f32(k) / f32(p); let e = vec2f(cos(a), sin(a)); let r = s & 1u;
    let u = line[r][me]; let v0 = line[r][me + 128u]; let v = vec4f(mul(v0.xy, e), mul(v0.zw, e)); let j = ((me - k) << 1u) + k;
    line[1u - r][j] = u + v; line[1u - r][j + p] = u - v;
    workgroupBarrier();
  }
  field[2u * (base + me * ALONG) + half] = line[0][me]; field[2u * (base + (me + 128u) * ALONG) + half] = line[0][me + 128u];
}

@compute @workgroup_size(8, 8) fn finish(@builtin(global_invocation_id) at: vec3u) {
  let i = at.z * SIDE * SIDE + at.y * SIDE + at.x; let a = field[2u * i]; let b = field[2u * i + 1u];
  let jx = 1.0 + CHOP * b.z; let jy = 1.0 + CHOP * b.w; let tight = jx * jy - CHOP * CHOP * a.w * a.w;
  let slope = b.xy / max(vec2f(jx, jy), vec2f(0.25));
  textureStore(waves, at.xy, at.z, vec4f(a.x * CHOP, a.y * CHOP, a.z, tight));
  textureStore(waves, at.xy, at.z + 3u, vec4f(slope, dot(slope, slope), tight));
}
`),f=GPUShaderStage.COMPUTE,p=e.createBindGroupLayout({entries:[{binding:0,visibility:f,buffer:{}},{binding:1,visibility:f,buffer:{type:`read-only-storage`}},{binding:2,visibility:f,buffer:{type:`read-only-storage`}},{binding:3,visibility:f,buffer:{type:`storage`}},{binding:4,visibility:f,storageTexture:{format:`rgba16float`,viewDimension:`2d-array`}}]}),m=(t,n={})=>e.createComputePipeline({layout:e.createPipelineLayout({bindGroupLayouts:[p]}),compute:{module:d,entryPoint:t,constants:n}}),[h,g,_,v]=[m(`stir`),m(`sum`,{ALONG:1}),m(`sum`,{ALONG:256}),m(`finish`)],y=e.createBindGroup({layout:p,entries:[{binding:0,resource:{buffer:c}},{binding:1,resource:{buffer:a}},{binding:2,resource:{buffer:o}},{binding:3,resource:{buffer:s}},{binding:4,resource:u}]}),b=await L(e,`halves`,`@group(0) @binding(0) var from_: texture_2d_array<f32>; @group(0) @binding(1) var to_: texture_storage_2d_array<rgba16float, write>;
    @compute @workgroup_size(8, 8) fn half(@builtin(global_invocation_id) at: vec3u) {
      if (any(at.xy >= textureDimensions(to_))) { return; }
      var sum = vec4f(0.0); for (var i = 0u; i < 4u; i++) { sum += textureLoad(from_, at.xy * 2u + vec2u(i & 1u, i >> 1u), at.z, 0); }
      textureStore(to_, at.xy, at.z, sum * 0.25);
    }`),x=e.createComputePipeline({layout:`auto`,compute:{module:b}}),S=Array.from({length:l.texture.mipLevelCount-1},(t,n)=>e.createBindGroup({layout:x.getBindGroupLayout(0),entries:[n,n+1].map((e,t)=>({binding:t,resource:l.texture.createView({dimension:`2d-array`,baseMipLevel:e,mipLevelCount:1})}))}));return{waves:l,steep:r.steep,high:r.high,stir(t,n){e.queue.writeBuffer(c,0,new Float32Array([n%4096]));let r=t.beginComputePass({label:`waves`});r.setBindGroup(0,y),r.setPipeline(h),r.dispatchWorkgroups(32,32,K.length);for(let e of[g,_])r.setPipeline(e),r.dispatchWorkgroups(64,4,K.length*2);r.setPipeline(v),r.dispatchWorkgroups(32,32,K.length),r.setPipeline(x);for(let[e,t]of S.entries()){r.setBindGroup(0,t);let n=Math.ceil((256>>e+1)/8);r.dispatchWorkgroups(n,n,K.length*2)}r.end()}}}var J=[24,110,520];(async function(){let e=document.querySelector(`canvas`),t=function(e){let t=t=>e.has(t)?Number(e.get(t)):void 0;return{view:e.get(`view`)??`morning`,stills:t(`stills`),when:e.has(`when`)?new Date(e.get(`when`)):void 0,year:t(`year`)??(e.has(`view`)?void 0:-430),tall:t(`tall`),beat:t(`beat`),exposure:t(`exposure`),fair:t(`fair`),scale:t(`scale`),speed:e.has(`speed`),look:e.get(`look`)??`drawn`}}(new URLSearchParams(location.search)),{device:n,target:r,show:i,format:a}=await rt(e,!!t.stills),o=await it(n),[c,l,d]=await Promise.all([er(n,o),ot(n,U),ai(n,6.5,-105*Math.PI/180)]),f=GPUShaderStage.VERTEX,p=GPUShaderStage.FRAGMENT,m=n.createBindGroupLayout({entries:[{binding:0,visibility:f|p,buffer:{}},...[1,2,3].map(e=>({binding:e,visibility:f|p,sampler:{}})),...[4,5,6,9,10,12].map(e=>({binding:e,visibility:f|p,texture:{viewDimension:`2d-array`}})),...[7,8,14].map(e=>({binding:e,visibility:f|p,texture:{}})),{binding:13,visibility:f|p,buffer:{}},{binding:15,visibility:f|p,texture:{viewDimension:`3d`}}]}),h=B(n,`frame`,608,GPUBufferUsage.UNIFORM),g={minFilter:`linear`,magFilter:`linear`,mipmapFilter:`linear`},_={...g,addressModeU:`repeat`,addressModeV:`repeat`,maxAnisotropy:8},v=z(n,`sky`,[256,144],`rgba16float`),y=z(n,`nothing`,[1,1],`rgba16float`),b=await st(n,[ue,le,`// The rolling shapes that clouds are cut from. It is worked out once, and fits together at every side.
// Red is broad billows, green finer ones, blue the finest.

@group(0) @binding(0) var out: texture_storage_3d<rgba8unorm, write>;

fn puffs(p: vec3f, many: i32) -> f32 {
  let q = p * f32(many); let at = vec3i(floor(q)); let f = fract(q); var near = 1.0;
  for (var z = -1; z <= 1; z++) { for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let s = vec3i(x, y, z); let c = (at + s + many) % many; let d = vec3f(s) + random(c + many * 31) - f; near = min(near, dot(d, d));
  } } }
  return 1.0 - sqrt(near);
}
@compute @workgroup_size(4, 4, 4) fn roll(@builtin(global_invocation_id) id: vec3u) {
  let n = vec3f(textureDimensions(out)); let p = (vec3f(id) + 0.5) / n; var wavy = 0.0; var a = 0.5;
  for (var o = 0; o < 4; o++) { let m = 4 << u32(o); wavy += a * bumps(p * f32(m), vec3i(m)).w; a *= 0.55; }
  let w1 = puffs(p, 5); let w2 = puffs(p, 11); let w3 = puffs(p, 23); let w4 = puffs(p, 41);
  let billow = w1 * 0.60 + w2 * 0.28 + w3 * 0.12; let wave = clamp(0.5 + wavy * 1.15, 0.0, 1.0);
  // a wave whose hollows are filled with billows
  let broad = clamp(billow + (1.0 - billow) * (wave * 1.25 - 0.25), 0.0, 1.0);
  textureStore(out, id, vec4f(broad, w2 * 0.6 + w3 * 0.4, w3 * 0.55 + w4 * 0.45, wave));
}
`].join(`
`)),[x,S]=[v,y].map(e=>n.createBindGroup({layout:m,entries:[{binding:0,resource:{buffer:h}},{binding:1,resource:n.createSampler(g)},{binding:2,resource:n.createSampler({...g,maxAnisotropy:16})},{binding:3,resource:n.createSampler(_)},{binding:4,resource:c.heights.view},{binding:5,resource:c.colours.view},{binding:6,resource:c.shapes.view},{binding:7,resource:l.tables.thin.view},{binding:8,resource:l.tables.many.view},{binding:9,resource:l.tables.round_sky.view},{binding:12,resource:c.globe.view},{binding:10,resource:d.waves.view},{binding:13,resource:{buffer:l.numbers}},{binding:14,resource:e.view},{binding:15,resource:b}]})),C=[ue,le,`struct Frame {
  clip: mat4x4f,        // from metres beside the eye to the screen, with the shake that smooths edges
  unclip: mat4x4f,
  still: mat4x4f,       // the same without the shake
  last: mat4x4f,        // the picture before, from metres beside the eye of then
  eye: vec3f, pixel: f32,
  eye_last: vec3f, beat: f32,
  sun: vec3f, year: f32,
  size: vec2f, shake: vec2f,
  exposure: f32, count: f32, look: f32, globe: f32,
  toward: vec3f, wind: f32,
  shade: array<mat4x4f, 3>,
  reach: vec4f,         // half the width of each shadow picture, in metres
  tune: vec4f,
  lamp: vec4f,          // the way to the Sun, or at night to the Moon, and how bright it is beside the Sun
  steep: vec4f,         // how steep the waves of each patch are, and those finer than all
}
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var smooth_stop: sampler;
@group(0) @binding(2) var fine_stop: sampler;
@group(0) @binding(3) var smooth_round: sampler;
@group(0) @binding(4) var heights: texture_2d_array<f32>;
@group(0) @binding(5) var colours: texture_2d_array<f32>;
@group(0) @binding(6) var shapes: texture_2d_array<f32>;
@group(0) @binding(7) var thin_map: texture_2d<f32>;
@group(0) @binding(8) var many_map: texture_2d<f32>;
@group(0) @binding(9) var round_sky_map: texture_2d_array<f32>;
@group(0) @binding(10) var waves_map: texture_2d_array<f32>;
@group(0) @binding(15) var roll_map: texture_3d<f32>;
@group(0) @binding(14) var sky_map: texture_2d<f32>;
@group(0) @binding(12) var globe: texture_2d_array<f32>;    // the whole Earth, and its clouds

fn thin(uv: vec2f) -> vec4f { return textureSampleLevel(thin_map, smooth_stop, uv, 0.0); }
fn many(uv: vec2f) -> vec4f { return textureSampleLevel(many_map, smooth_stop, uv, 0.0); }
fn round_sky(uv: vec2f, layer: i32) -> vec4f { return textureSampleLevel(round_sky_map, smooth_stop, uv, layer, 0.0); }

/// From metres beside the middle of the place to the globe's own space, turned so that the place is at the top.
fn on_globe(p: vec3f) -> vec3f { return vec3f(p.xy, p.z + F.globe) / F.globe; }

fn chance(p: vec2f) -> f32 {
  // interleaved gradient noise: Jimenez, 2014
  let q = p + 5.588238 * (F.count % 64.0);
  return fract(52.9829189 * fract(dot(q, vec2f(0.06711056, 0.00583715))));
}

/// Lay a flat map around the place onto the globe. \`h\` is metres above the sea.
fn lay(q: vec2f, h: f32) -> vec3f {
  let r = length(q); let a = r / F.globe;
  let s = select(sin(a) / max(r, 1e-6), 1.0 / F.globe, a < 1e-4);
  let half = sin(a * 0.5);
  return vec3f(q * s * (F.globe + h), h * cos(a) - 2.0 * F.globe * half * half);
}

/// Turn a direction of the flat map to the direction it has on the globe.
fn turn(q: vec2f, n: vec3f) -> vec3f {
  let r = length(q); if (r < 1.0) { return n; }
  let d = q / r; let a = r / F.globe; let out = vec3f(d * cos(a), -sin(a)); let side = vec3f(-d.y, d.x, 0.0); let up = vec3f(d * sin(a), cos(a));
  return out * dot(n.xy, d) + side * dot(n.xy, vec2f(-d.y, d.x)) + up * n.z;
}

/// The flat map place of a point beside the middle.
fn unlay(p: vec3f) -> vec2f {
  let v = vec3f(p.xy, p.z + F.globe); let s = length(v.xy); let a = atan2(s, v.z);
  return p.xy * select(a * F.globe / max(s, 1e-6), F.globe / v.z, a < 1e-4);
}

fn above_sea(p: vec3f) -> f32 {
  return (dot(p, p) + 2.0 * p.z * F.globe) / (length(vec3f(p.xy, p.z + F.globe)) + F.globe);
}

fn eased(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }

var<private> now: Now;

const PATCH = array<f32, 3>(397.0, 61.0, 11.0);

/// The sky as it is seen from the sea below the eye, by direction.
fn sky_uv(d: vec3f) -> vec2f {
  let e = asin(clamp(d.z, -1.0, 1.0)) / 1.5707963; return vec2f(atan2(d.y, d.x) / 6.28318530718 + 0.5, 0.5 - 0.5 * sign(e) * sqrt(abs(e)));
}
fn sky_way(uv: vec2f) -> vec3f {
  let y = 1.0 - 2.0 * uv.y; let e = sign(y) * y * y * 1.5707963; let a = (uv.x - 0.5) * 6.28318530718; return vec3f(cos(a) * cos(e), sin(a) * cos(e), sin(e));
}
`,at(13),s,`// The ground of the Earth, read from nested squares around a place that is well measured.
//
// Square k reaches 128 * 2^k metres each way from the middle of the place. Each has as many points as the next, so the
// ground is fine where people go and coarse on the far side of the sea. Beyond the last square, one picture of the whole
// Earth takes over. Everything that reads height or colour goes through this file and nothing else.

const SQUARES = 16;
const INNER = 128.0;

/// Where the middle of the squares is: east and north, in radians.
const MIDDLE = vec2f(24.02459, 37.650212) * 0.017453292519943;
/// Where the last square ends, and the picture of the whole Earth goes on.
const LAST = INNER * 32768.0;

/// Where a place of the flat map is in the picture of the whole Earth.
fn globe_uv(q: vec2f) -> vec2f {
  let r = length(q); let a = r / 6371000.0; let d = q / max(r, 1.0); let s = sin(a);
  let up = vec3f(d.x * s, d.y * s, cos(a)); let t = MIDDLE.y;
  let north = up.y * cos(t) + up.z * sin(t); let out = up.z * cos(t) - up.y * sin(t);
  let lon = MIDDLE.x + atan2(up.x, out); return vec2f(fract(lon / 6.28318530718 + 0.5), 0.5 - asin(clamp(north, -1.0, 1.0)) / 3.14159265359);
}

/// How much of the picture of the whole Earth to use.
fn beyond(q: vec2f) -> f32 { return smoothstep(0.80, 0.97, max(abs(q.x), abs(q.y)) / LAST); }

struct Spot { k: i32, next: i32, share: f32 }

/// Which square to read at a place, and how much of the next one to mix in, so that no edge shows.
fn spot(q: vec2f, step: f32, finest: f32) -> Spot {
  let reach = max(max(abs(q.x), abs(q.y)), 1.0);
  let k_in = max(ceil(log2(reach / INNER)), 0.0);
  let edge = smoothstep(0.86, 0.985, reach / (INNER * exp2(k_in)));
  let by_step = max(log2(max(step, 1e-3) / finest), 0.0);
  let k_step = floor(by_step);
  let k = min(max(k_in, k_step), f32(SQUARES - 1));
  var share = 0.0;
  if (k_in >= k) { share = edge; }
  if (k_step >= k) { share = max(share, fract(by_step)); }
  return Spot(i32(k), min(i32(k) + 1, SQUARES - 1), share);
}

fn square_uv(q: vec2f, k: i32) -> vec2f {
  let half = INNER * exp2(f32(k));
  return vec2f(q.x, -q.y) / (2.0 * half) + 0.5;
}

fn height_in(q: vec2f, k: i32) -> f32 {
  return textureSampleLevel(heights, smooth_stop, square_uv(q, k), k, 0.0).r;
}

/// Metres above the sea, for spots that are \`step\` metres apart. Below 0 is the floor of the sea.
fn ground_height(q: vec2f, step: f32) -> f32 {
  let out = beyond(q);
  if (out > 0.0) {
    let dry = textureSampleLevel(globe, smooth_stop, globe_uv(q), 0, 0.0).a;
    return mix(height_in(q, SQUARES - 1), mix(-3000.0, 300.0, dry), out);
  }
  let s = spot(q, step, 0.25);
  let a = height_in(q, s.k);
  if (s.share <= 0.0) { return a; }
  return mix(a, height_in(q, s.next), s.share);
}

struct Land { colour: vec3f, built: f32, slope: vec3f, open: f32, green: f32 }

/// Colour, slope, openness to the sky and greenness. \`dx\` and \`dy\` are how far a pixel reaches, in metres.
fn land_at(q: vec2f, dx: vec2f, dy: vec2f) -> Land {
  let s = spot(q, 0.0, 1.0);
  var a = textureSampleGrad(colours, fine_stop, square_uv(q, s.k), s.k, vec2f(dx.x, -dx.y) / (2.0 * INNER * exp2(f32(s.k))), vec2f(dy.x, -dy.y) / (2.0 * INNER * exp2(f32(s.k))));
  var b = textureSampleGrad(shapes, fine_stop, square_uv(q, s.k), s.k, vec2f(dx.x, -dx.y) / (2.0 * INNER * exp2(f32(s.k))), vec2f(dy.x, -dy.y) / (2.0 * INNER * exp2(f32(s.k))));
  if (s.share > 0.0) {
    let n = 2.0 * INNER * exp2(f32(s.next));
    a = mix(a, textureSampleGrad(colours, fine_stop, square_uv(q, s.next), s.next, vec2f(dx.x, -dx.y) / n, vec2f(dy.x, -dy.y) / n), s.share);
    b = mix(b, textureSampleGrad(shapes, fine_stop, square_uv(q, s.next), s.next, vec2f(dx.x, -dx.y) / n, vec2f(dy.x, -dy.y) / n), s.share);
  }
  let out = beyond(q);
  if (out > 0.0) {
    let size = max(length(dx), length(dy)) / 40075000.0 * f32(textureDimensions(globe).x);
    a = mix(a, vec4f(textureSampleLevel(globe, smooth_stop, globe_uv(q), 0, max(log2(size), 0.0)).rgb, 0.0), out);
    b = mix(b, vec4f(0.50196, 0.50196, 1.0, 0.3), out);
  }
  let xy = (b.xy * 255.0 - 128.0) / 127.0;
  return Land(a.rgb, a.a, vec3f(xy, sqrt(max(0.02, 1.0 - dot(xy, xy)))), b.z, b.w);
}
`,`// The clouds of the Earth. Where they are, how thick, and how high comes from a picture of the whole Earth on one day.
// What is finer than that picture is cut from rolling shapes. Places are metres from the middle of the globe.
//
// Low clouds lie between LOW and MID, high ones between MID and HIGH.

const LOW = 900.0; const MID = 3600.0; const HIGH = 11000.0;
const ROLLED = mat3x3f(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);

struct Cloud { light: vec3f, through: f32, far: f32 }

fn clouds_over(v: vec3f, wide: f32) -> vec2f {
  let up = normalize(v); let t = MIDDLE.y; let north = up.y * cos(t) + up.z * sin(t); let out = up.z * cos(t) - up.y * sin(t);
  let uv = vec2f(fract((MIDDLE.x + atan2(up.x, out)) / 6.28318530718 + 0.5), 0.5 - asin(clamp(north, -1.0, 1.0)) / 3.14159265359);
  return pow(textureSampleLevel(globe, smooth_round, uv, 1, clamp(log2(max(wide, 1.0) / 9800.0), 0.0, 6.0)).rg, vec2f(1.0 / 2.2));
}

/// How much cloud there is at a spot, 0 to 1. \`wide\` is how much a pixel or a step covers. \`fair\` strews small clouds of
/// fine weather, which the picture is too coarse to show.
fn cloud_at(v: vec3f, high: f32, over: vec2f, wide: f32, fair: f32, fine: bool) -> f32 {
  let q = ROLLED * v; let lod = clamp(log2(max(wide, 1.0) / 118.0), 0.0, 5.0);
  let vast = textureSampleLevel(roll_map, smooth_round, q / 410000.0, clamp(log2(max(wide, 1.0) / 3200.0), 0.0, 5.0));
  let wild = eased(0.30, 0.72, vast.a); let low_share = over.x * (1.0 - 0.7 * eased(0.40, 0.70, over.y));
  // from far away the picture of the day says it all, and no rolling shape is needed
  let plainly = eased(2500.0, 14000.0, wide); if (plainly >= 1.0 && over.x < 0.01) { return 0.0; }
  var cover: f32; var shape: f32;
  if (high < MID) {
    cover = clamp(max(low_share * mix(0.55 + 0.75 * wild, 1.0, plainly), fair * (0.20 + 0.80 * wild) * (1.0 - plainly)), 0.0, 1.0); let tower = eased(0.6, 0.9, over.x) * eased(0.45, 0.75, over.y);
    let top = LOW + mix(500.0, 2300.0, cover); let x = (high - LOW) / (top - LOW); shape = eased(0.0, 0.10, x) * max(eased(1.05, 0.35, x), tower); cover = max(cover, tower);
  } else {
    cover = over.x * eased(0.18, 0.55, over.y) * mix(0.6 + 0.6 * wild, 1.0, plainly); let mid = mix(4200.0, 9200.0, over.y); let half = 900.0 + 2300.0 * over.x; shape = eased(half, half * 0.35, abs(high - mid));
  }
  let smooth_ = pow(cover, 1.5) * shape * select(0.45, 0.07, high < MID); if (plainly >= 1.0) { return smooth_; }
  if (cover < 0.02 || shape <= 0.0) { return 0.0; }
  let broad = textureSampleLevel(roll_map, smooth_round, q / 15000.0, lod);  let s = mix(broad.r, vast.r, 0.32 + 0.4 * clamp(lod * 0.4, 0.0, 1.0));
  var d = clamp((s * shape - (1.0 - cover) * 0.92) / max(cover * 0.55, 0.06), 0.0, 1.0);
  d = mix(d, smooth_, plainly); if (d <= 0.0 || !fine) { return d; }
  if (wide < 900.0) {
    let small = textureSampleLevel(roll_map, smooth_round, q / 3100.0, clamp(log2(max(wide, 1.0) / 25.0), 0.0, 5.0)); let e = mix(small.g, small.b, 0.4) * eased(900.0, 200.0, wide);
    d = clamp((d - e * 0.42 * (1.0 - d * 0.6)) / (1.0 - e * 0.30), 0.0, 1.0);
  }
  return d;
}

fn cloud_thick(high: f32) -> f32 { return select(0.0035, 0.040, high < MID); }

/// Where a ray meets a ball around the middle: near and far. Both are below 0 when it does not.
fn cloud_ball(v: vec3f, d: vec3f, r: f32) -> vec2f {
  let l = length(v); let b = dot(v, d); let c = (l - r) * (l + r); let s = b * b - c; if (s < 0.0) { return vec2f(-1.0); }
  let q = -(b + select(-1.0, 1.0, b >= 0.0) * sqrt(s)); let t = vec2f(q, c / q); return vec2f(min(t.x, t.y), max(t.x, t.y));
}

fn clouds_look(eye: vec3f, d: vec3f, far: f32, pixel: f32, dice: f32, steps: i32, fair: f32) -> Cloud {
  let h = length(eye) - F.globe; let a = cloud_ball(eye, d, F.globe + LOW); let b = cloud_ball(eye, d, F.globe + MID); let c = cloud_ball(eye, d, F.globe + HIGH); let floor_ = cloud_ball(eye, d, F.globe - 200.0);
  var low = vec2f(0.0); var top = vec2f(0.0);
  if (h < LOW) { low = vec2f(a.y, b.y); top = vec2f(b.y, c.y); }
  else if (h < MID) { low = vec2f(0.0, select(b.y, a.x, a.x > 0.0)); if (a.x <= 0.0) { top = vec2f(b.y, c.y); } }
  else { let start = select(0.0, max(c.x, 0.0), h > HIGH); if (h > HIGH && c.y <= 0.0) { return Cloud(vec3f(0.0), 1.0, 1e9); } top = vec2f(start, select(c.y, b.x, b.x > 0.0)); if (b.x > 0.0) { low = vec2f(b.x, select(b.y, a.x, a.x > 0.0)); } }
  var end = far; if (floor_.x > 0.0) { end = min(end, floor_.x); } if (h < HIGH) { end = min(end, 110000.0); }
  let glance = dot(d, F.lamp.xyz); let phase = array<f32, 3>(cloud_phase(glance, 0.80), cloud_phase(glance, 0.45), cloud_phase(glance, 0.15));
  var light = vec3f(0.0); var through = 1.0; var sum = 0.0; var weight = 0.0;
  for (var part = 0; part < 2; part++) {
    let is_low = (part == 0) == (h < MID); var s = select(top, low, is_low); s.y = min(s.y, end); if (s.y <= s.x || through < 0.01) { continue; }
    let n = select(steps / 3, steps, is_low); let long = (s.y - s.x) / f32(n);
    for (var i = 0; i < n; i++) {
      let t = s.x + (f32(i) + dice) * long; let v = eye + d * t; let high = length(v) - F.globe; let wide = max(t * pixel, long * 0.35);
      let over = clouds_over(v, t * pixel); let much = cloud_at(v, high, over, wide, fair, true); if (much <= 0.0) { continue; }
      let thick = much * cloud_thick(high); let up = v / length(v);
      // how much cloud lies between here and the Sun
      var tau = 0.0; var reach = 50.0; var gone = 0.0;
      for (var k = 0; k < 5; k++) { let w = v + F.lamp.xyz * (gone + reach * 0.5); let hw = length(w) - F.globe; if (hw > LOW && hw < HIGH) { tau += cloud_at(w, hw, over, max(wide, reach), fair, k < 2) * cloud_thick(hw) * reach; } gone += reach; reach *= 2.3; }
      let sun = air_sun(v / F.globe, F.lamp.xyz) * F.lamp.w; let sky = air_sky(v / F.globe, up, F.sun);
      // light that has been sent on many times goes deeper and forgets where it came from
      var back = vec3f(0.0); var a_ = 1.0; var b_ = 1.0;
      for (var o = 0; o < 3; o++) { back += sun * a_ * phase[o] * exp(-tau * b_); a_ *= 0.62; b_ *= 0.24; }
      let x = clamp((high - LOW) / 2200.0, 0.0, 1.0); back = back * 1.55 + sky * (0.30 + 0.45 * x) + sun * max(dot(up, F.lamp.xyz), 0.0) * 0.05 * (1.0 - x);
      let pass_ = exp(-thick * long); let share = through * (1.0 - pass_); light += back * share; sum += t * share; weight += share; through *= pass_;
      if (through < 0.01) { break; }
    }
  }
  if (weight <= 0.0) { return Cloud(vec3f(0.0), 1.0, 1e9); }
  // clouds near the horizon fade, as they are too far away to be told apart
  return Cloud(light, through, sum / weight);
}
/// How much light goes on in a direction, in shares of white chalk.
fn cloud_phase(c: f32, g: f32) -> f32 {
  let one = (1.0 - g * g) / pow(max(1.0 + g * g - 2.0 * g * c, 1e-4), 1.5); let b = -0.25 * g; let two = (1.0 - b * b) / pow(max(1.0 + b * b - 2.0 * b * c, 1e-4), 1.5); return 0.25 * mix(two, one, 0.62);
}

/// How much sunlight the clouds let down to a place, 0 to 1.
fn cloud_shade(v: vec3f, fair: f32, wide: f32) -> f32 {
  let l = length(v); if (l - F.globe > MID || dot(v, F.lamp.xyz) < 0.0) { return 1.0; } var tau = 0.0; let at = array<f32, 4>(1300.0, 1900.0, 2700.0, 7600.0); let deep = array<f32, 4>(500.0, 700.0, 900.0, 3500.0);
  for (var i = 0; i < 4; i++) { let t = cloud_ball(v, F.lamp.xyz, F.globe + at[i]).y; if (t <= 0.0) { continue; } let w = v + F.lamp.xyz * t; tau += cloud_at(w, at[i], clouds_over(w, wide), max(wide * 4.0, 120.0), fair, false) * cloud_thick(at[i]) * deep[i]; }
  return 0.06 + 0.94 * exp(-tau * 0.55);
}
`,`// The face of the sea and what is under it.

struct Swell { shift: vec3f }

/// How far the water stands from where it would lie still, for a net whose corners are \`step\` metres apart.
fn sea_shift(q: vec2f, step: f32, calm: f32) -> vec3f {
  var s = vec3f(0.0);
  for (var i = 0; i < 3; i++) {
    let level = max(log2(max(step, 1e-3) * 256.0 / PATCH[i]), 0.0); if (level > 6.0) { continue; }
    s += textureSampleLevel(waves_map, smooth_round, q / PATCH[i], i, level).xyz;
  }
  return s * calm;
}

struct Face { slope: vec2f, rough: f32, tight: f32 }

/// The slope of the water within a pixel, and how much finer slopes than a pixel differ among themselves.
fn sea_face(q: vec2f, dx: vec2f, dy: vec2f, calm: f32) -> Face {
  var f = Face(vec2f(0.0), F.steep.w, 1.0); let size_ = sqrt(max(dot(dx, dx), dot(dy, dy)));
  for (var i = 0; i < 3; i++) {
    let w = PATCH[i]; let fade = eased(w * 0.6, w * 0.08, size_); var here = vec4f(0.0, 0.0, 0.0, 1.0);
    if (fade > 0.0) { here = textureSampleGrad(waves_map, smooth_round, q / w, i + 3, dx / w, dy / w); }
    f.slope += here.xy * fade; f.rough += max(mix(F.steep[i], here.z - dot(here.xy, here.xy), fade), 0.0); f.tight += (here.w - 1.0) * fade;
  }
  // wind comes in gusts. Where it is weak the water is smooth, which draws the long streaks seen from a hill
  let gust = noise(vec3f(q.x * 0.0011 + q.y * 0.0004, q.y * 0.00035 - q.x * 0.0002, 1.7)) + 0.6 * noise(vec3f(q.x * 0.0063 + q.y * 0.002, q.y * 0.0021 - q.x * 0.001, 4.1)) * eased(1500.0, 200.0, size_);
  let blow = clamp(1.0 + 0.75 * gust * eased(60000.0, 6000.0, size_), 0.35, 1.7) * calm;
  f.slope *= sqrt(blow); f.rough = max(f.rough * blow, 2e-5);
  return f;
}

/// How much light water throws back at its face: seen from this side, averaged over waves that are too small to see.
fn sea_mirror(facing: f32, rough: f32) -> f32 {
  let s = sqrt(rough); let c = clamp(1.0 - facing, 0.0, 1.0);
  return 0.02 + 0.98 * pow(c, 5.0 * exp(-2.69 * s)) / (1.0 + 22.7 * pow(s, 1.5));
}

/// What clear sea water takes from each colour in a metre. Red goes first, which is why shallow water is green and deep
/// water is blue.
const SEA_TAKES = vec3f(0.34, 0.062, 0.036);
/// What deep water sends back of the light that falls on it.
const SEA_DEEP = vec3f(0.0006, 0.0085, 0.034);

/// The bright net that waves throw on the floor of shallow water. 1 on average.
fn caustic(q: vec2f, deep: f32) -> f32 {
  if (deep <= 0.0 || deep > 14.0) { return 1.0; }
  var lap = 0.0;
  for (var i = 1; i < 3; i++) {
    let w = PATCH[i]; let e = w / 256.0 * select(1.0, 2.0, i == 2) * (1.0 + deep * 0.12); let l = log2(e * 256.0 / w);
    lap += (textureSampleLevel(waves_map, smooth_round, (q + vec2f(e, 0.0)) / w, i + 3, l).x - textureSampleLevel(waves_map, smooth_round, (q - vec2f(e, 0.0)) / w, i + 3, l).x
      + textureSampleLevel(waves_map, smooth_round, (q + vec2f(0.0, e)) / w, i + 3, l).y - textureSampleLevel(waves_map, smooth_round, (q - vec2f(0.0, e)) / w, i + 3, l).y) / (2.0 * e);
  }
  let near = min(deep, 4.0); let c = 1.0 / max(abs(1.0 + 0.25 * near * lap), 0.18);
  return mix(1.0, min(c, 5.0), eased(14.0, 4.0, deep) * eased(0.0, 0.5, deep) * 0.8);
}
`].join(`
`),w=(e,...t)=>L(n,e,[C,...t].join(`
`)),[T,E,D,ee,O,te,k,A,j,ne,re,M,N,ie,ae]=await Promise.all([w(`ground`,`const CELLS = 96.0; override CASCADE = 0; `,u,de,et,`struct Through {
  @builtin(position) clip: vec4f,
  @location(0) p: vec3f,
  @location(1) q: vec2f,
  @location(2) now: vec3f,
  @location(3) before: vec3f,
}

@vertex fn ground_net(v: Net) -> Through {
  let c = corner(v, CELLS); var o: Through;
  var h = ground_height(c.xy, c.z);
  h = select(h, h - c.w * 2e-6, h < 0.0);
  let p = lay(c.xy, h); let e = p - F.eye;
  o.p = e; o.q = c.xy; o.clip = F.clip * vec4f(e, 1.0);
  o.now = (F.still * vec4f(e, 1.0)).xyw; o.before = (F.last * vec4f(p - F.eye_last, 1.0)).xyw;
  return o;
}

@vertex fn ground_shade(v: Net, @builtin(instance_index) i: u32) -> @builtin(position) vec4f {
  let c = corner(v, CELLS);
  return F.shade[CASCADE] * vec4f(lay(c.xy, ground_height(c.xy, c.z)), 1.0);
}

@fragment fn ground_paint(v: Through) -> Painted {
  now.year = F.year; let p = v.p + F.eye; var at: Ground;
  let dx = dpdx(v.q); let dy = dpdy(v.q);
  at.up = normalize(vec3f(p.xy, p.z + F.globe)); at.metres = p; at.step = max(length(v.p) * F.pixel * select(1.0, 3.0, F.look > 0.5), 0.004);   // in the drawn world the finest grain does not show
  at.height = above_sea(p);
  return paint(ground(at, v.q, dx, dy), 0.0, v.now, v.before);
}
`),w(`stone`,`override CASCADE = 0; `,u,`// The stones of the temple. Each knows when it was set, when it fell and where it lay, so any year can be shown.

struct Stone {
  middle: vec3f, seed: f32,
  set_: f32, gone: f32, back: f32, until: f32,
  lay: vec3f, a: f32,
  roll: vec3f, b: f32,
}

fn rolled(p: vec3f, r: vec3f) -> vec3f {
  let c = cos(r); let s = sin(r);
  let x = vec3f(p.x, c.x * p.y - s.x * p.z, s.x * p.y + c.x * p.z);
  let y = vec3f(c.y * x.x + s.y * x.z, x.y, c.y * x.z - s.y * x.x);
  return vec3f(c.z * y.x - s.z * y.y, s.z * y.x + c.z * y.y, y.z);
}

struct Placed { at: vec3f, normal: vec3f, here: bool, down: f32, made: f32 }

/// How long, in years, a stone takes to be let down into its place, or to fall. Long enough to be seen when time runs.
const LOWER = 0.012;
/// In the drawn world a stone is not let down. It is drawn in its place: first as lines, then with its colour.
const DRAWING = 0.09;

fn stone_place(s: Stone, corner_: vec3f, normal: vec3f, year: f32, drawn: bool) -> Placed {
  let slow = select(LOWER, DRAWING, drawn);
  let again = year >= s.back - slow; let since = select(s.set_, s.back, again);
  let standing = year >= since - slow && (again || year < s.gone); let lying = !again && year >= s.gone && year < s.until;
  var o = Placed(vec3f(0.0), normal, standing || lying, 0.0, 1.0); if (!o.here) { return o; }
  // the sea wind wears the edges away
  let age = clamp((year - s.set_) / 2465.0, 0.0, 1.0); var p = corner_;
  let place = (s.middle + corner_) * 2.6 + s.seed * 40.0; let bite = bumps(place, FAR_ROUND); let inward = normalize(corner_ * vec3f(1.0, 1.0, 0.7) + 1e-4);
  p -= inward * age * (0.05 * eased(0.12, 0.6, bite.w) + 0.006 * (0.5 + bumps(place * 3.1, FAR_ROUND).w));
  if (lying) {
    let t = eased(0.0, LOWER, year - s.gone); let r = s.roll * t;
    o.at = mix(s.middle, s.lay, vec3f(t, t, t * t)) + rolled(p, r); o.normal = rolled(normal, r); o.down = t; return o;
  }
  let t = clamp((since - year) / slow, 0.0, 1.0); o.at = s.middle + p; if (drawn) { o.made = 1.0 - t; } else { o.at.z += 5.0 * t * t; } return o;
}

/// The marble comes from Agrileza, four kilometres away. It is white with faint grey bands, and holds no iron, so it does
/// not turn gold with age as the marble of Athens does.
fn stone_surface(local: vec3f, seed: f32, kind: f32, normal: vec3f, age: f32, up: vec3f, step: f32, wet: f32) -> Surface {
  let r = random_of(u32(seed * 65535.0), 3u); let p = local + r * 37.0; let worn = sqrt(clamp(age / 2465.0, 0.0, 1.0));
  let tilt = normalize(vec3f(r.x - 0.5, r.y - 0.5, 1.4)); let warp = bumps(p * 1.4, FAR_ROUND);
  let band = bumps(vec3f(dot(p, tilt) * 7.0 + warp.w * 1.6, p.xy * 0.35), FAR_ROUND).w * seen_at(0.14, step) + 0.5 * bumps(vec3f(dot(p, tilt) * 23.0 + warp.w * 4.0, p.xy * 0.8), FAR_ROUND).w * seen_at(0.04, step);
  let face = grain(p, 0.42, 0.62, step, 9); let fine = grain(p, 0.03, 0.7, step, 4);
  var s = plain(vec3f(0.71, 0.69, 0.655), normal); s.rough = 0.55;
  if (kind > 2.5) {
    // grey and yellow limestone of the older temple, and the fill between the walls
    let c = cells(p * 9.0); let pit = eased(0.35, 0.1, c.near) * seen_at(0.11, step);
    let earth = kind > 3.5; var base = mix(vec3f(0.46, 0.39, 0.28), vec3f(0.52, 0.49, 0.43), r.z); if (earth) { base = mix(vec3f(0.25, 0.19, 0.12), vec3f(0.36, 0.31, 0.22), eased(-0.3, 0.3, face.high)); }
    base = mix(base, vec3f(0.50, 0.47, 0.42), worn * 0.4);
    s.colour = base * (1.0 + 0.55 * face.high + 0.25 * fine.high) * (1.0 - 0.45 * pit); let bend = face.slope * 0.28 + fine.slope * 0.05; s.normal = normalize(normal - (bend - normal * dot(bend, normal)));
    s.rough = 0.95; s.open = clamp(0.92 + 0.5 * face.high - 0.4 * pit, 0.3, 1.0); return s;
  }
  var stone = s.colour * (0.95 + 0.10 * r.x) * mix(vec3f(1.0), vec3f(0.76, 0.80, 0.84), eased(0.02, 0.5, band) * (0.25 + 0.4 * r.z));
  // what two thousand years do: pits, a grey crust where rain does not reach, and lichen where it does
  let c = cells(p * vec3f(24.0, 24.0, 17.0)); let pit = eased(0.42, 0.12, c.near) * eased(0.35, 0.8, c.own.x) * seen_at(0.04, step) * worn;
  let rain = eased(-0.25, 0.55, normal.z + 0.5 * face.high); let crust = eased(0.02, 0.45, face.high + 0.35 * warp.w - 0.25 * normal.z) * worn;
  stone = mix(stone, stone * vec3f(0.90, 0.85, 0.76), worn * (0.55 + 0.45 * r.y)); stone *= 1.0 - 0.34 * crust; stone *= 1.0 - 0.35 * pit;
  let l = cells(p * 3.3 + warp.xyz * 0.12); let spot_ = eased(0.34, 0.2, l.near + 0.16 * fine.high) * eased(0.72, 0.9, l.own.y) * worn * seen_at(0.1, step);
  stone = mix(stone, mix(vec3f(0.42, 0.40, 0.35), vec3f(0.50, 0.33, 0.10), step_up(0.8, l.own.z)), spot_ * 0.6 * rain);
  // colour was brushed on the parts above the beam. It wore off in some hundred years
  if (kind > 0.5) {
    let left = clamp(1.15 - age / 420.0 + 0.6 * face.high, 0.0, 1.0); let paint_ = select(vec3f(0.030, 0.085, 0.27), vec3f(0.33, 0.055, 0.035), kind > 1.5) * (0.92 + 0.3 * fine.high);
    stone = mix(stone, paint_, left * 0.94);
  }
  let bend = (face.slope * 0.30 + c.toward * pit * 6.0) * worn + fine.slope * mix(0.012, 0.07, worn);
  s.colour = stone * (1.0 + 0.10 * face.high * worn + 0.05 * fine.high); s.normal = normalize(normal - (bend - normal * dot(bend, normal))); s.rough = mix(0.5, 0.88, worn);
  s.open = clamp(1.0 - 0.5 * pit + 0.35 * face.high * worn, 0.35, 1.0); return s;
}
fn step_up(edge: f32, x: f32) -> f32 { return select(0.0, 1.0, x >= edge); }
`,et,`@group(1) @binding(0) var<storage, read> stones: array<Stone>;

const FRONT = vec2f(0.96726, -0.25376);       // the way that the temple looks
const FLOOR_HIGH = 71.28;

struct Hewn { @location(0) at: vec3f, @location(1) normal: vec3f, @location(2) own: vec2f }
struct Shown {
  @builtin(position) clip: vec4f, @location(0) p: vec3f, @location(1) normal: vec3f, @location(2) local: vec3f,
  @location(3) @interpolate(flat) own: vec4f, @location(4) now: vec3f, @location(5) before: vec3f, @location(6) @interpolate(flat) made: f32,
}

fn to_world(p: vec3f) -> vec3f { return vec3f(FRONT * p.x + vec2f(-FRONT.y, FRONT.x) * p.y, p.z); }
fn from_world(p: vec3f) -> vec3f { return vec3f(dot(p.xy, FRONT), dot(p.xy, vec2f(-FRONT.y, FRONT.x)), p.z); }

@vertex fn stone_net(v: Hewn) -> Shown {
  let s = stones[u32(v.own.y)]; let k = stone_place(s, v.at, v.normal, F.year, F.look > 0.5); var o: Shown; if (!k.here) { o.clip = vec4f(2.0, 2.0, 2.0, 1.0); return o; }
  let p = to_world(k.at) + vec3f(0.0, 0.0, FLOOR_HIGH); let e = p - F.eye; o.p = e; o.clip = F.clip * vec4f(e, 1.0); o.normal = to_world(k.normal); o.local = v.at; o.own = vec4f(s.seed, v.own.x, F.year - s.set_, k.down);
  o.made = k.made; o.now = (F.still * vec4f(e, 1.0)).xyw; o.before = (F.last * vec4f(p - F.eye_last, 1.0)).xyw; return o;
}
@vertex fn stone_shade(v: Hewn) -> @builtin(position) vec4f {
  let s = stones[u32(v.own.y)]; let k = stone_place(s, v.at, v.normal, F.year, F.look > 0.5); if (!k.here || k.made < 0.55) { return vec4f(2.0, 2.0, 2.0, 1.0); }
  return F.shade[CASCADE] * vec4f(to_world(k.at) + vec3f(0.0, 0.0, FLOOR_HIGH), 1.0);
}
@fragment fn stone_paint(v: Shown) -> Painted {
  let n = from_world(normalize(v.normal)); var s = stone_surface(v.local, v.own.x, v.own.y, n, v.own.z, vec3f(0.0, 0.0, 1.0), max(length(v.p) * F.pixel * select(1.0, 3.0, F.look > 0.5), 0.0008), 0.0);
  s.normal = to_world(s.normal); return paint(s, 0.55 + 0.45 * v.made, v.now, v.before);
}
`),w(`shrub`,`override CASCADE = 0; `,`// How a shrub stands, moves and looks.

struct Grown { at: vec3f, normal: vec3f, inner: f32 }

/// \`at\` is a corner of the dome. \`own\` is a number that belongs to this shrub alone, from 0 to 1.
fn shrub_place(at: vec3f, out: vec3f, radius: f32, own: f32, beat: f32) -> Grown {
  let a = own * 6.2831853; let c = cos(a); let s = sin(a); let tall = mix(0.62, 1.15, fract(own * 17.31));
  let turned = vec3f(at.x * c - at.y * s, at.x * s + at.y * c, at.z * tall); let n = normalize(vec3f(out.x * c - out.y * s, out.x * s + out.y * c, out.z / tall + 0.15));
  // the wind moves the whole shrub slowly and its sprays quickly. All of it repeats after sixteen seconds
  let t = beat * 6.2831853 / 16.0; let w = at.z * at.z * 0.05 * (sin(t * 5.0 + own * 40.0) + 0.6 * sin(t * 11.0 + own * 90.0)) + 0.012 * sin(t * 37.0 + at.x * 9.0 + own * 55.0) * at.z;
  return Grown((turned + vec3f(w * 0.4, -w, 0.0)) * radius, n, clamp(length(at * vec3f(1.0, 1.0, 1.25)), 0.0, 1.0));
}

fn shrub_surface(leaf: vec4f, n: vec3f, own: f32, inner: f32, high: f32) -> Surface {
  // mastic is deep green, burnet is greyish and brown at the end of a dry summer
  let sort_ = fract(own * 7.77); let green = mix(vec3f(0.040, 0.062, 0.020), vec3f(0.066, 0.088, 0.030), fract(own * 31.7)); let dry = mix(vec3f(0.115, 0.100, 0.058), vec3f(0.095, 0.105, 0.062), fract(own * 13.1));
  var colour = mix(green, dry, step(0.62, sort_)) * (0.35 + 1.7 * leaf.r); colour = mix(colour, vec3f(0.10, 0.075, 0.05), leaf.b);
  var s = plain(colour, n); s.rough = 0.62; s.through = colour * vec3f(1.1, 1.25, 0.5) * (1.0 - leaf.b) * 0.9; s.open = clamp(0.22 + 0.80 * inner * inner * (0.45 + 0.55 * clamp(high * 1.4, 0.0, 1.0)), 0.1, 1.0); s.cover = leaf.a; return s;
}
`,et,`@group(1) @binding(0) var leaf_map: texture_2d<f32>;

struct Sprig { @location(0) at: vec3f, @location(1) out: vec3f, @location(2) uv: vec2f, @location(3) stand: vec3f, @location(4) own: vec2f }
struct Leafy { @builtin(position) clip: vec4f, @location(0) p: vec3f, @location(1) normal: vec3f, @location(2) uv: vec2f, @location(3) more: vec3f, @location(4) now: vec3f, @location(5) before: vec3f }

fn sized(stand: vec3f, own: vec2f) -> f32 { let d = distance(stand, F.eye); return own.x * 65.535 * eased(900.0, 640.0, d); }

@vertex fn shrub_net(v: Sprig) -> Leafy {
  let r = sized(v.stand, v.own); let g = shrub_place(v.at, v.out, r, v.own.y, F.beat); let e = v.stand + g.at - F.eye; var o: Leafy;
  o.p = e; o.clip = F.clip * vec4f(e, 1.0); o.normal = g.normal; o.uv = v.uv; o.more = vec3f(v.own.y, g.inner, v.at.z); o.now = (F.still * vec4f(e, 1.0)).xyw; o.before = (F.last * vec4f(v.stand + g.at - F.eye_last, 1.0)).xyw; return o;
}
struct Dark { @builtin(position) clip: vec4f, @location(0) uv: vec2f }
@vertex fn shrub_shade(v: Sprig) -> Dark {
  let g = shrub_place(v.at, v.out, sized(v.stand, v.own), v.own.y, F.beat); return Dark(F.shade[CASCADE] * vec4f(v.stand + g.at, 1.0), v.uv);
}
@fragment fn shrub_dark(v: Dark) { if (textureSample(leaf_map, smooth_stop, v.uv).a < 0.35) { discard; } }

@fragment fn shrub_paint(v: Leafy, @builtin(front_facing) front: bool) -> Painted {
  let size_ = max(fwidth(v.uv.x), fwidth(v.uv.y)) * f32(textureDimensions(leaf_map).x); var leaf = textureSampleLevel(leaf_map, smooth_stop, v.uv, clamp(log2(max(size_, 1.0)) - 0.5, 0.0, 5.0));
  // far leaves are smaller than a pixel. Their share of it is met by chance, which the many pictures even out
  if (leaf.a < mix(0.42, 0.12 + 0.6 * chance(v.clip.xy + v.more.x * 91.0), clamp(size_ - 1.0, 0.0, 1.0))) { discard; }
  leaf = vec4f(leaf.rgb / max(leaf.a, 0.05), leaf.a);
  let face = normalize(cross(dpdx(v.p), dpdy(v.p))) * -1.0; let along = normalize(cross(face, vec3f(0.31, 0.2, 0.93)));
  let n = normalize(normalize(v.normal) + 0.4 * select(-face, face, dot(face, v.normal) > 0.0) + (leaf.g - 0.5) * 1.1 * along);
  let s = shrub_surface(leaf, n, v.more.x, v.more.y, v.more.z); return paint(s, 0.3, v.now, v.before);
}
`),w(`grass`,`// Where dry grass stands on the headland, how it moves and how it looks.

struct Blade { at: vec3f, normal: vec3f, along: f32 }

/// How tall a tuft at this place is, in metres. 0 where none grows. \`r\` are three numbers that belong to the tuft.
fn grass_tall(q: vec2f, land: Land, high: f32, r: vec3f) -> f32 {
  let clump = bumps(vec3f(q * 0.32, 3.0), FAR_ROUND).w + 0.6 * bumps(vec3f(q * 0.9, 8.0), FAR_ROUND).w;
  let steep = eased(0.80, 0.93, land.slope.z); let shore = eased(5.0, 12.0, high);
  let much = steep * shore * (1.0 - land.built) * eased(-0.42, 0.30, clump + 0.25 * land.green) ;
  return select(0.0, (0.15 + 0.30 * r.y * r.y + 0.20 * clump) * mix(0.5, 1.0, much), r.x < 0.08 + 0.92 * much);
}

fn grass_place(root: vec2f, turn_: f32, lean: f32, along: f32, across: f32, tall: f32, r: vec3f, place: vec2f, beat: f32) -> Blade {
  let a = turn_ + r.z * 6.283; let d = vec2f(cos(a), sin(a)); let side = vec2f(-d.y, d.x);
  // gusts run over the ground with the wind. All of it repeats after sixteen seconds
  let t = beat * 6.2831853 / 16.0; let gust = sin(t * 4.0 + dot(place, vec2f(0.11, 0.35))) + 0.5 * sin(t * 9.0 + dot(place, vec2f(0.5, 0.9)) + r.x * 5.0) + 0.25 * sin(t * 31.0 + r.y * 60.0);
  let bend = lean * along * along; let push = vec2f(-0.05, -0.16) * (1.0 + 0.7 * gust) * along * along;
  let spin = vec2f(root.x * cos(r.z * 9.0) - root.y * sin(r.z * 9.0), root.x * sin(r.z * 9.0) + root.y * cos(r.z * 9.0));
  let flat_ = spin * 1.25 + d * bend + push + side * across; let z = along * (1.0 - 0.35 * lean * along);
  return Blade(vec3f(flat_ * tall, z * tall), normalize(vec3f(d * -0.5 + side * across * 6.0, 0.9)), along);
}

fn grass_surface(n: vec3f, along: f32, r: vec3f, own: f32) -> Surface {
  let straw = mix(vec3f(0.46, 0.345, 0.175), vec3f(0.36, 0.30, 0.19), r.x); let old = vec3f(0.30, 0.27, 0.235);
  var colour = mix(straw, old, eased(0.6, 1.0, r.y) * 0.8) * (0.55 + 0.6 * along) * (0.8 + 0.4 * own);
  var s = plain(colour, n); s.rough = 0.75; s.through = colour * vec3f(0.95, 0.85, 0.6) * 0.75; s.open = 0.30 + 0.70 * along; return s;
}
`,et,`struct Reed { @location(0) root: vec4f, @location(1) more: vec4f, @builtin(instance_index) which: u32 }
struct Reedy { @builtin(position) clip: vec4f, @location(0) normal: vec3f, @location(1) more: vec2f, @location(2) r: vec3f, @location(3) now: vec3f, @location(4) before: vec3f }

/// Ground that is built over: its middle, half its size, and the way it runs.
override CLEAR_X = 0.0; override CLEAR_Y = 0.0; override CLEAR_LONG = 0.0; override CLEAR_WIDE = 0.0; override CLEAR_TURN = 0.0;

struct Growing { at: vec3f, normal: vec3f, r: vec3f, along: f32 }
fn growing(v: Reed) -> Growing {
  // the number of a tuft says which patch it is in. Patches are 8 m wide
  let patch_ = v.which >> 10u; let r = random_of(v.which, 11u); let r2 = random_of(v.which, 12u);
  let q = (vec2f(f32(patch_ & 255u), f32(patch_ >> 8u)) + r2.xy) * 8.0 - 1024.0;
  let e = q - vec2f(CLEAR_X, CLEAR_Y); let c = cos(CLEAR_TURN); let s = sin(CLEAR_TURN); let clear_ = abs(e.x * s + e.y * c) < CLEAR_LONG && abs(e.x * c - e.y * s) < CLEAR_WIDE;
  var land: Land; let k = i32(max(ceil(log2(max(max(abs(q.x), abs(q.y)), 1.0) / INNER)), 0.0)); let uv = square_uv(q, k);
  let a = textureSampleLevel(colours, smooth_stop, uv, k, 2.0); let b = textureSampleLevel(shapes, smooth_stop, uv, k, 1.0); let xy = (b.xy * 255.0 - 128.0) / 127.0;
  land.colour = a.rgb; land.built = a.a; land.slope = vec3f(xy, sqrt(max(0.02, 1.0 - dot(xy, xy)))); land.open = b.z; land.green = b.w;
  let h = ground_height(q, 0.1); let p = lay(q, h); let far = distance(p, F.eye);
  // the farther, the fewer: tufts sink into the ground one by one
  let last_ = mix(60.0, 150.0, r2.z); let tall = select(grass_tall(q, land, h, r), 0.0, clear_) * eased(last_, last_ * 0.75, far);
  let g = grass_place(v.root.xy, v.root.z, v.root.w, v.more.x, v.more.y * max(1.0, far * F.pixel * 19.0), tall, r, q, F.beat);
  return Growing(p + g.at - vec3f(0.0, 0.0, 0.01), g.normal, r, g.along);
}
@vertex fn grass_net(v: Reed) -> Reedy {
  let g = growing(v); let e = g.at - F.eye; var o: Reedy; o.clip = F.clip * vec4f(e, 1.0); o.normal = g.normal; o.more = vec2f(g.along, v.more.w); o.r = g.r;
  o.now = (F.still * vec4f(e, 1.0)).xyw; o.before = (F.last * vec4f(g.at - F.eye_last, 1.0)).xyw; return o;
}
@vertex fn grass_shade(v: Reed) -> @builtin(position) vec4f { return F.shade[0] * vec4f(growing(v).at, 1.0); }
@fragment fn grass_paint(v: Reedy) -> Painted { return paint(grass_surface(normalize(v.normal), v.more.x, v.r, v.more.y), 0.3, v.now, v.before); }
`),w(`clouds`,I,`// The clouds, at half the size of the picture. They are laid over it with the air.

@group(1) @binding(0) var g_depth: texture_depth_2d;
struct Drift { @location(0) light: vec4f, @location(1) far: vec4f }

@fragment fn drift(v: Full) -> Drift {
  let z = textureLoad(g_depth, vec2i(v.at.xy) * 2, 0); var far = 1e9; if (z > 0.0) { let l = length(spot_at(v.uv, z)); if (l > 1500.0) { far = l; } }
  let c = clouds_look(F.eye + vec3f(0.0, 0.0, F.globe), way(v.uv), far, F.pixel * 2.0, chance(v.at.xy), 36, F.tune.y); return Drift(vec4f(c.light, c.through), vec4f(log2(max(c.far, 1.0)), c.through, 0.0, 1.0));
}
`),w(`stars`,`// The stars as a hand draws them on a dark page: points of chalk, and for the brightest ones four fine rays.

struct StarMark { size: f32, light: f32, rays: f32 }

/// How large and how bright a star is drawn, by its magnitude. Sizes are in fine lines of the page.
fn star_spark(magnitude: f32) -> StarMark {
  if (magnitude > 7.99) { return StarMark(0.72, 0.42, 0.0); }       // the dust of the Milky Way
  let b = clamp((6.5 - magnitude) / 8.0, 0.0, 1.0); return StarMark(0.75 + 4.6 * b * b, clamp(0.45 + 0.13 * (6.0 - magnitude), 0.20, 1.0), eased(2.2, 0.0, magnitude));
}
/// \`bv\` is how much redder than blue-white it is, from -0.4 to 2.
fn star_colour(bv: f32) -> vec3f {
  return mix(mix(vec3f(0.72, 0.84, 1.12), vec3f(1.0, 0.95, 0.84), eased(-0.2, 0.65, bv)), vec3f(1.10, 0.74, 0.46), eased(0.6, 1.8, bv));
}
`,`// Laid on the page after everything else, where there is nothing but dark sky.

@group(1) @binding(0) var seen: texture_2d<f32>;
@group(1) @binding(1) var g_depth: texture_depth_2d;
@group(1) @binding(2) var cloud_far: texture_2d<f32>;

struct Turned { x: vec4f, y: vec4f, z: vec4f }
@group(1) @binding(3) var<uniform> SKY: Turned;      // from the equator of the year 2000 to east, north and up

struct Lit { @builtin(position) clip: vec4f, @location(0) at: vec2f, @location(1) @interpolate(flat) colour: vec4f, @location(2) @interpolate(flat) shape: vec2f }

@vertex fn star(@builtin(vertex_index) i: u32, @location(0) way_: vec4f, @location(1) more: vec4<u32>) -> Lit {
  let d = normalize(SKY.x.xyz * way_.x + SKY.y.xyz * way_.y + SKY.z.xyz * way_.z); let m = f32(more.w & 1023u) * 0.01 - 2.0; let bv = f32(more.w >> 10u) / 63.0 * 2.4 - 0.4; let s = star_spark(m);
  let far = F.still * vec4f(d * 1e6, 1.0); var o: Lit; if (far.w <= 0.0) { o.clip = vec4f(2.0, 2.0, 2.0, 1.0); return o; }
  let fine_ = max(F.size.y / 1050.0, 1.0); let half = (s.size + 1.0 + s.rays * 9.0) * fine_; let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0;
  // the air dims those near the horizon, and they twinkle a little when seen through it. All of it repeats after sixteen seconds
  let low = above_sea(F.eye) < 60000.0; let lift = dot(d, normalize(vec3f(F.eye.xy, F.eye.z + F.globe))); let r = random_of(u32(way_.x * 9e4 + 1e5) * 7u + more.w, 5u);
  let twinkle = select(1.0, eased(0.0, 0.25, lift) * (0.88 + 0.12 * sin(6.2831853 * (F.beat / 16.0 * floor(12.0 + r.x * 30.0) + r.y))), low);
  o.clip = vec4f(far.xy / far.w + q * half * 2.0 / F.size, 0.5, 1.0); o.at = q * half / fine_; o.colour = vec4f(star_colour(bv), s.light * twinkle); o.shape = vec2f(s.size, s.rays); return o;
}
@fragment fn star_paint(v: Lit) -> @location(0) vec4f {
  let px = vec2i(v.clip.xy); if (textureLoad(g_depth, px, 0) > 0.0) { discard; }
  let c = textureLoad(seen, px, 0).rgb * exp2(F.exposure + 0.8); let day = dot(c, vec3f(0.2126, 0.7152, 0.0722)); let clear_ = textureSampleLevel(cloud_far, smooth_stop, v.clip.xy / F.size, 0.0).g;
  let r = length(v.at); let a = abs(v.at); let core = clamp(v.shape.x - r + 0.5, 0.0, 1.0) * min(v.shape.x, 1.0); let ray = v.shape.y * max(clamp(0.8 - a.x, 0.0, 1.0) * eased(9.0, 1.0, a.y), clamp(0.8 - a.y, 0.0, 1.0) * eased(9.0, 1.0, a.x)) * 0.7;
  let much = max(core, ray) * v.colour.a * clear_ * eased(0.09, 0.01, day); return vec4f(pow(v.colour.rgb, vec3f(2.2)) * much, 0.0);
}
`),w(`water`,`const CELLS = 96.0; `,I,tt,de,`@group(1) @binding(0) var lit: texture_2d<f32>;
@group(1) @binding(1) var g_depth: texture_depth_2d;
@group(1) @binding(4) var shade_map: texture_depth_2d_array;
@group(1) @binding(5) var shade_near: sampler_comparison;

struct Wet { @builtin(position) clip: vec4f, @location(0) p: vec3f, @location(1) q: vec2f, @location(2) now: vec3f, @location(3) before: vec3f }

fn calmed(deep: f32) -> f32 { return clamp(deep * 0.5 + 0.12, 0.0, 1.0); }

@vertex fn sea_net(v: Net) -> Wet {
  let c = corner(v, CELLS); var o: Wet; var at = c.xy; var h = 0.0;
  if (c.z < 60.0) { let s = sea_shift(c.xy, c.z, calmed(-ground_height(c.xy, c.z))); at += s.xy; h = s.z; }
  let p = lay(at, h); let e = p - F.eye; o.p = e; o.q = c.xy; o.clip = F.clip * vec4f(e, 1.0);
  o.now = (F.still * vec4f(e, 1.0)).xyw; o.before = (F.last * vec4f(p - F.eye_last, 1.0)).xyw; return o;
}

struct Water { @location(0) light: vec4f, @location(1) moved: vec2f }

@fragment fn sea_paint(v: Wet) -> Water {
  let q = v.q; let dx = dpdx(q); let dy = dpdy(q); let far = length(v.p); let toward = v.p / far; let p = v.p + F.eye; let px = vec2i(v.clip.xy); let uv = v.clip.xy / F.size;
  let up = normalize(vec3f(p.xy, p.z + F.globe)); let g = on_globe(p); let floor_ = ground_height(q, max(length(dx), length(dy))); let deep = max(above_sea(p) - floor_, 0.0);
  let face = sea_face(q, dx, dy, calmed(deep)); var n = turn(q, normalize(vec3f(-face.slope, 1.0)));
  // a wave never shows its back
  let back = dot(n, -toward); if (back < 0.02) { n = normalize(n - toward * (0.02 - back)); }
  let facing = max(dot(n, -toward), 0.02); let dice = chance(v.clip.xy);
  let sun = air_sun(g, F.lamp.xyz) * F.lamp.w; var seen = 1.0; if (sun.r > 1e-10) { seen = past_hills(p + up * 0.5, max(6.0, far * 0.01), dice); if (far < 1200.0) { seen *= past_things(p, up, dice * 6.283); } }
  let above = air_sky(g, up, F.sun); let falls = sun * seen * max(dot(up, F.lamp.xyz), 0.0) + above;

  // what lies under it, bent towards the eye
  let bent = refract(toward, n, 0.75); let steep = max(-dot(bent, up), 0.2); let long = deep / steep;
  let sun_long = deep / sqrt(1.0 - (1.0 - pow(max(dot(up, F.lamp.xyz), 0.0), 2.0)) * 0.5625);
  var under = vec3f(0.0);
  if (deep < 70.0) {
    let to = F.still * vec4f(v.p + bent * min(long, 30.0), 1.0); var look = to.xy / to.w * vec2f(0.5, -0.5) + 0.5;
    if (any(look < vec2f(0.0)) || any(look > vec2f(1.0)) || textureLoad(g_depth, vec2i(look * F.size), 0) > v.clip.z) { look = uv; }
    under = textureSampleLevel(lit, smooth_stop, look, 0.0).rgb * exp(-SEA_TAKES * (long + sun_long));
  }
  let body = SEA_DEEP * falls * (1.0 - exp(-SEA_TAKES * 2.0 * long));

  // what it throws back
  let much = sea_mirror(facing, face.rough); var r = reflect(toward, n); let lift = dot(r, up); r = normalize(r + up * (max(0.0, 0.03 - lift) + 0.6 * sqrt(face.rough) * (1.0 - max(lift, 0.0)))); var sky: vec3f;
  let wide = eased(40000.0, 200000.0, far);
  if (wide < 1.0) { sky = textureSampleLevel(sky_map, smooth_round, sky_uv(r), 0.0).rgb; }
  if (wide > 0.0) { sky = mix(sky, air_look(g + up * 1e-6, r, 1e9, F.sun, 6, 0.5).light, wide); }
  // the glitter of the Sun: how many small faces are tilted just so
  let h = normalize(F.lamp.xyz - toward); let hz = max(dot(h, up), 0.01); let east = turn(q, vec3f(1.0, 0.0, 0.0)); let north = turn(q, vec3f(0.0, 1.0, 0.0));
  let tilt = -vec2f(dot(h, east), dot(h, north)) / hz - face.slope; let s2 = face.rough + 2.2e-5;
  let glint = sun * seen * exp(-dot(tilt, tilt) / s2) / s2 * (0.02 + 0.98 * pow(1.0 - max(dot(h, -toward), 0.0), 5.0)) / (4.0 * max(facing, sqrt(face.rough) * 0.5) * hz * hz * hz * hz);

  // foam where crests fold over, and where the sea meets the rock
  let size_ = max(length(dx), length(dy)); let near = eased(400.0, 60.0, size_ * 1500.0); var white = eased(0.38, 0.12, face.tight) * 0.7;
  let lace = 0.5 + 0.5 * noise(vec3f(q * 1.7, F.beat * 0.25)) + 0.35 * noise(vec3f(q * 6.1, F.beat * 0.4)); let wash = 0.5 + 0.5 * sin(F.beat * 6.28318 / 8.0 + 4.0 * noise(vec3f(q * 0.045, 3.0)));
  let edge = eased(0.15 + 0.9 * wash, 0.0, deep) + 0.55 * eased(3.0, 0.3, deep) * eased(0.62, 0.95, lace);
  white = clamp(max(white, edge * eased(0.25, 0.75, lace + edge * 0.35)), 0.0, 0.92) * eased(6000.0, 1500.0, far);
  var out = mix(under + body, sky, much) + glint; out = mix(out, vec3f(0.78, 0.80, 0.81) * falls, white);
  return Water(vec4f(out, 1.0), (v.now.xy / v.now.z - v.before.xy / v.before.z) * vec2f(0.5, -0.5));
}
`),w(`air`,I,`// The air between the eye and everything else, and the sky where there is nothing else.

@group(1) @binding(0) var lit: texture_2d<f32>;
@group(1) @binding(1) var g_depth: texture_depth_2d;
@group(1) @binding(2) var cloud_light: texture_2d<f32>;
@group(1) @binding(3) var cloud_far: texture_2d<f32>;

/// Lay the clouds over what is behind them, with the air that lies before them.
fn clouded(behind: vec3f, far: f32, v: Full, toward: vec3f, dice: f32) -> vec3f {
  let c = textureSampleLevel(cloud_light, smooth_stop, v.uv, 0.0); if (c.a > 0.998) { return behind; }
  let size_ = vec2i(textureDimensions(cloud_far)); let d = exp2(textureLoad(cloud_far, min(vec2i(v.at.xy) / 2, size_ - 1), 0).r); if (d >= far || d > 1e8) { return behind; }
  let air = air_look(on_globe(F.eye), toward, d / F.globe, F.sun, 10, dice); return behind * c.a + c.rgb * air.through + air.light * (1.0 - c.a);
}

/// The face of the Sun. It is a little darker towards its edge.
fn sun_disc(toward: vec3f) -> vec3f {
  let a = length(cross(toward, F.sun)); if (dot(toward, F.sun) < 0.0 || a > 0.00475) { return vec3f(0.0); }
  let m = sqrt(max(0.0, 1.0 - pow(a / 0.00465, 2.0))); return vec3f(46000.0) * (1.0 - vec3f(0.5, 0.6, 0.75) * (1.0 - m)) * eased(0.00475, 0.0045, a);
}

@fragment fn through_air(v: Full) -> @location(0) vec4f {
  let px = vec2i(v.at.xy); let z = textureLoad(g_depth, px, 0); let toward = way(v.uv); let dice = chance(v.at.xy); let eye = on_globe(F.eye);
  if (z <= 0.0) { let sky = air_look(eye, toward, 1e9, F.sun, 28, dice); return vec4f(clouded(sky.light + sun_disc(toward) * sky.through, 1e12, v, toward, dice), 1.0); }
  // from a height the drawn world sees farther through the haze, or the land would lose its colours
  let far = length(spot_at(v.uv, z)); let clear_ = select(1.0, mix(1.0, 0.38, eased(1200.0, 7000.0, above_sea(F.eye)) * eased(900000.0, 200000.0, above_sea(F.eye))), F.look > 0.5); let air = air_look(eye, toward, far * clear_ / F.globe, F.sun, 14, dice);
  return vec4f(clouded(textureLoad(lit, px, 0).rgb * air.through + air.light, far, v, toward, dice), 1.0);
}

/// The whole sky as the sea below the eye sees it, for the sea to throw back.
@fragment fn sky_round(v: Full) -> @location(0) vec4f {
  let at = lay(unlay(F.eye), 3.0); let d = sky_way(v.uv); let sky = air_look(on_globe(at), d, 1e9, F.sun, 24, 0.5).light; if (d.z < 0.0) { return vec4f(sky, 1.0); }
  let c = clouds_look(at + vec3f(0.0, 0.0, F.globe), d, 1e9, 0.02, 0.5, 14, F.tune.y); if (c.through > 0.998) { return vec4f(sky, 1.0); }
  let air = air_look(on_globe(at), d, c.far / F.globe, F.sun, 8, 0.5); return vec4f(sky * c.through + c.light * air.through + air.light * (1.0 - c.through), 1.0);
}
`),w(`open`,I,`// How open each spot is to the sky, as far as the picture itself can tell: how high the things around it rise.
// After "Practical Realtime Strategies for Accurate Indirect Occlusion", Jimenez and others, 2016.

@group(1) @binding(0) var g_normal: texture_2d<f32>;
@group(1) @binding(1) var g_depth: texture_depth_2d;

fn seen_spot(px: vec2f) -> vec3f {
  let z = textureLoad(g_depth, vec2i(clamp(px, vec2f(0.0), F.size - 1.0)), 0); return spot_at((floor(px) + 0.5) / F.size, max(z, 1e-9));
}

/// The picture is half as large as the others.
fn whole_px(v: Full) -> vec2i { return vec2i(v.at.xy) * 2; }

/// Red is how open a spot is, and green how much sunlight the clouds let down to it.
@fragment fn openness(v: Full) -> @location(0) vec4f {
  let z = textureLoad(g_depth, whole_px(v), 0); if (z <= 0.0) { return vec4f(1.0); }
  let rel = spot_at((vec2f(whole_px(v)) + 0.5) / F.size, z); return vec4f(open_at(v), cloud_shade(rel + F.eye + vec3f(0.0, 0.0, F.globe), F.tune.y, length(rel) * F.pixel), 0.0, 1.0);
}

fn open_at(v: Full) -> f32 {
  let px = whole_px(v); let mid = vec2f(px) + 0.5; let z = textureLoad(g_depth, px, 0);
  let p = spot_at(mid / F.size, z); let far = length(p); let to_eye = -p / far; let n = normalize(textureLoad(g_normal, px, 0).xyz);
  // a hollow is looked at within four metres of a near spot, and wider for far ones
  let round_ = max(4.0, far * 0.02); let wide = min(round_ / (far * F.pixel), F.size.y * 0.16); if (wide < 2.0) { return 1.0; }
  let spin = chance(v.at.xy) * PI_AIR; let start = fract(chance(v.at.yx + 17.0) * 7.31); var sum = 0.0;
  let right = normalize(cross(vec3f(0.0, 0.0, 1.0), to_eye) + vec3f(1e-5, 0.0, 0.0)); let top = cross(to_eye, right);
  const SLICES = 3; const STEPS = 6;
  for (var s = 0; s < SLICES; s++) {
    let a = spin + f32(s) * PI_AIR / f32(SLICES); let d = vec2f(cos(a), sin(a));
    let along = right * d.x - top * d.y;
    let axis = normalize(cross(along, to_eye)); let flat_n = n - axis * dot(n, axis); let size_n = max(length(flat_n), 1e-4);
    let side = cross(to_eye, axis); let g = sign(dot(flat_n, -side)) * acos(clamp(dot(flat_n, to_eye) / size_n, -1.0, 1.0));
    var least = vec2f(cos(g + PI_AIR * 0.5), cos(g - PI_AIR * 0.5));
    for (var i = 0; i < STEPS; i++) {
      let t = (f32(i) + start) / f32(STEPS); let off = d * (t * t * wide + 1.2);
      for (var k = 0; k < 2; k++) {
        let q = seen_spot(mid + off * select(-1.0, 1.0, k == 0)) - p; let l = length(q); let c = dot(q / max(l, 1e-6), to_eye);
        let fade = clamp(1.0 - (l - round_ * 0.4) / (round_ * 0.6), 0.0, 1.0); let low = select(cos(g - PI_AIR * 0.5), cos(g + PI_AIR * 0.5), k == 0);
        if (k == 0) { least.x = max(least.x, mix(low, c, fade)); } else { least.y = max(least.y, mix(low, c, fade)); }
      }
    }
    let h1 = g + clamp(acos(clamp(least.x, -1.0, 1.0)) - g, -PI_AIR * 0.5, PI_AIR * 0.5); let h2 = g + clamp(-acos(clamp(least.y, -1.0, 1.0)) - g, -PI_AIR * 0.5, PI_AIR * 0.5);
    let area = (cos(g) + 2.0 * h1 * sin(g) - cos(2.0 * h1 - g)) * 0.25 + (cos(g) + 2.0 * h2 * sin(g) - cos(2.0 * h2 - g)) * 0.25;
    sum += size_n * area;
  }
  return clamp(sum / f32(SLICES), 0.0, 1.0);
}
`),w(`light`,I,tt,`@group(1) @binding(0) var g_colour: texture_2d<f32>;
@group(1) @binding(1) var g_normal: texture_2d<f32>;
@group(1) @binding(2) var g_more: texture_2d<f32>;
@group(1) @binding(3) var g_depth: texture_depth_2d;
@group(1) @binding(4) var shade_map: texture_depth_2d_array;
@group(1) @binding(5) var shade_near: sampler_comparison;
@group(1) @binding(6) var g_open: texture_2d<f32>;

fn gloss(n: vec3f, v: vec3f, l: vec3f, rough: f32, f0: vec3f) -> vec3f {
  let a = max(rough * rough, 0.002); let h = normalize(v + l); let nh = max(dot(n, h), 0.0); let nv = max(dot(n, v), 1e-3); let nl = max(dot(n, l), 0.0); let vh = max(dot(v, h), 0.0);
  let d = nh * nh * (a * a - 1.0) + 1.0; let D = a * a / (PI_AIR * d * d); let k = a * 0.5; let G = 0.25 / mix(nl * nv * 2.0, nl + nv, a);
  return D * G * 2.0 * nl * (f0 + (1.0 - f0) * pow(1.0 - vh, 5.0)) * PI_AIR;
}

/// The openness is worked out at half size. Of the four values around a pixel, those on the same thing count.
fn known_at(px: vec2i, z: f32) -> vec2f {
  let h = (vec2f(px) - 0.5) * 0.5; let low = floor(h); let f = h - low; let most = vec2i(textureDimensions(g_open)) - 1; var sum = vec2f(0.0); var all = 0.0;
  for (var i = 0; i < 4; i++) {
    let o = vec2f(f32(i & 1), f32(i >> 1)); let q = clamp(vec2i(low + o), vec2i(0), most); let zq = textureLoad(g_depth, q * 2, 0); let w = mix(1.0 - f, f, o);
    let much = (w.x * w.y + 0.01) / (0.004 + abs(z - zq) / max(z, zq)); sum += textureLoad(g_open, q, 0).rg * much; all += much;
  }
  return sum / all;
}

@fragment fn light(v: Full) -> @location(0) vec4f {
  let px = vec2i(v.at.xy); let z = textureLoad(g_depth, px, 0); let toward = way(v.uv); let dice = chance(v.at.xy);
  if (z <= 0.0) { return vec4f(0.0); }
  let rel = spot_at(v.uv, z); let p = rel + F.eye; let c = textureLoad(g_colour, px, 0); let ng = textureLoad(g_normal, px, 0); let more = textureLoad(g_more, px, 0);
  let n = normalize(ng.xyz); let g = on_globe(p); let far = length(rel);
  let known = known_at(px, z); let hidden = known.r; let open = min(c.a, hidden) * mix(1.0, max(c.a, hidden), 0.5);
  let sun = air_sun(g, F.lamp.xyz) * F.lamp.w * known.g; var seen = 1.0; let nl = dot(n, F.lamp.xyz);
  if (max(sun.r, sun.g) > 1e-10) {
    if (far < 2500.0) { seen = past_things(p, n, dice * 6.283); }
    if (seen > 0.0) { seen *= past_hills(p + n * 0.3, select(max(40.0, far * 0.01), 25.0, more.a > 0.5), dice); }
  }
  if (more.a < 0.5) { seen *= caustic(unlay(p), -above_sea(p)); }
  // the ground about, by its own colour, sends light up to whatever leans over it. What hides the sky is lit as well
  let q = unlay(p); let k = i32(max(ceil(log2(max(max(abs(q.x), abs(q.y)), 1.0) / INNER)), 0.0));
  let about = select(vec3f(0.07), textureSampleLevel(colours, smooth_stop, square_uv(q, min(k, SQUARES - 1)), min(k, SQUARES - 1), 5.0).rgb, far < 30000.0 && above_sea(p) > 1.0);
  let up = normalize(g); let level = sun * max(dot(up, F.lamp.xyz), 0.0) + air_sky(g, up, F.sun);
  let sky = air_sky(g, n, F.sun) + max(about - 0.07, vec3f(0.0)) * level * 0.5 * (1.0 - dot(n, up)) * 0.8;
  let hollow = mix(c.rgb, about, 0.35) * level * (1.0 - open) * 0.30;
  var out = c.rgb * (sun * seen * max(nl, 0.0) + sky * open + hollow);
  out += more.rgb * sun * seen * max(-nl, 0.0) + more.rgb * sky * open * 0.4;
  if (ng.a < 0.9) { out += sun * seen * gloss(n, -toward, F.lamp.xyz, ng.a, vec3f(0.04)); let f = 0.04 + 0.96 * pow(1.0 - max(dot(n, -toward), 0.0), 5.0); out += air_sky(g, reflect(toward, n), F.sun) * f * open * (1.0 - ng.a) * 0.6; }
  return vec4f(out, 1.0);
}
`),w(`settle`,I,`// Each picture is taken a little beside the last one, and they are laid over each other. That smooths every edge.

@group(1) @binding(0) var fresh: texture_2d<f32>;
@group(1) @binding(1) var before: texture_2d<f32>;
@group(1) @binding(2) var g_moved: texture_2d<f32>;
@group(1) @binding(3) var g_depth: texture_depth_2d;

fn squeeze(c: vec3f) -> vec3f { return c / (1.0 + max(c.r, max(c.g, c.b))); }
fn spread(c: vec3f) -> vec3f { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-5); }
fn split_(c: vec3f) -> vec3f { return vec3f(dot(c, vec3f(0.25, 0.5, 0.25)), dot(c, vec3f(0.5, 0.0, -0.5)), dot(c, vec3f(-0.25, 0.5, -0.25))); }
fn join_(c: vec3f) -> vec3f { return vec3f(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }

/// Read the picture of before with a filter that keeps it sharp. Catmull and Rom, in five looks.
fn sharp(uv: vec2f) -> vec3f {
  let at = uv * F.size; let c = floor(at - 0.5) + 0.5; let f = at - c;
  let w0 = f * (-0.5 + f * (1.0 - 0.5 * f)); let w1 = 1.0 + f * f * (-2.5 + 1.5 * f); let w2 = f * (0.5 + f * (2.0 - 1.5 * f)); let w3 = f * f * (-0.5 + 0.5 * f);
  let w12 = w1 + w2; let p0 = (c - 1.0) / F.size; let p3 = (c + 2.0) / F.size; let p12 = (c + w2 / w12) / F.size;
  var sum = textureSampleLevel(before, smooth_stop, vec2f(p12.x, p0.y), 0.0) * w12.x * w0.y + textureSampleLevel(before, smooth_stop, vec2f(p0.x, p12.y), 0.0) * w0.x * w12.y
    + textureSampleLevel(before, smooth_stop, p12, 0.0) * w12.x * w12.y + textureSampleLevel(before, smooth_stop, vec2f(p3.x, p12.y), 0.0) * w3.x * w12.y + textureSampleLevel(before, smooth_stop, vec2f(p12.x, p3.y), 0.0) * w12.x * w3.y;
  return max(sum.rgb / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), vec3f(0.0));
}

@fragment fn settle(v: Full) -> @location(0) vec4f {
  let px = vec2i(v.at.xy); let new_ = textureLoad(fresh, px, 0).rgb;
  if (F.tune.x > 0.0) {                                    // for a still: a plain average of all pictures so far
    return vec4f(spread(mix(squeeze(textureLoad(before, px, 0).rgb), squeeze(new_), 1.0 / F.tune.x)), 1.0);
  }
  var low = vec3f(1e9); var high = vec3f(-1e9); var mean = vec3f(0.0); var square = vec3f(0.0); var near = vec2i(0); var top = -1.0;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let c = split_(squeeze(textureLoad(fresh, clamp(px + vec2i(x, y), vec2i(0), vec2i(F.size) - 1), 0).rgb)); mean += c / 9.0; square += c * c / 9.0;
    let z = textureLoad(g_depth, clamp(px + vec2i(x, y), vec2i(0), vec2i(F.size) - 1), 0); if (z > top) { top = z; near = vec2i(x, y); }
  } }
  let wide = sqrt(max(square - mean * mean, vec3f(0.0))) * 1.25; low = mean - wide; high = mean + wide;
  var moved = textureLoad(g_moved, clamp(px + near, vec2i(0), vec2i(F.size) - 1), 0).xy;
  if (top <= 0.0) { let w = F.last * vec4f(way(v.uv) * 1e7 + F.eye - F.eye_last, 1.0); let s = F.still * vec4f(way(v.uv) * 1e7, 1.0); moved = (s.xy / s.w - w.xy / w.w) * vec2f(0.5, -0.5); }
  let uv = v.uv - moved; if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0)) || F.count < 1.5) { return vec4f(new_, 1.0); }
  let old = clamp(split_(squeeze(sharp(uv))), low, high);
  let much = clamp(0.06 + length(moved * F.size) * 0.004, 0.06, 0.16);
  return vec4f(spread(clamp(join_(mix(old, split_(squeeze(new_)), much)), vec3f(0.0), vec3f(0.9999))), 1.0);
}
`),w(`real`,I,nt,`// The near-real look: as a good camera would have taken it.

@group(1) @binding(0) var seen: texture_2d<f32>;
@group(1) @binding(1) var glow: texture_2d<f32>;

@fragment fn real(v: Full) -> @location(0) vec4f {
  if (F.look > 0.5) { return vec4f(pow(textureLoad(seen, vec2i(v.at.xy), 0).rgb, vec3f(1.0 / 2.2)), 1.0); }        // it is a drawing already
  let c = mix(textureLoad(seen, vec2i(v.at.xy), 0).rgb, textureSampleLevel(glow, smooth_stop, v.uv, 0.0).rgb, 0.035);
  let out = agx(c * exp2((F.exposure + 0.8))) + (chance(v.at.xy) - 0.5) / 255.0;
  return vec4f(out, 1.0);
}
`),w(`drawn`,I,nt,ce,`// The hand that draws the world. By day it is ink and colour on paper. At night and in space it is the other way round:
// bright lines on a dark page.
//
// Three rules make it one hand:
// 1. Light is worked out first, as it is in nature. It says where the shade falls and what colour things have.
// 2. Colour is laid as a wash, in a few flat steps. Paper that is left bare is the light.
// 3. Lines lie on the things themselves and run the way the things run: round a column, along a bed of rock, with the
//    wind on the water. By day a line is thicker where it is darker, and on the dark page where it is brighter.
//
// And one rule for movement: only what moves in the world moves on the page. Water runs to the shore, gusts run over the
// grass, and a stone that is set is drawn first as lines and then filled with its colour. Still stone stays still.

@group(1) @binding(0) var seen: texture_2d<f32>;
@group(1) @binding(1) var g_normal: texture_2d<f32>;
@group(1) @binding(2) var g_more: texture_2d<f32>;
@group(1) @binding(3) var g_depth: texture_depth_2d;
@group(1) @binding(4) var g_ground: texture_depth_2d;
@group(1) @binding(5) var cloud_far: texture_2d<f32>;       // how far away the clouds are, as a power of 2, and what they let through

const PAPER = vec3f(0.972, 0.948, 0.892);
const NIGHT = vec3f(0.032, 0.038, 0.070);
const INK = vec3f(0.070, 0.066, 0.135);
const CHALK = vec3f(1.0, 0.930, 0.780);

fn at_most(px: vec2i) -> vec2i { return clamp(px, vec2i(0), vec2i(F.size) - 1); }
fn depth_at(px: vec2i) -> f32 { return textureLoad(g_depth, at_most(px), 0); }
fn is_sea(px: vec2i) -> bool { let c = at_most(px); return textureLoad(g_depth, c, 0) > textureLoad(g_ground, c, 0); }

/// How many pixels a fine line is wide. The page is the same whatever the size of the window.
fn fine() -> f32 { return max(F.size.y / 1050.0, 1.0); }

/// Lines where \`s\` is whole. \`grade\` is how much it changes from one pixel to the next, \`much\` how much of the page they
/// cover, and \`p\` where on the thing the pixel is. No line is quite straight or quite even.
fn ruled(s: f32, grade: f32, much: f32, p: vec3f, apart: f32) -> f32 {
  if (much <= 0.01) { return 0.0; }
  let wide_ = apart * fine(); let level = log2(max(grade * wide_, 1e-9)); let whole = floor(level); let part = level - whole; let size_ = exp2(whole + 1.0);
  let sway = noise(p / (size_ * 9.0)); let press = 1.0 + 0.55 * noise(p / (size_ * 17.0) + 5.0);
  // every second line fades while the lines draw closer together, so their number never jumps
  let u = s / size_ + 0.16 * sway; let g = max(grade / size_, 1e-9);
  let away = 0.5 - abs(fract(u) - 0.5); let other = 0.5 - abs(fract(u + 0.5) - 0.5);
  let wide = much * press * 0.5 * mix(1.0, 2.0, part) * wide_ * 0.5; let least = 0.55 * fine();
  let one = clamp(max(wide, least * 0.5) + 0.5 - away / g, 0.0, 1.0) * clamp(wide / (least * 0.5), 0.0, 1.0);
  let thin_ = wide * (1.0 - part); let two = clamp(max(thin_, least * 0.5) + 0.5 - other / g, 0.0, 1.0) * clamp(thin_ / (least * 0.5), 0.0, 1.0);
  return max(one, two);
}

/// Uneven patches that stay on the thing they lie on, and are about as large on the page whatever the distance.
fn patchy(p: vec3f, far: f32) -> f32 { let l = log2(max(far * 0.11, 1e-3)); let i = floor(l); return mix(noise(p / exp2(i)), noise(p / exp2(i + 1.0)), l - i); }

/// Lines that lie along the shore, as on an old chart, and run in with the water. \`deep\` is the depth in metres.
fn shore_lines(p: vec3f, far: f32, ax: vec3f, ay: vec3f) -> f32 {
  let step = max(length(ax), length(ay)); let soft = step * 2.0 + 2.5; let deep = -ground_height(unlay(p), soft); if (deep > 40.0) { return 0.0; }
  let dx = -ground_height(unlay(p + ax * 2.0), soft) - deep; let dy = -ground_height(unlay(p + ay * 2.0), soft) - deep;
  let s = log2(max(deep, 0.02) + 0.35); let grade = length(vec2f(dx, dy)) * 0.5 * 1.4427 / (max(deep, 0.02) + 0.35);
  let u = s * 1.5 + 0.5 * noise(p / 14.0) + F.beat * 0.125; let g = max(grade * 1.5, 1e-7); let away = 0.5 - abs(fract(u) - 0.5);
  let wide = fine() * mix(1.5, 0.5, eased(0.0, 14.0, deep)); let gap = eased(-0.42, -0.10, noise(p / 5.0 + 3.0) + 0.25 * noise(p / 1.7));
  return clamp(wide + 0.5 - away / g, 0.0, 1.0) * eased(18.0, 4.0, deep) * eased(0.22, 0.09, g / fine()) * gap;
}

fn cloud_open(uv: vec2f) -> f32 { return textureSampleLevel(cloud_far, smooth_stop, uv, 0.0).g; }

/// A smooth run of tones, laid as a few flat washes with soft edges.
fn washes(t: f32, many: f32) -> f32 { let f = t * many; let i = floor(f); return (i + smoothstep(0.30, 0.70, f - i)) / many; }

@fragment fn drawn(v: Full) -> @location(0) vec4f {
  let px = vec2i(v.at.xy); let z = depth_at(px); let toward = way(v.uv); let sea = is_sea(px); let k = fine(); let q_ = v.at.xy / k;
  let up_here = normalize(vec3f(F.eye.xy, F.eye.z + F.globe)); let lofty = above_sea(F.eye);
  // how dark the page is
  let night_ = eased(-0.045, -0.135, dot(up_here, F.sun)); let space = eased(12000.0, 160000.0, lofty);

  let rel = select(toward * 1e7, spot_at(v.uv, max(z, 1e-12)), z > 0.0); let far = length(rel); let p = rel + F.eye; let is_sky = z <= 0.0;
  let drift = textureSampleLevel(cloud_far, smooth_stop, v.uv, 0.0); let cloud_way = exp2(textureLoad(cloud_far, vec2i(min(v.uv, vec2f(0.9999)) * vec2f(textureDimensions(cloud_far))), 0).r); let cloud = select(1.0 - drift.g, 0.0, cloud_way > far);

  // colour as nature has it, a little blurred
  var sum = vec3f(0.0); for (var i = 0; i < 4; i++) { let d = vec2f(f32(i & 1) - 0.5, f32(i >> 1) - 0.5) / F.size * k; sum += min(textureSampleLevel(seen, smooth_stop, v.uv + d * 1.9, 0.0).rgb, vec3f(4.0)) / 4.0; }
  let lens_ = exp2(F.exposure + 0.8); let c = agx(sum * lens_); let tone = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  // night does not fall everywhere at once: it takes the dark places first and the bright sky last
  let page = clamp(max(night_, space) * 1.9 - 0.9 * eased(0.05, 0.7, tone) * step(0.001, 1.0 - max(night_, space)), 0.0, 1.0);
  let tooth = noise(vec3f(q_ * 0.42, 1.0)); let blot = select(patchy(p, far), noise(toward * 9.0), is_sky);
  var step_ = mix(tone, washes(clamp(tone + 0.045 * blot, 0.0, 1.0), 5.0), select(0.65, 0.30, is_sky));
  var hue = max(mix(vec3f(1.0), c / max(tone, 0.02), select(select(1.30, 0.92, sea), 1.05, is_sky)), vec3f(0.0)) * select(vec3f(1.0), mix(vec3f(0.90, 1.06, 0.96), vec3f(1.0), cloud), sea);

  var line_ = 0.0; var light_line = 0.0; var fill = 1.0; var laid = 1.0; var leafy = false; var air = 1.0; let dark = 0.80 * eased(0.70, 0.06, tone); let bright = eased(0.02, 0.75, tone); let much = mix(dark, bright, page);
  if (is_sky) {
    let e = asin(clamp(toward.z, -1.0, 1.0)); line_ = 0.6 * ruled(e + 0.012 * noise(toward * 5.0), F.pixel, eased(0.05, 0.75, e) * 0.20 * (1.0 - page), toward, 7.0);
  } else {
    let up = normalize(vec3f(p.xy, p.z + F.globe)); let wide = eased(20000.0, 90000.0, lofty);
    var n = normalize(textureLoad(g_normal, px, 0).xyz); if (sea) { n = up; }
    air = mix(exp(-far / (52000.0 + 9.0 * max(lofty - 1000.0, 0.0))), 1.0, wide); let kind = textureLoad(g_more, px, 0).a; let stone = kind > 0.5 && !sea; let plant = kind > 0.2 && kind < 0.4 && !sea; let made = select(1.0, clamp((kind - 0.55) / 0.445, 0.0, 1.0), stone); let round_ = normalize(mix(n, up, wide));
    // how far apart two neighbouring pixels lie on this face
    let wx = way(v.uv + vec2f(1.0 / F.size.x, 0.0)); let wy = way(v.uv + vec2f(0.0, 1.0 / F.size.y));
    let ax = wx * (dot(rel, round_) / min(dot(wx, round_), -0.02)) - rel; let ay = wy * (dot(rel, round_) / min(dot(wy, round_), -0.02)) - rel;
    // seen from space, all lines run round the globe from west to east, and rise over the clouds
    let axis = vec3f(0.0, cos(MIDDLE.y), sin(MIDDLE.y)); var heap = 0.0; if (wide > 0.0) { for (var i = 0; i < 12; i++) { let a = f32(i) * 2.39996; heap += (1.0 - cloud_open(v.uv + vec2f(cos(a), sin(a)) * sqrt(f32(i) + 0.5) * 3.2 * k / F.size)) / 12.0; } }
    let turns = ruled(dot(p, axis) + heap * 190000.0, length(vec2f(dot(ax, axis), dot(ay, axis))), much * 0.9, p, 6.0) * wide;
    let high = select(p.z, above_sea(p), far > 3000.0);
    if (wide >= 1.0) { line_ = turns; }
    else if (sea) {
      // the water is ruled across the wind, and the rows ride on the waves
      let d = normalize(vec3f(0.25, 1.0, 0.0)); let wob = 1.6 * noise(vec3f(p.xy * 0.012, 0.5)) + 0.35 * noise(vec3f(p.xy * 0.08, F.beat * 0.125));
      let rows = ruled(dot(p, d) + wob * 3.0 + F.beat * 0.25, length(vec2f(dot(ax, d), dot(ay, d))), much * 0.8 + 0.05, p, 5.5);
      let stretch = max(far * 0.004, 0.2); let broken = eased(-0.30, 0.10, noise(vec3f(dot(p.xy, vec2f(1.0, -0.25)) * 0.02 / stretch, dot(p.xy, vec2f(0.25, 1.0)) * 0.2 / stretch, F.beat * 0.0625)) + much - 0.35);
      line_ = max(rows * broken * (1.0 - wide), turns); if (far < 6000.0) { light_line = shore_lines(p, far, ax, ay) * eased(6000.0, 2500.0, far); }
    } else if (plant) {
      leafy = true;
      // a bush is one flat colour with a few leaves picked out: ink where a leaf is darker than its neighbours, light where it is brighter
      var round_about = 0.0; for (var i = 0; i < 8; i++) { let a = f32(i) * 2.39996; round_about += dot(agx(min(textureSampleLevel(seen, smooth_stop, v.uv + vec2f(cos(a), sin(a)) * sqrt(f32(i) + 0.5) * 4.6 * k / F.size, 0.0).rgb, vec3f(4.0)) * lens_), vec3f(0.2126, 0.7152, 0.0722)) / 8.0; }
      let beside = (tone - round_about) / (round_about + 0.04); let blow = gust(p.xy, F.beat) * eased(900.0, 200.0, far);
      line_ = mix(eased(-0.10, -0.34, beside) * 0.9, eased(0.10, 0.40, beside) * 0.8, page); light_line = eased(0.16, 0.42, beside + 0.10 * blow) * 0.55 * (1.0 - page);
      step_ = washes(clamp(round_about * (1.0 + 0.10 * blow) + 0.06 * blot, 0.0, 1.0), 6.0);
    } else {
      let g1 = length(vec2f(dot(ax, up), dot(ay, up)));
      let way_ = select(normalize(vec3f(1.0, 0.45, 0.0)), normalize(vec3f(0.9, 0.35, 0.55)), stone); let g2 = length(vec2f(dot(ax, way_), dot(ay, way_))); let level_ = eased(0.86, 0.97, abs(n.z));
      // on level ground the first lines would run apart, so there the second ones take over
      let first = ruled(high, g1, much, p, 5.0) * (1.0 - level_); let second = ruled(dot(p, way_), g2, max(much * 1.7 - 0.95, 0.0), p.yzx, 5.0); let flat_ = ruled(dot(p, way_), g2, much * 0.75, p, 5.0) * level_;
      line_ = max(max(max(first, flat_), second * 0.9) * (1.0 - wide), turns);
      // what is only now coming to be is lines before it is anything else. Then the colour runs in from one side
      if (made < 1.0) { let turn_in = 0.5 + 0.5 * patchy(p, far * 2.5); laid = eased(0.0, 0.10, made * 1.5 - 0.42 - turn_in); line_ *= mix(eased(0.0, 0.10, made * 1.8 - turn_in * 0.8), 1.0, laid); }
    }
    // the outline. It is broad where the next thing lies far behind, and fine where a face only turns away
    var rim = 0.0; let plane = dot(rel, n); let shiver = vec2f(patchy(p + 7.0, far * 0.3), patchy(p.zxy, far * 0.3)) * 0.9;
    for (var i = 0; i < 8; i++) {
      let near_ = i < 4; let d = array(vec2f(1.0, 0.0), vec2f(0.0, 1.0), vec2f(-1.0, 0.0), vec2f(0.0, -1.0))[i & 3]; let w = d * select(2.1, 1.0, near_) * k + shiver * k; let q = px + vec2i(round(w));
      let zq = depth_at(q); let there = is_sea(q); if (there != sea) { if (near_) { rim = max(rim, 0.85); } continue; }
      if (zq <= 0.0) { rim = max(rim, 1.0); continue; } if (wide >= 1.0) { continue; }
      let rq = spot_at(v.uv + w / F.size, zq); let l = length(rq); let away = abs(dot(rq, n) - plane) / far;
      if (l > far) { rim = max(rim, select(eased(0.03, 0.10, (l - far) / far), eased(0.004, 0.012, away + (l - far) / far * 0.25), near_) * select(1.0, 0.8, plant)); }
      if (near_ && stone) { let nq = normalize(textureLoad(g_normal, at_most(q), 0).xyz); rim = max(rim, eased(0.75, 0.25, dot(n, nq)) * 0.7); }
    }
    line_ = max(line_, rim * mix(1.0, 0.75, page));
  }
  // clouds: bare paper with a line round them, and shade that follows their bellies. They hide the lines behind them
  if (cloud > 0.02 && lofty < 90000.0) {
    let o = 2.0 * k / F.size; let grow = vec2f(cloud_open(v.uv + vec2f(o.x, 0.0)) - cloud_open(v.uv - vec2f(o.x, 0.0)), cloud_open(v.uv + vec2f(0.0, o.y)) - cloud_open(v.uv - vec2f(0.0, o.y)));
    let body = eased(0.20, 0.70, cloud); let rim = clamp(length(grow) * 1.5 - 0.10, 0.0, 1.0) * eased(0.10, 0.35, cloud) * eased(0.97, 0.70, cloud); let near_ = eased(90000.0, 12000.0, cloud_way);
    let spot_ = toward * cloud_way; let e = asin(clamp(toward.z, -1.0, 1.0));
    let belly = ruled(e + 0.05 * tone + 0.02 * noise(spot_ / 2600.0), F.pixel * 1.1, mix(eased(0.80, 0.40, tone) * 0.55 * near_, eased(0.35, 0.95, tone) * 0.5, page), spot_ / 3000.0, 5.5);
    line_ = max(line_ * (1.0 - body), max(rim * 0.8, belly * body * 0.7)); fill = mix(1.0, 0.5, body); air = mix(air, mix(0.55, 1.0, near_), body);
  }

  hue = mix(vec3f(1.0), hue, laid); step_ = mix(select(0.92, 0.10, page > 0.5), step_, laid);
  // by day
  let lit = eased(0.55, 0.95, tone);
  let depth_ = mix(0.40, 1.0, eased(0.0, 0.86, step_)); let cool = mix(vec3f(0.74, 0.80, 1.10), vec3f(1.02, 0.995, 0.95), eased(0.15, 0.60, step_));
  let strength = fill * (0.92 + 0.16 * blot) * mix(1.0, 0.55, lit);
  var day = PAPER * mix(vec3f(1.0), hue, clamp(strength, 0.0, 1.1)) * mix(1.0, depth_, mix(0.75, 1.0, fill)) * cool + 0.016 * tooth;
  let pen = mix(mix(INK, INK * 0.6 + 0.16 * hue * vec3f(0.9, 0.55, 0.45), 0.55), vec3f(0.36, 0.42, 0.58), 1.0 - air); day = mix(day, pen, clamp(line_, 0.0, 1.0) * mix(0.45, 0.94, air));
  day = mix(day, PAPER * select(vec3f(1.0), mix(vec3f(1.0), hue, 0.45) * (0.45 + 0.6 * tone), leafy), clamp(light_line, 0.0, 1.0) * 0.85 * air);
  // on the dark page
  let shine = clamp(hue, vec3f(0.0), vec3f(2.2)); var night = NIGHT + shine * step_ * vec3f(0.58, 0.58, 0.62) * mix(1.0, 0.8, fill) + 0.006 * tooth;
  // by moonlight the chalk is cooler
  let chalk = mix(CHALK, vec3f(0.80, 0.90, 1.06), 0.75 * night_ * (1.0 - space));
  night = mix(night, mix(chalk, shine, 0.45) * (0.42 + 1.0 * tone), clamp(line_, 0.0, 1.0) * mix(0.35, 0.9, air) * eased(0.0, 0.10, tone + 0.03));
  night = mix(night, chalk * (0.35 + tone), clamp(light_line, 0.0, 1.0) * 0.8 * air);
  // the two meet at dusk, when the paper has grown as dark as the ink
  let out = mix(day, night, page);
  return vec4f(pow(max(out, vec3f(0.0)), vec3f(2.2)), 1.0);
}
`),w(`wind`,ce,`// Strokes of wind, laid on the page after everything else. Each stands in its own square of land, so none follows the eye.

@group(1) @binding(0) var g_depth: texture_depth_2d;

const MANY = 7;           // squares to a side
const APART = 58.0;       // metres
const PARTS = 64u;

struct Blown { @builtin(position) clip: vec4f, @location(0) across: f32, @location(1) @interpolate(linear) much: f32, @location(2) wide: f32 }

@vertex fn wind(@builtin(vertex_index) i: u32, @builtin(instance_index) which: u32) -> Blown {
  var o: Blown; let here = floor(F.eye.xy / APART) + vec2f(f32(which % u32(MANY)), f32(which / u32(MANY))) - f32(MANY / 2); let key = u32(i32(here.x) * 7919 + i32(here.y) * 104729 + 50000000);
  let r = random_of(key, 21u); let r2 = random_of(key, 22u); let q = (here + r2.zx) * APART; let low = max(ground_height(q, 4.0), 0.0);
  let start = lay(q, low + mix(2.5, 24.0, r.y * r.y)); let u = f32(i >> 1u) / f32(PARTS - 1u);
  let a = breath(u, r, r2, F.beat); let b = breath(min(u + 0.004, 1.004), r, r2, F.beat); let e = start + a.at - F.eye; let e2 = start + b.at - F.eye;
  let c = F.still * vec4f(e, 1.0); let c2 = F.still * vec4f(e2, 1.0); if (min(c.w, c2.w) < 1.0) { o.clip = vec4f(2.0, 2.0, 2.0, 1.0); return o; }
  let d = (c2.xy / c2.w - c.xy / c.w) * F.size; let side = vec2f(-d.y, d.x) / max(length(d), 1e-4); let far = length(e); let k = max(F.size.y / 900.0, 1.0);
  o.much = a.much * eased(6.0, 16.0, far) * eased(240.0, 130.0, far); o.wide = mix(0.7, 1.7, o.much) * k * mix(1.0, 0.65, eased(30.0, 160.0, far)); let half = o.wide + 1.0; o.across = (f32(i & 1u) * 2.0 - 1.0) * half;
  o.clip = vec4f(c.xy / c.w + side * o.across * 2.0 / F.size, c.z / c.w, 1.0); return o;
}
@fragment fn wind_paint(v: Blown) -> @location(0) vec4f {
  let px = vec2i(v.clip.xy); if (textureLoad(g_depth, px, 0) > v.clip.z) { discard; }
  let night_ = eased(0.02, -0.12, F.sun.z); let ink = mix(vec3f(1.0, 0.985, 0.95), vec3f(0.50, 0.58, 0.72), night_);
  return vec4f(pow(ink, vec3f(2.2)), 1.0) * (clamp(v.wide - abs(v.across) + 0.5, 0.0, 1.0) * v.much * mix(0.85, 0.5, night_));
}
`),L(n,`bloom`,`// A lens scatters a little of the light. Bright things get a soft wide glow, and no light is added.

@group(0) @binding(0) var source: texture_2d<f32>;
@group(0) @binding(1) var smooth_stop: sampler;
struct Full { @builtin(position) at: vec4f, @location(0) uv: vec2f }
@vertex fn whole(@builtin(vertex_index) i: u32) -> Full { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y)); }
fn pick(uv: vec2f) -> vec3f { return min(textureSampleLevel(source, smooth_stop, uv, 0.0).rgb, vec3f(6e4)); }

@fragment fn down(v: Full) -> @location(0) vec4f {
  let t = 1.0 / vec2f(textureDimensions(source)); var s = pick(v.uv) * 0.125;
  for (var i = 0; i < 4; i++) { let d = vec2f(f32(i & 1) * 2.0 - 1.0, f32(i >> 1u) * 2.0 - 1.0); s += pick(v.uv + d * t) * 0.125; s += pick(v.uv + d * t * 2.0) * 0.03125; }
  s += (pick(v.uv + vec2f(2.0, 0.0) * t) + pick(v.uv - vec2f(2.0, 0.0) * t) + pick(v.uv + vec2f(0.0, 2.0) * t) + pick(v.uv - vec2f(0.0, 2.0) * t)) * 0.0625;
  return vec4f(s, 1.0);
}
@fragment fn up(v: Full) -> @location(0) vec4f {
  let t = 1.0 / vec2f(textureDimensions(source)); var s = pick(v.uv) * 0.25;
  for (var i = 0; i < 4; i++) { let d = vec2f(f32(i & 1) * 2.0 - 1.0, f32(i >> 1u) * 2.0 - 1.0); s += pick(v.uv + d * t) * 0.0625; }
  s += (pick(v.uv + vec2f(t.x, 0.0)) + pick(v.uv - vec2f(t.x, 0.0)) + pick(v.uv + vec2f(0.0, t.y)) + pick(v.uv - vec2f(0.0, t.y))) * 0.125;
  return vec4f(s, 1.0);
}
`)]),oe=[`rgba8unorm-srgb`,`rgba16float`,`rgba8unorm`,`rg16float`],P=(...e)=>n.createBindGroupLayout({entries:e.map(e=>({...e,visibility:p}))}),R=e=>({binding:e,texture:{sampleType:`unfilterable-float`}}),H=e=>({binding:e,texture:{sampleType:`depth`}}),lt={topology:`triangle-list`,cullMode:`back`},ut=n.createPipelineLayout({bindGroupLayouts:[m]}),G=[{arrayStride:8,attributes:[{shaderLocation:0,offset:0,format:`float32x2`}]},{arrayStride:16,stepMode:`instance`,attributes:[{shaderLocation:1,offset:0,format:`float32x4`}]}],un=n.createRenderPipeline({label:`ground`,layout:ut,vertex:{module:T,entryPoint:`ground_net`,buffers:G},primitive:lt,depthStencil:{format:`depth32float`,depthCompare:`greater`,depthWriteEnabled:!0},fragment:{module:T,entryPoint:`ground_paint`,targets:oe.map(e=>({format:e}))}}),dn=J.map((e,t)=>n.createRenderPipeline({label:`ground shade ${t}`,layout:ut,vertex:{module:T,entryPoint:`ground_shade`,buffers:G,constants:{CASCADE:t}},primitive:{topology:`triangle-list`,cullMode:`none`},depthStencil:{format:`depth32float`,depthCompare:`greater`,depthWriteEnabled:!0,depthBias:-2,depthBiasSlopeScale:-2}})),tr=[0,1,2].map(e=>{let t=se(e);return{rows:t.rows,corners:V(n,`stone corners`,t.corners,GPUBufferUsage.VERTEX),threes:V(n,`stone threes`,t.threes,GPUBufferUsage.INDEX),count:t.threes.length}}),cr=V(n,`stones`,tr[0].rows,GPUBufferUsage.STORAGE),lr=n.createBindGroupLayout({entries:[{binding:0,visibility:f,buffer:{type:`read-only-storage`}}]}),ur=n.createBindGroup({layout:lr,entries:[{binding:0,resource:{buffer:cr}}]}),dr=n.createPipelineLayout({bindGroupLayouts:[m,lr]}),K=[{arrayStride:32,attributes:[{shaderLocation:0,offset:0,format:`float32x3`},{shaderLocation:1,offset:12,format:`float32x3`},{shaderLocation:2,offset:24,format:`float32x2`}]}],ni=n.createRenderPipeline({label:`stone`,layout:dr,vertex:{module:E,entryPoint:`stone_net`,buffers:K},primitive:lt,depthStencil:{format:`depth32float`,depthCompare:`greater`,depthWriteEnabled:!0},fragment:{module:E,entryPoint:`stone_paint`,targets:oe.map(e=>({format:e}))}}),ri=J.map((e,t)=>n.createRenderPipeline({label:`stone shade ${t}`,layout:dr,vertex:{module:E,entryPoint:`stone_shade`,buffers:K,constants:{CASCADE:t}},primitive:{topology:`triangle-list`,cullMode:`none`},depthStencil:{format:`depth32float`,depthCompare:`greater`,depthWriteEnabled:!0,depthBias:-2,depthBiasSlopeScale:-2}})),ii=(e,t,n)=>{let r=tr[n];e.setPipeline(t),e.setBindGroup(0,x),e.setBindGroup(1,ur),e.setVertexBuffer(0,r.corners),e.setIndexBuffer(r.threes,`uint32`),e.drawIndexed(r.count)},q=await ei(n,c,o),oi=n.createPipelineLayout({bindGroupLayouts:[m,q.layout]}),si=n.createRenderPipeline({label:`shrub`,layout:oi,vertex:{module:D,entryPoint:`shrub_net`,buffers:q.buffers},primitive:{topology:`triangle-list`,cullMode:`none`},depthStencil:{format:`depth32float`,depthCompare:`greater`,depthWriteEnabled:!0},fragment:{module:D,entryPoint:`shrub_paint`,targets:oe.map(e=>({format:e}))}}),ci=J.map((e,t)=>n.createRenderPipeline({label:`shrub shade ${t}`,layout:oi,vertex:{module:D,entryPoint:`shrub_shade`,buffers:q.buffers,constants:{CASCADE:t}},primitive:{topology:`triangle-list`,cullMode:`none`},depthStencil:{format:`depth32float`,depthCompare:`greater`,depthWriteEnabled:!0,depthBias:-2,depthBiasSlopeScale:-2},fragment:{module:D,entryPoint:`shrub_dark`,targets:[]}})),li=function(e,t){let n=ln.map(([t,n,r])=>{let i=function(e,t,n){let r=[],i=[],a=12345,o=()=>(a=a*1664525+0x3c6ef35f>>>0)/4294967296;for(let a=0;a<e;a++){let s=a*2.39996+o(),c=Math.sqrt((a+.5)/e)*.5,[l,u]=[Math.cos(s)*c,Math.sin(s)*c],d=s+(o()-.5)*2.4,f=.15+.75*o()*(.4+c),p=.5+.5*o(),m=r.length/8;for(let e=0;e<=n;e++){let i=e/n,a=t/2*(1-i);for(let t of e===n?[0]:[-1,1])r.push(l,u,d,f,i,t*a,p,o())}for(let e=0;e<n;e++){let t=m+e*2;i.push(t,t+1,t+2),e<n-1&&i.push(t+1,t+3,t+2)}}return{corners:new Float32Array(r),threes:new Uint32Array(i)}}(t,n,r);return{corners:V(e,`tuft`,i.corners,GPUBufferUsage.VERTEX),threes:V(e,`tuft threes`,i.threes,GPUBufferUsage.INDEX),count:i.threes.length}}),r=new Map;return{buffers:[{arrayStride:32,attributes:[{shaderLocation:0,offset:0,format:`float32x4`},{shaderLocation:1,offset:16,format:`float32x4`}]}],draw(e,i,a,o=150,s=0){let c=ln.map(()=>[]),[l,u]=[Math.floor((i[0]+1024)/8),Math.floor((i[1]+1024)/8)],d=Math.ceil(o/8);for(let e=Math.max(0,u-d);e<=Math.min(255,u+d);e++)for(let n=Math.max(0,l-d);n<=Math.min(255,l+d);n++){let l=e*256+n,[u,d]=[(n+.5)*8-1024,(e+.5)*8-1024],f=r.get(l);if(f===void 0&&(f=t.height(u,d),r.set(l,f)),f<2)continue;let p=[u-i[0],d-i[1],f-i[2]],m=Math.max(0,Math.hypot(...p)-6);if(m>o||a.some(e=>ct(e,p)<-10))continue;let h=ln.findIndex(e=>m<e[4]);h>=0&&c[Math.min(h+s,ln.length-1)].push(l)}for(let[t,r]of n.entries())if(c[t].length!==0){e.setVertexBuffer(0,r.corners),e.setIndexBuffer(r.threes,`uint32`);for(let n of c[t])e.drawIndexed(r.count,ln[t][3],0,0,n*1024)}}}}(n,c),ui=n.createPipelineLayout({bindGroupLayouts:[m]}),di={CLEAR_LONG:F.long,CLEAR_WIDE:F.wide,CLEAR_TURN:F.turn*Math.PI/180},ea=n.createRenderPipeline({label:`grass`,layout:ui,vertex:{module:ee,entryPoint:`grass_net`,buffers:li.buffers,constants:di},primitive:{topology:`triangle-list`,cullMode:`none`},depthStencil:{format:`depth32float`,depthCompare:`greater`,depthWriteEnabled:!0},fragment:{module:ee,entryPoint:`grass_paint`,targets:oe.map(e=>({format:e}))}}),ta=n.createRenderPipeline({label:`grass shade`,layout:ui,vertex:{module:ee,entryPoint:`grass_shade`,buffers:li.buffers,constants:di},primitive:{topology:`triangle-list`,cullMode:`none`},depthStencil:{format:`depth32float`,depthCompare:`greater`,depthWriteEnabled:!0,depthBias:-2,depthBiasSlopeScale:-2}}),na=(e,t,r,i)=>n.createRenderPipeline({label:t,layout:n.createPipelineLayout({bindGroupLayouts:[m,i]}),vertex:{module:e,entryPoint:`whole`},fragment:{module:e,entryPoint:t,targets:[{format:r}]}}),Y=`rgba16float`,ra=P({binding:0,texture:{}},H(1),{binding:4,texture:{sampleType:`depth`,viewDimension:`2d-array`}},{binding:5,sampler:{type:`comparison`}}),ia=P(R(0),H(1),{binding:2,texture:{}},R(3)),aa=P(H(0)),oa=n.createRenderPipeline({label:`water`,layout:n.createPipelineLayout({bindGroupLayouts:[m,ra]}),vertex:{module:k,entryPoint:`sea_net`,buffers:G},primitive:lt,depthStencil:{format:`depth32float`,depthCompare:`greater`,depthWriteEnabled:!0},fragment:{module:k,entryPoint:`sea_paint`,targets:[{format:Y},{format:`rg16float`}]}}),sa=P(R(0),H(1)),ca=P(R(0),R(1),R(2),H(3),{binding:4,texture:{sampleType:`depth`,viewDimension:`2d-array`}},{binding:5,sampler:{type:`comparison`}},R(6)),la=P(R(0),{binding:1,texture:{}},R(2),H(3)),ua=P(R(0),{binding:1,texture:{}}),da=na(j,`openness`,`rg8unorm`,sa),eo=na(ne,`light`,Y,ca),to=n.createRenderPipeline({label:`clouds`,layout:n.createPipelineLayout({bindGroupLayouts:[m,aa]}),vertex:{module:O,entryPoint:`whole`},fragment:{module:O,entryPoint:`drift`,targets:[{format:Y},{format:Y}]}}),no=na(A,`through_air`,Y,ia),ro=n.createRenderPipeline({label:`sky`,layout:ut,vertex:{module:A,entryPoint:`whole`},fragment:{module:A,entryPoint:`sky_round`,targets:[{format:Y}]}}),io=P({binding:0,texture:{}},R(1),R(2),H(3),H(4),{binding:5,texture:{}}),ao=na(N,`drawn`,Y,io),oo=await ti(n),so=B(n,`sky turn`,48,GPUBufferUsage.UNIFORM),co=n.createBindGroupLayout({entries:[{binding:0,visibility:p,texture:{}},{binding:1,visibility:p,texture:{sampleType:`depth`}},{binding:2,visibility:p,texture:{}},{binding:3,visibility:f,buffer:{}}]}),lo=n.createRenderPipeline({label:`stars`,layout:n.createPipelineLayout({bindGroupLayouts:[m,co]}),vertex:{module:te,entryPoint:`star`,buffers:oo.layout},primitive:{topology:`triangle-strip`},fragment:{module:te,entryPoint:`star_paint`,targets:[{format:Y,blend:{color:{srcFactor:`one`,dstFactor:`one`},alpha:{srcFactor:`zero`,dstFactor:`one`}}}]}}),uo=P(H(0)),es=n.createRenderPipeline({label:`wind`,layout:n.createPipelineLayout({bindGroupLayouts:[m,uo]}),vertex:{module:ie,entryPoint:`wind`},primitive:{topology:`triangle-strip`},fragment:{module:ie,entryPoint:`wind_paint`,targets:[{format:Y,blend:{color:{srcFactor:`one`,dstFactor:`one-minus-src-alpha`},alpha:{srcFactor:`zero`,dstFactor:`one`}}}]}}),ts=async e=>(ao=na(await w(`drawn`,I,nt,ce,e),`drawn`,Y,io),`ok`),ns=na(re,`settle`,Y,la),rs=na(M,`real`,a,ua),is=e=>n.createRenderPipeline({layout:`auto`,vertex:{module:ae,entryPoint:`whole`},fragment:{module:ae,entryPoint:e,targets:[e===`down`?{format:Y}:{format:Y,blend:{color:{srcFactor:`constant`,dstFactor:`one-minus-constant`},alpha:{srcFactor:`one`,dstFactor:`zero`}}}]}}),as=is(`down`),os=is(`up`),ss=nr(),cs=V(n,`corners`,ss.at,GPUBufferUsage.VERTEX),ls=V(n,`threes`,ss.three,GPUBufferUsage.INDEX),us=[2,4,4].map(e=>{let{three:t}=nr(e);return{count:t.length,threes:V(n,`shade threes`,t,GPUBufferUsage.INDEX)}}),ds=B(n,`nodes`,96e3,GPUBufferUsage.VERTEX),ec=new Float32Array(24e3),tc=J.map((e,t)=>B(n,`near ${t}`,96e3,GPUBufferUsage.VERTEX)),nc=n.createTexture({size:[2048,2048,J.length],format:`depth32float`,usage:20}),rc=n.createSampler({compare:`greater`,minFilter:`linear`,magFilter:`linear`}),ic=n.createSampler(g),ac=(e,t)=>{let r=(r,i)=>z(n,r,[e,t],i),i=oe.map((e,t)=>r(`paint ${t}`,e)),a=r(`depth`,`depth32float`),o=r(`depth with the sea`,`depth32float`),s=r(`lit with the sea`,Y),c=r(`through air`,Y),l=r(`page`,Y),[u,d,f,p]=[z(n,`open`,[Math.ceil(e/2),Math.ceil(t/2)],`rg8unorm`),r(`lit`,Y),r(`settled a`,Y),r(`settled b`,Y)],[m,h]=[Math.ceil(e/2),Math.ceil(t/2)],g=z(n,`cloud light`,[m,h],Y),_=z(n,`cloud far`,[m,h],Y),v=[];for(let r=1;r<=7&&t>>r>4;r++)v.push(z(n,`glow ${r}`,[e>>r,t>>r],Y));let y=(e,...t)=>n.createBindGroup({layout:e,entries:t.map((e,t)=>({binding:t,resource:e}))});return{w:e,h:t,paint:i,depth:a,above:o,wet:s,fresh:c,hidden:u,lit:d,glow:v,turn:[f,p].map((e,t)=>{let n=t===0?p:f;return{now:e,settle:y(la,c.view,n.view,i[3].view,o.view),settlePage:y(la,l.view,n.view,i[3].view,o.view),look:y(ua,e.view,v[0].view),down:v.map((t,n)=>y(as.getBindGroupLayout(0),n===0?e.view:v[n-1].view,ic))}}),open:y(sa,i[1].view,a.view),light:y(ca,i[0].view,i[1].view,i[2].view,a.view,nc.createView({dimension:`2d-array`}),rc,u.view),water:n.createBindGroup({layout:ra,entries:[{binding:0,resource:d.view},{binding:1,resource:a.view},{binding:4,resource:nc.createView({dimension:`2d-array`})},{binding:5,resource:rc}]}),page:l,drawn:y(io,c.view,i[1].view,i[2].view,o.view,a.view,_.view),stars:n.createBindGroup({layout:co,entries:[{binding:0,resource:c.view},{binding:1,resource:o.view},{binding:2,resource:_.view},{binding:3,resource:{buffer:so}}]}),wind:y(uo,o.view),clouds:[g,_],drift:y(aa,o.view),air:y(ia,s.view,o.view,g.view,_.view),up:v.map(e=>y(os.getBindGroupLayout(0),e.view,ic))}},oc=t.speed?function(e){if(!e.features.has(`timestamp-query`))return;let t=e.createQuerySet({type:`timestamp`,count:128}),n=e.createBuffer({size:1024,usage:516}),r=[0,1,2].map(()=>e.createBuffer({size:1024,usage:9})),i={},a=[];return{told:i,wrap(e){a=[];let n=e.beginRenderPass.bind(e);e.beginRenderPass=e=>{if(a.length>=64)return n(e);let r=a.push(e.label||`other`)-1,i={querySet:t,beginningOfPassWriteIndex:r*2,endOfPassWriteIndex:r*2+1};return n({...e,timestampWrites:i})}},end(e){let o=r.pop(),s=a;return o?(e.resolveQuerySet(t,0,s.length*2,n,0),e.copyBufferToBuffer(n,0,o,0,s.length*16),()=>{o.mapAsync(1).then(()=>{let e=new BigUint64Array(o.getMappedRange()),t={},n=0n;for(let[r,i]of s.entries()){let[a,o]=[e[r*2],e[r*2+1]],s=a>n?a:n;t[i]=(t[i]??0)+(o>s?Number(o-s)/1e6:0),o>n&&(n=o)}for(let e in t)i[e]=(i[e]??t[e])*.95+t[e]*.05;o.unmap(),r.push(o)})}):()=>{}}}}(n):void 0,sc,X={at:[0,0,100],turn:0,lean:0},Z={tall:.7,when:new Date,year:2026,exposure:0,look:`real`,fair:.24},cc=(e,t={})=>{let n=ir[e];X.at=en(...n.at);let r=en(...n.to),i=dt([r[0]-X.at[0],r[1]-X.at[1],r[2]-X.at[2]]);X.turn=Math.atan2(i[0],i[1]),X.lean=Math.asin(i[2]);let a=t.when??new Date(n.when);Object.assign(Z,{tall:n.tall*Math.PI/180,when:a,year:a.getUTCFullYear()+.7,exposure:n.exposure??0},t),$=0},Q=new Float32Array(152),lc=[],uc,$=0;cc(t.view,{...t.when&&{when:t.when},...t.year!==void 0&&{year:t.year},...t.exposure!==void 0&&{exposure:t.exposure},...t.fair!==void 0&&{fair:t.fair},...t.tall&&{tall:t.tall*Math.PI/180},look:t.look});let dc=(i,a,o)=>{var s;sc&&sc.w===i&&sc.h===a||(e.width=i,e.height=a,sc=ac(i,a),$=0);let l=sc,{tall:u}=Z,f=cn(Z.when,c.lon,c.lat),p=function(e,t,n,r,i){let a=cn(e,t,n),o=ct(a,r);if(o>-.07||i>6e4)return[...a,1];let s=function(e,t,n){let r=sn(e),i=Math.PI/180,a=(134.963+13.064993*r)*i,o=(297.85+12.190749*r)*i;return on(r,(218.316+13.176396*r+6.289*Math.sin(a)+1.274*Math.sin(2*o-a)+.658*Math.sin(2*o))*i,5.128*Math.sin((93.272+13.22935*r)*i)*i,t,n)}(e,t,n),c=(1-ct(a,s))/2,l=Math.min(1,Math.max(0,(-.07-o)/.09));return[...s,25e-7*c**3.3*l]}(Z.when,c.lon,c.lat,dt(W([0,0,U],X.at)),Math.hypot(X.at[0],X.at[1],X.at[2]+U)-U),m=[Math.sin(X.turn)*Math.cos(X.lean),Math.cos(X.turn)*Math.cos(X.lean),Math.sin(X.lean)],g=Math.abs(m[2])>.999?[Math.sin(X.turn),Math.cos(X.turn),0]:[0,0,1],_=(e,t)=>{let n=0;for(let r=1/t,i=e;i>0;i=Math.floor(i/t),r/=t)n+=i%t*r;return n-.5},y=$%32+1,b=[2*_(y,2)/i,2*_(y,3)/a],C=an(m,g),w=rn(u,i/a,.1,[0,0]),T=rn(u,i/a,.1,b),E=nn(w,C);uc||={m:E,eye:X.at},Q.set(nn(T,C),0),Q.set(nn(function(e){let t=new Float64Array(16);for(let n=0;n<4;n++)for(let r=0;r<4;r++)t[n*4+r]=e[r*4+n];return t}(C),(s=new Float64Array(16),s[0]=1/T[0],s[5]=1/T[5],s[12]=T[8]/T[0],s[13]=T[9]/T[5],s[14]=-1,s[11]=1/T[14],s)),16),Q.set(E,32),Q.set(uc.m,48);let D=t.beat??performance.now()/1e3,ee=2*Math.tan(u/2)/a;Q.set([...X.at,ee],64),Q.set([...uc.eye,D],68),Q.set([...f,Z.year],72),Q.set([i,a,...b],76),Q.set([Z.exposure+function(e,t){let n=dt([e[0],e[1],e[2]+U]),r=Math.asin(Math.min(1,Math.max(-1,ct(n,t))))*180/Math.PI,i=[[-18,-27],[-12,-23.6],[-6,-14.8],[0,-7.5],[5,-4.4],[10,-3.2],[30,-.9],[60,0],[90,.1]],a=1;for(;a<i.length-1&&i[a][0]<r;)a++;let[o,s]=[i[a-1],i[a]],c=Math.min(1,Math.max(0,(r-o[0])/(s[0]-o[0])));return-(o[1]+(s[1]-o[1])*c)*.62}(X.at,f),$+1,Z.look===`real`?0:1,U],80),Q.set([...m,6],84);let O=[0,1+$%2];J.forEach((e,t)=>{let n=W(X.at,m,e*.75),r=lc[t],i=r?Math.max(Math.hypot(...W(n,r.middle,-1))/(e*.05),Math.abs(Z.year-r.year)*1e5,(1-ct([p[0],p[1],p[2]],r.light))*1e6):1e9;t===0||!r||i>6||i>1&&O.includes(t)||o>0?lc[t]={m:function(e,t,n,r,i){let a=an([-e[0],-e[1],-e[2]],Math.abs(e[2])>.95?[0,1,0]:[0,0,1]),o=e=>a[e]*t[0]+a[4+e]*t[1]+a[8+e]*t[2],s=2*n/i,c=Math.round(o(0)/s)*s,l=Math.round(o(1)/s)*s,u=new Float64Array(16);return u[0]=1/n,u[5]=1/n,u[10]=1/r,u[12]=-c/n,u[13]=-l/n,u[14]=.5-o(2)/r,u[15]=1,nn(u,a)}([p[0],p[1],p[2]],n,e,3e3,2048),middle:n,year:Z.year,light:[p[0],p[1],p[2]],again:!0}:r.again=!1});for(let[e,t]of lc.entries())Q.set(t.m,88+e*16);Q.set([...J,0],136),Q.set([o>0?$+1:0,Z.fair,0,0],140),Q.set(p,144),Q.set(d.steep,148),n.queue.writeBuffer(h,0,Q),uc={m:E,eye:[...X.at]};let te=e=>[E[e],E[4+e],E[8+e]],[k,A,j]=[te(0),te(1),te(3)],ne=[W(j,k),W(j,k,-1),W(j,A),W(j,A,-1)].map(dt),re=rr(X.at,ne,ec);n.queue.writeBuffer(ds,0,ec,0,re*4);let M=n.createCommandEncoder();oc?.wrap(M),(!o&&X.at[2]<4e4||$===0)&&d.stir(M,D);let N=(e,t,n,r={threes:ls,count:ss.three.length})=>{e.setBindGroup(0,x),e.setVertexBuffer(0,cs),e.setVertexBuffer(1,t),e.setIndexBuffer(r.threes,`uint32`),e.drawIndexed(r.count,n)},ie=c.height(tn(X.at).x,tn(X.at).y),ae=Math.hypot(...X.at)-90,oe=ae<3e4,P=tn(X.at).h-ie<2e3;J.forEach((e,t)=>{if(!lc[t].again)return;let r=M.beginRenderPass({label:`shade ${t}`,colorAttachments:[],depthStencilAttachment:{view:nc.createView({dimension:`2d`,baseArrayLayer:t,arrayLayerCount:1}),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}});if(P){let i=W(X.at,m,e*.75),a=new Float32Array(24e3),o=rr(X.at,[],a),s=0;for(let t=0;t<o;t++){let[n,r,o]=[a[t*4],a[t*4+1],a[t*4+2]];Math.hypot(n+o/2-i[0],r+o/2-i[1])-o*.72>e*1.5+150||(a.copyWithin(s*4,t*4,t*4+4),s++)}n.queue.writeBuffer(tc[t],0,a,0,s*4),r.setPipeline(dn[t]),N(r,tc[t],s,us[t]),ii(r,ri[t],t===0?1:2),r.setPipeline(ci[t]),r.setBindGroup(1,q.group),q.draw(r,X.at,[],1,{at:i,reach:e}),t===0&&(r.setPipeline(ta),li.draw(r,X.at,[],40,1))}r.end()});{let e=M.beginRenderPass({label:`things`,colorAttachments:l.paint.map(e=>({view:e.view,loadOp:`clear`,storeOp:`store`,clearValue:[0,0,0,0]})),depthStencilAttachment:{view:l.depth.view,depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}});e.setPipeline(un),N(e,ds,re),oe&&(ii(e,ni,ae<50?0:ae<400?1:2),e.setPipeline(si),e.setBindGroup(1,q.group),q.draw(e,X.at,ne),e.setPipeline(ea),li.draw(e,X.at,ne)),e.end()}let F=(e,t,n,r)=>{let i=M.beginRenderPass({label:r,colorAttachments:[{view:t,loadOp:`clear`,storeOp:`store`}]});i.setPipeline(e),i.setBindGroup(0,n?x:S),n&&i.setBindGroup(1,n),i.draw(3),i.end()},se=l.turn[$%2];F(da,l.hidden.view,l.open,`open`),F(eo,l.lit.view,l.light,`light`),M.copyTextureToTexture({texture:l.lit.texture},{texture:l.wet.texture},[i,a]),M.copyTextureToTexture({texture:l.depth.texture},{texture:l.above.texture},[i,a]),F(ro,v.view,void 0,`sky`);{let e=M.beginRenderPass({label:`water`,colorAttachments:[l.wet,l.paint[3]].map(e=>({view:e.view,loadOp:`load`,storeOp:`store`})),depthStencilAttachment:{view:l.above.view,depthLoadOp:`load`,depthStoreOp:`store`}});e.setPipeline(oa),e.setBindGroup(1,l.water),N(e,ds,re),e.end()}{let e=M.beginRenderPass({label:`clouds`,colorAttachments:l.clouds.map(e=>({view:e.view,loadOp:`clear`,storeOp:`store`}))});e.setPipeline(to),e.setBindGroup(0,x),e.setBindGroup(1,l.drift),e.draw(3),e.end()}F(no,l.fresh.view,l.air,`air`);let ce=Z.look!==`real`;if(ce){F(ao,l.page.view,l.drawn,`drawn`),n.queue.writeBuffer(so,0,function(e,t,n,r){let i=Math.PI/180,a=(t-2e3)/25772*2*Math.PI,o=23.439*i,s=new Float32Array(12);for(let t=0;t<3;t++){let i=[+(t===0),+(t===1),+(t===2)],c=i[1]*Math.cos(o)+i[2]*Math.sin(o),l=i[2]*Math.cos(o)-i[1]*Math.sin(o);s.set(on(e.getTime()/864e5-10957.5,Math.atan2(c,i[0])+a,Math.asin(l),n,r),t*4)}return s}(Z.when,Z.year,c.lon,c.lat));let e=M.beginRenderPass({label:`stars`,colorAttachments:[{view:l.page.view,loadOp:`load`,storeOp:`store`}]});e.setBindGroup(0,x),(f[2]<.05||!P)&&(e.setPipeline(lo),e.setBindGroup(1,l.stars),e.setVertexBuffer(0,oo.rows),e.draw(4,oo.count)),P&&(e.setPipeline(es),e.setBindGroup(1,l.wind),e.draw(128,49)),e.end()}if(F(ns,se.now.view,ce?se.settlePage:se.settle,`settle`),!o||$+1>=o){let e=(e,t,n,r)=>{let i=M.beginRenderPass({label:`glow`,colorAttachments:[{view:t,loadOp:r?`load`:`clear`,storeOp:`store`}]});i.setPipeline(e),i.setBindGroup(0,n),r&&i.setBlendConstant([.6,.6,.6,1]),i.draw(3),i.end()};for(let[t,n]of l.glow.entries())e(as,n.view,se.down[t],!1);for(let t=l.glow.length-1;t>0;t--)e(os,l.glow[t-1].view,l.up[t],!0);F(rs,r(i,a).createView(),se.look,`look`)}let le=oc?.end(M);return n.queue.submit([M.finish()]),le?.(),$++,re};if(t.stills){document.querySelector(`form`).hidden=!0;let[e,r]=[Math.round(innerWidth*devicePixelRatio),Math.round(innerHeight*devicePixelRatio)];for(let i=0;i<t.stills;i++)dc(e,r,t.stills),await n.queue.onSubmittedWorkDone();await i(),document.title=`ready`;return}let el=function(e,t,n){let r=new Set;addEventListener(`keydown`,e=>r.add(e.key.toLowerCase())),addEventListener(`keyup`,e=>r.delete(e.key.toLowerCase())),addEventListener(`blur`,()=>r.clear());let i=!1,a=0,o=[0,0];e.addEventListener(`pointerdown`,t=>{i=!0,e.setPointerCapture(t.pointerId)}),e.addEventListener(`pointerup`,()=>{i=!1}),e.addEventListener(`pointermove`,e=>{i&&(o[0]+=e.movementX,o[1]+=e.movementY)}),e.addEventListener(`wheel`,e=>{e.preventDefault(),a+=e.deltaY},{passive:!1});let s=[0,0,0];return e=>{let i=1-Math.exp(-e*14);t.turn-=o[0]*i*.0022,t.lean=Math.min(Math.max(t.lean+o[1]*i*.0022,-1.55),1.4),o[0]-=o[0]*i,o[1]-=o[1]*i;let c=e=>+!!r.has(e),l=c(`w`)+c(`arrowup`)-c(`s`)-c(`arrowdown`)-a*i*.06;a-=a*i;let u=c(`d`)+c(`arrowright`)-c(`a`)-c(`arrowleft`),d=c(`e`)-c(`q`),f=tn(t.at),p=Math.max(f.h-Math.max(n.height(f.x,f.y),0),1.5),m=Math.min(p*.9+3,4e6)*(r.has(`shift`)?3:1),h=Math.cos(t.lean),g=[Math.sin(t.turn)*h,Math.cos(t.turn)*h,Math.sin(t.lean)],_=[Math.cos(t.turn),-Math.sin(t.turn),0],v=[0,0,d*m],y=1-Math.exp(-e*6);for(let e=0;e<3;e++){let t=v[e]+(g[e]*l+_[e]*u)*m;s[e]=s[e]+(t-s[e])*y}t.at=W(t.at,s,e);let b=tn(t.at),x=Math.max(n.height(b.x,b.y),0)+1.6;b.h<x&&(t.at=en(b.x,b.y,x)),b.h>25484e3&&(t.at=en(b.x,b.y,4*U))}}(e,X,c),tl=function(e,t){let n=document.querySelector(`form`),r=n.querySelector(`#year`),i=n.querySelector(`#hour`),a=n.querySelector(`#when`);n.hidden=!1,n.addEventListener(`submit`,e=>e.preventDefault()),r.addEventListener(`input`,()=>{e.year=function(e){let t=e<=ar[1][0]?0:1,[n,r]=[ar[t],ar[t+1]];return n[1]+(e-n[0])/(r[0]-n[0])*(r[1]-n[1])}(Number(r.value))}),i.addEventListener(`input`,()=>{e.when=new Date(e.when.getTime()+(Number(i.value)/60-sr(e.when))*36e5)}),addEventListener(`keydown`,n=>{n.key.toLowerCase()===`l`&&(e.look=e.look===`real`?`drawn`:`real`);let r=Object.keys(ir)[Number(n.key)-1];r&&t(r,{year:e.year,look:e.look})});let o=``;return(t,s)=>{var c;n.className=e.look===`real`||s?``:`page`,document.activeElement!==r&&(r.value=String(function(e){let t=e<=ar[1][1]?0:1,[n,r]=[ar[t],ar[t+1]];return n[0]+(e-n[1])/(r[1]-n[1])*(r[0]-n[0])}(e.year)));let l=Math.round(sr(e.when)*60)%1440;document.activeElement!==i&&(i.value=String(l));let u=`${Math.floor(l/60)}:${String(l%60).padStart(2,`0`)}`,d=`${(c=e.year)<-443.95?`The headland before the marble temple`:c<-439.9?`The temple being built`:c<480?`The temple of Poseidon at Sounion`:c<1676?`The temple falling to ruin`:`What is left of the temple`}, ${function(e){let t=Math.floor(e),n=t<=0?`${1-t} BC`:`${t}`;return e<-438?`${or[Math.floor((e-t)*12)]} ${n}`:n}(e.year)}, ${u}${t}`;d!==o&&(a.textContent=o=d)}}(Z,cc),nl=performance.now(),rl=0,il=1,al=()=>{let e=performance.now(),n=Math.min((e-nl)/1e3,.1);nl=e,rl+=(n-rl)*.05,el(n),t.scale===void 0&&$%60==59&&(rl>.019&&il>.6?il-=.12:rl<.0125&&il<1&&(il+=.12));let r=t.scale??Math.min(devicePixelRatio,1.5)*il;dc(Math.round(innerWidth*r),Math.round(innerHeight*r),0),globalThis.look={eye:X,now:Z,stand:cc,ink:ts,frames:$,seconds:rl,cost:oc?.told};let i=cn(Z.when,c.lon,c.lat)[2]<-.09;tl(t.speed?`, ${(1/Math.max(rl,.001)).toFixed(0)} pictures a second`:``,i||Math.hypot(...X.at)>8e4),requestAnimationFrame(al)};requestAnimationFrame(al)})().catch(e=>{let t=document.querySelector(`#when`);t.textContent=e.message,t.closest(`form`).hidden=!1,console.error(e.stack)});