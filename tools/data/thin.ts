/** So many things are shown in one part of a view, and the rest wait until somebody comes closer. */
const SHOWN = 16;
const LEVELS = 40;

/**
 * Works out from how far off each thing is seen, when all that is known is which matters more. The space and the time
 * that they lie in are cut into cells. The sixteen that matter most are seen from as far off as all of it is wide. Then
 * the cells are halved, and the next sixteen in each are seen from half as far, and so on. So any view has about as much
 * in it as any other, in a crowded city and in a desert.
 */
export function thin(
  place: Float64Array,
  time: Float64Array,
  weight: Float64Array,
): { readonly rank: Float32Array; readonly over: Float32Array } {
  const n = time.length;
  const [rank, over] = [new Float32Array(n), new Float32Array(n)];
  const low = [Infinity, Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    for (let d = 0; d < 4; d++) {
      const v = d < 3 ? place[i * 3 + d]! : time[i]!;
      if (v < low[d]!) low[d] = v;
      if (v > high[d]!) high[d] = v;
    }
  }
  const wide = Math.max(1000, high[0]! - low[0]!, high[1]! - low[1]!, high[2]! - low[2]!) * 1.001;
  const long = Math.max(1, high[3]! - low[3]!) * 1.001;
  // of two that matter as much, the one that comes first in the file is seen first
  let left = Uint32Array.from({ length: n }, (_, i) => i).sort((a, b) => weight[b]! - weight[a]! || a - b);
  for (let level = 0; left.length && level < LEVELS; level++) {
    const [w, s, many] = [wide / 2 ** level, long / 2 ** level, 2 ** level + 1];
    const cells = new Map<number | string, number>();
    const rest = new Uint32Array(left.length);
    let k = 0;
    for (const i of left) {
      const at = (d: number): number => Math.floor((place[i * 3 + d]! - low[d]!) / w);
      const t = Math.floor((time[i]! - low[3]!) / s);
      const key =
        level < 13 ? ((at(0) * many + at(1)) * many + at(2)) * many + t : `${at(0)},${at(1)},${at(2)},${t}`;
      const had = cells.get(key) ?? 0;
      if (had < SHOWN || level === LEVELS - 1) {
        cells.set(key, had + 1);
        rank[i] = w;
        over[i] = s;
      } else rest[k++] = i;
    }
    left = rest.slice(0, k);
  }
  return { rank, over };
}
