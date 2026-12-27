// A picture of what a Three.js renderer draws, by way of a target of its own.
import * as THREE from 'three/webgpu';
export async function shoot(renderer, draw, W, H) {
  const t = new THREE.RenderTarget(W, H, { type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace, samples: 4 });
  renderer.setRenderTarget(t); draw(); 
  const px = await renderer.readRenderTargetPixelsAsync(t, 0, 0, W, H); renderer.setRenderTarget(null);
  return paint(px, W, H, px.length / (W * H * 4) > 1 ? px.length / H : W * 4);
}
export function paint(px, W, H, row = W * 4, bgra = false) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * row + i * 4, b = (j * W + i) * 4; im.data[b] = px[a + (bgra ? 2 : 0)]; im.data[b + 1] = px[a + 1]; im.data[b + 2] = px[a + (bgra ? 0 : 2)]; im.data[b + 3] = 255; }
  x.putImageData(im, 0, 0); return c.toDataURL('image/png');
}
