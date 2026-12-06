# Auto-rigs a boss GLB (one mesh, already decimated) with the same 19-bone layout as Josiah:
#   Hips -> Spine -> Chest -> Neck -> Head; Chest -> Clav -> UpperArm -> ForeArm -> Hand (each side);
#   Hips -> UpLeg -> Leg -> Foot (each side). _L is the -X side. Extra arms (Sukuna's) add Clav/UpperArm/ForeArm/Hand_<suf>.
# Joint positions come from BOSSES below (model space, as exported by Tripo: +Y up, facing +Z).
# Skin weights: arms by an inner-edge cut, legs by distance to the leg chain (robes fall back to Hips),
# the trunk by height, then rigid overrides (swords, banners) and a little smoothing over the surface.
# Also drops tiny floating fragments. Usage:
#   python3 tools/rig_boss.py <name> in.glb out.glb
import json, struct, sys
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

def mirror(a):  # +x arm/leg spec -> -x
    return {k: (-v[0],) + tuple(v[1:]) for k, v in a.items()}

BOSSES = {
  'tadai': dict(
    trunk=dict(hips=0.47, spine=0.56, chest=0.66, neck=0.78, head=0.84),
    armR=dict(clav=(0.04, 0.72), sh=(0.17, 0.71), el=(0.21, 0.56), wr=(0.215, 0.44), end=(0.22, 0.36)),
    legR=dict(hip=(0.08, 0.45), kn=(0.09, 0.25), an=(0.11, 0.07), toe=(0.12, 0.02, 0.09)),
    xin=[(0.33, 0.16), (0.5, 0.165), (0.62, 0.15), (0.72, 0.13), (0.8, 0.12)], gate=(0.33, 0.8), legR_=0.065, skirt=0.8,
    eyes=[(-0.04, 0.855), (0.04, 0.855)]),
  'kazai': dict(
    trunk=dict(hips=0.50, spine=0.58, chest=0.66, neck=0.75, head=0.80),
    armR=dict(clav=(0.04, 0.71), sh=(0.13, 0.70), el=(0.18, 0.56), wr=(0.20, 0.45), end=(0.21, 0.37)),
    legR=dict(hip=(0.06, 0.47), kn=(0.07, 0.28), an=(0.09, 0.08), toe=(0.1, 0.02, 0.08)),
    xin=[(0.34, 0.15), (0.5, 0.15), (0.62, 0.125), (0.72, 0.105), (0.76, 0.10)], gate=(0.34, 0.76), legR_=0.055, skirt=0.75,
    eyes=[(-0.028, 0.80), (0.028, 0.80)]),
  'the_prime_secretary': dict(
    trunk=dict(hips=0.50, spine=0.60, chest=0.72, neck=0.83, head=0.89),
    armR=dict(clav=(0.03, 0.80), sh=(0.13, 0.785), el=(0.15, 0.62), wr=(0.155, 0.495), end=(0.16, 0.40)),
    legR=dict(hip=(0.06, 0.48), kn=(0.065, 0.27), an=(0.07, 0.05), toe=(0.08, 0.01, 0.07)),
    xin=[(0.38, 0.115), (0.5, 0.12), (0.62, 0.118), (0.72, 0.115), (0.80, 0.11)], gate=(0.38, 0.82), legR_=0.06, skirt=1.0,
    eyes=[(-0.025, 0.905), (0.025, 0.905)]),
  'machibito': dict(
    trunk=dict(hips=0.27, spine=0.34, chest=0.42, neck=0.49, head=0.53),
    armR=dict(clav=(0.03, 0.45), sh=(0.12, 0.45), el=(0.20, 0.37), wr=(0.27, 0.31), end=(0.30, 0.30)),
    armL=dict(clav=(-0.03, 0.45), sh=(-0.12, 0.45), el=(-0.19, 0.34), wr=(-0.20, 0.25), end=(-0.21, 0.22)),
    legR=dict(hip=(0.07, 0.24), kn=(0.14, 0.10), an=(0.17, 0.03), toe=(0.18, 0.005, 0.07)),
    legL=dict(hip=(-0.07, 0.24), kn=(-0.12, 0.10), an=(-0.14, 0.03), toe=(-0.15, 0.005, 0.07)),
    xin=[(0.19, 0.155), (0.3, 0.14), (0.4, 0.13), (0.47, 0.12)], gate=(0.19, 0.5), legR_=0.05, skirt=0.8,
    rigid=[('Hand_R', (0.24, 0.245, 0.10), (0.51, 0.565, 0.395), 0.045),   # right sword, raised forward
           ('Hand_L', (-0.19, 0.21, -0.085), (-0.51, 0.118, 0.14), 0.04)],    # left sword, low and back
    gateR=(0.27, 0.5),
    back=(-0.13, 0.36),   # z below this: banners (Chest) above y, scabbards (Hips) below
    eyes=[(-0.03, 0.545), (0.03, 0.545)]),
  'sukuna': dict(   # two boar heads, three arms: two on the -x side (axe raised; small axe and sword low), the bow on +x
    trunk=dict(hips=0.45, spine=0.53, chest=0.63, neck=0.72, head=0.77),
    armL=dict(clav=(-0.04, 0.70), sh=(-0.13, 0.71), el=(-0.22, 0.67), wr=(-0.23, 0.78), end=(-0.235, 0.84)),
    extra=[dict(suf='L2', clav=(-0.04, 0.64), sh=(-0.15, 0.63), el=(-0.205, 0.57), wr=(-0.25, 0.535), end=(-0.28, 0.53))],
    armR=dict(clav=(0.04, 0.69), sh=(0.14, 0.69), el=(0.207, 0.62), wr=(0.30, 0.565), end=(0.335, 0.55)),
    legR=dict(hip=(0.06, 0.42), kn=(0.11, 0.23), an=(0.16, 0.06), toe=(0.18, 0.01)),
    legL=dict(hip=(-0.07, 0.42), kn=(-0.12, 0.24), an=(-0.13, 0.06), toe=(-0.14, 0.01)),
    xin=[(0.44, 0.17), (0.55, 0.16), (0.62, 0.155), (0.70, 0.17), (0.76, 0.18), (0.9, 0.19)], gate=(0.44, 0.92), gateR=(0.45, 0.73), legR_=0.06, skirt=0.7,
    rigid=[('Hand_L', (-0.27, 0.75), (-0.17, 0.97), 0.075),       # the raised axe
           ('Hand_L2', (-0.22, 0.47), (-0.34, 0.62), 0.05),       # the small axe
           ('Hand_L2', (-0.20, 0.50, 'f'), (0.09, 0.115, 'f'), 0.042),  # the serrated sword, across the front of the legs
           ('Hand_R', (0.34, 0.56), (0.36, 0.95), 0.05), ('Hand_R', (0.33, 0.55), (0.27, 0.40), 0.045),   # the bow
           ('Hand_R', (0.27, 0.40, 'f'), (0.19, 0.27, 'f'), 0.03), ('Hand_R', (0.19, 0.27, 'f'), (0.10, 0.16, 'f'), 0.03),
           ('Hand_R', (0.35, 0.90, 'f'), (0.12, 0.19, 'f'), 0.015)],   # the bowstring
    back=(-0.14, 0.45),
    eyes=[(-0.062, 0.793), (-0.014, 0.793), (0.069, 0.80), (0.117, 0.80)]),
  'demonwoman': dict(
    trunk=dict(hips=0.55, spine=0.62, chest=0.70, neck=0.77, head=0.82),
    armR=dict(clav=(0.03, 0.72), sh=(0.10, 0.71), el=(0.15, 0.58), wr=(0.20, 0.50), end=(0.23, 0.46)),
    armL=dict(clav=(-0.03, 0.72), sh=(-0.10, 0.71), el=(-0.16, 0.57), wr=(-0.20, 0.50), end=(-0.22, 0.46)),
    legR=dict(hip=(0.05, 0.52), kn=(0.05, 0.30), an=(0.04, 0.06), toe=(0.04, 0.01, 0.06)),
    xin=[(0.24, 0.21), (0.35, 0.18), (0.45, 0.15), (0.55, 0.125), (0.65, 0.105), (0.72, 0.09)], gate=(0.24, 0.76), legR_=0.05, skirt=0.45,
    rigid=[('Hand_L', (-0.21, 0.48, 0.05), (-0.31, 0.21, 0.27), 0.045)],   # the long claw-blade
    eyes=[(-0.024, 0.81), (0.024, 0.81)]),
}

