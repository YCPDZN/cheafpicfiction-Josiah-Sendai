// Sendai — the demon spirits. A look with a `model` uses that boss's rigged 3D model (demonModels.js) when it
// has been loaded; otherwise one parametric builder makes the silhouette:
// a robe (or a long coat), a mask (one face or two), hair, two or four long clawed arms.
import * as THREE from 'three';
import {TAU, lerp, damp, ease, seg, rnd, canvasTex} from './kit.js';
import {buildModelDemon, buildHybridDemon} from './demonModels.js';

export const LOOKS = {
  // the Prologue spirit at the airport
  onryo: {robe: 0x0d0305, robeEm: [0.24, 0.01, 0.03], mask: 0xe9e0d0, horns: 2, hornCol: 0xcbb37a, eyes: 'two', eyeCol: 0xff1428, light: 0xff1a2a,
    arms: 2, armCol: 0x1a0608, claw: 0xe9e0d0, hair: 0x050505, h: 3.1, r: 1.05, tatters: true, model: 'machibito'},
  // Tadai: the lone curse. Indigo shroud, one great violet eye that fires a beam.
  tadai: {robe: 0x07061a, robeEm: [0.07, 0.03, 0.22], mask: 0xd9d5e8, horns: 1, hornCol: 0x8a7fb0, eyes: 'cyclopsR', eyeCol: 0xa040ff, light: 0x8a3cff,
    arms: 2, armCol: 0x0e0a22, claw: 0xd9d5e8, hair: 0x0a0618, h: 3.3, r: 1.0, tatters: true, mark: '他', model: 'tadai'},
  // Kazai: his twin, leader of the demon spirits. Crimson, crowned, the eye on the other side.
  kazai: {robe: 0x1a0204, robeEm: [0.3, 0.06, 0.01], mask: 0xd8c9a8, horns: 2, hornCol: 0xd9a63a, eyes: 'cyclopsL', eyeCol: 0xff6a14, light: 0xff4a10,
    arms: 2, armCol: 0x240606, claw: 0xf0d8a0, hair: 0x120202, h: 3.55, r: 1.12, tatters: true, crown: 0xe0b04e, mark: '火', model: 'kazai'},
  // the woman on the train: a beige coat, long black hair. Until she stops pretending.
  hitokui: {human: true, robe: 0x8f7a5c, robeEm: [0.0, 0.0, 0.0], robeEm2: [0.28, 0.02, 0.03], mask: 0xf0d2bc, horns: 0, eyes: 'human', eyeCol: 0xff1020, light: 0xff2030,
    arms: 2, armCol: 0x8f7a5c, claw: 0xf4eee6, hair: 0x0a0606, h: 1.62, hem: 0.42, r: 0.37, topR: 0.17, tatters: false, hairLen: 1.1, model: 'demonwoman'},
  // Ryōmen Sukuna: two faces turned away from each other, four arms.
  sukuna: {robe: 0x140405, robeEm: [0.32, 0.03, 0.02], mask: 0xe6cbb8, horns: 0, eyes: 'two', eyeCol: 0xff2030, light: 0xff2a10,
    arms: 4, armCol: 0x3a1512, claw: 0x161010, hair: 0x2a0505, h: 3.7, r: 1.15, tatters: true, faces: 2, markings: true, hairLen: 1.0, model: 'sukuna'}
};

// models: {key: gltf} already loaded for this chapter; cfg: the boss's tuning (for its hover height)
export function buildDemon(scene, lookName, models = {}, cfg = {}) {
  const L = typeof lookName === 'string' ? LOOKS[lookName] : lookName;
  const gl = L.model && models[L.model];
  if (gl && L.human) return buildHybridDemon(scene, buildSpirit(scene, L), buildModelDemon(scene, gl, L.model, L, cfg));
  if (gl) return buildModelDemon(scene, gl, L.model, L, cfg);
  return buildSpirit(scene, L);
}

