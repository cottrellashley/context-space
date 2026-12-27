import type { Form } from '@hkp/contract';
import { compiled, type Making, type Ready } from './part.ts';
import type { PictureOnChip } from './pictures.ts';
import { shapeOf, stepOf } from './words.ts';

/** What fills one picture in one round. */
interface Round {
  readonly pipe: GPUComputePipeline;
  readonly own: GPUBindGroup;
  readonly into: GPUBindGroup;
  readonly size: readonly [number, number, number];
}

type Filling = readonly { readonly name: string; readonly rounds: readonly Round[] }[];

/**
 * Fills the pictures of a form on the chip. What is in them follows from the state of one thing, and they are filled again
 * only when that has changed.
 */
export class Steps {
  readonly #all: Filling;
  /** Whether a step reads the clock, and not only the state. */
  readonly #timely: boolean;
  #was = '';

  private constructor(form: Form, all: Filling) {
    this.#all = all;
    this.#timely = (form.steps ?? []).some((s) => /\bnow\./.test(s.shader));
  }

  /** `bind` gives the lists and pictures of the form, with something else in place of the picture that is filled. */
  static async make(
    { tray: { device, room, thing }, form, own }: Making,
    pictures: readonly PictureOnChip[],
    bind: (filling: string, last: GPUTexture) => GPUBindGroup,
  ): Promise<Steps> {
    const all = await Promise.all(
      (form.steps ?? []).map(async (step) => {
        const p = form.pictures?.[step.fills];
        if (!p) throw new Error(`The engine can only fill pictures yet, and ${step.fills} is not one.`);
        if (step.when !== 'state') throw new Error(`The engine cannot fill ${step.fills} ${step.when} yet.`);
        const solid = shapeOf(p) === 'solid';
        const [width, height, deep = 1] = p.size!;
        const dimension = solid ? '3d' : '2d';
        const out = device.createBindGroupLayout({
          entries: [
            {
              ...{ binding: 0, visibility: GPUShaderStage.COMPUTE },
              storageTexture: { format: p.format as GPUTextureFormat, viewDimension: dimension },
            },
          ],
        });
        const module = await compiled(device, stepOf(form, step));
        const layout = device.createPipelineLayout({ bindGroupLayouts: [room, thing, own, out] });
        const { all: t } = pictures.find((x) => x.name === step.fills)!;
        const laps = step.rounds ?? 1;
        const spare = device.createTexture({
          ...{ size: [1, 1, 1], dimension, format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING },
        });
        const rounds = Array.from({ length: laps }, async (_, k): Promise<Round> => {
          // the last round has to end in the first of the two
          const into = t[(laps - 1 - k) % t.length]!;
          return {
            pipe: await device.createComputePipelineAsync({
              layout,
              compute: { module, constants: { LAP: k } },
            }),
            own: bind(step.fills, t.length > 1 ? t[(laps - k) % 2]! : spare),
            into: device.createBindGroup({
              layout: out,
              entries: [{ binding: 0, resource: into.createView({ dimension }) }],
            }),
            size: [Math.ceil(width / 8), Math.ceil(height / 8), solid ? deep : 1],
          };
        });
        return { name: step.fills, rounds: await Promise.all(rounds) };
      }),
    );
    return new Steps(form, all);
  }

  run({ encoder, now, state, bind, timer }: Ready): void {
    const clock = this.#timely ? [now.pace, now.shutter, now.beat, now.stands, now.across] : [];
    const is = JSON.stringify([state, clock]);
    if (is === this.#was) return;
    this.#was = is;
    for (const { name, rounds } of this.#all) {
      const pass = encoder.beginComputePass(timer.pass(name) as GPUComputePassDescriptor);
      bind(pass);
      for (const { pipe, own, into, size } of rounds) {
        pass.setPipeline(pipe);
        pass.setBindGroup(2, own);
        pass.setBindGroup(3, into);
        pass.dispatchWorkgroups(...size);
      }
      pass.end();
    }
  }
}
