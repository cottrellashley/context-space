// The drawn look for anything that flows. A line is the path a bit of dust takes: it lies on the surface of the cloud, runs along
// the flow and is carried by it. Width tells the light, and the ends taper. Strokes come in levels, each half the size of the one
// before, and each part of the picture uses the level that keeps them about as far apart as a pen would.
struct Tile { level: u32, row: u32, col: u32, pad: u32 };
struct Stroke { u: f32, phi: f32, len: f32, wide: f32, side: f32, lift: f32, far: f32, shade: f32 };
const ROWS = 16u; const COLS = 4u; const SLIM = 12.0; const TRAVEL = 3.0;        // cells in a tile; how much longer than wide a cell is; how many cells a stroke is carried
const SEGS = 14u; const MOST = 65536u;

fn unit() -> f32 { return S.size.y / 900.0; }
fn whole(level: u32) -> f32 { return 1.5707963268 / f32(1u << level); }           // the length of a cell round the Sun
fn uOf(u: f32) -> f32 { return (u - S.volume.x) / (S.volume.y - S.volume.x); }
fn onSkin(skin: texture_2d<f32>, u: f32, phi: f32, side: f32, lift: f32) -> vec3f {
  // lines draw together on the crests of the cloud and along the wakes, as the flow itself does
  let a = phi / TAU; let q = uOf(u); let e = 1.5 / f32(textureDimensions(skin).x);
  let slope = (textureSampleLevel(skin, pol3, vec2f(q + e, a), 0.0).x - textureSampleLevel(skin, pol3, vec2f(q - e, a), 0.0).x) / (2.0 * e * (S.volume.y - S.volume.x));
  let v = u + clamp(slope * S.pen2.x, -0.05, 0.05); let r = exp(v);
  let z = textureSampleLevel(skin, pol3, vec2f(uOf(v), a), 0.0).x * r * side * lift;
  return vec3f(r * cos(phi), r * sin(phi), z);
}
fn clip(p: vec3f) -> vec4f { return S.viewProj * vec4f(p, 1.0); }
