// Laid on the page after everything else, where there is nothing but dark sky.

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
