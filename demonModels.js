// Sendai — the bosses' 3D models. Each is a Tripo model, decimated and auto-rigged by tools/rig_boss.py with
// the same 19-bone layout as Josiah, and embedded as base64 in assets/boss_<name>.js (loaded only by the
// chapters that need it). buildModelDemon wraps one in the same interface as the procedural demons
// (root, update, setGlow, setOpacity, eyeWorld, light, look, headY, phone), so the engine and the chapters
// don't need to know which kind of demon they have.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {lerp, damp, ease, seg, loadScript, canvasTex} from './kit.js';

// In-game size and how each one moves. h: height in metres at boss scale 1. ground: stands on the floor
// (cancels the engine's hover and bob) rather than floating. armK: how far the arms follow the attack poses
// (the kimono's sleeves can't take the full swing; armKR for the +x arm alone). legK: walk-cycle strength.
// dangle: toes down, for floaters. swipeR: which arm takes the swipes on the +x side (Sukuna's bow arm doesn't).
// Extra arms (UpperArm_<suf> beyond L and R) follow the arm on their side, a beat lower, like the parametric Sukuna.
export const MODELS = {
  machibito: {h: 3.5, ground: true, armK: 0.85, legK: 1, eye: 0.075},
  tadai: {h: 3.9, ground: true, armK: 1, legK: 1, eye: 0.075},
  kazai: {h: 4.0, ground: true, armK: 1, legK: 1, eye: 0.065},
  the_prime_secretary: {h: 3.4, ground: false, armK: 1, legK: 0, dangle: 1, eye: 0.05},
  // his NOSTRA TACTICS I model, converted by tools/nt1_to_boss.py (a rigid-part figure, so its colours are baked into the mesh)
  nt1_prime_secretary: {h: 3.4, ground: false, armK: 1, legK: 0, dangle: 1, eye: 0.05},
  demonwoman: {h: 1.95, ground: true, armK: 0.5, legK: 0.3, eye: 0.035},
  // three arms: an axe raised (L), a small axe and the sword (L2), the bow (R). The axes do the melee
  // (swipes to his +x side are taken by L2), the bow arm only lifts for the arrow barrage.
  sukuna: {h: 4.0, ground: true, armK: 1, armKR: 0.55, legK: 1, eye: 0.05, swipeR: 'L2'}
};

export async function loadBossModel(key) {
  window.BOSS_GLB = window.BOSS_GLB || {};
  if (!window.BOSS_GLB[key]) await loadScript(`assets/boss_${key}.js`);
  const bin = Uint8Array.from(atob(window.BOSS_GLB[key]), c => c.charCodeAt(0)).buffer;
  return new GLTFLoader().parseAsync(bin, '');
}

const DOWN = new THREE.Vector3(0, -1, 0);
const FIGHT = new Set(['idle', 'swipe', 'lunge', 'barrage', 'beam', 'wail', 'channel', 'stagger', 'stun', 'transition']);
let glowTex = null;

