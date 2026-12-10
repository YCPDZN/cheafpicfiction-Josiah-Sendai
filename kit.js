// Sendai — shared kit: maths helpers, Josiah's model, chains, particles, synthesised audio.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {BN} from './poses.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
export const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
export const dampA = (a, b, l, dt) => a + wrap(b - a) * (1 - Math.exp(-l * dt));
export const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
export const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
export const rnd = (a, b) => a + Math.random() * (b - a);

export function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = {g, c}; return t;
}

/* ---------------- Josiah model ---------------- */
export function makeJosiah(model) {
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  const holder = new THREE.Group(); holder.add(model);
  const bones = {}; for (const n of BN) bones[n] = model.getObjectByName(n) || null;
  const J = {holder, model, bones};
  const tip = new THREE.Vector3(0, -0.1, 0.03);
  J.handR = out => bones.Hand_R ? bones.Hand_R.localToWorld(out.copy(tip)) : out.set(holder.position.x, 1, holder.position.z);
  J.handL = out => bones.Hand_L ? bones.Hand_L.localToWorld(out.copy(tip)) : out.set(holder.position.x, 1, holder.position.z);
  // props in his right hand: hot canned coffee and a 2018 smartphone
  const hand = bones.Hand_R || holder;
  const can = new THREE.Group();
  can.add(new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.12, 16), new THREE.MeshStandardMaterial({color: 0x6b3a1e, metalness: 0.6, roughness: 0.35})));
  can.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0345, 0.0345, 0.045, 16), new THREE.MeshStandardMaterial({color: 0xe8c25e, metalness: 0.7, roughness: 0.3})));
  can.position.set(0, -0.12, 0.07); can.visible = false; hand.add(can); J.can = can;
  const phone = new THREE.Group();
  phone.add(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.15, 0.009), new THREE.MeshStandardMaterial({color: 0x111111, metalness: 0.5, roughness: 0.3})));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.135), new THREE.MeshBasicMaterial({color: 0xcfe3ff})); scr.position.z = -0.0052; scr.rotation.y = Math.PI; phone.add(scr);
  phone.position.set(0, -0.15, 0.06); phone.rotation.x = -Math.PI / 2; phone.visible = false; hand.add(phone); J.phone = phone;
  return J;
}

/* ---------------- golden afterimages: skinned clones frozen in Josiah's pose ---------------- */
export function makeGhosts(scene, J, n) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const model = SkeletonUtils.clone(J.model), holder = new THREE.Group(); holder.add(model); holder.visible = false;
    const mat = new THREE.MeshBasicMaterial({color: 0xffc04a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false});
    model.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
    const bones = {}; for (const nm of BN) bones[nm] = model.getObjectByName(nm);
    scene.add(holder); list.push({holder, mat, bones, life: 0});
  }
  let next = 0; const LIFE = 0.3;
  return {
    spawn(col, back = 0) {
      const g = list[next]; next = (next + 1) % n;
      g.holder.position.copy(J.holder.position); g.holder.rotation.copy(J.holder.rotation);
      if (back) { g.holder.position.x -= Math.sin(J.holder.rotation.y) * back; g.holder.position.z -= Math.cos(J.holder.rotation.y) * back; }
      for (const nm of BN) { const a = J.bones[nm], b = g.bones[nm]; if (a && b) { b.quaternion.copy(a.quaternion); b.position.copy(a.position); } }
      g.mat.color.set(col || 0xffc04a); g.life = LIFE; g.holder.visible = true; g.holder.updateMatrixWorld(true);
    },
    burst(k) { for (let i = 0; i < k; i++) this.spawn(0xfff0b0, (i + 1) * 0.22); },
    update(dt) { for (const g of list) { if (!g.holder.visible) continue; g.life -= dt; g.mat.opacity = Math.max(0, g.life / LIFE) ** 1.5 * 0.42; if (g.life <= 0) g.holder.visible = false; } }
  };
}

