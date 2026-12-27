/** Many small sets of numbers in one buffer. A shader reads one of them, and it is told which when it is asked to draw. */
export class Row {
  readonly #device: GPUDevice;
  readonly #layout: GPUBindGroupLayout;
  /** What else is bound beside it. */
  readonly #beside: readonly GPUBindGroupEntry[];
  readonly #step: number;
  #bytes = new DataView(new ArrayBuffer(16_384));
  #end = 0;
  #most = 256;
  #held?: { readonly buffer: GPUBuffer; readonly set: GPUBindGroup; readonly most: number };

  constructor(device: GPUDevice, layout: GPUBindGroupLayout, beside: readonly GPUBindGroupEntry[] = []) {
    this.#device = device;
    this.#layout = layout;
    this.#beside = beside;
    this.#step = device.limits.minUniformBufferOffsetAlignment;
  }

  /** Starts anew, for the next picture. */
  clear(): void {
    this.#end = 0;
  }

  /** Makes room for so many bytes, all 0. Says where they lie, and gives what to write them into. */
  add(size: number): { readonly at: number; readonly bytes: DataView } {
    const at = this.#end;
    this.#end += Math.ceil(size / this.#step) * this.#step;
    this.#most = Math.max(this.#most, size);
    if (this.#end > this.#bytes.byteLength) {
      const more = new DataView(new ArrayBuffer(this.#end * 2));
      new Uint8Array(more.buffer).set(new Uint8Array(this.#bytes.buffer));
      this.#bytes = more;
    }
    new Uint8Array(this.#bytes.buffer, at, this.#end - at).fill(0);
    return { at, bytes: this.#bytes };
  }

  /** Hands everything over, and gives what a pass has to bind. */
  send(): GPUBindGroup {
    const size = Math.max(this.#bytes.byteLength, this.#end + this.#most);
    if (!this.#held || this.#held.buffer.size < size || this.#held.most < this.#most) {
      this.#held?.buffer.destroy();
      const buffer = this.#device.createBuffer({
        ...{ size: size + this.#most, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST },
      });
      const set = this.#device.createBindGroup({
        layout: this.#layout,
        entries: [{ binding: 0, resource: { buffer, size: this.#most } }, ...this.#beside],
      });
      this.#held = { buffer, set, most: this.#most };
    }
    if (this.#end)
      this.#device.queue.writeBuffer(this.#held.buffer, 0, this.#bytes.buffer as ArrayBuffer, 0, this.#end);
    return this.#held.set;
  }
}
