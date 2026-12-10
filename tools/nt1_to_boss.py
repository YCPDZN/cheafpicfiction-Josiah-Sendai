# Converts the NOSTRA TACTICS I Prime Secretary (a rigid-part figure, 69 meshes, no skin) into the boss
# format demonModels.js expects: one skinned mesh, one material (each part's colour baked into COLOR_0),
# Josiah's 19-bone layout with identity rest rotations, normalised to height 1, and the joints/eyes extras.
import json, struct, sys
import numpy as np
src, dst = sys.argv[1], sys.argv[2]
b = open(src, 'rb').read(); L = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + L])
o2 = 20 + L; BL = struct.unpack('<I', b[o2:o2 + 4])[0]; BIN = b[o2 + 8:o2 + 8 + BL]
CT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', dt.itemsize * n)
    if st == dt.itemsize * n: return np.frombuffer(BIN, dt, a['count'] * n, off).reshape(a['count'], n).astype(np.float64 if dt == np.float32 else np.int64)
    raw = np.frombuffer(BIN, np.uint8, st * (a['count'] - 1) + dt.itemsize * n, off)
    return np.stack([np.frombuffer(raw[k * st:k * st + dt.itemsize * n].tobytes(), dt) for k in range(a['count'])]).astype(float)
def local(n):
    M = np.eye(4)
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    t = n.get('translation', [0, 0, 0]); r = n.get('rotation', [0, 0, 0, 1]); s = n.get('scale', [1, 1, 1])
    x, y, z, w = r
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M[:3, :3] = R * np.array(s); M[:3, 3] = t; return M
nodes = j['nodes']; root = j['scenes'][j.get('scene', 0)]['nodes'][0]
parts = []  # (node index, world matrix, group tag)
def walk(i, P, tag):
    n = nodes[i]; W = P @ local(n); nm = n.get('name') or ''
    if nm in ('LeftArm', 'RightArm', 'LeftLeg', 'RightLeg', 'Head'): tag = nm
    if 'mesh' in n: parts.append((i, W, tag))
    for c in n.get('children', []): walk(c, W, tag)
walk(root, np.eye(4), 'Torso')
# gather geometry in world space
Ps, Ns, Cs, Fs, tags, ids = [], [], [], [], [], []; base = 0
for i, W, tag in parts:
    for p in j['meshes'][nodes[i]['mesh']]['primitives']:
        P = acc(p['attributes']['POSITION']); N = acc(p['attributes']['NORMAL']); I = acc(p['indices']).ravel()
        Pw = (W[:3, :3] @ P.T).T + W[:3, 3]; Nw = (np.linalg.inv(W[:3, :3]).T @ N.T).T; Nw /= np.linalg.norm(Nw, axis=1, keepdims=True) + 1e-12
        F = I.reshape(-1, 3)
        if np.linalg.det(W[:3, :3]) < 0: F = F[:, ::-1]
        col = j['materials'][p['material']]['pbrMetallicRoughness']['baseColorFactor'][:3]
        Ps.append(Pw); Ns.append(Nw); Cs.append(np.tile(col, (len(P), 1))); Fs.append(F + base); tags += [tag] * len(P); ids += [i] * len(P); base += len(P)
