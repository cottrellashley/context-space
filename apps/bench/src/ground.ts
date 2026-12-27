import { form } from '@hkp/contract';

/** Dry ground for a building to stand on, until the measured ground is in. */
export const plot = form({
  id: 'plot',
  about: 'A plot of dry ground, level where something stands on it.',
  unit: 'metre',
  asks: {
    half: { about: 'Half its width', unit: 'm', usual: 400 },
    long: { about: 'Half the length of the level part', unit: 'm', usual: 20 },
    wide: { about: 'Half the width of the level part', unit: 'm', usual: 11 },
    low: { about: 'How deep the level part lies', unit: 'm', usual: -4 },
  },
  parts: [
    {
      draw: 'solid',
      shape: { sheet: [320, 320] },
      shader: `
fn high_at(p: vec2f) -> f32 {
  let out_ = length(max(abs(p) - vec2f(state.long, state.wide), vec2f(0.0)));
  let hills = 7.0 * noise(vec3f(p / 90.0, 3.0)) + 2.2 * noise(vec3f(p / 27.0, 8.0)) + 0.5 * noise(vec3f(p / 7.0, 1.0));
  return state.low + (hills - 0.03 * out_) * eased(0.0, 60.0, out_);
}
fn spot(v: Vertex) -> vec2f {
  // closer together in the middle
  let q = v.at.xy * 2.0 - 1.0;
  return q * (0.25 + 0.75 * q * q) * state.half;
}
fn place(v: Vertex) -> vec3f {
  let p = spot(v);
  return vec3f(p, high_at(p));
}
fn faces(v: Vertex) -> vec3f {
  let p = spot(v);
  let h = high_at(p);
  return normalize(vec3f(h - high_at(p + vec2f(1.0, 0.0)), h - high_at(p + vec2f(0.0, 1.0)), 1.0));
}
fn surface(at: Point) -> Surface {
  let patch_ = noise(vec3f(at.at.xy / 11.0, 2.0)) + 0.5 * noise(vec3f(at.at.xy / 3.1, 6.0)) * seen_at(3.1, at.pixel);
  return plain(mix(vec3f(0.33, 0.27, 0.16), vec3f(0.22, 0.24, 0.11), eased(-0.2, 0.4, patch_)), at.normal);
}`,
    },
  ],
});
