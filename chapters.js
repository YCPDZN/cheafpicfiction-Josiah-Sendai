// Sendai — the story. Seven chapters, one branch:
//   Prologue: Arrival (airport) → 1 Operation: Sendai (the city) → 2 The Sendai Station (the train) → 3 Ambush (Kitayama)
//   → the QTE at the end of Chapter 3 decides: hit by Tadai's beam → 4A Flight (Sendai Hospital), dodge it → 4B The Final Showdown.
//   Sealing Sukuna in 4B unlocks 5 The Prime Secretary (Kitayama again, against him in person).
// Each chapter: a world, its bosses (tuning + lines), cutscenes (timed events + an update that poses actors and the camera),
// and stages (explore | fight | escape) that the engine in game.js runs.
import {clamp, lerp, ease, seg, rnd} from './kit.js';
import {buildAirport, carouselPoint, buildCity, buildStation, CARRIAGE, buildGrave, GRAVE, buildHospital, HOSPITAL} from './worlds.js';

export const ORDER = ['prologue', 'ch1', 'ch2', 'ch3', 'ch4a', 'ch4b', 'ch5'];

const SF = 'Ryōmen Sukuna · front face', SR = 'Ryōmen Sukuna · rear face', JR = 'Josiah Richards', HALE = 'Office (D. Hale)';
const HEAL = [SR, 'Canned coffee. The elixir of the civil service.', 4.8, true];

// little helpers for cut scripts
// stretch a cutscene's original timeline to fit recorded voice lines: keys are [newTime, oldTime]
const retime = (t, k) => { for (let j = 1; j < k.length; j++) if (t <= k[j][0] || j === k.length - 1) { const [a0, b0] = k[j - 1], [a1, b1] = k[j]; return b0 + (b1 - b0) * clamp((t - a0) / (a1 - a0), 0, 1); } return t; };
const walkTo = (P, x0, z0, x1, z1, k, speed = 1.1) => { P.x = lerp(x0, x1, k); P.z = lerp(z0, z1, k); P.yaw = Math.atan2(x1 - x0, z1 - z0); P.cine = k < 1 ? 'walk' : 'idle'; P.speed = k < 1 ? speed : 0; };
const chainsIn = (P, t, a, b) => { P.chainsK = ease(seg(t, a, b)); };
const beatSound = () => { let last = -1; return (G, t, rate = 1.2) => { const n = Math.floor(t * rate); if (n !== last) { last = n; G.A.beep(); } }; };

/* ================================================================== */
/* PROLOGUE · Arrival                                                   */
/* ================================================================== */
const ONRYO = {id: 'onryo', look: 'onryo', name: '待人の怨霊', sub: 'Machibito no Onryō, the Spirit Who Waits', hp: 1000, poise: [200, 250], p2: 0.5,
  moves: {swipe: {dmg: 22, combo: [2, 3]}, lunge: {dmg: 28}, barrage: {n: [3, 5], shot: 'case', dmg: 15, speed: 12.5}, wail: {dmg: 26, r: 13}},
  lines: {flash: [JR, 'Doesn\'t like the camera. Noted.', 2.8]}};

const prologue = {
  id: 'prologue', label: 'Prologue', title: 'Arrival', world: buildAirport, music: 49,
  card: {k: '仙台空港', n: 'Sendai Airport', d: 'Natori, Miyagi Prefecture · 14 November 2018, 23:52'},
  bosses: [ONRYO], mocks: [], firstStage: 'fight',
  cuts: {
    intro: {
      len: 43,
      ev: [
        [0.05, G => G.title(true)],
        [3.3, G => G.title(false)],
        [3.6, G => G.A.jet()],
        [9.0, G => { G.A.chime(); G.A.doors(); }],
        [11.6, G => { G.phone(true, HALE, 'Land safe? Leave means leave, Josiah. Don\'t go looking for him.'); G.A.buzz(); }],
        [14.4, G => G.phone(false)],
        [14.6, G => G.say(JR, 'Too late for that.', 1.9)],
        [20.4, G => G.say(JR, 'Last flight in, and not a soul about.', 3.2)],
        [22.3, G => { G.W.flicker = 1.6; G.W.board('glitch'); G.A.buzzHum(); }],
        [24.4, G => G.A.growl(1)],
        [26.0, G => G.W.board('sukuna')],
        [26.9, G => G.A.growl(0.72)],
        [29.2, G => { G.W.lights('dark'); G.A.powerDown(); }],
        [29.6, G => { G.W.lid = 1; G.A.burst(); G.FX.burst(0, 0.9, -5.6, 40, 0xff2a2a, 4); }],
        [31.0, G => G.A.scream()],
        [34.0, G => G.A.whoosh(0.6)],
        [34.6, G => { G.flash(0.9); G.shake(1); G.A.impact(); G.FX.burst(0, 1.3, -3.4, 30, 0xff3030, 6); }],
        [38.4, G => G.A.chains()],
        [38.9, G => G.say(JR, 'Right then.', 2)],
        [39.6, G => { G.nameCard(G.B.onryo, true); G.A.bossSting(); }],
        [42.2, G => G.nameCard(null, false)]
      ],
      update(G, t) {
        const {P, W} = G, B = G.B.onryo;
        W.plane.position.x = -46 + clamp(t - 3, 0, 40) * 8.5;
        W.doorK = t < 9 ? 0 : t < 15 ? ease(seg(t, 9, 10)) : 1 - ease(seg(t, 15, 16.5));
        P.cine = 'idle'; P.speed = 0;
        if (t < 9.6) { P.x = 0; P.z = 13.5; P.cine = 'hidden'; }
        else if (t < 16) { const k = seg(t, 9.6, 16); P.x = 0.15; P.z = lerp(12.6, 6, k); P.yaw = Math.PI; P.cine = 'walk'; P.speed = 1.05; }
        else if (t < 20) { const k = seg(t, 16, 20); P.x = lerp(0.15, 0, k); P.z = lerp(6, -3.4, k); P.yaw = Math.PI; P.cine = 'walk'; P.speed = 2.35; }
        else if (t < 34.6) { P.x = 0; P.z = -3.4; P.yaw = Math.PI; P.cine = 'wait'; }
        else if (t < 35.3) { const k = seg(t, 34.6, 35.3); P.z = lerp(-3.4, 1.4, 1 - (1 - k) * (1 - k)); P.cine = 'down'; }
        else if (t < 37.4) { P.z = 1.4; P.cine = 'down'; }
        else if (t < 38.5) { P.z = 1.4; P.cine = 'rise'; P.riseK = seg(t, 37.4, 38.5); }
        else { P.z = 1.4; P.cine = 'ready'; }
        const sk = seg(t, 23.5, 28.6), sp = carouselPoint(lerp(0.05, 0.662, ease(sk)));
        W.suitcase.position.set(sp[0], 0.86, sp[1]); W.suitcase.visible = t > 23.5;
        if (t < 29.7) B.state = 'hidden';
        else if (t < 34.0) { const k = ease(seg(t, 29.7, 32.6)); Object.assign(B, {state: 'cine', x: 0, z: -6.0, y: lerp(-2.2, 0.45, k), scale: lerp(0.25, 1, k), yaw: 0, glow: t > 30.8 ? 1 : 0.3, lean: 0, anim: 'rise'}); }
        else if (t < 34.6) { const k = seg(t, 34.0, 34.6); Object.assign(B, {z: lerp(-6.0, -4.0, k * k), y: lerp(0.45, 0.25, k), lean: 0.6, anim: 'lunge'}); }
        else { const k = seg(t, 34.6, 38); Object.assign(B, {z: lerp(-4.0, -3.6, k), y: 0.4, lean: lerp(0.6, 0, k), anim: 'idle', glow: 0.5}); }
        const s = G.shot;
        if (t < 9) { const k = seg(t, 3.3, 9); s(lerp(-5, -2.2, k), 1.6, -10.4, lerp(-12, 6, k), 2.4, -30); }
        else if (t < 16) s(1.25, 1.0, P.z - 3.5, 0, 1.55, P.z);
        else if (t < 20) { const k = seg(t, 16, 20); s(lerp(9, 7.6, k), lerp(4.4, 3.6, k), lerp(3, -0.5, k), 0, 1.1, lerp(1, -4, k)); }
        else if (t < 24) { const k = seg(t, 20, 24); s(lerp(2.1, 1.6, k), 1.75, lerp(-5.15, -4.95, k), 0, 1.55, -3.4); }
        else if (t < 26 || (t >= 27.4 && t < 29.2)) s(-2.2, 1.25, -3.9, W.suitcase.position.x * 0.6, 0.85, W.suitcase.position.z);
        else if (t < 27.4) s(13.2, 3.3, 0.9, 19.4, 4.2, 0);
        else if (t < 34) { const k = seg(t, 29.2, 34); s(0.75, 0.55, lerp(-0.4, -1.1, k), 0, lerp(1.6, 2.9, k), -6); }
        else if (t < 35.6) s(6, 1.7, -1.2, 0, 1.2, -1.2);
        else { const a = lerp(0.3, 1.5, ease(seg(t, 35.6, 43))); s(Math.sin(a) * 4, 1.5, P.z + Math.cos(a) * -4, 0, 1.25, P.z - 0.6); }
        chainsIn(P, t, 38.2, 39.6);
      },
      end: G => G.beginPlay('fight')
    }
  },
  stages: {
    fight: {kind: 'fight', objective: 'Banish the spirit waiting at baggage claim',
      setup(G) {
        const {W, P} = G;
        W.lights('flicker'); W.board('delayed'); W.lid = 1; W.suitcase.visible = true; W.plane.position.x = 60; W.doorK = 0; W.flicker = 0;
        const sp = carouselPoint(0.662); W.suitcase.position.set(sp[0], 0.86, sp[1]);
        Object.assign(P, {x: 0, z: 1.4, yaw: Math.PI});
        G.activate(G.B.onryo, {x: 0, z: -3.6, yaw: 0, think: 1.4});
      },
      win: G => G.endChapter({big: 'Spirit Banished', k: '怨霊退散', p: 'The Spirit Who Waits is gone. It will not be the last thing in Sendai that waits.', next: 'ch1', unlock: 'ch1'})}
  }
};

