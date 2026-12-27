// what is inside a model file: node glb-look.mjs file.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder } from 'meshoptimizer';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder });
for (const f of process.argv.slice(2)) {
  const doc = await io.read(f), root = doc.getRoot(); let tris = 0, all = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; const parts = [];
  for (const s of root.listScenes()) s.traverse((n) => {
    const m = n.getMesh(); if (!m) return; const M = n.getWorldMatrix(); for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION').getArray(), t = (p.getIndices()?.getCount() ?? a.length / 3) / 3; tris += t; const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < a.length; i += 3) for (let k = 0; k < 3; k++) { const v = M[k] * a[i] + M[4 + k] * a[i + 1] + M[8 + k] * a[i + 2] + M[12 + k]; b[k] = Math.min(b[k], v); b[k + 3] = Math.max(b[k + 3], v); all[k] = Math.min(all[k], v); all[k + 3] = Math.max(all[k + 3], v); } const mat = p.getMaterial(); parts.push(`${n.getName().slice(0, 24)} ${t} tris, ${mat?.getName()} colour ${mat?.getBaseColorFactor().map((v) => v.toFixed(2))} map ${mat?.getBaseColorTexture()?.getSize()} [${b.map((v) => v.toFixed(2))}]`); }
  });
  console.log(f, 'triangles', tris, 'box', all.map((v) => v.toFixed(3)).join(' '), 'extensions', root.listExtensionsUsed().map((e) => e.extensionName).join(' ')); for (const p of parts.slice(0, 14)) console.log('   ', p); if (parts.length > 14) console.log('   ', parts.length, 'parts in all');
}
