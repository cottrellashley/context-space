/** Many sets of numbers that a shader reads by their place. They are written anew for every picture. */
export class Shelf {
  readonly #device: GPUDevice;
  /** How many numbers of 32 bits there are in a set. */
  readonly size: number;
  /** The same numbers, as each kind. Read them again after `add`, because it may have moved them. */
  reals: Float32Array<ArrayBuffer>;
  wholes: Int32Array<ArrayBuffer>;
  #length = 0;
  #buffer?: GPUBuffer;

  constructor(device: GPUDevice, bytes: number, room = 64) {
    this.#device = device;
    this.size = bytes / 4;
    this.reals = new Float32Array(this.size * room);
    this.wholes = new Int32Array(this.reals.buffer);
  }

  clear(): void {
    this.#length = 0;
  }

  /** Makes room for so many more, and gives the place of the first. */
  add(count: number): number {
    const first = this.#length;
    this.#length += count;
    if (this.#length * this.size > this.reals.length) {
      const more = new Float32Array(this.#length * this.size * 2);
      more.set(this.reals);
      this.reals = more;
      this.wholes = new Int32Array(more.buffer);
    }
    return first;
  }

  /** Hands everything over to the chip. The buffer is another one when there was no room left in the last. */
  send(): GPUBuffer {
    if (!this.#buffer || this.#buffer.size < this.reals.byteLength) {
      this.#buffer?.destroy();
      this.#buffer = this.#device.createBuffer({
        ...{ size: this.reals.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST },
      });
    }
    if (this.#length)
      this.#device.queue.writeBuffer(this.#buffer, 0, this.reals.buffer, 0, this.#length * this.size * 4);
    return this.#buffer;
  }
}
