import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

// ONLY=open OUT=folder builds one page alone, without the data; otherwise every page goes to the folder that the tests look at
const only = process.env.ONLY, input = Object.fromEntries(readdirSync('.').filter((f) => f.endsWith('.html') && (!only || f === `${only}.html`)).map((f) => [f.slice(0, -5), resolve(f)]));
export default { base: './', publicDir: only ? false : 'public', resolve: { alias: process.env.PCDBG ? { playcanvas: resolve('node_modules/playcanvas/build/playcanvas.dbg.mjs') } : {} }, build: { target: 'esnext', outDir: process.env.OUT ?? '/tmp/hkp-try/site/trial', emptyOutDir: true, minify: process.env.MIN !== '0', sourcemap: process.env.MIN === '0', rolldownOptions: { input } } };
