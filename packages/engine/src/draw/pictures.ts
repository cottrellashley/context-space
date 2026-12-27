/** The pictures of a form on the graphics chip: those that come from a file, and those that are filled there. */
import type { Form, Record as Thing } from '@hkp/contract';
import type { Tray } from './part.ts';
import type { Files } from './shape.ts';
import { SHAPES, shapeOf } from './words.ts';

export interface PictureOnChip {
  readonly name: string;
  /** Two for a picture that is filled in several rounds, which end in the first. */
  readonly all: readonly GPUTexture[];
  readonly view: GPUTextureViewDescriptor;
}

/** The file that a form means, or the one that the record names for it. */
export const fileOf = (
  ref: { readonly file?: string; readonly from?: string },
  named: Thing['files'],
): string => {
  const file = ref.file ?? named?.[ref.from ?? ''];
  if (!file) throw new Error(`The record does not say which file holds ${ref.from}.`);
  return file;
};

export const picturesOnChip = (
  { device }: Tray,
  form: Form,
  files: Files,
  named: Thing['files'],
): Promise<readonly PictureOnChip[]> =>
  Promise.all(
    Object.entries(form.pictures ?? {}).map(async ([name, p]) => {
      if (p.keys) throw new Error(`The engine cannot blend the picture ${name} between dates yet.`);
      if (!p.size) throw new Error(`The picture ${name} does not say how large it is.`);
      const shape = shapeOf(p);
      const [width, height, deep = 1] = p.size;
      const made = 'step' in p;
      const { TEXTURE_BINDING, COPY_DST, STORAGE_BINDING } = GPUTextureUsage;
      const texture = () =>
        device.createTexture({
          ...{ label: name, size: [width, height, deep], format: p.format as GPUTextureFormat },
          dimension: shape === 'solid' ? '3d' : '2d',
          usage: TEXTURE_BINDING | (made ? STORAGE_BINDING : COPY_DST),
        });
      const rounds = form.steps?.find((s) => s.fills === name)?.rounds ?? 1;
      const all = rounds > 1 ? [texture(), texture()] : [texture()];
      if (!made) {
        const bytes = await files(fileOf(p, named));
        const layout = { bytesPerRow: bytes.byteLength / height / deep, rowsPerImage: height };
        device.queue.writeTexture({ texture: all[0]! }, bytes, layout, [width, height, deep]);
      }
      return { name, all, view: { dimension: SHAPES[shape].view } };
    }),
  );
