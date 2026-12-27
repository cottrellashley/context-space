// Every sort of thing that can stand in the world, in one list. A record names its sort by its number here.
// A model is a function of the detail (1 close by, 0.5 some way off, 0.1 far away) that gives plain arrays:
//   at  three numbers a point, in metres, y up, its front along +z
//   no  its normal
//   on  where the point lies on a wall (along, up, how long the wall is, how high), for brick and windows
//   of  -1 plain or -2 leaves, then its colour; or the sort of wall, how high a story is, and its own number
//   ix  three points to a face
import { THINGS } from '../ny/kit.js';
import { SORTS } from '../models.js';

const TREES = new Set(['tree', 'tree2', 'pine', 'cypress', 'olive', 'oak']), SHIPS = new Set(['sloop', 'ship', 'steamer', 'liner', 'freighter']);
/** A model of Rome carries colours and what it is made of. Here it only matters whether that is leaves. */
const roman = (make) => (g) => { const s = make(g), n = s.at.length / 3, of = new Float32Array(n * 4); for (let i = 0; i < n; i++) of.set([s.co[i * 4 + 3] === 5 ? -2 : -1, s.co[i * 4], s.co[i * 4 + 1], s.co[i * 4 + 2]], i * 4); return { at: Float32Array.from(s.at), no: Float32Array.from(s.no), on: new Float32Array(n * 4), of, ix: Uint32Array.from(s.ix) }; };
export const models = [
  ...Object.entries(THINGS).map(([name, make]) => ({ name, make })),
  ...Object.entries(SORTS).flatMap(([name, list]) => list.map((make, i) => ({ name: `${name}${i + 1}`, make: roman(make) }))),
].map((m) => ({ ...m, tree: TREES.has(m.name.replace(/\d$/, '')) || TREES.has(m.name), ship: SHIPS.has(m.name) }));
export const number = (name) => models.findIndex((m) => m.name === name);
