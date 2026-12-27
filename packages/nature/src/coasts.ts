/** Which squares of five degrees have a shore in them. Row by row from the north, each from 180 degrees west. See coasts.py. */
export interface CoastMap {
  /** How many degrees one step of a line is, and how many a square is wide. */
  readonly step: number;
  readonly cell: number;
  /** How far the real shore may lie from its line, in metres. */
  readonly loose: number;
  /** For each square `~` where all of it is sea, `#` where all of it is land, and `x` where it has a file, `coasts/row-column`. */
  readonly rows: readonly string[];
}
/** The shores in one square. */
export interface CoastSquare {
  /** What there is just inside its south-west corner: 0 for sea, 1 for land, and 2 more for each number of the lake it is in. */
  readonly corner: number;
  /**
   * What each line is the edge of, 1 for land and twice the number of a lake, and then its points as steps from the one before,
   * the first from 0 degrees. Land lies on the left. A line ends on the border of the square, or where it began.
   */
  readonly lines: readonly (readonly [of: number, points: readonly number[]])[];
  /**
   * For each lake, the first of which is number 1, its square kilometres and some points of its whole shore, in degrees.
   * `dated` adds those parts of it that were not always there.
   */
  readonly lakes: readonly (readonly [size: number, shore: readonly number[], parts?: readonly LakePart[]])[];
}

/** A lake, or what of it lies in a box, with the years from which on and until which it was there. */
export interface LakePart {
  readonly box?: readonly [west: number, south: number, east: number, north: number];
  readonly from?: number;
  readonly to?: number;
}

/** What there is at a spot in a square, as `corner` has it. It counts what is crossed on the way from the corner. */
export function coastAt(
  { step, cell }: CoastMap,
  { corner, lines }: CoastSquare,
  lon: number,
  lat: number,
): number {
  const [west, south] = [Math.floor(lon / cell) * cell, Math.floor(lat / cell) * cell];
  // north along the border to the height of the spot, and then east. Just inside, since lines end on the border
  const [x0, y0] = [(west + 0.0003) / step, (south + 0.0003) / step];
  const [x1, y1] = [lon / step, lat / step];
  let is = corner;
  for (const [of, points] of lines) {
    let [a, b] = [points[0]!, points[1]!];
    for (let i = 2; i < points.length; i += 2) {
      const [c, d] = [a + points[i]!, b + points[i + 1]!];
      if (a > x0 !== c > x0) {
        const y = b + ((d - b) * (x0 - a)) / (c - a);
        if (y > y0 !== y > y1) is ^= of;
      }
      if (b > y1 !== d > y1) {
        const x = a + ((c - a) * (y1 - b)) / (d - b);
        if (x > x0 !== x > x1) is ^= of;
      }
      [a, b] = [c, d];
    }
  }
  return is;
}
