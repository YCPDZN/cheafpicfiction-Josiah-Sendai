// Josiah's animation library: pure pose functions for the 19-bone rig.
// Each pose is {Bone: [x, y, z] Euler (XYZ)} plus hipY (hip height offset) and yawOff (extra body spin).
// Conventions (rig rest pose = arms down, facing +Z):
//   UpperArm x<0 raises the arm forward, "out" lifts it away from the body; ForeArm x<0 bends the elbow.
//   UpLeg x<0 swings the thigh forward; Leg x>0 bends the knee; Hips x>0 pitches the body forward.
export const BN = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'Shoulder_L', 'Shoulder_R', 'UpperArm_L', 'UpperArm_R', 'ForeArm_L', 'ForeArm_R',
  'Hand_L', 'Hand_R', 'UpLeg_L', 'UpLeg_R', 'Leg_L', 'Leg_R', 'Foot_L', 'Foot_R'];
export const HIP0 = 0.92;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);

export function newPose() { const o = {hipY: 0, yawOff: 0}; for (const n of BN) o[n] = [0, 0, 0]; return o; }
export function copyPose(p) { const o = {hipY: p.hipY, yawOff: p.yawOff}; for (const n of BN) o[n] = p[n].slice(); return o; }
export function mix(o, b, k) { if (k <= 0) return; for (const n of BN) for (let i = 0; i < 3; i++) o[n][i] = lerp(o[n][i], b[n][i], k); o.hipY = lerp(o.hipY, b.hipY, k); }
export function arm(o, s, fwd, out, elbow, twist = 0) { const k = s === 'L' ? -1 : 1; o['UpperArm_' + s] = [fwd, twist * k, out * k]; o['ForeArm_' + s] = [elbow, 0, 0]; }
export function leg(o, s, thigh, knee, foot = 0, spread = 0) { const k = s === 'L' ? -1 : 1; o['UpLeg_' + s] = [thigh, 0, spread * k]; o['Leg_' + s] = [knee, 0, 0]; o['Foot_' + s] = [foot, 0, 0]; }

/* ---------- crossed arms (the menu / waiting pose), solved from a forearm direction ---------- */
function rx(a) { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }
function rz(a) { const c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; }
function mm(a, b) { return a.map((r, i) => [0, 1, 2].map(j => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j])); }
function mv(m, v) { return m.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]); }
function tr(m) { return [0, 1, 2].map(i => [0, 1, 2].map(j => m[j][i])); }
function axisAngle(ax, a) { const [x, y, z] = ax, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]]; }
function euler(m) { const y = Math.asin(clamp(m[0][2], -1, 1)); return Math.abs(m[0][2]) < 0.9999999 ? [Math.atan2(-m[1][2], m[2][2]), y, Math.atan2(-m[0][1], m[0][0])] : [Math.atan2(m[2][1], m[1][1]), y, 0]; }
export const CROSS = (() => {
  const out = {};
  for (const [s, fwd, o, dw] of [['L', -0.3, -0.12, [1, 0.1, 0.38]], ['R', -0.38, 0.12, [-1, 0.2, 0.46]]]) {
    const Ru = mm(rx(fwd), rz(o)); const l = Math.hypot(...dw); const d = mv(tr(Ru), dw.map(v => v / l));
    const down = [0, -1, 0], ax = [down[1] * d[2] - down[2] * d[1], down[2] * d[0] - down[0] * d[2], down[0] * d[1] - down[1] * d[0]];
    const sn = Math.hypot(...ax), ang = Math.atan2(sn, -d[1]);
    out['UpperArm_' + s] = euler(Ru); out['ForeArm_' + s] = euler(axisAngle(ax.map(v => v / sn), ang));
  }
  return out;
})();

