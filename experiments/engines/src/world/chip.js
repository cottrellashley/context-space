// What the graphics chip holds. Its room is set aside once, at the start, and never grows. New things go into free places of it, a
// little with each picture, so that no picture has to wait. This is the boundary of compute and detail.
import * as THREE from 'three/webgpu';

export const PAGE = 2048, HOUSES = 256; // things to a page; buildings to a page
const PIXEL = { rgba8unorm: 4, rg8unorm: 2, r32float: 4 };

export class Chip {
  /** `room` is how many pages of things and of buildings there may be at once; `step` how many bytes may go over with one picture. */
  constructor(renderer, { things = 640, buildings = 420, step = 1.5e6 } = {}) {
    this.renderer = renderer; this.device = renderer.backend.device; this.step = step; this.room = { things, buildings }; this.waiting = []; this.sent = 0; this.held = 0;
    this.things = this.buffer(things * PAGE * 4, Uint32Array); this.houses = this.buffer(buildings * HOUSES * 12, Float32Array); this.walls = this.buffer(buildings * PAGE * 4, Uint32Array); this.roofs = this.buffer(buildings * PAGE * 4, Uint32Array);
    // for each page: where it lies and how its numbers are to be read
    this.pagesOf = { things: this.buffer(things * 12, Float32Array), buildings: this.buffer(buildings * 12, Float32Array) };
    this.active = { things: this.buffer(things, Uint32Array, 1), buildings: this.buffer(buildings, Uint32Array, 1) };
  }
  buffer(n, As, item = 4) { const a = new THREE.StorageBufferAttribute(new As(n), item); this.renderer.backend.createStorageAttribute(a); this.held = (this.held ?? 0) + a.array.byteLength; return a; }
  write(attribute, at, data) { this.device.queue.writeBuffer(this.renderer.backend.get(attribute).buffer, at, data.buffer, data.byteOffset, data.byteLength); this.sent += data.byteLength; }
  /** A picture on the chip with all its smaller versions, in so many layers, empty at first. */
  picture(w, h, format, { layers = 1, small = true, round = false } = {}) {
    const levels = small ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, t = this.device.createTexture({ size: [w, h, layers], format, mipLevelCount: levels, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    const x = new THREE.ExternalTexture(t); x.isArrayTexture = layers > 1; x.image = { width: w, height: h, depth: layers }; x.type = format === 'r32float' ? THREE.FloatType : THREE.UnsignedByteType; x.format = format === 'r32float' ? THREE.RedFormat : format === 'rg8unorm' ? THREE.RGFormat : THREE.RGBAFormat;
    x.colorSpace = THREE.NoColorSpace; x.generateMipmaps = false; x.minFilter = format === 'r32float' ? THREE.NearestFilter : small ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; x.magFilter = format === 'r32float' ? THREE.NearestFilter : THREE.LinearFilter; x.anisotropy = format === 'r32float' ? 1 : 8; x.wrapS = round ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; x.wrapT = THREE.ClampToEdgeWrapping; x.needsUpdate = true; x.name = `${format} ${w}x${h}x${layers}`;
    for (let l = 0, a = w, b = h; l < levels; l++) { this.held += a * b * layers * PIXEL[format]; a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); }
    return Object.assign(x, { bytes: PIXEL[format] });
  }
  /** Puts a picture in line for the chip. It goes over in strips. `done` is called when it is all there. */
  paint(texture, layer, levels, worth, done) { this.waiting.push({ kind: 'paint', texture, layer, levels, level: levels.length - 1, row: 0, worth, done }); }
  put(run, bytes, worth) { this.waiting.push({ kind: 'put', run, bytes, worth }); }
  /** Called once for each picture. */
  send() {
    this.sent = 0; if (!this.waiting.length) return 0;
    this.waiting.sort((a, b) => b.worth - a.worth);
    while (this.waiting.length && this.sent < this.step) {
      const j = this.waiting[0];
      if (j.kind === 'put') { if (this.sent && this.sent + j.bytes > this.step) break; this.waiting.shift(); j.run(); continue; }
      const { data, w, h } = j.levels[j.level], wide = w * j.texture.bytes, rows = Math.min(h - j.row, Math.max(1, Math.floor((this.step - this.sent) / wide)));
      this.device.queue.writeTexture({ texture: j.texture.sourceTexture, mipLevel: j.level, origin: [0, j.row, j.layer] }, data, { offset: j.row * wide, bytesPerRow: wide, rowsPerImage: h }, [w, rows, 1]); this.sent += rows * wide; j.row += rows;
      if (j.row >= h) { j.row = 0; if (--j.level < 0) { this.waiting.shift(); j.done?.(); } }
    }
    return this.sent;
  }
}
