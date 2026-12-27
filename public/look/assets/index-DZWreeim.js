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
`,c={radius:`f32`,high:`f32`,gas_high:`f32`,haze_high:`f32`,haze_white:`f32`,haze_forward:`f32`,gas:`vec3f`,haze:`vec3f`,ozone:`vec3f`,ground:`vec3f`},l=(e,t)=>({radius:t/1e3,high:100,gas_high:8,haze_high:1.2,haze_white:.92,haze_forward:.78,gas:[.005802*e.air,.013558*e.air,.0331*e.air],haze:[.0042*e.haze,.00435*e.haze,.0046*e.haze],ozone:[65e-5*e.ozone,.001881*e.ozone,85e-6*e.ozone],ground:[.07,.075,.08]}),u=`struct Net { @location(0) at: vec2f, @location(1) node: vec4f }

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

`,d=`struct Full { @builtin(position) at: vec4f, @location(0) uv: vec2f }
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

`,f=`// Who stands in whose light. \`shade_map\` and \`shade_near\` come from the pass that uses this.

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
  let q = unlay(p); let h = above_sea(p); let d = F.sun.xy; let level = length(d); if (F.sun.z > 0.75) { return 1.0; }
  // only right near the place, where the flat map and the globe agree. Farther off, the slope of the land says enough
  let far = length(q); if (far > 6e5) { return 1.0; }
  let up = normalize(vec3f(p.xy, p.z + F.globe)); let rise = dot(F.sun, up); let along = normalize(F.sun - up * rise); let to = normalize(vec2f(along.xy));
  let slope = rise / sqrt(max(1e-4, 1.0 - rise * rise)); var seen = 1.0; var t = start * (1.0 + jitter);
  for (var i = 0; i < 22; i++) {
    let g = ground_height(q + to * t, t * 0.12) ; let ray = h + t * slope + t * t / (2.0 * F.globe);
    seen = min(seen, 0.5 + (ray - g) / (t * 0.0093)); if (seen <= 0.0 || ray > 5000.0) { break; }
    t *= 1.45;
  }
  return clamp(seen, 0.0, 1.0);
}
`;async function p(e,t){let n=await navigator.gpu?.requestAdapter({powerPreference:`high-performance`});if(!n)throw Error(`This page needs a browser with WebGPU, such as Chrome, Edge or Safari 26.`);if(!n.features.has(`float32-filterable`))throw Error(`This graphics chip cannot smooth fine heights.`);let r=await n.requestDevice({requiredFeatures:[`float32-filterable`],requiredLimits:{maxColorAttachmentBytesPerSample:Math.min(n.limits.maxColorAttachmentBytesPerSample,64)}}),i=0;if(r.addEventListener(`uncapturederror`,e=>{i++<3&&console.error(e.error.message)}),r.lost.then(e=>console.error(`lost: ${e.message}`)),!t){let t=e.getContext(`webgpu`),n=navigator.gpu.getPreferredCanvasFormat();return t.configure({device:r,format:n,alphaMode:`opaque`}),{device:r,format:n,target:()=>t.getCurrentTexture(),show:async()=>{}}}let a;return{device:r,format:`rgba8unorm`,target:(e,t)=>((a?.width!==e||a.height!==t)&&(a=r.createTexture({size:[e,t],format:`rgba8unorm`,usage:17})),a),show:async()=>{let[t,n]=[a.width,a.height],i=Math.ceil(t*4/256)*256,o=r.createBuffer({size:i*n,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),s=r.createCommandEncoder();s.copyTextureToBuffer({texture:a},{buffer:o,bytesPerRow:i},[t,n]),r.queue.submit([s.finish()]),await o.mapAsync(GPUMapMode.READ);let c=new Uint8Array(o.getMappedRange()),l=new Uint8ClampedArray(t*n*4);for(let e=0;e<n;e++)l.set(c.subarray(e*i,e*i+t*4),e*t*4);e.getContext(`2d`).putImageData(new ImageData(l,t,n),0,0)}}}async function m(e,t,n){let r=e.createShaderModule({label:t,code:n}),i=(await r.getCompilationInfo()).messages.filter(e=>e.type===`error`);if(i.length===0)return r;let a=n.split(`
`),o=i.map(e=>`${t}:${e.lineNum}:${e.linePos} ${e.message}
    ${a[e.lineNum-1]?.slice(0,300)}`);throw Error(o.join(`
`))}var h={read:4,write:8,draw:16,from:1,to:2};function g(e,t,n,r,i={}){let a=e.createTexture({label:t,size:[n[0],n[1],n[2]??1],format:r,mipLevelCount:i.mips??1,usage:h.read|h.from|h.to|(i.store?h.write:0)|(r===`r32float`?0:h.draw)});return{texture:a,view:a.createView({dimension:i.stack?`2d-array`:`2d`})}}function _(e,t,n,r){return e.createBuffer({label:t,size:Math.ceil(n/16)*16,usage:r|GPUBufferUsage.COPY_DST})}function v(e,t,n,r){let i=_(e,t,n.byteLength,r);return e.queue.writeBuffer(i,0,n),i}async function y(e){let t=await m(e,`shrink`,`@group(0) @binding(0) var source: texture_2d<f32>; @group(0) @binding(1) var smooth_stop: sampler;
    @vertex fn v(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32((i << 1u) & 2u) * 2.0 - 1.0, f32(i & 2u) * 2.0 - 1.0, 0.0, 1.0); }
    @fragment fn f(@builtin(position) at: vec4f) -> @location(0) vec4f { return textureSampleLevel(source, smooth_stop, at.xy * 2.0 / vec2f(textureDimensions(source)), 0.0); }`),n=e.createSampler({minFilter:`linear`,magFilter:`linear`}),r=new Map;return(i,a)=>{let o=r.get(i.format);o||(o=e.createRenderPipeline({layout:`auto`,vertex:{module:t},fragment:{module:t,targets:[{format:i.format}]}}),r.set(i.format,o));for(let t=0;t<i.depthOrArrayLayers;t++)for(let r=1;r<i.mipLevelCount;r++){let s=e=>i.createView({dimension:`2d`,baseArrayLayer:t,arrayLayerCount:1,baseMipLevel:e,mipLevelCount:1}),c=a.beginRenderPass({colorAttachments:[{view:s(r),loadOp:`clear`,storeOp:`store`}]});c.setPipeline(o),c.setBindGroup(0,e.createBindGroup({layout:o.getBindGroupLayout(0),entries:[{binding:0,resource:s(r-1)},{binding:1,resource:n}]})),c.draw(3),c.end()}}}var b=`struct State { ${Object.entries(c).map(([e,t])=>`${e}: ${t}`).join(`, `)} }
