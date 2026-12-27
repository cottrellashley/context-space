@group(1) @binding(0) var a: texture_2d<f32>;
@group(1) @binding(1) var b: texture_2d<f32>;
@group(1) @binding(2) var c: texture_2d<f32>;
@group(1) @binding(3) var d: texture_2d<f32>;
@group(1) @binding(5) var noise: texture_3d<f32>;

// Few rays are cast for each picture, each through a different spot of its patch, and pictures add up over time into a finer one.
// The past is looked up where the dust was: it is carried round by the disc, and the eye may have moved. It is held to what
// its neighbours show now, so that nothing lingers.
@fragment fn gather(in: Full) -> Out2 {
  let n = vec2f(textureDimensions(a)); let at = in.uv * n - 0.5 - S.jitter.xy; let base = floor(at + 0.5);       // the nearest ray of this picture
  var now = vec4f(0.0); var dep = vec4f(0.0); var ws = 0.0; var m1 = vec4f(0.0); var m2 = vec4f(0.0); var far = 0.0; var wt = 0.0;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let q = clamp(vec2i(base) + vec2i(x, y), vec2i(0), vec2i(n) - 1); let s = textureLoad(a, q, 0); let e = textureLoad(b, q, 0); let o = vec2f(q) - at; let w = exp(-2.3 * dot(o, o));
    now += s * w; dep += e * w; ws += w; m1 += s; m2 += s * s; far += 1.0 / max(e.x, 1e-3); wt = max(wt, exp(-3.2 * dot(o, o) * 1.6)); } }
  now /= ws; dep /= ws; m1 /= 9.0; let sd = sqrt(max(m2 / 9.0 - m1 * m1, vec4f(0.0)));
  let q = in.uv * 2.0 - 1.0; let rd = normalize(S.fwd.xyz + S.right.xyz * S.right.w * q.x - S.up.xyz * S.up.w * q.y);
  let reach = 9.0 / max(far, 1e-4); var p = S.eye.xyz + rd * min(reach, 1e4); if (reach < 500.0) { let r = max(length(p.xy), 0.05); let o = octave(r); let oi = i32(o.x); let on = mix(S.weight[oi].w, S.weight[oi + 1].w, o.y); let an = -TAU * pow(r, -1.5) * S.eye.w * on - S.turned.y; let c = cos(an); let k = sin(an); p = vec3f(p.x * c - p.y * k, p.x * k + p.y * c, p.z); }
  let w = S.prevViewProj * vec4f(p, 1.0); let was = w.xy / w.w * vec2f(0.5, -0.5) + 0.5;
  var keep = S.jitter.w; if (any(was < vec2f(0.0)) || any(was > vec2f(1.0)) || w.w <= 0.0) { keep = 0.0; }
  var old = textureSampleLevel(c, lin, was, 0.0); var oldT = textureSampleLevel(d, lin, was, 0.0);
  if (S.clock.w < 0.5) { old = clamp(old, m1 - sd * 1.7 - 1e-4, m1 + sd * 1.7 + 1e-4); if (keep > 0.0) { keep = 1.0 - (1.0 - keep) * mix(0.25, 1.6, wt); } }
  return Out2(mix(now, old, keep), mix(dep, oldT, keep));
}
struct Out2 { @location(0) col: vec4f, @location(1) dep: vec4f };

