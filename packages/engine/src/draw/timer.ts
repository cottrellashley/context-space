/** How long the graphics chip takes for each pass, in milliseconds. */
export class Timer {
  readonly #device: GPUDevice;
  readonly #set?: GPUQuerySet;
  readonly #sums?: GPUBuffer;
  #names: string[] = [];
  readonly #free: GPUBuffer[] = [];
  /** The passes of the last picture that has come back, and how long each took. */
  last: ReadonlyMap<string, number> = new Map();
  /** From the start of its first pass to the end of its last one. Passes may overlap, so this is less than their sum. */
  whole = 0;
  /** Done when the times of the picture that was handed over last have come back. */
  coming: Promise<void> = Promise.resolve();

  constructor(device: GPUDevice) {
    this.#device = device;
    if (!device.features.has('timestamp-query')) return;
    this.#set = device.createQuerySet({ type: 'timestamp', count: MOST * 2 });
    this.#sums = device.createBuffer({
      ...{ size: MOST * 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC },
    });
  }

  /** What to give to a pass, so that it is timed. */
  pass(name: string): { timestampWrites?: GPURenderPassTimestampWrites } {
    if (!this.#set || this.#names.length >= MOST) return {};
    const i = this.#names.push(name) - 1;
    return {
      timestampWrites: {
        querySet: this.#set,
        beginningOfPassWriteIndex: i * 2,
        endOfPassWriteIndex: i * 2 + 1,
      },
    };
  }

  /** Called when all passes are in the encoder. What it gives back is called when the work was handed over. */
  end(encoder: GPUCommandEncoder): () => void {
    const names = this.#names;
    this.#names = [];
    if (!this.#set || !this.#sums || !names.length) return () => undefined;
    encoder.resolveQuerySet(this.#set, 0, names.length * 2, this.#sums, 0);
    const back =
      this.#free.pop() ??
      this.#device.createBuffer({
        size: MOST * 16,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
      });
    encoder.copyBufferToBuffer(this.#sums, 0, back, 0, names.length * 16);
    return () => {
      this.coming = back.mapAsync(GPUMapMode.READ).then(
        () => {
          const t = new BigUint64Array(back.getMappedRange());
          const out = new Map<string, number>();
          let [first, end] = [t[0]!, t[1]!];
          for (const [i, name] of names.entries()) {
            const [from, until] = [t[i * 2]!, t[i * 2 + 1]!];
            out.set(name, (out.get(name) ?? 0) + Number(until - from) / 1e6);
            if (from < first) first = from;
            if (until > end) end = until;
          }
          this.last = out;
          this.whole = Number(end - first) / 1e6;
          back.unmap();
          this.#free.push(back);
        },
        // the chip was lost, and whoever draws hears of it elsewhere
        () => undefined,
      );
    };
  }
}
const MOST = 64;
