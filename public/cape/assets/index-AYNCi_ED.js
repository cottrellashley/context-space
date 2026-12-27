(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();async function e(e,t,n){let r=e.createShaderModule({label:t,code:n}),i=(await r.getCompilationInfo()).messages.filter(e=>e.type===`error`);if(i.length===0)return r;let a=n.split(`
`),o=i.map(e=>`${t}:${e.lineNum}:${e.linePos} ${e.message}
    ${a[e.lineNum-1]?.slice(0,300)}`);throw Error(o.join(`
`))}var t=`// The page, drawn in one go from flat plates. The plates know what is there, where lines can lie, and when the Sun
// reaches each dot. Here comes the light of this hour, and then the hand that draws: colour as washes, and ink that is
// laid where it is dark. The rules of the hand are in docs/standard.md.

struct View {
  middle: vec2f, step: f32, beat: f32,     // the middle of the view on the page in metres, and how many metres a pixel is wide
  size: vec2f, k: f32, page: f32,          // of the window; how many pixels a fine line is wide; how dark the paper is
  lamp: vec4f,                             // the way to the Sun, or at night to the Moon, and when in its day that is
  light: vec4f,                            // what it sends, and how far the eye has opened
  above: vec4f, front: vec4f, back: vec4f, // the light of the sky from above, from the side of the Sun and from the other
  sun: vec4f,                              // the way to the Sun itself, and the year
  wind: vec4f,                             // how large the strokes of the wind are, twice, and how much of each is seen
}
@group(0) @binding(0) var<uniform> V: View;
@group(0) @binding(1) var smooth_stop: sampler;
@group(0) @binding(2) var smooth_round: sampler;
@group(0) @binding(3) var colours: texture_2d_array<f32>;
@group(0) @binding(4) var reliefs: texture_2d_array<f32>;
@group(0) @binding(5) var times: texture_2d_array<f32>;
@group(0) @binding(6) var more_times: texture_2d_array<f32>;
@group(0) @binding(7) var changes: texture_2d_array<f32>;
@group(0) @binding(8) var rough: texture_2d<f32>;

const PAPER = vec3f(0.972, 0.948, 0.892);
const NIGHT = vec3f(0.032, 0.038, 0.070);
const INK = vec3f(0.070, 0.066, 0.135);
const CHALK = vec3f(1.0, 0.930, 0.780);
const UPWARD = vec3f(0.0, SLANT, RISE);
const TO_EYE = vec3f(0.0, -RISE, SLANT);
/// How many dots thicker a line grows from light to dark.
const GROWS = 1.93;
/// How long, in years, a thing is drawn: first as lines, then with its colour.
const DRAWING = 0.09;

/// Soft bumps from -1 to 1, one to each 1 of \`p\`, read from a small picture that repeats after 32.
fn soft(p: vec2f) -> vec4f { return textureSampleLevel(rough, smooth_round, p / 32.0, 0.0) * 2.0 - 1.0; }

struct Square {
  @location(0) at: vec4f,                  // its west and north edge on the page, its width and its height, in metres
  @location(1) from_: vec4f,               // which part of the plate is shown, in dots
  @location(2) which: vec4u,               // the plate, where its other times are, and the same for the plate before it
  @location(3) more: vec4f,                // how much of it is here, the years between which it changes, and whether it does
}
struct Shown { @builtin(position) clip: vec4f, @location(0) q: vec2f, @location(1) dot_: vec2f, @location(2) @interpolate(flat) which: vec4u, @location(3) @interpolate(flat) more: vec4f, @location(4) @interpolate(flat) grown: f32 }

@vertex fn square(@builtin(vertex_index) i: u32, s: Square) -> Shown {
  let c = vec2f(f32(i & 1u), f32(i >> 1u)); let q = s.at.xy + vec2f(c.x, -c.y) * s.at.zw; let to = (q - V.middle) / V.step / V.size * 2.0;
  return Shown(vec4f(to, 0.0, 1.0), q, mix(s.from_.xy, s.from_.zw, c), s.which, s.more, s.at.z / (s.from_.z - s.from_.x) / V.step);
}

/// Whether the light has come and not yet gone. The Sun is not a point, so it comes and goes over some minutes.
fn between(a: vec4f, b: vec4f) -> vec4f { let u = V.lamp.w; return min(clamp((u - a) * 170.0 + 0.5, vec4f(0.0), vec4f(1.0)), clamp((b - u) * 170.0 + 0.5, vec4f(0.0), vec4f(1.0))); }
fn reached(uv: vec2f, plate: u32, other: u32, building: bool) -> f32 {
  var l = max(between(textureGather(0, times, smooth_stop, uv, plate), textureGather(1, times, smooth_stop, uv, plate)), between(textureGather(2, times, smooth_stop, uv, plate), textureGather(3, times, smooth_stop, uv, plate)));
  if (building) { l = max(l, max(between(textureGather(0, more_times, smooth_stop, uv, other), textureGather(1, more_times, smooth_stop, uv, other)), between(textureGather(2, more_times, smooth_stop, uv, other), textureGather(3, more_times, smooth_stop, uv, other)))); }
  let f = fract(uv * FULL - 0.5); let up = mix(l.w, l.z, f.x); let low = mix(l.x, l.y, f.x); return clamp((mix(up, low, f.y) - 0.5) * 1.5 + 0.5, 0.0, 1.0);
}

fn sky(n: vec3f) -> vec3f {
  let mu = V.sun.z; let level = V.sun.xy / max(length(V.sun.xy), 1e-4); let u = n.z; let s = dot(n.xy, level); let rest = max(0.0, 1.0 - u * u - s * s); let below = vec3f(0.07, 0.075, 0.08) * V.above.rgb;
  return select(V.back.rgb, V.front.rgb, s > 0.0) * s * s + 0.5 * (V.front.rgb + V.back.rgb) * rest + 0.5 * below * (1.0 - u * u) + select(below, V.above.rgb, u > 0.0) * u * u;
}
fn washes(t: f32, many: f32) -> f32 { let f = t * many; let i = floor(f); return (i + smoothstep(0.30, 0.70, f - i)) / many; }

/// Lines where \`s\` is whole, for what is worked out here and not on the plates: the water.
fn ruled(s: f32, grade: f32, much: f32, p: vec2f, apart: f32) -> f32 {
  let wide_ = apart * V.k; let level = log2(max(grade * wide_, 1e-9)); let whole = floor(level); let part = level - whole; let size_ = exp2(whole + 1.0);
  let sway = soft(p / (size_ * 9.0)).x; let press = 1.0 + 0.55 * soft(p / (size_ * 17.0) + 5.0).y; let u = s / size_ + 0.16 * sway; let g = grade / size_;
  let away = 0.5 - abs(fract(u) - 0.5); let other = 0.5 - abs(fract(u + 0.5) - 0.5); let wide = much * press * 0.25 * (1.0 + part) * wide_; let least = 0.55 * V.k;
  let one = clamp(max(wide, least * 0.5) + 0.5 - away / g, 0.0, 1.0) * clamp(wide / (least * 0.5), 0.0, 1.0); let thin_ = wide * (1.0 - part);
  return max(one, clamp(max(thin_, least * 0.5) + 0.5 - other / g, 0.0, 1.0) * clamp(thin_ / (least * 0.5), 0.0, 1.0));
}

struct Known { colour: vec3f, open: f32, kind: i32, n: vec3f, ink: f32, rim: f32, lit: f32 }
fn know(dot_: vec2f, plate: u32, other: u32, building: bool) -> Known {
  let uv = dot_ / FULL; let c = textureSampleLevel(colours, smooth_stop, uv, plate, 0.0); let r = textureSampleLevel(reliefs, smooth_stop, uv, plate, 0.0);
  let kind = i32(textureLoad(colours, clamp(vec2i(dot_), vec2i(0), vec2i(FULL) - 1), plate, 0).a * 255.0 + 0.5) & 3; var xy = r.xy * 2.0 - 1.0;
  if (kind < 2) {
    // small stones and dust are not drawn one by one, or low light would turn level ground into leather
    var about = vec2f(0.0); for (var i = 0; i < 6; i++) { let a = f32(i) * 1.0472 + 0.3; about += textureSampleLevel(reliefs, smooth_stop, clamp((dot_ + vec2f(cos(a), sin(a)) * (3.0 + 2.5 * f32(i & 1))) / FULL, vec2f(0.0), vec2f(1.0)), plate, 0.0).xy; }
    let mean = about / 3.0 - 1.0; let level = eased(0.60, 0.80, mean.y * RISE + SLANT * sqrt(max(0.0, 1.0 - dot(mean, mean)))); xy = mix(xy, mean, level * select(eased(0.55, 0.25, distance(xy, mean)) * 0.85, 0.9, kind == 1));
  }
  return Known(c.rgb, c.a, kind, vec3f(xy.x, 0.0, 0.0) + UPWARD * xy.y + TO_EYE * sqrt(max(0.0, 1.0 - dot(xy, xy))), r.z, r.w, reached(uv, plate, other, building));
}

@fragment fn draw(v: Shown) -> @location(0) vec4f {
  let q_ = v.clip.xy / V.k; let grown = v.grown; let k = V.k;
  var a = know(v.dot_, v.which.x, v.which.y, v.more.w > 0.5); var made = 1.0;
  if (v.more.w > 1.5) {
    // each dot changes once between two plates, in a year of its own. Until then the plate before is shown
    let c = textureLoad(changes, clamp(vec2i(v.dot_), vec2i(0), vec2i(FULL) - 1), v.which.y, 0).r * 255.0; let year = V.sun.w; let part = clamp((year - v.more.y) / (v.more.z - v.more.y), 0.0, 1.0);
    let b = know(v.dot_, v.which.z, v.which.w, true);
    if (c > 254.5) { a.lit = mix(b.lit, a.lit, part); a.open = mix(b.open, a.open, part); a.colour = mix(b.colour, a.colour, part); }
    else { let since = year - (v.more.y + c / 254.0 * (v.more.z - v.more.y)); if (since < 0.0) { let lit = mix(b.lit, a.lit, part); a = b; a.lit = lit; } else { made = min(since / DRAWING, 1.0); a.lit = mix(b.lit, a.lit, part); } }
  }
  let slope = fwidth(a.ink); let sea = a.kind == 3; let plant = a.kind == 2; let world = at_sea(v.q); let on = v.q / V.step / k;

  // the light of this hour
  let nl = dot(a.n, V.lamp.xyz); let hollow = vec3f(0.30) * (V.light.rgb * max(V.lamp.z, 0.0) + V.above.rgb) * (1.0 - a.open) * 0.30;
  var light = a.colour * (V.light.rgb * a.lit * max(nl, 0.0) + sky(a.n) * a.open * mix(1.0, a.open, 0.5) + hollow); if (plant) { light += a.colour * V.light.rgb * a.lit * max(-nl, 0.0) * 0.7; }
  if (sea) { light += V.above.rgb * 0.030; }
  let c = agx(light * V.light.w); let tone = dot(c, vec3f(0.2126, 0.7152, 0.0722));

  // night takes the dark places first and the bright ones last
  let page = clamp(V.page * 1.9 - 0.9 * eased(0.05, 0.7, tone) * step(0.001, 1.0 - V.page), 0.0, 1.0);
  let level = log2(V.step); let l0 = exp2(floor(level)); let blot = mix(soft(v.q / (l0 * 300.0)).z, soft(v.q / (l0 * 600.0)).z, fract(level)); let tooth = soft(q_ * 0.42).w;
  var step_ = mix(tone, washes(clamp(tone + 0.045 * blot, 0.0, 1.0), 5.0), 0.65);
  var hue = max(mix(vec3f(1.0), c / max(tone, 0.02), select(1.30, 0.92, sea)), vec3f(0.0)) * select(vec3f(1.0), vec3f(0.90, 1.06, 0.96), sea);
  let much = mix(0.80 * eased(0.70, 0.06, tone), eased(0.02, 0.75, tone), page); var line_ = 0.0; var light_line = 0.0; var laid = 1.0;
  if (sea) {
    // the water is ruled across the wind, and the rows ride on the waves. Along the shore lines run in, as on an old chart
    let d = vec2f(0.2425, 0.9701); let wob = 1.6 * soft(world * 0.012 + 7.0).x + 0.35 * soft(world * 0.08 + vec2f(0.0, V.beat * 0.125)).y; let grade = length(vec2f(d.x, d.y / SLANT)) * V.step;
    let far = V.step * 2800.0; let stretch = max(far * 0.004, 0.2); let broken = eased(-0.30, 0.10, soft(vec2f(dot(world, vec2f(1.0, -0.25)) * 0.02, dot(world, vec2f(0.25, 1.0)) * 0.2) / stretch + vec2f(V.beat * 0.0625, 0.0)).z + much - 0.35);
    line_ = ruled(dot(world, d) + wob * 3.0 + V.beat * 0.25, grade, much * 0.8 + 0.05, world, 5.5) * broken;
    let s = a.ink * 6.9 - 1.52; let deep = exp2(s) - 0.35;
    if (deep < 30.0) {
      let u = s * 1.5 + 0.5 * soft(world / 14.0).x + V.beat * 0.125; let g = max(slope * 10.35, 1e-6); let gap = eased(-0.42, -0.10, soft(world / 5.0 + 3.0).y + 0.25 * soft(world / 1.7).z);
      light_line = clamp(k * mix(1.5, 0.5, eased(0.0, 14.0, deep)) + 0.5 - (0.5 - abs(fract(u) - 0.5)) / g, 0.0, 1.0) * eased(18.0, 4.0, deep) * eased(0.22, 0.09, g / k) * gap;
    }
  } else if (plant) {
    let beside = (a.ink - 0.5) * 2.0; let t = V.beat * 6.2831853 / 16.0; let bent = soft(world / 46.0).x; let w = dot(world, vec2f(-0.259, -0.966));
    let blow = sin(w * 0.10134 - t * 2.0 + 3.2 * bent) * (0.55 + 0.45 * sin(w * 0.27318 - t * 5.0 + 5.0 * bent + world.x * 0.05)) * eased(0.40, 0.09, V.step);
    line_ = mix(eased(-0.10, -0.34, beside) * 0.9, eased(0.10, 0.40, beside) * 0.8, page); light_line = eased(0.16, 0.42, beside + 0.10 * blow) * 0.55 * (1.0 - page);
    step_ = washes(clamp(tone * (1.0 + 0.10 * blow) + 0.06 * blot, 0.0, 1.0), 6.0);
  } else {
    // level ground in the light is left bare. In the shade it is hatched
    let bare = select(0.0, eased(0.86, 0.97, a.n.z) * a.lit * (1.0 - page), a.kind == 0);
    let wide = much * GROWS * grown * (1.0 - 0.85 * bare); let least = 0.275 * k; line_ = clamp(max(wide, least) + 0.5 - a.ink * 1.2 * GROWS * grown, 0.0, 1.0) * clamp(wide / least, 0.0, 1.0);
    if (made < 1.0) { let turn_in = 0.5 + 0.5 * soft(v.q / (V.step * 120.0)).y; laid = eased(0.0, 0.10, made * 1.5 - 0.42 - turn_in); line_ *= mix(eased(0.0, 0.10, made * 1.8 - turn_in * 0.8), 1.0, laid); }
  }
  let rim = a.rim * mix(eased(0.0, 0.3, made), 1.0, laid); line_ = max(line_, rim * mix(1.0, 0.75, page));

  hue = mix(vec3f(1.0), hue, laid); step_ = mix(select(0.92, 0.10, page > 0.5), step_, laid);
  // by day: washes of colour on paper, bare where the light is strongest
  let lit = eased(0.55, 0.95, tone); let depth_ = mix(0.40, 1.0, eased(0.0, 0.86, step_)); let cool = mix(vec3f(0.74, 0.80, 1.10), vec3f(1.02, 0.995, 0.95), eased(0.15, 0.60, step_));
  let strength = (0.92 + 0.16 * blot) * mix(1.0, 0.55, lit); var day = PAPER * mix(vec3f(1.0), hue, clamp(strength, 0.0, 1.1)) * depth_ * cool + 0.016 * tooth;
  day = mix(day, mix(INK, INK * 0.6 + 0.16 * hue * vec3f(0.9, 0.55, 0.45), 0.55), clamp(line_, 0.0, 1.0) * 0.94);
  day = mix(day, PAPER * select(vec3f(1.0), mix(vec3f(1.0), hue, 0.45) * (0.45 + 0.6 * tone), plant), clamp(light_line, 0.0, 1.0) * 0.85);
  // on the dark page: bright lines, cooler by moonlight
  let shine = clamp(hue, vec3f(0.0), vec3f(2.2)); var night = NIGHT + shine * step_ * vec3f(0.58, 0.58, 0.62) + 0.006 * tooth; let chalk = mix(CHALK, vec3f(0.80, 0.90, 1.06), 0.75 * V.page);
  night = mix(night, mix(chalk, shine, 0.45) * (0.42 + tone), clamp(line_, 0.0, 1.0) * 0.9 * eased(0.0, 0.10, tone + 0.03)); night = mix(night, chalk * (0.35 + tone), clamp(light_line, 0.0, 1.0) * 0.8);
  return vec4f(mix(day, night, page), 1.0) * v.more.x;
}
`,n=e=>e.getTime()/864e5-10957.5,r=[[-18,16.74],[-12,14.63],[-6,9.18],[0,4.65],[5,2.73],[10,1.98],[30,.56],[60,0],[90,-.06]],i=(e,t,n)=>e+(t-e)*n,a=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},o={angle:{turn:0,lift:45},near:`pictures`,finest:`2 cm`},s=Math.PI/180,c=(e,t)=>[(e+180)/360,.5-Math.asinh(Math.tan(t*s))/(2*Math.PI)],l=(e=>Math.sin(e.lift*Math.PI/180))(o.angle),u=l*(e=>1/Math.tan(e.lift*Math.PI/180))(o.angle),d=[516,364],f=6371e3,p=(e,t)=>((e,t)=>2*Math.PI*t*Math.cos(e*s))(e.lat,f)/2**t,m=(e,t)=>p(e,t)/512;function h(e,t,n,r){let[i,a]=c(e.lon,e.lat),o=p(e,0);return[(n/2**t-i)*o,(a-r/2**t)*o]}var g=[[0,-443.8],[330,-438.6],[1e3,2026.9]];function _(e){let t=e<=g[1][0]?0:1,[n,r]=[g[t],g[t+1]];return n[1]+(e-n[0])/(r[0]-n[0])*(r[1]-n[1])}function v(e){let t=e<=g[1][1]?0:1,[n,r]=[g[t],g[t+1]];return n[0]+(e-n[1])/(r[1]-n[1])*(r[0]-n[0])}var y=[`January`,`February`,`March`,`April`,`May`,`June`,`July`,`August`,`September`,`October`,`November`,`December`];function b(e,t,n,r){let i=t.tiles[n];if(!i)return;if(i===`sea`)return{key:`deep`,rich:!1,from:0,until:1,near:[]};if(i===`one`)return{key:`${e}/${n}`,rich:!1,from:0,until:1,near:[]};if(t.not?.some(([e,t])=>r>e&&r<t))return;let a=t.years.findIndex(e=>e>=r);a<0&&(a=t.years.length-1);let o=t=>`${e}/${n}@${i[t]}`,s=[a-2,a+1].filter(e=>e>=0&&e<i.length).map(o);return a===0||i[a]===i[a-1]?{key:o(a),rich:!0,from:0,until:1,near:s}:{key:o(a),rich:!0,before:o(a-1),from:t.years[a-1],until:t.years[a],near:s}}var x=8,ee=class{plates=new Map;bytes=0;busy=0;wanted=[];free;freeRich;from;constructor(e,t,n){this.from=e,this.free=Array.from({length:t},(e,n)=>t-1-n),this.freeRich=Array.from({length:n},(e,t)=>n-1-t)}here(e){let t=this.plates.get(e);return t?.state===`here`?t:void 0}want(e){this.wanted=e.filter(e=>!this.plates.has(e)),this.fetchMore()}get waiting(){return this.busy+this.wanted.length}fetchMore(){for(;this.busy<x&&this.wanted.length;){let e=this.wanted.shift();if(this.plates.has(e))continue;let t={key:e,state:`asked`,rich:e.includes(`@`),layer:-1,other:-1,used:performance.now(),shown:0};this.plates.set(e,t),this.busy++,this.read(e).then(e=>{t.pictures=e,t.state=`read`}).catch(t=>{console.error(`${e}: ${t.message}`),setTimeout(()=>this.plates.delete(e),3e3)}).finally(()=>{this.busy--,this.fetchMore()})}}async read(e){let t=await fetch(`${this.from}/${e}.plate`);if(!t.ok)throw Error(String(t.status));let n=await t.arrayBuffer();this.bytes+=n.byteLength;let r=new DataView(n).getUint32(0,!0),i=[...new Uint32Array(n.slice(4,4+r*4))],a=4+r*4;return Promise.all(i.map(e=>{let t=new Blob([n.slice(a,a+e)],{type:`image/webp`});return a+=e,createImageBitmap(t,{colorSpaceConversion:`none`,premultiplyAlpha:`none`})}))}*settle(e,t){let n=0;for(let r of this.plates.values()){if(r.state!==`read`)continue;if(n++>=e)return;let i=this.place(this.free,t,e=>e.layer),a=r.rich?this.place(this.freeRich,t,e=>e.other,!0):0;if(i<0||a<0){i>=0&&this.free.push(i);return}Object.assign(r,{layer:i,other:r.rich?a:-1,state:`here`,used:t}),yield r;for(let e of r.pictures)e.close();delete r.pictures}}place(e,t,n,r=!1){if(!e.length){let e;for(let i of this.plates.values())i.state===`here`&&n(i)>=0&&(!r||i.rich)&&i.used<(e?.used??t-200)&&(e=i);if(!e)return-1;this.free.push(e.layer),e.rich&&this.freeRich.push(e.other),this.plates.delete(e.key)}return e.pop()??-1}};function te(e,t,n,r,i){let[a,o]=h(e,n,r,i),s=p(e,n);return[a,o*t,s,s*t]}d[0]*d[1]*4;var ne=new URLSearchParams(location.search).has(`stats`);async function re(e,t){let n=await navigator.gpu?.requestAdapter({powerPreference:`high-performance`});if(!n)throw Error(`This page needs a browser with WebGPU, such as Chrome, Edge or Safari 26.`);let r=n.features.has(`timestamp-query`),i=await n.requestDevice({requiredFeatures:r?[`timestamp-query`]:[]}),a=0;if(i.addEventListener(`uncapturederror`,e=>{a++<3&&console.error(e.error.message)}),!t){let t=e.getContext(`webgpu`),n=navigator.gpu.getPreferredCanvasFormat();return t.configure({device:i,format:n,alphaMode:`opaque`}),{device:i,timed:r,format:n,target:()=>t.getCurrentTexture(),show:async()=>{}}}let o;return{device:i,timed:r,format:`rgba8unorm`,target:(e,t)=>((o?.width!==e||o.height!==t)&&(o=i.createTexture({size:[e,t],format:`rgba8unorm`,usage:17})),o),show:async()=>{let t=o,n=Math.ceil(t.width*4/256)*256,r=i.createBuffer({size:n*t.height,usage:9}),a=i.createCommandEncoder();a.copyTextureToBuffer({texture:t},{buffer:r,bytesPerRow:n},[t.width,t.height]),i.queue.submit([a.finish()]),await r.mapAsync(1);let s=new Uint8Array(r.getMappedRange()),c=new ImageData(t.width,t.height);for(let e=0;e<t.height;e++)c.data.set(s.subarray(e*n,e*n+t.width*4),e*t.width*4);e.getContext(`2d`).putImageData(c,0,0),r.destroy()}}}(async function(){let C=new URLSearchParams(location.search),w=(e,t)=>C.has(e)?Number(C.get(e)):t,D=document.querySelector(`canvas`),j=C.has(`still`),{device:x,target:ie,show:S,format:o,timed:s}=await re(D,j),T=await(await fetch(`./plates/plates.json`)).json(),{place:E}=T,ae={...T,...E},c=Object.keys(T.levels).map(Number).sort((e,t)=>e-t),[O,oe]=[c[0],c.at(-1)],k=new ee(`./plates`,96,48),A=GPUTextureUsage,g=(e,t,n,r=!1)=>{let i=x.createTexture({label:e,size:[...d,t],format:n,viewFormats:r?[`${n}-srgb`]:[],usage:A.TEXTURE_BINDING|A.RENDER_ATTACHMENT});return{all:i.createView({dimension:`2d-array`,format:r?`${n}-srgb`:n}),each:Array.from({length:t},(e,t)=>i.createView({dimension:`2d`,baseArrayLayer:t,arrayLayerCount:1}))}},[M,N,P]=[g(`colours`,96,`rgba8unorm`,!0),g(`reliefs`,96,`rgba8unorm`),g(`times`,96,`rgba8unorm`)],[se,F]=[g(`more times`,48,`rgba8unorm`),g(`changes`,48,`r8unorm`)],I=x.createTexture({size:[256,256],format:`rgba8unorm`,usage:6});x.queue.writeTexture({texture:I},function(){let[e,t]=[32,8],n=e*t,r=new Uint8Array(n*n*4),i=(t,n,r)=>{let i=Math.sin((t+e)%e*127.1+(n+e)%e*311.7+r*74.7)*43758.5453;return(i-Math.floor(i))*2*Math.PI},a=e=>e*e*e*(e*(e*6-15)+10);for(let e=0;e<4;e++)for(let o=0;o<n;o++)for(let s=0;s<n;s++){let[c,l]=[(s+.5)/t,(o+.5)/t],[u,d]=[Math.floor(c),Math.floor(l)],f=(t,n)=>{let r=i(u+t,d+n,e);return Math.cos(r)*(c-u-t)+Math.sin(r)*(l-d-n)},[p,m]=[a(c-u),a(l-d)],h=(f(0,0)*(1-p)+f(1,0)*p)*(1-m)+(f(0,1)*(1-p)+f(1,1)*p)*m;r[(o*n+s)*4+e]=Math.round(127.5+127.5*Math.max(-1,Math.min(1,h*1.5)))}return r}(),{bytesPerRow:1024},[256,256]);let[L,R]=[[d[0]/2,d[1]/2],d],ce=[[R,1],[L,3],[R,2],[R,2],[R,3],[R,4]].map(([e,t])=>x.createTexture({size:[e[0]*t,e[1]],format:`rgba8unorm`,usage:A.TEXTURE_BINDING|A.COPY_DST|A.RENDER_ATTACHMENT})),[z,B]=[[0,1,2,3].map(e=>ce[e]),[0,4,2,5].map(e=>ce[e])],le=await e(x,`settle`,`const WIDTH = ${d[0]};
// Lays the four pictures of a plate that has come over the line into the stacks that the page is drawn from.
@group(0) @binding(0) var colour: texture_2d<f32>;
@group(0) @binding(1) var facing: texture_2d<f32>;
@group(0) @binding(2) var ink: texture_2d<f32>;
@group(0) @binding(3) var hard: texture_2d<f32>;
@group(0) @binding(4) var smooth_stop: sampler;

@vertex fn all(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32((i << 1u) & 2u) * 2.0 - 1.0, f32(i & 2u) * 2.0 - 1.0, 0.0, 1.0); }

/// The pictures lie side by side. This is the spot in the one with this number.
fn side(at: vec4f, k: i32) -> vec2i { return vec2i(at.xy) + vec2i(k * WIDTH, 0); }
/// The facing of land is half as fine.
fn faces(at: vec4f, k: i32) -> f32 {
  let whole = vec2f(textureDimensions(facing)); let wide = whole.x / 3.0; let p = clamp(at.xy * wide / f32(WIDTH), vec2f(0.5), vec2f(wide, whole.y) - 0.5);
  return textureSampleLevel(facing, smooth_stop, (p + vec2f(f32(k) * wide, 0.0)) / whole, 0.0).r;
}
struct Land { @location(0) colour: vec4f, @location(1) relief: vec4f, @location(2) times: vec4f }
struct Rich { @location(0) more: vec4f, @location(1) came: vec4f }

@fragment fn land(@builtin(position) at: vec4f) -> Land {
  // the kind of thing takes the two lowest bits of how open it is
  let first = textureLoad(hard, side(at, 0), 0); let second = textureLoad(hard, side(at, 1), 0); let kind = u32(first.b * 255.0 / 80.0 + 0.5); let open = (u32(faces(at, 2) * 255.0 + 0.5) & 252u) | kind;
  return Land(vec4f(textureLoad(colour, vec2i(at.xy), 0).rgb, f32(open) / 255.0), vec4f(faces(at, 0), faces(at, 1), textureLoad(ink, side(at, 0), 0).r, textureLoad(ink, side(at, 1), 0).r), vec4f(first.rg, second.rg));
}
/// What only buildings have: two more stretches of light, and the moment of each dot.
@fragment fn rich(@builtin(position) at: vec4f) -> Rich {
  return Rich(vec4f(textureLoad(hard, side(at, 2), 0).rg, textureLoad(hard, side(at, 3), 0).rg), vec4f(textureLoad(hard, side(at, 1), 0).b));
}
`),V=x.createBindGroupLayout({entries:[...[0,1,2,3].map(e=>({binding:e,visibility:GPUShaderStage.FRAGMENT,texture:{}})),{binding:4,visibility:GPUShaderStage.FRAGMENT,sampler:{}}]}),ue=(e,t)=>x.createRenderPipeline({layout:x.createPipelineLayout({bindGroupLayouts:[V]}),vertex:{module:le},fragment:{module:le,entryPoint:e,targets:t.map(e=>({format:e}))}}),H=ue(`land`,[`rgba8unorm`,`rgba8unorm`,`rgba8unorm`]),de=ue(`rich`,[`rgba8unorm`,`r8unorm`]),et=x.createSampler({minFilter:`linear`,magFilter:`linear`}),[U,tt]=[z,B].map(e=>x.createBindGroup({layout:V,entries:[...e.map((e,t)=>({binding:t,resource:e.createView()})),{binding:4,resource:et}]})),nt=e=>{let t=e.rich?B:z;for(let[n,r]of e.pictures.entries())x.queue.copyExternalImageToTexture({source:r},{texture:t[n]},[r.width,r.height]);let n=x.createCommandEncoder(),r=(t,r)=>{let i=n.beginRenderPass({colorAttachments:r.map(e=>({view:e,loadOp:`clear`,storeOp:`store`}))});i.setPipeline(t),i.setBindGroup(0,e.rich?tt:U),i.draw(3),i.end()};r(H,[M.each[e.layer],N.each[e.layer],P.each[e.layer]]),e.rich&&r(de,[se.each[e.other],F.each[e.other]]),x.queue.submit([n.finish()])},rt=[`// What the shader of every form can use. The engine puts this in front of it, and fills in the values.
//
// A form works in its own space. Its middle is the place of the thing, and 1 is its radius, or a metre if the form
// says so. The axes are those of its frame; on a globe x is east, y is north and z is up. The eye and the lamp are
// given in that space too, so a form never has to know where in the universe it is.
//
// Light is linear, in the colours of Rec. 709. The light of today's Sun at the distance of the Earth, falling straight
// on a surface, is 1, and so is what comes back from white chalk there. Glow is told in that measure too. Give true
// values, however bright. Exposure and tone come after, and are not yours to set.

/// There is no date in here, because a chip cannot tell the days of a year apart, let alone the seconds. Work out in
/// \`state\` whatever follows from the date, or read \`entry.since\` and \`entry.until\`.
struct Now {
  /// Years that go by in a second. 0 while time is held still.
  pace: f32,
  /// Years that this one picture covers, and 0 while time is held still. Show the average of whatever is faster.
  shutter: f32,
  /// Beats, for what moves all the time and has no true place, such as waves and swirl. They come from the date, and stop
  /// when it does. After 4,096 they start again, so let every movement repeat in a power of two.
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

/// Who looks. In space the lines of sight meet in the eye. Near the ground there is one angle for everything, and they run
/// side by side, as if the eye were endlessly far away. \`to_eye(p)\` and \`pixel_at(p)\` are right in both.
struct Eye {
  /// Where it is. Of no use when the lines of sight run side by side.
  at: vec3f,
  /// How wide a pixel is: at distance 1, or everywhere when they run side by side.
  pixel: f32,
  /// The way it looks.
  toward: vec3f,
  /// Metres in 1 of this space.
  unit: f32,
  /// What is up on the screen.
  up: vec3f,
  /// 1 when the lines of sight run side by side, and 0 when they meet in the eye.
  parallel: f32,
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
  /// What arrives at the middle of the thing, falling straight on it. Where the lamp stands inside the thing, as a star
  /// does in its own disc of dust, it is what arrives at a distance of 1 from the lamp.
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
  /// Where it was before \`place\` moved it. The grain of a stone starts here, so that it falls with the stone.
  rest: vec3f,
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

/// What a spot is made of, and how a pen would go over it.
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
  /// How far it stands out towards the eye from the shape that it is drawn on, in 1 of this space. For parts that say
  /// \`deep\`, such as a picture of a tree on a card.
  deep: f32,
  /// How far it has come to be, 0 to 1. What comes to be is drawn as lines first, and its colour comes after.
  made: f32,
  /// Where the lines of the pen run: along all spots at which this number is the same. It is told in metres, and lines that
  /// follow one another are always as far apart on the screen. Height above the ground gives level lines, as on a map.
  /// The second number is for the lines that cross the first ones in deep shade. It may come from data, and it may change
  /// with the date. Leave it at \`BY_HEIGHT\` for level lines.
  rule: vec2f,
  /// With which hand it is drawn: \`STONE\`, \`LEAVES\`, \`WATER\`, \`GAS\` or \`BARE\`.
  hand: u32,
  /// Which part of the thing it is, for things that are made of parts, such as the stones of a wall. The pen draws a fine
  /// line where two parts meet, for as long as they are large enough on the screen. Any number will do.
  part: u32,
}

/// The lines run level, at one height above the ground each, or round a thing in space.
const BY_HEIGHT = vec2f(1e30, 1e30);

/// Ruled lines, closer and broader in the shade. For everything that is hard: rock, walls, skin, wood.
const STONE = 0u;
/// Flat colour with single leaves picked out.
const LEAVES = 1u;
/// Broken rows that run across the wind.
const WATER = 2u;
/// Long soft strokes.
const GAS = 3u;
/// Colour and an outline, and no lines on its face.
const BARE = 4u;

/// A short stretch of a line of sight, inside something that light goes through.
struct Stretch {
  /// Its middle.
  at: vec3f,
  /// How long it is. Give the mean over all of it. So a sheet that is thinner than the stretch still counts in full.
  long: f32,
  /// The way it goes, away from the eye.
  toward: vec3f,
  /// How wide a pixel is here. Leave out what is finer.
  wide: f32,
}

/// What gas, dust, cloud or fire does to light, for each 1 of this space that the light goes through it.
struct Medium {
  /// How much it takes away of each colour. After a way of 1, exp(-takes) is left.
  takes: vec3f,
  /// How much light it sends to the eye: its own, and what it throws this way of the light that falls on it.
  gives: vec3f,
}

/// What was seen along a line of sight.
struct Glow {
  /// The light that came from it.
  light: vec3f,
  /// How much of what is behind still comes through, 0 to 1.
  through: vec3f,
  /// How far along most of it was. This keeps the picture sharp while the view moves.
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

/// A bit of stuff whose path is drawn as one stroke of the pen.
struct Bit {
  /// Its number. For bits that were kept, its place in the list.
  index: u32,
  /// For bits that are sown on a sheet: where, 0 to 1 across the flow and along it.
  at: vec2f,
  /// Which size of stroke it belongs to. 0 is the largest, and each next one is half as large.
  level: u32,
  /// Three numbers of its own, 0 to 1.
  chance: vec3f,
}

/// Where a bit of stuff is.
struct Way {
  at: vec3f,
  /// How much of it is there, 0 to 1.
  here: f32,
}

/// The event, who looks, and what lights the thing. The engine sets them before it calls a form.
var<private> now: Now;
var<private> eye: Eye;
var<private> lamp: Lamp;

// It also sets:
//
//   state  the numbers of the form, as \`gives\` names them
//   entry  for a crowd: \`since\` and \`until\` in years from now (since is less than 0 for what is there already), \`here\` for
//          how much of this picture's time it was there, \`key\`, and the columns that the form reads
//
// And these functions:
//
//   sunlight(p: vec3f) -> vec3f   the light of the lamp that arrives at a point of this space, with air and with the
//                                 shadow of other things. Close to the lamp it grows with the square of the distance.
//                                 The shadow that gas throws on itself is for the form to work out
//   skylight(n: vec3f) -> vec3f   the light of everything else, falling on a surface that faces n
//
// And this one, in \`seen\` only:
//
//   look_behind(toward: vec3f, far: f32) -> Behind   what is seen along a ray that goes on that way so far, for light
//                                                    that is bent on its way in
//
// More that can be used is in the files beside this one: \`time.wgsl\`, \`noise.wgsl\` and \`light.wgsl\`.

/// The way from a point to the eye, of length 1.
fn to_eye(p: vec3f) -> vec3f {
  return select(normalize(eye.at - p), -eye.toward, eye.parallel > 0.5);
}

/// How wide a pixel is at a point.
fn pixel_at(p: vec3f) -> f32 {
  return select(eye.pixel * distance(eye.at, p), eye.pixel, eye.parallel > 0.5);
}

/// A plain surface to start from.
fn plain(colour: vec3f, normal: vec3f) -> Surface {
  return Surface(
    colour, normal, 0.8, 0.0, vec3f(0.0), vec3f(0.0), 1.0, 1.0, 0.0, 1.0, BY_HEIGHT, STONE, 0u,
  );
}

/// What \`place\` gives for a corner of something that is not there. A shape is left out where all its corners are gone.
const GONE = vec3f(1e30);

/// Nothing there: light goes through as if it were not there.
fn nothing() -> Medium {
  return Medium(vec3f(0.0), vec3f(0.0));
}

/// Nothing seen up to a distance: all of what is behind comes through.
fn unseen(far: f32) -> Glow {
  return Glow(vec3f(0.0), vec3f(1.0), far);
}

/// What a stretch of a medium looks like: what it sends to the eye, and what it lets through.
fn through_medium(m: Medium, long: f32) -> Glow {
  let lost = m.takes * long;
  let left = exp(-lost);
  // where next to nothing is taken, the light of the whole stretch comes through
  let kept = select((1.0 - left) / max(m.takes, vec3f(1e-30)), long * (1.0 - 0.5 * lost), lost < vec3f(1e-3));
  return Glow(m.gives * kept, left, 0.5 * long);
}

/// Something near, seen in front of something far. It may be done in any grouping, but never in another order.
fn before(near: Glow, far: Glow) -> Glow {
  let through = near.through * far.through;
  // each counts for the distance by as much as it hides
  let open = dot(near.through, vec3f(1.0 / 3.0));
  let first = 1.0 - open;
  let second = open - dot(through, vec3f(1.0 / 3.0));
  let all = first + second;
  let depth = select(far.depth, (near.depth * first + far.depth * second) / max(all, 1e-9), all > 1e-9);
  return Glow(near.light + near.through * far.light, through, depth);
}

/// A soft step from 0 at \`from\` to 1 at \`to\`. It may also run downwards, which \`smoothstep\` may not.
fn eased(from_: f32, to_: f32, x: f32) -> f32 {
  let t = clamp((x - from_) / (to_ - from_), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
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
`,(e=>`
const SLANT = ${l};
const RISE = ${u};
const BEND = ${Math.tan(e.lat*Math.PI/180)/f};

/// From metres east, north and up beside the place to the page. The last number is larger for what is nearer to the eye.
fn on_page(p: vec3f) -> vec3f {
  let x = p.x + p.x * p.y * BEND; let y = p.y + (p.y * p.y - p.x * p.x) * 0.5 * BEND; let h = p.z * (1.0 + p.y * BEND);
  return vec3f(x, y * SLANT + h * RISE, h * SLANT - y * RISE);
}
/// Where a spot of the page is, if it lies at the height of the sea.
fn at_sea(q: vec2f) -> vec2f {
  let x = q.x; let y = q.y / SLANT; return vec2f(x - x * y * BEND, y - (y * y - x * x) * 0.5 * BEND);
}
`)(E),`const FULL = vec2f(${d.join(`.0, `)}.0);`].join(`
`),it=await e(x,`page`,[rt,`/// Bring any brightness into what a screen can show, and keep the colours true while it does so. This is AgX by Troy
/// Sobotka, with the curve fitted by Benjamin Wrensch, and a little more contrast.
fn agx(c: vec3f) -> vec3f {
  let into = mat3x3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  let back = mat3x3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  let x = clamp((log2(max(into * c, vec3f(1e-10))) + 12.47393) / 16.5, vec3f(0.0), vec3f(1.0)); let x2 = x * x; let x4 = x2 * x2;
  var v = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  let grey_ = dot(v, vec3f(0.2126, 0.7152, 0.0722)); v = pow(max(v, vec3f(0.0)), vec3f(1.22)); v = mix(vec3f(dot(v, vec3f(0.2126, 0.7152, 0.0722))), v, 1.18);
  return max(back * v, vec3f(0.0));
}

`,t].join(`
`)),at=await e(x,`stroke`,[rt,t.match(/struct View \{[\s\S]*?\n\}/)[0],`@group(0) @binding(0) var<uniform> V: View;`,`// The wind, as a hand would draw it: a few long thin strokes that grow along their own way and fade from behind, and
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
`,`// Strokes of wind, laid on the page after everything else. Each stands in its own square of the page. As the view grows,
// larger ones take the place of the small ones.

const ACROSS = 9u; const UP = 7u;
const APART = 58.0;                        // metres, for the smallest
const PARTS = 64u;

struct Blown { @builtin(position) clip: vec4f, @location(0) across: f32, @location(1) @interpolate(linear) much: f32, @location(2) wide: f32 }

@vertex fn wind(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> Blown {
  let larger = n >= ACROSS * UP; let which = n % (ACROSS * UP); let size_ = select(V.wind.x, V.wind.y, larger); let seen = select(V.wind.z, V.wind.w, larger);
  let here = floor(V.middle / (APART * size_)) + vec2f(f32(which % ACROSS) - f32(ACROSS / 2u), f32(which / ACROSS) - f32(UP / 2u)); let key = u32(i32(here.x) * 7919 + i32(here.y) * 104729 + 50000000) + select(0u, 977u, larger);
  let r = random_of(key, 21u); let r2 = random_of(key, 22u); let start = (here + r2.zx) * APART * size_; let u = f32(i >> 1u) / f32(PARTS - 1u);
  let a = breath(u, r, r2, V.beat); let b = breath(min(u + 0.004, 1.004), r, r2, V.beat); let to = 2.0 / (V.step * V.size);
  let p = (start + size_ * vec2f(a.at.x, a.at.y * SLANT + a.at.z * RISE) - V.middle) / V.step; let p2 = (start + size_ * vec2f(b.at.x, b.at.y * SLANT + b.at.z * RISE) - V.middle) / V.step;
  let d = p2 - p; let side = vec2f(-d.y, d.x) / max(length(d), 1e-4); var o: Blown; o.much = a.much * seen; o.wide = mix(0.6, 1.4, a.much) * V.k; let half = o.wide + 1.0; o.across = (f32(i & 1u) * 2.0 - 1.0) * half;
  o.clip = vec4f((p + side * o.across) * 2.0 / V.size, 0.0, 1.0); return o;
}
@fragment fn wind_paint(v: Blown) -> @location(0) vec4f {
  let night_ = eased(0.02, -0.12, V.sun.z); let ink = mix(vec3f(1.0, 0.985, 0.95), vec3f(0.50, 0.58, 0.72), night_);
  return vec4f(ink, 1.0) * (clamp(v.wide - abs(v.across) + 0.5, 0.0, 1.0) * v.much * mix(0.80, 0.45, night_));
}
`].join(`
`)),ot=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,st=x.createBindGroupLayout({entries:[{binding:0,visibility:ot,buffer:{}},{binding:1,visibility:GPUShaderStage.FRAGMENT,sampler:{}},{binding:2,visibility:GPUShaderStage.FRAGMENT,sampler:{}},...[3,4,5,6,7].map(e=>({binding:e,visibility:GPUShaderStage.FRAGMENT,texture:{viewDimension:`2d-array`}})),{binding:8,visibility:GPUShaderStage.FRAGMENT,texture:{}}]}),ct={color:{srcFactor:`one`,dstFactor:`one-minus-src-alpha`},alpha:{srcFactor:`one`,dstFactor:`one-minus-src-alpha`}},lt=x.createPipelineLayout({bindGroupLayouts:[st]}),ut=x.createRenderPipeline({layout:lt,vertex:{module:it,entryPoint:`square`,buffers:[{arrayStride:64,stepMode:`instance`,attributes:[{shaderLocation:0,offset:0,format:`float32x4`},{shaderLocation:1,offset:16,format:`float32x4`},{shaderLocation:2,offset:32,format:`uint32x4`},{shaderLocation:3,offset:48,format:`float32x4`}]}]},primitive:{topology:`triangle-strip`},fragment:{module:it,entryPoint:`draw`,targets:[{format:o,blend:ct}]}}),dt=x.createRenderPipeline({layout:lt,vertex:{module:at,entryPoint:`wind`},primitive:{topology:`triangle-strip`},fragment:{module:at,entryPoint:`wind_paint`,targets:[{format:o,blend:ct}]}}),en=x.createBuffer({size:160,usage:72}),tn=x.createBuffer({size:25600,usage:40}),nn={minFilter:`linear`,magFilter:`linear`},rn=x.createBindGroup({layout:st,entries:[{binding:0,resource:{buffer:en}},{binding:1,resource:x.createSampler(nn)},{binding:2,resource:x.createSampler({...nn,addressModeU:`repeat`,addressModeV:`repeat`})},...[M,N,P,se,F].map((e,t)=>({binding:3+t,resource:e.all})),{binding:8,resource:I.createView()}]}),W=s?{set:x.createQuerySet({type:`timestamp`,count:2}),made:x.createBuffer({size:16,usage:516}),out:x.createBuffer({size:16,usage:9}),busy:!1}:void 0,an=[w(`x`,0),w(`y`,57)],G={x:an[0],y:an[1],step:w(`step`,.05),year:w(`year`,-430)},K={...G},q={hour:w(`hour`,6.4),goal:w(`hour`,6.4),runs:!1},[on,sn]=[1536,1080],cn=an[1],ln=function(e,t){let n=document.querySelector(`form`),r=n.querySelector(`#year`),i=n.querySelector(`#hour`),a=n.querySelector(`#when`);n.hidden=!1,n.addEventListener(`submit`,e=>e.preventDefault()),r.addEventListener(`input`,()=>{e.year=_(Number(r.value)),t.runs=!1}),i.addEventListener(`input`,()=>{t.goal=Number(i.value)/60-2});let o=``;return{runs(e,t){let n=v(e)+t/40;return _(n>1e3?0:n)},show(e,s,c,l){n.className=l?``:`page`,(document.activeElement!==r||t.runs)&&(r.value=String(v(e)));let u=Math.round(((s+2)%24+24)%24*60)%1440;document.activeElement!==i&&(i.value=String(u));let d=`${Math.floor(u/60)}:${String(u%60).padStart(2,`0`)}`,f=`${e<-443.3?`The headland before the marble temple`:e<-439.1?`The temple being built`:e<480?`The temple of Poseidon at Sounion`:e<1676?`The temple falling to ruin`:`What is left of the temple`}, ${function(e){let t=Math.floor(e),n=t<=0?`${1-t} BC`:`${t}`;return e<-437?`${y[Math.floor((e-t)*12)]} ${n}`:n}(e)}, ${d}${c}`;f!==o&&(a.textContent=o=f)}}}(K,q),J=()=>{let e=T.levels[O],t=m(E,O),[n,r]=[innerWidth,innerHeight];K.step=Math.min(K.step,e.wide*512*t/n/1.02,e.tall*360*t/r/1.02);let[i,a]=h(E,O,e.x,e.y),[o,s]=[e.wide*p(E,O),e.tall*p(E,O)*l],[c,u]=[K.step*n/2,K.step*r/2];K.x=Math.min(i+o-c,Math.max(i+c,K.x)),K.y=Math.min(a*l-u,Math.max(a*l-s+u,K.y));let d=Math.max(Math.abs(K.x)/on,Math.abs(K.y-cn)/sn);K.step=Math.max(K.step,Math.max(m(E,oe)*.45,.62*d))},Y;D.addEventListener(`pointerdown`,e=>{Y={x:e.clientX,y:e.clientY},D.setPointerCapture(e.pointerId)}),D.addEventListener(`pointermove`,e=>{Y&&(K.x-=(e.clientX-Y.x)*G.step,K.y+=(e.clientY-Y.y)*G.step,Y={x:e.clientX,y:e.clientY},J())});for(let e of[`pointerup`,`pointercancel`])D.addEventListener(e,()=>Y=void 0);D.addEventListener(`wheel`,e=>{e.preventDefault();let t=Math.exp(Math.max(-60,Math.min(60,e.deltaY))*(e.ctrlKey?.012:.0035)),[n,r]=[e.clientX-innerWidth/2,innerHeight/2-e.clientY],i=K.step;K.step*=t,J(),K.x+=n*(i-K.step),K.y+=r*(i-K.step),J()},{passive:!1});let X=new Set;addEventListener(`keydown`,e=>{X.add(e.key.toLowerCase()),e.key===` `&&(e.preventDefault(),q.runs=!q.runs)}),addEventListener(`keyup`,e=>X.delete(e.key.toLowerCase())),addEventListener(`blur`,()=>X.clear());let Z=new Map,Q=new Float32Array(40),un=new ArrayBuffer(25600),[dn,er]=[new Float32Array(un),new Uint32Array(un)],$={gpu:0,cpu:0,frames:0,quads:0},tr=performance.now(),nr=tr,rr=e=>{let t=performance.now(),o=Math.min(100,e-tr);tr=e;let s=.9*o*K.step,c=(...e)=>+!!e.some(e=>X.has(e));K.x+=s*(c(`d`,`arrowright`)-c(`a`,`arrowleft`)),K.y+=s*(c(`w`,`arrowup`)-c(`s`,`arrowdown`)),K.step*=Math.exp(.002*o*(c(`q`,`-`)-c(`e`,`+`,`=`))),X.size&&J(),q.runs&&(K.year=ln.runs(K.year,o));let u=j?1:1-Math.exp(-o/90);G.x+=(K.x-G.x)*u,G.y+=(K.y-G.y)*u,G.step*=(K.step/G.step)**u,G.year+=(K.year-G.year)*(j?1:1-Math.exp(-o/60)),q.hour+=(q.goal-q.hour)*u;let d=j?w(`scale`,1):Math.min(devicePixelRatio,2),[f,g]=j?[w(`w`,1600),w(`h`,1e3)]:[Math.round(innerWidth*d),Math.round(innerHeight*d)];(D.width!==f||D.height!==g)&&Object.assign(D,{width:f,height:g});let _=G.step/d,[v,y]=[f*_/2,g*_/2],ee=.75*Math.sqrt(d),re=Math.floor(Math.log2(m(E,0)/(2*ee*_)))+1,S=Math.min(oe,Math.max(O,re)),C=(e,t=0)=>{let n=T.levels[e],r=p(E,e),[i,a]=h(E,e,n.x,n.y),o=(e,t)=>Math.min(t,Math.max(0,e)),s=o(Math.floor((G.x-v-i)/r)-t,n.wide),c=o(Math.ceil((G.x+v-i)/r)+t,n.wide),u=o(Math.floor((a-(G.y+y)/l)/r)-t,n.tall),d=o(Math.ceil((a-(G.y-y)/l)/r)+t,n.tall),f=[];for(let e=u;e<d;e++)for(let t=s;t<c;t++){let o=i+(t+.5)*r-G.x,s=a-(e+.5)*r-G.y/l;f.push({x:n.x+t,y:n.y+e,far:Math.hypot(o,s)})}return f.sort((e,t)=>e.far-t.far)},A=new Set,M=(e,t=0,n=!1)=>{let r=T.levels[e];if(r)for(let i of C(e,t)){let t=b(e,r,`${i.x}-${i.y}`,G.year);if(!(!t||A.size>88)&&(A.add(t.key),t.before&&A.add(t.before),n))for(let e of t.near)A.add(e)}};M(Math.max(O,S-3)),M(S),(k.waiting<12||j)&&(M(S,0,!0),M(S,1),S>O&&M(S-1,1),S<oe&&M(S+1,-1));for(let t of A){let n=k.plates.get(t);n&&(n.used=e)}$.frames%4==0&&k.want([...A]);for(let t of k.settle(j?1e3:2,e))nt(t);let N=0,P=(t,n,r,i)=>{let a=T.levels[t],s=`${n}-${r}`,c=b(t,a,s,G.year),u=`${t}/${s}`,d=Z.get(u),f=c&&k.here(c.key)?c:void 0;if(!f&&d&&k.here(d.key)&&(f=b(t,a,s,d.year)),!f)return d&&Z.delete(u),!1;if(d||(d={key:f.key,year:G.year,shown:0,used:e},Z.set(u,d)),e-d.used>400&&(d.shown=0),Object.assign(d,{key:f.key,used:e,...f===c&&{year:G.year}}),d.shown=j?1:Math.min(1,Math.max(0,d.shown+o/260*(i?-1:1))),d.shown<=0||N>=400)return!1;let p=k.here(f.key),m=f.before?k.here(f.before):void 0;return p.used=e,m&&(m.used=e),dn.set(te(E,l,t,n,r),N*16),dn.set([2,2,514,362],N*16+4),er.set([p.layer,Math.max(p.other,0),m?.layer??0,m?.other??0],N*16+8),dn.set([d.shown,f.from,f.until,m?2:+!!p.rich],N*16+12),N++,d.shown>=1},se=new Set(C(S).map(e=>`${S}/${e.x}-${e.y}`)),F=new Map;for(let t=S;t>=O;t--)for(let n of C(t)){let r=`${t}/${n.x}-${n.y}`,i=Z.get(r),a=!!(i&&i.shown>=1&&e-i.used<400&&k.here(i.key));if(!a&&t<S){a=!0;for(let e=0;e<4&&a;e++){let r=`${t+1}/${n.x*2+(e&1)}-${n.y*2+(e>>1)}`;a=F.get(r)??!I(t+1,n.x*2+(e&1),n.y*2+(e>>1))}}F.set(r,a)}function I(e,t,n){let[r,i,a,o]=te(E,l,e,t,n);return r<G.x+v&&r+a>G.x-v&&i>G.y-y&&i-o<G.y+y}for(let e=O;e<S;e++)for(let t of C(e)){let n=!0;for(let r=0;r<4&&n;r++){let[i,a]=[t.x*2+(r&1),t.y*2+(r>>1)];n=!I(e+1,i,a)||(F.get(`${e+1}/${i}-${a}`)??!1)}n||P(e,t.x,t.y,!1)}for(let e of C(S))P(S,e.x,e.y,!1);for(let t=S+1;t<=oe;t++)for(let[n,r]of Z){if(!n.startsWith(`${t}/`)||e-r.used>400||!k.here(r.key))continue;let[i,a]=n.slice(n.indexOf(`/`)+1).split(`-`).map(Number);if(!I(t,i,a))continue;let o=`${S}/${i>>t-S}-${a>>t-S}`;se.has(o)&&P(t,i,a,F.get(o)??!1)}let L=function(e,t){let o=t=>function(e,t,r){let i=n(e),a=Math.PI/180,o=(357.529+.98560028*i)*a;return function(e,t,n,r,i){let a=Math.PI/180,o=(23.439-36e-8*e)*a,[s,c,l,u]=[Math.cos(t),Math.sin(t),Math.cos(n),Math.sin(n)],d=Math.atan2(Math.cos(o)*c*l-Math.sin(o)*u,s*l),f=Math.asin(Math.sin(o)*c*l+Math.cos(o)*u),p=(280.46061837+360.98564736629*e+r)*a-d,m=i*a;return[-Math.cos(f)*Math.sin(p),Math.sin(f)*Math.cos(m)-Math.cos(f)*Math.sin(m)*Math.cos(p),Math.sin(f)*Math.sin(m)+Math.cos(f)*Math.cos(m)*Math.cos(p)]}(i,(280.459+.98564736*i+1.915*Math.sin(o)+.02*Math.sin(2*o))*a,0,t,r)}(new Date(Date.parse(`${e.day}T00:00:00Z`)+t*36e5),e.lon,e.lat),s=o(t),c=Math.asin(s[2])*180/Math.PI,{rows:l,from:u,step:d}=e.light,f=l.length/12-1,p=e=>{let t=Math.min(f,Math.max(0,(e-u)/d)),n=Math.min(f-1,Math.floor(t));return e=>[0,1,2].map(r=>{let[a,o]=[l[n*12+e*3+r],l[(n+1)*12+e*3+r]];return Math.max(0,i(a,o,t-n))})},m=p(c),h=1;for(;h<r.length-1&&r[h][0]<c;)h++;let[g,_]=[r[h-1],r[h]],v=i(g[1],_[1],Math.min(1,Math.max(0,(c-g[0])/(_[0]-g[0])))),y=s[2]<-.07,b=y?(t+12)%24:t,x=y?o(b):s,ee=Math.asin(x[2])*180/Math.PI,te=y?16e-7*a(-.07,-.16,s[2]):1;return{lamp:x,way:(b-e.rise)/(e.fall-e.rise),sent:p(y?ee:c)(0).map(e=>e*te),above:m(1),front:m(2),back:m(3),open:2**(v+.8),sun:s,page:a(-.045,-.135,s[2])}}(ae,q.hour),R=j?w(`beat`,3):(e-nr)/1e3%16,ce=Math.max(g/1050,1),z=Math.log2(_*g/2.6/58),[B,le]=[Math.floor(z),z-Math.floor(z)],V=[2**B,2**(B+1)],ue=e=>e<.4||e>20?0:1;Q.set([G.x,G.y,_,R,f,g,ce,L.page]),Q.set([...L.lamp,L.way],8),Q.set([...L.sent,L.open],12),Q.set([...L.above,0,...L.front,0,...L.back,0],16),Q.set([...L.sun,G.year],28),Q.set([...V,(1-le)*ue(V[0]),le*ue(V[1])],32),x.queue.writeBuffer(en,0,Q),N&&x.queue.writeBuffer(tn,0,un,0,N*64);let H=x.createCommandEncoder(),de=L.page>.5?[.032,.038,.07,1]:[.972,.948,.892,1],et=W&&!W.busy,U=H.beginRenderPass({colorAttachments:[{view:ie(f,g).createView(),clearValue:de,loadOp:`clear`,storeOp:`store`}],...et&&{timestampWrites:{querySet:W.set,beginningOfPassWriteIndex:0,endOfPassWriteIndex:1}}});U.setBindGroup(0,rn),N&&(U.setPipeline(ut),U.setVertexBuffer(0,tn),U.draw(4,N)),U.setPipeline(dt),U.draw(128,126),U.end(),et&&(H.resolveQuerySet(W.set,0,2,W.made,0),H.copyBufferToBuffer(W.made,0,W.out,0,16)),x.queue.submit([H.finish()]),et&&(W.busy=!0,W.out.mapAsync(1).then(()=>{let e=new BigInt64Array(W.out.getMappedRange()),t=Number(e[1]-e[0])/1e6;t>0&&t<1e3&&($.gpu+=(t-$.gpu)*($.gpu?.05:1)),W.out.unmap(),W.busy=!1})),$.frames++,$.quads=N,$.cpu+=(performance.now()-t-$.cpu)*.05;let tt=ne?` ${$.gpu.toFixed(2)} ms on the chip, ${$.cpu.toFixed(2)} ms before it, ${(k.bytes/1e6).toFixed(1)} MB, level ${S}, ${N} squares`:``;ln.show(G.year,q.hour,tt,L.page>.5)};if(J(),Object.assign(G,K),Object.assign(globalThis,{cape:{now:G,goal:K,time:q,store:k,stats:$,keep:J}}),j){for(let e=0;e<400;e++){rr(performance.now());let t=[...k.plates.values()].some(e=>e.state!==`here`);if(e>8&&!k.waiting&&!t)break;await new Promise(e=>setTimeout(e,40))}rr(performance.now()),await S(),document.title=`ready`;return}let ir=e=>{rr(e),requestAnimationFrame(ir)};requestAnimationFrame(ir)})().catch(e=>{document.title=`failed`,console.error(e.stack??e);let t=document.createElement(`p`);t.textContent=e.message,t.style.cssText=`position: fixed; inset: 0; margin: auto; width: 30em; height: 5em; font: 17px/1.5 Georgia, serif`,document.body.append(t)});