/* ================================================================== */
/* CHAPTER 1 · Operation: Sendai                                        */
/* ================================================================== */
const TADAI = (hp = 1100, thinkK = 1) => ({id: 'tadai', look: 'tadai', name: 'タダイ', sub: 'Tadai, the Lone Curse', hp, poise: [210, 260], p2: 0.5, speed: 2.4, thinkK,
  ring: 0xa040ff, blood: 0xa040ff, lockY: 2.1,
  moves: {swipe: {dmg: 21, combo: [2, 3]}, lunge: {dmg: 26}, barrage: {n: [3, 5], shot: 'orb', color: 0xa040ff, dmg: 14, speed: 11},
    beam: {dmg: 30, w: 1.15, dur: 0.5, width: 0.9, color: 0xa040ff}, wail: {dmg: 24, r: 12}},
  lines: {flash: ['Tadai', 'My eye! Your little light—', 3.6, true],
    p2: [[0.8, 'Tadai', 'Brother. Brother, he is stronger than you said.', 5.0, true]]}});

const ch1 = {
  id: 'ch1', label: 'Chapter 1', title: 'Operation: Sendai', world: buildCity, music: 46,
  card: {k: '作戦：仙台', n: 'Operation: Sendai', d: 'Jōzenji-dōri, Aoba-ku, Sendai · 15 November 2018, 00:24'},
  bosses: [TADAI()], mocks: [], firstStage: 'explore',
  cuts: {
    intro: {
      len: 23.6,
      ev: [
        [0.05, G => G.title(true)],
        [3.4, G => G.title(false)],
        [5.0, G => { G.phone(true, HALE, 'Airport police found the arrivals hall wrecked. Tell me that wasn\'t you.'); G.A.buzz(); }],
        [8.6, G => { G.phone(false); G.say(JR, 'Technically, it was a suitcase.', 2.8); }],
        [11.6, G => G.say(JR, 'Something was sent to meet my flight. Someone knew I was coming.', 4.4)],
        [16.3, G => G.A.growl(1)],
        [18.3, G => G.A.growl(0.72)],
        [20.6, G => G.say(JR, 'Then I\'ll go and introduce myself.', 2.6)]
      ],
      update(G, t) {
        const {P} = G;
        if (t < 3.4) { P.x = 1.2; P.z = 31; P.cine = 'hidden'; }
        else if (t < 12) walkTo(P, 1.2, 31, 1.2, 24, seg(t, 3.4, 12));
        else { P.x = 1.2; P.z = 24; P.yaw = Math.PI; P.cine = 'idle'; P.speed = 0; P.look = Math.sin(t * 0.7) * 0.5; }
        const s = G.shot;
        if (t < 8) { const k = ease(seg(t, 0, 8)); s(lerp(3, 1.6, k), lerp(14, 2.4, k), lerp(14, 27.5, k), 0, lerp(2, 1.4, k), lerp(-10, 31 - 7 * seg(t, 3.4, 12), k)); }
        else if (t < 14.4) s(-2.4, 1.5, P.z - 3.2, P.x, 1.55, P.z);
        else if (t < 20.4) { const k = seg(t, 14.4, 20.4); s(lerp(1.2, 0.6, k), 1.7, P.z + 2.6, 0, lerp(2, 1.5, k), lerp(14, -20, k)); }
        else s(1.4, 1.6, P.z - 2.4, 0, 1.55, P.z);
      },
      end: G => G.beginPlay('explore')
    },
    reveal: {
      len: 22.4,
      ev: [
        [0.05, G => { G.W.lights('dark'); G.A.powerDown(); }],
        [0.9, G => { G.A.burst(); G.FX.burst(0, 0.6, -20.5, 40, 0xa040ff, 4); }],
        [2.6, G => G.say('Tadai', 'Josiah Richards. You walked the whole street. I counted your footsteps.', 7.7, true)],
        [10.3, G => G.say('Tadai', 'My brother says you are not to reach Kitayama. So I have waited here for you. Alone.', 8.3, true)],
        [18.7, G => { G.say(JR, 'You\'ll be waiting a while longer.', 2.6); G.A.chains(); }],
        [19.5, G => { G.nameCard(G.B.tadai, true); G.A.bossSting(); G.W.lights('flicker'); }],
        [22.1, G => G.nameCard(null, false)]
      ],
      update(G, t) {
        t = retime(t, [[0, 0], [2.6, 2.6], [10.3, 6.1], [18.7, 9.4], [22.4, 13.4]]);  // stretched to fit Tadai's voice lines
        const {P} = G, B = G.B.tadai;
        Object.assign(P, {x: 0, z: -12, yaw: Math.PI, cine: t < 9.4 ? 'idle' : 'ready', speed: 0, look: 0});
        const k = ease(seg(t, 0.9, 3.4));
        Object.assign(B, {state: 'cine', x: 0, z: -20.5, y: lerp(-3, 0.4, k), scale: lerp(0.3, 1, k), yaw: 0, anim: t < 3.6 ? 'rise' : t > 6 && t < 9 ? 'beam' : 'idle', glow: t > 6 && t < 9 ? 1.6 : 0.7, lean: 0});
        chainsIn(P, t, 9.4, 10.6);
        const s = G.shot;
        if (t < 2.6) s(0.9, 1.6, -9.6, 0, 1.6, -20.5);
        else if (t < 6.1) { const kk = seg(t, 2.6, 6.1); s(lerp(-1.6, -1.0, kk), 3.1, -17.4, 0, 3.6, -20.5); }
        else if (t < 9.4) s(0.25, 3.7, -18.6, 0, 3.7, -20.5);
        else { const a = lerp(0.4, 1.4, ease(seg(t, 9.4, 13.4))); s(Math.sin(a) * 4, 1.5, -12 + Math.cos(a) * 4, 0, 1.3, -13); }
      },
      end: G => G.beginPlay('fight')
    },
    outro: {
      len: 19.4,
      ev: [
        [0.4, G => G.say('Tadai', 'Not here. This is not where I end, Englishman.', 5.5, true)],
        [6.0, G => G.say('Tadai', 'Go on to the station. My brother keeps friends on the last train.', 7.2, true)],
        [13.3, G => { G.A.whoosh(0.4); G.FX.burst(G.B.tadai.x, 1, G.B.tadai.z, 30, 0xa040ff, 3); }],
        [14.2, G => G.say(JR, 'Running home to his brother. Kitayama, then. Via Sendai Station.', 5.0)]
      ],
      start(G) { const B = G.B.tadai; B.demon.setOpacity(1); Object.assign(B, {state: 'cine', scale: 0.85, y: 0.4, anim: 'stagger', glow: 0.3}); G.W.lights('restore'); },
      update(G, t) {
        const {P} = G, B = G.B.tadai;
        P.cine = 'ready'; P.speed = 0; P.yaw = Math.atan2(B.x - P.x, B.z - P.z);
        B.yaw = Math.atan2(P.x - B.x, P.z - B.z);
        const k = seg(t, 13.1, 14.3); B.y = lerp(0.4, -3.2, ease(k)); B.demon.setOpacity(1 - k);
        if (k >= 1) B.state = 'hidden';
        const dx = B.x - P.x, dz = B.z - P.z, l = Math.hypot(dx, dz) || 1;
        G.shot(P.x - dx / l * 3 + dz / l * 1.6, 1.8, P.z - dz / l * 3 - dx / l * 1.6, B.x, 1.8, B.z);
      },
      end: G => G.endChapter({big: 'Curse Repelled', k: '撃退', p: 'Tadai sank into the dark beneath Jōzenji-dōri. Before he went, he named the last train.', next: 'ch2', unlock: 'ch2'})
    }
  },
  stages: {
    explore: {kind: 'explore', objective: 'Search Jōzenji-dōri for the curse spirit', markColor: 0xa040ff, retry: false,
      setup(G) { G.W.lights('normal'); Object.assign(G.P, {x: 1.2, z: 24, yaw: Math.PI}); },
      points: [
        {x: 7.2, z: 18, obj: 'Investigate the scorched shutter', lines: [[JR, 'Scorch marks. Still warm. Whatever did this burns cold, and violet.', false, 6.0]]},
        {x: -7.2, z: 4, obj: 'Investigate the eye on the gyūtan shop', lines: [[JR, 'An eye. Painted on in something that isn\'t paint.', false, 4.4], [JR, 'It\'s looking down the road. At the crossing.', false, 3.0]]},
        {x: 0, z: -12, r: 2.2, obj: 'Go to the crossing', lines: [[JR, 'Every light on the street is red.', false, 2.8]], on: G => { G.W.flicker = 1.5; G.A.buzzHum(); }}
      ],
      done: G => G.runCut('reveal')},
    fight: {kind: 'fight', objective: 'Defeat Tadai',
      setup(G) { G.W.lights('flicker'); Object.assign(G.P, {x: 0, z: -12, yaw: Math.PI}); G.activate(G.B.tadai, {x: 0, z: -20.5, yaw: 0, think: 1.4}); },
      win: G => G.runCut('outro')}
  }
};

/* ================================================================== */
/* CHAPTER 2 · The Sendai Station                                       */
/* ================================================================== */
const HITOKUI = {id: 'hitokui', look: 'hitokui', name: '人喰い女', sub: 'Hitokui-onna, the Woman Who Eats', hp: 1050, poise: [190, 240], p2: 0.5, speed: 2.8,
  scale: 1.18, hover: 0, bite: true, lockY: 1.8, ring: 0xff2030,
  moves: {swipe: {dmg: 20, combo: [2, 4], w: 0.6, reach: 3.8}, lunge: {dmg: 30, speed: 16, w: 0.8}, barrage: {n: [3, 6], shot: 'arrow', color: 0xf4eee6, dmg: 13, speed: 15, gap: 0.22, y: 1.7},
    wail: {dmg: 22, r: 11}},
  lines: {flash: ['Hitokui-onna', 'The light! Not in my eyes!', 2.9, true],
    p2: [[0.8, 'Hitokui-onna', 'I will start with the hands. Civil servants never use them anyway.', 4.9, true]]}};
