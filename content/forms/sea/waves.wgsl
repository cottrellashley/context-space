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
