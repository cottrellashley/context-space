/** The graphics chip of the computer that someone sits at. */

/** Said to a person when Omnia cannot draw, with what they can do about it. */
export class Trouble extends Error {}

/** What a browser calls itself is a poor guide to what it can do. It is only used to give advice. */
const advice = (): string => {
  const { userAgent: us } = navigator;
  const mac = /Macintosh/.test(us);
  if (/Firefox\//.test(us))
    return mac
      ? 'Firefox has it on Macs with an Apple chip, from version 145 on. On this Mac, please open Omnia in Chrome.'
      : 'Please bring Firefox up to date, or open Omnia in Chrome or Edge.';
  if (/Safari\//.test(us) && !/Chrome\/|Chromium\//.test(us))
    return 'Safari has it from macOS 26 on. On this Mac, please open Omnia in Chrome.';
  return 'Please open Omnia in a current Chrome or Edge on a computer.';
};

export interface Chip {
  readonly device: GPUDevice;
  /** The format that this screen likes best. */
  readonly format: GPUTextureFormat;
  readonly name: string;
}

export const openChip = async (): Promise<Chip> => {
  if (!navigator.gpu)
    throw new Trouble(`Omnia draws with WebGPU, and this browser does not have it. ${advice()}`);
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter)
    throw new Trouble(
      'This browser may not use the graphics chip of this computer. Look in its settings for "graphics acceleration" and turn it on. If it is on already, the chip or its driver is too old.',
    );
  const wanted = [
    'timestamp-query',
    'float32-filterable',
    'texture-compression-bc',
    'texture-compression-astc',
  ];
  const { limits } = adapter;
  const device = await adapter.requestDevice({
    requiredFeatures: wanted.filter((f) => adapter.features.has(f)) as GPUFeatureName[],
    requiredLimits: {
      maxBufferSize: limits.maxBufferSize,
      maxStorageBufferBindingSize: limits.maxStorageBufferBindingSize,
    },
  });
  const { vendor, architecture, description } = adapter.info;
  return {
    device,
    format: navigator.gpu.getPreferredCanvasFormat(),
    name: description || [vendor, architecture].filter(Boolean).join(' ') || 'a graphics chip',
  };
};