/* ---------------- ribbon trail behind a chain tip ---------------- */
export class Trail {
  constructor(scene, color = 0xffcf5a) {
    this.N = 22; this.pts = []; this.life = 0.16; this.c = new THREE.Color(color);
    this.pos = new Float32Array(this.N * 6); this.col = new Float32Array(this.N * 6);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const idx = []; for (let i = 0; i < this.N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx); g.setDrawRange(0, 0); this.g = g;
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
    this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.v = new THREE.Vector3();
  }
  update(p, dt, cam) {
    for (const q of this.pts) q.age += dt;
    if (p) this.pts.unshift({p: p.clone(), age: 0});
    while (this.pts.length && (this.pts.length > this.N || this.pts[this.pts.length - 1].age > this.life)) this.pts.pop();
    const n = this.pts.length;
    if (n < 2) { this.g.setDrawRange(0, 0); return; }
    for (let i = 0; i < n; i++) {
      const q = this.pts[i], nb = this.pts[Math.min(n - 1, i + 1)], pb = this.pts[Math.max(0, i - 1)];
      this.a.subVectors(pb.p, nb.p); this.b.subVectors(cam.position, q.p); this.v.crossVectors(this.a, this.b).normalize();
      const f = Math.max(0, 1 - q.age / this.life), w = 0.22 * f, k = i * 6;
      this.pos[k] = q.p.x + this.v.x * w; this.pos[k + 1] = q.p.y + this.v.y * w; this.pos[k + 2] = q.p.z + this.v.z * w;
      this.pos[k + 3] = q.p.x - this.v.x * w; this.pos[k + 4] = q.p.y - this.v.y * w; this.pos[k + 5] = q.p.z - this.v.z * w;
      const c = f * f; for (let m = 0; m < 2; m++) { this.col[k + m * 3] = this.c.r * c; this.col[k + m * 3 + 1] = this.c.g * c; this.col[k + m * 3 + 2] = this.c.b * c; }
    }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.color.needsUpdate = true; this.g.setDrawRange(0, (n - 1) * 6);
  }
}

