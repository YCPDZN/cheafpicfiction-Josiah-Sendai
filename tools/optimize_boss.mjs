// Slims a Tripo boss GLB down for the game: weld, simplify to ~40k triangles across UV seams
// (meshopt "Permissive", UVs and normals weighted), JPEG textures at 1024/512. Needs, once:
//   npm install --no-save @gltf-transform/core@4 @gltf-transform/functions@4 meshoptimizer sharp
// Usage: node tools/optimize_boss.mjs in.glb out.glb [targetTris]
import {NodeIO} from '@gltf-transform/core';
import {weld, prune, dedup, textureCompress} from '@gltf-transform/functions';
import {MeshoptSimplifier as S} from 'meshoptimizer';
import sharp from 'sharp';

const [, , src, dst, tgt = '40000'] = process.argv;
const io = new NodeIO();
const doc = await io.read(src);
await S.ready;
await doc.transform(weld());
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
const I0 = prim.getIndices().getArray(), tris0 = I0.length / 3;
const P = prim.getAttribute('POSITION').getArray(), N = prim.getAttribute('NORMAL').getArray(), UV = prim.getAttribute('TEXCOORD_0').getArray();
const n = P.length / 3;
const attr = new Float32Array(n * 5);
for (let i = 0; i < n; i++) { attr.set([UV[i * 2], UV[i * 2 + 1], N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], i * 5); }
const [I1, err] = S.simplifyWithAttributes(new Uint32Array(I0), new Float32Array(P), 3, attr, 5, [1.5, 1.5, 0.3, 0.3, 0.3], null,
  Math.floor(Number(tgt)) * 3, 0.05, ['Permissive', 'Prune']);
const [remap, m] = S.compactMesh(I1);
const pick = (arr, k) => { const out = new Float32Array(m * k); for (let i = 0; i < n; i++) { const r = remap[i]; if (r !== 0xffffffff) for (let c = 0; c < k; c++) out[r * k + c] = arr[i * k + c]; } return out; };
prim.getAttribute('POSITION').setArray(pick(P, 3));
prim.getAttribute('NORMAL').setArray(pick(N, 3));
prim.getAttribute('TEXCOORD_0').setArray(pick(UV, 2));
prim.getIndices().setArray(I1);
await doc.transform(
  textureCompress({encoder: sharp, targetFormat: 'jpeg', quality: 82, resize: [1024, 1024], slots: /^(baseColor|normal)/}),
  textureCompress({encoder: sharp, targetFormat: 'jpeg', quality: 80, resize: [512, 512], slots: /^metallicRoughness/}),
  prune(), dedup());
await io.write(dst, doc);
console.log(src.split('/').pop(), 'tris', tris0, '->', I1.length / 3, 'verts', m, 'err', err.toFixed(4));
