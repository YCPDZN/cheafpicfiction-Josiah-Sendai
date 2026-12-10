// Sendai — the places. Every world returns the same interface:
//   bounds {x1,x2,z1,z2}, circles [[x,z,r]], boxes [[x1,z1,x2,z2]], optional extra(x,z,rad) and camClamp(v),
//   update(t,dt), lights(mode) with modes normal | flicker | dark | red | restore, and a flashLight for the phone camera.
import * as THREE from 'three';
import {TAU, clamp, lerp, damp, ease, seg, rnd, canvasTex} from './kit.js';

const std = (c, o = {}) => new THREE.MeshStandardMaterial({color: c, roughness: 0.8, ...o});
const sunLight = (scene, col, I, x, y, z, ext) => {
  const s = new THREE.DirectionalLight(col, I); s.position.set(x, y, z); s.castShadow = true; s.shadow.mapSize.set(1024, 1024);
  Object.assign(s.shadow.camera, {left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 60}); s.shadow.bias = -0.0005; scene.add(s); s.target.position.set(x * 0.2, 0, z * 0.2); scene.add(s.target); return s;
};
function textTex(w, h, bg, lines) {
  return canvasTex(w, h, (g) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } for (const [txt, font, col, x, y, align] of lines) { g.font = font; g.fillStyle = col; g.textAlign = align || 'left'; g.textBaseline = 'middle'; g.fillText(txt, x, y); } });
}
const signMesh = (scene, tex, w, h, x, y, z, ry = 0, emissive = true) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), emissive ? new THREE.MeshBasicMaterial({map: tex, transparent: true}) : new THREE.MeshStandardMaterial({map: tex})); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
};
const rainTexture = () => canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const x = Math.random() * w, y = Math.random() * h, l = 6 + Math.random() * 22; g.strokeStyle = `rgba(200,215,255,${0.08 + Math.random() * 0.25})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1, y + l); g.stroke(); } });
function vendTex() {
  return canvasTex(256, 512, (g) => {
    g.fillStyle = '#e8edf2'; g.fillRect(0, 0, 256, 512); g.fillStyle = '#0d1b33'; g.fillRect(14, 14, 228, 300);
    const cols = ['#6b3a1e', '#e0b04e', '#2e7bd8', '#d23b2b', '#2b9a5a', '#f2f2f2'];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { g.fillStyle = cols[(r * 2 + c) % 6]; g.fillRect(24 + c * 37, 30 + r * 96, 24, 52); g.fillStyle = '#fff'; g.fillRect(22 + c * 37, 88 + r * 96, 30, 14);
      g.fillStyle = r === 0 ? '#d81e2a' : '#1e6ad8'; g.fillRect(22 + c * 37, 104 + r * 96, 30, 6); g.fillStyle = '#111'; g.font = '10px sans-serif'; g.fillText(r === 2 ? '160' : '130', 26 + c * 37, 99 + r * 96); }
    g.fillStyle = '#d81e2a'; g.font = '700 20px "Zen Kaku Gothic New", sans-serif'; g.fillText('あったか〜い', 20, 340);
    g.fillStyle = '#1e6ad8'; g.fillText('つめた〜い', 140, 340); g.fillStyle = '#222'; g.fillRect(30, 420, 196, 50);
  });
}
function vending(scene, tex, x, z, ry) {
  const v = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.85, 1.0), [std(0xdfe4ea), std(0xdfe4ea), std(0xdfe4ea), std(0xdfe4ea), new THREE.MeshStandardMaterial({map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.7}), std(0xdfe4ea)]);
  v.rotation.y = ry; v.position.set(x, 0.93, z); v.castShadow = true; scene.add(v); return v;
}

/* ================= Prologue: Sendai Airport arrivals hall ================= */
export const CAROUSEL = {x1: -3.6, x2: 3.6, z: -7, r: 1.75};
const COLUMNS = [[-9, -2.5], [9, -2.5], [-9, 5.5], [9, 5.5]];
export function carouselPoint(u) {
  // stadium-shaped belt: two straights (z = -7 ± 1.25) joined by semicircles
  const L = CAROUSEL.x2 - CAROUSEL.x1, r = 1.25, per = 2 * L + TAU * r; let s = ((u % 1) + 1) % 1 * per;
  if (s < L) return [CAROUSEL.x2 - s, CAROUSEL.z - r, Math.PI / 2];
  s -= L; if (s < Math.PI * r) { const a = s / r; return [CAROUSEL.x1 - Math.sin(a) * r, CAROUSEL.z - Math.cos(a) * r, Math.PI / 2 + a]; }
  s -= Math.PI * r; if (s < L) return [CAROUSEL.x1 + s, CAROUSEL.z + r, -Math.PI / 2];
  s -= L; const a = s / r; return [CAROUSEL.x2 + Math.sin(a) * r, CAROUSEL.z + Math.cos(a) * r, -Math.PI / 2 + a];
}


export function buildAirport(scene) {
  const W = {flicker: 0, mode: 'normal', lid: 0, doorK: 0, ambient: 'rain'};
  W.bounds = {x1: -18.6, x2: 18.6, z1: -11.8, z2: 11.8};
  W.circles = COLUMNS.map(([x, z]) => [x, z, 0.65]);
  W.boxes = [[-16.4, 3.6, -11.6, 9.3]];  // seating block
  W.extra = (x, z, rad) => {  // the carousel is a stadium shape
    const px = clamp(x, CAROUSEL.x1, CAROUSEL.x2), dx = x - px, dz = z - CAROUSEL.z, d = Math.hypot(dx, dz), m = CAROUSEL.r + rad;
    if (d < m && d > 0) { x = px + dx / d * m; z = CAROUSEL.z + dz / d * m; }
    return [x, z];
  };
  scene.add(new THREE.HemisphereLight(0x8a90a0, 0x140808, 0.75));
  const sun = new THREE.DirectionalLight(0xdfe6ff, 0.55); sun.position.set(-6, 14, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, {left: -22, right: 22, top: 16, bottom: -16, near: 1, far: 40}); sun.shadow.bias = -0.0005; scene.add(sun);
  // floor: polished terrazzo tiles
  const floorTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#5d5b58'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${200 + Math.random() * 55 | 0},${190 + Math.random() * 60 | 0},${180 + Math.random() * 60 | 0},${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = 'rgba(20,20,20,.55)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(10, 6.5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 26), std(0xffffff, {map: floorTex, roughness: 0.32, metalness: 0.15})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // a yellow tactile guide strip leading from the gate to the carousel
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 17), std(0xd7b41c, {roughness: 0.6})); strip.rotation.x = -Math.PI / 2; strip.position.set(1.6, 0.005, 3.2); scene.add(strip);
  // ceiling
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(40, 26), std(0x2b2c30)); ceil.rotation.x = Math.PI / 2; ceil.position.y = 7.2; scene.add(ceil);
  // walls
  const wallM = std(0x8c8a86, {roughness: 0.9});
  const wall = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallM); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); return m; };
  wall(26, 7.2, -20, 3.6, 0, Math.PI / 2); wall(26, 7.2, 20, 3.6, 0, -Math.PI / 2);
  wall(18, 7.2, -11, 3.6, 13, Math.PI); wall(18, 7.2, 11, 3.6, 13, Math.PI); wall(4, 3.8, 0, 5.3, 13, Math.PI);
  for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.4, 0.3), wallM); post.position.set(1.75 * s, 1.7, 13); scene.add(post); }
  // the jet-bridge corridor behind the arrival gate
  const corr = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.4, 10), new THREE.MeshStandardMaterial({color: 0xb8bcc4, side: THREE.BackSide, roughness: 0.7})); corr.position.set(0, 1.7, 18.1); scene.add(corr);
  const corrLight = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 8), new THREE.MeshBasicMaterial({color: 0xffffff})); corrLight.position.set(0, 3.35, 18.1); scene.add(corrLight);
  // north glass wall onto the apron, with rain
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(40, 6.4), new THREE.MeshBasicMaterial({color: 0x0b1424, transparent: true, opacity: 0.32, depthWrite: false})); glass.position.set(0, 3.6, -13); scene.add(glass);
  const rainTex = rainTexture();
  rainTex.wrapS = rainTex.wrapT = THREE.RepeatWrapping; rainTex.repeat.set(8, 1.5);
  const rain = new THREE.Mesh(new THREE.PlaneGeometry(40, 6.4), new THREE.MeshBasicMaterial({map: rainTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})); rain.position.set(0, 3.6, -12.95); scene.add(rain);
  const mull = std(0x2a2c30, {metalness: 0.6, roughness: 0.4});
  for (let x = -20; x <= 20; x += 4) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 6.4, 0.14), mull); m.position.set(x, 3.6, -13); scene.add(m); }
  const sill = new THREE.Mesh(new THREE.BoxGeometry(40, 0.4, 0.4), mull); sill.position.set(0, 0.2, -13); scene.add(sill);
  // the apron outside: wet tarmac, sodium floodlights, taxiway lights
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(220, 120), std(0x0d0f12, {roughness: 0.25, metalness: 0.3})); apron.rotation.x = -Math.PI / 2; apron.position.set(0, -0.05, -73); scene.add(apron);
  const apronLight = new THREE.PointLight(0xffb060, 40, 60, 1.4); apronLight.position.set(-10, 14, -34); scene.add(apronLight);
  const tl = [], tc = [];
  for (let i = 0; i < 70; i++) { tl.push(-80 + i * 2.4, 0.15, -40 - (i % 2) * 6); const blue = i % 2; tc.push(blue ? 0.2 : 1, blue ? 0.4 : 0.8, blue ? 1 : 0.3); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tl, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3));
  scene.add(new THREE.Points(tg, new THREE.PointsMaterial({size: 0.35, vertexColors: true})));
  for (const x of [-30, -6, 18]) { const pole = new THREE.Mesh(new THREE.BoxGeometry(0.3, 14, 0.3), std(0x222222)); pole.position.set(x, 7, -48); scene.add(pole);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.4, 0.8), new THREE.MeshBasicMaterial({color: 0xffc27a})); lamp.position.set(x, 14, -47.6); scene.add(lamp); }
  // the airliner
  const plane = new THREE.Group(); const pw = std(0xdfe2e6, {roughness: 0.4, metalness: 0.2});
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 34, 20), pw); fus.rotation.z = Math.PI / 2; plane.add(fus);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.9, 20, 14), pw); nose.scale.set(1.8, 1, 1); nose.position.x = 17; plane.add(nose);
  const tailc = new THREE.Mesh(new THREE.ConeGeometry(1.9, 6, 20), pw); tailc.rotation.z = Math.PI / 2; tailc.position.x = -20; plane.add(tailc);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(5, 6, 0.3), std(0x1c3f7a)); fin.position.set(-19, 4, 0); fin.rotation.z = -0.35; plane.add(fin);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(6, 0.35, 34), pw); wing.position.set(1, -0.7, 0); wing.rotation.y = 0.25; plane.add(wing);
  for (const z of [-6, 6]) { const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.2, 14), std(0xb8bcc2)); eng.rotation.z = Math.PI / 2; eng.position.set(2.2, -1.7, z); plane.add(eng); }
  const winStrip = new THREE.Mesh(new THREE.BoxGeometry(26, 0.22, 3.9), new THREE.MeshBasicMaterial({color: 0xffe2a4})); winStrip.position.set(1, 0.55, 0); plane.add(winStrip);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({color: 0xff2020})); beacon.position.set(0, 2, 0); plane.add(beacon);
  plane.position.set(-46, 3.4, -30); scene.add(plane); W.plane = plane;
  // columns
  const colM = std(0xb9b6b0, {roughness: 0.6});
  for (const [x, z] of COLUMNS) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 7.2, 20), colM); c.position.set(x, 3.6, z); c.castShadow = c.receiveShadow = true; scene.add(c); }
  // fluorescent strips + hall lights
  const tubeM = new THREE.MeshStandardMaterial({color: 0xffffff, emissive: 0xeaf2ff, emissiveIntensity: 2.2});
  for (let x = -15; x <= 15; x += 6) for (let z = -9; z <= 9; z += 6) { const t = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.07, 0.3), tubeM); t.position.set(x, 7.1, z); scene.add(t); }
  const hall = [[-9, 5.8, -6], [9, 5.8, -6], [-9, 5.8, 6], [9, 5.8, 6]].map(p => { const l = new THREE.PointLight(0xe6eeff, 45, 26, 1.4); l.position.set(...p); scene.add(l); return l; });
  // arrival gate: frosted doors and sign
  const doorM = new THREE.MeshStandardMaterial({color: 0x9fb3c4, transparent: true, opacity: 0.55, roughness: 0.2, metalness: 0.2});
  const doors = [-1, 1].map(s => { const d = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.8, 0.06), doorM); d.position.set(0.75 * s, 1.4, 12.95); scene.add(d); return d; });
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.4, 0.3), mull); doorFrame.position.set(0, 3.0, 12.9); scene.add(doorFrame);
  const sign = (text, sub, w, h, x, y, z, ry) => {
    const tex = canvasTex(1024, 256, (g, cw, ch) => { g.fillStyle = '#16171a'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#f2c230'; g.font = '700 110px "Zen Kaku Gothic New", sans-serif'; g.textBaseline = 'middle'; g.fillText(text, 40, 100);
      g.font = '600 64px "Zen Kaku Gothic New", sans-serif'; g.fillStyle = '#ffffff'; g.fillText(sub, 44, 200); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: tex})); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
  };
  sign('到着口', 'Arrival Gate', 3.2, 0.8, 0, 3.7, 12.85, Math.PI);
  sign('手荷物受取所', 'Baggage Claim', 4, 1, 0, 5.4, -3.5, 0);
  sign('出口  ➜', 'Exit · Taxi · Bus', 3.2, 0.8, -12, 5.4, 10, 0);
  // the arrivals board on the east wall
  const board = canvasTex(1024, 640, () => {});
  const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), new THREE.MeshBasicMaterial({map: board})); boardMesh.position.set(19.9, 4.2, 0); boardMesh.rotation.y = -Math.PI / 2; scene.add(boardMesh);
  const rows = [['21:40', '1182', '札幌(新千歳)', 'Sapporo', '到着', 'Arrived'], ['22:05', '3127', '大阪(伊丹)', 'Osaka-Itami', '到着', 'Arrived'], ['22:30', '0771', '台北(桃園)', 'Taipei', '到着', 'Arrived'],
    ['22:55', '1406', '福岡', 'Fukuoka', '到着', 'Arrived'], ['23:20', '0254', 'ソウル(仁川)', 'Seoul', '到着', 'Arrived'], ['23:45', '0113', '成田', 'Narita', '到着', 'Arrived']];
  W.board = mode => {
    const g = board.userData.g; g.fillStyle = '#050608'; g.fillRect(0, 0, 1024, 640);
    g.fillStyle = mode === 'sukuna' ? '#ff2a36' : '#ffb21e'; g.font = '700 54px "Zen Kaku Gothic New", sans-serif'; g.textBaseline = 'middle';
    g.fillText(mode === 'sukuna' ? '両面宿儺' : '到着  Arrivals', 36, 52); g.font = '500 30px "Zen Kaku Gothic New", sans-serif'; g.fillText(mode === 'sukuna' ? '待っている' : '14 Nov 2018  23:52', 700, 52);
    g.fillStyle = '#333'; g.fillRect(20, 92, 984, 2);
    g.fillStyle = '#9a9a9a'; g.font = '500 24px "Zen Kaku Gothic New", sans-serif'; ['時刻 Time', '便名 Flight', '出発地 From', '備考 Remarks'].forEach((h, i) => g.fillText(h, [36, 190, 360, 760][i], 120));
    const glyph = '両面宿儺待人怨霊死来見';
    rows.forEach((r, i) => {
      const y = 182 + i * 72;
      if (mode === 'glitch' && Math.random() < 0.6) { g.fillStyle = '#ff2a36'; g.font = '700 40px "Zen Kaku Gothic New", sans-serif'; let s = ''; for (let k = 0; k < 18; k++) s += glyph[Math.random() * glyph.length | 0]; g.fillText(s, 36, y); return; }
      if (mode === 'sukuna') { g.fillStyle = i % 2 ? '#ff2a36' : '#b0121c'; g.font = '700 44px "Zen Kaku Gothic New", sans-serif'; g.fillText('両面宿儺 両面宿儺 両面宿儺 両面宿儺', 36, y); return; }
      g.fillStyle = '#ffe9b0'; g.font = '600 38px "Zen Kaku Gothic New", sans-serif'; g.fillText(r[0], 36, y); g.fillText(r[1], 190, y);
      g.font = '600 32px "Zen Kaku Gothic New", sans-serif'; g.fillText(r[2], 360, y - 12); g.font = '400 22px "Zen Kaku Gothic New", sans-serif'; g.fillStyle = '#c9c0a8'; g.fillText(r[3], 360, y + 18);
      const delayed = mode === 'delayed';
      g.fillStyle = delayed ? '#ff5a3a' : '#7fe07f'; g.font = '600 32px "Zen Kaku Gothic New", sans-serif'; g.fillText(delayed ? '運休' : r[4], 760, y - 12); g.font = '400 22px "Zen Kaku Gothic New", sans-serif'; g.fillText(delayed ? 'Suspended' : r[5], 760, y + 18);
    });
    board.needsUpdate = true; W.boardMode = mode;
  };
  W.board('normal');
  // vending machines (hot canned coffee lives here)
  const vend = vendTex();
  for (const z of [-2, 0.2]) vending(scene, vend, -19.5, z, Math.PI / 2);
  // seating rows
  const seatM = std(0x23384f, {roughness: 0.6}), legM = std(0x777777, {metalness: 0.7, roughness: 0.3});
  const seatG = new THREE.BoxGeometry(0.55, 0.08, 0.5), backG = new THREE.BoxGeometry(0.55, 0.55, 0.07);
  const nSeats = 4 * 8, seats = new THREE.InstancedMesh(seatG, seatM, nSeats), backs = new THREE.InstancedMesh(backG, seatM, nSeats), m4 = new THREE.Matrix4();
  let si = 0; for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) { const x = -16 + c * 0.6, z = 4 + r * 1.6; m4.makeTranslation(x, 0.45, z); seats.setMatrixAt(si, m4); m4.makeTranslation(x, 0.75, z + 0.24); backs.setMatrixAt(si, m4); si++; }
  seats.castShadow = backs.castShadow = true; scene.add(seats, backs);
  for (let r = 0; r < 4; r++) { const beam = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.06, 0.08), legM); beam.position.set(-13.9, 0.38, 4 + r * 1.6); scene.add(beam); }
  // luggage trolleys
  for (const [x, z, r] of [[12, 8, 0.4], [13, 8.4, 0.5], [-5, 9, -0.3]]) { const t = new THREE.Group(); const base = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 1), legM); base.position.y = 0.25; const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1, 0.05), legM); back.position.set(0, 0.75, -0.5); t.add(base, back); t.position.set(x, 0, z); t.rotation.y = r; scene.add(t); }
  // weather screen
  const tv = canvasTex(512, 288, (g) => { g.fillStyle = '#0a2a56'; g.fillRect(0, 0, 512, 288); g.fillStyle = '#fff'; g.font = '700 40px "Zen Kaku Gothic New", sans-serif'; g.fillText('仙台  Sendai', 24, 60); g.font = '700 96px "Zen Kaku Gothic New", sans-serif'; g.fillText('7°C', 24, 180); g.font = '500 34px "Zen Kaku Gothic New", sans-serif'; g.fillText('雨  Rain', 260, 160); g.font = '400 24px "Zen Kaku Gothic New", sans-serif'; g.fillText('2018年11月14日 (水) 23:52', 24, 250); });
  const tvm = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.24), new THREE.MeshBasicMaterial({map: tv})); tvm.position.set(-19.9, 3.2, -6); tvm.rotation.y = Math.PI / 2; scene.add(tvm);
  // baggage carousel
  const islandM = std(0x5a5e66, {metalness: 0.5, roughness: 0.4});
  const island = new THREE.Mesh(new THREE.BoxGeometry(CAROUSEL.x2 - CAROUSEL.x1, 0.7, 1.5), islandM); island.position.set(0, 0.35, CAROUSEL.z); scene.add(island);
  for (const s of [-1, 1]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.7, 24), islandM); cap.position.set(s > 0 ? CAROUSEL.x2 : CAROUSEL.x1, 0.35, CAROUSEL.z); scene.add(cap); }
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(CAROUSEL.x2 - CAROUSEL.x1 + 3.6, 0.55, 3.4), std(0x2c2f35)); skirt.position.set(0, 0.27, CAROUSEL.z); skirt.receiveShadow = true; scene.add(skirt);
  const SL = 64, slats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.05, 0.3), std(0x1c1d20, {roughness: 0.5, metalness: 0.4}), SL); scene.add(slats);
  const bags = []; const bagCols = [0x2b4c7e, 0x7a1c1c, 0x2a2a2a, 0x8a6d2c];
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.26), std(bagCols[i], {roughness: 0.5})); b.castShadow = true; scene.add(b); bags.push({m: b, u: i * 0.23 + 0.4}); }
  // the cursed suitcase: old leather, rope, a paper seal
  const suitcase = new THREE.Group();
  const leather = std(0x4a2c18, {roughness: 0.75});
  const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.5), leather); suitcase.add(sBody);
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.11, -0.25); suitcase.add(lidPivot);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 0.5), leather); lid.position.set(0, 0.06, 0.25); lidPivot.add(lid);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 6, 30), std(0xc9b17a)); rope.rotation.y = Math.PI / 2; rope.scale.set(1, 0.62, 1); rope.position.y = 0.05; suitcase.add(rope);
  const ofuda = canvasTex(64, 192, (g) => { g.fillStyle = '#efe6cf'; g.fillRect(0, 0, 64, 192); g.fillStyle = '#b3121f'; g.font = '700 44px "Shippori Mincho B1", serif'; g.fillText('封', 10, 70); g.fillStyle = '#222'; g.fillRect(29, 90, 6, 80); });
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.34), new THREE.MeshBasicMaterial({map: ofuda})); seal.rotation.x = -Math.PI / 2; seal.position.set(0.1, 0.122, 0.25); lid.add(seal);
  suitcase.visible = false; scene.add(suitcase); W.suitcase = suitcase;
  W.flashLight = new THREE.PointLight(0xf0f6ff, 0, 14, 1.5); scene.add(W.flashLight);
  // lighting moods
  let lightMode = 'normal';
  W.lights = m => { lightMode = m; };
  W.update = (t, dt) => {
    rainTex.offset.y += dt * 0.9; rainTex.offset.x = Math.sin(t * 0.3) * 0.02;
    beacon.visible = Math.sin(t * 6) > 0.6;
    // carousel belt
    for (let i = 0; i < SL; i++) { const [x, z, a] = carouselPoint(i / SL + t * 0.025); m4.makeRotationY(a); m4.setPosition(x, 0.58, z); slats.setMatrixAt(i, m4); }
    slats.instanceMatrix.needsUpdate = true;
    for (const b of bags) { const [x, z, a] = carouselPoint(b.u + t * 0.025); b.m.position.set(x, 0.82, z); b.m.rotation.y = a; b.m.visible = lightMode !== 'dark' && lightMode !== 'red'; }
    lidPivot.rotation.x = damp(lidPivot.rotation.x, -2.0 * W.lid, 10, dt);
    doors[0].position.x = -0.75 - W.doorK * 1.45; doors[1].position.x = 0.75 + W.doorK * 1.45;
    // lights
    let hallI = 45, col = 0xe6eeff, tube = 2.2;
    if (W.flicker > 0) { W.flicker -= dt; if (Math.random() < 0.35) { hallI = 3; tube = 0.1; } if (W.boardMode === 'glitch' && Math.random() < 0.2) W.board('glitch'); }
    if (lightMode === 'dark') { hallI = 0.6; tube = 0.05; col = 0x601010; }
    else if (lightMode === 'flicker') { hallI = 30 + (Math.random() < 0.04 ? -25 : 0); tube = 1.4; }
    else if (lightMode === 'red') { hallI = 34 + Math.sin(t * 3) * 12; col = 0xff2030; tube = 0.12; }
    else if (lightMode === 'restore') { hallI = 40; tube = 2; }
    for (const l of hall) { l.intensity = hallI; l.color.set(col); }
    tubeM.emissiveIntensity = tube;
    sun.intensity = lightMode === 'dark' ? 0.08 : lightMode === 'red' ? 0.25 : 0.55;
  };
  return W;
}

/* ================= Chapter 1: Jōzenji-dōri, Aoba-ku, Sendai at night ================= */
// The avenue runs along Z. A promenade of zelkova trees down the middle, lanes either side, shops on both pavements.
// The crossing at z = -20 is where Tadai waits.
export function buildCity(scene) {
  const W = {flicker: 0, ambient: 'city', bounds: {x1: -8.3, x2: 8.3, z1: -32, z2: 32, ember: 0x5a1080}, circles: [], boxes: []};
  scene.background = new THREE.Color(0x070a14); scene.fog = new THREE.Fog(0x0a0d18, 16, 64);
  const hemi = new THREE.HemisphereLight(0x5060a0, 0x140a10, 0.55); scene.add(hemi);
  const moon = sunLight(scene, 0x9fb0e0, 0.35, 8, 20, 6, 36);
  // asphalt (wet), pavements, promenade
  const asphalt = canvasTex(256, 256, (g) => { g.fillStyle = '#26282c'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${90 + Math.random() * 60 | 0},${90 + Math.random() * 60 | 0},${95 + Math.random() * 60 | 0},${Math.random() * 0.2})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } });
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping; asphalt.repeat.set(4, 20);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(60, 90), std(0xffffff, {map: asphalt, roughness: 0.22, metalness: 0.35})); road.rotation.x = -Math.PI / 2; road.receiveShadow = true; scene.add(road);
  const paveTex = canvasTex(128, 128, (g) => { g.fillStyle = '#6a6460'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#4a4440'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 128); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(128, i * 32); g.stroke(); } });
  paveTex.wrapS = paveTex.wrapT = THREE.RepeatWrapping; paveTex.repeat.set(2, 40);
  const paveM = std(0xffffff, {map: paveTex, roughness: 0.5, metalness: 0.1});
  for (const [x, w] of [[-6.75, 3.5], [6.75, 3.5], [0, 3.2]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 70), paveM); p.position.set(x, 0.06, 0); p.receiveShadow = true; scene.add(p); }
  // lane markings and two zebra crossings either side of the junction
  const lineM = new THREE.MeshBasicMaterial({color: 0xd8d8d0});
  for (let z = -34; z < 34; z += 4) for (const x of [-3.3, 3.3]) { if (z > -27 && z < -13) continue; const l = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 2), lineM); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.01, z); scene.add(l); }
  for (const zc of [-14.5, -25.5]) for (let x = -7.5; x <= 7.5; x += 0.9) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 2.2), lineM); s.rotation.x = -Math.PI / 2; s.position.set(x, 0.13, zc); scene.add(s); }
  // building facades with lit windows; the cross street (z -24..-16) is a gap in the blocks
  const winTex = (seed, warm) => canvasTex(256, 512, (g) => {
    g.fillStyle = ['#2a2b30', '#3a3530', '#2c3036', '#34302e'][seed % 4]; g.fillRect(0, 0, 256, 512);
    for (let y = 16; y < 500; y += 34) for (let x = 12; x < 250; x += 30) { const on = Math.random() < 0.28; g.fillStyle = on ? (warm && Math.random() < 0.6 ? '#ffd9a0' : '#cfe0ff') : '#111318'; g.fillRect(x, y, 20, 22); }
  });
  const texs = [0, 1, 2, 3].map(i => winTex(i, i % 2));
  const blocks = [];
  for (const side of [-1, 1]) {
    let z = 36;
    while (z > -36) {
      const len = rnd(6, 10), z2 = z - len;
      if (z2 < -16 && z > -24) { z = -24; continue; }
      const zz = Math.max(z2, z2 < -24 ? z2 : -16);
      const h = rnd(9, 24), cz = (z + zz) / 2, L2 = z - zz;
      const tex = texs[blocks.length % 4].clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(L2 / 8, (h - 4) / 16); tex.offset.y = 0;
      const b = new THREE.Mesh(new THREE.BoxGeometry(6, h, L2 - 0.3), [std(0x202226), std(0x202226), std(0x15161a), std(0x15161a), std(0x202226), std(0x202226)]);
      b.position.set(side * 11.6, h / 2, cz); scene.add(b);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(L2 - 0.3, h - 4.2), new THREE.MeshStandardMaterial({map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.8}));
      face.position.set(side * 8.58, 4.2 + (h - 4.2) / 2, cz); face.rotation.y = -side * Math.PI / 2; scene.add(face);
      blocks.push({cz, L: L2, side});
      z = zz;
    }
  }
  // shopfronts on the ground floor: lit signs, shutters
  const shops = [['牛たん', 'GYŪTAN · grilled beef tongue', '#ffe2a8', '#5a1a0a'], ['ラーメン', 'RAMEN', '#fff', '#a0121a'], ['コンビニ', '24h', '#fff', '#1a6a3a'], ['カラオケ', 'KARAOKE', '#ffe06a', '#40124a'],
    ['居酒屋', 'IZAKAYA', '#fff', '#1a1a1a'], ['薬', 'DRUGSTORE', '#fff', '#0a3a8a'], ['古本', 'BOOKS', '#f2e2c0', '#3a2a1a'], ['喫茶', 'KISSATEN', '#ffe9c0', '#3a1a10']];
  const shopMeshes = [];
  let si = 0;
  for (const bl of blocks) {
    if (bl.L < 5) continue;
    const s = shops[si++ % shops.length], x = bl.side * 8.55, ry = -bl.side * Math.PI / 2;
    const lit = si % 3 !== 0;
    const front = canvasTex(512, 160, (g) => {
      if (lit) { g.fillStyle = '#d9c8a0'; g.fillRect(0, 0, 512, 160); g.fillStyle = 'rgba(255,240,200,.85)'; g.fillRect(20, 20, 472, 140); g.fillStyle = '#7a6a50'; for (let x2 = 20; x2 < 492; x2 += 80) g.fillRect(x2, 20, 4, 140); }
      else { g.fillStyle = '#7a7c80'; g.fillRect(0, 0, 512, 160); g.strokeStyle = '#55575a'; g.lineWidth = 3; for (let y = 6; y < 160; y += 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); } }
    });
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(bl.L - 1, 7), 3), lit ? new THREE.MeshStandardMaterial({map: front, emissive: 0xffffff, emissiveMap: front, emissiveIntensity: 0.45}) : std(0xffffff, {map: front}));
    fm.position.set(x, 1.6, bl.cz); fm.rotation.y = ry; scene.add(fm); shopMeshes.push(fm);
    const st = textTex(512, 128, s[3], [[s[0], '700 70px "Zen Kaku Gothic New", sans-serif', s[2], 24, 58], [s[1], '600 24px "Zen Kaku Gothic New", sans-serif', s[2], 26, 108]]);
    const sg = signMesh(scene, st, Math.min(bl.L - 1, 5), 1.25, x - bl.side * 0.02, 3.65, bl.cz, ry); shopMeshes.push(sg);
    if (si % 2) { const vt = textTex(96, 384, s[3], [[s[0].slice(0, 1), '700 70px "Shippori Mincho B1", serif', s[2], 48, 80, 'center'], [s[0].slice(1, 2) || '★', '700 70px "Shippori Mincho B1", serif', s[2], 48, 190, 'center'], [s[0].slice(2, 3) || '', '700 70px "Shippori Mincho B1", serif', s[2], 48, 300, 'center']]);
      const v = signMesh(scene, vt, 0.6, 2.4, x - bl.side * 0.45, 6.4, bl.cz - bl.L / 2 + 1, ry + Math.PI / 2); shopMeshes.push(v); }
  }
  // the gyūtan shop with an eye daubed on its shutter (marker 2) and the scorched shutter (marker 1)
  const eyeTex = canvasTex(256, 256, (g) => { g.clearRect(0, 0, 256, 256); g.strokeStyle = 'rgba(150,40,255,.95)'; g.lineWidth = 10; g.beginPath(); g.ellipse(128, 128, 100, 52, 0, 0, TAU); g.stroke(); g.fillStyle = 'rgba(170,60,255,.95)'; g.beginPath(); g.arc(128, 128, 34, 0, TAU); g.fill();
    for (let i = 0; i < 9; i++) { g.fillRect(40 + i * 22, 182 + Math.random() * 10, 5, 30 + Math.random() * 40); } });
  const eye = signMesh(scene, eyeTex, 1.8, 1.8, -8.5, 1.6, 4, Math.PI / 2); eye.material.blending = THREE.AdditiveBlending;
  const burnTex = canvasTex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 10, 128, 128, 120); r.addColorStop(0, 'rgba(0,0,0,.95)'); r.addColorStop(0.6, 'rgba(20,10,30,.7)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(160,80,255,.8)'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(60 + i * 40, 40); g.lineTo(80 + i * 34, 220); g.stroke(); } });
  signMesh(scene, burnTex, 2.6, 2.6, 8.5, 1.5, 18, -Math.PI / 2, false).material.transparent = true;
  // zelkova trees down the promenade (autumn: yellow going brown)
  const trunkM = std(0x2a2018, {roughness: 1}), leafMs = [0xb08a2a, 0x8a6a1a, 0xa0581a, 0x6a5a20].map(c => std(c, {roughness: 0.9}));
  const leafG = new THREE.IcosahedronGeometry(1, 0);
  for (let z = -30; z <= 30; z += 6) for (const x of [-4.9, 4.9]) {
    const tz = z + (x > 0 ? 3 : 0);
    if (tz > -27 && tz < -13) continue;
    if ([-28, -14, 0, 14, 28].some(lz => Math.abs(lz - tz) < 2)) continue;  // leave room for the lamps
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 4.2, 8), trunkM); t.position.set(x, 2.1, tz); t.castShadow = true; scene.add(t);
    for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(leafG, leafMs[(k + z) & 3]); l.position.set(x + rnd(-1, 1), rnd(4.4, 6.2), tz + rnd(-1, 1)); l.scale.setScalar(rnd(1, 1.5)); l.castShadow = true; scene.add(l); }
    W.circles.push([x, tz, 0.3]);
  }
  // the central promenade: benches and planters instead of trees, so the camera can see
  const benchM = std(0x5a3a22, {roughness: 0.7}), planterM = std(0x4a4a48);
  for (const z of [-31, 9, 21]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 2), benchM); b.position.set(0, 0.35, z); b.castShadow = true; scene.add(b); W.boxes.push([-0.3, z - 1.05, 0.3, z + 1.05]); }
  for (const z of [-4, 15, 29]) { const pl = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 1.1), planterM); pl.position.set(0, 0.37, z); scene.add(pl);
    const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), leafMs[1]); sh.position.set(0, 0.9, z); scene.add(sh); W.boxes.push([-0.6, z - 0.6, 0.6, z + 0.6]); }
  // street lamps (a few real lights), vending machines, bins, a bench row
  const lampHeads = [], lamps = [];
  const poleM = std(0x3a3c40, {metalness: 0.6, roughness: 0.4}), headM = new THREE.MeshStandardMaterial({color: 0xfff2d0, emissive: 0xffd9a0, emissiveIntensity: 2});
  for (let z = -28; z <= 28; z += 14) for (const x of [-5.3, 5.3]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 6, 8), poleM); p.position.set(x, 3, z); scene.add(p);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.08), poleM); arm.position.set(x - Math.sign(x) * 0.6, 6, z); scene.add(arm);
    const hd = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.25), headM); hd.position.set(x - Math.sign(x) * 1.1, 5.92, z); scene.add(hd); lampHeads.push(hd);
    W.circles.push([x, z, 0.2]);
  }
  for (const [x, z] of [[-4.4, 21], [4.4, -7], [-4.4, -35], [4.4, 7]]) { const l = new THREE.PointLight(0xffd9a0, 30, 20, 1.5); l.position.set(x, 5.6, z); scene.add(l); lamps.push(l); }
  const junction = new THREE.PointLight(0xffd9a0, 26, 22, 1.4); junction.position.set(0, 7, -20); scene.add(junction); lamps.push(junction);
  const vend = vendTex();
  for (const [x, z, r] of [[7.9, 10, -Math.PI / 2], [7.9, 11, -Math.PI / 2], [-7.9, -6, Math.PI / 2]]) { vending(scene, vend, x, z, r); W.boxes.push([x - 0.5, z - 0.45, x + 0.5, z + 0.45]); }
  // traffic lights at the junction, stuck on red
  const sigM = new THREE.MeshStandardMaterial({color: 0x330000, emissive: 0xff1a1a, emissiveIntensity: 3});
  const sigs = [];
  for (const [x, z, r] of [[5.4, -15.2, Math.PI], [-5.4, -24.8, 0]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5, 8), poleM); p.position.set(x, 2.5, z); scene.add(p);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.42, 0.3), std(0x2a2c30)); box.position.set(x - Math.sign(x) * 0.8, 4.9, z); box.rotation.y = r; scene.add(box);
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), sigM); lamp.position.set(x - Math.sign(x) * 0.8 + (r ? -0.45 : 0.45), 4.9, z + (r ? -0.16 : 0.16)); lamp.rotation.y = r; scene.add(lamp); sigs.push(lamp);
    W.circles.push([x, z, 0.2]);
  }
  // a street name sign and the avenue banner
  const avTex = textTex(512, 128, '#0a3a7a', [['定禅寺通', '700 64px "Zen Kaku Gothic New", sans-serif', '#fff', 22, 54], ['Jōzenji-dōri', '500 30px "Zen Kaku Gothic New", sans-serif', '#cfe0ff', 26, 104]]);
  signMesh(scene, avTex, 2.2, 0.55, 5.3, 3.6, 26, -Math.PI / 2, false);
  signMesh(scene, avTex, 2.2, 0.55, -5.3, 3.6, -30, Math.PI / 2, false);
  W.flashLight = new THREE.PointLight(0xf0f6ff, 0, 14, 1.5); scene.add(W.flashLight);
  W.camClamp = v => { v.x = clamp(v.x, -8.2, 8.2); v.z = clamp(v.z, -33, 33); };
  let mode = 'normal';
  W.lights = m => { mode = m; };
  W.update = (t, dt) => {
    let I = 30, col = 0xffd9a0, head = 2;
    if (W.flicker > 0) { W.flicker -= dt; if (Math.random() < 0.35) { I = 2; head = 0.1; } }
    if (mode === 'dark') { I = 1; head = 0.05; }
    else if (mode === 'flicker') { I = 26 + (Math.random() < 0.05 ? -22 : 0); }
    else if (mode === 'red') { I = 26 + Math.sin(t * 3) * 8; col = 0xb040ff; head = 1.2; }
    for (const l of lamps) { l.intensity = I; l.color.set(col); }
    headM.emissiveIntensity = head; headM.emissive.set(col);
    sigM.emissiveIntensity = 2 + Math.sin(t * 2) * 0.6;
    moon.intensity = mode === 'dark' ? 0.08 : 0.35;
  };
  return W;
}

/* ================= Chapter 2: a Tōhoku Line train into Sendai Station, platform 3 ================= */
// The platform runs along Z (x -5.6..5.6). The train stands on the west track; its carriage interior is real,
// so the cutscene happens inside it. While the train is moving, panels of passing night city cover the windows.
export const CARRIAGE = {x1: -8.7, x2: -5.75, z1: -10, z2: 10, doors: [-5, 5]};
export function buildStation(scene) {
  const W = {flicker: 0, ambient: 'train', riding: 0, doorK: 0, bounds: {x1: -5.3, x2: 5.3, z1: -21, z2: 21, ember: 0x8a1010}, circles: [], boxes: []};
  scene.background = new THREE.Color(0x05060a); scene.fog = new THREE.Fog(0x07080c, 20, 70);
  scene.add(new THREE.HemisphereLight(0x8a90a0, 0x140808, 0.6));
  const sun = sunLight(scene, 0xdfe6ff, 0.3, -6, 14, 6, 26);
  // platform slab, edge strip, tactile line
  const tile = canvasTex(256, 256, (g) => { g.fillStyle = '#8a8680'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(40,40,40,${Math.random() * 0.15})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
    g.strokeStyle = 'rgba(40,40,40,.45)'; g.lineWidth = 2; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(256, i * 128); g.stroke(); } });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(6, 24);
  const plat = new THREE.Mesh(new THREE.BoxGeometry(11.2, 1.1, 50), std(0xffffff, {map: tile, roughness: 0.45, metalness: 0.1})); plat.position.set(0, -0.55, 0); plat.receiveShadow = true; scene.add(plat);
  for (const s of [-1, 1]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 50), std(0xe8e4dc)); edge.position.set(s * 5.45, 0.01, 0); scene.add(edge);
    const tact = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 50), std(0xd7b41c, {roughness: 0.6})); tact.rotation.x = -Math.PI / 2; tact.position.set(s * 4.7, 0.012, 0); scene.add(tact);
  }
  // track beds, rails, sleepers
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(40, 120), std(0x2a2622, {roughness: 1})); bed.rotation.x = -Math.PI / 2; bed.position.y = -1.1; scene.add(bed);
  const railM = std(0x9a9a9a, {metalness: 0.9, roughness: 0.3}), sleeperM = std(0x3a3632);
  for (const cx of [-7.2, 7.2]) {
    for (const o of [-0.53, 0.53]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 120), railM); r.position.set(cx + o, -0.98, 0); scene.add(r); }
    const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 0.1, 0.22), sleeperM, 100), m4 = new THREE.Matrix4();
    for (let i = 0; i < 100; i++) { m4.makeTranslation(cx, -1.05, -60 + i * 1.2); sl.setMatrixAt(i, m4); } scene.add(sl);
  }
  // far platform and the station wall beyond the east track
  const far = new THREE.Mesh(new THREE.BoxGeometry(6, 1.1, 60), std(0x6a6660)); far.position.set(11.8, -0.55, 0); scene.add(far);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 12), std(0x3a3a40)); wall.position.set(15, 5, 0); wall.rotation.y = -Math.PI / 2; scene.add(wall);
  // canopy: roof, central columns, fluorescent strips
  const roof = new THREE.Mesh(new THREE.BoxGeometry(13, 0.3, 50), std(0x4a4c52)); roof.position.set(0, 4.6, 0); scene.add(roof);
  const colM = std(0x9a9ca2, {metalness: 0.4, roughness: 0.5});
  for (const z of [-16, -8, 0, 8, 16]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.6, 0.5), colM); c.position.set(0, 2.3, z); c.castShadow = true; scene.add(c); W.circles.push([0, z, 0.42]); }
  const tubeM = new THREE.MeshStandardMaterial({color: 0xffffff, emissive: 0xeaf2ff, emissiveIntensity: 2});
  for (let z = -22; z <= 22; z += 4) for (const x of [-3, 3]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 2.4), tubeM); t.position.set(x, 4.42, z); scene.add(t); }
  const hall = [[-2.5, -12], [2.5, -2], [-2.5, 8], [2.5, 16]].map(([x, z]) => { const l = new THREE.PointLight(0xe6eeff, 26, 18, 1.4); l.position.set(x, 4, z); scene.add(l); return l; });
  // station signs
  const nameTex = textTex(1024, 256, '#f4f4f0', [['仙台', '800 120px "Zen Kaku Gothic New", sans-serif', '#111', 512, 92, 'center'], ['Sendai', '600 54px "Zen Kaku Gothic New", sans-serif', '#111', 512, 196, 'center'], ['', '', '#000', 0, 0]]);
  const nameStripe = canvasTex(1024, 40, (g) => { g.fillStyle = '#2a8a3a'; g.fillRect(0, 0, 1024, 40); });
  for (const z of [-12, 12]) { const n = signMesh(scene, nameTex, 3.2, 0.8, 0, 3.4, z, 0, false); const n2 = signMesh(scene, nameTex, 3.2, 0.8, 0, 3.4, z - 0.02, Math.PI, false);
    signMesh(scene, nameStripe, 3.2, 0.12, 0, 2.94, z + 0.01, 0, false); signMesh(scene, nameStripe, 3.2, 0.12, 0, 2.94, z - 0.03, Math.PI, false); }
  const lineTex = textTex(512, 128, '#1a3a7a', [['3番線  東北本線', '700 48px "Zen Kaku Gothic New", sans-serif', '#fff', 20, 46], ['Track 3 · Tōhoku Line  for Matsushima', '500 24px "Zen Kaku Gothic New", sans-serif', '#cfe0ff', 22, 98]]);
  signMesh(scene, lineTex, 2.4, 0.6, 2.4, 3.9, 4, 0, true); signMesh(scene, lineTex, 2.4, 0.6, -2.4, 3.9, -6, Math.PI, true);
  const clockTex = canvasTex(128, 128, () => {}); signMesh(scene, clockTex, 0.6, 0.6, 0, 3.9, 0.27, 0, false);
  const drawClock = (h, m) => { const g = clockTex.userData.g; g.fillStyle = '#f4f4f0'; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 6;
    for (const [a, l] of [[(h % 12 + m / 60) / 12 * TAU, 30], [m / 60 * TAU, 48]]) { g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.sin(a) * l, 64 - Math.cos(a) * l); g.stroke(); } clockTex.needsUpdate = true; };
  drawClock(23, 41);
  // benches, vending machine, bins, departures board
  const benchM = std(0x2a5a9a, {roughness: 0.5});
  for (const z of [-12, 4, 12]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 2.2), benchM); b.position.set(3.6, 0.23, z); scene.add(b); const bk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 2.2), benchM); bk.position.set(3.85, 0.7, z); scene.add(bk); W.boxes.push([3.3, z - 1.15, 3.95, z + 1.15]); }
  const vend = vendTex(); vending(scene, vend, 4.6, -4, -Math.PI / 2); W.boxes.push([4.1, -4.5, 5.1, -3.5]);
  const depTex = textTex(512, 256, '#06070a', [['発車  Departures', '700 34px "Zen Kaku Gothic New", sans-serif', '#ffb21e', 16, 30], ['23:52  普通  松島', '600 32px "Zen Kaku Gothic New", sans-serif', '#7fe07f', 16, 92], ['00:10  普通  岩沼', '600 32px "Zen Kaku Gothic New", sans-serif', '#7fe07f', 16, 146], ['本日の運転は終了しました', '500 24px "Zen Kaku Gothic New", sans-serif', '#ff6a4a', 16, 206]]);
  signMesh(scene, depTex, 1.8, 0.9, 0.27, 2.6, -8, Math.PI / 2, true);
  // stairs down at the north end (decor)
  for (let i = 0; i < 8; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(3, 0.18, 0.4), std(0x7a7670)); st.position.set(2.2, -0.1 - i * 0.18, -22.6 - i * 0.4); scene.add(st); }

  /* ---- the train ---- */
  const C = CARRIAGE, cw = C.x2 - C.x1, cl = C.z2 - C.z1, cx = (C.x1 + C.x2) / 2, ch = 2.35;
  const train = new THREE.Group(); scene.add(train);
  const shellTex = canvasTex(1024, 256, (g) => {  // stainless side, magenta and green stripes, windows cut out
    g.fillStyle = '#c9ccd2'; g.fillRect(0, 0, 1024, 256); for (let x = 0; x < 1024; x += 6) { g.fillStyle = `rgba(255,255,255,${0.05 + (x % 12 ? 0 : 0.05)})`; g.fillRect(x, 0, 2, 256); }
    g.fillStyle = '#c2185b'; g.fillRect(0, 170, 1024, 16); g.fillStyle = '#2a8a3a'; g.fillRect(0, 188, 1024, 6);
    for (const [a, b] of [[40, 190], [300, 420], [600, 720], [830, 990]]) g.clearRect(a, 50, b - a, 100);
  });
  const shellM = new THREE.MeshStandardMaterial({map: shellTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.35});
  // platform-side wall with door gaps, outer wall, roof, floor, ends
  const doorW = 1.3;
  const segs = []; let zA = C.z1;
  for (const dz of C.doors) { segs.push([zA, dz - doorW / 2]); zA = dz + doorW / 2; } segs.push([zA, C.z2]);
  for (const [a, b] of segs) { const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, ch), shellM.clone()); m.material.map = shellTex.clone(); m.material.map.needsUpdate = true; m.material.map.repeat.set((b - a) / 10, 1);
    m.position.set(C.x2, ch / 2, (a + b) / 2); m.rotation.y = Math.PI / 2; train.add(m); }
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(cl, ch), shellM); outer.position.set(C.x1, ch / 2, 0); outer.rotation.y = Math.PI / 2; train.add(outer);
  const lintel = std(0xb8bcc2, {metalness: 0.5, roughness: 0.35});
  for (const dz of C.doors) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.35, doorW), lintel); l.position.set(C.x2, ch - 0.18, dz); train.add(l); }
  const roofT = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.1, 0.3, cl), std(0x9a9ea6, {metalness: 0.4, roughness: 0.5})); roofT.position.set(cx, ch + 0.15, 0); train.add(roofT);
  const ceilM = new THREE.MeshStandardMaterial({color: 0xb8bcc2, side: THREE.DoubleSide, roughness: 0.9}); const ceil = new THREE.Mesh(new THREE.PlaneGeometry(cw, cl), ceilM); ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, ch - 0.01, 0); train.add(ceil);
  const tfloor = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.1, cl), std(0x6a6a72, {roughness: 0.6})); tfloor.position.set(cx, -0.05, 0); tfloor.receiveShadow = true; train.add(tfloor);
  const under = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.2, 1, cl - 1), std(0x1a1a1e)); under.position.set(cx, -0.6, 0); train.add(under);
  for (const z of [C.z1, C.z2]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), std(0xb8bcc2, {side: THREE.DoubleSide, metalness: 0.4})); e.position.set(cx, ch / 2, z); train.add(e);
    const ew = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), new THREE.MeshBasicMaterial({color: 0x0a0c10})); ew.position.set(cx, 1.5, z + (z < 0 ? 0.01 : -0.01)); ew.rotation.y = z < 0 ? 0 : Math.PI; train.add(ew); }
  // longitudinal benches (green moquette), grab poles, hanging straps, ceiling lights, adverts
  const seatM = std(0x2a6a4a, {roughness: 0.9});
  const benchesZ = [[C.z1 + 0.4, C.doors[0] - 0.9], [C.doors[0] + 0.9, C.doors[1] - 0.9], [C.doors[1] + 0.9, C.z2 - 0.4]];
  for (const [a, b] of benchesZ) for (const [x, dir] of [[C.x1 + 0.3, 1], [C.x2 - 0.3, -1]]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, b - a), seatM); s.position.set(x, 0.44, (a + b) / 2); train.add(s);
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, b - a), seatM); bk.position.set(x - dir * 0.22, 0.75, (a + b) / 2); train.add(bk);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.38, b - a), std(0x9a9ea6, {metalness: 0.5})); base.position.set(x, 0.19, (a + b) / 2); train.add(base);
  }
  const poleM = std(0xd8dade, {metalness: 0.9, roughness: 0.2});
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, cl - 0.4, 8), poleM); rail.rotation.x = Math.PI / 2;
  for (const x of [C.x1 + 0.75, C.x2 - 0.75]) { const r = rail.clone(); r.position.set(x, 1.95, 0); train.add(r); }
  const strapG = new THREE.TorusGeometry(0.05, 0.01, 6, 16), strapM = std(0xf2f2f2), straps = [];
  for (let z = C.z1 + 0.6; z < C.z2 - 0.4; z += 0.5) for (const x of [C.x1 + 0.75, C.x2 - 0.75]) { if (C.doors.some(d => Math.abs(d - z) < 0.7)) continue;
    const s = new THREE.Mesh(strapG, strapM); s.position.set(x, 1.72, z); s.rotation.y = Math.PI / 2; train.add(s); straps.push(s); }
  for (const dz of C.doors) for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, ch, 8), poleM); p.position.set(C.x2 - 0.25, ch / 2, dz + s * 0.8); train.add(p); }
  const panelM = new THREE.MeshStandardMaterial({color: 0xffffff, emissive: 0xfff6e6, emissiveIntensity: 0.8});
  for (const x of [cx - 0.55, cx + 0.55]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, cl - 1), panelM); p.position.set(x, ch - 0.04, 0); train.add(p); }
  const cabin = new THREE.PointLight(0xfff2e0, 2.4, 12, 1.6); cabin.position.set(cx, 2.1, 0); train.add(cabin);
  const cabin2 = new THREE.PointLight(0xfff2e0, 1.6, 10, 1.6); cabin2.position.set(cx, 2.1, 7); train.add(cabin2);
  const adTex = textTex(512, 160, '#f6f0e6', [['牛たん弁当', '700 52px "Zen Kaku Gothic New", sans-serif', '#a01218', 20, 50], ['Gyūtan bentō · Sendai Station 3F', '500 24px "Zen Kaku Gothic New", sans-serif', '#333', 22, 110]]);
  for (const z of [-7.5, 0, 7.5]) for (const [x, ry] of [[C.x1 + 0.02, Math.PI / 2], [C.x2 - 0.02, -Math.PI / 2]]) signMesh(scene, adTex, 1.1, 0.34, x, 2.12, z, ry, false);
  const destTex = textTex(512, 96, '#06070a', [['普通  松島  Local · Matsushima', '600 36px "Zen Kaku Gothic New", sans-serif', '#ffb21e', 16, 50]]);
  for (const dz of C.doors) { const d = signMesh(scene, destTex, 0.9, 0.17, C.x2 - 0.02, ch - 0.18, dz, -Math.PI / 2, true); train.add(d); }
  // sliding doors (two leaves per doorway)
  const doorTex = canvasTex(128, 256, (g) => { g.fillStyle = '#c9ccd2'; g.fillRect(0, 0, 128, 256); g.clearRect(24, 30, 80, 110); g.fillStyle = '#c2185b'; g.fillRect(0, 186, 128, 12); });
  const doorM = new THREE.MeshStandardMaterial({map: doorTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.35});
  const doors = [];
  for (const dz of C.doors) for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(doorW / 2, ch - 0.35), doorM); d.position.set(C.x2 + 0.01, (ch - 0.35) / 2, dz + s * doorW / 4); d.rotation.y = Math.PI / 2; train.add(d); doors.push({d, dz, s}); }
  // the night going past: panels outside both sets of windows while riding
  const nightTex = canvasTex(1024, 256, (g) => { g.fillStyle = '#05070c'; g.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 70; i++) { const x = Math.random() * 1024, w = rnd(20, 90), h = rnd(30, 170); g.fillStyle = '#0c0f18'; g.fillRect(x, 256 - h, w, h);
      for (let k = 0; k < 6; k++) { g.fillStyle = Math.random() < 0.5 ? '#ffd9a0' : '#9fb8ff'; g.fillRect(x + rnd(2, w - 6), 256 - rnd(4, h - 4), 4, 4); } }
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(255,${180 + Math.random() * 70 | 0},120,.9)`; g.fillRect(Math.random() * 1024, rnd(200, 240), 3, 3); } });
  nightTex.wrapS = THREE.RepeatWrapping; nightTex.repeat.set(2, 1);
  const nightM = new THREE.MeshBasicMaterial({map: nightTex, side: THREE.DoubleSide});
  const outsideA = new THREE.Mesh(new THREE.PlaneGeometry(cl + 6, 3.2), nightM); outsideA.position.set(C.x1 - 0.8, 1.2, 0); outsideA.rotation.y = Math.PI / 2; scene.add(outsideA);
  const outsideB = new THREE.Mesh(new THREE.PlaneGeometry(cl + 6, 3.2), nightM); outsideB.position.set(C.x2 + 0.45, 1.2, 0); outsideB.rotation.y = Math.PI / 2; scene.add(outsideB);
  const westWall = new THREE.Mesh(new THREE.PlaneGeometry(80, 10), std(0x2a2a30)); westWall.position.set(-10.5, 3.5, 0); westWall.rotation.y = Math.PI / 2; scene.add(westWall);
  W.train = train; W.drawClock = drawClock;
  W.flashLight = new THREE.PointLight(0xf0f6ff, 0, 14, 1.5); scene.add(W.flashLight);
  W.camClamp = v => { v.x = clamp(v.x, C.x2 + 0.35, 5.9); v.z = clamp(v.z, -22, 22); v.y = clamp(v.y, 0.3, 4.2); };  // gameplay camera stays on the platform
  let mode = 'normal';
  W.lights = m => { mode = m; };
  W.update = (t, dt) => {
    outsideA.visible = outsideB.visible = W.riding > 0;
    nightTex.offset.x += dt * W.riding * 0.9;
    for (const s of straps) s.rotation.x = Math.sin(t * 1.8 + s.position.z) * 0.12 * W.riding + (W.braking || 0) * 0.35;
    for (const {d, dz, s} of doors) d.position.z = dz + s * (doorW / 4 + W.doorK * doorW / 2 * 0.95);
    let I = 26, col = 0xe6eeff, tube = 2, cab = 2.4;
    if (W.flicker > 0) { W.flicker -= dt; if (Math.random() < 0.4) { cab = 0.4; tube = 0.1; } }
    if (mode === 'dark') { I = 1; tube = 0.05; cab = 0.15; col = 0x601010; }
    else if (mode === 'flicker') { I = 22 + (Math.random() < 0.05 ? -18 : 0); }
    else if (mode === 'red') { I = 22 + Math.sin(t * 3) * 8; col = 0xff2030; tube = 0.15; cab = 0.8; }
    for (const l of hall) { l.intensity = I; l.color.set(col); }
    tubeM.emissiveIntensity = tube; cabin.intensity = cab; cabin2.intensity = cab * 0.66; panelM.emissiveIntensity = cab / 3;
    sun.intensity = mode === 'dark' ? 0.05 : 0.3;
  };
  return W;
}