/* ---------------- golden chains ---------------- */
export class ChainFX {
  constructor(scene, cap) {
    const g = new THREE.TorusGeometry(0.048, 0.014, 6, 14); g.scale(1.5, 1, 1);
    this.mat = new THREE.MeshStandardMaterial({color: 0xe3ad48, metalness: 1, roughness: 0.25, emissive: 0x5a3200, emissiveIntensity: 1});
    this.mesh = new THREE.InstancedMesh(g, this.mat, cap); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    this.cap = cap; scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.p = new THREE.Vector3(); this.tn = new THREE.Vector3(); this.n = new THREE.Vector3(); this.b = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
  }
  hide() { this.mesh.count = 0; }
  bezier(p0, p1, p2, frac) {
    const len = p0.distanceTo(p1) + p1.distanceTo(p2), total = Math.max(2, Math.floor(len / 0.13)), n = Math.min(this.cap, Math.floor(total * clamp(frac, 0, 1)));
    for (let i = 0; i < n; i++) {
      const u = i / total, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
      this.p.set(a * p0.x + b * p1.x + c * p2.x, a * p0.y + b * p1.y + c * p2.y, a * p0.z + b * p1.z + c * p2.z);
      this.tn.set(2 * (1 - u) * (p1.x - p0.x) + 2 * u * (p2.x - p1.x), 2 * (1 - u) * (p1.y - p0.y) + 2 * u * (p2.y - p1.y), 2 * (1 - u) * (p1.z - p0.z) + 2 * u * (p2.z - p1.z)).normalize();
      this.n.crossVectors(this.tn, Math.abs(this.tn.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : this.up).normalize(); this.b.crossVectors(this.n, this.tn);
      if (i & 1) this.m.makeBasis(this.tn, this.b, this.n); else this.m.makeBasis(this.tn, this.n, this.b);
      this.m.setPosition(this.p); this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/* ---------------- particles, rings, projectiles, beams ---------------- */
export function buildFX(scene) {
  const N = 600, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = canvasTex(32, 32, (c) => { const r = c.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 32, 32); });
  const pts = new THREE.Points(g, new THREE.PointsMaterial({size: 0.12, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  pts.frustumCulled = false; scene.add(pts);
  for (let i = 0; i < N; i++) pos[i * 3 + 1] = -99;
  let head = 0; const c = new THREE.Color();
  const spark = (x, y, z, color, spd = 1) => {
    const i = head; head = (head + 1) % N; c.set(color);
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    vel[i * 3] = rnd(-1, 1) * spd; vel[i * 3 + 1] = rnd(0.2, 1.4) * spd; vel[i * 3 + 2] = rnd(-1, 1) * spd; life[i] = rnd(0.5, 1.1);
  };
  const burst = (x, y, z, n, color, spd) => { for (let i = 0; i < n; i++) spark(x, y, z, color, spd); };
  let emberT = 0;
  const ringPool = [];
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false}));
    m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); ringPool.push(m); }
  // projectile pools: the cursed suitcase, a curse orb, and an arrow (or bone needle)
  const pools = {case: [], orb: [], arrow: []};
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshStandardMaterial({color: 0x2a0508, emissive: 0xff1a2a, emissiveIntensity: 1.4, transparent: true, opacity: 0.85, roughness: 0.6});
    const m = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.22), mat); const h = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.04), mat); h.position.y = 0.23; m.add(b, h);
    m.visible = false; m.userData.mat = mat; scene.add(m); pools.case.push(m);
  }
  for (let i = 0; i < 10; i++) {
    const mat = new THREE.MeshBasicMaterial({color: 0xff2a3a}), halo = new THREE.MeshBasicMaterial({color: 0xff2a3a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false});
    const m = new THREE.Group(); m.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), mat)); m.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), halo));
    m.visible = false; m.userData.mat = mat; m.userData.halo = halo; scene.add(m); pools.orb.push(m);
  }
  for (let i = 0; i < 14; i++) {
    const mat = new THREE.MeshBasicMaterial({color: 0xff3a2a});
    const m = new THREE.Group(); const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 6), mat); shaft.rotation.x = Math.PI / 2; m.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 6), mat); tip.rotation.x = Math.PI / 2; tip.position.z = 0.7; m.add(tip);
    m.visible = false; m.userData.mat = mat; scene.add(m); pools.arrow.push(m);
  }
  // laser beams: a hot core inside a soft sheath, plus a thin aiming line for the wind-up
  const beams = [];
  for (let i = 0; i < 2; i++) {
    const grp = new THREE.Group(); grp.visible = false; scene.add(grp);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 14, 1, true), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false}));
    const sheath = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 14, 1, true), new THREE.MeshBasicMaterial({color: 0x9b4dff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
    const aim = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), new THREE.MeshBasicMaterial({color: 0xff3050, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false}));
    for (const m of [core, sheath, aim]) { m.geometry.translate(0, 0.5, 0); m.geometry.rotateX(Math.PI / 2); m.frustumCulled = false; grp.add(m); }
    beams.push({grp, core, sheath, aim});
  }
  return {
    spark, burst,
    ringMesh(color) { const m = ringPool.find(r => !r.visible); if (m) { m.material.color.set(color); m.material.opacity = 0.9; } return m; },
    shotMesh(type = 'case', color) {
      const m = pools[type].find(x => !x.visible); if (!m) return null;
      if (color !== undefined) { if (type === 'case') m.userData.mat.emissive.set(color); else m.userData.mat.color.set(color); if (m.userData.halo) m.userData.halo.color.set(color); }
      return m;
    },
    // draw beam i from point `from` to point `to`. mode: 'aim' (thin sighting line, k = charge) | 'fire' (k = intensity) | null
    beam(i, mode, from, to, width, color, k = 1) {
      const b = beams[i]; if (!mode) { b.grp.visible = false; return; }
      const len = from.distanceTo(to);
      b.grp.visible = true; b.grp.position.copy(from); b.grp.lookAt(to);
      b.aim.visible = mode === 'aim'; b.core.visible = b.sheath.visible = mode === 'fire';
      if (mode === 'aim') { const w = 0.02 + 0.035 * k; b.aim.scale.set(w, w, len); b.aim.material.opacity = 0.25 + 0.6 * k; b.aim.material.color.set(color); }
      else { b.core.scale.set(width * 0.3 * k, width * 0.3 * k, len); b.sheath.scale.set(width * k, width * k, len); b.sheath.material.color.set(color); b.sheath.material.opacity = 0.6 * k; b.core.material.opacity = k; }
    },
    update(dt, embers, bounds) {
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue; life[i] -= dt;
        vel[i * 3 + 1] -= 2.2 * dt * 0.3;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        const f = Math.max(0, Math.min(1, life[i] * 1.5)); col[i * 3] *= 0.985 + 0.015 * f; col[i * 3 + 1] *= 0.97; col[i * 3 + 2] *= 0.97;
        if (life[i] <= 0) pos[i * 3 + 1] = -99;
      }
      if (embers) { emberT -= dt; if (emberT <= 0) { emberT = 0.06; const B = bounds || {x1: -16, x2: 16, z1: -10, z2: 10, ember: 0x8a1010};
        spark(rnd(B.x1, B.x2), rnd(0, 1), rnd(B.z1, B.z2), B.ember || 0x8a1010, 0.25); } }
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    }
  };
}

