import { block } from './grain.ts';
import { build, type Tile } from './tiles.ts';

self.addEventListener('message', (e: MessageEvent<Tile | 'block'>) => {
  const data = e.data === 'block' ? block() : build(e.data);
  postMessage(
    { key: e.data === 'block' ? 'block' : e.data.key, data },
    { transfer: [data.buffer as ArrayBuffer] },
  );
});