/* ================= Chapter 3 / 4B: the temple cemetery at Kitayama, and the grave that should stay shut ================= */
// A round stone court (radius 13). The burial mound with the sealed grave is to the north; the ritual circle in the middle.
// variant 'domain' is the same ground after the seal breaks: a red sky, a split grave, burning lanterns.
export const GRAVE = {x: 0, z: -10.5, r: 3.1, ring: {x: 0, z: -2.5, r: 5}};
const DAWN = new THREE.Color(0x231f36), PALE = new THREE.Color(0xc8d0ff);
export function buildGrave(scene, variant = 'night') {
  const dom = variant === 'domain';
  const RAD = 13.2;
  const W = {flicker: 0, ambient: dom ? 'domain' : 'wind', ritualK: 0, open: dom ? 1 : 0, bounds: {x1: -RAD, x2: RAD, z1: -RAD, z2: RAD, ember: dom ? 0xff3010 : 0x8a1010}, circles: [], boxes: []};
  W.extra = (x, z, rad) => { const d = Math.hypot(x, z), m = RAD - rad; if (d > m) { x *= m / d; z *= m / d; } return [x, z]; };
  scene.background = new THREE.Color(dom ? 0x1a0204 : 0x060812); scene.fog = new THREE.Fog(dom ? 0x2a0306 : 0x0a0e1a, 18, 60);
  const hemi = new THREE.HemisphereLight(dom ? 0xa03020 : 0x5a6a9a, 0x0a0606, dom ? 0.7 : 0.6); scene.add(hemi);
  const moonL = sunLight(scene, dom ? 0xff6a50 : 0xb0c4ff, dom ? 0.55 : 0.5, -10, 22, -18, 22);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(dom ? 9 : 4, 32, 16), new THREE.MeshBasicMaterial({color: dom ? 0xff2a10 : 0xe8ecff, fog: false})); moon.position.set(-30, dom ? 26 : 34, -70); scene.add(moon);
  // ground: dark earth, then the stone court
  const earth = new THREE.Mesh(new THREE.CircleGeometry(70, 48), std(dom ? 0x1a0a08 : 0x14161a, {roughness: 1})); earth.rotation.x = -Math.PI / 2; earth.position.y = -0.01; earth.receiveShadow = true; scene.add(earth);
  const stoneTex = canvasTex(512, 512, (g) => { g.fillStyle = '#5a5852'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${30 + Math.random() * 60 | 0},${30 + Math.random() * 60 | 0},${30 + Math.random() * 60 | 0},${Math.random() * 0.25})`; g.fillRect(Math.random() * 512, Math.random() * 512, 3, 3); }
    g.strokeStyle = 'rgba(20,20,20,.6)'; g.lineWidth = 3; for (let y = 0; y < 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); for (let x = (y / 64 % 2) * 48; x < 512; x += 96) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke(); } } });
  stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping; stoneTex.repeat.set(5, 5);
  const court = new THREE.Mesh(new THREE.CircleGeometry(RAD + 0.6, 64), std(0xffffff, {map: stoneTex, roughness: 0.75})); court.rotation.x = -Math.PI / 2; court.receiveShadow = true; scene.add(court);
  const kerb = new THREE.Mesh(new THREE.TorusGeometry(RAD + 0.6, 0.18, 6, 64), std(0x6a6862)); kerb.rotation.x = Math.PI / 2; kerb.position.y = 0.05; scene.add(kerb);
  // the ritual circle: rings and glyphs that glow as the rite advances
  const glyphTex = canvasTex(1024, 1024, (g) => { g.clearRect(0, 0, 1024, 1024); g.translate(512, 512); g.strokeStyle = '#fff'; g.fillStyle = '#fff';
    for (const [r, w] of [[490, 10], [440, 4], [300, 6], [120, 4]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
    const t = '両面宿儺復活封印解除二面四臂大鬼'; g.font = '700 46px "Shippori Mincho B1", serif'; g.textAlign = 'center';
    for (let i = 0; i < 28; i++) { g.save(); g.rotate(i / 28 * TAU); g.fillText(t[i % t.length], 0, -455); g.restore(); }
    g.lineWidth = 5; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = (i + 2) / 6 * TAU; g.beginPath(); g.moveTo(Math.sin(a) * 300, Math.cos(a) * 300); g.lineTo(Math.sin(b) * 300, Math.cos(b) * 300); g.stroke(); } });
  const ritualM = new THREE.MeshBasicMaterial({map: glyphTex, color: 0xff2030, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false});
  const ritual = new THREE.Mesh(new THREE.PlaneGeometry(GRAVE.ring.r * 2, GRAVE.ring.r * 2), ritualM); ritual.rotation.x = -Math.PI / 2; ritual.position.set(GRAVE.ring.x, 0.03, GRAVE.ring.z); scene.add(ritual);
  const ritualLight = new THREE.PointLight(0xff2030, 0, 14, 1.4); ritualLight.position.set(GRAVE.ring.x, 1.2, GRAVE.ring.z); scene.add(ritualLight);
  // the burial mound and the grave slab, bound with a shimenawa rope and paper seals
  const mound = new THREE.Mesh(new THREE.SphereGeometry(4.2, 32, 16, 0, TAU, 0, Math.PI / 2), std(dom ? 0x2a1210 : 0x23271c, {roughness: 1})); mound.scale.set(1, 0.42, 0.8); mound.position.set(GRAVE.x, 0, GRAVE.z - 1.6); mound.receiveShadow = true; scene.add(mound);
  const slabM = std(0x6e6c66, {roughness: 0.85});
  const slabL = new THREE.Group(), slabR = new THREE.Group(); slabL.position.set(GRAVE.x, 0, GRAVE.z); slabR.position.set(GRAVE.x, 0, GRAVE.z); scene.add(slabL, slabR);
  const half = (s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.8, 0.55), slabM); m.position.set(0.375 * s, 1.4, 0); m.castShadow = true; return m; };
  slabL.add(half(-1)); slabR.add(half(1));
  const engr = textTex(128, 512, null, [['両', '800 96px "Shippori Mincho B1", serif', '#1a0a0a', 64, 80, 'center'], ['面', '800 96px "Shippori Mincho B1", serif', '#1a0a0a', 64, 190, 'center'], ['宿', '800 96px "Shippori Mincho B1", serif', '#1a0a0a', 64, 300, 'center'], ['儺', '800 96px "Shippori Mincho B1", serif', '#1a0a0a', 64, 410, 'center']]);
  const ins = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.0), new THREE.MeshBasicMaterial({map: engr, transparent: true})); ins.position.set(0, 1.5, GRAVE.z + 0.28); scene.add(ins);
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 1.6), slabM); base.position.set(GRAVE.x, 0.2, GRAVE.z); scene.add(base);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 28), std(0xc9b17a, {roughness: 1})); rope.scale.set(1.25, 1, 0.55); rope.rotation.x = Math.PI / 2; rope.position.set(GRAVE.x, 2.1, GRAVE.z); scene.add(rope);
  const ofuda = canvasTex(64, 192, (g) => { g.fillStyle = '#efe6cf'; g.fillRect(0, 0, 64, 192); g.fillStyle = '#b3121f'; g.font = '700 44px "Shippori Mincho B1", serif'; g.fillText('封', 10, 70); g.fillStyle = '#222'; g.fillRect(29, 90, 6, 80); });
  const seals = [];
  for (const [x, y] of [[-0.25, 1.9], [0.25, 1.2], [0, 0.7]]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.46), new THREE.MeshBasicMaterial({map: ofuda, side: THREE.DoubleSide})); s.position.set(GRAVE.x + x, y, GRAVE.z + 0.29); s.rotation.z = rnd(-0.2, 0.2); scene.add(s); seals.push(s); }
  const shideM = new THREE.MeshBasicMaterial({color: 0xf4f0e6, side: THREE.DoubleSide});
  for (let i = 0; i < 5; i++) { const sd = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.4), shideM); const a = -0.9 + i * 0.45; sd.position.set(GRAVE.x + Math.sin(a) * 0.78, 1.82, GRAVE.z + Math.cos(a) * 0.36); scene.add(sd); }
  const pillarM = new THREE.MeshBasicMaterial({color: 0xff2030, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide});
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 40, 24, 1, true), pillarM); pillar.position.set(GRAVE.x, 20, GRAVE.z); scene.add(pillar);
  const graveLight = new THREE.PointLight(0xff2a20, 0, 16, 1.3); graveLight.position.set(GRAVE.x, 2.5, GRAVE.z + 1); scene.add(graveLight);
  W.circles.push([GRAVE.x, GRAVE.z, GRAVE.r], [GRAVE.x - 2.2, GRAVE.z - 1.2, 2.2], [GRAVE.x + 2.2, GRAVE.z - 1.2, 2.2]);
  // gravestones in rows around the court; a few inside it
  const gsM = [0x5e5c58, 0x4a4a48, 0x6a6862, 0x3e3c3a].map(c => std(c, {roughness: 0.8}));
  const gs = (x, z, ry, s = 1) => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.9 * s, 0.3, 0.7 * s), gsM[0]); b.position.y = 0.15;
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 1.3 * s, 0.32 * s), gsM[Math.abs(Math.round(x * 7 + z * 3)) % 4]); p.position.y = 0.3 + 0.65 * s; p.castShadow = true; g.add(b, p);
    g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); return g; };
  for (let ring = 0; ring < 3; ring++) { const r = RAD + 2 + ring * 2.2, n = 26 + ring * 6; for (let i = 0; i < n; i++) { const a = i / n * TAU; if (Math.abs(Math.sin(a / 2)) < 0.12) continue; gs(Math.sin(a) * r, Math.cos(a) * r, a + Math.PI, rnd(0.9, 1.2)); } }
  for (const [x, z] of [[-8, 3.5], [8.5, 2.5], [-6, -6.5], [7, -7]]) { gs(x, z, rnd(-0.3, 0.3), 1.1); W.circles.push([x, z, 0.62]); }
  // stone lanterns (tōrō); in the domain they burn
  const lanterns = [];
  const lantM = std(0x7a7872, {roughness: 0.85}), fireM = new THREE.MeshBasicMaterial({color: dom ? 0xff6a1a : 0xffd9a0});
  for (const [x, z] of [[-4.5, 7.5], [4.5, 7.5], [-10.5, -2], [10.5, -2]]) {
    const g = new THREE.Group();
    const parts = [[0.6, 0.25, 0.6, 0.12], [0.22, 1.1, 0.22, 0.8], [0.7, 0.18, 0.7, 1.45], [0.5, 0.5, 0.5, 1.8], [0.9, 0.25, 0.9, 2.18]];
    for (const [w, h, d, y] of parts) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lantM); m.position.y = y; m.castShadow = true; g.add(m); }
    const fire = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.52), fireM); fire.position.y = 1.8; g.add(fire);
    const roofc = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.3, 4), lantM); roofc.position.y = 2.45; roofc.rotation.y = Math.PI / 4; g.add(roofc);
    g.position.set(x, 0, z); scene.add(g); W.circles.push([x, z, 0.5]);
    const l = new THREE.PointLight(dom ? 0xff5a1a : 0xffc070, dom ? 14 : 5, 9, 1.5); l.position.set(x, 1.9, z); scene.add(l); lanterns.push(l);
  }
  // cedars around the edge
  const cedarM = std(dom ? 0x1a0606 : 0x0c1810, {roughness: 1}), trunkM = std(0x1a120c);
  for (let i = 0; i < 34; i++) { const a = i / 34 * TAU + rnd(-0.05, 0.05), r = rnd(22, 30), x = Math.sin(a) * r, z = Math.cos(a) * r, h = rnd(12, 20);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, h * 0.4, 6), trunkM); t.position.set(x, h * 0.2, z); scene.add(t);
    const c = new THREE.Mesh(new THREE.ConeGeometry(rnd(2.2, 3.2), h, 8), cedarM); c.position.set(x, h * 0.62, z); scene.add(c); }
  // a torii at the south entrance
  const toriiM = std(0xa0201a, {roughness: 0.6});
  const torii = new THREE.Group();
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 5.2, 12), toriiM); p.position.set(2.4 * s, 2.6, 0); torii.add(p); }
  const kasagi = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 0.5), std(0x1a1210)); kasagi.position.y = 5.3; torii.add(kasagi);
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.25, 0.3), toriiM); nuki.position.y = 4.4; torii.add(nuki);
  torii.position.set(0, 0, RAD + 1.4); scene.add(torii);
  // hitodama: wisps of spirit fire drifting over the graves
  const wisps = [];
  const wispM = new THREE.MeshBasicMaterial({color: dom ? 0xff4020 : 0x7ab8ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false});
  for (let i = 0; i < 12; i++) { const w = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), wispM); scene.add(w); wisps.push({w, a: rnd(0, TAU), r: rnd(14, 19), y: rnd(1.2, 3), s: rnd(0.05, 0.15)}); }
  W.flashLight = new THREE.PointLight(0xf0f6ff, 0, 14, 1.5); scene.add(W.flashLight);
  W.camClamp = v => { const d = Math.hypot(v.x, v.z); if (d > RAD + 1.5) { v.x *= (RAD + 1.5) / d; v.z *= (RAD + 1.5) / d; } };
  let mode = 'normal';
  W.lights = m => { mode = m; };
  W.update = (t, dt) => {
    for (const p of wisps) { p.a += p.s * dt; p.w.position.set(Math.sin(p.a) * p.r, p.y + Math.sin(t * 1.3 + p.a * 5) * 0.3, Math.cos(p.a) * p.r); }
    const rk = W.ritualK, op = W.open;
    ritualM.opacity = 0.15 + rk * 0.75 + Math.sin(t * 4) * 0.05 * rk; ritual.rotation.z += dt * (0.05 + rk * 0.6);
    ritualLight.intensity = rk * 26;
    slabL.rotation.z = op * 0.32; slabR.rotation.z = -op * 0.28; slabL.position.x = GRAVE.x - op * 0.4; slabR.position.x = GRAVE.x + op * 0.45;
    seals.forEach((s, i) => { s.visible = op < 0.2 + i * 0.2; });
    ins.visible = op < 0.3; rope.visible = op < 0.5;
    pillarM.opacity = (W.pillar || 0) * (0.5 + Math.sin(t * 9) * 0.1);
    graveLight.intensity = op * 30 + rk * 10;
    let lk = dom ? 14 : 5;
    if (W.flicker > 0) { W.flicker -= dt; if (Math.random() < 0.4) lk = 0.5; }
    if (mode === 'dark') lk = 0.5;
    for (const l of lanterns) l.intensity = lk * (dom ? 0.85 + Math.random() * 0.3 : 1);
    moonL.intensity = mode === 'dark' ? 0.08 : mode === 'red' ? 0.7 : dom ? 0.55 : 0.5;
    if (dom && mode === 'restore') {  // the seal holds: the red bleeds out of the sky
      const k = 1 - Math.exp(-dt * 0.6);
      scene.background.lerp(DAWN, k); scene.fog.color.lerp(DAWN, k); moon.material.color.lerp(PALE, k); moonL.color.lerp(PALE, k); hemi.color.lerp(PALE, k);
    } else moonL.color.set(mode === 'red' || dom ? 0xff6a50 : 0xb0c4ff);
  };
  return W;
}

/* ================= Chapter 4A: Sendai Hospital, ward 3 east, 20 November 2018 ================= */
// Josiah's room (x ±4.5, z 7.7..16) opens onto a long corridor (x ±2.6) that runs to the emergency exit at z = -64.
export const HOSPITAL = {exitZ: -61, bed: {x: 2.3, z: 12.4}};
export function buildHospital(scene) {
  const W = {flicker: 0, ambient: 'hospital', bounds: {x1: -4.4, x2: 4.4, z1: -64.5, z2: 15.6, ember: 0x6a1010}, circles: [], boxes: []};
  W.boxes.push([2.55, -66, 4.6, 7.4], [-4.6, -66, -2.55, 7.4], [-4.6, 7.4, -1.0, 7.8], [1.0, 7.4, 4.6, 7.8]);
  scene.background = new THREE.Color(0x020304); scene.fog = new THREE.Fog(0x040506, 10, 46);
  const hemi = new THREE.HemisphereLight(0x8aa0a0, 0x101010, 0.35); scene.add(hemi);
  const floorTex = canvasTex(256, 256, (g) => { g.fillStyle = '#7a8a80'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; g.fillRect(Math.random() * 256, Math.random() * 256, 3, 2); }
    g.strokeStyle = 'rgba(40,50,45,.4)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); } });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(3, 40);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 84), std(0xffffff, {map: floorTex, roughness: 0.3, metalness: 0.1})); floor.rotation.x = -Math.PI / 2; floor.position.z = -24; floor.receiveShadow = true; scene.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(10, 84), std(0xd8d8d0)); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 3, -24); scene.add(ceil);
  const wallTex = canvasTex(512, 256, (g) => { g.fillStyle = '#d9d4c4'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#8aa49a'; g.fillRect(0, 170, 512, 86); g.fillStyle = '#c9c4b4'; g.fillRect(0, 160, 512, 10); });
  wallTex.wrapS = THREE.RepeatWrapping; wallTex.repeat.set(16, 1);
  const wallM = std(0xffffff, {map: wallTex, roughness: 0.9});
  const cw = (len, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 3), wallM.clone()); m.material.map = wallTex.clone(); m.material.map.needsUpdate = true; m.material.map.wrapS = THREE.RepeatWrapping; m.material.map.repeat.set(len / 5, 1); m.position.set(x, 1.5, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); };
  cw(73, -2.6, -28.5, Math.PI / 2); cw(73, 2.6, -28.5, -Math.PI / 2);
  // room walls
  cw(8.4, -4.5, 11.7, Math.PI / 2); cw(8.4, 4.5, 11.7, -Math.PI / 2); cw(9, 0, 16, Math.PI); cw(3.5, -2.75, 7.6, 0); cw(3.5, 2.75, 7.6, 0);
  const lin = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.8), wallM); lin.position.set(0, 2.6, 7.6); scene.add(lin);
  const endW = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3), std(0xc9c4b4)); endW.position.set(0, 1.5, -65); scene.add(endW);
  // handrails
  const railM = std(0xb08a5a, {roughness: 0.5});
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 72), railM); r.position.set(s * 2.54, 0.9, -28.5); scene.add(r); }
  // ward doors with numbers, every 7 m on both sides
  const doorTex = (n) => canvasTex(128, 256, (g) => { g.fillStyle = '#e8e4da'; g.fillRect(0, 0, 128, 256); g.fillStyle = '#9ab0c8'; g.fillRect(40, 40, 48, 70); g.fillStyle = '#2a3a4a'; g.font = '700 22px "Zen Kaku Gothic New", sans-serif'; g.textAlign = 'center'; g.fillText(n + '号室', 64, 140); g.fillStyle = '#888'; g.fillRect(100, 150, 14, 30); });
  let num = 301;
  for (let z = 2; z > -58; z -= 7) for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.2), std(0xffffff, {map: doorTex(num++)})); d.position.set(s * 2.58, 1.1, z); d.rotation.y = -s * Math.PI / 2; scene.add(d); }
  // ceiling light panels (emissive) and a handful of real lights
  const panelM = new THREE.MeshStandardMaterial({color: 0xffffff, emissive: 0xf0fff6, emissiveIntensity: 1.6}), panels = [];
  for (let z = 4; z > -64; z -= 4) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.6), panelM.clone()); p.position.set(0, 2.98, z); scene.add(p); panels.push(p); }
  const lights = [4, -9, -22, -35, -48, -60].map(z => { const l = new THREE.PointLight(0xe8fff4, 12, 15, 1.4); l.position.set(0, 2.7, z); scene.add(l); return l; });
  const room = new THREE.PointLight(0xe8fff4, 8, 12, 1.4); room.position.set(0, 2.7, 12); scene.add(room); lights.push(room);
  // emergency exit sign and door
  const exitTex = textTex(512, 160, '#1a8a3a', [['非常口', '800 80px "Zen Kaku Gothic New", sans-serif', '#fff', 300, 60, 'center'], ['EMERGENCY EXIT', '700 30px "Zen Kaku Gothic New", sans-serif', '#fff', 300, 128, 'center'], ['🏃', '80px sans-serif', '#fff', 70, 80, 'center']]);
  signMesh(scene, exitTex, 1.4, 0.44, 0, 2.6, -64.9, 0, true);
  const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.3, 0.08), std(0x5a6a6a, {metalness: 0.5, roughness: 0.4})); exitDoor.position.set(0, 1.15, -64.95); scene.add(exitDoor);
  const exitGlow = new THREE.PointLight(0x2aff6a, 4, 8, 1.6); exitGlow.position.set(0, 2.4, -63.8); scene.add(exitGlow);
  for (const z of [-20, -42]) { const s = signMesh(scene, exitTex, 0.9, 0.28, 0, 2.8, z, 0, true); }
  // obstacles: gurney, wheelchair, laundry cart, nurse station, IV stands, a fallen cabinet
  const metal = std(0xb8bcc2, {metalness: 0.7, roughness: 0.35}), sheet = std(0xe8ece8, {roughness: 0.9});
  const gurney = (x, z, r) => { const g = new THREE.Group(); const top = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 2), sheet); top.position.y = 0.8; g.add(top);
    for (const [a, b] of [[-0.3, -0.9], [0.3, -0.9], [-0.3, 0.9], [0.3, 0.9]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8), metal); l.position.set(a, 0.4, b); g.add(l); }
    g.position.set(x, 0, z); g.rotation.y = r; scene.add(g); };
  gurney(1.45, -8, 0.15); W.boxes.push([1.0, -9.1, 1.9, -6.9]);
  gurney(-1.5, -38, -0.25); W.boxes.push([-2.0, -39.1, -1.0, -36.9]);
  const wc = new THREE.Group(); const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), std(0x2a2a30)); seat.position.y = 0.5; wc.add(seat);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 20), metal); w.position.set(s * 0.3, 0.32, 0); w.rotation.y = Math.PI / 2; wc.add(w); }
  wc.position.set(-1.6, 0, -17); wc.rotation.y = 0.7; scene.add(wc); W.circles.push([-1.6, -17, 0.45]);
  const cart = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1, 1.2), std(0x3a6a9a)); cart.position.set(1.55, 0.5, -26); scene.add(cart); W.boxes.push([1.1, -26.65, 2.0, -25.35]);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 4), std(0xc8b89a)); desk.position.set(-2.0, 0.55, -30); scene.add(desk); W.boxes.push([-2.6, -32, -1.4, -28]);
  const deskSign = textTex(256, 64, '#2a5a8a', [['ナースステーション', '700 26px "Zen Kaku Gothic New", sans-serif', '#fff', 128, 32, 'center']]); signMesh(scene, deskSign, 1.4, 0.35, -2.55, 2.4, -30, Math.PI / 2, false);
  for (const [x, z] of [[2.0, -14], [-2.0, -23], [1.9, -45], [-1.9, -52]]) { const iv = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.9), metal); iv.position.set(x, 0.95, z); scene.add(iv);
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.05), new THREE.MeshStandardMaterial({color: 0xd8f0ff, transparent: true, opacity: 0.7})); bag.position.set(x, 1.75, z); scene.add(bag); W.circles.push([x, z, 0.22]); }
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 0.9), std(0x8a8a80)); cab.position.set(0.95, 0.3, -46); cab.rotation.y = 0.12; scene.add(cab); W.boxes.push([-0.2, -46.6, 2.1, -45.4]);
  const files = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.02, 0.22), std(0xf2eee0), 30), m4 = new THREE.Matrix4();
  for (let i = 0; i < 30; i++) { m4.makeRotationY(rnd(0, TAU)); m4.setPosition(rnd(-1.5, 2), 0.01, -46 + rnd(-3, 3)); files.setMatrixAt(i, m4); } scene.add(files);
  // Josiah's room: the bed, the heart monitor, a window onto Sendai at night, a television
  const B = HOSPITAL.bed;
  const bed = new THREE.Group(); const mat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.2, 2.1), sheet); mat.position.y = 0.6; bed.add(mat);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.12, 2.16), metal); frame.position.y = 0.45; bed.add(frame);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.8, 0.06), metal); head.position.set(0, 0.8, 1.07); bed.add(head);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.35), sheet); pillow.position.set(0, 0.76, 0.8); bed.add(pillow);
  for (const [a, b] of [[-0.45, -0.95], [0.45, -0.95], [-0.45, 0.95], [0.45, 0.95]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45), metal); l.position.set(a, 0.22, b); bed.add(l); }
  bed.position.set(B.x, 0, B.z); scene.add(bed); W.boxes.push([B.x - 0.55, B.z - 1.1, B.x + 0.55, B.z + 1.1]);
  const monTex = canvasTex(256, 160, () => {});
  const monitor = new THREE.Group(); const mb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.2), std(0x2a2c30)); monitor.add(mb);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.3), new THREE.MeshBasicMaterial({map: monTex})); scr.position.z = 0.101; monitor.add(scr);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3), metal); pole.position.y = -0.8; monitor.add(pole);
  monitor.position.set(3.6, 1.45, 13.4); monitor.rotation.y = -Math.PI / 2 - 0.5; scene.add(monitor); W.circles.push([3.6, 13.4, 0.2]);
  let ecgX = 0, ecgT = 0; W.ecgRate = 1.2; W.ecgFlat = false;
  const drawEcg = (dt) => { const g = monTex.userData.g; ecgT += dt;
    if (ecgX === 0) { g.fillStyle = '#020604'; g.fillRect(0, 0, 256, 160); }
    const steps = Math.ceil(dt * 120); for (let i = 0; i < steps; i++) { ecgX = (ecgX + 1) % 256; const ph = (ecgT * W.ecgRate + i / 120) % 1;
      const y = W.ecgFlat ? 90 : 90 - (ph > 0.1 && ph < 0.13 ? 60 : ph > 0.13 && ph < 0.16 ? -20 : ph > 0.3 && ph < 0.38 ? 8 : 0);
      g.fillStyle = '#020604'; g.fillRect(ecgX, 0, 6, 160); g.fillStyle = W.ecgFlat ? '#ff3030' : '#30ff70'; g.fillRect(ecgX, y, 2, 3); }
    g.fillStyle = '#020604'; g.fillRect(170, 4, 84, 30); g.fillStyle = W.ecgFlat ? '#ff3030' : '#30ff70'; g.font = '700 26px monospace'; g.fillText(W.ecgFlat ? '---' : String(Math.round(W.ecgRate * 60)), 180, 28); monTex.needsUpdate = true; };
  const nightView = canvasTex(512, 256, (g) => { g.fillStyle = '#06080e'; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 40; i++) { const x = Math.random() * 512, w = rnd(16, 50), h = rnd(40, 200); g.fillStyle = '#0c0f16'; g.fillRect(x, 256 - h, w, h);
    for (let k = 0; k < 5; k++) { g.fillStyle = Math.random() < 0.5 ? '#ffd9a0' : '#9fb8ff'; g.fillRect(x + rnd(2, w - 5), 256 - rnd(5, h - 5), 3, 3); } } g.fillStyle = '#e8ecff'; g.beginPath(); g.arc(420, 50, 14, 0, TAU); g.fill(); });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.4), new THREE.MeshBasicMaterial({map: nightView})); win.position.set(4.48, 1.7, 11.5); win.rotation.y = -Math.PI / 2; scene.add(win);
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4), std(0xb8d0c8, {side: THREE.DoubleSide})); curtain.position.set(4.4, 1.6, 9.6); curtain.rotation.y = -Math.PI / 2; scene.add(curtain);
  const tvTex = canvasTex(512, 288, () => {});
  const tv = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshBasicMaterial({map: tvTex})); tv.position.set(-4.45, 2.0, 12.4); tv.rotation.y = Math.PI / 2; scene.add(tv);
  W.tv = (lines, col = '#0a2a56') => { const g = tvTex.userData.g; g.fillStyle = col; g.fillRect(0, 0, 512, 288); g.fillStyle = '#fff'; lines.forEach(([t, f], i) => { g.font = f; g.fillText(t, 20, 60 + i * 64); }); tvTex.needsUpdate = true; };
  W.tv([['ニュース  NHK仙台', '700 36px "Zen Kaku Gothic New", sans-serif'], ['北山の墓地で崩落', '700 44px "Zen Kaku Gothic New", sans-serif'], ['Collapse at Kitayama cemetery', '500 28px "Zen Kaku Gothic New", sans-serif'], ['11月20日  03:14', '500 28px "Zen Kaku Gothic New", sans-serif']]);
  const chair = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.6), std(0x5a6a7a)); chair.position.set(-2.6, 0.25, 13); scene.add(chair); W.boxes.push([-2.95, 12.65, -2.25, 13.35]);
  W.flashLight = new THREE.PointLight(0xf0f6ff, 0, 14, 1.5); scene.add(W.flashLight);
  W.camClamp = v => { if (v.z < 7.5) { v.x = clamp(v.x, -2.35, 2.35); v.z = Math.max(v.z, -64.6); } else { v.x = clamp(v.x, -4.2, 4.2); v.z = Math.min(v.z, 15.7); } v.y = clamp(v.y, 0.3, 2.8); };
  let mode = 'normal';
  W.lights = m => { mode = m; };
  W.update = (t, dt) => {
    drawEcg(dt);
    let I = 12, col = 0xe8fff4, pe = 1.6;
    if (W.flicker > 0) { W.flicker -= dt; if (Math.random() < 0.4) { I = 0.4; pe = 0.05; } }
    if (mode === 'dark') { I = 0.6; pe = 0.03; col = 0xff2020; }
    else if (mode === 'red') { I = 5 + Math.sin(t * 4) * 3; col = 0xff2020; pe = 0.1; }
    else if (mode === 'flicker') { I = 10 + (Math.random() < 0.06 ? -9 : 0); }
    const band = z => z < -24 && z > -51;  // 'silhouette': only this stretch of corridor stays lit
    for (const l of lights) { if (mode === 'silhouette') { l.intensity = band(l.position.z) ? 6 : 0.05; l.color.set(0xdfe8ff); } else { l.intensity = I; l.color.set(col); } }
    panels.forEach((p, i) => { if (mode === 'silhouette') { p.material.emissiveIntensity = band(p.position.z) ? 0.9 : 0.01; p.material.emissive.set(0xeef4ff); return; }
      p.material.emissiveIntensity = mode === 'red' ? (Math.sin(t * 4 + i) > 0.6 ? 0.8 : 0.02) : pe; p.material.emissive.set(mode === 'red' ? 0xff2020 : 0xf0fff6); });
    exitGlow.intensity = mode === 'silhouette' ? 0.6 : 4 + Math.sin(t * 3) * 1;
  };
  return W;
}