`,x=e=>`${b}@group(0) @binding(${e}) var<uniform> state: State;
`;async function S(e,t){let n=l({air:1,haze:1,ozone:1},t),r=new Float32Array(24);r.set([n.radius,n.high,n.gas_high,n.haze_high,n.haze_white,n.haze_forward]),r.set(n.gas,8),r.set(n.haze,12),r.set(n.ozone,16),r.set(n.ground,20);let i=_(e,`air`,r.byteLength,GPUBufferUsage.UNIFORM);e.queue.writeBuffer(i,0,r);let s=e.createSampler({minFilter:`linear`,magFilter:`linear`}),c={},u=e.createCommandEncoder();for(let t of o){let n=a[t.fills],r=`shape`in n,[o,l,d=1]=n.size,f=g(e,t.fills,[o,l,d],`rgba16float`,{stack:r,store:!0}),p=Object.keys(c).filter(e=>t.shader.includes(`${e}(vec2f`)),h=p.map((e,t)=>`@group(0) @binding(${t+3}) var ${e}_map: texture_2d<f32>;
fn ${e}(uv: vec2f) -> vec4f { return textureSampleLevel(${e}_map, smooth_stop, uv, 0.0); }`).join(`
`),_=await m(e,t.fills,`${x(0)}@group(0) @binding(1) var made: texture_storage_2d${r?`_array`:``}<rgba16float, write>;
${p.length?`@group(0) @binding(2) var smooth_stop: sampler;`:``}
${h}
${t.shader}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) at: vec3u) {
  if (at.x < ${o}u && at.y < ${l}u) { textureStore(made, at.xy, ${r?`at.z, `:``}fill(at)); }
}`),v=e.createComputePipeline({label:t.fills,layout:`auto`,compute:{module:_}}),y=u.beginComputePass();y.setPipeline(v),y.setBindGroup(0,e.createBindGroup({layout:v.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:i}},{binding:1,resource:f.view},...p.length?[{binding:2,resource:s}]:[],...p.map((e,t)=>({binding:t+3,resource:c[e].view}))]})),y.dispatchWorkgroups(Math.ceil(o/8),Math.ceil(l/8),d),y.end(),c[t.fills]=f}return e.queue.submit([u.finish()]),{numbers:i,tables:c}}var C=1024;async function w(e,t,n){let r=await fetch(e),i=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream(`deflate`))).arrayBuffer()),a=C*C,o=new Float32Array(a),s=(n-t)/65535;for(let e=0;e<C;e++){let n=0;for(let r=e*C,c=r+C;r<c;r++)n=n+i[r]+i[a+r]*256&65535,o[r]=t+n*s}return o}var T=async e=>createImageBitmap(await(await fetch(e)).blob(),{premultiplyAlpha:`none`,colorSpaceConversion:`none`});async function E(e,t){let n=await(await fetch(`./ground.json`)).json(),r=n.squares.length,i=Math.log2(n.side)-1,a=g(e,`heights`,[C,C,r],`r32float`,{stack:!0}),o=g(e,`colours`,[n.side,n.side,r],`rgba8unorm-srgb`,{stack:!0,mips:i}),s=g(e,`shapes`,[n.side,n.side,r],`rgba8unorm`,{stack:!0,mips:i}),c=[],l=(t,n,r)=>e.queue.copyExternalImageToTexture({source:n},{texture:t,origin:[0,0,r],premultipliedAlpha:!1},[n.width,n.height]),u=async(t,n)=>{let r=await T(`./${t}.webp`),i=g(e,t,[r.width,r.height],n,{mips:8});return l(i.texture,r,0),i},[d,f]=await Promise.all([u(`globe`,`rgba8unorm-srgb`),u(`clouds`,`rgba8unorm`),...n.squares.map(async(t,n)=>{let[r,i,u]=await Promise.all([w(`./height-${t.k}.bin`,t.low,t.high),T(`./colour-${t.k}.webp`),T(`./shape-${t.k}.webp`)]);c[n]=r,e.queue.writeTexture({texture:a.texture,origin:[0,0,n]},r,{bytesPerRow:C*4},[C,C]),l(o.texture,i,n),l(s.texture,u,n)})]),p=e.createCommandEncoder();for(let e of[o,s,d,f])t(e.texture,p);return e.queue.submit([p.finish()]),{heights:a,colours:o,shapes:s,globe:d,clouds:f,lon:n.lon,lat:n.lat,height:(e,t)=>{let n=Math.min(Math.max(Math.ceil(Math.log2(Math.max(Math.abs(e),Math.abs(t),1)/128)),0),r-1),i=128*2**n,a=Math.min(Math.max((e/(2*i)+.5)*C-.5,0),1022.999),o=Math.min(Math.max((-t/(2*i)+.5)*C-.5,0),1022.999),s=Math.floor(a),l=Math.floor(o),u=(e,t)=>c[n][t*C+e],d=u(s,l)+(u(s+1,l)-u(s,l))*(a-s);return d+(u(s,l+1)+(u(s+1,l+1)-u(s,l+1))*(a-s)-d)*(o-l)}}}var D=6371e3,O=(e,t,n=1)=>[e[0]+t[0]*n,e[1]+t[1]*n,e[2]+t[2]*n],ee=(e,t)=>e[0]*t[0]+e[1]*t[1]+e[2]*t[2],k=(e,t)=>[e[1]*t[2]-e[2]*t[1],e[2]*t[0]-e[0]*t[2],e[0]*t[1]-e[1]*t[0]],A=e=>Math.hypot(e[0],e[1],e[2]),j=e=>{let t=A(e)||1;return[e[0]/t,e[1]/t,e[2]/t]};function M(e,t,n){let r=Math.hypot(e,t),i=r/D,a=r<1e-6?1/D:Math.sin(i)/r,o=Math.sin(i/2);return[e*a*(D+n),t*a*(D+n),n*Math.cos(i)-2*D*o*o]}function N(e){let t=e[2]+D,n=Math.hypot(e[0],e[1]),r=n<1e-6?0:Math.atan2(n,t)*D/n,i=(ee(e,e)+2*e[2]*D)/(Math.hypot(n,t)+D);return{x:e[0]*r,y:e[1]*r,h:i}}function te(e,t){let n=new Float64Array(16);for(let r=0;r<4;r++)for(let i=0;i<4;i++){let a=0;for(let n=0;n<4;n++)a+=e[n*4+i]*t[r*4+n];n[r*4+i]=a}return n}function ne(e,t,n,r){let i=1/Math.tan(e/2),a=new Float64Array(16);return a[0]=i/t,a[5]=i,a[8]=-r[0],a[9]=-r[1],a[11]=-1,a[14]=n,a}function re(e,t){let n=j([-e[0],-e[1],-e[2]]),r=j(k(t,n)),i=k(n,r),a=new Float64Array(16);for(let e=0;e<3;e++)a[e*4]=r[e],a[e*4+1]=i[e],a[e*4+2]=n[e];return a[15]=1,a}var P=128*2**18;function ie(e,t,n){let r=N(e),i=Math.sqrt(Math.max(0,2*D*Math.max(r.h,0)+r.h*r.h))+26e4,a=0,o=(s,c,l)=>{let u=Math.min(Math.max(r.x,s),s+l),d=Math.min(Math.max(r.y,c),c+l);if(Math.hypot(u,d)>Math.PI*6371e3*.98)return;let f=M(u,d,0),p=A([f[0]-e[0],f[1]-e[1],f[2]-e[2]]),m=M(s+l/2,c+l/2,0),h=[m[0]-e[0],m[1]-e[1],m[2]-e[2]],g=Math.min(l,6e3)+80;if(l<5e6){let e=l*.72+g;if(A(h)-e>i)return;for(let n of t)if(n[0]*h[0]+n[1]*h[1]+n[2]*h[2]<-e)return}let _=l/2;l>6&&p<_*2.6?(o(s,c,_),o(s+_,c,_),o(s,c+_,_),o(s+_,c+_,_)):a*4+4>n.length||(n.set([s,c,l,l*2.6],a*4),a++)};return o(-P,-P,P*2),a}var ae={space:{at:[-9e5,-26e5,95e5],to:[1e5,-2e5,0],tall:45,when:`2026-09-24T09:30:00Z`},sea:{at:[-12e4,-52e4,42e4],to:[0,6e4,0],tall:45,when:`2026-09-24T07:30:00Z`},attica:{at:[9e3,-22e3,9500],to:[-6e3,14e3,0],tall:45,when:`2026-09-24T06:30:00Z`},cape:{at:[420,-760,210],to:[-10,20,45],tall:40,when:`2026-09-24T06:10:00Z`},temple:{at:[48,-62,66],to:[0,0,66],tall:42,when:`2026-09-24T14:45:00Z`},rocks:{at:[-28,-30,60.5],to:[-8,-14,57],tall:45,when:`2026-09-24T14:45:00Z`},dusk:{at:[70,40,68],to:[-10,-8,66],tall:40,when:`2026-09-24T16:12:00Z`}},F=[397,61,11],oe=[12,2,.12];function I(e){let t=Math.sqrt(9.81*e*(1+(e/370)**2)),n=2*Math.PI/4096;return Math.round(t/n)*n}function L(e,t,n,r){let i=e=>Math.sqrt(9.81/e*(1+(e/370)**2)),a=9.81/n**2*r**2,o=i(e),s=i(a),c=Math.sqrt(.00144)*n*.9,l=Math.exp(-1.25*(a/e)**2),u=.08*(1+4*r**-3),d=(r<1?1.7:1.7+6*Math.log10(r))**Math.exp(-((Math.sqrt(e/a)-1)**2)/(2*u*u)),f=.003*Math.sqrt(r)*(s/o)*l*d*Math.exp(-r/Math.sqrt(10)*(Math.sqrt(e/a)-1)),p=.01*(c<.23?1+Math.log(c/.23):1+3*Math.log(c/.23)),m=.5*Math.max(p,0)*(.23/o)*l*d*Math.exp(-.25*(e/370-1)**2),h=Math.tanh(Math.log(2)/4+4*(o/s)**2.5+c/.23*.13*(.23/o)**2.5);return Math.max(0,(f+m)*(1+h*Math.cos(2*t))/(2*Math.PI*e**4))}function R(e,t,n=1.6){let r=new Float32Array(F.length*256*256*4),i=new Float32Array(F.length*256*256),a=[0,0,0,0],o=0;F.forEach((s,c)=>{let l=function(e){let t=e;return()=>{t=t+0x6d2b79f5|0;let e=Math.imul(t^t>>>15,1|t);return(((e=e+Math.imul(e^e>>>7,61|e)^e)^e>>>14)>>>0)/4294967296}}(1e3+c),u=2*Math.PI/s,d=c===0?0:2*Math.PI/oe[c-1],f=2*Math.PI/oe[c],p=new Float32Array(131072);for(let r=0;r<256;r++)for(let s=0;s<256;s++){let m=(s<128?s:s-256)*u,h=(r<128?r:r-256)*u,g=Math.hypot(m,h),_=r*256+s,v=Math.sqrt(-2*Math.log(Math.max(l(),1e-9))),y=2*Math.PI*l();if(i[c*256*256+_]=I(g),g<d||g>=f||g===0)continue;let b=Math.atan2(h,m)-t,x=Math.cos(b)>0?1:.12,S=L(g,b,e,n)*u*u*x*1.8,C=Math.sqrt(S/2);p[_*2]=v*Math.cos(y)*C*Math.SQRT1_2,p[_*2+1]=v*Math.sin(y)*C*Math.SQRT1_2,a[c]+=S*g*g,o+=S}for(let e=0;e<256;e++)for(let t=0;t<256;t++){let n=e*256+t,i=(256-e)%256*256+(256-t)%256;r.set([p[n*2],p[n*2+1],p[i*2],-p[i*2+1]],(c*256*256+n)*4)}});let s=.003+.00512*e;return a[3]=Math.max(.002,s-a[0]-a[1]-a[2]),{first:r,beats:i,steep:a,high:4*Math.sqrt(o)}}async function se(e,t,n,r){let i=R(t,n),a=GPUBufferUsage.STORAGE,o=v(e,`first`,i.first,a),s=v(e,`beats`,i.beats,a),c=_(e,`field`,F.length*256*256*32,a),l=_(e,`clock`,16,GPUBufferUsage.UNIFORM),u=g(e,`waves`,[256,256,F.length*2],`rgba16float`,{stack:!0,store:!0,mips:8}),d=u.texture.createView({dimension:`2d-array`,mipLevelCount:1}),f=await m(e,`waves`,`const PATCH = array<f32, 3>(${F.map(e=>e.toFixed(1)).join(`, `)});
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
`),p=GPUShaderStage.COMPUTE,h=e.createBindGroupLayout({entries:[{binding:0,visibility:p,buffer:{}},{binding:1,visibility:p,buffer:{type:`read-only-storage`}},{binding:2,visibility:p,buffer:{type:`read-only-storage`}},{binding:3,visibility:p,buffer:{type:`storage`}},{binding:4,visibility:p,storageTexture:{format:`rgba16float`,viewDimension:`2d-array`}}]}),y=(t,n={})=>e.createComputePipeline({layout:e.createPipelineLayout({bindGroupLayouts:[h]}),compute:{module:f,entryPoint:t,constants:n}}),[b,x,S,C]=[y(`stir`),y(`sum`,{ALONG:1}),y(`sum`,{ALONG:256}),y(`finish`)],w=e.createBindGroup({layout:h,entries:[{binding:0,resource:{buffer:l}},{binding:1,resource:{buffer:o}},{binding:2,resource:{buffer:s}},{binding:3,resource:{buffer:c}},{binding:4,resource:d}]});return{waves:u,steep:i.steep,high:i.high,stir(t,n){e.queue.writeBuffer(l,0,new Float32Array([n%4096]));let i=t.beginComputePass({label:`waves`});i.setBindGroup(0,w),i.setPipeline(b),i.dispatchWorkgroups(32,32,F.length);for(let e of[x,S])i.setPipeline(e),i.dispatchWorkgroups(64,4,F.length*2);i.setPipeline(C),i.dispatchWorkgroups(32,32,F.length),i.end(),r(u.texture,t)}}}var z=`modulepreload`,B={},V={},ce=function(e,t,n){if(t in e)return e[t];let r=n();if(!r){e[t]=void 0;return}let i=r.then(()=>{e[t]=void 0},n=>{throw delete e[t],n});return e[t]=i,i},le=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e,i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);r=function(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}(t.map(t=>{var r;t=function(e,t){return new URL(e,t).href}(t,n);let i=(r=t,import.meta.resolve?new URL(import.meta.resolve(r)):new URL(r,import.meta.url)),o=i.pathname.endsWith(`.css`);return ce(B,i.href,()=>{if(e===void 0){e={all:new Set,styles:new Set};let t=document.getElementsByTagName(`link`);for(let n=t.length-1;n>=0;n--){let r=t[n];e.all.add(r.href),r.rel===`stylesheet`&&e.styles.add(r.href)}}let t=o?e.styles:e.all,n=o?V[i.href]:void 0;if(!n&&t.has(i.href))return;let r=document.createElement(`link`);if(r.rel=o?`stylesheet`:z,o||(r.as=`script`),r.crossOrigin=``,r.href=i.href,a&&r.setAttribute(`nonce`,a),n&&delete V[i.href],n?.isConnected?n.replaceWith(r):document.head.appendChild(r),o)return new Promise((e,t)=>{let n=a=>{r.removeEventListener(`load`,n),r.removeEventListener(`error`,n),a.type===`error`?(V[i.href]=r,t(Error(`Unable to preload CSS for ${i}`))):e(a)};r.addEventListener(`load`,n),r.addEventListener(`error`,n)})})}).filter(e=>e!==void 0))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})},H=[24,110,520];(async function(){let o=document.querySelector(`canvas`),c=document.querySelector(`p`),L=function(e){let t=t=>e.has(t)?Number(e.get(t)):void 0;return{view:e.get(`view`)??`cape`,stills:t(`stills`),when:e.has(`when`)?new Date(e.get(`when`)):void 0,year:t(`year`),tall:t(`tall`),beat:t(`beat`),exposure:t(`exposure`),scale:t(`scale`),look:e.get(`look`)??`real`}}(new URLSearchParams(location.search)),{device:z,target:i,show:a,format:e}=await p(o,!!L.stills),t=await y(z),[l,h,b]=await Promise.all([E(z,t),S(z,D),se(z,6.5,-105*Math.PI/180,t)]),C=GPUShaderStage.VERTEX,w=GPUShaderStage.FRAGMENT,T=z.createBindGroupLayout({entries:[{binding:0,visibility:C|w,buffer:{}},...[1,2,3].map(e=>({binding:e,visibility:C|w,sampler:{}})),...[4,5,6,9,10].map(e=>({binding:e,visibility:C|w,texture:{viewDimension:`2d-array`}})),...[7,8,11,12,14].map(e=>({binding:e,visibility:C|w,texture:{}})),{binding:13,visibility:C|w,buffer:{}}]}),ee=_(z,`frame`,592,GPUBufferUsage.UNIFORM),k={minFilter:`linear`,magFilter:`linear`,mipmapFilter:`linear`},A={...k,addressModeU:`repeat`,addressModeV:`repeat`,maxAnisotropy:8},P=g(z,`sky`,[256,144],`rgba16float`),[F,oe]=[P,g(z,`nothing`,[1,1],`rgba16float`)].map(e=>z.createBindGroup({layout:T,entries:[{binding:0,resource:{buffer:ee}},{binding:1,resource:z.createSampler(k)},{binding:2,resource:z.createSampler({...k,maxAnisotropy:16})},{binding:3,resource:z.createSampler(A)},{binding:4,resource:l.heights.view},{binding:5,resource:l.colours.view},{binding:6,resource:l.shapes.view},{binding:7,resource:h.tables.thin.view},{binding:8,resource:h.tables.many.view},{binding:9,resource:h.tables.round_sky.view},{binding:11,resource:l.clouds.view},{binding:12,resource:l.globe.view},{binding:10,resource:b.waves.view},{binding:13,resource:{buffer:h.numbers}},{binding:14,resource:e.view}]})),I=[`// What the shader of every form can use. The engine puts this in front of it, and fills in the values.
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
`,`// Chance that is the same every time: the same place always gets the same numbers.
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
`,`struct Frame {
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
@group(0) @binding(11) var cloud_map: texture_2d<f32>;
@group(0) @binding(14) var sky_map: texture_2d<f32>;
@group(0) @binding(12) var globe: texture_2d<f32>;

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
`,x(13),s,`// The ground of the Earth, read from nested squares around a place that is well measured.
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
    let dry = textureSampleLevel(globe, smooth_stop, globe_uv(q), 0.0).a;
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
    a = mix(a, vec4f(textureSampleLevel(globe, smooth_stop, globe_uv(q), max(log2(size), 0.0)).rgb, 0.0), out);
    b = mix(b, vec4f(0.50196, 0.50196, 1.0, 0.3), out);
  }
  let xy = (b.xy * 255.0 - 128.0) / 127.0;
  return Land(a.rgb, a.a, vec3f(xy, sqrt(max(0.02, 1.0 - dot(xy, xy)))), b.z, b.w);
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
`),n=(e,...t)=>m(z,e,[I,...t].join(`
`)),[R,r,B,V,ce,ue,de,et]=await Promise.all([n(`ground`,`const CELLS = 96.0; override CASCADE = 0; `,`// What the ground is made of. The satellite says what colour a place is, ten metres at a time. Everything finer grows
// here from the lie of the land: bare rock where it is steep, earth and stones where it is not.