# ---------------- GLB in ----------------
name, src, dst = sys.argv[1], sys.argv[2], sys.argv[3]
C = BOSSES[name]
d = open(src, 'rb').read()
JL = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + JL]); BIN = d[20 + JL + 8:]
CT = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); dt = np.dtype(CT[a['componentType']]); stride = bv.get('byteStride', dt.itemsize * n)
    if stride == dt.itemsize * n: return np.frombuffer(BIN, dtype=dt, count=a['count'] * n, offset=off).reshape(a['count'], n).copy()
    return np.lib.stride_tricks.as_strided(np.frombuffer(BIN, dtype=np.uint8, offset=off), shape=(a['count'], n * dt.itemsize), strides=(stride, 1)).copy().view(dt).reshape(a['count'], n)
prim = j['meshes'][0]['primitives'][0]
P = acc(prim['attributes']['POSITION']).astype(np.float64); N = acc(prim['attributes']['NORMAL']); UV = acc(prim['attributes']['TEXCOORD_0'])
F = acc(prim['indices']).reshape(-1, 3).astype(np.int64)
assert not any(k in j['nodes'][0] for k in ('matrix', 'rotation', 'scale', 'translation')), 'mesh node has a transform'

# ---------------- drop floating fragments ----------------
# components by shared position (UV seams split vertices, so weld by position first)
key = np.round(P / 1e-5).astype(np.int64); _, uid = np.unique(key, axis=0, return_inverse=True); uid = uid.ravel()
nu = uid.max() + 1; FU = uid[F]
A = coo_matrix((np.ones(len(F) * 6), (np.r_[FU[:, 0], FU[:, 1], FU[:, 2], FU[:, 1], FU[:, 2], FU[:, 0]], np.r_[FU[:, 1], FU[:, 2], FU[:, 0], FU[:, 0], FU[:, 1], FU[:, 2]])), shape=(nu, nu)).tocsr()
ncomp, lab = connected_components(A, directed=False)
ftri = lab[FU[:, 0]]; cnt = np.bincount(ftri, minlength=ncomp)
big = (cnt == cnt.max()) | (cnt >= 0.01 * len(F))
bigTree = cKDTree(P[np.isin(lab[uid], np.where(big)[0])])
keepC = big.copy()
for c in np.where(~big)[0]:
    vs = np.unique(F[ftri == c].ravel())
    dd, _ = bigTree.query(P[vs], k=1)
    keepC[c] = dd.min() < 0.02     # small pieces touching the body stay (buckles, claws)