struct Lamp { col: vec4f, at: vec4f };                        // what gets through the dust in front of it; where it stands and how wide
@group(1) @binding(4) var<storage, read> lamps: array<Lamp, 3>;
fn surface(n: vec3f, t: f32) -> f32 { let a = textureSampleLevel(noise, rep, n * 0.9 + vec3f(t * 0.004), 0.0); let b = textureSampleLevel(noise, rep, n * 3.1 + a.xyz * 0.12 - vec3f(t * 0.011), 0.0); return a.y * 0.5 + b.x * 0.35 + b.z * 0.35 + b.w * 0.2; }
// The young Sun and the glowing planets stand inside the dust. Each is dimmed by what lies in front of it and by nothing else.
fn stars(rd: vec3f) -> vec3f {
  var c = vec3f(0.0); let px = S.up.w * 2.0 * S.size.w;
  for (var i = 0; i < 3; i++) {
    let l = lamps[i]; let R = l.at.w; if (R <= 0.0) { continue; } let q = S.eye.xyz - l.at.xyz; let b = -dot(q, rd); if (b <= 0.0) { continue; }
    let k = length(q + rd * b) / R; let w = px * b / R; let cover = sat((1.0 - k) / w + 0.5) * min(1.0, 1.0 / max(w * w * 0.25, 1.0)); if (cover <= 0.0) { continue; }
    var f = 1.0;
    if (i == 0) { let mu = sqrt(max(1.0 - k * k, 0.0)); let n = normalize(q + rd * (b - mu * R) + vec3f(0.0, 0.0, 1e-9));      // larger, cooler and more spotted than today
      let near = smoothstep(0.7, 0.05, w); let spot = smoothstep(0.42, 0.62, textureSampleLevel(noise, rep, n * 0.33 + 0.21, 0.0).y + 0.25); f = (0.42 + 0.58 * mu) * exp(0.8 * surface(n, S.clock.y) * near) * mix(1.0, 0.18, spot * near) * S.shape2.x; }
    c += l.col.rgb * f * cover;
  }
  return c;
}
@fragment fn join(in: Full) -> @location(0) vec4f {
  let back = textureSampleLevel(a, lin, in.uv, 0.0).rgb; var disc = textureSampleLevel(b, lin, in.uv, 0.0);
  let p = 1.0 / vec2f(textureDimensions(b)); let near = (textureSampleLevel(b, lin, in.uv + vec2f(p.x, 0.0), 0.0) + textureSampleLevel(b, lin, in.uv - vec2f(p.x, 0.0), 0.0) + textureSampleLevel(b, lin, in.uv + vec2f(0.0, p.y), 0.0) + textureSampleLevel(b, lin, in.uv - vec2f(0.0, p.y), 0.0)) * 0.25;
  disc = max(clamp(disc + (disc - near) * 0.9, min(disc, near) * 0.75, max(disc, near) * 1.3), vec4f(0.0)); let T = textureSampleLevel(c, lin, in.uv, 0.0).yzw;
  let v = (back * T + disc.rgb + stars(rayDir(in.uv, vec2f(0.0)))) * S.look.x; return vec4f(v * min(1.0, 5e4 / max(max(v.r, v.g), max(v.b, 1.0))), 1.0);      // half floats end at 65,504; past that the Sun would lose its colour
}
@fragment fn down(in: Full) -> @location(0) vec4f {
  let p = 1.0 / vec2f(textureDimensions(a)); var s = vec3f(0.0); var ws = 0.0;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let k = textureSampleLevel(a, lin, in.uv + vec2f(f32(x), f32(y)) * p * 1.5, 0.0).rgb; let w = (2.0 - abs(f32(x))) * (2.0 - abs(f32(y))) / (1.0 + max(k.r, max(k.g, k.b)) * S.clock.z); s += k * w; ws += w; } }
  return vec4f(s / ws, 1.0);
}
@fragment fn up(in: Full) -> @location(0) vec4f {      // a is the smaller, wider glow and b the sharper one
  let p = 1.0 / vec2f(textureDimensions(a)); var s = vec3f(0.0);
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { s += textureSampleLevel(a, lin, in.uv + vec2f(f32(x), f32(y)) * p, 0.0).rgb * (2.0 - abs(f32(x))) * (2.0 - abs(f32(y))) / 16.0; } }
  return vec4f(mix(textureSampleLevel(b, lin, in.uv, 0.0).rgb, s, 0.78), 1.0);
}
// AgX, after Troy Sobotka, in Benjamin Wrensch's short form, with a little more contrast.
fn agx(v0: vec3f) -> vec3f {
  let m = mat3x3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  let i = mat3x3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  var v = m * max(v0, vec3f(0.0)); v = clamp(log2(max(v, vec3f(1e-10))), vec3f(-12.47393), vec3f(4.026069)); v = (v + 12.47393) / 16.5;
  let x2 = v * v; let x4 = x2 * x2;
  v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232;
  v = pow(max(v, vec3f(0.0)), vec3f(S.tone.x)); let l = dot(v, vec3f(0.2126, 0.7152, 0.0722)); v = l + S.tone.y * (v - l);
  return i * v;
}
@fragment fn show(in: Full) -> @location(0) vec4f {
  let sharp = textureSampleLevel(a, lin, in.uv, 0.0).rgb; let soft = textureSampleLevel(b, lin, in.uv, 0.0).rgb;
  var v = mix(sharp, soft, S.look.z); let q = (in.uv - 0.5) * vec2f(1.0, 0.8); v *= 1.0 - 0.55 * dot(q, q);
  var o = clamp(agx(v), vec3f(0.0), vec3f(1.0));
  o += (hash1(vec3u(vec2u(in.pos.xy), u32(S.jitter.z))) - 0.5) * (S.look.w + 1.0 / 255.0);
  return vec4f(o, 1.0);
}
