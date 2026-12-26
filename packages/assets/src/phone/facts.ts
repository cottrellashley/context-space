import { facts, fromYear, guess } from '@hkp/engine';

export const phone = facts({
  id: 'phone',
  name: 'a phone',
  say: 'A telephone that is also a computer, of which the first went on sale in 1994.',
  realm: 'mind',
  place: {
    // the first was as long as a brick, those of 2007 were half of that, and they have grown since
    size: [
      [fromYear(1994), 0.223],
      [fromYear(2007), 0.115],
      [fromYear(2024), 0.1476],
    ],
    complexity: 0.93,
    life: { from: fromYear(1994) },
    source: ['connelly-2014', 'cooper-hewitt-simon-2026', 'cooper-hewitt-iphone-2026', 'apple-2024'],
  },
  values: {
    /** Half its width, and how round its corners are and those of its screen. */
    half: 0.245,
    corner: 0.082,
    bend: 0.058,
    /** From the edges of the phone to its screen. */
    top: 0.024,
    foot: 0.024,
    side: 0.024,
    /** How wide the round button is below the screen, from its middle to its edge. */
    button: 0,
    /** How far the end of the aerial sticks out. */
    aerial: 0,
  },
  changes: {
    time: [
      {
        at: fromYear(1994),
        id: 'brick',
        say: 'A grey brick with a screen to touch, and an aerial to pull out.',
        set: {
          half: 0.1435,
          corner: 0.03,
          bend: 0.01,
          top: 0.27,
          foot: 0.21,
          side: 0.055,
          button: 0,
          aerial: 0.035,
        },
        source: [
          'connelly-2014',
          'cooper-hewitt-simon-2026',
          guess('How large the screen is, and where it lies on the front, is judged by eye.'),
        ],
      },
      {
        at: fromYear(2007),
        id: 'button',
        say: 'Glass covers nearly all of the front, and one button is left.',
        set: {
          half: 0.2675,
          corner: 0.09,
          bend: 0.01,
          top: 0.178,
          foot: 0.178,
          side: 0.05,
          button: 0.048,
          aerial: 0,
        },
        source: 'cooper-hewitt-iphone-2026',
      },
      {
        at: fromYear(2017),
        id: 'screen',
        say: 'The button is gone, and the front is all screen.',
        set: { half: 0.245, corner: 0.082, bend: 0.058, top: 0.024, foot: 0.024, side: 0.024, button: 0 },
        source: 'apple-2017',
      },
    ],
  },
  bounds: [-0.275, 0.275, -0.505, 0.505],
  stops: [0, fromYear(2017), fromYear(2007), fromYear(1994)],
});