const C = CARRIAGE, J_SEAT = {x: C.x1 + 0.34, z: 3.4}, HER = {x: C.x2 - 0.55, z: 1.6};

const ch2 = {
  id: 'ch2', label: 'Chapter 2', title: 'The Sendai Station', world: buildStation, music: 52,
  card: {k: '仙台駅', n: 'The Sendai Station', d: 'Tōhoku Line, the last train in · 15 November 2018, 00:58'},
  bosses: [HITOKUI], mocks: [], firstStage: 'fight',
  cuts: {
    intro: {
      len: 58.8,
      ev: [
        [0.05, G => { G.title(true); G.W.riding = 1; }],
        [3.4, G => G.title(false)],
        [4.2, G => { G.phone(true, HALE, 'The airport, and now a street in Aoba-ku. Josiah, the Embassy is asking questions.'); G.A.buzz(); G.P.phoneOut = true; }],
        [7.6, G => { G.phone(false); G.P.phoneOut = false; }],
        [8.0, G => G.say('Woman on the phone', 'Mm. I\'m on the last train. No, no. I\'ve already eaten.', 4.8, true)],
        [13.0, G => G.say('Woman on the phone', 'A salaryman from Izumi-chūō. Overtime every night. The tired ones are always so tender.', 8.0, true)],
        [21.2, G => G.say(JR, '(…Tender?)', 1.4)],
        [22.6, G => G.say('Woman on the phone', 'Kazai wants the foreigner kept away from Kitayama. Yes. He\'s on this train.', 7.8, true)],
        [30.6, G => G.say('Woman on the phone', '…He\'s sitting right behind me.', 2.9, true)],
        [33.6, G => G.say(JR, 'Evening.', 1.5)],
        [35.2, G => { G.say('Woman', 'You smell of gold, Englishman. Gold, and canned coffee.', 5.5, true); G.A.growl(1.3); }],
        [41.0, G => { G.A.stationChime(); G.say('Announcement', 'まもなく仙台、仙台です。 We will soon arrive at Sendai.', 3.2); }],
        [41.6, G => G.A.trainBrake()],
        [44.6, G => { G.say('Woman', 'I do so hate to eat in public.', 3.4, true); G.W.flicker = 1.4; }],
        [48.0, G => { G.W.lights('dark'); G.A.powerDown(); }],
        [48.6, G => { G.A.scream(); G.FX.burst(HER.x, 1.6, HER.z, 30, 0xff2030, 3); }],
        [51.0, G => { G.A.doors(); }],
        [51.4, G => { G.A.bite(); G.A.impact(); G.flash(0.7); G.shake(1); }],
        [53.8, G => G.W.lights('flicker')],
        [54.4, G => { G.say(JR, 'Mind the gap.', 2.2); G.A.chains(); }],
        [55.4, G => { G.nameCard(G.B.hitokui, true); G.A.bossSting(); }],
        [58.0, G => G.nameCard(null, false)]
      ],
      update(G, t, dt) {
        // stretched to fit the recorded voice lines (CH21–CH212): keys are [newTime, oldTime]
        t = retime(t, [[0, 0], [8, 8], [13, 11.4], [21.2, 15.2], [22.6, 17.2], [30.4, 20.6], [30.6, 20.8], [33.6, 23.4], [35.2, 25.2], [41, 28.4], [44.6, 32], [48, 34.2], [58.8, 45]]);
        const {P, W} = G, B = G.B.hitokui;
        W.riding = t < 28.4 ? 1 : 1 - ease(seg(t, 28.4, 31.6)); W.braking = t > 28.6 && t < 31.6 ? Math.sin(Math.PI * seg(t, 28.6, 31.6)) : 0;
        W.doorK = ease(seg(t, 36.8, 37.8));
        W.drawClock(23, 38 + Math.floor(seg(t, 0, 31) * 3));
        // Josiah: seated across from the doors, then thrown out onto the platform
        if (t < 37.6) { Object.assign(P, {x: J_SEAT.x, z: J_SEAT.z, yaw: Math.PI / 2, cine: 'sit', speed: 0, look: t > 15 && t < 34 ? -0.4 : 0}); }
        else if (t < 38.6) { const k = seg(t, 37.6, 38.6), e = 1 - (1 - k) * (1 - k); P.x = lerp(J_SEAT.x + 0.3, -2.6, e); P.z = lerp(J_SEAT.z, 5.2, e); P.yaw = -Math.PI / 2; P.cine = 'down'; P.cineY = Math.sin(Math.PI * k) * 0.8; }
        else if (t < 39.4) { P.cineY = 0; P.cine = 'down'; }
        else if (t < 40.4) { P.cine = 'rise'; P.riseK = seg(t, 39.4, 40.4); }
        else P.cine = 'ready';
        chainsIn(P, t, 40.4, 41.6);
        // her: standing at the door holding the phone, turns, opens up, lunges, follows him out
        const rv = ease(seg(t, 34.4, 36.6));
        const anim = t < 34.2 ? 'disguise' : t < 37 ? 'rise' : t < 37.8 ? 'lunge' : 'idle';
        let x = HER.x, z = HER.z, yaw = t < 20.6 ? Math.PI / 2 : -Math.PI / 2 + 0.25;
        if (t >= 20.6 && t < 22) yaw = lerp(Math.PI / 2, Math.PI * 1.5 + 0.25, ease(seg(t, 20.6, 22)));
        if (t >= 37 && t < 37.8) { const k = seg(t, 37, 37.8); x = lerp(HER.x, J_SEAT.x + 0.7, k); z = lerp(HER.z, J_SEAT.z, k); yaw = -Math.PI / 2; }
        else if (t >= 37.8) { const k = ease(seg(t, 38, 40.6)); x = lerp(J_SEAT.x + 0.7, -3.4, k); z = lerp(J_SEAT.z, 1.2, k); yaw = Math.atan2(P.x - x, P.z - z); }
        Object.assign(B, {state: 'cine', x, z, y: 0, yaw, reveal: rv, scale: lerp(1, 1.18, rv), anim, glow: 0.4 + rv, lean: anim === 'lunge' ? 0.5 : 0});
        if (B.demon.phone) B.demon.phone.visible = t < 34.2;
        // cameras, with a little sway while the train moves
        const sw = Math.sin(t * 1.9) * 0.025 * W.riding;
        const s = G.shot;
        if (t < 8) { const k = ease(seg(t, 0, 8)); s(lerp(-7.2, -6.6, k), 1.75 + sw, lerp(-8.5, -4, k), -7.6, 1.15, 3.2); }
        else if (t < 15.2) s(-8.2, 1.25 + sw, -1.2, HER.x, 1.85, HER.z);
        else if (t < 17.2) s(-6.4, 1.2 + sw, 1.2, J_SEAT.x, 1.3, J_SEAT.z);
        else if (t < 23.4) s(-7.4, 1.3 + sw, -1.6, HER.x, 1.8, HER.z + 0.6);
        else if (t < 25.2) s(-6.3, 1.3 + sw, 5.6, J_SEAT.x, 1.25, J_SEAT.z);
        else if (t < 28.4) s(-7.1, 1.85 + sw, 2.4, HER.x, 1.95, HER.z);
        else if (t < 34.2) { const k = seg(t, 28.4, 34.2); s(-7.25, lerp(1.4, 1.3, k), lerp(8.5, 7.6, k), -7.3, 1.3, 0); }
        else if (t < 37.4) s(-8.25, 1.35, -3.4, HER.x, 1.7 + rv * 0.4, HER.z);
        else if (t < 40.4) s(1.8, 2.2, 9.2, -4, 0.8, 3.8);
        else { const a = lerp(0.2, 1.1, ease(seg(t, 40.4, 45))); s(P.x + Math.sin(a) * 4.2, 1.6, P.z - Math.cos(a) * 4.2 * -1, -3.2, 1.3, 3); }
      },
      end: G => G.beginPlay('fight')
    },
    outro: {
      len: 10.5,
      ev: [
        [0.6, G => { G.phone(true, HALE, 'Josiah. Answer me. What is at Kitayama?'); G.A.buzz(); G.P.phoneOut = true; }],
        [4.0, G => { G.phone(false); G.say(JR, 'A grave. And two brothers with shovels.', 3.4); }]
      ],
      start(G) { G.W.lights('restore'); },
      update(G, t) {
        const {P} = G; P.cine = t < 4 ? 'idle' : 'ready'; P.speed = 0; P.look = 0;
        const a = 0.6 + t * 0.06; G.shot(P.x + Math.sin(a) * 3.4, 1.7, P.z + Math.cos(a) * 3.4, P.x, 1.4, P.z);
        if (t > 4) P.phoneOut = false;
      },
      end: G => G.endChapter({big: 'Last Stop', k: '終点', p: 'The thing on the last train is gone. Before it died it gave up the place and the hour: Kitayama, at the hour of the dog.', next: 'ch3', unlock: 'ch3'})
    }
  },
  stages: {
    fight: {kind: 'fight', objective: 'Defeat the woman from the last train',
      setup(G) { const {W, P} = G; W.riding = 0; W.doorK = 1; W.lights('flicker'); Object.assign(P, {x: -2.6, z: 5.2, yaw: Math.PI * 0.9, phoneOut: false});
        G.activate(G.B.hitokui, {x: -3.4, z: 0.6, yaw: 0, reveal: 1, think: 1.2}); if (G.B.hitokui.demon.phone) G.B.hitokui.demon.phone.visible = false; },
      win: G => G.runCut('outro')}
  }
};

/* ================================================================== */
/* CHAPTER 3 · Ambush                                                   */
/* ================================================================== */
const KAZAI = {id: 'kazai', look: 'kazai', name: 'カザイ', sub: 'Kazai, Leader of the Demon Spirits', hp: 900, poise: [170, 210], p2: 0.5, speed: 1.9, thinkK: 1.4, scale: 1.08,
  ring: 0xff6a14, blood: 0xff6a14, lockY: 2.3,
  moves: {swipe: {dmg: 8, combo: [1, 2], w: 0.8, reach: 4.3}, lunge: {dmg: 11, speed: 14}, barrage: {n: [3, 5], shot: 'orb', color: 0xff6a14, dmg: 5, speed: 12, fan: 3, spread: 0.25, gap: 0.45},
    wail: {dmg: 9, r: 14}, channel: {dur: 4.5}},
  lines: {interrupt: ['Kazai', 'You dare lay hands on the rite?', 2.5, true], flash: ['Kazai', 'Eyes shut, brother!', 2, true],
    p2: [[0.8, 'Kazai', 'Enough. Brother, together!', 2.6, true]]}};
