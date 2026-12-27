struct Reed { @location(0) root: vec4f, @location(1) more: vec4f, @builtin(instance_index) which: u32 }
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
