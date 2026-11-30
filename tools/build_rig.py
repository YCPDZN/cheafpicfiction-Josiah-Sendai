# Builds a skinned, rigged GLB of Josiah from the rigid-parts model.
import json, struct, sys, numpy as np
src, dst = sys.argv[1], sys.argv[2]
d = open(src, 'rb').read()
L = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20+L]); B = d[20+L+8:]
CT = {5126: ('f', 4), 5123: ('H', 2), 5125: ('I', 4), 5121: ('B', 1)}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; t, s = CT[a['componentType']]; n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', s * n)
    dt = {'f': '<f4', 'H': '<u2', 'I': '<u4', 'B': 'u1'}[t]
    if stride == s * n: return np.frombuffer(B, dtype=dt, count=a['count'] * n, offset=off).reshape(a['count'], n).astype(np.float64 if t == 'f' else np.int64)
    return np.array([np.frombuffer(B, dtype=dt, count=n, offset=off + k * stride) for k in range(a['count'])])
def qmat(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def nm(n):
    M = np.eye(4); M[:3, :3] = qmat(n.get('rotation', [0, 0, 0, 1])) * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0]); return M

# ---- skeleton (model space rest positions; L = -x side, matching the model's "Left arm") ----
BONES = [
    ('Hips', None, (0, 0.92, 0)), ('Spine', 'Hips', (0, 1.08, 0)), ('Chest', 'Spine', (0, 1.32, 0)),
    ('Neck', 'Chest', (0, 1.62, 0)), ('Head', 'Neck', (0, 1.84, 0)),
]
for s, sx in (('L', -1), ('R', 1)):
    BONES += [(f'Shoulder_{s}', 'Chest', (0.12*sx, 1.44, 0)), (f'UpperArm_{s}', f'Shoulder_{s}', (0.3*sx, 1.46, 0)),
              (f'ForeArm_{s}', f'UpperArm_{s}', (0.3*sx, 1.19, 0)), (f'Hand_{s}', f'ForeArm_{s}', (0.3*sx, 0.88, 0)),
              (f'UpLeg_{s}', 'Hips', (0.135*sx, 0.82, 0)), (f'Leg_{s}', f'UpLeg_{s}', (0.135*sx, 0.44, 0)), (f'Foot_{s}', f'Leg_{s}', (0.135*sx, 0.16, 0))]
BI = {b[0]: i for i, b in enumerate(BONES)}
def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---- gather geometry per material, baked to model space, with weights ----
groups = {}
def walk(i, M, part=None, partM=None):
    n = j['nodes'][i]; M2 = M @ nm(n); name = n.get('name') or ''
    if name in ('Left arm', 'Right arm', 'Left leg', 'Right leg', 'Head', 'Torso'): part, partM = name, M2
    if 'mesh' in n:
        for p in j['meshes'][n['mesh']]['primitives']:
            P = acc(p['attributes']['POSITION']); N = acc(p['attributes']['NORMAL']); UV = acc(p['attributes']['TEXCOORD_0']); I = acc(p['indices']).ravel()
            W = (M2 @ np.c_[P, np.ones(len(P))].T).T[:, :3]
            NM = np.linalg.inv(M2[:3, :3]).T; WN = (NM @ N.T).T; WN /= np.linalg.norm(WN, axis=1, keepdims=True) + 1e-12
            if np.linalg.det(M2[:3, :3]) < 0: I = I.reshape(-1, 3)[:, ::-1].ravel()
            loc = (np.linalg.inv(partM) @ np.c_[W, np.ones(len(W))].T).T[:, :3] if partM is not None else W
            J = np.zeros((len(W), 4), int); Wt = np.zeros((len(W), 4))
            for k in range(len(W)):
                ws = {}
                y = W[k, 1]; ly = loc[k, 1]
                if part in ('Left arm', 'Right arm'):
                    s = 'L' if part == 'Left arm' else 'R'
                    e = sstep(-0.20, -0.34, ly); wr = sstep(-0.545, -0.615, ly)
                    ws[f'UpperArm_{s}'] = 1 - e; ws[f'ForeArm_{s}'] = e * (1 - wr); ws[f'Hand_{s}'] = wr
                elif part in ('Left leg', 'Right leg'):
                    s = 'L' if part == 'Left leg' else 'R'
                    top = sstep(0.02, -0.08, ly); kn = sstep(-0.31, -0.45, ly); an = sstep(-0.6, -0.68, ly)
                    ws['Hips'] = 1 - top; ws[f'UpLeg_{s}'] = top * (1 - kn); ws[f'Leg_{s}'] = kn * (1 - an); ws[f'Foot_{s}'] = an
                elif part == 'Head':
                    h = sstep(1.70, 1.86, y); ws['Neck'] = 1 - h; ws['Head'] = h
                else:  # torso
                    a = sstep(0.98, 1.14, y); b = sstep(1.26, 1.42, y)
                    ws['Hips'] = 1 - a; ws['Spine'] = a * (1 - b); ws['Chest'] = b
                    x = W[k, 0]
                    if y > 1.3 and abs(x) > 0.2:
                        sh = sstep(0.2, 0.34, abs(x)) * sstep(1.3, 1.42, y) * 0.6; side = 'L' if x < 0 else 'R'
                        for kk in list(ws): ws[kk] *= (1 - sh)
                        ws[f'Shoulder_{side}'] = sh
                items = sorted([(v, kk) for kk, v in ws.items() if v > 1e-4], reverse=True)[:4]
                tot = sum(v for v, _ in items)
                for m, (v, kk) in enumerate(items): J[k, m] = BI[kk]; Wt[k, m] = v / tot
            g = groups.setdefault(p.get('material'), {'P': [], 'N': [], 'UV': [], 'I': [], 'J': [], 'W': [], 'n': 0})
            g['I'].append(I + g['n']); g['n'] += len(W)
            g['P'].append(W); g['N'].append(WN); g['UV'].append(UV); g['J'].append(J); g['W'].append(Wt)
    for c in n.get('children', []): walk(c, M2, part, partM)