F = F[keepC[ftri]]
print(f'{name}: {ncomp} components, dropped {int((~keepC).sum())} floating ({int(cnt[~keepC].sum())} tris)')
used = np.unique(F.ravel()); remap = -np.ones(len(P), np.int64); remap[used] = np.arange(len(used))
P, N, UV, F = P[used], N[used], UV[used], remap[F]; uid = uid[used]
x, y, z = P[:, 0], P[:, 1], P[:, 2]

# ---------------- skeleton ----------------
def zAt(px, py, r=0.03):  # mid-depth of the body at (x, y)
    m = (np.abs(x - px) < r) & (np.abs(y - py) < r)
    if m.sum() < 5: return 0.0
    return float((z[m].min() + z[m].max()) / 2)
T = C['trunk']
armR = C['armR']; armL = C.get('armL') or mirror(armR)
legR = C['legR']; legL = C.get('legL') or mirror(legR)
def zFront(px, py, r=0.015):  # the frontmost surface at (x, y): for weapons held in front of the body
    m = (np.abs(x - px) < r) & (np.abs(y - py) < r)
    return float(z[m].max()) - 0.01 if m.any() else 0.0
def p3(v):
    if len(v) > 2 and v[2] == 'f': return np.array([v[0], v[1], zFront(v[0], v[1])])
    return np.array([v[0], v[1], v[2] if len(v) > 2 else zAt(v[0], v[1])])