const TWINS = {cfg: {name: 'タダイ ・ カザイ', sub: 'Tadai and Kazai, the twin curses'}};
const TZ = 6, JZ = -4;  // the outro: Tadai to the south, Josiah between him and the grave
const RITUAL_LOSE = {big: 'Sukuna Rises', k: '復活', p: 'The ritual circle burned white. Under the stone, something with two faces began to laugh.'};

const ch3 = {
  id: 'ch3', label: 'Chapter 3', title: 'Ambush', world: s => buildGrave(s, 'night'), music: 44,
  card: {k: '待ち伏せ', n: 'Ambush', d: 'Kitayama temple cemetery, Aoba-ku · 15 November 2018, 20:00, the hour of the dog'},
  // Chapter 3's Tadai: weaker than in Chapter 1, slower to act, and his beam winds up longer
  bosses: [KAZAI, {...TADAI(650, 1.6), poise: [160, 200], moves: {swipe: {dmg: 7, combo: [1, 2]}, lunge: {dmg: 9}, barrage: {n: [3, 4], shot: 'orb', color: 0xa040ff, dmg: 5, speed: 10},
    beam: {dmg: 11, w: 1.3, dur: 0.5, width: 0.9, color: 0xa040ff}, wail: {dmg: 8, r: 11}}}], mocks: [], firstStage: 'fight',
  cuts: {
    intro: {
      len: 41.4,
      ev: [
        [0.05, G => { G.title(true); G.W.ritualK = 0.3; }],
        [3.4, G => G.title(false)],
        [10.4, G => { G.say('Kazai', 'The Englishman. Hitokui said you had a taste of gold about you.', 5.4, true); G.A.growl(0.9); }],
        [16.0, G => G.say(JR, 'She never finished the meal. Step away from the grave.', 3.6)],
        [19.8, G => G.say('Kazai', 'Sixteen centuries he has slept under this stone. Tonight the Demon King wakes.', 7.2, true)],
        [27.2, G => { G.say('Kazai', 'Brother.', 1.6, true); }],
        [27.8, G => { G.A.burst(); G.FX.burst(0, 0.6, 8.6, 40, 0xa040ff, 4); }],
        [29.0, G => G.say('Tadai', 'Footsteps, Richards. I have been counting them since Jōzenji-dōri.', 6.1, true)],
        [35.2, G => G.A.laugh(1.1)],
        [37.6, G => { G.say(JR, 'Two for one, then.', 2); G.A.chains(); }],
        [38.6, G => { G.nameCard(TWINS, true); G.A.bossSting(); }],
        [41.0, G => G.nameCard(null, false)]
      ],
      update(G, t) {
        // stretched to fit the recorded voice lines (CH31–CH36): keys are [newTime, oldTime]
        t = retime(t, [[0, 0], [10.4, 10.4], [16, 13.8], [19.8, 16.8], [27.2, 20.2], [29, 22], [35.2, 25.2], [41.4, 31.4]]);
        const {P, W} = G, K = G.B.kazai, T = G.B.tadai;
        W.ritualK = 0.3 + Math.sin(t) * 0.05;
        if (t < 10.4) walkTo(P, 0, 15.5, 0, 3, seg(t, 2.4, 10.2), 1.2);
        else { Object.assign(P, {x: 0, z: 3, cine: t < 20.6 ? 'idle' : t < 27.6 ? 'ready' : 'ready', speed: 0}); P.yaw = t > 20.8 && t < 25 ? 0 : Math.PI; }
        chainsIn(P, t, 27.4, 28.8);
        const turn = ease(seg(t, 9.6, 11));
        Object.assign(K, {state: 'cine', x: 0, z: -5.4, y: 0.9 - turn * 0.5, scale: 1.08, yaw: lerp(Math.PI, Math.PI * 2, turn), anim: t < 10 ? 'channel' : t > 20 && t < 21 ? 'wail' : 'idle', glow: 1, lean: 0});
        if (t < 20.8) T.state = 'hidden';
        else { const k = ease(seg(t, 20.8, 22.4)); Object.assign(T, {state: 'cine', x: 0, z: 8.6, y: lerp(-3, 0.4, k), scale: lerp(0.4, 1, k), yaw: Math.PI, anim: t < 22.4 ? 'rise' : 'idle', glow: 0.8, lean: 0}); }
        const s = G.shot;
        if (t < 10.4) s(P.x + 1.2, 1.9, P.z + 3.6, 0, 1.6, -4);
        else if (t < 13.8) s(1.6, 3.4, -1.6, 0, 3.6, -5.4);
        else if (t < 16.8) s(-1.4, 1.6, 5.6, 0, 1.6, 3);
        else if (t < 20.2) { const k = seg(t, 16.8, 20.2); s(lerp(4, 2.6, k), 2.2, lerp(-1, -2.2, k), 0, 3.2, -9); }
        else if (t < 25.2) s(1.6, 1.8, 1.4, 0, 2.6, 8.6);
        else { const a = lerp(-0.4, 1.0, ease(seg(t, 25.2, 31.4))); s(Math.sin(a) * 7, 2.6, 3 + Math.cos(a) * 1.5, 0, 1.5, 3); }
      },
      end: G => G.beginPlay('fight')
    },
    // both twins down; Tadai gets up one last time. The QTE decides Chapter 4.
    outro: {
      len: 999, qteAt: 10.6,
      ev: [
        [0.4, G => G.say(JR, 'It\'s done.', 1.6)],
        [2.4, G => { G.A.growl(0.6); G.FX.burst(0, 0.6, TZ, 30, 0xa040ff, 2); }],
        [3.4, G => G.say('Tadai', 'Not… done. If I go into the dark, Richards…', 4.1, true)],
        [7.6, G => { G.say('Tadai', '…you come with me.', 2.4, true); G.A.beamCharge(3.2); }],
        [10.6, G => G.startQTE({dur: 1.5, done: () => {}})]
      ],
      start(G) {
        const T = G.B.tadai; T.demon.setOpacity(1); G.W.lights('restore');
        Object.assign(T, {state: 'hidden', x: 0, z: TZ, y: -2, scale: 0.9});
        Object.assign(G.P, {x: 0, z: JZ, yaw: 0, cineY: 0});
      },
      update(G, t) {
        const {P, W, FX, A} = G, T = G.B.tadai;
        const res = G.qteResult, tt = G.qteAtT === null ? -1 : t - G.qteAtT;
        W.ritualK = Math.max(0, W.ritualK - 0.01);
        // Tadai drags himself up, south of Josiah; the grave is behind Josiah, in the line of fire
        if (t > 2.4 && tt < 1.0) {
          const k = ease(seg(t, 2.4, 4.6));
          Object.assign(T, {state: 'cine', x: 0, z: TZ, y: lerp(-2, 0.1, k), scale: 0.9, yaw: Math.PI, anim: t < 7.6 ? 'stagger' : 'beam', glow: t > 7.6 ? 1.8 : 0.4, lean: 0});
        }
        if (tt < 0) {  // aim through Josiah's chest and on into the grave
          T.demon.eyeWorld(T.from);
          const kk = (T.from.z - GRAVE.z) / Math.max(0.1, T.from.z - JZ);
          T.aim.set(T.from.x + (P.x - T.from.x) * kk, T.from.y + (1.3 - T.from.y) * kk, GRAVE.z + 0.4);
          if (t > 7.6) FX.beam(1, 'aim', T.from, T.aim, 1, 0xa040ff, seg(t, 7.6, 10.6));
          Object.assign(P, {cine: t < 7.6 ? 'idle' : 'ready', speed: 0, yaw: 0});
        }
        // after the QTE the beam fires either way. It finds Josiah, or it finds the grave behind him
        if (tt >= 0) {
          if (!G._fired) { G._fired = true; A.beamFire(); G.shake(0.8); }
          const k = 1 - seg(tt, 0.9, 1.4);
          if (k > 0) FX.beam(1, 'fire', T.from, T.aim, 1.1, 0xa040ff, k); else FX.beam(1, null);
          if (Math.random() < 0.7 && k > 0) { const u = Math.random(); FX.spark(lerp(T.from.x, T.aim.x, u), lerp(T.from.y, T.aim.y, u), lerp(T.from.z, T.aim.z, u), 0xa040ff, 1.5); }
          if (res === 'dodge') {
            if (tt < 0.62) { P.cine = 'roll'; P.rollK = tt / 0.62; P.x = lerp(0, 2.8, ease(tt / 0.62)); P.yaw = Math.PI / 2; }
            else { P.cine = 'ready'; P.x = 2.8; P.yaw = lerp(Math.PI / 2, Math.PI + 0.3, ease(seg(tt, 1.4, 2.4))); }
            W.open = ease(seg(tt, 0.3, 1.2)); W.pillar = ease(seg(tt, 0.6, 2));
            if (tt > 0.3 && !G._crack) { G._crack = true; A.crack(); G.shake(1); FX.burst(GRAVE.x, 1.5, GRAVE.z, 60, 0xff2030, 6); }
            if (tt > 1.6 && !G._l1) { G._l1 = true; A.laugh(1); }
            if (tt > 4.2 && !G._l2) { G._l2 = true; A.laugh(0.72); }
            if (tt > 7.0 && !G._l3) { G._l3 = true; G.say(JR, 'Oh, no you don\'t.', 2.2); A.chains(); }
            chainsIn(P, tt, 7.0, 8.2);
          } else {
            if (tt < 0.9) { const e = 1 - (1 - tt / 0.9) ** 2; P.cine = 'down'; P.z = lerp(JZ, JZ - 3.6, e); P.cineY = Math.sin(Math.PI * tt / 0.9) * 0.9; P.yaw = 0; }
            else { P.cine = 'down'; P.cineY = 0; P.z = JZ - 3.6; }
            if (tt < 0.1) { G.flash(1); A.hurt(); }
            W.open = ease(seg(tt, 0.8, 2)); W.pillar = ease(seg(tt, 1, 2.6));
            if (tt > 0.8 && !G._crack) { G._crack = true; A.crack(); G.shake(0.8); }
            if (tt > 2.6 && !G._l1) { G._l1 = true; A.growl(1); }
            if (tt > 5.0 && !G._l2) { G._l2 = true; A.laugh(0.72); }
            if (tt > 6.6) G.flash(seg(tt, 6.6, 8.6));
          }
          // Tadai goes into the dark, as he said he would
          const dk = seg(tt, 1.0, 2.4); T.demon.setOpacity(1 - dk); T.y = 0.1 - dk * 1.5; if (dk >= 1) T.state = 'hidden';
          if (tt > 9.0) G.finishCut();
        }
        const s = G.shot;
        if (tt < 0) {
          if (t < 2.4) s(5, 2.2, 0.5, 0, 1.2, JZ);
          else if (t < 7.6) s(-1.6, 1.5, TZ - 3, 0, 2.3, TZ);
          else { const k = seg(t, 7.6, 10.6); s(lerp(1.3, 0.9, k), 1.9, lerp(JZ - 2.8, JZ - 2.3, k), 0, 1.9, TZ); }
        } else if (res === 'dodge') { const k = ease(seg(tt, 0.5, 4)); s(lerp(6.2, 5.2, k), lerp(1.8, 3.4, k), lerp(-2, 1.6, k), lerp(1.4, 0, k), lerp(1.2, 2.4, k), lerp(JZ, GRAVE.z, k)); }
        else s(-2.6, 1.3, JZ - 6.2, 0, 0.7, JZ - 3.6 + seg(tt, 2, 8) * 0.6);
      },
      end(G) {
        G.FX.beam(0, null);
        G.FX.beam(1, null);
        if (G.qteResult === 'dodge') G.endChapter({big: 'The Seal Breaks', k: '封印崩壊', p: 'You rolled clear of Tadai\'s last beam. It struck the grave behind you instead. Ryōmen Sukuna is awake, and you are still standing.', next: 'ch4b', unlock: 'ch4b', replay: false});
        else G.endChapter({big: 'Struck Down', k: '被弾', p: 'Tadai\'s beam took you square in the chest. The last thing you saw was the grave at Kitayama splitting open.', next: 'ch4a', unlock: 'ch4a', replay: false});
      }
    }
  },
  onRetry: G => { G.W.ritualK = 0; },
  stages: {
    fight: {kind: 'fight', objective: 'Defeat Tadai and Kazai before the ritual completes',
      ritual: {dur: 420, chanK: 2.0, lose: RITUAL_LOSE},
      setup(G) { const {W, P} = G; W.lights('normal'); W.open = 0; W.pillar = 0; Object.assign(P, {x: 0, z: 3, yaw: Math.PI});
        G.activate(G.B.kazai, {x: 0, z: -5.4, yaw: 0, think: 1.6}); G.activate(G.B.tadai, {x: 0.4, z: 8.6, yaw: Math.PI, think: 2.4}); },
      win(G) { G._fired = G._crack = G._l1 = G._l2 = G._l3 = false; G.runCut('outro'); }}
  }
};

