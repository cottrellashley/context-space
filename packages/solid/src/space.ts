/** Places and turnings. x runs right, y runs up, z comes towards the reader. */
export type Vec = readonly [number, number, number];
/** Three rows. */
export type Mat = readonly [number, number, number, number, number, number, number, number, number];

export const STILL: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1];

export const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const times = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const long = (a: Vec): number => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const unit = (a: Vec): Vec => times(a, 1 / (long(a) || 1));
export const lerp = (a: Vec, b: Vec, u: number): Vec => add(times(a, 1 - u), b, u);

export const turned = (m: Mat, v: Vec): Vec => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];

/** `b` first and then `a`. */
export const after = (a: Mat, b: Mat): Mat => {
  const o: number[] = [];
  for (let i = 0; i < 9; i += 3) {
    for (let k = 0; k < 3; k++) o.push(a[i]! * b[k]! + a[i + 1]! * b[k + 3]! + a[i + 2]! * b[k + 6]!);
  }
  return o as unknown as Mat;
};

export const aboutX = (a: number): Mat => [
  1,
  0,
  0,
  0,
  Math.cos(a),
  -Math.sin(a),
  0,
  Math.sin(a),
  Math.cos(a),
];
export const aboutY = (a: number): Mat => [
  Math.cos(a),
  0,
  Math.sin(a),
  0,
  1,
  0,
  -Math.sin(a),
  0,
  Math.cos(a),
];
export const aboutZ = (a: number): Mat => [
  Math.cos(a),
  -Math.sin(a),
  0,
  Math.sin(a),
  Math.cos(a),
  0,
  0,
  0,
  1,
];

/** Points spread evenly over a ball. */
export const spread = (n: number): Vec[] =>
  Array.from({ length: n }, (_, i) => {
    const y = 1 - ((i + 0.5) * 2) / n;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
