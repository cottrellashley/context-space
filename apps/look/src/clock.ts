/** How long the graphics chip works on each part of a picture, in thousandths of a second. */
export interface Clock {
  /** Time every pass that is begun from here on. */
  wrap(encoder: GPUCommandEncoder): void;
  /** Call once before the work is handed in, and the returned function after. */
  end(encoder: GPUCommandEncoder): () => void;
  told: Record<string, number>;
}

const MOST = 64;

export function clock(device: GPUDevice): Clock | undefined {
  if (!device.features.has('timestamp-query')) return undefined;
  const marks = device.createQuerySet({ type: 'timestamp', count: MOST * 2 });
  const raw = device.createBuffer({ size: MOST * 16, usage: 0x0200 | 0x0004 });
  const free = [0, 1, 2].map(() => device.createBuffer({ size: MOST * 16, usage: 0x0001 | 0x0008 }));
  const told: Record<string, number> = {};
  let names: string[] = [];
  return {
    told,
    wrap(encoder) {
      names = [];
      const begin = encoder.beginRenderPass.bind(encoder);
      encoder.beginRenderPass = (d) => {
        if (names.length >= MOST) return begin(d);
        const i = names.push(d.label || 'other') - 1;
        const timestampWrites = {
          querySet: marks,
          beginningOfPassWriteIndex: i * 2,
          endOfPassWriteIndex: i * 2 + 1,
        };
        return begin({ ...d, timestampWrites });
      };
    },
    end(encoder) {
      const to = free.pop();
      const mine = names;
      if (!to) return () => {};
      encoder.resolveQuerySet(marks, 0, mine.length * 2, raw, 0);
      encoder.copyBufferToBuffer(raw, 0, to, 0, mine.length * 16);
      return () => {
        void to.mapAsync(1).then(() => {
          const t = new BigUint64Array(to.getMappedRange());
          const sum: Record<string, number> = {};
          // passes overlap on some chips, so each is only charged from where the one before it ended
          let done = 0n;
          for (const [i, n] of mine.entries()) {
            const [a, b] = [t[i * 2]!, t[i * 2 + 1]!];
            const from = a > done ? a : done;
            sum[n] = (sum[n] ?? 0) + (b > from ? Number(b - from) / 1e6 : 0);
            if (b > done) done = b;
          }
          for (const n in sum) told[n] = (told[n] ?? sum[n]!) * 0.95 + sum[n]! * 0.05;
          to.unmap();
          free.push(to);
        });
      };
    },
  };
}