/* ================================================================== */
/* CHAPTER 4A · Flight (Sendai Hospital)                                */
/* ================================================================== */
const SUKUNA_CHASE = {id: 'sukuna', look: 'sukuna', name: '両面宿儺', sub: 'Ryōmen Sukuna, not yet whole', invuln: true, chase: true, hp: 1, poise: [150, 150], speed: 3.1, scale: 0.66, hover: 0,
  thinkK: 1.3, lockY: 2.6, ring: 0xff2a10,
  moves: {swipe: {dmg: 18, combo: [2, 3], w: 0.7, reach: 3.4}, lunge: {dmg: 24, speed: 13}, barrage: {n: [2, 3], shot: 'arrow', color: 0xff3a2a, dmg: 12, speed: 14, fan: 2, spread: 0.12, y: 2.4}},
  lines: {flash: [SF, 'Again with the camera. We are not a tourist attraction.', 4.7, true]}};
const BED = HOSPITAL.bed;
// a man in silhouette at the end of the corridor, after Josiah breaks down. He is never named; he never speaks.
// (His shape is the Prime Secretary's NOSTRA TACTICS I model, all black but for two gold eyes.)
const FIGURE = {id: 'figure', name: '', sub: '', hp: 1, poise: [1, 1], hover: 0,
  look: {robe: 0x000000, robeEm: [0, 0, 0], mask: 0x000000, horns: 0, eyes: 'two', eyeCol: 0xffc34a, light: 0x000000, arms: 2, armCol: 0x000000, claw: 0x000000,
    hair: 0x000000, h: 1.9, r: 0.5, tatters: false, model: 'nt1_prime_secretary', silhouette: true}};

