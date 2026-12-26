import { existsSync } from 'node:fs';
import type { Plugin } from 'vite';
import { files, page } from './files.ts';
import { inSite } from './source.ts';

const KINDS: Readonly<Record<string, string>> = {
  css: 'text/css',
  js: 'text/javascript',
  json: 'application/json',
  html: 'text/html',
};

/**
 * The older site beside whatever Vite builds. Its files are put together from `src/legacy` and `content`, and Vite does nothing
 * to them: the tags that ask for them say `vite-ignore`.
 */
export const olderSite = (): Plugin => ({
  name: 'older-site',

  // for `npm run dev` a file is put together again each time it is asked for, so a change is there on the next reload
  configureServer: ({ middlewares }) => {
    middlewares.use((request, response, next) => {
      const path = (request.url ?? '/').replace(/[?#].*/, '');
      const make = files[path.slice(1)];
      if (make) {
        response.setHeader('Content-Type', `${KINDS[path.split('.').at(-1)!]}; charset=utf-8`);
        response.setHeader('Cache-Control', 'no-store');
        response.end(make());
        return;
      }
      // a folder in static/ with a page of its own, such as the prototype
      if (path !== '/' && path.endsWith('/') && existsSync(inSite(`static${path}index.html`)))
        request.url = `${path}index.html`;
      next();
    });
  },

  generateBundle() {
    for (const [fileName, make] of Object.entries(files))
      this.emitFile({ type: 'asset', fileName, source: make() });
  },

  transformIndexHtml: {
    order: 'post',
    // Vite takes `vite-ignore` out of a tag and leaves the space that was before it
    handler: (html) => page(html.replaceAll(' >', '>')),
  },
});
