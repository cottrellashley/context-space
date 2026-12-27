const bits = new DataView(new ArrayBuffer(4));
/** The nearest number of 32 bits that is not on the wrong side: no greater than `v` for -1, and no less for 1. */
export function outward(v: number, side: -1 | 1): number {
  const near = Math.fround(v);
  if (near === v || (side > 0 ? near > v : near < v) || Number.isNaN(v)) return near;
  if (near === 0) return side * 1.401298464324817e-45;
  bits.setFloat32(0, near);
  bits.setInt32(0, bits.getInt32(0) + (near > 0 === side > 0 ? 1 : -1));
  return bits.getFloat32(0);
}