J = {}
for k in ('hips', 'spine', 'chest', 'neck', 'head'): J[k] = np.array([0, T[k], zAt(0, T[k], 0.06)])
for s, a, l in (('L', armL, legL), ('R', armR, legR)):
    for k in ('clav', 'sh', 'el', 'wr', 'end'): J[k + s] = p3(a[k])
    for k in ('hip', 'kn', 'an', 'toe'): J[k + s] = p3(l[k])
EXTRA = C.get('extra', [])
for a in EXTRA:
    for k in ('clav', 'sh', 'el', 'wr', 'end'): J[k + a['suf']] = p3(a[k])
# head top for the head segment
J['top'] = np.array([0, y.max(), J['head'][2]])
BONES = [('Hips', None, 'hips', 'spine'), ('Spine', 'Hips', 'spine', 'chest'), ('Chest', 'Spine', 'chest', 'neck'),
         ('Neck', 'Chest', 'neck', 'head'), ('Head', 'Neck', 'head', 'top')]
for s in 'LR':
    BONES += [(f'Clav_{s}', 'Chest', 'clav' + s, 'sh' + s), (f'UpperArm_{s}', f'Clav_{s}', 'sh' + s, 'el' + s),
              (f'ForeArm_{s}', f'UpperArm_{s}', 'el' + s, 'wr' + s), (f'Hand_{s}', f'ForeArm_{s}', 'wr' + s, 'end' + s),
              (f'UpLeg_{s}', 'Hips', 'hip' + s, 'kn' + s), (f'Leg_{s}', f'UpLeg_{s}', 'kn' + s, 'an' + s), (f'Foot_{s}', f'Leg_{s}', 'an' + s, 'toe' + s)]
for a in EXTRA:
    s_ = a['suf']
    BONES += [(f'Clav_{s_}', 'Chest', 'clav' + s_, 'sh' + s_), (f'UpperArm_{s_}', f'Clav_{s_}', 'sh' + s_, 'el' + s_),
              (f'ForeArm_{s_}', f'UpperArm_{s_}', 'el' + s_, 'wr' + s_), (f'Hand_{s_}', f'ForeArm_{s_}', 'wr' + s_, 'end' + s_)]
BI = {b[0]: i for i, b in enumerate(BONES)}
NB = len(BONES)

def segd(a, b):
    ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