P = np.vstack(Ps); N = np.vstack(Ns); C = np.vstack(Cs); F = np.vstack(Fs); tags = np.array(tags); ids = np.array(ids)
y0, y1 = P[:, 1].min(), P[:, 1].max(); H = y1 - y0
P = (P - [0, y0, 0]) / H
print('parts', len(parts), 'verts', len(P), 'tris', len(F), 'height', round(H, 3))
def bb(m): return P[m].min(0), P[m].max(0)
# joints from the parts' geometry
J = {}
torso = tags == 'Torso'; head = tags == 'Head'
NECK = 18  # the neck cylinder, under Head
neck = ids == NECK
hm, hM = bb(head & ~neck); nm_, nM = bb(neck)
legL = tags == 'LeftLeg'; lm, lM = bb(legL)
foot = np.isin(ids, [68, 72])
fm, fM = bb(legL & foot)
J['hips'] = np.array([0, lM[1] + 0.005, 0])
cm, cM = bb(torso & np.isin(ids, [0]))
J['spine'] = np.array([0, J['hips'][1] + (cm[1] + 0.25 * (cM[1] - cm[1]) - J['hips'][1]) * 0.5, 0])
J['chest'] = np.array([0, cm[1] + 0.45 * (cM[1] - cm[1]), 0])
J['neck'] = np.array([0, nm_[1] + 0.2 * (nM[1] - nm_[1]), (nm_[2] + nM[2]) / 2])
J['head'] = np.array([0, nM[1] - 0.01, (hm[2] + hM[2]) / 2 * 0.3])
# the trunk: legs end at ~0.33 and the chin is at ~0.70 (the figure's head is a third of its height)
J['hips'] = np.array([0, 0.34, 0]); J['spine'] = np.array([0, 0.42, 0]); J['chest'] = np.array([0, 0.52, 0])
J['neck'] = np.array([0, 0.66, 0]); J['head'] = np.array([0, 0.71, 0])
J['top'] = np.array([0, 1.0, J['head'][2]])
for s, tg, lg in (('L', 'LeftArm', 'LeftLeg'), ('R', 'RightArm', 'RightLeg')):
    arm = tags == tg; am, aM = bb(arm & (ids != 0)); sx = 1 if s == 'R' else -1
    upper = arm & np.isin(ids, [2, 10]); um, uM = bb(upper)
    hand = arm & np.isin(ids, [3, 11, 5, 6, 7, 8, 13, 14, 15, 16])
    hdm, hdM = bb(hand)
    xc = (um[0] + uM[0]) / 2; zc = (um[2] + uM[2]) / 2
    shy = uM[1] - 0.06 * (uM[1] - um[1])
    wry = um[1] + 0.05 * (uM[1] - um[1])
    J['sh' + s] = np.array([xc, shy, zc]); J['clav' + s] = np.array([sx * 0.03, shy - 0.005, zc])
    J['el' + s] = np.array([xc, (shy + wry) / 2, zc]); J['wr' + s] = np.array([(hdm[0] + hdM[0]) / 2, wry, zc])
    J['end' + s] = np.array([(hdm[0] + hdM[0]) / 2, hdm[1], (hdm[2] + hdM[2]) / 2])
    leg = tags == lg; gm, gM = bb(leg & ~foot); ftm, ftM = bb(leg & foot); x = (gm[0] + gM[0]) / 2
    J['hip' + s] = np.array([x, gM[1] - 0.02, 0]); J['an' + s] = np.array([x, ftM[1] - 0.005, 0])
    J['kn' + s] = np.array([x, (J['hip' + s][1] + J['an' + s][1]) / 2, 0]); J['toe' + s] = np.array([x, ftm[1] + 0.005, ftM[2] - 0.01])
BONES = [('Hips', None, 'hips'), ('Spine', 'Hips', 'spine'), ('Chest', 'Spine', 'chest'), ('Neck', 'Chest', 'neck'), ('Head', 'Neck', 'head')]
for s in 'LR':
    BONES += [(f'Clav_{s}', 'Chest', 'clav' + s), (f'UpperArm_{s}', f'Clav_{s}', 'sh' + s), (f'ForeArm_{s}', f'UpperArm_{s}', 'el' + s), (f'Hand_{s}', f'ForeArm_{s}', 'wr' + s),
              (f'UpLeg_{s}', 'Hips', 'hip' + s), (f'Leg_{s}', f'UpLeg_{s}', 'kn' + s), (f'Foot_{s}', f'Leg_{s}', 'an' + s)]
BI = {bn[0]: i for i, bn in enumerate(BONES)}; NB = len(BONES)
# skin weights: rigid by part, with soft splits along the arm (elbow), leg (knee) and trunk (hips/spine/chest)
W = np.zeros((len(P), NB)); y = P[:, 1]
def ss(a, b_, v): t = np.clip((v - a) / (b_ - a), 0, 1); return t * t * (3 - 2 * t)
W[head & ~neck, BI['Head']] = 1
k = ss(J['neck'][1], J['head'][1] + 0.01, y); W[neck, BI['Neck']] = 1 - k[neck]; W[neck, BI['Head']] = k[neck]
for s, tg, lg in (('L', 'LeftArm', 'LeftLeg'), ('R', 'RightArm', 'RightLeg')):
    arm = tags == tg; hand = arm & np.isin(ids, [3, 11, 5, 6, 7, 8, 13, 14, 15, 16]); rest = arm & ~hand
    e = J['el' + s][1]; k = ss(e - 0.02, e + 0.02, y)
    W[rest, BI['UpperArm_' + s]] = k[rest]; W[rest, BI['ForeArm_' + s]] = 1 - k[rest]
    W[hand, BI['Hand_' + s]] = 1
    leg = tags == lg; ft = leg & foot; rl = leg & ~ft
    kn = J['kn' + s][1]; k = ss(kn - 0.02, kn + 0.02, y)
    W[rl, BI['UpLeg_' + s]] = k[rl]; W[rl, BI['Leg_' + s]] = 1 - k[rl]; W[ft, BI['Foot_' + s]] = 1