/* ---------- locomotion ---------- */
export function stance(o, t) {
  o.hipY = -0.045;
  o.Hips = [0, 0.2, 0]; o.Spine = [0.06, 0.12, 0]; o.Chest = [0.04 + Math.sin(t * 2.2) * 0.03, 0.08, 0]; o.Neck = [0, -0.15, 0]; o.Head = [0.06, -0.2, 0];
  arm(o, 'L', -0.6, 0.28, -1.3); arm(o, 'R', -0.3, 0.38, -0.75);
  leg(o, 'L', -0.42, 0.55, -0.12, 0.08); leg(o, 'R', 0.12, 0.38, -0.25, 0.12);
}
export function relaxed(o, t) {
  o.hipY = 0; leg(o, 'L', 0, 0.04, 0, 0.05); leg(o, 'R', 0, 0.04, 0, 0.05);
  o.Chest = [Math.sin(t * 1.6) * 0.02, 0, 0]; arm(o, 'L', -0.05, 0.08, -0.12); arm(o, 'R', -0.05, 0.08, -0.12);
}
export function crossedPose(o, t) {
  relaxed(o, t); for (const k in CROSS) o[k] = CROSS[k].slice();
  o.Head = [0.08, Math.sin(t * 0.5) * 0.35, 0]; o.Neck = [0.02, Math.sin(t * 0.5) * 0.1, 0];
}
export function runPose(o, ph, amt) {
  const s = Math.sin(ph), c = Math.cos(ph);
  leg(o, 'L', (-0.95 * s - 0.1) * amt, (0.2 + 1.1 * Math.max(0, c)) * amt + 0.05, 0.25 * s * amt, 0.04);
  leg(o, 'R', (0.95 * s - 0.1) * amt, (0.2 + 1.1 * Math.max(0, -c)) * amt + 0.05, -0.25 * s * amt, 0.04);
  arm(o, 'L', (0.8 * s - 0.15) * amt, 0.18, -1.5 * amt - 0.2);
  arm(o, 'R', (-0.8 * s - 0.15) * amt, 0.18, -1.5 * amt - 0.2);
  o.Hips = [0, -0.2 * s * amt, 0]; o.Spine = [0.25 * amt, 0.15 * s * amt, 0]; o.Chest = [0.06, 0.15 * s * amt, 0]; o.Neck = [-0.12 * amt, 0, 0]; o.Head = [-0.08 * amt, 0, 0];
  o.hipY = -0.06 * amt + Math.abs(c) * 0.08 * amt;
}
export function walkPose(o, ph, amt) {
  const s = Math.sin(ph), c = Math.cos(ph); amt = Math.min(1, amt);
  leg(o, 'L', -0.45 * s * amt, 0.1 + 0.5 * Math.max(0, c) * amt, 0.15 * s * amt); leg(o, 'R', 0.45 * s * amt, 0.1 + 0.5 * Math.max(0, -c) * amt, -0.15 * s * amt);
  arm(o, 'L', 0.35 * s * amt, 0.1, -0.25); arm(o, 'R', -0.35 * s * amt, 0.1, -0.25);
  o.Hips = [0, -0.08 * s * amt, 0]; o.Spine = [0.04, 0.06 * s * amt, 0]; o.Chest = [0, 0.05 * s * amt, 0]; o.Neck = [0, 0, 0]; o.Head = [0.05, 0, 0];
  o.hipY = -0.02 + Math.abs(c) * 0.03 * amt;
}
export function strafePose(o, ph, amt, side, fwd) {
  if (Math.abs(fwd) >= Math.abs(side)) { runPose(o, ph, amt * 0.75); arm(o, 'L', -0.6, 0.28, -1.3); arm(o, 'R', -0.3, 0.38, -0.75); return; }
  const s = Math.sin(ph), sg = Math.sign(side) || 1;
  leg(o, 'L', -0.3, 0.5 + 0.3 * Math.max(0, s) * amt, -0.1, 0.1 + (sg < 0 ? 0.35 : 0.1) * Math.max(0, s) * amt);
  leg(o, 'R', 0.05, 0.45 + 0.3 * Math.max(0, -s) * amt, -0.2, 0.1 + (sg > 0 ? 0.35 : 0.1) * Math.max(0, -s) * amt);
  o.Spine[2] = -0.12 * sg * amt; o.hipY = -0.08 + Math.abs(Math.cos(ph)) * 0.04 * amt;
}