def sstep(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

W = np.zeros((len(P), NB))
# trunk by height
hs = [('Hips', T['hips']), ('Spine', T['spine']), ('Chest', T['chest']), ('Neck', T['neck']), ('Head', T['head'])]
trunk = np.zeros((len(P), NB))
for i in range(len(hs)):
    b, h = hs[i]
    lo = hs[i - 1][1] if i else -9; hi = hs[i + 1][1] if i + 1 < len(hs) else 9
    up = sstep(lo, h, y) if i else np.ones(len(P)); dn = 1 - sstep(h, hi, y) if i + 1 < len(hs) else np.ones(len(P))
    trunk[:, BI[b]] = np.minimum(up, dn)
trunk /= trunk.sum(1, keepdims=True)

def chain(bones, ends):
    out = np.zeros((len(P), NB)); ds = []
    for b, (a, e) in zip(bones, ends): ds.append(segd(J[a], J[e]))
    ds = np.stack(ds, 1); w = 1 / (ds + 0.006) ** 4
    # keep the two nearest
    srt = np.argsort(-w, 1); m = np.zeros_like(w, bool); np.put_along_axis(m, srt[:, :2], True, 1); w *= m
    w /= w.sum(1, keepdims=True)
    for k, b in enumerate(bones): out[:, BI[b]] = w[:, k]
    return out, ds.min(1)

# legs
legW = np.zeros((len(P), NB)); legF = np.zeros(len(P))
for s in 'LR':
    cw, dmin = chain([f'UpLeg_{s}', f'Leg_{s}', f'Foot_{s}'], [('hip' + s, 'kn' + s), ('kn' + s, 'an' + s), ('an' + s, 'toe' + s)])
    side = (x < 0) if s == 'L' else (x >= 0)
    f = (1 - sstep(C['legR_'], C['legR_'] + 0.07, dmin)) * side
    f *= 1 - sstep(J['hip' + s][1] - 0.03, J['hip' + s][1] + 0.05, y)
    legW += cw * f[:, None]; legF += f
legF = np.clip(legF * C['skirt'], 0, 1)
# robe between the legs: what the legs don't claim goes to Hips
legW = np.where(legF[:, None] > 0, legW / np.maximum(legW.sum(1, keepdims=True), 1e-9), 0)
lower = legF[:, None] * legW + (1 - legF[:, None]) * trunk

# arms
xi = np.array(C['xin']); xcut = np.interp(y, xi[:, 0], xi[:, 1])
g0, g1 = np.where(x >= 0, C.get('gateR', C['gate'])[0], C['gate'][0]), np.where(x >= 0, C.get('gateR', C['gate'])[1], C['gate'][1])
armF = sstep(xcut - 0.012, xcut + 0.012, np.abs(x)) * sstep(g0 - 0.02, g0 + 0.02, y) * (1 - sstep(g1 - 0.02, g1 + 0.02, y))
armW = np.zeros((len(P), NB))
for s in 'LR':
    sufs = [s] + [a['suf'] for a in EXTRA if (a['sh'][0] < 0) == (s == 'L')]
    cw, _ = chain([f'{b}_{u}' for u in sufs for b in ('Clav', 'UpperArm', 'ForeArm', 'Hand')],
                  [p for u in sufs for p in (('clav' + u, 'sh' + u), ('sh' + u, 'el' + u), ('el' + u, 'wr' + u), ('wr' + u, 'end' + u))])
    side = (x < 0) if s == 'L' else (x >= 0)
    armW += cw * side[:, None]
W = armF[:, None] * armW + (1 - armF[:, None]) * lower

# rigid overrides
rig = np.zeros(len(P), bool)
for b, a, e, r in C.get('rigid', []):
    pa, pe = (p3(a) if len(a) == 2 or a[2] == 'f' else np.array(a)), (p3(e) if len(e) == 2 or e[2] == 'f' else np.array(e))
    if len(a) > 2 and a[2] == 'f' and len(e) > 2 and e[2] == 'f':   # a long weapon across the body: sample its front along the way
        pts = [p3((pa[0] + (pe[0] - pa[0]) * u, pa[1] + (pe[1] - pa[1]) * u, 'f')) for u in np.linspace(0, 1, 6)]
        dd = np.min([segd(pts[i], pts[i + 1]) for i in range(5)], 0)
    else: dd = segd(pa, pe)
    m = dd < r
    W[m] = 0; W[m, BI[b]] = 1; rig |= m
if 'back' in C:
    zb, yb = C['back']; m = (z < zb) & ~rig
    W[m] = 0; W[m & (y > yb), BI['Chest']] = 1; W[m & (y <= yb), BI['Hips']] = 1; rig |= m

# smooth over the surface (on welded positions so UV seams don't tear), rigid parts held
Wu = np.zeros((nu, NB)); np.add.at(Wu, uid, W); cu = np.bincount(uid, minlength=nu)[:, None]; Wu /= np.maximum(cu, 1)
rigU = np.zeros(nu, bool); rigU[uid[rig]] = True
deg = np.asarray(A.sum(1)).ravel(); live = cu.ravel() > 0
for _ in range(3):
    Wn = A @ Wu; Wn = Wn / np.maximum(deg, 1)[:, None]
    upd = live & ~rigU & (deg > 0)
    Wu[upd] = 0.5 * Wu[upd] + 0.5 * Wn[upd]
W = Wu[uid]

# top 4, quantise to normalised u8 summing to 255
idx = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, idx, 1); w4 /= w4.sum(1, keepdims=True)
q = np.floor(w4 * 255).astype(np.int64); q[:, 0] += 255 - q.sum(1)
idx[q == 0] = 0

