// Says how much there is to do in the next round.
@group(3) @binding(0) var<storage, read_write> heads: Heads;
@group(3) @binding(1) var<storage, read_write> goes: array<u32, 12>;
@compute @workgroup_size(1) fn next() {
  heads.start = heads.end;
  heads.end = min(atomicLoad(&heads.tail), TILES);
  goes[0] = (heads.end - heads.start + 15u) / 16u;
  goes[1] = 1u;
  goes[2] = 1u;
  goes[4] = min(atomicLoad(&heads.chosen), TILES);
  goes[5] = 1u;
  goes[6] = 1u;
  goes[8] = 30u;
  goes[9] = min(atomicLoad(&heads.strokes), STROKES);
  goes[10] = 0u;
  goes[11] = 0u;
}