for r in j['scenes'][0]['nodes']: walk(r, np.eye(4))

# ---- write GLB ----
buf = bytearray(); views = []; accs = []
def add_view(data, target=None):
    while len(buf) % 4: buf.append(0)
    v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(data)}
    if target: v['target'] = target
    buf.extend(data); views.append(v); return len(views) - 1
def add_acc(arr, ctype, typ, target=None, minmax=False, normalized=False):
    dt = {5126: '<f4', 5121: 'u1', 5123: '<u2', 5125: '<u4'}[ctype]
    a = np.ascontiguousarray(arr.astype(dt)); vi = add_view(a.tobytes(), target)
    o = {'bufferView': vi, 'componentType': ctype, 'count': len(arr) if arr.ndim > 1 else arr.size, 'type': typ}
    if minmax: o['min'] = a.min(0).tolist(); o['max'] = a.max(0).tolist()
    accs.append(o); return len(accs) - 1
prims = []
for mat, g in sorted(groups.items(), key=lambda x: (x[0] is None, x[0])):
    P = np.vstack(g['P']); N = np.vstack(g['N']); UV = np.vstack(g['UV']); I = np.concatenate(g['I']); J = np.vstack(g['J']); W = np.vstack(g['W'])
    attrs = {'POSITION': add_acc(P, 5126, 'VEC3', 34962, True), 'NORMAL': add_acc(N, 5126, 'VEC3', 34962), 'TEXCOORD_0': add_acc(UV, 5126, 'VEC2', 34962),
             'JOINTS_0': add_acc(J, 5121, 'VEC4', 34962), 'WEIGHTS_0': add_acc(W, 5126, 'VEC4', 34962)}
    ia = add_acc(I, 5123 if P.shape[0] < 65536 else 5125, 'SCALAR', 34963)
    pr = {'attributes': attrs, 'indices': ia, 'mode': 4}
    if mat is not None: pr['material'] = mat
    prims.append(pr)
# images
images = []
for im in j['images']:
    bv = j['bufferViews'][im['bufferView']]; o = bv.get('byteOffset', 0)
    images.append({'mimeType': im['mimeType'], 'bufferView': add_view(B[o:o + bv['byteLength']])})
# nodes: 0 root, 1 mesh, 2.. bones
nodes = [{'name': 'Josiah_Richards', 'children': [1, 2]}, {'name': 'Josiah_mesh', 'mesh': 0, 'skin': 0}]
bone_node = {}
for i, (name, par, pos) in enumerate(BONES): bone_node[name] = 2 + i
for name, par, pos in BONES:
    pp = np.array(dict((b[0], b[2]) for b in BONES)[par]) if par else np.zeros(3)
    nodes.append({'name': name, 'translation': (np.array(pos) - pp).tolist()})
for name, par, pos in BONES:
    if par: nodes[bone_node[par]].setdefault('children', []).append(bone_node[name])
ibm = np.array([np.linalg.inv(np.block([[np.eye(3), np.array(pos).reshape(3, 1)], [np.zeros((1, 3)), np.ones((1, 1))]])).T.ravel() for _, _, pos in BONES])
ibm_acc = add_acc(ibm, 5126, 'MAT4')
out = {'asset': {'version': '2.0', 'generator': 'Sendai rig builder (Josiah, skinned)'}, 'scene': 0, 'scenes': [{'name': 'Josiah', 'nodes': [0]}],
       'nodes': nodes, 'meshes': [{'name': 'Josiah', 'primitives': prims}],
       'skins': [{'name': 'Josiah rig', 'joints': [bone_node[b[0]] for b in BONES], 'inverseBindMatrices': ibm_acc, 'skeleton': bone_node['Hips']}],
       'materials': j['materials'], 'textures': j['textures'], 'samplers': j['samplers'], 'images': images,
       'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': 0}]}
if 'extensionsUsed' in j: out['extensionsUsed'] = j['extensionsUsed']
while len(buf) % 4: buf.append(0)
out['buffers'][0]['byteLength'] = len(buf)
js = json.dumps(out, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf)
open(dst, 'wb').write(glb)
print('bones', len(BONES), 'prims', len(prims), 'verts', sum(accs[p['attributes']['POSITION']]['count'] for p in prims), 'bytes', len(glb))