struct Rough { slope: vec3f, high: f32 }

/// Bumps of all sizes from \`size\` down to what a pixel can show, each \`keep\` times as high as the one before.
fn grain(p: vec3f, size: f32, keep: f32, step: f32, count: i32) -> Rough {
  var q = p / size; var s = size; var a = 1.0; var o = Rough(vec3f(0.0), 0.0);
  for (var i = 0; i < count; i++) {
    let much = seen_at(s, step); if (much <= 0.0) { break; }
    let b = bumps(q, FAR_ROUND); o.slope += b.xyz * a * much; o.high += b.w * a * much;
    q = q * 2.03 + 11.7; s /= 2.03; a *= keep;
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
  if (near > 0.0 && at.height > -30.0) {
    let wide = grain(p, 7.0, 0.62, at.step, 4);
    let steep = eased(0.90, 0.62, flat + wide.high * 0.16) ;
    let shore = eased(5.0, 1.2, at.height + wide.high * 2.0);
    let rock = clamp(max(steep, shore) * (1.0 - 0.75 * land.green), 0.0, 1.0);
    // rock: beds that lean, broken across, with a rough face
    let bed = dot(p, normalize(vec3f(0.18, 0.32, 1.0)));
    let fine = grain(p * vec3f(1.0, 1.0, 1.7), 1.3, 0.66, at.step, 8);
    let beds = bumps(vec3f(bed * 2.3 + wide.high * 0.6, p.x * 0.06, p.y * 0.06), FAR_ROUND);
    let split = cells(p * vec3f(0.55, 0.55, 1.1) + fine.slope * 0.05); let crack = eased(0.10, 0.0, split.next - split.near) * seen_at(0.5, at.step);
    let stony = cells(p * 5.5); let stones = eased(0.42, 0.26, stony.near) * seen_at(0.18, at.step) * eased(0.35, 0.8, stony.own.x);
    let small = grain(p, 0.35, 0.6, at.step, 6);
    // colours turn round the one that the satellite saw
    let warm = vec3f(1.16, 0.99, 0.78); let cool = vec3f(0.95, 1.0, 1.04);
    var of_rock = colour * mix(warm, cool, eased(-0.25, 0.35, beds.w + wide.high * 0.5)) * (1.12 + 0.5 * fine.high + 0.25 * beds.w) * (1.0 - 0.55 * crack);
    of_rock = mix(of_rock, of_rock * vec3f(0.50, 0.46, 0.40), eased(2.2, 0.4, at.height + wide.high) );            // wet and dark by the water
    var of_earth = colour * (1.0 + 0.35 * small.high + 0.2 * wide.high) * mix(vec3f(1.0), vec3f(1.12, 1.0, 0.86), 0.5 + wide.high);
    of_earth = mix(of_earth, vec3f(0.42, 0.38, 0.32) * (0.75 + 0.5 * stony.own.y), stones * 0.8);
    colour = mix(colour, mix(of_earth, of_rock, rock), near);
    let bend = mix(small.slope * 0.30 + stony.toward * stones * 1.2, fine.slope * 0.55 + vec3f(0.0, 0.0, 1.0) * beds.x * 0.25 + (split.toward) * crack * 0.8, rock) * near;
    n = normalize(n - (bend - at.up * dot(bend, at.up)) );
    open *= mix(1.0, mix(clamp(0.92 + 0.45 * small.high, 0.4, 1.0), clamp(0.9 + 0.55 * fine.high, 0.35, 1.0) * (1.0 - 0.6 * crack), rock), near);
    rough = mix(0.95, mix(0.82, 0.35, eased(1.6, 0.2, at.height + wide.high)), rock * near);
  }
  var s = plain(max(colour, vec3f(0.004)), n); s.rough = rough; s.open = clamp(open, 0.05, 1.0);
  return s;
}
`,u,`struct Through {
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

struct Painted {
  @location(0) colour: vec4f,
  @location(1) normal: vec4f,
  @location(2) more: vec4f,
  @location(3) moved: vec2f,
}

fn paint(s: Surface, kind: f32, now: vec3f, before: vec3f) -> Painted {
  return Painted(vec4f(s.colour, s.open), vec4f(s.normal, s.rough), vec4f(s.through, kind), (now.xy / now.z - before.xy / before.z) * vec2f(0.5, -0.5));
}

@fragment fn ground_paint(v: Through) -> Painted {
  now.year = F.year; let p = v.p + F.eye; var at: Ground;
  let dx = dpdx(v.q); let dy = dpdy(v.q);
  at.up = normalize(vec3f(p.xy, p.z + F.globe)); at.metres = p; at.step = max(length(v.p) * F.pixel, 0.004);
  at.height = above_sea(p);
  return paint(ground(at, v.q, dx, dy), 0.0, v.now, v.before);
}
`),n(`water`,`const CELLS = 96.0; `,d,f,u,`@group(1) @binding(0) var lit: texture_2d<f32>;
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
  let sun = air_sun(g, F.sun); var seen = 1.0; if (sun.r > 1e-4) { seen = past_hills(p + up * 0.5, max(6.0, far * 0.01), dice); if (far < 1200.0) { seen *= past_things(p, up, dice * 6.283); } }
  let above = air_sky(g, up, F.sun); let falls = sun * seen * max(dot(up, F.sun), 0.0) + above;

  // what lies under it, bent towards the eye
  let bent = refract(toward, n, 0.75); let steep = max(-dot(bent, up), 0.2); let long = deep / steep;
  let sun_long = deep / sqrt(1.0 - (1.0 - pow(max(dot(up, F.sun), 0.0), 2.0)) * 0.5625);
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
  let h = normalize(F.sun - toward); let hz = max(dot(h, up), 0.01); let east = turn(q, vec3f(1.0, 0.0, 0.0)); let north = turn(q, vec3f(0.0, 1.0, 0.0));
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
`),n(`air`,d,`// The air between the eye and everything else, and the sky where there is nothing else.

@group(1) @binding(0) var lit: texture_2d<f32>;
@group(1) @binding(1) var g_depth: texture_depth_2d;

/// The face of the Sun. It is a little darker towards its edge.
fn sun_disc(toward: vec3f) -> vec3f {
  let a = length(cross(toward, F.sun)); if (dot(toward, F.sun) < 0.0 || a > 0.00475) { return vec3f(0.0); }
  let m = sqrt(max(0.0, 1.0 - pow(a / 0.00465, 2.0))); return vec3f(46000.0) * (1.0 - vec3f(0.5, 0.6, 0.75) * (1.0 - m)) * eased(0.00475, 0.0045, a);
}

@fragment fn through_air(v: Full) -> @location(0) vec4f {
  let px = vec2i(v.at.xy); let z = textureLoad(g_depth, px, 0); let toward = way(v.uv); let dice = chance(v.at.xy); let eye = on_globe(F.eye);
  if (z <= 0.0) { let sky = air_look(eye, toward, 1e9, F.sun, 28, dice); return vec4f(sky.light + sun_disc(toward) * sky.through, 1.0); }
  let air = air_look(eye, toward, length(spot_at(v.uv, z)) / F.globe, F.sun, 14, dice);
  return vec4f(textureLoad(lit, px, 0).rgb * air.through + air.light, 1.0);
}

/// The whole sky as the sea below the eye sees it, for the sea to throw back.
@fragment fn sky_round(v: Full) -> @location(0) vec4f {
  let at = unlay(F.eye); return vec4f(air_look(on_globe(lay(at, 3.0)), sky_way(v.uv), 1e9, F.sun, 24, 0.5).light, 1.0);
}
`),n(`open`,d,`// How open each spot is to the sky, as far as the picture itself can tell: how high the things around it rise.
// After "Practical Realtime Strategies for Accurate Indirect Occlusion", Jimenez and others, 2016.

@group(1) @binding(0) var g_normal: texture_2d<f32>;
@group(1) @binding(1) var g_depth: texture_depth_2d;

fn seen_spot(px: vec2f) -> vec3f {
  let z = textureLoad(g_depth, vec2i(clamp(px, vec2f(0.0), F.size - 1.0)), 0); return spot_at((floor(px) + 0.5) / F.size, max(z, 1e-9));
}

@fragment fn openness(v: Full) -> @location(0) vec4f {
  let px = vec2i(v.at.xy); let z = textureLoad(g_depth, px, 0); if (z <= 0.0) { return vec4f(1.0); }
  let p = spot_at(v.uv, z); let far = length(p); let to_eye = -p / far; let n = normalize(textureLoad(g_normal, px, 0).xyz);
  // a hollow is looked at within four metres of a near spot, and wider for far ones
  let round_ = max(4.0, far * 0.02); let wide = min(round_ / (far * F.pixel), F.size.y * 0.16); if (wide < 2.0) { return vec4f(1.0); }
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
        let q = seen_spot(v.at.xy + off * select(-1.0, 1.0, k == 0)) - p; let l = length(q); let c = dot(q / max(l, 1e-6), to_eye);
        let fade = clamp(1.0 - (l - round_ * 0.4) / (round_ * 0.6), 0.0, 1.0); let low = select(cos(g - PI_AIR * 0.5), cos(g + PI_AIR * 0.5), k == 0);
        if (k == 0) { least.x = max(least.x, mix(low, c, fade)); } else { least.y = max(least.y, mix(low, c, fade)); }
      }
    }
    let h1 = g + clamp(acos(clamp(least.x, -1.0, 1.0)) - g, -PI_AIR * 0.5, PI_AIR * 0.5); let h2 = g + clamp(-acos(clamp(least.y, -1.0, 1.0)) - g, -PI_AIR * 0.5, PI_AIR * 0.5);
    let area = (cos(g) + 2.0 * h1 * sin(g) - cos(2.0 * h1 - g)) * 0.25 + (cos(g) + 2.0 * h2 * sin(g) - cos(2.0 * h2 - g)) * 0.25;
    sum += size_n * area;
  }
  return vec4f(clamp(sum / f32(SLICES), 0.0, 1.0));
}
`),n(`light`,d,f,`@group(1) @binding(0) var g_colour: texture_2d<f32>;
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