const ch4a = {
  id: 'ch4a', label: 'Chapter 4A', title: 'Flight', world: buildHospital, music: 41, branch: 'hit',
  chainless: true,  // Tadai's beam took them: no chain attacks, no golden afterimages, no chains at his hands (game.js)
  card: {k: '逃走', n: 'Flight', d: 'Sendai Hospital, Ward 3 East · 20 November 2018, 03:14'},
  player: {hp: 100, start: 64, coffee: 2},
  bosses: [SUKUNA_CHASE, FIGURE], healLine: [SR, 'Hospital coffee, even. You poor thing.', 4.6, true], flashImmuneLine: [SF, 'Blink at us all you like.', 3, true],
  mocks: ['Caught you. Back to bed, civil servant.', 'Five days asleep and you still run like a clerk.', 'We did warn you. We are very good at waiting.'], firstStage: 'escape',
  cuts: {
    intro: {
      len: 35.2,
      // timed to the recorded voice lines (CH4ASUKUNA1–5)
      ev: [
        [0.05, G => { G.title(true); G.W.lights('normal'); }],
        [3.4, G => G.title(false)],
        [4.0, G => { G.phone(true, HALE, 'Five days, Josiah. You\'ve been out five days. The Embassy is sending someone up from Tokyo.'); G.A.buzz(); }],
        [7.8, G => { G.phone(true, HALE, 'And the news says the grave at Kitayama is empty. Please tell me that means nothing.'); G.A.buzz(); }],
        [11.4, G => { G.phone(false); G.say(JR, '…Empty.', 1.4); }],
        [13.2, G => { G.W.flicker = 1.6; G.W.tv([['両面宿儺 両面宿儺', '700 54px "Shippori Mincho B1", serif'], ['両面宿儺 両面宿儺', '700 54px "Shippori Mincho B1", serif'], ['おはよう', '700 54px "Shippori Mincho B1", serif']], '#3a0006'); G.A.buzzHum(); G.W.ecgRate = 2.1; }],
        [14.2, G => { G.say(SF, 'Good morning, civil servant. We let you sleep. It seemed only polite.', 6, true); G.A.growl(1); }],
        [20.3, G => { G.say(SR, 'You took Tadai\'s light so bravely. It opened our grave rather nicely.', 6.4, true); G.A.growl(0.72); }],
        [26.2, G => { G.W.lights('red'); G.A.alarm(); }],
        [27.2, G => { G.say(SF, 'Now. Shall we see how fast a wounded clerk can run?', 5.1, true); G.A.laugh(1); }],
        [29.6, G => { G.A.burst(); G.FX.burst(-3.6, 1.6, 12.6, 40, 0xff2a10, 4); }],
        [32.4, G => G.say(JR, 'Not today.', 1.9)]
      ],
      start(G) { G.P.cineY = 0.45; },
      update(G, t) {
        t = retime(t, [[0, 0], [14.2, 14.2], [20.3, 17.8], [27.2, 22.0], [32.4, 27.6], [35.2, 30.4]]);  // stretched to fit the voice lines: keys are [newTime, oldTime]
        const {P, W} = G, B = G.B.sukuna;
        if (!G._beat) G._beat = beatSound();
        if (t < 21) G._beat(G, t, W.ecgRate);
        if (t < 24.6) { Object.assign(P, {x: BED.x, z: BED.z - 0.1, yaw: Math.PI, cine: 'lie', speed: 0, cineY: 0.45, look: t > 11 && t < 21 ? -1 : 0}); }
        else if (t < 25.8) { const k = seg(t, 24.6, 25.8); P.cine = 'rise'; P.riseK = k; P.x = lerp(BED.x, 1.0, k); P.cineY = lerp(0.45, 0, k); P.yaw = lerp(Math.PI, -Math.PI / 2, k); }
        else { P.cine = 'ready'; P.cineY = 0; P.x = 1.0; P.yaw = -Math.PI / 2 - 0.3; }
        if (t < 24.4) B.state = 'hidden';
        else { const k = ease(seg(t, 24.4, 26.4)); Object.assign(B, {state: 'cine', x: -3.4, z: 12.6, y: 0, scale: lerp(0.2, 0.66, k), yaw: Math.PI / 2, anim: t < 26.4 ? 'rise' : 'idle', glow: 1, lean: 0.25}); }
        const s = G.shot;
        if (t < 11.4) { const k = seg(t, 0, 11.4); s(lerp(0.4, 0.6, k), lerp(2.6, 2.3, k), lerp(8.6, 9.2, k), BED.x, 0.8, BED.z); }
        else if (t < 14.2) s(BED.x - 0.4, 1.4, BED.z - 1.6, -4.4, 2.0, 12.4);
        else if (t < 21.4) s(-3.4, 2.2, 10.4, -4.4, 2.0, 12.4);
        else if (t < 24.4) s(0.2, 1.6, 9.6, BED.x, 0.9, BED.z);
        else s(2.8, 1.8, 9.2, -2.6, 1.5, 12.8);
      },
      end(G) { G.P.cineY = 0; G.beginPlay('escape'); }
    },
    // Josiah gets out, and his chains do not come. He breaks down; someone watches from the corridor, and claps.
    outro: {
      len: 49.2,
      // timed to the recorded voice lines (CH4ASUKUNA12–16)
      ev: [
        [0.2, G => { G.A.doors(); G.A.impact(); }],
        [1.6, G => G.say(SF, 'Run, then. Sendai is ours either way.', 4.7, true)],
        [6.4, G => { G.say(SR, 'We will be waiting, Richards. We are very, very good at waiting.', 6.9, true); G.A.laugh(0.72); }],
        [13.4, G => G.say(JR, 'Then I\'ll be back. With a bigger chain.', 2.7)],
        [16.4, G => { const B = G.B.sukuna; G.A.laugh(0.72); G.A.burst(); G.FX.burst(B.x, 2, B.z, 50, 0xff2a10, 4); }],
        // the chains don't come: twice
        [18.8, G => G.A.chains()],
        [19.6, G => { G.A.empty(); G.FX.burst(0, 1.3, -62.2, 8, 0xffc34a, 1); }],
        [20.7, G => G.A.chains()],
        [21.2, G => G.A.empty()],
        [23.4, G => { G.A.impact(); G.shake(0.25); }],
        [24.6, G => G.say(JR, 'I\'m Josiah Richards. From Norwich. Nobody special. Nobody at all.', 6.4)],
        [31.8, G => G.say(JR, 'God… why have you forsaken me?', 3.4)],
        // the corridor goes dark but for one stretch of light, and a man is standing in it
        [36.6, G => { G.W.lights('silhouette'); G.A.powerDown(); }],
        [37.4, G => G.A.buzzHum()],
        ...[39.6, 40.6, 41.6, 42.6, 43.6].map(c => [c, G => G.A.clap()]),
        [46.0, G => G.W.lights('red')]
      ],
      start(G) { const B = G.B.sukuna; Object.assign(B, {state: 'cine', x: 0, z: -48, y: 0, yaw: Math.PI, anim: 'idle'}); B.demon.setOpacity(1); G.P.up = 0; G.P.strain = 0; },
      update(G, t) {
        const {P} = G, B = G.B.sukuna, F = G.B.figure, JZ = -62.6;
        // Josiah: through the doors, turns back towards the corridor, reaches for his chains, then goes to his knees
        if (t < 18) { const k = seg(t, 0, 1.6); P.cine = k < 1 ? 'walk' : 'idle'; P.speed = k < 1 ? 2.4 : 0; P.x = 0; P.z = lerp(-61.5, JZ, k); P.yaw = Math.PI; }
        else { P.x = 0; P.z = JZ; P.speed = 0; P.yaw = lerp(Math.PI, 0, ease(seg(t, 18, 18.6))); }
        if (t >= 18.6) P.cine = t < 20.4 ? 'summon' : t < 21.8 ? 'summon' : t < 23.4 ? 'stare' : 'kneel';
        P.strain = t >= 20.4 && t < 21.8 ? 1 : 0.3;
        // the chains flicker into being and die, the second time barely at all
        const c1 = t >= 18.9 && t < 19.7 ? Math.sin(Math.PI * seg(t, 18.9, 19.7)) * (0.35 + (Math.random() < 0.3 ? -0.2 : 0)) : 0;
        const c2 = t >= 20.7 && t < 21.2 ? Math.sin(Math.PI * seg(t, 20.7, 21.2)) * 0.15 : 0;
        P.chainsK = Math.max(0, c1 + c2);
        P.up = t < 31.6 ? 0 : t < 36.6 ? ease(seg(t, 31.6, 32.6)) : 1 - ease(seg(t, 36.8, 38.2));
        // Sukuna: watches from up the corridor, laughs, and is gone
        B.z = lerp(-48, -52, seg(t, 0, 4)); B.yaw = Math.PI;
        if (t < 16.4) B.demon.setOpacity(1); else if (t < 17.6) B.demon.setOpacity(1 - seg(t, 16.4, 17.6)); else B.state = 'hidden';
        // the man in the corridor: fades in where Sukuna stood, a slow clap, a tilt of the head, and he is gone
        if (t < 37.4 || t >= 46) F.state = 'hidden';
        else {
          const claps = [39.6, 40.6, 41.6, 42.6, 43.6];
          Object.assign(F, {state: 'cine', x: 0, z: -53, y: 0.15, scale: 0.56, yaw: Math.PI, glow: 0.6, lean: 0,
            anim: t >= 39.3 && t < 44.2 ? 'clap' : 'idle', clapK: Math.max(0, ...claps.map(c => 1 - Math.min(1, Math.abs(t - c) / 0.22))), tilt: 0.38 * ease(seg(t, 41, 42.2))});
          F.demon.setOpacity(t < 39 ? seg(t, 37.4, 39) : 1 - seg(t, 45, 46));
        }
        G.flash(seg(t, 0.4, 1.2) * 0.4 * (1 - seg(t, 1.2, 2)) + seg(t, 46.2, 49.2));
        const s = G.shot;
        if (t < 6.1) s(1.6, 1.9, -57.5, 0, 1.4, -64);
        else if (t < 18) s(0.4, 1.5, -58, 0, 1.8, -48);
        else if (t < 21.8) s(1.8, 1.7, -58.6, 0, 1.25, JZ);                                  // reaching for the chains
        else if (t < 23.4) s(1.1, 1.65, -60.2, 0.1, 1.2, JZ);                          // his empty hand
        else if (t < 31.8) { const k = seg(t, 23.4, 31.8); s(lerp(1.0, 0.6, k), 1.3, lerp(-58.8, -59.6, k), 0, 1.0, JZ); }  // on his knees
        else if (t < 36.6) s(0.4, 2.75, -59.4, 0, 1.05, JZ);                                   // "God… why have you forsaken me?"
        else if (t < 39.4 || t >= 44.4) s(-1.15, 0.95, -64.4, 0, 1.3, -53);                   // over his shoulder: the man in the corridor
        else { const k = seg(t, 39.4, 44.4); s(0.25, 1.4, lerp(-58.5, -57.3, k), 0, 1.3, -53); }  // the slow clap
      },
      end: G => G.endChapter({big: 'Escaped', k: '脱出', p: 'Josiah got out of Sendai Hospital alive. Ryōmen Sukuna walks free in the city. Ending A: The Demon King Walks. Dodge Tadai\'s beam in Chapter 3 to face Sukuna in the Final Showdown.', next: null, unlock: [], replay: false})
    }
  },
  stages: {
    escape: {kind: 'escape', objective: 'Escape Sendai Hospital: reach the emergency exit', barLabel: 'Reach the emergency exit (非常口)', tip: true,
      setup(G) { const {W, P} = G; W.lights('red'); W.ecgFlat = true; Object.assign(P, {x: 0.6, z: 9.2, yaw: Math.PI});
        G.activate(G.B.sukuna, {x: -3.0, z: 13.0, yaw: Math.PI / 2, think: 2.2}); G._milestone = 0; G._mlWait = 0; },
      progress: G => clamp((9.2 - G.P.z) / (9.2 - HOSPITAL.exitZ), 0, 1),
      reached: G => G.P.z < HOSPITAL.exitZ,
      update(G, dt) {
        const k = clamp((9.2 - G.P.z) / (9.2 - HOSPITAL.exitZ), 0, 1), lines = [[0.25, SF, 'Mind the trolleys, Richards.', 3.1], [0.5, SR, 'Half way. We could do this all night.', 4.5], [0.78, SF, 'The green sign. Yes, run to the little green man.', 5.4]];
        if (G._mlWait > 0) G._mlWait -= dt;  // let the last taunt finish before the next
        else if (G._milestone < lines.length && k > lines[G._milestone][0]) { const l = lines[G._milestone++]; G.say(l[1], l[2], l[3], true); G._mlWait = l[3]; G.W.flicker = 0.8; }
      },
      win: G => G.runCut('outro')}
  }
};

/* ================================================================== */
/* CHAPTER 4B · The Final Showdown                                      */
/* ================================================================== */
// Tuned down: less health, staggers sooner, slower and better-telegraphed swings, shorter combos, lighter hits
const SUKUNA = {id: 'sukuna', look: 'sukuna', name: '両面宿儺', sub: 'Ryōmen Sukuna, the Two-Faced Demon King', hp: 1300, poise: [240, 280], p2: 0.55, speed: 2.2, thinkK: 1.3, scale: 1.1, hover: 0.3,
  ring: 0xff2a10, lockY: 2.9,
  moves: {swipe: {dmg: 16, combo: [2, 3], w: 0.78, reach: 4.2}, lunge: {dmg: 22, speed: 14}, barrage: {n: [2, 3], shot: 'arrow', color: 0xff3a2a, dmg: 9, speed: 13, fan: 3, spread: 0.35, gap: 0.6, y: 3},
    wail: {dmg: 18, r: 12}},
  lines: {flash: [SR, 'Two faces, Richards. You can only dazzle one of them.', 4.6, true],
    p2: [[0.8, SF, 'Enough play. Hida remembers how I fought.', 4.4, true], [5.5, SR, 'Four arms, civil servant. Count them as they land.', 4.9, true]]}};

