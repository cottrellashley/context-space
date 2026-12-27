import { createReadStream, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const site = fileURLToPath(new URL('../../public', import.meta.url));
/** The battles and cities lie beside the built page on the site, so while working on it they are served from there. */
const atlases: Plugin = {
  name: 'atlases',
  configureServer(server) {
    server.middlewares.use('/atlas', (req, res, next) => {
      const path = new URL(req.url ?? '/', 'http://localhost').pathname;
      const file = `${site}/atlas${path}`;
      if (path.includes('..') || path.endsWith('/') || !existsSync(file)) return next();
      if (path.endsWith('.json')) res.setHeader('Content-Type', 'application/json');
      createReadStream(file).pipe(res);
    });
  },
};

export default defineConfig({
  base: '/universe/',
  plugins: [atlases],
  worker: { format: 'es' },
  build: { target: 'es2022', outDir: '../../public/universe', emptyOutDir: true },
});
