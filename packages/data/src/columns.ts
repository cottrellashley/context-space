/**
 * The one form of file for numbers. A short head in JSON, and then columns of plain numbers that can go to the graphics
 * chip as they are. A reader leaves alone any column whose name it does not know, so new ones can be added for ever and
 * old files go on working.
 */
const KINDS = {
  f32: Float32Array,
  f64: Float64Array,
  u8: Uint8Array,
  u16: Uint16Array,
  u32: Uint32Array,
} as const;
type Kind = keyof typeof KINDS;
export type Numbers = Float32Array | Float64Array | Uint8Array | Uint16Array | Uint32Array;
export type Columns = Record<string, Numbers>;

const MARK = 0x31706b68; // "hkp1"
const round8 = (n: number): number => (n + 7) & ~7;
const kindOf = (a: Numbers): Kind =>
  (Object.keys(KINDS) as Kind[]).find((k) => a instanceof KINDS[k]) as Kind;

export function writeColumns(head: object, columns: Columns): Uint8Array {
  const list = Object.entries(columns).map(([name, a]) => [name, kindOf(a), a.length] as const);
  const text = new TextEncoder().encode(JSON.stringify({ ...head, columns: list }));
  const start = round8(8 + text.length);
  const size = Object.values(columns).reduce((n, a) => n + round8(a.byteLength), start);
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  view.setUint32(0, MARK, true);
  view.setUint32(4, text.length, true);
  out.set(text, 8);
  let at = start;
  for (const a of Object.values(columns)) {
    out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), at);
    at += round8(a.byteLength);
  }
  return out;
}

export function readColumns<H>(bytes: Uint8Array): { head: H; columns: Columns } {
  // columns are read in place, so they have to begin at a multiple of eight
  const own = bytes.byteOffset % 8 ? bytes.slice() : bytes;
  const view = new DataView(own.buffer, own.byteOffset, own.byteLength);
  if (own.length < 8 || view.getUint32(0, true) !== MARK) throw new Error('This is not a file of columns');
  const long = view.getUint32(4, true);
  const { columns: list, ...head } = JSON.parse(new TextDecoder().decode(own.subarray(8, 8 + long)));
  const columns: Columns = {};
  let at = own.byteOffset + round8(8 + long);
  for (const [name, kind, length] of list as [string, Kind, number][]) {
    const Of = KINDS[kind];
    if (Of) columns[name] = new Of(own.buffer as ArrayBuffer, at, length);
    at += round8(length * (Of?.BYTES_PER_ELEMENT ?? 0));
    if (!Of) throw new Error(`Column ${name} has numbers of a kind that is not known here: ${kind}`);
  }
  return { head: head as H, columns };
}

/** Packs bytes small, and the way back. Both are built into every browser and into Node. */
const through = async (bytes: Uint8Array, by: { readable: ReadableStream; writable: WritableStream }) =>
  new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(by)).arrayBuffer());
export const shrink = (bytes: Uint8Array): Promise<Uint8Array> =>
  through(bytes, new CompressionStream('gzip'));
export const grow = (bytes: Uint8Array): Promise<Uint8Array> =>
  through(bytes, new DecompressionStream('gzip'));