const ch4b = {
  id: 'ch4b', label: 'Chapter 4B', title: 'The Final Showdown', world: s => buildGrave(s, 'domain'), music: 41, branch: 'dodge',
  card: {k: '決戦', n: 'The Final Showdown', d: 'Kitayama · 15 November 2018, 23:30'},
  player: {coffee: 4}, bosses: [SUKUNA], healLine: HEAL, flashImmuneLine: [SF, 'We have seen your little lightning already.', 3.3, true],
  mocks: ['Sixteen centuries, and they send us paperwork.', 'Takefurukuma brought an army. You brought a lanyard.', 'Lie down, Richards. We are so tired of lying down alone.', 'Your chains rattle so politely.'], firstStage: 'fight',
  cuts: {
    intro: {
      len: 41.2,
      ev: [
        [0.05, G => { G.title(true); G.W.open = 1; G.W.pillar = 1; }],
        [3.4, G => G.title(false)],
        [3.6, G => { G.A.crack(); G.shake(1); G.FX.burst(GRAVE.x, 1, GRAVE.z, 60, 0xff2030, 6); }],
        [7.0, G => { G.say(SF, 'Ahh. Air. It has been a long time since Takefurukuma.', 6.5, true); G.A.growl(1); }],
        [13.7, G => { G.say(SR, 'And look, brother. The clerk who dodged.', 3.5, true); G.A.growl(0.72); }],
        [17.4, G => G.say(SF, 'Tadai aimed for your heart and broke our seal instead. We ought to thank you.', 6.7, true)],
        [24.3, G => G.say(JR, 'Don\'t. I\'m putting you back.', 1.9)],
        [26.3, G => G.say(SR, 'With what? A lanyard and a can of coffee?', 4.1, true)],
        [30.6, G => { G.say(JR, 'With these.', 1.6); G.A.chains(); }],
        [32.4, G => { G.say(SF, 'Golden chains. How very imperial.', 5.1, true); G.A.laugh(1); }],
        [37.6, G => { G.nameCard(G.B.sukuna, true); G.A.bossSting(); }],
        [40.6, G => G.nameCard(null, false)]
      ],
      update(G, t) {
        // stretched to fit the recorded voice lines (CH4BSUKUNA1–7): keys are [newTime, oldTime]
        t = retime(t, [[0, 0], [7, 7], [13.7, 10.4], [17.4, 13.6], [24.3, 17.2], [26.3, 19.6], [30.6, 22.4], [32.4, 24.2], [37.6, 26.6], [41.2, 30.2]]);
        const {P, W} = G, B = G.B.sukuna;
        W.pillar = 1 - seg(t, 20, 26) * 0.7;
        Object.assign(P, {x: 0, z: 3.2, yaw: Math.PI, cine: t < 22.4 ? 'idle' : 'ready', speed: 0, look: 0});
        chainsIn(P, t, 22.2, 23.6);
        const r = ease(seg(t, 3.6, 7)), w = ease(seg(t, 13.6, 17));
        Object.assign(B, {state: 'cine', x: 0, z: lerp(GRAVE.z, -5.5, w), y: lerp(-4.5, 0.3, r), scale: lerp(0.5, 1.1, r), yaw: t > 10.4 && t < 13.6 ? Math.PI : 0, anim: t < 7 ? 'rise' : t > 24 && t < 26 ? 'wail' : 'idle', glow: 1, lean: 0});
        const s = G.shot;
        if (t < 7) { const k = seg(t, 0, 7); s(lerp(6, 4, k), lerp(2, 3.4, k), lerp(4, 0.5, k), 0, lerp(2, 4.6, k), GRAVE.z); }
        else if (t < 10.4) s(1.4, 4.2, B.z + 3.4, 0, 4.4, B.z);
        else if (t < 13.6) s(-1.2, 4.3, B.z - 3.2, 0, 4.4, B.z);
        else if (t < 17.2) { const k = seg(t, 13.6, 17.2); s(lerp(3, 2.2, k), 2, lerp(6, 5.6, k), 0, 2.6, -6); }
        else if (t < 22.4) s(-1.4, 1.6, 5.4, 0, 1.6, 3.2);
        else { const a = lerp(0.5, 1.6, ease(seg(t, 22.4, 30.2))); s(Math.sin(a) * 5, 2.2, 3.2 + Math.cos(a) * 5, 0, 2.2, -1.4); }
      },
      end: G => G.beginPlay('fight')
    },
    outro: {
      len: 32.2,
      ev: [
        [0.5, G => G.say(SF, 'Sixteen centuries… undone by a civil servant on leave.', 5.8, true)],
        [6.5, G => G.say(SR, 'Do not look so pleased, Richards. Tajiri Juko still walks. And Sendai still waits.', 8.0, true)],
        [14.6, G => { G.A.crack(); G.shake(0.8); G.FX.burst(0, 2, -5, 60, 0xffc34a, 5); }],
        [15.6, G => { G.say(JR, 'Back you go.', 1.9); G.A.chains(); }],
        [19.6, G => { G.W.lights('restore'); G.A.victoryTone(); }],
        [21.0, G => { G.phone(true, HALE, 'Josiah? It\'s afternoon in London. Please tell me you\'re on holiday.'); G.A.buzz(); G.P.phoneOut = true; }],
        [25.2, G => { G.phone(false); G.P.phoneOut = false; G.say(JR, 'I am now. Mostly.', 2.7); }],
        [28.0, G => G.say(JR, 'Juko\'s still out there. Leave means leave, they said.', 3.5)]
      ],
      start(G) { const B = G.B.sukuna; B.demon.setOpacity(1); Object.assign(B, {state: 'cine', x: 0, z: -5, y: 0.3, scale: 1.1, yaw: 0, anim: 'stagger', glow: 0.4}); },
      update(G, t) {
        // stretched to fit the recorded voice lines (CH4BSUKUNA13–17): keys are [newTime, oldTime]
        t = retime(t, [[0, 0], [0.5, 0.5], [6.5, 4.0], [14.6, 8.0], [28.0, 21.4], [32.2, 25]]);
        const {P, W} = G, B = G.B.sukuna;
        P.cine = t < 9 ? 'ready' : 'idle'; P.speed = 0; P.x = 0; P.z = 1.6; P.yaw = Math.PI;
        chainsIn(P, t, 8.6, 9.6); if (t > 12.6) P.chainsK = 1 - seg(t, 12.6, 13.6);
        const k = seg(t, 8, 12); B.y = lerp(0.3, -4.5, ease(k)); B.demon.setOpacity(1 - seg(t, 10, 12)); B.anim = t < 8 ? 'stagger' : 'dying';
        if (k >= 1) B.state = 'hidden';
        W.open = 1 - ease(seg(t, 9, 13)); W.pillar = 1 - seg(t, 8, 12);
        const s = G.shot;
        if (t < 4) s(1.8, 3.4, -1.6, 0, 3.8, -5);
        else if (t < 8) s(-2.6, 2.2, 4.4, 0, 2.6, -5);
        else if (t < 13) s(4.6, 2.6, 4.6, 0, 1.8, -6);
        else { const a = 0.6 + (t - 13) * 0.05; s(Math.sin(a) * 4, 1.8, 1.6 + Math.cos(a) * 4, 0, 1.4, 1.6); }
      },
      end: G => G.endChapter({big: 'Demon King Sealed', k: '封印', p: 'Ryōmen Sukuna is bound beneath Kitayama once more. Ending B: The Final Showdown. But someone has noticed.', next: 'ch5', unlock: 'ch5', replay: false})
    }
  },
  stages: {
    fight: {kind: 'fight', objective: 'Seal Ryōmen Sukuna back in his grave',
      setup(G) { const {W, P} = G; W.lights('normal'); W.open = 1; W.pillar = 0.3; Object.assign(P, {x: 0, z: 3.2, yaw: Math.PI}); G.activate(G.B.sukuna, {x: 0, z: -5.5, yaw: 0, think: 1.4}); },
      win: G => G.runCut('outro')}
  }
};

/* ================================================================== */
/* CHAPTER 5 · The Prime Secretary                                     */
/* ================================================================== */
// Unlocked only by sealing Ryōmen Sukuna (Chapter 4B). The Prime Secretary is a deity who almost never appears
// in person. He calls first, and then, for Josiah, he comes himself.
const PS = 'The Prime Secretary';
const SECRETARY = {id: 'secretary', name: '首席秘書官', sub: 'The Prime Secretary, in person', hp: 2000, poise: [280, 330], p2: 0.5, speed: 2.3, thinkK: 1.15, scale: 1.35, hover: 0.6,
  // his NOSTRA TACTICS I model (nt1_prime_secretary in demonModels.js), a giant man in a black shirt and bow tie, hovering.
  // The realistic Tripo model is still there as 'the_prime_secretary' if wanted.
  // The look below is the parametric fallback: a faceless figure, white mask, gold eyes, gold crown, 宰 on the brow
  look: {robe: 0x0c0c12, robeEm: [0.1, 0.075, 0.015], mask: 0xf2ecd8, horns: 0, eyes: 'two', eyeCol: 0xffc34a, light: 0xffc34a,
    arms: 2, armCol: 0x0c0c12, claw: 0xe0b04e, hair: 0x0a0a0a, h: 3.9, r: 1.1, tatters: false, crown: 0xe0b04e, mark: '宰', model: 'nt1_prime_secretary'},
  ring: 0xffc34a, blood: 0xffc34a, lockY: 3.8,
  moves: {swipe: {dmg: 15, combo: [2, 3], w: 0.75, reach: 4.8}, lunge: {dmg: 19, speed: 15}, barrage: {n: [4, 6], shot: 'orb', color: 0xffc34a, dmg: 9, speed: 12, fan: 3, spread: 0.3, gap: 0.4, y: 3.4},
    beam: {dmg: 22, w: 1.2, dur: 0.6, width: 1.1, color: 0xffc34a}, wail: {dmg: 18, r: 15}},
  lines: {flash: [PS, 'Light? I was there when it was first switched on.', 4.1, true],
    p2: [[0.8, PS, 'I reset this world once before, Mr Richards. I could do it again from here.', 5.6, true],
      [6.5, JR, 'You wiped out everything once. I won\'t let you do it twice!', 4.2]]}};
// Josiah, furious with the man he becomes: one line as the Prime Secretary's health crosses each mark
// (his reply to the phase-2 threat is in SECRETARY.lines.p2 above)
const RAGE = [[0.9, 'Camden was you? People died in Camden, and you call it a signature?', 4.8],
  [0.75, 'Don\'t you dare call her "our mum". You just stood there and watched!', 4.6],
  [0.3, 'If that\'s what I turn into, I\'d rather stay a clerk for ever!', 3.9],
  [0.12, 'Look at me! You wrote every rule there is, so answer for one!', 4.4]];