export function buildModelDemon(scene, gltf, key, L, cfg = {}) {
  const S = MODELS[key], ex = gltf.parser.json.extras, J = ex.joints;
  const root = new THREE.Group(); scene.add(root); root.visible = false;
  const holder = new THREE.Group(); root.add(holder);
  const model = SkeletonUtils.clone(gltf.scene); holder.add(model);
  const k = S.h / ex.height; model.scale.setScalar(k); model.position.y = -ex.minY * k;
  let mesh = null; model.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
  mesh.castShadow = true; mesh.frustumCulled = false;
  const mat = mesh.material.clone(); mesh.material = mat;
  if (L.silhouette) { mat.vertexColors = false; mat.map = null; mat.color.set(0x000000); mat.roughness = 1; mat.metalness = 0; mat.needsUpdate = true; }
  const baseEm = new THREE.Color(...(L.robeEm || [0, 0, 0])).multiplyScalar(0.06);
  mat.emissive = baseEm.clone();
  const bone = {}; model.traverse(o => { if (o.isBone) bone[o.name] = o; });
  const has = n => !!bone[n];

  // arm rest directions (bones rest with identity rotation, so model axes = bone axes)
  const v = a => new THREE.Vector3(...a);
  const armRest = {};
  const ARMS = Object.keys(bone).filter(n => n.startsWith('UpperArm_')).map(n => n.slice(9));
  const sideOf = s => (J['sh' + s][0] < 0 ? 'L' : 'R');
  for (const s of ARMS) armRest[s] = new THREE.Quaternion().setFromUnitVectors(DOWN, v(J['el' + s]).sub(v(J['sh' + s])).normalize()).invert();
  const qT = new THREE.Quaternion(), qI = new THREE.Quaternion(), eu = new THREE.Euler();

  // eyes: two additive glows on the face, carried by the head
  if (!glowTex) glowTex = canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const eyeMat = new THREE.SpriteMaterial({map: glowTex, color: L.eyeCol, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true});
  const eyes = ex.eyes.map(e => { const sp = new THREE.Sprite(eyeMat); sp.position.set(e[0] - J.head[0], e[1] - J.head[1], e[2] - J.head[2] - 0.006); sp.scale.setScalar(S.eye / S.h); bone.Head.add(sp); return sp; });
  // the demon's own light: thrown ahead of it onto the ground, softer than the procedural demons' (it would wash out the textures)
  const light = new THREE.PointLight(L.light, 5, 9, 1.6); light.position.set(0, S.h * 0.3, S.h * 0.55); root.add(light);
  const headY = (J.head[1] - ex.minY) * k;

  const hv = cfg.hover === undefined ? 0.4 : cfg.hover;
  let bob = 0, px = null, pz = 0, speed = 0, ph = 0;
  const R = {}; // damped scalar pose channels
  const ch = (name, target, rate, dt) => (R[name] = damp(R[name] ?? 0, target, rate, dt));
  const setRot = (n, x, y, z) => { if (has(n)) bone[n].rotation.set(x, y, z); };

  const update = (t, dt, B) => {
    const st = B.anim || B.state, bt = B.t || 0, wm = B.phase === 2 ? 0.8 : 1;
    // speed from how far the engine moved the root
    if (px === null || dt <= 0) { px = B.x; pz = B.z; }
    const sp = dt > 0 ? Math.min(7, Math.hypot(B.x - px, B.z - pz) / dt) : 0; px = B.x; pz = B.z;
    speed = damp(speed, sp > 30 ? 0 : sp, 6, dt);
    // stand on the floor: cancel the engine's hover and its bob (tracked with the same damping the engine uses)
    bob = damp(bob, FIGHT.has(B.state) && hv ? Math.sin(t * 1.7) * 0.12 : 0, 5, dt);
    let crouch = 0;

    // arm poses: the same targets as the procedural demons (angles from hanging straight down);
    // idle keeps the model's own stance with a little sway
    let act = true, swing = null, barrage = false, lx = -0.15, rx = -0.15, lz = -0.25, rz = 0.25, mx = 0, my = 0, chestX = Math.sin(t * 1.6) * 0.03, chestY = 0, foreL = 0, foreR = 0;
    if (st === 'swipe') {
      const w = (B.swW || 0.72) * wm, side = (B.swipeSide || 1), kk = bt < w ? ease(bt / w) : 1 - ease(seg(bt, w, w + 0.22)), strike = seg(bt, w, w + 0.22);
      if (side > 0) { rx = lerp(-0.2, -2.7, kk); rz = lerp(0.25, 1.1, kk) - (bt > w ? 1.4 * strike : 0); foreR = -0.7 * kk; swing = 'R'; }
      else { lx = lerp(-0.2, -2.7, kk); lz = lerp(-0.25, -1.1, kk) + (bt > w ? 1.4 * strike : 0); foreL = -0.7 * kk; swing = 'L'; }
      chestY = side * (bt < w ? 0.35 * ease(bt / w) : lerp(0.35, -0.45, ease(strike)));
      crouch = 0.25 * kk;
    } else if (st === 'lunge' || st === 'bite') {
      lx = rx = 0.9; lz = -0.6; rz = 0.6; mx = -0.2; chestX = 0.25;
      crouch = st === 'lunge' && B.state !== 'cine' && bt < 0.95 * wm ? 1 : 0.35;
    } else if (st === 'barrage') { barrage = true; const kk = Math.sin(bt * 10.5) * 0.5 + 0.5; rx = lerp(0.6, -1.9, kk); lx = -1.2; foreR = -0.5 * (1 - kk); chestY = lerp(0.25, -0.2, kk); }
    else if (st === 'beam') { lx = rx = -0.6; lz = -1.1; rz = 1.1; mx = 0.12; chestX = 0.12; }
    else if (st === 'wail' || st === 'transition' || st === 'rise' || st === 'channel') { lz = -1.5; rz = 1.5; lx = rx = -0.4; mx = -0.45; chestX = -0.22; if (st === 'channel') { lx = rx = -2.6; lz = -0.4; rz = 0.4; } }
    else if (st === 'stun') { lx = rx = -2.3; lz = 0.5; rz = -0.5; foreL = foreR = -1.2; my = Math.sin(t * 30) * 0.08; mx = 0.3; chestX = 0.15; }
    else if (st === 'clap') {  // a slow clap: B.clapK 0 (hands apart) .. 1 (together), B.tilt cocks the head
      const c = B.clapK || 0; lx = rx = -1.25; rz = lerp(0.45, -0.36, c); lz = -rz; foreL = foreR = -0.9; my = B.tilt || 0; chestX = -0.04;
    }
    else if (st === 'stagger') { lx = rx = 0.2; lz = -0.15; rz = 0.15; mx = 0.5; chestX = -0.2; crouch = 0.3; }
    else if (st === 'dying') { lz = -2.2; rz = 2.2; mx = -0.7; chestX = -0.3; }
    else act = false;
    const ar = 1 - Math.exp(-12 * dt);
    // a swipe moves only the swinging arm (the others keep their stance). Sukuna's +x swipes go to his
    // lower axe arm, mirrored onto the -x side; his bow arm moves only to shoot
    const swingArm = swing === 'R' && S.swipeR ? S.swipeR : swing;
    for (const s of ARMS) {
      const b = bone['UpperArm_' + s]; if (!b) continue;
      const sd = sideOf(s), extra = s !== 'L' && s !== 'R';
      let x = sd === 'L' ? lx : rx, z = sd === 'L' ? lz : rz, on = act;
      if (swing) {
        on = s === swingArm;
        if (on && swing === 'R' && sd === 'L') { x = rx; z = -rz; }
        else if (on && swing === 'L' && sd === 'R') { x = lx; z = -lz; }
      } else if (extra) { x = x * 0.85 + 0.25; z = z * 0.8 + (sd === 'L' ? -0.35 : 0.35); }
      if (S.swipeR && s === 'R' && act && !barrage) on = false;
      const kA = sd === 'R' && S.armKR !== undefined ? S.armKR : S.armK;
      if (on) { eu.set(x, 0, z); qT.setFromEuler(eu).multiply(armRest[s]); qT.slerp(qI, 1 - kA); }
      else { const sw = Math.sin(t * 1.3 + (s === 'L' ? 0 : 1)) * 0.06 + (S.legK ? Math.sin(ph) * Math.min(1, speed / 2) * 0.3 * (s === 'L' ? 1 : -1) : 0); eu.set(sw, 0, 0); qT.setFromEuler(eu); }
      b.quaternion.slerp(qT, ar);
    }
    for (const s of ARMS) { const f = swing ? (s === swingArm ? (swing === 'R' ? foreR : foreL) : 0) : sideOf(s) === 'L' ? foreL : foreR; setRot('ForeArm_' + s, ch('f_' + s, f * S.armK, 12, dt), 0, 0); }
    setRot('Chest', ch('cx', chestX, 8, dt), ch('cy', chestY, 10, dt), 0);
    setRot('Head', ch('mx', mx, 8, dt), 0, st === 'clap' || st === 'idle' ? ch('my', st === 'clap' ? my : (B.tilt || 0), 6, dt) : my);

    // legs: a walk cycle from the root's speed, a crouch to wind up, and a stride for the lunge itself
    const walkA = Math.min(1, speed / 2) * 0.45 * S.legK * (st === 'lunge' ? 0 : 1);
    ph += dt * speed * Math.PI / (0.42 * S.h);
    const cr = ch('cr', crouch * (S.legK ? 1 : 0.3), 9, dt);
    const dash = st === 'lunge' && B.state !== 'cine' && bt >= 0.95 * wm && bt < 0.95 * wm + 0.5 ? 1 : 0, da = ch('da', dash * S.legK, 10, dt);
    const dg = S.dangle || 0;
    for (const [s, sg] of [['L', 1], ['R', -1]]) {
      const swing = Math.sin(ph) * sg * walkA;
      const up = -swing - 0.55 * cr + da * (sg > 0 ? -0.7 : 0.45) - dg * (0.12 + Math.sin(t * 1.1 + sg) * 0.05);
      const knee = Math.max(0, Math.sin(ph + (sg > 0 ? 0 : Math.PI) + 0.8)) * walkA * 1.3 + 1.0 * cr + da * (sg > 0 ? 0.35 : 0.7) + dg * 0.25;
      setRot('UpLeg_' + s, ch('u' + s, up, 12, dt), 0, 0);
      setRot('Leg_' + s, ch('k' + s, knee, 12, dt), 0, 0);
      setRot('Foot_' + s, ch('f' + s, -0.45 * cr + dg * 0.5, 10, dt), 0, 0);
    }
    setRot('Spine', ch('sx', 0.18 * cr, 8, dt), 0, 0);
    holder.position.y = (S.ground ? -(hv + bob) : 0) - cr * 0.075 * S.h;
  };

  const setGlow = (glow, flash) => {
    eyeMat.opacity = Math.min(1, 0.55 + glow * 0.4);
    const es = (S.eye / S.h) * (0.85 + glow * 0.35); for (const e of eyes) e.scale.setScalar(es);
    light.intensity = 3 + glow * 7;
    mat.emissive.setRGB(baseEm.r + flash * 1.0, baseEm.g + flash * 0.8, baseEm.b + flash * 0.75);
  };
  let opa = 1;
  const setOpacity = o => {
    if (o === opa) return; opa = o;
    const tr = o < 1; if (mat.transparent !== tr) { mat.transparent = tr; mat.needsUpdate = true; }
    mat.opacity = o; eyeMat.opacity = Math.min(eyeMat.opacity, o);
    for (const e of eyes) e.visible = o > 0.05;
  };
  const tmp = new THREE.Vector3();
  const eyeWorld = out => { out.set(0, 0, 0); for (const e of eyes) out.add(e.getWorldPosition(tmp)); return out.multiplyScalar(1 / eyes.length); };
  return {root, update, setGlow, setOpacity, eyeWorld, light, look: L, headY, phone: null, model: key};
}

// The woman on the train: the procedural "human" while she is pretending, the model once she stops.
// The swap happens halfway through her reveal, in the dark.
export function buildHybridDemon(scene, human, monster) {
  const root = new THREE.Group(); scene.add(root); root.visible = false;
  for (const d of [human, monster]) { scene.remove(d.root); d.root.position.set(0, 0, 0); d.root.rotation.set(0, 0, 0); d.root.scale.set(1, 1, 1); d.root.visible = true; root.add(d.root); }
  let cur = human;
  const pick = B => { cur = (B.reveal || 0) >= 0.55 ? monster : human; human.root.visible = cur === human; monster.root.visible = cur === monster; };
  return {
    root, look: human.look, headY: human.headY, phone: human.phone, light: monster.light, model: monster.model,
    update: (t, dt, B) => { pick(B); cur.update(t, dt, B); },
    setGlow: (g, f, r) => { human.setGlow(g, f, r); monster.setGlow(g, f, r); },
    setOpacity: o => { human.setOpacity(o); monster.setOpacity(o); },
    eyeWorld: out => cur.eyeWorld(out)
  };
}
