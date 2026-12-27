// Says how much there is to do in the next round.
struct Heads { start: u32, tail: u32, chosen: u32, strokes: u32, end: u32 }
@group(1) @binding(0) var<storage, read_write> heads: Heads;
@group(1) @binding(1) var<storage, read_write> goes: array<u32, 12>;
@compute @workgroup_size(1) fn next() {
  heads.start = heads.end;
  heads.end = min(heads.tail, MOST_TILES);
  goes[0] = (heads.end - heads.start + 15u) / 16u;
  goes[1] = 1u;
  goes[2] = 1u;
  goes[4] = min(heads.chosen, MOST_TILES);
  goes[5] = 1u;
  goes[6] = 1u;
  goes[8] = 30u;
  goes[9] = min(heads.strokes, MOST_STROKES);
  goes[10] = 0u;
  goes[11] = 0u;
}
