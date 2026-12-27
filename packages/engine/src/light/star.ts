import { type Form, type Lamp, type Moment, metres, reader, type Vec3 } from '@hkp/contract';

const AU = metres('1 au');

/** A star at one moment. */
export interface StarNow {
  /** How much light it gives. Today's Sun is 1. */
  readonly light: number;
  /** In kelvin. */
  readonly warmth: number;
  /** In metres. */
  readonly radius: number;
}

/** Reads the star of a frame. */
export const starOf = (lamp: Lamp): ((when: Moment) => StarNow) => {
  const [light, warmth, radius] = [lamp.light, lamp.warmth, lamp.radius].map((t) => reader(t));
  return (when) => ({ light: light!(when), warmth: warmth!(when), radius: radius!(when) });
};

/** The colour of something so hot, as bright as white. The face of today's Sun is white. */
export const hueOf = (kelvin: number): Vec3 => {
  // Planck's law at the three wavelengths of `blackbody`
  const c = [22_950, 26_560, 33_000].map((x) => Math.expm1(x / 5772) / Math.expm1(x / kelvin));
  const grey = 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
  return c.map((v) => v / grey) as unknown as Vec3;
};

/** The light that comes from a star to a face that looks at it from so many metres away. Today's Sun gives 1 at the Earth. */
export const starlight = ({ light, warmth, radius }: StarNow, metresAway: number): Vec3 => {
  const much = light / (Math.max(metresAway, radius) / AU) ** 2;
  return hueOf(warmth).map((v) => v * much) as unknown as Vec3;
};

/** Draws the star of a frame. Its own space is as large as the star. Every star is drawn like this, so no content has to. */
export const STAR: Form = {
  id: 'star',
  about: 'A star, as a point of light.',
  draws: [],
  asks: {
    red: { about: 'The light that leaves its face: red' },
    green: { about: 'The same: green' },
    blue: { about: 'The same: blue' },
  },
  parts: [
    {
      draw: 'sparks',
      count: 1,
      shader:
        'fn spark(i: u32) -> Spark { return Spark(vec3f(0.0), 1.0, vec3f(state.red, state.green, state.blue)); }',
    },
  ],
};
/** What the shader of a star reads. */
export const starState = (
  star: StarNow,
): { readonly red: number; readonly green: number; readonly blue: number } => {
  const [red, green, blue] = starlight(star, star.radius);
  return { red, green, blue };
};
