/** What a finished plate is made of. See `Plate` in `plate.wgsl`. */
const KEPT: readonly GPUTextureFormat[] = ['rgba8unorm-srgb', 'rg32uint', 'rgba8unorm'];
const RULE: GPUTextureFormat = 'rgba16uint';
/** How many bytes a dot takes in each of them. */
const WEIGHS = { kept: 16, rule: 8 };

/** A plate that is there. */
export interface Kept {
  readonly name: string;
  /** Where it is in the stack. */
  readonly layer: number;
  /** How often everything on it was laid down. */
  times: number;
  /** The last picture that asked for it. */
  used: number;
}

/** Room for so many finished plates. When it is full, the one that nobody has asked for the longest makes way. */
export class Stack {
  readonly room: number;
  readonly bytes: number;
  readonly formats: readonly GPUTextureFormat[];
  readonly #kept = new Map<string, Kept>();
  readonly #free: number[];
  readonly #textures: readonly GPUTexture[];
  /** For the lines that follow a rule of their own. It is next to nothing if there are none. */
  readonly #rule: GPUTexture;
  readonly #ruled: boolean;
  #picture = 0;

  constructor(device: GPUDevice, size: readonly [number, number], room: number, ruled: boolean) {
    const { RENDER_ATTACHMENT, TEXTURE_BINDING, COPY_SRC } = GPUTextureUsage;
    const usage = RENDER_ATTACHMENT | TEXTURE_BINDING | COPY_SRC;
    this.room = room;
    this.#free = Array.from({ length: room }, (_, i) => room - 1 - i);
    this.#ruled = ruled;
    this.formats = ruled ? [...KEPT, RULE] : KEPT;
    this.#textures = KEPT.map((format) => device.createTexture({ size: [...size, room], format, usage }));
    this.#rule = device.createTexture({ size: ruled ? [...size, room] : [1, 1, 1], format: RULE, usage });
    this.bytes = size[0] * size[1] * room * (WEIGHS.kept + (ruled ? WEIGHS.rule : 0));
  }

  /** Called for each picture, before anything is asked for. */
  begin(): void {
    this.#picture++;
  }

  /** A plate, if it is there. */
  get(name: string): Kept | undefined {
    const kept = this.#kept.get(name);
    if (kept) kept.used = this.#picture;
    return kept;
  }

  /** Whether a plate still has its place. Asking this does not keep it there. */
  has(plate: Kept): boolean {
    return this.#kept.get(plate.name) === plate;
  }

  /** A place for a new plate. There is none when this picture needs all that are there. */
  put(name: string): Kept | undefined {
    const layer = this.#free.pop() ?? this.#oldest();
    if (layer === undefined) return undefined;
    const kept = { name, layer, times: 0, used: this.#picture };
    this.#kept.set(name, kept);
    return kept;
  }

  #oldest(): number | undefined {
    let last: Kept | undefined;
    for (const k of this.#kept.values())
      if (k.used < this.#picture && (!last || k.used < last.used)) last = k;
    if (last) this.#kept.delete(last.name);
    return last?.layer;
  }

  /** What one plate is drawn into. */
  into(layer: number): GPUTextureView[] {
    const own = { dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 } as const;
    return [...this.#textures, ...(this.#ruled ? [this.#rule] : [])].map((t) => t.createView(own));
  }

  /** All of them, to read from. */
  get views(): GPUTextureView[] {
    return [...this.#textures, this.#rule].map((t) => t.createView({ dimension: '2d-array' }));
  }

  destroy(): void {
    for (const t of [...this.#textures, this.#rule]) t.destroy();
  }
}
