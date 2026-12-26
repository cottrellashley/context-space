/**
 * Setting the drawings on the page. They are set as type is: each has a width of its own, they stand on lines, and every
 * line but the last is as wide as the page. Where to break the lines is chosen for the whole page at once, so that none is
 * much looser than another. What is left over on a line goes into the drawings on it first, which may be a little larger or
 * smaller than the usual, and only then round them, as much on the left of each as on its right.
 */

/** One drawing to be set. */
export interface Sort {
  /** How far the drawing reaches, in its own units: left, right, top, bottom. */
  readonly bounds: readonly [number, number, number, number];
  /** How wide its name is under it, in pixels, in one line and in two. */
  readonly name: { readonly one: number; readonly two: number };
}

/** Where one has been set. */
export interface Place {
  /** The left edge of the room it has, and the line that it stands on. In whole pixels. */
  readonly x: number;
  readonly foot: number;
  /** How wide its room is. */
  readonly width: number;
  /** How many pixels there are to a unit of its drawing. */
  readonly px: number;
  /** Whether its name is in two lines. */
  readonly broken: boolean;
}

export interface Setting {
  readonly places: readonly Place[];
  readonly height: number;
}

export interface Measure {
  readonly width: number;
  /** How tall a drawing of the usual shape is. */
  readonly unit: number;
  /** What there is between one and the next, if it comes out even. */
  readonly gap: number;
  /** What a line needs under the drawings, for the names and for air, and what it needs more if a name is in two lines. */
  readonly under: number;
  readonly second: number;
  /**
   * A corner at the top left that has the title in it, so that the first lines begin beside it. The lines of such a page
   * are all as tall as the tallest, and on any other each is as tall as it has to be.
   */
  readonly corner?: { readonly width: number; readonly height: number };
}

/** How much smaller and larger than usual the drawings on one line may be. */
const GIVE = [0.84, 1.22] as const;
/** A name that is wider than a drawing of the usual shape is tall, by this much, is set in two lines. */
const LONG = 1.35;

/** And no drawing is much taller or wider than one of the usual shape is tall, however far it reaches. */
const MOST = { tall: 1.26, wide: 1.8 } as const;

/**
 * How large a drawing is to be against the usual. A long low thing and a tall thin one do not look the same size when they
 * are the same height, so each is brought part of the way towards covering the same area.
 */
export function evenly([left, right, top, bottom]: Sort['bounds']): number {
  const [wide, tall] = [right - left, bottom - top];
  return Math.min((wide * tall) ** -0.3, 1.24, MOST.tall / tall, MOST.wide / wide);
}

interface Line {
  readonly from: number;
  readonly to: number;
  /** How much larger than usual the drawings on it are. */
  readonly by: number;
  /** Where it begins, and what is left over on either side of each drawing. */
  readonly indent: number;
  readonly air: number;
}

export function set(sorts: readonly Sort[], measure: Measure): Setting {
  const { width, unit, gap, under, second, corner } = measure;
  const tall = sorts.map(({ bounds }) => (bounds[3] - bounds[2]) * evenly(bounds) * unit);
  const wide = sorts.map(({ bounds }) => (bounds[1] - bounds[0]) * evenly(bounds) * unit);
  const tallest = Math.max(...tall);
  const broken = sorts.map(({ name }) => name.one > unit * LONG && name.two < name.one);
  const names = sorts.map(({ name }, i) => (broken[i] ? name.two : name.one));
  const room = (i: number, by: number): number => Math.min(Math.max(wide[i]! * by, names[i]!), width);

  /** How well a line can be filled, and how far that is from what is usual. */
  const fill = (from: number, to: number, number: number): Line & { readonly cost: number } => {
    const indent = corner && number * (tallest + under) < corner.height ? corner.width : 0;
    const gaps = (to - from - 1) * gap;
    const used = (by: number): number => {
      let sum = gaps;
      for (let i = from; i < to; i++) sum += room(i, by);
      return sum;
    };
    const line = width - indent;
    let [low, high] = GIVE as readonly [number, number];
    if (used(high) <= line) low = high;
    else if (used(low) < line) {
      for (let i = 0; i < 9; i++) {
        const middle = (low + high) / 2;
        if (used(middle) <= line) low = middle;
        else high = middle;
      }
    }
    const left = line - used(low);
    const last = to === sorts.length;
    // the last line is as long as it happens to be, and its drawings are not made larger to fill it
    if (last && low > 1) return { from, to, by: 1, air: 0, indent, cost: 0 };
    const cost = (Math.log(low) / 0.2) ** 2 + (Math.max(left, 0) / line / 0.12) ** 2 + (left < -1 ? 1e4 : 0);
    return { from, to, by: low, air: Math.max(left, 0) / (to - from) / 2, indent, cost };
  };

  const places: Place[] = [];
  let top = 0;
  for (const { from, to, by, air, indent } of best(sorts.length, fill)) {
    const foot = Math.round(top + (corner ? tallest : Math.max(...tall.slice(from, to)) * by));
    let x = indent + air;
    for (let i = from; i < to; i++) {
      const own = room(i, by);
      const { bounds } = sorts[i]!;
      places.push({
        x: Math.round(x),
        foot,
        width: Math.round(own),
        // and one that would be wider than a very narrow page is as wide as the page
        px: Math.min(unit * evenly(bounds) * by, own / (bounds[1] - bounds[0])),
        broken: broken[i]!,
      });
      x += own + air + gap + air;
    }
    top = foot + under + (broken.slice(from, to).includes(true) ? second : 0);
  }
  return { places, height: top };
}

/** Of all the ways to break the row into lines, the one that costs least. No line is longer than there is any use for. */
function best<L extends Line & { readonly cost: number }>(
  n: number,
  fill: (from: number, to: number, number: number) => L,
): L[] {
  if (n === 0) return [];
  /** The best way found to set everything before the k-th, for each number of lines that it can take. */
  const ways: Map<number, { readonly cost: number; readonly line?: L }>[] = Array.from(
    { length: n + 1 },
    () => new Map(),
  );
  ways[0]!.set(0, { cost: 0 });
  for (let from = 0; from < n; from++) {
    for (const [number, { cost }] of ways[from]!) {
      for (let to = from + 1; to <= n; to++) {
        const line = fill(from, to, number);
        if (line.cost >= 1e4 && to > from + 1) break;
        const sum = cost + line.cost;
        const known = ways[to]!.get(number + 1);
        if (!known || sum < known.cost) ways[to]!.set(number + 1, { cost: sum, line });
      }
    }
  }
  let count = 0;
  let least = Number.POSITIVE_INFINITY;
  for (const [number, { cost }] of ways[n]!) if (cost < least) [least, count] = [cost, number];
  const lines: L[] = [];
  for (let to = n; to > 0; count--) {
    const line = ways[to]!.get(count)!.line!;
    lines.unshift(line);
    to = line.from;
  }
  return lines;
}