@fragment fn light(v: Full) -> @location(0) vec4f {
  let px = vec2i(v.at.xy); let z = textureLoad(g_depth, px, 0); let toward = way(v.uv); let dice = chance(v.at.xy);
  if (z <= 0.0) { return vec4f(0.0); }
  let rel = spot_at(v.uv, z); let p = rel + F.eye; let c = textureLoad(g_colour, px, 0); let ng = textureLoad(g_normal, px, 0); let more = textureLoad(g_more, px, 0);
  let n = normalize(ng.xyz); let g = on_globe(p); let far = length(rel);
  let hidden = textureLoad(g_open, px, 0).r; let open = min(c.a, 1.0) * hidden;
  let sun = air_sun(g, F.sun); var seen = 1.0; let nl = dot(n, F.sun);
  if (max(sun.r, sun.g) > 1e-4) {
    if (far < 2500.0) { seen = past_things(p, n, dice * 6.283); }
    if (seen > 0.0) { seen *= past_hills(p + n * 0.3, select(max(40.0, far * 0.01), 25.0, more.a > 0.5), dice); }
  }
  if (more.a < 0.5) { seen *= caustic(unlay(p), -above_sea(p)); }
  let sky = air_sky(g, n, F.sun);
  // light that has bounced once more before it leaves a hollow takes on the colour of the hollow
  let bounce = open / max(vec3f(1.0) - c.rgb * (1.0 - open), vec3f(0.2));
  var out = c.rgb * (sun * seen * max(nl, 0.0) + sky * bounce);
  out += more.rgb * sun * seen * max(-nl, 0.0) + more.rgb * sky * open * 0.4;
  if (ng.a < 0.9) { out += sun * seen * gloss(n, -toward, F.sun, ng.a, vec3f(0.04)); let f = 0.04 + 0.96 * pow(1.0 - max(dot(n, -toward), 0.0), 5.0); out += air_sky(g, reflect(toward, n), F.sun) * f * open * (1.0 - ng.a) * 0.6; }
  return vec4f(out, 1.0);
}
`),n(`settle`,d,`// Each picture is taken a little beside the last one, and they are laid over each other. That smooths every edge.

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
`),n(`real`,d,`// The near-real look: as a good camera would have taken it.

