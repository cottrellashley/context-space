/** Lets Node read a file as text where a name ends in `?raw`, as Vite does. Import it before anything that needs it. */
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const RAW = '?raw';
registerHooks({
  resolve(name, context, next) {
    if (!name.endsWith(RAW)) return next(name, context);
    const { url } = next(name.slice(0, -RAW.length), context);
    return { url: `${url}${RAW}`, format: 'module', shortCircuit: true };
  },
  load(url, context, next) {
    if (!url.endsWith(RAW)) return next(url, context);
    const text = readFileSync(new URL(url.slice(0, -RAW.length)), 'utf8');
    return { format: 'module', source: `export default ${JSON.stringify(text)};`, shortCircuit: true };
  },
});