/* ---------------- sound: everything synthesised ---------------- */
export function makeAudio(shared, S) {
  let ac = shared && shared.ac, out;
  try {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = (S.vol ?? 60) / 100 * 0.9; out.connect(ac.destination);
  } catch (_) { ac = null; }
  const nb = ac ? (() => { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })() : null;
  const now = () => ac.currentTime;
  const env = (g, t, a, peak, dur) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); };
  function tone(f, type, dur, peak, f2, delay = 0, dest = out) { if (!ac) return; const t = now() + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); env(g, t, Math.min(0.02, dur / 4), peak, dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05); }
  function noise(dur, ff, peak, type = 'bandpass', ff2, delay = 0, q = 1) { if (!ac) return; const t = now() + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(ff, t); if (ff2) f.frequency.exponentialRampToValueAtTime(ff2, t + dur); env(g, t, Math.min(0.03, dur / 5), peak, dur); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.05); }
  let amb = null, music = null;
  const A = {
    resume() { try { ac && ac.resume(); } catch (_) {} },
    duck(on) { if (out) out.gain.setTargetAtTime(on ? 0.15 : (S.vol ?? 60) / 100 * 0.9, now(), 0.1); },
    // kind: 'rain' (airport), 'city', 'train', 'wind', 'hospital', 'domain'
    ambient(on, kind = 'rain') {
      if (!ac) return;
      if (amb) { const a = amb; amb = null; a.g.gain.setTargetAtTime(0.0001, now(), 0.5); setTimeout(() => a.nodes.forEach(n => { try { n.stop(); } catch (_) {} }), 1800); }
      if (!on) return;
      const K = {rain: [900, 0.05, 50, 0.02], city: [420, 0.045, 62, 0.012], train: [260, 0.11, 38, 0.06], wind: [600, 0.06, 44, 0.02], hospital: [1800, 0.012, 60, 0.03], domain: [300, 0.07, 36, 0.05]}[kind] || [900, 0.05, 50, 0.02];
      const g = ac.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(1, now(), 0.6); g.connect(out);
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), ng = ac.createGain(); s.buffer = nb; s.loop = true; f.type = 'lowpass'; f.frequency.value = K[0]; ng.gain.value = K[1]; s.connect(f); f.connect(ng); ng.connect(g); s.start();
      const h = ac.createOscillator(), hg = ac.createGain(); h.frequency.value = K[2]; hg.gain.value = K[3]; h.connect(hg); hg.connect(g); h.start();
      const nodes = [s, h];
      if (kind === 'train') { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 1.7; lg.gain.value = 0.05; l.connect(lg); lg.connect(ng.gain); l.start(); nodes.push(l); }
      amb = {g, nodes};
    },
    fightMusic(on, phase = 1, root = 49) {
      if (!ac) return;
      if (music) { const m = music; music = null; m.g.gain.setTargetAtTime(0.0001, now(), 0.4); setTimeout(() => m.nodes.forEach(n => { try { n.stop(); } catch (_) {} }), 1500); }
      if (!on) return;
      const g = ac.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(phase === 2 ? 0.16 : 0.11, now(), 1); g.connect(out);
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = phase === 2 ? 1400 : 700; f.connect(g);
      const nodes = [];
      const base = phase === 2 ? root * 1.122 : root;
      [1, 1.5, 2.0, 2.38].forEach((m, i) => { const o = ac.createOscillator(); o.type = i ? 'sawtooth' : 'square'; o.frequency.value = base * m; o.detune.value = rnd(-8, 8); const og = ac.createGain(); og.gain.value = i ? 0.12 : 0.2; o.connect(og); og.connect(f); o.start(); nodes.push(o); });
      const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = phase === 2 ? 2.2 : 1.1; lg.gain.value = phase === 2 ? 600 : 300; lfo.connect(lg); lg.connect(f.frequency); lfo.start(); nodes.push(lfo);
      music = {g, nodes};
    },
    stop() { A.ambient(false); A.fightMusic(false); if (out) { const o = out; setTimeout(() => o.disconnect(), 1600); } },
    jet() { noise(5.5, 300, 0.12, 'bandpass', 1800, 0, 0.6); tone(2200, 'sine', 5, 0.015, 2600); },
    chime() { tone(784, 'sine', 1.2, 0.12); tone(659, 'sine', 1.4, 0.1, 0, 0.45); },
    doors() { noise(0.8, 700, 0.06, 'bandpass', 1400); },
    buzz() { [0, 0.18, 0.7, 0.88].forEach(d => tone(180, 'square', 0.12, 0.05, 0, d)); },
    buzzHum() { noise(1.6, 120, 0.12, 'lowpass', 90); tone(100, 'sawtooth', 1.4, 0.04); },
    growl(p = 1) { noise(1.3, 160 * p, 0.25, 'lowpass', 500 * p, 0, 6); tone(55 * p, 'sawtooth', 1.4, 0.12, 40 * p); },
    powerDown() { tone(220, 'sawtooth', 1.4, 0.12, 30); noise(0.5, 2000, 0.1, 'highpass'); },
    burst() { noise(0.5, 900, 0.3, 'bandpass', 200); tone(90, 'square', 0.4, 0.2, 40); },
    scream() { noise(1.8, 1200, 0.22, 'bandpass', 3200, 0, 4); tone(420, 'sawtooth', 1.6, 0.08, 980); tone(300, 'sawtooth', 1.6, 0.07, 640); },
    whoosh(p = 1) { noise(0.28, 500 * p, 0.18, 'bandpass', 2200 * p, 0, 1.5); },
    impact() { tone(70, 'sine', 0.7, 0.5, 30); noise(0.5, 400, 0.35, 'lowpass', 100); },
    chains() { for (let i = 0; i < 10; i++) { tone(2400 + rnd(0, 1600), 'triangle', 0.25, 0.04, 0, i * 0.08); } },
    bossSting() { tone(65.4, 'sawtooth', 3.5, 0.15, 61); tone(98, 'sawtooth', 3.5, 0.08, 92); noise(3, 200, 0.12, 'lowpass', 80); },
    hit(heavy, crit) { tone(heavy ? 90 : 150, 'square', 0.18, 0.25, 50); noise(0.15, heavy ? 1500 : 2500, 0.25, 'bandpass'); [3100, 4200].forEach((f, i) => tone(f, 'triangle', 0.3, 0.05, 0, i * 0.02)); if (crit) tone(1200, 'sine', 0.4, 0.1, 600); },
    slam() { tone(55, 'sine', 0.8, 0.5, 28); noise(0.6, 300, 0.4, 'lowpass', 80); },
    chargeUp() { noise(0.45, 300, 0.1, 'bandpass', 1500); },
    roll() { noise(0.3, 400, 0.12, 'lowpass', 200); },
    step() { noise(0.06, 900, 0.04, 'bandpass'); },
    dodge() { tone(1600, 'sine', 0.18, 0.06, 2400); },
    hurt() { tone(160, 'sawtooth', 0.25, 0.15, 70); noise(0.2, 600, 0.2, 'lowpass'); },
    heal() { tone(523, 'sine', 0.5, 0.1); tone(784, 'sine', 0.6, 0.08, 0, 0.08); },
    canOpen() { noise(0.12, 4000, 0.15, 'highpass'); noise(0.3, 1200, 0.05, 'bandpass', 600, 0.1); },
    empty() { tone(140, 'square', 0.12, 0.05); },
    tick() { tone(1800, 'sine', 0.05, 0.05); },
    flash() { noise(0.05, 5000, 0.2, 'highpass'); tone(3000, 'sine', 0.25, 0.05, 6000); },
    shriek() { noise(0.9, 2500, 0.2, 'bandpass', 5000, 0, 5); },
    stagger() { tone(110, 'square', 0.5, 0.15, 60); },
    bossWind() { noise(0.6, 150, 0.12, 'lowpass', 400, 0, 4); },
    claw() { noise(0.2, 3000, 0.15, 'bandpass', 900, 0, 2); },
    throwCase() { noise(0.25, 700, 0.12, 'bandpass', 1600); },
    death() { tone(196, 'sine', 3, 0.12, 98); tone(147, 'sine', 3, 0.1, 73); },
    perfect() { tone(1318, 'sine', 0.5, 0.09); tone(1760, 'sine', 0.6, 0.07, 0, 0.06); noise(0.3, 5000, 0.05, 'highpass'); },
    victoryTone() { [392, 494, 587, 784].forEach((f, i) => tone(f, 'triangle', 2.4, 0.07, 0, i * 0.25)); },
    beamCharge(d = 1) { tone(180, 'sawtooth', d, 0.06, 1400); noise(d, 400, 0.06, 'bandpass', 3000, 0, 3); },
    beamFire() { tone(90, 'sawtooth', 0.6, 0.2, 60); noise(0.6, 2400, 0.25, 'bandpass', 800, 0, 1); tone(1400, 'square', 0.4, 0.04, 700); },
    arrow() { noise(0.18, 3200, 0.1, 'bandpass', 1200, 0, 3); tone(900, 'triangle', 0.1, 0.03, 500); },
    bite() { noise(0.12, 1800, 0.25, 'bandpass', 500); tone(120, 'square', 0.15, 0.15, 60); },
    laugh(p = 1) { for (let i = 0; i < 5; i++) { tone(110 * p * (1 - i * 0.04), 'sawtooth', 0.16, 0.08, 90 * p, i * 0.19); noise(0.14, 500 * p, 0.08, 'bandpass', 300 * p, i * 0.19, 4); } },
    stationChime() { [659, 784, 988, 784, 880, 1175].forEach((f, i) => tone(f, 'sine', 0.7, 0.07, 0, i * 0.32)); },
    trainBrake() { noise(2.4, 3600, 0.05, 'bandpass', 2200, 0, 8); tone(2600, 'sine', 2.2, 0.015, 2300); },
    beep() { tone(1046, 'sine', 0.14, 0.05); },
    clap() { noise(0.07, 1600, 0.4, 'bandpass', 1100, 0, 1.2); noise(0.45, 1200, 0.05, 'bandpass', 700, 0.03, 1); },
    alarm() { [0, 0.5, 1, 1.5].forEach(d => { tone(880, 'square', 0.25, 0.04, 0, d); tone(660, 'square', 0.25, 0.04, 0, d + 0.25); }); },
    ritual() { tone(55, 'sine', 2.5, 0.12, 52); tone(82.4, 'triangle', 2.5, 0.05); noise(2.2, 180, 0.06, 'lowpass', 90); },
    qte() { tone(1760, 'square', 0.12, 0.06); tone(2349, 'square', 0.12, 0.05, 0, 0.1); },
    crack() { noise(0.5, 900, 0.35, 'bandpass', 200, 0, 1); tone(60, 'sine', 1.2, 0.35, 28); noise(1.5, 300, 0.1, 'lowpass', 60, 0.2); }
  };
  return A;
}