t_ = torso
a = ss(J['hips'][1] - 0.01, J['spine'][1] + 0.01, y); c = ss(J['spine'][1] + 0.02, J['chest'][1], y)
W[t_, BI['Hips']] = (1 - a[t_]); W[t_, BI['Spine']] = a[t_] * (1 - c[t_]); W[t_, BI['Chest']] = a[t_] * c[t_]
assert (W.sum(1) > 0.99).all(), (W.sum(1) < 0.99).sum()
# keep the 4 biggest weights
order = np.argsort(-W, 1)[:, :4]; JW = np.take_along_axis(W, order, 1); JW /= JW.sum(1, keepdims=True)
# eyes: the white of each eye, on the face
eyes = []
for nid in (33, 40):
    m = ids == nid
    if m.any(): c_ = (P[m].min(0) + P[m].max(0)) / 2; eyes.append([round(float(c_[0]), 4), round(float(c_[1]), 4), round(float(P[m][:, 2].max()), 4)])
print('eyes', eyes)
# ---- write
chunks, views, accs = [], [], []
def addview(arr, target=None):
    data = arr.tobytes(); pad = (-len(data)) % 4; off = sum(len(c) for c in chunks); chunks.append(data + b'\0' * pad)
    v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
    if target: v['target'] = target
    views.append(v); return len(views) - 1
def addacc(arr, ctype, typ, target=None, norm=False, mm=False):
    a_ = {'bufferView': addview(arr, target), 'componentType': ctype, 'count': len(arr), 'type': typ}
    if norm: a_['normalized'] = True
    if mm: a_['min'] = arr.min(0).tolist(); a_['max'] = arr.max(0).tolist()
    accs.append(a_); return len(accs) - 1
aP = addacc(P.astype(np.float32), 5126, 'VEC3', 34962, mm=True); aN = addacc(N.astype(np.float32), 5126, 'VEC3', 34962)
aC = addacc(C.astype(np.float32), 5126, 'VEC3', 34962)
aJ = addacc(order.astype(np.uint8), 5121, 'VEC4', 34962); aW = addacc(JW.astype(np.float32), 5126, 'VEC4', 34962)
aI = addacc(F.astype(np.uint32).ravel(), 5125, 'SCALAR', 34963)
gn = [{'name': 'nt1_prime_secretary', 'mesh': 0, 'skin': 0}]; jn = []
for bn, par, key in BONES:
    t = J[key] - (J[BONES[BI[par]][2]] if par else 0); gn.append({'name': bn, 'translation': [float(v) for v in t]}); jn.append(len(gn) - 1)
for i, (bn, par, key) in enumerate(BONES):
    kids = [jn[k_] for k_, bb_ in enumerate(BONES) if bb_[1] == bn]
    if kids: gn[jn[i]]['children'] = kids
ibm = np.zeros((NB, 16), np.float32)
for i, (bn, par, key) in enumerate(BONES): M = np.eye(4); M[:3, 3] = -J[key]; ibm[i] = M.T.ravel()
aB = addacc(ibm, 5126, 'MAT4')
extras = {'joints': {k_: [round(float(c_), 4) for c_ in v] for k_, v in J.items()}, 'eyes': eyes, 'height': float(P[:, 1].max() - P[:, 1].min()), 'minY': float(P[:, 1].min())}
out = {'asset': {'version': '2.0', 'generator': 'Sendai nt1_to_boss.py (from NOSTRA TACTICS I)'}, 'scene': 0, 'scenes': [{'nodes': [0, jn[0]]}], 'nodes': gn,
       'meshes': [{'name': 'nt1_prime_secretary', 'primitives': [{'attributes': {'POSITION': aP, 'NORMAL': aN, 'COLOR_0': aC, 'JOINTS_0': aJ, 'WEIGHTS_0': aW}, 'indices': aI, 'material': 0, 'mode': 4}]}],
       'skins': [{'joints': jn, 'inverseBindMatrices': aB, 'skeleton': jn[0]}],
       'materials': [{'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 0.85}}],
       'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': sum(len(c_) for c_ in chunks)}], 'extras': extras}
binb = b''.join(chunks); js = json.dumps(out, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + binb
open(dst, 'wb').write(glb); np.save(dst + '.dbg.npy', {'P': P, 'F': F, 'C': C, 'W': W, 'J': J, 'BONES': BONES}, allow_pickle=True)
print('->', dst, len(glb), 'bytes'); print({k_: [round(float(c_), 3) for c_ in v] for k_, v in J.items()})