const ch5 = {
  id: 'ch5', label: 'Chapter 5', title: 'The Prime Secretary', music: 41,
  // Kitayama again, just after Sukuna is sealed. When he comes down, the night sky turns to old gold.
  world: s => {
    const W = buildGrave(s, 'night');
    const bg0 = s.background.clone(), fog0 = s.fog.color.clone(), bg1 = s.background.clone().setHex(0x3a2c0c), fog1 = s.fog.color.clone().setHex(0x4a3812);
    W.sky = k => { s.background.lerpColors(bg0, bg1, k); s.fog.color.lerpColors(fog0, fog1, k); };
    return W;
  },
  card: {k: '首席秘書官', n: 'The Prime Secretary', d: 'Kitayama · 16 November 2018, 00:12, the hour of the rat'},
  bosses: [SECRETARY], flashImmuneLine: [PS, 'Once was enough, Mr Richards.', 3.2, true],
  mocks: [], firstStage: 'fight',
  cuts: {
    intro: {
      len: 61.8,
      // timed to the recorded voice lines (CH5PRIMESEC2–12); the two phone texts are unvoiced
      ev: [
        [0.05, G => { G.title(true); G.W.sky(0); }],
        [3.4, G => G.title(false)],
        [4.0, G => { G.phone(true, 'Withheld number', 'Mr Richards. You have put my son\'s student back in the ground. That was not yours to decide.'); G.A.buzz(); G.P.phoneOut = true; }],
        [9.0, G => { G.phone(false); G.say(JR, 'Who is this? How did you get this number?', 2.8); }],
        [12.0, G => { G.phone(true, 'Withheld number', 'I have had your number since the night you were born, Mr Richards.'); G.A.buzz(); }],
        [16.0, G => { G.phone(false); G.P.phoneOut = false; }],
        [17.0, G => { G.W.flicker = 1.5; G.A.powerDown(); G.FX.burst(0, 8, -5.5, 60, 0xffc34a, 6); }],
        [18.4, G => G.say(PS, 'I do not usually come in person, Mr Richards. For you, I have made an exception.', 5.6, true)],
        [24.6, G => G.say(PS, 'Tajiri Juko was a pen. Camden was a signature. You have been reading my paperwork for weeks.', 7.1, true)],
        // Norwich Hospital, 1980: the night NOSTRA TACTICS I's Prime Secretary ending shows. The baby in that ward is Josiah.
        [31.8, G => G.say(PS, 'Norwich Hospital. 1980. It was raining. Your mother kept saying, "There you are."', 7.1, true)],
        [39.0, G => G.say(JR, '…How do you know that?', 1.9)],
        [41.0, G => G.say(PS, 'I was standing at the foot of her bed. She never saw me.', 3.4, true)],
        [44.5, G => { G.say(JR, 'Leave my mum out of your paperwork.', 2.8); G.A.chains(); }],
        // the twist: the Prime Secretary is Josiah Richards, from the timeline he reset
        [47.4, G => G.say(PS, 'Our mum, Josiah.', 3.1, true)],
        [50.6, G => G.say(JR, '…What?', 1.1)],
        [51.8, G => { G.say(PS, 'You are me.', 2.4, true); G.W.flicker = 1.2; G.A.growl(0.5); }],
        [54.4, G => { G.say(JR, 'No. No, no, no— NO!', 3.2); G.shake(1); G.flash(0.6); G.W.flicker = 2; G.FX.burst(0, 1.4, 3.2, 70, 0xffc34a, 5); }],
        [58.0, G => { G.nameCard(G.B.secretary, true); G.A.bossSting(); }],
        [61.2, G => G.nameCard(null, false)]
      ],
      update(G, t) {
        const {P, W} = G, B = G.B.secretary;
        W.sky(ease(seg(t, 17, 21.4)));
        const cine = t < 44.5 ? 'idle' : t >= 54.4 && t < 58 ? 'hurt' : t >= 50.6 && t < 54.4 ? 'idle' : 'ready';
        Object.assign(P, {x: 0, z: 3.2, yaw: Math.PI, cine, speed: 0, look: t < 16 ? Math.sin(t * 0.6) * 0.3 : 0});
        chainsIn(P, t, 44.5, 45.9);
        const d = ease(seg(t, 17, 22.4));
        Object.assign(B, {state: t < 17 ? 'hidden' : 'cine', x: 0, z: -5.5, y: lerp(14, 0.6, d), scale: lerp(0.4, 1.35, d), yaw: 0, anim: t > 58 && t < 60 ? 'wail' : 'idle', glow: t >= 51.8 && t < 58 ? 1.8 : 1.2, lean: 0});
        const s = G.shot, onJosiah = () => s(-1.5, 1.7, 5.2, 0, 1.6, 3.2), onHim = () => s(1.4, 5.4, -1.6, 0, 5.8, -5.5);
        if (t < 9) s(1.6, 1.7, 5.4, 0, 1.6, 3.2);
        else if (t < 16) onJosiah();
        else if (t < 17) s(1.2, 2.0, 0.5, 0, 1.6, GRAVE.z);
        else if (t < 22.4) { const k = seg(t, 17, 22.4); s(lerp(2, 4, k), lerp(2, 3, k), lerp(6, 5, k), 0, lerp(8, 4.5, k), -5.5); }
        else if (t >= 39 && t < 41) onJosiah();                            // "How do you know that?"
        else if (t < 44.5) onHim();
        else if (t < 47.4) s(1.6, 1.7, 5.4, 0, 1.6, 3.2);                  // "Leave my mum out of your paperwork."
        else if (t < 50.6) onHim();                                        // "Our mum, Josiah."
        else if (t < 51.8) onJosiah();                                     // "…What?"
        else if (t < 54.4) { const k = ease(seg(t, 51.8, 54.4)); s(lerp(1.4, 0.5, k), lerp(5.4, 5.7, k), lerp(-1.6, -3.6, k), 0, 5.8, -5.5); }  // "You are me."
        else if (t < 58) { const k = ease(seg(t, 54.4, 58)); s(lerp(-1.5, -3.2, k), lerp(1.7, 3.6, k), lerp(5.2, 8.4, k), 0, 1.4, 3.2); }  // he screams; the camera pulls away
        else { const a = lerp(0.5, 1.6, ease(seg(t, 58, 61.8))); s(Math.sin(a) * 6, 2.6, 3.2 + Math.cos(a) * 6, 0, 3, -1.4); }
      },
      end: G => G.beginPlay('fight')
    },
    outro: {
      len: 32.8,
      // timed to the recorded voice lines (CH5BOSSFIGHT9–14)
      ev: [
        [0.5, G => G.say(PS, 'Enough. You have made your point, Mr Richards.', 3.9, true)],
        [4.5, G => G.say(PS, 'I am not usually anywhere, you understand. That is rather the point of me.', 5.5, true)],
        [10.1, G => G.say(JR, 'You were in Norwich.', 2)],
        [12.3, G => G.say(PS, 'Once. I had my reasons. They are not in your file.', 4.9, true)],
        [17.3, G => G.say(PS, 'Archamus will be along presently. Do give my regards to Whitehall.', 4.8, true)],
        [22.2, G => { G.A.crack(); G.shake(0.8); G.FX.burst(0, 3, -5.5, 70, 0xffc34a, 6); }],
        [23.2, G => G.A.victoryTone()],
        [25.2, G => { G.phone(true, HALE, 'Josiah, a man rang for you. He said he was your new line manager.'); G.A.buzz(); G.P.phoneOut = true; }],
        [29.6, G => { G.phone(false); G.P.phoneOut = false; G.say(JR, 'Tell him I\'m on leave.', 2.2); }]
      ],
      start(G) { const B = G.B.secretary; B.demon.setOpacity(1); Object.assign(B, {state: 'cine', x: 0, z: -5.5, y: 0.6, scale: 1.35, yaw: 0, anim: 'stagger', glow: 0.4}); },
      update(G, t) {
        t = retime(t, [[0, 0], [4.5, 4.1], [10.1, 8.4], [22.2, 12], [32.8, 22.6]]);  // stretched for the voice lines and the Norwich exchange: keys are [newTime, oldTime]
        const {P, W} = G, B = G.B.secretary;
        P.cine = t < 12 ? 'ready' : 'idle'; P.speed = 0; P.x = 0; P.z = 1.6; P.yaw = Math.PI;
        if (t > 12) P.chainsK = 1 - seg(t, 12, 13);
        const k = seg(t, 12, 15); B.y = lerp(0.6, 9, ease(k)); B.demon.setOpacity(1 - k); B.anim = t < 12 ? 'stagger' : 'dying';
        if (k >= 1) B.state = 'hidden';
        W.sky(1 - ease(seg(t, 12, 18)));
        const s = G.shot;
        if (t < 8.4) s(1.6, 4.6, -1.8, 0, 5.4, -5.5);
        else if (t < 12) s(-2.6, 2.4, 4.4, 0, 3.2, -5.5);
        else if (t < 18) { const k2 = seg(t, 12, 18); s(lerp(3, 4.6, k2), lerp(2.6, 4, k2), 4.6, 0, lerp(3, 7, k2), -5.5); }
        else { const a = 0.6 + (t - 18) * 0.05; s(Math.sin(a) * 4, 1.8, 1.6 + Math.cos(a) * 4, 0, 1.4, 1.6); }
      },
      end: G => G.endChapter({big: 'Prime Secretary Repelled', k: '撃退', p: 'The Prime Secretary came to Kitayama in person, and Josiah drove him off. He is still out there. So is Tajiri Juko.', next: null, unlock: [], replay: false})
    }
  },
  stages: {
    fight: {kind: 'fight', objective: 'Defeat the Prime Secretary',
      setup(G) { const {W, P} = G; W.lights('normal'); W.sky(1); Object.assign(P, {x: 0, z: 3.2, yaw: Math.PI}); G.activate(G.B.secretary, {x: 0, z: -5.5, yaw: 0, think: 1.6}); G._rage = 0; },
      update(G) {
        const B = G.B.secretary, k = B.hp / B.cfg.hp;
        if (G._rage < RAGE.length && B.hp > 0 && k <= RAGE[G._rage][0]) { const [, text, dur] = RAGE[G._rage++]; G.say(JR, text, dur); }
      },
      win: G => G.runCut('outro')}
  }
};

export const CHAPTERS = {prologue, ch1, ch2, ch3, ch4a, ch4b, ch5};
