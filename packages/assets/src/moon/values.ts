/** Everything about the Moon that its story settles. How it is today is what holds when the story says nothing else. */
export const VALUES = {
  /** How much of what was thrown off the Earth has come together in it. */
  gathered: 1,
  /** How much the ground glows. */
  molten: 0,
  /** How much of the ground is covered by a crust. */
  crust: 1,
  /**
   * 1 for a Moon that is seen going round something. The Moon keeps one face to the Earth, so from outside it is seen to turn once
   * on every round. From the Earth it only rocks a little, and that is how it is drawn by itself.
   */
  circling: 0,
};

export type MoonValues = typeof VALUES;
