/** Everything about the Earth that its story settles. How it is today is what holds when the story says nothing else. */
export const VALUES = {
  /** How much of the dust has come together in it. */
  gathered: 1,
  /** How far the world that struck it has come: 0 is before it is seen, and at 1 it is gone and both have melted. */
  strike: 1,
  /** How much of what was thrown off still goes round the Earth as a ring. */
  ring: 0,
  /** How much the ground glows. */
  molten: 0,
  /** How much of the ground is covered by a crust. */
  crust: 1,
  /** How many of the rocks that made craters in the first crust have fallen. */
  scars: 1,
  /** The share of the globe that the first sea covers. When it is 1 the land is that of the plates. */
  flood: 1,
  /** How much air there is, against today. */
  steam: 1,
  /** How far the iron in bare rock has rusted. */
  rust: 1,
  /** How far the air has cleared since there is oxygen in it. */
  air: 1,
};

export type EarthValues = typeof VALUES;