# eyes: on the face surface
eyes = []
for ex, ey in C['eyes']:
    m = (np.abs(x - ex) < 0.012) & (np.abs(y - ey) < 0.012)
    eyes.append([ex, ey, float(z[m].max()) if m.any() else J['head'][2] + 0.08])

# ---------------- GLB out ----------------
chunks = []; views = []
def addview(arr, target=None):
    b = arr.tobytes(); off = sum(len(c) for c in chunks)
    chunks.append(b + b'\0' * ((4 - len(b) % 4) % 4))
    v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(b)}
    if target: v['target'] = target
    views.append(v); return len(views) - 1
accs = []
def addacc(arr, ctype, typ, target=None, norm=False, mm=False):
    v = addview(arr, target); a = {'bufferView': v, 'componentType': ctype, 'count': len(arr), 'type': typ}
    if norm: a['normalized'] = True
    if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1
Pf = P.astype(np.float32)
aP = addacc(Pf, 5126, 'VEC3', 34962, mm=True); aN = addacc(N.astype(np.float32), 5126, 'VEC3', 34962); aT = addacc(UV.astype(np.float32), 5126, 'VEC2', 34962)
aJ = addacc(idx.astype(np.uint8), 5121, 'VEC4', 34962); aW = addacc(q.astype(np.uint8), 5121, 'VEC4', 34962, norm=True)
aI = addacc(F.astype(np.uint32).ravel(), 5125, 'SCALAR', 34963)
# images: copy bytes
imgs = []
for im in j['images']:
    bv = j['bufferViews'][im['bufferView']]; o = bv.get('byteOffset', 0)
    imgs.append({'bufferView': addview(np.frombuffer(BIN[o:o + bv['byteLength']], np.uint8)), 'mimeType': im['mimeType']})
# skeleton nodes (rest rotation identity, translation relative to parent)
nodes = [{'name': name, 'mesh': 0, 'skin': 0}]
jn = []
for i, (b, par, a, _) in enumerate(BONES):
    t = J[a] - (J[BONES[BI[par]][2]] if par else 0)
    nodes.append({'name': b, 'translation': [float(v) for v in t]}); jn.append(len(nodes) - 1)
for i, (b, par, a, _) in enumerate(BONES):
    kids = [jn[k] for k, bb in enumerate(BONES) if bb[1] == b]
    if kids: nodes[jn[i]]['children'] = kids
ibm = np.zeros((NB, 16), np.float32)
for i, (b, par, a, _) in enumerate(BONES):
    M = np.eye(4); M[:3, 3] = -J[a]; ibm[i] = M.T.ravel()   # column-major
aB = addacc(ibm, 5126, 'MAT4')
prim2 = {'attributes': {'POSITION': aP, 'NORMAL': aN, 'TEXCOORD_0': aT, 'JOINTS_0': aJ, 'WEIGHTS_0': aW}, 'indices': aI, 'material': 0, 'mode': 4}
extras = {'joints': {k: [round(float(c), 4) for c in v] for k, v in J.items()}, 'eyes': eyes, 'height': float(y.max() - y.min()), 'minY': float(y.min())}
out = {'asset': {'version': '2.0', 'generator': 'Sendai rig_boss.py (from Tripo)'}, 'scene': 0,
       'scenes': [{'nodes': [0, jn[0]]}], 'nodes': nodes, 'meshes': [{'name': name, 'primitives': [prim2]}],
       'skins': [{'joints': jn, 'inverseBindMatrices': aB, 'skeleton': jn[0]}],
       'materials': j['materials'], 'textures': j['textures'], 'images': imgs, 'samplers': j.get('samplers', [{}]),
       'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': sum(len(c) for c in chunks)}], 'extras': extras}
for m in out['materials']: m.pop('name', None)
binb = b''.join(chunks); js = json.dumps(out, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + binb
open(dst, 'wb').write(glb)
print(f'  -> {dst}: {len(P)} verts, {len(F)} tris, {len(glb) / 1e6:.2f} MB, eyes {eyes}')
