import { createReadStream, existsSync, readdirSync, readFileSync } from 'node:fs';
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

const shores = fileURLToPath(new URL('../../packages/nature/src/data/coasts', import.meta.url));
/** The fine shores are more than a thousand small files. They keep their names, so that no list of them has to be sent. */
const coasts: Plugin = {
  name: 'coasts',
  configureServer(server) {
    server.middlewares.use('/universe/coasts', (req, res, next) => {
      const name = new URL(req.url ?? '/', 'http://localhost').pathname.slice(1);
      if (!/^[\w-]+\.json$/.test(name) || !existsSync(`${shores}/${name}`)) return next();
      res.setHeader('Content-Type', 'application/json');
      createReadStream(`${shores}/${name}`).pipe(res);
    });
  },
  generateBundle() {
    for (const name of readdirSync(shores))
      this.emitFile({ type: 'asset', fileName: `coasts/${name}`, source: readFileSync(`${shores}/${name}`) });
  },
};

export default defineConfig({
  base: '/universe/',
  plugins: [atlases, coasts],
  worker: { format: 'es' },
  build: { target: 'es2022', outDir: '../../public/universe', emptyOutDir: true },
});