@group(1) @binding(0) var seen: texture_2d<f32>;
@group(1) @binding(1) var glow: texture_2d<f32>;

/// Bring any brightness into what a screen can show, and keep the colours true while it does so. This is AgX by Troy
/// Sobotka, with the curve fitted by Benjamin Wrensch, and a little more contrast.
fn agx(c: vec3f) -> vec3f {
  let into = mat3x3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  let back = mat3x3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  let x = clamp((log2(max(into * c, vec3f(1e-10))) + 12.47393) / 16.5, vec3f(0.0), vec3f(1.0)); let x2 = x * x; let x4 = x2 * x2;
  var v = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  let grey_ = dot(v, vec3f(0.2126, 0.7152, 0.0722)); v = pow(max(v, vec3f(0.0)), vec3f(1.22)); v = mix(vec3f(dot(v, vec3f(0.2126, 0.7152, 0.0722))), v, 1.22);
  return max(back * v, vec3f(0.0));
}

@fragment fn real(v: Full) -> @location(0) vec4f {
  let c = mix(textureLoad(seen, vec2i(v.at.xy), 0).rgb, textureSampleLevel(glow, smooth_stop, v.uv, 0.0).rgb, 0.035);
  let out = agx(c * exp2((F.exposure + 1.0))) + (chance(v.at.xy) - 0.5) / 255.0;
  return vec4f(out, 1.0);
}
`),m(z,`bloom`,`// A lens scatters a little of the light. Bright things get a soft wide glow, and no light is added.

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
`)]),tt=[`rgba8unorm-srgb`,`rgba16float`,`rgba8unorm`,`rg16float`],U=(...e)=>z.createBindGroupLayout({entries:e.map(e=>({...e,visibility:w}))}),W=e=>({binding:e,texture:{sampleType:`unfilterable-float`}}),G=e=>({binding:e,texture:{sampleType:`depth`}}),nt={topology:`triangle-list`,cullMode:`back`},rt=z.createPipelineLayout({bindGroupLayouts:[T]}),it=[{arrayStride:8,attributes:[{shaderLocation:0,offset:0,format:`float32x2`}]},{arrayStride:16,stepMode:`instance`,attributes:[{shaderLocation:1,offset:0,format:`float32x4`}]}],at=z.createRenderPipeline({label:`ground`,layout:rt,vertex:{module:R,entryPoint:`ground_net`,buffers:it},primitive:nt,depthStencil:{format:`depth32float`,depthCompare:`greater`,depthWriteEnabled:!0},fragment:{module:R,entryPoint:`ground_paint`,targets:tt.map(e=>({format:e}))}}),ot=H.map((e,t)=>z.createRenderPipeline({label:`ground shade ${t}`,layout:rt,vertex:{module:R,entryPoint:`ground_shade`,buffers:it,constants:{CASCADE:t}},primitive:{topology:`triangle-list`,cullMode:`none`},depthStencil:{format:`depth32float`,depthCompare:`greater`,depthWriteEnabled:!0,depthBias:-2,depthBiasSlopeScale:-2}})),K=(e,t,n,r)=>z.createRenderPipeline({label:t,layout:z.createPipelineLayout({bindGroupLayouts:[T,r]}),vertex:{module:e,entryPoint:`whole`},fragment:{module:e,entryPoint:t,targets:[{format:n}]}}),q=`rgba16float`,st=U({binding:0,texture:{}},G(1),{binding:4,texture:{sampleType:`depth`,viewDimension:`2d-array`}},{binding:5,sampler:{type:`comparison`}}),ct=U(W(0),G(1)),lt=z.createRenderPipeline({label:`water`,layout:z.createPipelineLayout({bindGroupLayouts:[T,st]}),vertex:{module:r,entryPoint:`sea_net`,buffers:it},primitive:nt,depthStencil:{format:`depth32float`,depthCompare:`greater`,depthWriteEnabled:!0},fragment:{module:r,entryPoint:`sea_paint`,targets:[{format:q},{format:`rg16float`}]}}),ut=U(W(0),G(1)),dt=U(W(0),W(1),W(2),G(3),{binding:4,texture:{sampleType:`depth`,viewDimension:`2d-array`}},{binding:5,sampler:{type:`comparison`}},W(6)),en=U(W(0),{binding:1,texture:{}},W(2),G(3)),tn=U(W(0),{binding:1,texture:{}}),nn=K(V,`openness`,`r8unorm`,ut),rn=K(ce,`light`,q,dt),an=K(B,`through_air`,q,ct),on=z.createRenderPipeline({label:`sky`,layout:rt,vertex:{module:B,entryPoint:`whole`},fragment:{module:B,entryPoint:`sky_round`,targets:[{format:q}]}}),sn=K(ue,`settle`,q,en),cn=K(de,`real`,e,tn),ln=e=>z.createRenderPipeline({layout:`auto`,vertex:{module:et,entryPoint:`whole`},fragment:{module:et,entryPoint:e,targets:[e===`down`?{format:q}:{format:q,blend:{color:{srcFactor:`constant`,dstFactor:`one-minus-constant`},alpha:{srcFactor:`one`,dstFactor:`zero`}}}]}}),un=ln(`down`),dn=ln(`up`),er=function(){let e=new Float32Array(18818),t=new Uint32Array(55296);for(let t=0;t<97;t++)for(let n=0;n<97;n++)e[(t*97+n)*2]=n/96,e[(t*97+n)*2+1]=t/96;let n=0;for(let e=0;e<96;e++)for(let r=0;r<96;r++){let i=e*97+r,a=(r+e)%2==0?[i,i+1,i+97+1,i,i+97+1,i+97]:[i,i+1,i+97,i+1,i+97+1,i+97];for(let e of a)t[n++]=e}return{at:e,three:t}}(),tr=v(z,`corners`,er.at,GPUBufferUsage.VERTEX),nr=v(z,`threes`,er.three,GPUBufferUsage.INDEX),rr=_(z,`nodes`,96e3,GPUBufferUsage.VERTEX),ir=new Float32Array(24e3),ar=H.map((e,t)=>_(z,`near ${t}`,96e3,GPUBufferUsage.VERTEX)),or=z.createTexture({size:[2048,2048,H.length],format:`depth32float`,usage:20}),sr=z.createSampler({compare:`greater`,minFilter:`linear`,magFilter:`linear`}),cr=z.createSampler(k),lr=(e,t)=>{let n=(n,r)=>g(z,n,[e,t],r),r=tt.map((e,t)=>n(`paint ${t}`,e)),i=n(`depth`,`depth32float`),a=n(`depth with the sea`,`depth32float`),o=n(`lit with the sea`,q),s=n(`through air`,q),[c,l,u,d]=[n(`open`,`r8unorm`),n(`lit`,q),n(`settled a`,q),n(`settled b`,q)],f=[];for(let n=1;n<=7&&t>>n>4;n++)f.push(g(z,`glow ${n}`,[e>>n,t>>n],q));let p=(e,...t)=>z.createBindGroup({layout:e,entries:t.map((e,t)=>({binding:t,resource:e}))});return{w:e,h:t,paint:r,depth:i,above:a,wet:o,fresh:s,hidden:c,lit:l,glow:f,turn:[u,d].map((e,t)=>{let n=t===0?d:u;return{now:e,settle:p(en,s.view,n.view,r[3].view,a.view),look:p(tn,e.view,f[0].view),down:f.map((t,n)=>p(un.getBindGroupLayout(0),n===0?e.view:f[n-1].view,cr))}}),open:p(ut,r[1].view,i.view),light:p(dt,r[0].view,r[1].view,r[2].view,i.view,or.createView({dimension:`2d-array`}),sr,c.view),water:z.createBindGroup({layout:st,entries:[{binding:0,resource:l.view},{binding:1,resource:i.view},{binding:4,resource:or.createView({dimension:`2d-array`})},{binding:5,resource:sr}]}),air:p(ct,o.view,a.view),up:f.map(e=>p(dn.getBindGroupLayout(0),e.view,cr))}},J,Y=ae[L.view],X={at:M(...Y.at),turn:0,lean:0};{let e=M(...Y.to),t=j([e[0]-X.at[0],e[1]-X.at[1],e[2]-X.at[2]]);X.turn=Math.atan2(t[0],t[1]),X.lean=Math.asin(t[2])}let ur=(L.tall??Y.tall)*Math.PI/180,dr=L.when??new Date(Y.when),Z=new Float32Array(148),Q,$=0,ei=(e,t,n)=>{var r;J&&J.w===e&&J.h===t||(o.width=e,o.height=t,J=lr(e,t),$=0);let a=J,s=function(e,t,n){let r=e.getTime()/864e5-10957.5,i=Math.PI/180,a=(357.529+.98560028*r)*i,o=(280.459+.98564736*r+1.915*Math.sin(a)+.02*Math.sin(2*a))*i,s=(23.439-36e-8*r)*i,c=Math.atan2(Math.cos(s)*Math.sin(o),Math.cos(o)),l=Math.asin(Math.sin(s)*Math.sin(o)),u=(280.46061837+360.98564736629*r+t)*i-c,d=n*i;return[-Math.cos(l)*Math.sin(u),Math.sin(l)*Math.cos(d)-Math.cos(l)*Math.sin(d)*Math.cos(u),Math.sin(l)*Math.sin(d)+Math.cos(l)*Math.cos(d)*Math.cos(u)]}(dr,l.lon,l.lat),c=[Math.sin(X.turn)*Math.cos(X.lean),Math.cos(X.turn)*Math.cos(X.lean),Math.sin(X.lean)],u=Math.abs(c[2])>.999?[Math.sin(X.turn),Math.cos(X.turn),0]:[0,0,1],d=(e,t)=>{let n=0;for(let r=1/t,i=e;i>0;i=Math.floor(i/t),r/=t)n+=i%t*r;return n-.5},f=$%32+1,p=[2*d(f,2)/e,2*d(f,3)/t],m=re(c,u),h=ne(ur,e/t,.1,[0,0]),g=ne(ur,e/t,.1,p),_=te(h,m);Q||={m:_,eye:X.at},Z.set(te(g,m),0),Z.set(te(function(e){let t=new Float64Array(16);for(let n=0;n<4;n++)for(let r=0;r<4;r++)t[n*4+r]=e[r*4+n];return t}(m),(r=new Float64Array(16),r[0]=1/g[0],r[5]=1/g[5],r[12]=g[8]/g[0],r[13]=g[9]/g[5],r[14]=-1,r[11]=1/g[14],r)),16),Z.set(_,32),Z.set(Q.m,48);let v=L.beat??performance.now()/1e3,y=2*Math.tan(ur/2)/t;Z.set([...X.at,y],64),Z.set([...Q.eye,v],68),Z.set([...s,L.year??dr.getUTCFullYear()],72),Z.set([e,t,...p],76),Z.set([L.exposure??Y.exposure??0,$+1,0,D],80),Z.set([...c,6],84),H.map(e=>function(e,t,n,r,i){let a=re([-e[0],-e[1],-e[2]],Math.abs(e[2])>.95?[0,1,0]:[0,0,1]),o=e=>a[e]*t[0]+a[4+e]*t[1]+a[8+e]*t[2],s=2*n/i,c=Math.round(o(0)/s)*s,l=Math.round(o(1)/s)*s,u=new Float64Array(16);return u[0]=1/n,u[5]=1/n,u[10]=1/r,u[12]=-c/n,u[13]=-l/n,u[14]=.5-o(2)/r,u[15]=1,te(u,a)}(s,O(X.at,c,e*.75),e,3e3,2048)).forEach((e,t)=>Z.set(e,88+t*16)),Z.set([...H,0],136),Z.set([n>0?$+1:0,0,0,0],140),Z.set(b.steep,144),z.queue.writeBuffer(ee,0,Z),Q={m:_,eye:[...X.at]};let x=e=>[_[e],_[4+e],_[8+e]],[S,C,w]=[x(0),x(1),x(3)],T=[O(w,S),O(w,S,-1),O(w,C),O(w,C,-1)].map(j),E=ie(X.at,T,ir);z.queue.writeBuffer(rr,0,ir,0,E*4);let k=z.createCommandEncoder();n&&$!==0||b.stir(k,v);let A=(e,t,n)=>{e.setBindGroup(0,F),e.setVertexBuffer(0,tr),e.setVertexBuffer(1,t),e.setIndexBuffer(nr,`uint32`),e.drawIndexed(er.three.length,n)},M=l.height(N(X.at).x,N(X.at).y),ae=N(X.at).h-M<2e3;H.forEach((e,t)=>{let n=k.beginRenderPass({colorAttachments:[],depthStencilAttachment:{view:or.createView({dimension:`2d`,baseArrayLayer:t,arrayLayerCount:1}),depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}});if(ae){let r=O(X.at,c,e*.75),i=new Float32Array(24e3),a=ie(X.at,[],i),o=0;for(let t=0;t<a;t++){let[n,a,s]=[i[t*4],i[t*4+1],i[t*4+2]];Math.hypot(n+s/2-r[0],a+s/2-r[1])-s*.72>e*1.5+150||(i.copyWithin(o*4,t*4,t*4+4),o++)}z.queue.writeBuffer(ar[t],0,i,0,o*4),n.setPipeline(ot[t]),A(n,ar[t],o)}n.end()});{let e=k.beginRenderPass({colorAttachments:a.paint.map(e=>({view:e.view,loadOp:`clear`,storeOp:`store`,clearValue:[0,0,0,0]})),depthStencilAttachment:{view:a.depth.view,depthClearValue:0,depthLoadOp:`clear`,depthStoreOp:`store`}});e.setPipeline(at),A(e,rr,E),e.end()}let I=(e,t,n,r)=>{let i=k.beginRenderPass({label:r,colorAttachments:[{view:t,loadOp:`clear`,storeOp:`store`}]});i.setPipeline(e),i.setBindGroup(0,n?F:oe),n&&i.setBindGroup(1,n),i.draw(3),i.end()},R=a.turn[$%2];I(nn,a.hidden.view,a.open,`open`),I(rn,a.lit.view,a.light,`light`),k.copyTextureToTexture({texture:a.lit.texture},{texture:a.wet.texture},[e,t]),k.copyTextureToTexture({texture:a.depth.texture},{texture:a.above.texture},[e,t]),I(on,P.view,void 0,`sky`);{let e=k.beginRenderPass({colorAttachments:[a.wet,a.paint[3]].map(e=>({view:e.view,loadOp:`load`,storeOp:`store`})),depthStencilAttachment:{view:a.above.view,depthLoadOp:`load`,depthStoreOp:`store`}});e.setPipeline(lt),e.setBindGroup(1,a.water),A(e,rr,E),e.end()}if(I(an,a.fresh.view,a.air,`air`),I(sn,R.now.view,R.settle,`settle`),!n||$+1>=n){let n=(e,t,n,r)=>{let i=k.beginRenderPass({colorAttachments:[{view:t,loadOp:r?`load`:`clear`,storeOp:`store`}]});i.setPipeline(e),i.setBindGroup(0,n),r&&i.setBlendConstant([.6,.6,.6,1]),i.draw(3),i.end()};a.glow.forEach((e,t)=>n(un,e.view,R.down[t],!1));for(let e=a.glow.length-1;e>0;e--)n(dn,a.glow[e-1].view,a.up[e],!0);I(cn,i(e,t).createView(),R.look,`look`)}return z.queue.submit([k.finish()]),$++,E};if(L.stills){let[e,t]=[Math.round(innerWidth*devicePixelRatio),Math.round(innerHeight*devicePixelRatio)];for(let n=0;n<L.stills;n++)ei(e,t,L.stills),await z.queue.onSubmittedWorkDone();await a(),document.title=`ready`;return}let{steer:ti}=await le(async()=>{let{steer:e}=await import(`./steer-CmwoIDkD.js`);return{steer:e}},[],import.meta.url),ni=ti(o,X,l),ri=performance.now(),ii=0,ai=()=>{let e=performance.now(),t=Math.min((e-ri)/1e3,.1);ri=e,ii+=(t-ii)*.05,ni(t);let n=L.scale??Math.min(devicePixelRatio,1.5),r=ei(Math.round(innerWidth*n),Math.round(innerHeight*n),0),i=N(X.at);c.textContent=`${(1/Math.max(ii,.001)).toFixed(0)} pictures a second, ${r} pieces of ground, ${i.h<3e3?`${i.h.toFixed(0)} m`:`${(i.h/1e3).toFixed(0)} km`} up`,requestAnimationFrame(ai)};requestAnimationFrame(ai)})().catch(e=>{document.querySelector(`p`).textContent=e.message,console.error(e.stack)});export{N as i,O as n,M as r,D as t};