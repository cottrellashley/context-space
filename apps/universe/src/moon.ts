import file from '../../../packages/assets/src/moon/data/basins.json' with { type: 'json' };

/** A number as the shader wants it, with a point in it. */
const n = (x: number): string => (Number.isInteger(x) ? `${x}.` : `${+x.toFixed(4)}`);
/** Kilometres on the ground of the Moon in one degree. */
const DEGREE = 30.32;

/**
 * The dark lands that people on the Earth can see: where the middle of each is, and half its width in degrees. They are
 * lava that came up into the basins between about 3.9 and 3.1 thousand million years ago.
 */
const SEAS: readonly (readonly [lon: number, lat: number, half: number])[] = [
  [-15.6, 32.8, 18],
  [17.5, 28, 10.5],
  [31.4, 8.5, 13],
  [59.1, 17, 7.8],
  [51.3, -7.8, 10.5],
  [35.5, -15.2, 5.6],
  [-16.6, -21.3, 11],
  [-38.6, -24.4, 6.8],
  [-57.4, 18.4, 18],
  [-48, 2, 14],
  [-23.1, -10, 7],
  [-60, 40, 11],
  [-28, 56.5, 6],
  [-6, 57, 6],
  [16, 56, 6],
  [35, 55, 5],
  [147.9, 27.3, 4.6],
];

/**
 * The Moon as a globe. The basins are where and when `packages/assets` has them. Small craters lie anywhere, thick on
 * the old bright ground and thin on the lava. It uses what `globes.ts` has for places, craters and lines.
 */
export const MOON = `
  void moon(vec3 l, vec3 light, float size, inout vec3 c, inout float bump, inout float line, inout float glow) {
    float rag = (fbm(l * 5.) - .5) * 1.3 + (fbm(l * 19.) - .5) * .5, struck = smoothstep(4.44, 3.9, age), lava = clamp((3.93 - age) / .83, 0., 1.);
    c = mix(mix(matter, paper, dark > .5 ? -.15 : .5), ink, dark > .5 ? .22 : .03); bump = (fbm(l * 5.) - .5) * .3;
    float sea_ = 0.; ${SEAS.map(([lon, lat, r]) => `sea_ = max(sea_, blot(l, ${n(lon)}, ${n(lat)}, ${n(r)} * sqrt(max(lava, .001)), rag * .42));`).join(' ')}
    sea_ *= smoothstep(0., .08, lava);
    float a, b, d; line = craters(l, 3.3, .7 * struck * (1. - sea_), light, size, a); line = max(line, craters(l, 7.7, .75 * struck * (1. - .85 * sea_), light, size, b)); line = max(line, craters(l, 17.5, .6 * struck * (1. - .7 * sea_), light, size, d) * .85);
    if (size > 500.) { float e; line = max(line, craters(l, 43., .4 * struck * (1. - .5 * sea_), light, size, e) * .8); d = max(d, e); }
    c = mix(c, dark > .5 ? paper : ink, max(a, max(b, d)) * .14);
    float hit, k; ${file.basins
      .map((b) => {
        const at = b.at / 1e9;
        return `hit = smoothstep(${n(at + 0.004)}, ${n(at - 0.004)}, age); if (hit > 0.) { k = off_(l, ${n(b.lon)}, ${n(b.lat)}) / ${n(b.km / 2 / DEGREE)} + rag * .1; float in_ = smoothstep(1.02, .9, k); line *= 1. - .75 * in_ * hit; bump += hit * in_ * .10; c = mix(c, dark > .5 ? paper : matter, .22 * in_ * hit); line = max(line, hit * max(.7 * stroke_(k - 1., 1.1), .4 * stroke_(k - .62, .8)) * smoothstep(20., 60., size)); }`;
      })
      .join('\n    ')}
    c = mix(c, dark > .5 ? mix(paper, sea, .28) : mix(matter, ink, .42), sea_ * .86); bump *= 1. - .7 * sea_; line *= 1. - .4 * sea_;
    // melted at first, with pale crust that floats up and closes over it, and perhaps a second time when the Earth kneaded it
    float heat = max(smoothstep(4.41, 4.499, age), .16 * smoothstep(.03, .0, abs(age - 4.35))); if (heat > 0.) {
      float g = fbm(l * 3.1), cell = abs(noise(l * 7. + g * 2.) - .5), crack = smoothstep(.09, .02, cell + .05 * noise(l * 21.)), run = clamp(max(crack * smoothstep(0., .3, heat), smoothstep(.72 - .5 * heat, .82 - .42 * heat, g + .1)), 0., 1.);
      c = mix(c, fire(clamp(.2 + .8 * g * heat + .3 * crack, 0., 1.)), run); line *= 1. - run; glow = max(glow, run * .8);
    }
  }`;