/* ---------- combat ---------- */
// light (right arm) / light2 (left arm): cocked whip, torso coil, then an elbow-snap crack across the body with a lunge.
export function whipPose(o, side, t, C) {
  const k = side === 'R' ? 1 : -1, other = side === 'R' ? 'L' : 'R';
  const wind = ease(seg(t, 0, C.a0)), snap = ease(seg(t, C.a0, C.a1)), rec = ease(seg(t, C.a1 + 0.06, C.dur));
  const base = copyPose(o);
  const tw = lerp(lerp(0, 0.8 * k, wind), -0.7 * k, snap);
  o.Hips = [0, tw * 0.35, 0]; o.Spine = [0.12, tw * 0.35, 0]; o.Chest = [0.05, tw * 0.45, 0]; o.Neck = [0, -tw * 0.3, 0]; o.Head = [0.05, -tw * 0.35, 0];
  arm(o, side, lerp(lerp(-0.4, -1.1, wind), -1.55, snap), lerp(lerp(0.35, 1.45, wind), -0.45, snap), lerp(lerp(-0.9, -1.9, wind), -0.05, snap));
  arm(o, other, -0.9, 0.2, -1.5);
  leg(o, other, lerp(-0.3, -0.85, snap), lerp(0.5, 0.85, snap), -0.1, 0.1);
  leg(o, side, lerp(0.1, 0.5, snap), lerp(0.35, 0.2, snap), -0.3, 0.12);
  o.hipY = lerp(-0.06, -0.18, snap);
  mix(o, base, rec);
}
// light3: leaping 360° chain whirlwind, both arms flung wide.
export function spinPose(o, t, C) {
  const base = copyPose(o), w0 = C.a0 * 0.5;
  const k = ease(seg(t, w0, C.a1)), up = Math.sin(Math.PI * seg(t, w0, C.a1)), rec = ease(seg(t, C.a1 + 0.05, C.dur));
  o.yawOff = -k * TAU;
  if (t < w0) { const w = ease(t / w0); arm(o, 'L', -0.6, lerp(0.3, 1.0, w), -1.0); arm(o, 'R', -0.6, lerp(0.3, 1.0, w), -1.0); o.hipY = -0.15 * w; leg(o, 'L', -0.6 * w, 0.9 * w, 0); leg(o, 'R', -0.2 * w, 0.7 * w, 0); o.Spine = [0.2 * w, 0.4 * w, 0]; }
  else { arm(o, 'L', -0.25, 1.45, -0.1); arm(o, 'R', -0.25, 1.45, -0.1); o.Hips = [0, 0, 0]; o.Spine = [0.1, 0, 0]; o.Chest = [0, 0, 0]; o.Neck = [0, 0, 0]; o.Head = [0.1, 0, 0];
    leg(o, 'L', -0.9 * up, 1.3 * up + 0.2, -0.3); leg(o, 'R', -0.3 * up, 0.9 * up + 0.2, -0.3); o.hipY = 0.35 * up - 0.05; }
  mix(o, base, rec);
}
// dash: roll into a low chain-spear thrust.
export function dashPose(o, t, C) {
  const base = copyPose(o), go = ease(seg(t, 0, C.a0)), rec = ease(seg(t, C.a1 + 0.05, C.dur));
  o.Hips = [0.25 * go, 0, 0]; o.Spine = [0.3 * go, -0.25, 0]; o.Chest = [0.1, -0.25, 0]; o.Neck = [-0.35 * go, 0.3, 0]; o.Head = [-0.2, 0.2, 0];
  arm(o, 'R', -1.6 * go, 0.05, -0.05); arm(o, 'L', 0.9 * go, 0.25, -0.5);
  leg(o, 'L', -1.1 * go, 0.4, 0.2); leg(o, 'R', 0.8 * go, 0.6, 0.3);
  o.hipY = -0.2 * go;
  mix(o, base, rec);
}
// heavy: crouch, leap with both chains overhead, superhero landing slam.
export function heavyPose(o, t, C) {
  const base = copyPose(o);
  const crouch = ease(seg(t, 0, 0.14)), slam = ease(seg(t, 0.46, 0.6)), rec = ease(seg(t, 0.78, C.dur));
  if (t < 0.14) {
    o.hipY = -0.3 * crouch; leg(o, 'L', -1.0 * crouch, 1.5 * crouch, -0.4 * crouch, 0.12); leg(o, 'R', -0.7 * crouch, 1.4 * crouch, -0.5 * crouch, 0.12);
    arm(o, 'L', 0.7 * crouch, 0.4, -0.6); arm(o, 'R', 0.7 * crouch, 0.4, -0.6); o.Spine = [0.35 * crouch, 0, 0]; o.Hips = [0.15 * crouch, 0, 0];
  } else if (t < 0.46) {
    const a = ease(seg(t, 0.14, 0.3)); o.hipY = 0;
    leg(o, 'L', -1.2 * a, 1.6 * a, 0.3, 0.1); leg(o, 'R', -0.4 * a, 1.3 * a, 0.4, 0.1);
    arm(o, 'L', -3.0 * a, 0.25, -0.5 * a); arm(o, 'R', -3.0 * a, 0.25, -0.5 * a);
    o.Hips = [0.1 * a, 0, 0]; o.Spine = [-0.12 * a, 0, 0]; o.Chest = [-0.08 * a, 0, 0]; o.Neck = [0.2 * a, 0, 0]; o.Head = [0.15, 0, 0];
  } else {
    o.hipY = lerp(0, -0.4, slam);
    leg(o, 'L', lerp(-1.2, -1.35, slam), lerp(1.6, 2.0, slam), lerp(0.3, -0.5, slam), 0.15); leg(o, 'R', lerp(-0.4, 0.5, slam), lerp(1.3, 1.6, slam), -0.3, 0.15);
    arm(o, 'L', lerp(-3.0, -0.9, slam), 0.3, -0.2); arm(o, 'R', lerp(-3.0, -0.9, slam), 0.3, -0.2);
    o.Spine = [lerp(-0.12, 0.55, slam), 0, 0]; o.Chest = [lerp(-0.08, 0.2, slam), 0, 0]; o.Hips = [0.15 * slam, 0, 0]; o.Neck = [-0.3 * slam, 0, 0]; o.Head = [0, 0, 0];
  }
  mix(o, base, rec);
}
export const heavyAir = t => 1.25 * Math.sin(Math.PI * seg(t, 0.14, 0.58));
// dodge: full forward flip-roll, tucked tight.
export function rollPose(o, k) {
  const s = Math.sin(Math.PI * k);
  o.Hips = [ease(k) * TAU, 0, 0]; o.hipY = -0.45 * s;
  leg(o, 'L', -2.1 * s, 2.3 * s, 0); leg(o, 'R', -2.0 * s, 2.2 * s, 0);
  arm(o, 'L', -1.9 * s, 0.2, -1.6 * s); arm(o, 'R', -1.9 * s, 0.2, -1.6 * s);
  o.Spine = [0.5 * s, 0, 0]; o.Chest = [0.3 * s, 0, 0]; o.Neck = [0.5 * s, 0, 0]; o.Head = [0.2 * s, 0, 0];
}
export function healPose(o, t, dur) {
  const kk = Math.min(1, Math.sin(Math.PI * Math.min(1, t / dur)) * 1.5);
  arm(o, 'R', lerp(-0.3, -1.0, kk), lerp(0.38, -0.35, kk), lerp(-0.75, -2.35, kk)); o.Head = [-0.4 * kk, 0, 0]; o.Neck = [-0.15 * kk, 0, 0]; o.Chest[0] = -0.1 * kk;
}
export function flashPose(o, t) {
  const k = ease(Math.min(1, t / 0.12));
  arm(o, 'R', -1.55 * k, lerp(0.38, -0.05, k), lerp(-0.75, -0.05, k)); arm(o, 'L', -1.7 * k, lerp(0.28, -0.55, k), lerp(-1.3, -2.1, k));
  o.Head = [0.15 * k, -0.15 * k, 0]; o.Chest[1] = -0.1;
}
export function hurtPose(o, t) {
  const k = Math.sin(Math.PI * Math.min(1, t / 0.42));
  o.Hips[0] -= 0.3 * k; o.Spine = [-0.25 * k, 0, 0]; o.Head = [-0.35 * k, 0, 0];
  arm(o, 'L', 0.3 * k, 0.9 * k + 0.2, -0.4); arm(o, 'R', 0.3 * k, 0.9 * k + 0.2, -0.4);
}
// on his knees. up (0..1) lifts his face to the ceiling and opens his arms; at 0 he is hunched, hands over his face, sobbing
export function kneelPose(o, t, up = 0) {
  const d = 1 - up, sob = Math.sin(t * 11) * 0.03 * d;
  o.hipY = -0.44; o.Hips = [0, 0, 0];
  leg(o, 'L', 0.05, 1.6, 0.7, 0.1); leg(o, 'R', 0.05, 1.6, 0.7, 0.1);
  o.Spine = [0.35 * d - 0.08 * up, 0, 0]; o.Chest = [0.3 * d - 0.15 * up + sob, 0, 0];
  o.Neck = [0.25 * d - 0.3 * up, 0, 0]; o.Head = [0.35 * d - 0.55 * up, 0, 0];
  arm(o, 'L', lerp(-1.25, -0.25, up), lerp(0.05, 0.35, up), lerp(-2.2, -0.25, up)); arm(o, 'R', lerp(-1.25, -0.25, up), lerp(0.05, 0.35, up), lerp(-2.2, -0.25, up));
}
// reaching for his chains: right arm thrust out, left hand gripping the right forearm. strain makes it shake
export function summonPose(o, t, strain = 0) {
  stance(o, t); o.hipY = -0.06; const sh = Math.sin(t * 40) * 0.05 * strain;
  arm(o, 'R', -1.55 + sh, -0.05, -0.05 + sh); arm(o, 'L', -1.2, -0.45, -1.35);
  o.Head = [0.08, 0, 0]; o.Neck = [0, 0, 0]; o.Chest = [0.05 + sh * 0.5, 0, 0]; o.Spine = [0.08, 0, 0];
}
// looking down at his empty right hand
export function starePose(o, t) {
  relaxed(o, t); arm(o, 'R', -0.85, 0.12, -1.35); o.Head = [0.55, 0, 0]; o.Neck = [0.25, 0, 0];
}
// knocked flat on his back; kip (0..1) is the kip-up back to his feet.
export function downPose(o, lie, kip) {
  const L = lie * (1 - ease(kip)), s = Math.sin(Math.PI * kip);
  o.Hips = [-1.5 * L, 0, 0]; o.hipY = -0.62 * L + 0.3 * s;
  leg(o, 'L', -0.5 * L - 1.4 * s, 0.9 * L + 1.6 * s, 0); leg(o, 'R', -0.2 * L - 1.2 * s, 0.6 * L + 1.5 * s, 0);
  arm(o, 'L', -0.3 * L - 2.4 * s, 0.6 * L, -0.3 * L); arm(o, 'R', -0.5 * L - 2.4 * s, 0.5 * L, -0.6 * L);
  o.Spine = [-0.1 * L + 0.4 * s, 0, 0]; o.Chest = [0, 0, 0]; o.Head = [0.3 * L, 0, 0]; o.Neck = [0.2 * L, 0, 0];
}
export function readyPose(o, t) {
  stance(o, t); arm(o, 'L', -0.5, 0.6, -0.6); arm(o, 'R', -0.5, 0.6, -0.6);
  o.Head = [0.12, 0, 0]; o.Hips[1] = 0; o.Spine[1] = 0; o.Chest[1] = 0; o.Neck[1] = 0;
}
// seated on a bench: thighs forward, knees bent, forearms resting on the thighs. look turns the head (radians).
export function sitPose(o, t, look = 0) {
  o.hipY = -0.43; o.Hips = [0, 0, 0]; o.Spine = [0.12, 0, 0]; o.Chest = [0.04 + Math.sin(t * 1.6) * 0.015, 0, 0];
  o.Neck = [0.05, look * 0.4, 0]; o.Head = [0.08, look * 0.6, 0];
  leg(o, 'L', -1.5, 1.5, 0.05, 0.1); leg(o, 'R', -1.5, 1.5, 0.05, 0.1);
  arm(o, 'L', -0.65, 0.12, -0.75); arm(o, 'R', -0.65, 0.12, -0.75);
}
