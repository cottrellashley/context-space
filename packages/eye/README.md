# The eye

An eye drawn with a pen on any 2D canvas, from any side and at any size. It is worked out in three dimensions and knows
nothing of what it stands in.

```ts
const { pupil, upper, lower } = drawEye(ctx, { x, y, r, turn: 1.3, ...living(sec), page: [width, height], pens });
```

- `turn` is 0 from the front. At about 1.3 it is seen from the side and looks to the left, and at -1.3 to the right.
- `living(sec)` blinks and glances. Leave it out when the reader has asked for less motion.
- To go in, bring `turn` to 0 while `r` grows, and raise `hollow`. What is drawn afterwards inside `pupil` is seen
  through it. Give `page`, so that only what falls on it is drawn.
- `upper` and `lower` are the edges of the lids, for an outline to run into.
- On the blackboard the ink is pale, so give `pens.black` for the pupil and `pens.light` for the light in it.
