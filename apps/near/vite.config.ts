import { cpSync, createReadStream, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const BLOCK = join(import.meta.dirname, '../../.cache/data/block');

/** Gives out the compiled data, in parts as a real server does. */
const data = (): Plugin => ({
  name: 'block',
  configureServer(server) {
    server.middlewares.use('/block', (ask, answer, next) => {
      const file = join(BLOCK, new URL(ask.url ?? '/', 'http://here').pathname);
      if (!file.startsWith(BLOCK) || !existsSync(file)) return next();
      const { size } = statSync(file);
      const part = /^bytes=(\d+)-(\d+)$/.exec(ask.headers.range ?? '');
      const [start, end] = part ? [Number(part[1]), Math.min(size - 1, Number(part[2]))] : [0, size - 1];
      answer.writeHead(part ? 206 : 200, {
        'Content-Length': end - start + 1,
        ...(part && { 'Content-Range': `bytes ${start}-${end}/${size}` }),
      });
      createReadStream(file, { start, end }).pipe(answer);
    });
  },
  writeBundle({ dir }) {
    cpSync(BLOCK, join(dir!, 'block'), { recursive: true });
  },
});

export default defineConfig({
  root: import.meta.dirname,
  plugins: [data()],
  build: { target: 'esnext', outDir: '../../.cache/near', emptyOutDir: true },
  server: { fs: { allow: ['../..'] } },
});
