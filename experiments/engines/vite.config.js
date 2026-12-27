import { resolve } from 'node:path';
import { readdirSync } from 'node:fs';
const input = Object.fromEntries(readdirSync('.').filter((f) => f.endsWith('.html')).map((f) => [f.slice(0, -5), resolve(f)]));
export default { base: './', resolve: { alias: process.env.PCDBG ? { playcanvas: resolve('node_modules/playcanvas/build/playcanvas.dbg.mjs') } : {} }, build: { target: 'esnext', outDir: '/tmp/hkp-try/site/trial', emptyOutDir: true, minify: process.env.MIN !== '0', sourcemap: process.env.MIN === '0', rolldownOptions: { input } } };