function buildSpirit(scene, L) {
  const H = L.h, R = L.r, hem = L.hem || 0, human = !!L.human;
  const root = new THREE.Group(); scene.add(root); root.visible = false;
  const mats = [];
  const M = (o) => { const m = new THREE.MeshStandardMaterial(o); mats.push(m); return m; };
  const robeMat = M({color: L.robe, emissive: new THREE.Color(...L.robeEm), roughness: 0.95, side: THREE.DoubleSide, transparent: true, opacity: human ? 1 : 0.96});
  const robeG = new THREE.CylinderGeometry(L.topR || 0.001, R, H - hem, 28, 12, true); robeG.translate(0, (H - hem) / 2 + hem, 0);
  const base = robeG.attributes.position.array.slice();
  const robe = new THREE.Mesh(robeG, robeMat); robe.castShadow = true; root.add(robe);
  const tatters = [];
  if (L.tatters) for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.28 * R, rnd(0.6, 1.2)), robeMat); m.position.set(Math.sin(a) * R * 0.95, -0.2, Math.cos(a) * R * 0.95); m.rotation.y = a; root.add(m); tatters.push(m); }
  const skin = M({color: human ? 0xf0d2bc : L.mask, roughness: 0.5});
  if (human) { // legs and shoes below the coat
    const tights = M({color: 0x161214, roughness: 0.6}), shoe = M({color: 0x0a0a0a, roughness: 0.3, metalness: 0.2});
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, hem + 0.05, 10), tights); l.position.set(0.1 * s, (hem + 0.05) / 2, 0); root.add(l);
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.22), shoe); f.position.set(0.1 * s, 0.03, 0.04); root.add(f); }
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 0.12, 16), robeMat); collar.position.y = H + 0.02; root.add(collar);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 10), skin); neck.position.y = H + 0.1; root.add(neck);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.3, 0.05, 20), M({color: 0x4a3a28, roughness: 0.5})); belt.position.y = H * 0.68; root.add(belt);
  }

  /* ---- faces ---- */
  const faceTex = L.markings ? canvasTex(256, 128, (g) => {
    g.fillStyle = '#e6cbb8'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#1a0606'; g.lineWidth = 3;
    for (const y of [64, 72]) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    g.fillStyle = '#7a0a10'; for (let x = 0; x < 256; x += 32) { g.fillRect(x + 10, 36, 4, 14); g.fillRect(x + 6, 86, 12, 3); }
  }) : null;
  const eyeMat = M({color: 0x330000, emissive: L.eyeCol, emissiveIntensity: human ? 0 : 5});
  const hornM = M({color: L.hornCol || 0xcbb37a, metalness: 0.4, roughness: 0.4});
  const masks = [], mouths = [];
  let eyeRef = null;
  const headY = H + (human ? 0.3 : 0.35), headS = human ? 0.15 : 0.42;
  for (let f = 0; f < (L.faces || 1); f++) {
    const maskG = new THREE.Group(); maskG.position.set(0, headY, f ? -0.05 : 0.05); maskG.rotation.y = f * Math.PI; root.add(maskG); masks.push(maskG);
    const faceMat = faceTex ? M({color: 0xffffff, map: faceTex, roughness: 0.5}) : skin;
    const face = new THREE.Mesh(new THREE.SphereGeometry(headS, 28, 20), faceMat); face.scale.set(1, human ? 1.25 : 1.18, human ? 0.95 : 0.72); maskG.add(face);
    for (let i = 0; i < (L.horns || 0); i++) {
      const s = L.horns === 1 ? 0 : i ? 1 : -1, h = new THREE.Mesh(new THREE.ConeGeometry(L.horns === 1 ? 0.09 : 0.07, L.horns === 1 ? 0.75 : 0.55, 12), hornM);
      h.position.set(0.22 * s, L.horns === 1 ? 0.55 : 0.48, 0.05); h.rotation.z = -0.5 * s; h.rotation.x = -0.25; maskG.add(h);
    }
    const ez = human ? 0.13 : 0.27;
    if (L.eyes === 'two' || L.eyes === 'human') {
      for (const s of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(human ? 0.022 : 0.065, 12, 8), eyeMat); e.scale.set(1.4, 0.7, 0.5); e.position.set((human ? 0.055 : 0.15) * s, human ? 0.03 : 0.08, ez); maskG.add(e);
        if (!eyeRef) eyeRef = e;
        if (!human) { const brow = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.05), M({color: 0x1a0a0a})); brow.position.set(0.15 * s, 0.19, 0.29); brow.rotation.z = 0.45 * s; maskG.add(brow); }
      }
    } else { // one great eye, the other side scarred shut (the twins mirror each other)
      const side = L.eyes === 'cyclopsR' ? 1 : -1;
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), eyeMat); e.scale.set(1.2, 1, 0.55); e.position.set(0.1 * side, 0.08, 0.27); maskG.add(e); eyeRef = e;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 8, 24), M({color: 0x1a0a0a})); ring.position.set(0.1 * side, 0.08, 0.28); maskG.add(ring);
      const scar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.05), M({color: 0x2a0808})); scar.position.set(-0.17 * side, 0.1, 0.27); scar.rotation.z = 0.7 * side; maskG.add(scar);
    }
    if (L.mark) { // a painted kanji on the brow
      const t = canvasTex(64, 64, (g) => { g.fillStyle = '#7a0a10'; g.font = '700 50px "Shippori Mincho B1", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(L.mark, 32, 34); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshBasicMaterial({map: t, transparent: true})); m.position.set(0, 0.3, 0.27); m.rotation.x = -0.35; maskG.add(m);
    }
    // mouth: a seam for the spirits; for the woman, a jaw that opens far too wide
    const mouthMat = M({color: 0x120000, emissive: human ? 0x000000 : 0x550008});
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(human ? 0.07 : 0.36, human ? 0.012 : 0.07, 0.06), mouthMat); mouth.position.set(0, human ? -0.08 : -0.2, human ? 0.12 : 0.28); maskG.add(mouth);
    const teeth = new THREE.Group(); teeth.position.copy(mouth.position); maskG.add(teeth);
    const toothM = M({color: 0xf4eee6, roughness: 0.4});
    for (let i = 0; i < (human ? 8 : 6); i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(human ? 0.009 : 0.018, human ? 0.035 : 0.07, 6), toothM);
      t.position.set((human ? -0.035 : -0.13) + i * (human ? 0.01 : 0.052), human ? 0 : 0.03, 0.02); t.rotation.z = Math.PI; teeth.add(t); }
    teeth.visible = !human;
    mouths.push({mouth, teeth, mouthMat});
    if (L.crown) {
      const cm = M({color: L.crown, metalness: 0.9, roughness: 0.25, emissive: 0x3a2000});
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 8, 28), cm); band.rotation.x = Math.PI / 2; band.position.y = 0.38; maskG.add(band);
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, sp = new THREE.Mesh(new THREE.ConeGeometry(0.04, i % 2 ? 0.2 : 0.32, 8), cm); sp.position.set(Math.sin(a) * 0.33, 0.5 + (i % 2 ? 0 : 0.06), Math.cos(a) * 0.33); maskG.add(sp); }
    }
  }
  // hair
  const hairM = M({color: L.hair, roughness: 1, side: THREE.DoubleSide});
  const hair = [];
  const nh = human ? 22 : 16;
  for (let i = 0; i < nh; i++) {
    // two faces means no back of the head: the hair falls from the sides instead
    const a = L.faces === 2 ? (i % 2 ? 1 : -1) * (Math.PI / 2 + (i / nh - 0.5) * 0.9) : (i / (nh - 1) - 0.5) * (human ? 3.6 : 2.6) + Math.PI, len = (L.hairLen || 1.8) * rnd(0.8, 1.2);
    const h = new THREE.Mesh(new THREE.PlaneGeometry(human ? 0.05 : 0.07, len), hairM);
    h.geometry.translate(0, -len / 2, 0); h.position.set(Math.sin(a) * headS * 0.95, headY + headS * 0.75, Math.cos(a) * headS * 0.75); h.rotation.y = a; root.add(h); hair.push(h);
  }
  if (human) { const cap = new THREE.Mesh(new THREE.SphereGeometry(headS * 1.06, 20, 12, 0, TAU, 0, Math.PI * 0.55), hairM); cap.position.set(0, headY + 0.01, -0.012); cap.rotation.x = -0.25; root.add(cap); }

  /* ---- arms ---- */
  const armM = M({color: L.armCol, emissive: 0x200004, roughness: 0.8});
  const clawM = M({color: L.claw, roughness: 0.4});
  const handSkin = human ? skin : armM;
  const arms = [];
  const armLen = human ? 0.62 : 2.1 * H / 3.1;
  const pairs = L.arms === 4 ? [[0, 1], [1, 0.78]] : [[0, 1]];
  for (const [pi, k] of pairs) for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set((human ? 0.27 : 0.82 * R / 1.05) * s * (pi ? 0.92 : 1), H - (human ? 0.08 : 0.25) - pi * 0.6, 0); root.add(sh);
    const upper = new THREE.Group(); sh.add(upper);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(human ? 0.06 : 0.1, human ? 0.05 : 0.07, 1, 10), armM); up.geometry.translate(0, -0.5, 0); up.scale.y = armLen * k; up.castShadow = true; upper.add(up);
    const hand = new THREE.Group(); hand.position.y = -armLen * k - 0.05; upper.add(hand);
    if (human) { const palm = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), handSkin); hand.add(palm); }
    const claws = new THREE.Group(); hand.add(claws);
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.42, 6), clawM); c.position.set((i - 1.5) * 0.05, -0.2, 0.05); c.rotation.x = 0.35; claws.add(c); }
    if (human) claws.scale.setScalar(0.001);
    arms.push({sh, up, hand, claws, k, lower: !!pi});
  }
  const light = new THREE.PointLight(L.light, 10, 9, 1.6); light.position.set(0, H * 0.75, 0.6); root.add(light);
  const robeEm = new THREE.Color(...L.robeEm), robeEm2 = new THREE.Color(...(L.robeEm2 || L.robeEm)), tmpC = new THREE.Color();

  const update = (t, dt, B) => {
    const rv = human ? (B.reveal || 0) : 1;
    const p = robeG.attributes.position.array, wav = human ? 0.03 + 0.1 * rv : 0.13;
    for (let i = 0; i < p.length; i += 3) {
      const y = base[i + 1] - hem, k = 1 - y / (H - hem);
      p[i] = base[i] * (1 + 0.12 * k * (human ? rv : 1)) + Math.sin(t * 2.3 + y * 2.1 + base[i + 2] * 3) * wav * k;
      p[i + 2] = base[i + 2] * (1 + 0.12 * k * (human ? rv : 1)) + Math.cos(t * 1.9 + y * 1.7 + base[i] * 3) * wav * k;
    }
    robeG.attributes.position.needsUpdate = true;
    tatters.forEach((m, i) => { m.rotation.x = Math.sin(t * 3 + i) * 0.35; });
    hair.forEach((h, i) => { h.rotation.x = (human ? -0.08 - 0.9 * rv : -0.15) + Math.sin(t * (1.6 + rv * 4) + i * 0.7) * (0.12 + rv * 0.2); });
    if (human) {
      for (const a of arms) { a.up.scale.y = lerp(armLen, 1.9, ease(rv)); a.hand.position.y = -a.up.scale.y - 0.05; a.claws.scale.setScalar(Math.max(0.001, ease(seg(rv, 0.3, 1)))); }
      for (const m of mouths) { m.mouth.scale.set(1 + rv * 1.6, 1 + rv * 14, 1); m.mouth.position.y = -0.08 - rv * 0.07; m.mouthMat.emissive.setRGB(0.5 * rv, 0, 0.02 * rv); m.teeth.visible = rv > 0.2; m.teeth.scale.set(1 + rv * 1.4, 1 + rv * 2, 1); }
      eyeMat.emissiveIntensity = rv * (3 + (B.glow || 0) * 9);
    }
    // arm poses by state (the first pair leads, a second pair follows a beat behind)
    const st = B.anim || B.state, bt = B.t || 0, wm = B.phase === 2 ? 0.8 : 1;
    let lx = -0.15 + Math.sin(t * 1.3) * 0.1, rx = -0.15 + Math.sin(t * 1.3 + 1) * 0.1, lz = -0.25, rz = 0.25, mx = 0, my = 0;
    if (st === 'swipe') {
      const w = (B.swW || 0.72) * wm, side = (B.swipeSide || 1); const k = bt < w ? ease(bt / w) : 1 - ease(seg(bt, w, w + 0.22));
      if (side > 0) { rx = lerp(-0.2, -2.7, k); rz = lerp(0.25, 1.1, k) - (bt > w ? 1.4 * seg(bt, w, w + 0.22) : 0); } else { lx = lerp(-0.2, -2.7, k); lz = lerp(-0.25, -1.1, k) + (bt > w ? 1.4 * seg(bt, w, w + 0.22) : 0); }
    } else if (st === 'lunge' || st === 'bite') { lx = rx = 0.9; lz = -0.6; rz = 0.6; }
    else if (st === 'barrage') { const k = Math.sin(bt * 10.5) * 0.5 + 0.5; rx = lerp(0.6, -1.9, k); lx = -1.2; }
    else if (st === 'beam') { lx = rx = -0.6; lz = -1.1; rz = 1.1; mx = -0.15; }
    else if (st === 'wail' || st === 'transition' || st === 'rise' || st === 'channel') { lz = -1.5; rz = 1.5; lx = rx = -0.4; mx = -0.45; if (st === 'channel') { lx = rx = -2.6; lz = -0.4; rz = 0.4; } }
    else if (st === 'stun') { lx = rx = -2.3; lz = 0.5; rz = -0.5; my = Math.sin(t * 30) * 0.08; }
    else if (st === 'stagger') { lx = rx = 0.2; lz = -0.05; rz = 0.05; mx = 0.5; }
    else if (st === 'dying') { lz = -2.2; rz = 2.2; mx = -0.7; }
    else if (st === 'disguise') { lx = -0.55; lz = -0.12; rx = -0.9; rz = 0.35; mx = 0.15; } // seated, phone to her ear
    const phoneArm = human && st === 'disguise' ? arms[1] : null;
    for (const a of arms) {
      if (a === phoneArm) continue;
      const left = a.sh.position.x < 0, r = a.lower ? 6 : 12;
      let x = left ? lx : rx, z = left ? lz : rz;
      if (a.lower) { x = x * 0.85 + 0.25; z = z * 0.8 + (left ? -0.35 : 0.35); }
      a.sh.rotation.x = damp(a.sh.rotation.x, x, r, dt); a.sh.rotation.z = damp(a.sh.rotation.z, z, r, dt);
    }
    if (phoneArm) { const ra = phoneArm; ra.sh.rotation.x = damp(ra.sh.rotation.x, -2.5, 10, dt); ra.sh.rotation.z = damp(ra.sh.rotation.z, -0.9, 10, dt); }
    for (const m of masks) { m.rotation.x = damp(m.rotation.x, mx, 8, dt); m.rotation.z = my; }
  };
  const setGlow = (glow, flash, reveal = 1) => {
    if (!human) eyeMat.emissiveIntensity = 3 + glow * 9;
    light.intensity = (human ? reveal : 1) * (6 + glow * 14);
    tmpC.copy(robeEm).lerp(robeEm2, reveal); robeMat.emissive.setRGB(tmpC.r + flash * 1.2, tmpC.g + flash * 0.9, tmpC.b + flash * 0.8);
  };
  const setOpacity = o => { for (const m of [...mats, hairM]) { const tr = o < 1 || m === robeMat && !human; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = m === robeMat ? (human ? 1 : 0.96) * o : o; } };
  const eyeWorld = out => (eyeRef ? eyeRef.getWorldPosition(out) : out.set(root.position.x, root.position.y + headY, root.position.z));
  // phone for the woman on the train
  let phone = null;
  if (human) { phone = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.01), new THREE.MeshStandardMaterial({color: 0xd8c0c8, metalness: 0.4, roughness: 0.3}));
    phone.position.set(0, 0.02, 0.04); arms[1].hand.add(phone); }
  return {root, update, setGlow, setOpacity, eyeWorld, light, look: L, headY, phone};
}
