// Sendai: Killing Games — Chapter One: Arrivals
// Intro cutscene at Sendai Airport + Dark Souls-style boss fight.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {BN, HIP0, newPose, stance, relaxed, crossedPose, runPose, walkPose, strafePose, whipPose, spinPose, dashPose, heavyPose, heavyAir, rollPose, healPose, flashPose, hurtPose, downPose, readyPose} from './poses.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
const dampA = (a, b, l, dt) => a + wrap(b - a) * (1 - Math.exp(-l * dt));
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const rnd = (a, b) => a + Math.random() * (b - a);

const ARENA = {x: 18.6, z: 11.8};
const CAROUSEL = {x1: -3.6, x2: 3.6, z: -7, r: 1.75};
const COLUMNS = [[-9, -2.5], [9, -2.5], [-9, 5.5], [9, 5.5]];
const BOXES = [[-16.4, 3.6, -11.6, 9.3]];  // seating block
const BOSS_NAME = '待人の怨霊';
const BOSS_SUB = 'Machibito no Onryō, the Spirit Who Waits';

const TUNE = {
  hp: 100, st: 100, stRegen: 44, stDelay: 0.55, walk: 4.4, lockWalk: 3.5,
  roll: {cost: 22, dur: 0.62, i0: 0.04, i1: 0.42, dist: 4.4},
  light: {cost: 15, dur: 0.6, a0: 0.19, a1: 0.33, dmg: 38, poise: 22, reach: 3.7, arc: 1.25},
  light2: {cost: 15, dur: 0.66, a0: 0.2, a1: 0.35, dmg: 44, poise: 24, reach: 3.7, arc: 1.25},
  light3: {cost: 18, dur: 0.85, a0: 0.22, a1: 0.5, dmg: 58, poise: 36, reach: 3.6, arc: Math.PI},
  dash: {cost: 20, dur: 0.55, a0: 0.07, a1: 0.28, dmg: 48, poise: 30, reach: 3.0, arc: 0.7, dist: 5.2},
  heavy: {cost: 30, dur: 1.15, a0: 0.56, a1: 0.7, dmg: 95, poise: 70, reach: 3.6, arc: 1.5},
  heal: {dur: 1.35, at: 0.85, amt: 45}, coffee: 3,
  flash: {cost: 10, dur: 0.55, at: 0.2, cd: 15, range: 10, arc: 0.8, stun: 2.6},
  boss: {hp: 1000, poise1: 200, poise2: 250}
};

const CSS = `
#g{position:fixed;inset:0;z-index:30;background:#000;color:#f1e7e3;font:16px/1.5 "Zen Kaku Gothic New",system-ui,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none;overflow:hidden;-webkit-tap-highlight-color:transparent}
#g *{box-sizing:border-box}
#g-view{position:absolute;inset:0}#g-view canvas{display:block;width:100%;height:100%}
#g .lb{position:absolute;left:0;right:0;height:11vh;background:#000;transition:transform .9s ease;z-index:3;pointer-events:none}
#g .lb.t{top:0;transform:translateY(-100%)}#g .lb.b{bottom:0;transform:translateY(100%)}
#g.cine .lb{transform:none}
#g-sub{position:absolute;left:50%;bottom:calc(11vh + 18px);transform:translateX(-50%);width:min(780px,calc(100% - 32px));text-align:center;z-index:5;font-size:clamp(16px,2.1vw,21px);text-shadow:0 2px 6px #000,0 0 3px #000;opacity:0;transition:opacity .35s;pointer-events:none}
#g:not(.cine) #g-sub{bottom:150px}
#g-sub.on{opacity:1}
#g-sub b{display:block;font-weight:700;font-size:13px;color:#e0b04e;margin-bottom:2px}
#g-sub b.s{color:#ff4550}
#g-title{position:absolute;inset:0;display:grid;place-content:center;text-align:center;z-index:6;background:#000;opacity:0;transition:opacity 1.2s;pointer-events:none;padding:20px}
#g-title.on{opacity:1}
#g-title .k{font:800 clamp(46px,9vw,96px)/1 "Shippori Mincho B1",serif}
#g-title .n{margin-top:12px;font:700 clamp(20px,2.6vw,28px)/1.1 "Big Shoulders Display",Impact,sans-serif;letter-spacing:.06em;color:#c0141f}
#g-title .d{margin-top:8px;color:#a89490;font-size:14px}
#g-name{position:absolute;left:0;right:0;top:38%;text-align:center;z-index:5;opacity:0;transition:opacity 1s;pointer-events:none;padding:0 16px}
#g-name.on{opacity:1}
#g-name .k{font:800 clamp(40px,7vw,78px)/1 "Shippori Mincho B1",serif;color:#fff;text-shadow:0 0 30px rgba(220,20,40,.8)}
#g-name .n{margin-top:10px;font:700 clamp(16px,2vw,22px) "Zen Kaku Gothic New",sans-serif;color:#e8d8d4}
#g-name hr{width:min(520px,80%);border:0;height:1px;background:linear-gradient(90deg,transparent,#c0141f,transparent);margin:14px auto}
#g-phone{position:absolute;top:calc(11vh + 14px);left:50%;transform:translate(-50%,-24px);opacity:0;transition:opacity .45s,transform .45s;width:min(380px,calc(100% - 32px));background:rgba(238,238,242,.9);color:#111;border-radius:14px;padding:10px 14px 12px;z-index:5;font:15px/1.35 -apple-system,"Helvetica Neue",Arial,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.45);pointer-events:none}
#g-phone.on{opacity:1;transform:translate(-50%,0)}
#g-phone .h{display:flex;align-items:center;gap:8px;font-size:12px;color:#666;margin-bottom:4px}
#g-phone .ic{width:20px;height:20px;border-radius:5px;background:linear-gradient(#5ff777,#1ec337);display:grid;place-items:center}
#g-phone .h span:last-child{margin-left:auto}
#g-phone strong{display:block;font-size:15px}
#g-skip{all:unset;position:absolute;right:16px;bottom:calc(11vh + 12px);z-index:7;min-height:44px;padding:0 16px;display:none;align-items:center;font:700 16px "Big Shoulders Display",Impact,sans-serif;letter-spacing:.06em;color:#d8cbc7;border:1px solid #5a1218;background:rgba(0,0,0,.5);cursor:pointer}
#g.cine #g-skip{display:flex}
#g-skip:focus-visible{outline:2px solid #e0b04e}
#g-hud{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .6s;z-index:2}
#g.play #g-hud{opacity:1}
#g-hud .bars{position:absolute;top:max(16px,env(safe-area-inset-top));left:max(18px,env(safe-area-inset-left));display:grid;gap:5px}
#g-hud .bar{position:relative;height:11px;background:rgba(0,0,0,.65);border:1px solid rgba(255,255,255,.22);overflow:hidden}
#g-hud .bar i{position:absolute;inset:0;transform-origin:left center;will-change:transform}
#g-hud .hp{width:min(300px,42vw)}#g-hud .hp .lag{background:#f0d9a8;opacity:.8}#g-hud .hp .val{background:linear-gradient(#d3202c,#8c0d16)}
#g-hud .st{width:min(260px,36vw);height:8px}#g-hud .st .val{background:linear-gradient(#e8c25e,#a87a1e)}
#g-hud .items{position:absolute;left:max(18px,env(safe-area-inset-left));bottom:20px;display:flex;gap:10px}
#g-hud .slot{position:relative;width:62px;height:62px;border:1px solid rgba(224,176,78,.55);background:rgba(10,3,4,.72);display:grid;place-items:center;overflow:hidden}
#g-hud .slot svg{width:34px;height:34px}
#g-hud .slot .c{position:absolute;right:5px;bottom:1px;font:700 17px "Big Shoulders Display",Impact,sans-serif}
#g-hud .slot .cd{position:absolute;left:0;right:0;bottom:0;height:0;background:rgba(0,0,0,.72)}
#g-hud .slot small{position:absolute;left:4px;top:2px;font-size:10px;color:#a89490}
#g-hud .boss{position:absolute;left:50%;bottom:34px;transform:translateX(-50%);width:min(780px,64vw);opacity:0;transition:opacity .6s}
#g-hud .boss.on{opacity:1}
#g-hud .boss .nm{display:flex;align-items:baseline;gap:10px;margin-bottom:4px;text-shadow:0 1px 4px #000}
#g-hud .boss .nm b{font:800 18px "Shippori Mincho B1",serif}
#g-hud .boss .nm span{font-size:13px;color:#c8b8b4}
#g-hud .boss .nm em{margin-left:auto;font:700 16px "Big Shoulders Display",Impact,sans-serif;font-style:normal;color:#f1e7e3;opacity:0;transition:opacity .3s}
#g-hud .boss .bar{height:9px}#g-hud .boss .val{background:linear-gradient(#b5121d,#6d0710)}#g-hud .boss .lag{background:#e9cf8f;opacity:.75}
#g-lock{position:absolute;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border:2px solid #f3d27a;border-radius:50%;box-shadow:0 0 10px #f3b13a;opacity:0;transition:opacity .15s;z-index:2;pointer-events:none}
#g-lock.on{opacity:1}
#g-hurt{position:absolute;inset:0;pointer-events:none;z-index:2;opacity:0;background:radial-gradient(ellipse at center,transparent 45%,rgba(180,0,10,.65))}
#g-white{position:absolute;inset:0;pointer-events:none;z-index:4;background:#fff;opacity:0}
#g-gold{position:absolute;inset:0;pointer-events:none;z-index:2;opacity:0;background:radial-gradient(ellipse at center,rgba(255,210,110,.05) 30%,rgba(255,190,70,.55))}
#g-pop{position:absolute;left:50%;top:30%;transform:translate(-50%,0) scale(.9);text-align:center;z-index:4;pointer-events:none;opacity:0}
#g-pop.on{animation:gpop 1.1s ease-out both}
#g-pop b{display:block;font:800 clamp(34px,5vw,54px)/1 "Shippori Mincho B1",serif;color:#ffe3a0;text-shadow:0 0 24px rgba(255,190,70,.9)}
#g-pop span{display:block;margin-top:4px;font-size:14px;color:#f1e7e3;text-shadow:0 1px 4px #000}
@keyframes gpop{0%{opacity:0;transform:translate(-50%,8px) scale(1.25)}15%{opacity:1;transform:translate(-50%,0) scale(1)}75%{opacity:1}100%{opacity:0;transform:translate(-50%,-10px) scale(1)}}
#g-tip{position:absolute;left:50%;top:max(16px,env(safe-area-inset-top));transform:translateX(-50%);z-index:3;font-size:13px;color:#d8cbc7;background:rgba(0,0,0,.55);border:1px solid #3d0c10;padding:8px 14px;max-width:calc(100% - 340px);text-align:center;opacity:0;transition:opacity .6s;pointer-events:none}
#g-tip.on{opacity:1}
#g-tip kbd{font:inherit;border:1px solid #6a3a3a;border-radius:3px;padding:0 5px;color:#fff}
#g-pbtn{all:unset;position:absolute;right:max(14px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));width:44px;height:44px;display:grid;place-items:center;z-index:6;cursor:pointer;border:1px solid #4a1418;background:rgba(0,0,0,.45);font:700 16px "Big Shoulders Display",Impact,sans-serif;color:#d8cbc7}
#g:not(.play) #g-pbtn{display:none}
#g-pbtn:focus-visible{outline:2px solid #e0b04e}
#g-touch{position:absolute;inset:0;z-index:3;display:none}
#g.touch.play #g-touch{display:block}
#g.touch #g-hud .items{display:none}
#g.touch #g-hud .boss{bottom:auto;top:calc(max(16px,env(safe-area-inset-top)) + 34px);left:max(18px,env(safe-area-inset-left));transform:none;width:min(520px,calc(100% - 100px))}
#g.touch #g-tip{display:none}
#g-joy{position:absolute;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;border:2px solid rgba(255,255,255,.25);background:rgba(0,0,0,.25);display:none}
#g-joy i{position:absolute;left:50%;top:50%;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;background:rgba(224,176,78,.55)}
#g-btns{position:absolute;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));width:240px;height:236px}
#g-btns button{all:unset;position:absolute;border-radius:50%;display:grid;place-items:center;text-align:center;font:700 13px/1.05 "Zen Kaku Gothic New",sans-serif;color:#fff;background:rgba(20,4,6,.62);border:2px solid rgba(224,176,78,.55);overflow:hidden}
#g-btns button.dn{background:rgba(192,20,31,.7)}
#g-btns button[data-a=light]{width:88px;height:88px;right:6px;bottom:14px;font-size:15px}
#g-btns button[data-a=heavy]{width:64px;height:64px;right:104px;bottom:72px}
#g-btns button[data-a=roll]{width:64px;height:64px;right:96px;bottom:0}
#g-btns button[data-a=lock]{width:50px;height:50px;right:20px;bottom:116px}
#g-btns button[data-a=heal]{width:54px;height:54px;right:170px;bottom:150px}
#g-btns button[data-a=flash]{width:54px;height:54px;right:96px;bottom:150px}
#g-btns button .cd{position:absolute;left:0;right:0;bottom:0;height:0;background:rgba(0,0,0,.7)}
#g-btns button span{position:relative}
#g-end,#g-pause{position:absolute;inset:0;z-index:8;display:grid;place-content:center;justify-items:center;text-align:center;padding:24px;opacity:0;visibility:hidden;transition:opacity 1.2s,visibility 1.2s}
#g-end.on,#g-pause.on{opacity:1;visibility:visible}
#g-end{background:linear-gradient(180deg,transparent 30%,rgba(0,0,0,.75) 42%,rgba(0,0,0,.75) 58%,transparent 70%)}
#g-end .big{font:900 clamp(64px,13vw,150px)/.9 "Big Shoulders Display",Impact,sans-serif;letter-spacing:.06em;color:#b3121f;text-shadow:0 0 40px rgba(180,0,10,.6)}
#g-end.win .big{color:#e8c25e;text-shadow:0 0 40px rgba(230,170,60,.55)}
#g-end.on .big{animation:gin 4s ease-out both}
@keyframes gin{from{opacity:0;transform:scale(1.18)}to{opacity:1;transform:scale(1)}}
#g-end .k{font:800 20px "Shippori Mincho B1",serif;color:#d8cbc7;margin-top:8px}
#g-end p{max-width:52ch;color:#d8cbc7;margin:16px 0 0}
#g-end .acts,#g-pause .acts{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:26px;opacity:0;transition:opacity .8s 1.6s}
#g-end.on .acts,#g-pause.on .acts{opacity:1}
#g-pause{background:rgba(4,1,2,.82);transition:opacity .25s,visibility .25s}
#g-pause .acts{transition-delay:0s;flex-direction:column;align-items:stretch;min-width:240px}
#g-pause h2{margin:0;font:900 44px "Big Shoulders Display",Impact,sans-serif;letter-spacing:.04em}
#g-pause dl{display:grid;grid-template-columns:auto auto;gap:4px 18px;margin:22px 0 0;font-size:14px;text-align:left}
#g-pause dt{color:#e0b04e}#g-pause dd{margin:0;color:#d8cbc7}
#g .gb{all:unset;box-sizing:border-box;min-height:46px;padding:10px 22px;font:700 19px/1.2 "Big Shoulders Display",Impact,sans-serif;letter-spacing:.06em;color:#f1e7e3;border:1px solid #6a1a20;background:rgba(20,4,6,.7);cursor:pointer;text-align:center}
#g .gb.p{background:#c0141f;border-color:#c0141f}
#g .gb:hover{border-color:#e0b04e}#g .gb:focus-visible{outline:2px solid #e0b04e;outline-offset:2px}
@media (max-width:700px){#g-hud .boss .nm span{display:none}#g-btns{transform:scale(.88);transform-origin:right bottom}}
`;

const ICON_COFFEE = '<svg viewBox="0 0 34 34"><rect x="10" y="4" width="14" height="26" rx="2" fill="#6b3a1e"/><rect x="10" y="10" width="14" height="9" fill="#e8c25e"/><rect x="10" y="4" width="14" height="3" fill="#c9c9c9"/><path d="M14 13h6" stroke="#6b3a1e" stroke-width="2"/></svg>';
const ICON_PHONE = '<svg viewBox="0 0 34 34"><rect x="9" y="3" width="16" height="28" rx="3" fill="#111" stroke="#888"/><rect x="11" y="6" width="12" height="20" fill="#cfe3ff"/><circle cx="17" cy="11" r="4" fill="#fff"/><path d="M17 4v-3M23 6l2-2M11 6l-2-2" stroke="#fff" stroke-width="1.5"/></svg>';

function html() {
  return `
<div id="g-view"></div>
<div class="lb t"></div><div class="lb b"></div>
<div id="g-hurt"></div><div id="g-white"></div><div id="g-gold"></div>
<div id="g-pop" aria-live="polite"><b></b><span></span></div>
<div id="g-lock"></div>
<div id="g-hud">
  <div class="bars">
    <div class="bar hp"><i class="lag"></i><i class="val"></i></div>
    <div class="bar st"><i class="val"></i></div>
  </div>
  <div class="items">
    <div class="slot" id="g-s-heal"><small>E</small>${ICON_COFFEE}<span class="c" id="g-coffee">3</span></div>
    <div class="slot" id="g-s-flash"><small>F</small>${ICON_PHONE}<div class="cd" id="g-flashcd"></div></div>
  </div>
  <div class="boss" id="g-boss"><div class="nm"><b>${BOSS_NAME}</b><span>${BOSS_SUB}</span><em id="g-dmg"></em></div><div class="bar"><i class="lag"></i><i class="val"></i></div></div>
</div>
<div id="g-tip"></div>
<div id="g-sub" aria-live="polite"><b></b><span></span></div>
<div id="g-phone" aria-live="polite"><div class="h"><span class="ic"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M6 1C3 1 1 3 1 5.3c0 1.4.8 2.6 2 3.4L2.6 11 5 9.5h1c3 0 5-2 5-4.2S9 1 6 1z" fill="#fff"/></svg></span><span>Messages</span><span>now</span></div><strong></strong><span class="t"></span></div>
<div id="g-name"><div class="k">${BOSS_NAME}</div><hr><div class="n">${BOSS_SUB}</div></div>
<div id="g-title"><div class="k">仙台空港</div><div class="n">Sendai Airport</div><div class="d">Natori, Miyagi Prefecture · 14 November 2018, 23:52</div></div>
<button id="g-skip">Skip ›</button>
<button id="g-pbtn" aria-label="Pause">II</button>
<div id="g-touch"><div id="g-joy"><i></i></div><div id="g-btns">
  <button data-a="light"><span>Chain</span></button><button data-a="heavy"><span>Heavy</span></button>
  <button data-a="roll"><span>Roll</span></button><button data-a="lock"><span>Lock</span></button>
  <button data-a="heal"><div class="cd"></div><span>Coffee<br><b id="g-coffee2">×3</b></span></button><button data-a="flash"><div class="cd" id="g-flashcd2"></div><span>Flash</span></button>
</div></div>
<div id="g-end"><div class="big"></div><div class="k"></div><p></p><div class="acts"></div></div>
<div id="g-pause" role="dialog" aria-modal="true" aria-label="Paused"><h2>Paused</h2>
  <div class="acts"><button class="gb p" data-p="resume">Resume</button><button class="gb" data-p="restart">Restart fight</button><button class="gb" data-p="quit">Quit to title</button></div>
  <dl><dt>Move</dt><dd>WASD · left stick</dd><dt>Camera</dt><dd>Mouse (click to capture) · arrow keys · right stick</dd><dt>Chain attack</dt><dd>Left click · J · RB (press three times for the whirlwind)</dd><dt>Dash strike</dt><dd>Chain attack during a roll</dd><dt>Perfect dodge</dt><dd>Roll through an attack at the last moment</dd><dt>Heavy slam</dt><dd>Right click · K · RT</dd><dt>Roll</dt><dd>Space · B / Circle</dd><dt>Lock on</dt><dd>Q · middle click · R3</dd><dt>Canned coffee</dt><dd>E · X / Square</dd><dt>Phone flash</dt><dd>F · Y / Triangle</dd></dl>
</div>`;
}

/* ================================================================== */
export async function start(opts = {}) {
  const S = opts.settings || {vol: 60, glow: true, emb: true, mot: false};
  const root = document.createElement('div'); root.id = 'g';
  const style = document.createElement('style'); style.textContent = CSS;
  root.innerHTML = html(); document.body.append(style, root);
  const $ = id => document.getElementById(id);
  const isTouch = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && !matchMedia('(pointer: fine)').matches);
  if (isTouch) root.classList.add('touch');

  /* ---------------- audio ---------------- */
  const A = makeAudio(opts.audio, S);

  /* ---------------- renderer ---------------- */
  const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('g-view').appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070b);
  scene.fog = new THREE.Fog(0x080609, 18, 70);
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3;
  const cam = new THREE.PerspectiveCamera(55, 1, 0.05, 200);
  const comp = new EffectComposer(renderer); comp.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.45, 0.72); comp.addPass(bloom); comp.addPass(new OutputPass());

  const W = buildAirport(scene);
  const FX = buildFX(scene);
  const spirit = buildSpirit(scene);

  /* ---------------- Josiah ---------------- */
  if (!window.JOSIAH_GLB) await loadScript('assets/josiah.js');
  const bin = Uint8Array.from(atob(window.JOSIAH_GLB), c => c.charCodeAt(0)).buffer;
  const loader = new GLTFLoader();
  const jFight = makeJosiah((await loader.parseAsync(bin, '')).scene);
  scene.add(jFight.holder);
  const ghosts = makeGhosts(scene, jFight, 8);
  const trailR = new Trail(scene), trailL = new Trail(scene);
  const chainR = new ChainFX(scene, 46), chainL = new ChainFX(scene, 46);

  /* ---------------- state ---------------- */
  const P = {x: 0, z: 12, yaw: Math.PI, state: 'cine', t: 0, hp: TUNE.hp, hpLag: TUNE.hp, st: TUNE.st, stWait: 0, coffee: TUNE.coffee, flashCd: 0,
    hit: false, queue: null, moveX: 0, moveZ: 0, localMove: [0, 0], air: 0, perfCd: 0, dashQ: false, slam: false, speed: 0, phase: 0, lock: false, rollDir: [0, 1], hurtDir: [0, 0], cine: 'hidden', model: 'fight', healDone: false, fired: false, stepT: 0};
  const B = {x: 0, z: -6.2, y: -3, yaw: 0, hp: TUNE.boss.hp, hpLag: TUNE.boss.hp, phase: 1, state: 'hidden', t: 0, atk: null, combo: 0, poise: 0, stunImmune: 0,
    dmgShow: 0, dmgT: 0, flash: 0, hit: false, tx: 0, tz: 0, n: 0, thrown: 0, scale: 1, glow: 0, lean: 0, rise: 0, wantDist: 2.8, think: 0.8, wailCd: 0};
  const shots = [], rings = [];
  let mode = 'cut', cutT = 0, evI = 0, time = 0, hitstop = 0, slowmo = 1, shake = 0, running = true, paused = false;
  let camYaw = Math.PI, camPitch = 0.22, camDist = 5.2, flashA = 0, hurtA = 0;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), v3 = new THREE.Vector3(), v3b = new THREE.Vector3();
  const said = {};

  /* ---------------- UI helpers ---------------- */
  const sub = $('g-sub');
  let subTimer = 0;
  function say(who, text, dur = 3.2, sukuna = false) {
    sub.querySelector('b').textContent = who; sub.querySelector('b').className = sukuna ? 's' : '';
    sub.querySelector('span').textContent = text; sub.classList.add('on'); subTimer = dur;
  }
  function unsay() { sub.classList.remove('on'); subTimer = 0; }
  function phone(on, from, text) {
    const p = $('g-phone'); if (from) { p.querySelector('strong').textContent = from; p.querySelector('.t').textContent = text; }
    p.classList.toggle('on', on);
  }
  let tipTimer = 0, popT = 0;
  function pop(k, t) { const e = $('g-pop'); e.querySelector('b').textContent = k; e.querySelector('span').textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); popT = 1.1; }
  function tip(htmlText, dur) { if (isTouch) return; $('g-tip').innerHTML = htmlText; $('g-tip').classList.add('on'); tipTimer = dur; }

  /* ---------------- input ---------------- */
  const keys = new Set();
  const intent = [];  // buffered actions [name, time]
  const push = a => { intent.push([a, time]); if (intent.length > 3) intent.shift(); };
  let mouseLocked = false, joy = null, camTouch = null, touchMove = [0, 0];
  const onKey = e => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'escape' || k === 'p') { if (mode === 'fight' || paused) { e.preventDefault(); togglePause(); } return; }
    if (paused) return;
    if (mode === 'cut' && (k === 'enter' || k === ' ' || k === 'escape')) { e.preventDefault(); skipCut(); return; }
    keys.add(k);
    const map = {' ': 'roll', j: 'light', k: 'heavy', q: 'lock', e: 'heal', r: 'heal', f: 'flash', l: 'lock'};
    if (map[k]) { e.preventDefault(); push(map[k]); }
  };
  const onKeyUp = e => keys.delete(e.key.toLowerCase());
  addEventListener('keydown', onKey); addEventListener('keyup', onKeyUp);
  const cv = renderer.domElement;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('mousedown', e => {
    if (isTouch || mode !== 'fight' || paused) return;
    if (!mouseLocked) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (_) {} }
    if (e.button === 0) push('light'); else if (e.button === 2) push('heavy'); else if (e.button === 1) { e.preventDefault(); push('lock'); }
  });
  const onPL = () => { mouseLocked = document.pointerLockElement === cv; if (mouseLocked) $('g-tip').classList.remove('on'); else if (mode === 'fight' && !paused && !isTouch) togglePause(true); };
  document.addEventListener('pointerlockchange', onPL);
  const onMM = e => { if (!mouseLocked) return; camYaw -= e.movementX * 0.0026; camPitch = clamp(camPitch + e.movementY * 0.002, -0.15, 0.95); };
  addEventListener('mousemove', onMM);
  // touch
  const tz = $('g-touch'), joyEl = $('g-joy'), knob = joyEl.querySelector('i');
  tz.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    if (e.clientX < innerWidth * 0.45 && !joy) { joy = {id: e.pointerId, x: e.clientX, y: e.clientY}; joyEl.style.display = 'block'; joyEl.style.left = e.clientX + 'px'; joyEl.style.top = e.clientY + 'px'; }
    else if (!camTouch) camTouch = {id: e.pointerId, x: e.clientX, y: e.clientY};
  });
  const onPM = e => {
    if (joy && e.pointerId === joy.id) { const dx = e.clientX - joy.x, dy = e.clientY - joy.y, l = Math.hypot(dx, dy), m = Math.min(l, 50) / (l || 1);
      knob.style.transform = `translate(${dx * m}px,${dy * m}px)`; touchMove = [dx * m / 50, -dy * m / 50]; }
    if (camTouch && e.pointerId === camTouch.id) { camYaw -= (e.clientX - camTouch.x) * 0.006; camPitch = clamp(camPitch + (e.clientY - camTouch.y) * 0.004, -0.15, 0.95); camTouch.x = e.clientX; camTouch.y = e.clientY; }
  };
  const onPU = e => {
    if (joy && e.pointerId === joy.id) { joy = null; touchMove = [0, 0]; joyEl.style.display = 'none'; knob.style.transform = ''; }
    if (camTouch && e.pointerId === camTouch.id) camTouch = null;
  };
  addEventListener('pointermove', onPM); addEventListener('pointerup', onPU); addEventListener('pointercancel', onPU);
  root.querySelectorAll('#g-btns button').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('dn'); push(b.dataset.a); A.resume(); });
    const up = () => b.classList.remove('dn'); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up);
  });
  // gamepad
  let padPrev = [];
  function pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const g = pads && [...pads].find(p => p && p.connected); if (!g) return [0, 0];
    const b = g.buttons.map(x => x.pressed), was = i => padPrev[i];
    const map = {5: 'light', 7: 'heavy', 1: 'roll', 2: 'heal', 3: 'flash', 11: 'lock', 10: 'lock'};
    for (const i in map) if (b[i] && !was(i)) push(map[i]);
    if (b[9] && !was(9) && (mode === 'fight' || paused)) togglePause();
    if (b[0] && !was(0) && mode === 'cut') skipCut();
    padPrev = b;
    const dz = v => Math.abs(v) < 0.18 ? 0 : v;
    camYaw -= dz(g.axes[2] || 0) * 2.6 * 0.016; camPitch = clamp(camPitch + dz(g.axes[3] || 0) * 1.6 * 0.016, -0.15, 0.95);
    return [dz(g.axes[0] || 0), -dz(g.axes[1] || 0)];
  }
  $('g-skip').addEventListener('click', () => skipCut());
  $('g-pbtn').addEventListener('click', () => togglePause());
  root.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => {
    const a = b.dataset.p; if (a === 'resume') togglePause(false); if (a === 'restart') { togglePause(false); resetFight(); } if (a === 'quit') exit();
  }));
  function togglePause(force) {
    if (mode !== 'fight' && !paused) return;
    paused = force === undefined ? !paused : force;
    $('g-pause').classList.toggle('on', paused);
    if (paused) { if (document.pointerLockElement) document.exitPointerLock(); root.querySelector('[data-p=resume]').focus(); A.duck(true); }
    else A.duck(false);
  }

  /* ---------------- resize ---------------- */
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); comp.setSize(w, h); bloom.setSize(w / 2, h / 2);
    cam.aspect = w / h; baseFov = w / h < 0.8 ? 68 : 55; cam.fov = baseFov; cam.updateProjectionMatrix(); };
  let baseFov = 55, fovKick = 0, goldA = 0;
  addEventListener('resize', resize); resize();

  /* ================= CUTSCENE ================= */
  const EV = [
    [0.05, () => { $('g-title').classList.add('on'); root.classList.add('cine'); A.ambient(true); }],
    [3.3, () => $('g-title').classList.remove('on')],
    [3.6, () => A.jet()],
    [9.0, () => { A.chime(); A.doors(); }],
    [11.6, () => { phone(true, 'Office (D. Hale)', 'Land safe? Leave means leave, Josiah. Don\'t go looking for him.'); A.buzz(); }],
    [14.4, () => phone(false)],
    [14.6, () => say('Josiah Richards', 'Too late for that.', 1.9)],
    [20.4, () => say('Josiah Richards', 'Last flight in, and not a soul about.', 2.4)],
    [22.3, () => { W.flicker = 1.6; W.board('glitch'); A.buzzHum(); }],
    [24.3, () => say('Ryōmen Sukuna · front face', 'Welcome to Sendai, civil servant.', 2.3, true)],
    [24.4, () => A.growl(1)],
    [26.0, () => { W.board('sukuna'); }],
    [26.8, () => say('Ryōmen Sukuna · rear face', 'We have arranged for someone to meet you.', 2.4, true)],
    [26.9, () => A.growl(0.72)],
    [29.2, () => { W.lights('dark'); A.powerDown(); }],
    [29.6, () => { W.lid = 1; A.burst(); FX.burst(0, 0.9, -5.6, 40, 0xff2a2a, 4); }],
    [31.0, () => A.scream()],
    [34.0, () => A.whoosh(0.6)],
    [34.6, () => { flashA = 0.9; shake = 1; A.impact(); P.model = 'fight'; FX.burst(0, 1.3, -3.4, 30, 0xff3030, 6); }],
    [38.4, () => { A.chains(); }],
    [38.9, () => say('Josiah Richards', 'Right then.', 2)],
    [39.6, () => { $('g-name').classList.add('on'); A.bossSting(); }],
    [42.2, () => $('g-name').classList.remove('on')],
    [43.0, () => beginFight(true)]
  ];
  function cutUpdate(t, dt) {
    while (evI < EV.length && t >= EV[evI][0]) { EV[evI][1](); evI++; }
    // airliner taxiing outside
    W.plane.position.x = -46 + clamp(t - 3, 0, 40) * 8.5;
    W.doorK = t < 9 ? 0 : t < 15 ? ease(seg(t, 9, 10)) : 1 - ease(seg(t, 15, 16.5));
    // Josiah
    P.cine = 'idle'; P.speed = 0; P.model = t < 34.6 ? (t < 20 ? 'fight' : 'cross') : 'fight';
    if (t < 9.6) { P.x = 0; P.z = 13.5; P.cine = 'hidden'; }
    else if (t < 16) { const k = seg(t, 9.6, 16); P.x = 0.15; P.z = lerp(12.6, 6, k); P.yaw = Math.PI; P.cine = 'walk'; P.speed = 1.05; }
    else if (t < 20) { const k = seg(t, 16, 20); P.x = lerp(0.15, 0, k); P.z = lerp(6, -3.4, k); P.yaw = Math.PI; P.cine = 'walk'; P.speed = 2.35; }
    else if (t < 34.6) { P.x = 0; P.z = -3.4; P.yaw = Math.PI; P.cine = 'wait'; }
    else if (t < 35.3) { const k = seg(t, 34.6, 35.3); P.z = lerp(-3.4, 1.4, 1 - (1 - k) * (1 - k)); P.cine = 'down'; }
    else if (t < 37.4) { P.z = 1.4; P.cine = 'down'; }
    else if (t < 38.5) { P.z = 1.4; P.cine = 'rise'; P.riseK = seg(t, 37.4, 38.5); }
    else { P.z = 1.4; P.cine = 'ready'; }
    // the cursed suitcase rides the carousel round to the front
    const sk = seg(t, 23.5, 28.6);
    const sp = carouselPoint(lerp(0.05, 0.662, ease(sk)));
    W.suitcase.position.set(sp[0], 0.86, sp[1]); W.suitcase.visible = t > 23.5;
    // spirit
    if (t < 29.7) { B.state = 'hidden'; }
    else if (t < 34.0) { B.state = 'cine'; const k = ease(seg(t, 29.7, 32.6)); B.x = 0; B.z = -6.0; B.y = lerp(-2.2, 0.45, k); B.scale = lerp(0.25, 1, k); B.yaw = 0; B.glow = t > 30.8 ? 1 : 0.3; B.lean = 0; B.anim = 'rise'; }
    else if (t < 34.6) { const k = seg(t, 34.0, 34.6); B.z = lerp(-6.0, -4.0, k * k); B.y = lerp(0.45, 0.25, k); B.lean = 0.6; B.anim = 'lunge'; }
    else { const k = seg(t, 34.6, 38); B.z = lerp(-4.0, -3.6, k); B.y = 0.4; B.lean = lerp(0.6, 0, k); B.anim = 'idle'; B.glow = 0.5; }
    // cameras
    const s = (x, y, z, lx, ly, lz) => { camPos.set(x, y, z); camLook.set(lx, ly, lz); };
    if (t < 9) { const k = seg(t, 3.3, 9); s(lerp(-5, -2.2, k), 1.6, -10.4, lerp(-12, 6, k), 2.4, -30); }
    else if (t < 16) { s(1.25, 1.0, P.z - 3.5, 0, 1.55, P.z); }
    else if (t < 20) { const k = seg(t, 16, 20); s(lerp(9, 7.6, k), lerp(4.4, 3.6, k), lerp(3, -0.5, k), 0, 1.1, lerp(1, -4, k)); }
    else if (t < 24) { const k = seg(t, 20, 24); s(lerp(2.1, 1.6, k), 1.75, lerp(-5.15, -4.95, k), 0, 1.55, -3.4); }
    else if (t < 26 || (t >= 27.4 && t < 29.2)) { s(-2.2, 1.25, -3.9, W.suitcase.position.x * 0.6, 0.85, W.suitcase.position.z); }
    else if (t < 27.4) { s(13.2, 3.3, 0.9, 19.4, 4.2, 0); }
    else if (t < 34) { const k = seg(t, 29.2, 34); s(0.75, 0.55, lerp(-0.4, -1.1, k), 0, lerp(1.6, 2.9, k), -6); }
    else if (t < 35.6) { s(6, 1.7, -1.2, 0, 1.2, -1.2); }
    else { const a = lerp(0.3, 1.5, ease(seg(t, 35.6, 43))); s(Math.sin(a) * 4, 1.5, P.z + Math.cos(a) * -4 + 0.0, 0, 1.25, P.z - 0.6); }
    // golden chains manifest
    if (t > 38.2) {
      const k = ease(seg(t, 38.2, 39.6));
      for (const [ch, side] of [[chainR, 1], [chainL, -1]]) {
        const hand = (side > 0 ? jFight.handR : jFight.handL)(v3);
        const a = t * 3 + (side > 0 ? 0 : Math.PI);
        const end = v3b.set(P.x + Math.cos(a) * 1.1 * k, 0.4 + k * 1.6 + Math.sin(t * 2 + side) * 0.3, P.z + Math.sin(a) * 1.1 * k);
        ch.bezier(hand, v3b.clone().lerp(hand, 0.5).add(new THREE.Vector3(0, 0.6, 0)), end, k);
      }
      if (Math.random() < 0.4) FX.spark(P.x + rnd(-0.6, 0.6), rnd(0.6, 2), P.z + rnd(-0.6, 0.6), 0xffc34a);
    }
  }
  function skipCut() { if (mode !== 'cut') return; $('g-title').classList.remove('on'); $('g-name').classList.remove('on'); phone(false); unsay(); beginFight(false); }

  /* ================= FIGHT ================= */
  function beginFight(fromCut) {
    mode = 'fight'; root.classList.remove('cine'); root.classList.add('play');
    W.lights('flicker'); W.board('delayed'); W.lid = 1; W.suitcase.visible = true;
    W.plane.position.x = 60; W.doorK = 0; W.flicker = 0; unsay(); phone(false);
    { const sp = carouselPoint(0.662); W.suitcase.position.set(sp[0], 0.86, sp[1]); }
    Object.assign(P, {x: 0, z: 1.4, yaw: Math.PI, state: 'move', t: 0, model: 'fight', cine: null});
    Object.assign(B, {x: 0, z: -3.6, y: 0.4, scale: 1, state: 'idle', t: 0, think: fromCut ? 1.4 : 1.0, lean: 0, anim: 'idle', glow: 0.5});
    camYaw = Math.PI; camPitch = 0.2; P.lock = true;
    $('g-boss').classList.add('on');
    A.fightMusic(true);
    tip('<kbd>WASD</kbd> move · <kbd>Mouse</kbd> camera (click) · <kbd>Left click</kbd> chain · <kbd>Right click</kbd> heavy · <kbd>Space</kbd> roll (then click to dash-strike) · <kbd>Q</kbd> lock on · <kbd>E</kbd> coffee · <kbd>F</kbd> phone flash', 11);
    save({reached: true});
  }
  function resetFight() {
    for (const s of shots) s.mesh.visible = false; shots.length = 0;
    for (const r of rings) r.mesh.visible = false; rings.length = 0;
    Object.assign(P, {hp: TUNE.hp, hpLag: TUNE.hp, st: TUNE.st, stWait: 0, coffee: TUNE.coffee, flashCd: 0, queue: null});
    Object.assign(B, {hp: TUNE.boss.hp, hpLag: TUNE.boss.hp, phase: 1, poise: 0, stunImmune: 0, dmgShow: 0, dmgT: 0, wailCd: 0});
    spirit.root.visible = true; spirit.setOpacity(1);
    $('g-end').classList.remove('on', 'win'); slowmo = 1; intent.length = 0;
    A.fightMusic(false); beginFight(false);
  }

  const stUse = c => { P.st = Math.max(0, P.st - c); P.stWait = TUNE.stDelay; };
  const take = a => { for (let i = 0; i < intent.length; i++) if (intent[i][0] === a && time - intent[i][1] < 0.3) { intent.splice(i, 1); return true; } return false; };
  const peek = () => { while (intent.length && time - intent[0][1] > 0.3) intent.shift(); return intent.length ? intent[0][0] : null; };
  const facingTo = (x, z) => Math.atan2(x - P.x, z - P.z);

  const ATK = ['light', 'light2', 'light3', 'dash', 'heavy'];
  const NEXT = {light: 'light2', light2: 'light3', light3: 'light', dash: 'light2', heavy: 'light'};
  function startAction(a, mv) {
    const l = Math.hypot(mv[0], mv[1]);
    if (a === 'roll' && P.st > 0) { stUse(TUNE.roll.cost); P.state = 'roll'; P.t = 0; P.dashQ = false;
      P.rollDir = l > 0.2 ? [mv[0] / l, mv[1] / l] : [Math.sin(P.yaw), Math.cos(P.yaw)];
      P.yaw = Math.atan2(P.rollDir[0], P.rollDir[1]); A.roll(); return true; }
    if (ATK.includes(a) && P.st > 0) {
      stUse(TUNE[a].cost); P.state = a; P.t = 0; P.hit = false; P.slam = false;
      if (P.lock) P.yaw = facingTo(B.x, B.z); else if (l > 0.2) P.yaw = Math.atan2(mv[0], mv[1]);
      if (a === 'heavy') A.chargeUp(); else A.whoosh({light: 1, light2: 1.15, light3: 0.8, dash: 1.4}[a]);
      if (a === 'dash' || a === 'light3') { fovKick = Math.max(fovKick, 7); if (a === 'light3') A.chains(); }
      return true; }
    if (a === 'heal') { if (P.coffee <= 0) { A.empty(); return false; } P.coffee--; P.state = 'heal'; P.t = 0; P.healDone = false; A.canOpen();
      if (!said.heal) { said.heal = 1; setTimeout(() => say('Ryōmen Sukuna · rear face', 'Canned coffee. The elixir of the civil service.', 2.6, true), 600); } return true; }
    if (a === 'flash') { if (P.flashCd > 0) { A.empty(); return false; } if (P.st <= 0) return false; stUse(TUNE.flash.cost); P.state = 'flash'; P.t = 0; P.fired = false; return true; }
    return false;
  }
  function perfectDodge() {
    P.perfCd = 1.4; P.st = Math.min(TUNE.st, P.st + 20); ghosts.burst(3); goldA = 0.45; fovKick = Math.max(fovKick, -6);
    slowmo = 0.35; setTimeout(() => { if (slowmo === 0.35) slowmo = 1; }, 420);
    pop('見切り', 'Perfect dodge'); A.perfect(); FX.burst(P.x, 1.2, P.z, 22, 0xffd060, 3);
  }
  function hurtPlayer(dmg, fromX, fromZ, heavy) {
    if (P.state === 'dead' || mode !== 'fight') return false;
    if (P.state === 'roll' && P.t > TUNE.roll.i0 && P.t < TUNE.roll.i1) { A.dodge(); if (P.perfCd <= 0) perfectDodge(); return false; }
    P.hp = Math.max(0, P.hp - dmg); hurtA = 1; shake = Math.max(shake, heavy ? 0.9 : 0.55); hitstop = 0.07; A.hurt();
    const dx = P.x - fromX, dz = P.z - fromZ, l = Math.hypot(dx, dz) || 1; P.hurtDir = [dx / l, dz / l];
    FX.burst(P.x, 1.3, P.z, 12, 0xff2020, 3);
    if (P.hp <= 0) { P.state = 'dead'; P.t = 0; die(); return true; }
    P.state = heavy ? 'down' : 'hurt'; P.t = 0; return true;
  }

  function updatePlayer(dt) {
    const T = TUNE;
    P.flashCd = Math.max(0, P.flashCd - dt); P.perfCd = Math.max(0, P.perfCd - dt);
    if (P.stWait > 0) P.stWait -= dt; else P.st = Math.min(T.st, P.st + T.stRegen * dt * (P.state === 'heal' ? 0.5 : 1));
    P.hpLag = P.hpLag > P.hp ? Math.max(P.hp, P.hpLag - 22 * dt) : P.hp;
    // input to world move vector (camera relative)
    let ix = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0), iz = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0);
    const pad = pollPad(); ix += touchMove[0] + pad[0]; iz += touchMove[1] + pad[1];
    if (keys.has('arrowleft')) camYaw += 2.4 * dt; if (keys.has('arrowright')) camYaw -= 2.4 * dt;
    if (keys.has('arrowup')) camPitch = clamp(camPitch - 1.2 * dt, -0.15, 0.95); if (keys.has('arrowdown')) camPitch = clamp(camPitch + 1.2 * dt, -0.15, 0.95);
    const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    const mv = [fx * iz - fz * ix, fz * iz + fx * ix];  // right vector = (-fz, fx)
    const mvl = Math.hypot(mv[0], mv[1]);
    P.localMove = [mv[0] * Math.cos(P.yaw) - mv[1] * Math.sin(P.yaw), mv[0] * Math.sin(P.yaw) + mv[1] * Math.cos(P.yaw)];
    if (take('lock')) { P.lock = !P.lock && B.state !== 'dying' && B.state !== 'gone'; A.tick(); }
    if (B.state === 'dying' || B.state === 'gone') P.lock = false;
    P.t += dt; P.speed = 0;
    const st = P.state;
    if (st === 'move') {
      const a = peek(); if (a && a !== 'lock') { intent.shift(); if (startAction(a, mv)) return; }
      const sp = (P.lock ? T.lockWalk : T.walk) * Math.min(1, mvl);
      P.x += mv[0] * sp * dt; P.z += mv[1] * sp * dt; P.speed = sp;
      if (P.lock) P.yaw = dampA(P.yaw, facingTo(B.x, B.z), 12, dt);
      else if (mvl > 0.1) P.yaw = dampA(P.yaw, Math.atan2(mv[0], mv[1]), 12, dt);
    } else if (st === 'roll') {
      const k = P.t / T.roll.dur, v = T.roll.dist / T.roll.dur * 1.7 * Math.max(0, 1 - k) ** 0.7;
      P.x += P.rollDir[0] * v * dt; P.z += P.rollDir[1] * v * dt;
      if (peek() === 'light' && P.t > 0.2) { intent.shift(); P.dashQ = true; }
      if (P.t >= T.roll.dur) { P.state = 'move'; if (P.dashQ) { P.dashQ = false; startAction('dash', mv); } }
    } else if (ATK.includes(st)) {
      const C = T[st], dB = Math.hypot(B.x - P.x, B.z - P.z), near = B.state !== 'hidden' && B.state !== 'gone' && dB < 1.7;
      const fwd = v => { if (!near) { P.x += Math.sin(P.yaw) * v * dt; P.z += Math.cos(P.yaw) * v * dt; } };
      if (st === 'heavy') { if (P.t < 0.3 && P.lock) P.yaw = dampA(P.yaw, facingTo(B.x, B.z), 10, dt); if (P.t > 0.14 && P.t < 0.58) fwd(5.0); }
      else if (st === 'dash') { if (P.t >= C.a0 && P.t < C.a1) fwd(C.dist / (C.a1 - C.a0)); else if (P.t < C.a0) fwd(2); }
      else if (st === 'light3') { if (P.t > C.a0 * 0.5 && P.t < C.a1) fwd(1.6); }
      else if (P.t < C.a0) { fwd(1.6); if (P.lock) P.yaw = dampA(P.yaw, facingTo(B.x, B.z), 10, dt); }
      if (!P.hit && P.t >= C.a0 && P.t <= C.a1) tryHitBoss(C, st);
      if (st === 'heavy' && P.t >= 0.58 && !P.slam) { P.slam = true; slamFX(); }
      if (P.t > C.a1 + 0.08) {
        const a = peek();
        if (a === 'light') { intent.shift(); startAction(NEXT[st], mv); return; }
        if (a === 'roll' || a === 'heavy') { intent.shift(); if (startAction(a, mv)) return; }
      }
      if (P.t >= C.dur) P.state = 'move';
    } else if (st === 'heal') {
      const sp = 1.3 * Math.min(1, mvl); P.x += mv[0] * sp * dt; P.z += mv[1] * sp * dt; P.speed = sp;
      if (!P.healDone && P.t >= T.heal.at) { P.healDone = true; P.hp = Math.min(T.hp, P.hp + T.heal.amt); A.heal(); FX.burst(P.x, 1.4, P.z, 16, 0xffc35a, 1.5); }
      if (P.t >= T.heal.dur) P.state = 'move';
    } else if (st === 'flash') {
      if (P.lock) P.yaw = dampA(P.yaw, facingTo(B.x, B.z), 14, dt);
      if (!P.fired && P.t >= T.flash.at) { P.fired = true; P.flashCd = T.flash.cd; doFlash(); }
      if (P.t >= T.flash.dur) P.state = 'move';
    } else if (st === 'hurt') {
      const v = 3.5 * Math.max(0, 1 - P.t / 0.3); P.x += P.hurtDir[0] * v * dt; P.z += P.hurtDir[1] * v * dt;
      if (P.t >= 0.42) P.state = 'move';
    } else if (st === 'down') {
      const v = 7 * Math.max(0, 1 - P.t / 0.45); P.x += P.hurtDir[0] * v * dt; P.z += P.hurtDir[1] * v * dt;
      if (P.t >= 1.15) { P.state = 'move'; }
    }
    P.air = P.state === 'heavy' ? heavyAir(P.t) : 0;
    // footsteps
    if (P.speed > 0.5) { P.stepT -= dt * P.speed; if (P.stepT <= 0) { P.stepT = 0.62; A.step(); } }
  }

  function tryHitBoss(C, st) {
    if (!['idle', 'swipe', 'lunge', 'barrage', 'wail', 'stagger', 'stun', 'recover'].includes(B.state)) return;
    const dx = B.x - P.x, dz = B.z - P.z, d = Math.hypot(dx, dz);
    if (d > C.reach + 0.9) return;
    const ang = Math.abs(wrap(Math.atan2(dx, dz) - P.yaw));
    if (ang > C.arc && d > 1.3) return;
    P.hit = true;
    const crit = B.state === 'stagger' || B.state === 'stun';
    const dmg = Math.round(C.dmg * (crit ? 1.5 : 1) * rnd(0.95, 1.05));
    B.hp = Math.max(0, B.hp - dmg); B.dmgShow += dmg; B.dmgT = 2.4; B.flash = 1;
    hitstop = st === 'heavy' || st === 'light3' ? 0.11 : 0.06; shake = Math.max(shake, st === 'heavy' ? 0.55 : st === 'light3' || st === 'dash' ? 0.4 : 0.25);
    if (st === 'light3' || st === 'heavy') ghosts.spawn(0xfff0b0);
    A.hit(st === 'heavy', crit);
    FX.burst(B.x - dx / d * 0.7, 1.6 + B.y, B.z - dz / d * 0.7, st === 'heavy' || st === 'light3' ? 28 : 14, 0xffc34a, st === 'heavy' ? 5 : 3);
    FX.burst(B.x, 1.8 + B.y, B.z, 8, 0xff2a2a, 2);
    if (B.state !== 'stagger' && B.state !== 'stun' && B.state !== 'transition') {
      B.poise += C.poise;
      if (B.poise >= (B.phase === 1 ? TUNE.boss.poise1 : TUNE.boss.poise2)) { B.poise = 0; setBoss('stagger'); A.stagger(); }
    }
    if (B.hp <= 0) { setBoss('dying'); return; }
    if (B.phase === 1 && B.hp <= TUNE.boss.hp * 0.5) setBoss('transition');
  }
  function slamFX() {
    const x = P.x + Math.sin(P.yaw) * 2.2, z = P.z + Math.cos(P.yaw) * 2.2; fovKick = Math.max(fovKick, 6); ghosts.burst(2);
    ringFX(x, z, 0xffc34a, 4.5, 0.45, false); FX.burst(x, 0.2, z, 26, 0xffc34a, 6); A.slam(); shake = Math.max(shake, 0.35);
  }
  function doFlash() {
    flashA = 0.85; A.flash(); W.flashLight.position.set(P.x + Math.sin(P.yaw) * 0.6, 1.5, P.z + Math.cos(P.yaw) * 0.6); W.flashLight.intensity = 60;
    const dx = B.x - P.x, dz = B.z - P.z, d = Math.hypot(dx, dz);
    const ang = Math.abs(wrap(Math.atan2(dx, dz) - P.yaw));
    if (d < TUNE.flash.range && ang < TUNE.flash.arc && ['idle', 'swipe', 'lunge', 'barrage', 'wail', 'recover'].includes(B.state)) {
      if (B.stunImmune > 0) { say('Ryōmen Sukuna · front face', 'It has seen that trick already.', 2, true); return; }
      setBoss('stun'); B.stunImmune = 9; A.shriek();
      if (!said.flash) { said.flash = 1; say('Josiah Richards', 'Doesn\'t like the camera. Noted.', 2.2); }
    }
  }

  /* ---------------- boss AI ---------------- */
  function setBoss(s) {
    B.state = s; B.t = 0;
    if (s === 'swipe') { B.hit = false; A.bossWind(); }
    if (s === 'lunge') { B.hit = false; A.bossWind(); }
    if (s === 'barrage') { B.thrown = 0; A.bossWind(); }
    if (s === 'wail') { B.hit = false; A.bossWind(); }
    if (s === 'transition') { A.scream(); W.lights('red'); W.board('sukuna'); shake = 1; B.phase = 2; B.poise = 0;
      ringFX(B.x, B.z, 0xff2a2a, 14, 1.1, true, 14);
      setTimeout(() => say('Ryōmen Sukuna · front face', 'Oh, now it remembers why it waited.', 2.6, true), 900);
      setTimeout(() => say('Ryōmen Sukuna · rear face', 'Do try to keep up, Richards.', 2.4, true), 3700); A.fightMusic(true, 2); }
    if (s === 'dying') { A.scream(); A.victoryTone(); slowmo = 0.35; setTimeout(() => slowmo = 1, 1400); P.lock = false; for (const sh of shots) sh.life = 0; }
  }
  function updateBoss(dt) {
    const T = TUNE;
    B.t += dt; B.stunImmune = Math.max(0, B.stunImmune - dt); B.wailCd = Math.max(0, B.wailCd - dt);
    B.hpLag = B.hpLag > B.hp ? Math.max(B.hp, B.hpLag - 160 * dt * (B.dmgT < 1.6 ? 1 : 0)) : B.hp;
    if (B.dmgT > 0) { B.dmgT -= dt; if (B.dmgT <= 0) B.dmgShow = 0; }
    B.flash = Math.max(0, B.flash - dt * 6);
    const p2 = B.phase === 2, sm = p2 ? 1.25 : 1, wm = p2 ? 0.8 : 1;
    const dx = P.x - B.x, dz = P.z - B.z, d = Math.hypot(dx, dz), toP = Math.atan2(dx, dz);
    const face = (rate) => { B.yaw = dampA(B.yaw, toP, rate, dt); };
    const alive = P.state !== 'dead';
    B.anim = B.state; B.lean = damp(B.lean, 0, 4, dt);
    B.y = damp(B.y, 0.4 + Math.sin(time * 1.7) * 0.12 + (B.state === 'wail' ? 1.1 * ease(seg(B.t, 0, 1.0 * wm)) : 0), 5, dt);
    switch (B.state) {
      case 'idle': {
        face(3.2); B.glow = damp(B.glow, 0.5, 3, dt);
        if (!alive) { B.x -= dx / (d || 1) * 0.8 * dt; break; }
        const want = B.wantDist, sp = 2.3 * sm;
        if (d > want + 0.4) { B.x += dx / d * sp * dt; B.z += dz / d * sp * dt; }
        else if (d < want - 0.8) { B.x -= dx / d * 1.2 * dt; B.z -= dz / d * 1.2 * dt; }
        // circle a little, menacingly
        B.x += -dz / (d || 1) * 0.6 * dt * Math.sin(time * 0.6); B.z += dx / (d || 1) * 0.6 * dt * Math.sin(time * 0.6);
        B.think -= dt;
        if (B.think <= 0) {
          const r = Math.random();
          if (p2 && B.wailCd <= 0 && r < 0.25) { setBoss('wail'); B.wailCd = 9; }
          else if (d < 4.0) { B.combo = p2 ? (Math.random() < 0.5 ? 3 : 2) : (Math.random() < 0.55 ? 2 : 1); setBoss('swipe'); }
          else if (d < 11 && r < 0.55) setBoss('lunge');
          else if (d > 5) setBoss('barrage');
          else setBoss('lunge');
        }
        break; }
      case 'swipe': {
        const w = 0.72 * wm, act = 0.22;
        if (B.t < w) { face(5); B.glow = damp(B.glow, 1, 8, dt); B.x += dx / (d || 1) * 1.2 * dt; B.z += dz / (d || 1) * 1.2 * dt; }
        else if (B.t < w + act) {
          B.x += Math.sin(B.yaw) * 3.5 * dt; B.z += Math.cos(B.yaw) * 3.5 * dt;
          if (B.t - dt < w) A.claw();
          if (!B.hit && d < 4.1) { const ang = Math.abs(wrap(toP - B.yaw)); if (ang < 1.35) { B.hit = true; hurtPlayer(p2 ? 25 : 22, B.x, B.z, false); } }
        } else if (B.t > w + act + (B.combo > 1 ? 0.1 : 0.85)) {
          B.combo--; if (B.combo > 0) { B.t = 0.3 * wm; B.hit = false; B.swipeSide = -(B.swipeSide || 1); } else { B.think = rnd(0.5, 1.1) * wm; setBoss('idle'); }
        }
        break; }
      case 'lunge': {
        const w = 0.95 * wm;
        if (B.t < w) { face(4); B.glow = damp(B.glow, 1, 8, dt); B.lean = damp(B.lean, -0.35, 6, dt); B.x -= dx / (d || 1) * 0.8 * dt; B.z -= dz / (d || 1) * 0.8 * dt; B.tx = Math.sin(B.yaw); B.tz = Math.cos(B.yaw); }
        else if (B.t < w + 0.5) {
          if (B.t - dt < w) A.whoosh(0.5);
          B.lean = 0.7; const v = 15 * sm; B.x += B.tx * v * dt; B.z += B.tz * v * dt;
          if (!B.hit && d < 1.6) { B.hit = true; hurtPlayer(p2 ? 32 : 28, B.x, B.z, true); }
        } else if (B.t > w + 0.5 + 1.15 * wm) { B.think = rnd(0.4, 0.9); setBoss('idle'); }
        break; }
      case 'barrage': {
        const w = 0.8 * wm, n = p2 ? 5 : 3;
        face(5); B.glow = damp(B.glow, 1, 6, dt);
        if (B.t > w && B.thrown < n && B.t > w + B.thrown * 0.3) { throwCase(); B.thrown++; }
        if (B.t > w + n * 0.3 + 0.9) { B.think = rnd(0.4, 1); setBoss('idle'); }
        break; }
      case 'wail': {
        const w = 1.05 * wm;
        B.glow = damp(B.glow, 1.2, 6, dt);
        if (B.t >= w && !B.hit) { B.hit = true; A.scream(); ringFX(B.x, B.z, 0xff2a2a, 13, 1.15, true, 26); shake = 0.6; }
        if (B.t > w + 1.4) { B.think = 0.6; setBoss('idle'); }
        break; }
      case 'stagger': B.glow = 0.2; B.lean = damp(B.lean, 0.5, 6, dt); if (B.t > 1.9) { B.think = 0.3; setBoss('idle'); } break;
      case 'stun': B.glow = 0.1; if (B.t > T.flash.stun) { B.think = 0.2; setBoss('idle'); } break;
      case 'transition': B.glow = 1.5; if (B.t > 2.4) { B.think = 0.5; setBoss('idle'); } break;
      case 'dying': {
        const k = seg(B.t, 0, 3.2); B.y = 0.4 + k * 2.5; B.scale = 1 + k * 0.4; spirit.setOpacity(1 - k); B.glow = 1.5 - k;
        if (Math.random() < 0.6) FX.spark(B.x + rnd(-1, 1), B.y + rnd(0.5, 3.5), B.z + rnd(-1, 1), 0xff3030);
        if (B.t > 3.3) { B.state = 'gone'; spirit.root.visible = false; win(); }
        break; }
    }
    // keep within the hall
    const c = collide(B.x, B.z, 0.9); B.x = c[0]; B.z = c[1];
  }
  function throwCase() {
    const m = FX.caseMesh(); if (!m) return;
    const hx = B.x + Math.sin(B.yaw) * 0.8, hz = B.z + Math.cos(B.yaw) * 0.8, hy = 2.6 + B.y;
    const lead = 0.25, tx = P.x + (P.state === 'move' ? Math.sin(P.yaw) * P.speed * lead : 0), tz = P.z + (P.state === 'move' ? Math.cos(P.yaw) * P.speed * lead : 0);
    const dx = tx - hx, dz = tz - hz, dy = 1.1 - hy, l = Math.hypot(dx, dy, dz) || 1, v = B.phase === 2 ? 15 : 12.5;
    m.visible = true; m.position.set(hx, hy, hz);
    shots.push({mesh: m, vx: dx / l * v, vy: dy / l * v, vz: dz / l * v, life: 2.4, spin: rnd(4, 9)});
    A.throwCase();
  }
  function updateShots(dt) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i]; s.life -= dt; const m = s.mesh;
      m.position.x += s.vx * dt; m.position.y += s.vy * dt; m.position.z += s.vz * dt;
      m.rotation.x += s.spin * dt; m.rotation.y += s.spin * 0.6 * dt;
      if (Math.random() < 0.5) FX.spark(m.position.x, m.position.y, m.position.z, 0xff2030);
      const d = Math.hypot(m.position.x - P.x, m.position.y - 1.2, m.position.z - P.z);
      let dead = s.life <= 0 || m.position.y < 0.1 || Math.abs(m.position.x) > ARENA.x + 1 || Math.abs(m.position.z) > ARENA.z + 1;
      if (!dead && d < 0.85) { if (hurtPlayer(B.phase === 2 ? 17 : 15, m.position.x - s.vx, m.position.z - s.vz, false) !== false || P.state !== 'roll') dead = true; }
      if (dead) { FX.burst(m.position.x, m.position.y, m.position.z, 10, 0xff3030, 3); m.visible = false; shots.splice(i, 1); }
    }
  }
  function ringFX(x, z, color, maxR, dur, harm, dmg = 0) {
    const m = FX.ringMesh(color); if (!m) return; m.visible = true; m.position.set(x, 0.06, z);
    rings.push({mesh: m, t: 0, dur, maxR, harm, dmg, hit: false, x, z});
  }
  function updateRings(dt) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.t += dt; const k = r.t / r.dur, R = r.maxR * k;
      r.mesh.scale.setScalar(Math.max(0.01, R)); r.mesh.material.opacity = 0.9 * (1 - k);
      if (r.harm && !r.hit) { const d = Math.hypot(P.x - r.x, P.z - r.z); if (Math.abs(d - R) < 0.6) { r.hit = true; hurtPlayer(r.dmg, r.x, r.z, true); } }
      if (k >= 1) { r.mesh.visible = false; rings.splice(i, 1); }
    }
  }
  function collide(x, z, rad) {
    x = clamp(x, -ARENA.x + rad, ARENA.x - rad); z = clamp(z, -ARENA.z + rad, ARENA.z - rad);
    for (const [cx, cz] of COLUMNS) { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), m = 0.65 + rad; if (d < m && d > 0) { x = cx + dx / d * m; z = cz + dz / d * m; } }
    for (const [x1, z1, x2, z2] of BOXES) { if (x > x1 - rad && x < x2 + rad && z > z1 - rad && z < z2 + rad) {
      const o = [x - (x1 - rad), (x2 + rad) - x, z - (z1 - rad), (z2 + rad) - z], mi = o.indexOf(Math.min(...o));
      if (mi === 0) x = x1 - rad; else if (mi === 1) x = x2 + rad; else if (mi === 2) z = z1 - rad; else z = z2 + rad; } }
    const px = clamp(x, CAROUSEL.x1, CAROUSEL.x2), dx = x - px, dz = z - CAROUSEL.z, d = Math.hypot(dx, dz), m = CAROUSEL.r + rad;
    if (d < m && d > 0) { x = px + dx / d * m; z = CAROUSEL.z + dz / d * m; }
    return [x, z];
  }

  /* ---------------- end states ---------------- */
  const mocks = ['A clerk, after all.', 'Sixteen centuries, and they send us paperwork.', 'Get up, Richards. It is still waiting.', 'Shall we tell the Cabinet Office, or will you?', 'Your chains rattle so politely.'];
  function die() {
    slowmo = 0.3; A.fightMusic(false); A.death(); P.lock = false;
    setTimeout(() => { slowmo = 1; }, 1500);
    setTimeout(() => endScreen(false), 1700);
  }
  function win() {
    A.fightMusic(false); W.lights('restore'); W.board('delayed');
    save({reached: true, cleared: true});
    setTimeout(() => endScreen(true), 600);
  }
  function endScreen(won) {
    mode = won ? 'win' : 'dead'; root.classList.remove('play'); $('g-boss').classList.remove('on');
    if (document.pointerLockElement) document.exitPointerLock();
    $('g-tip').classList.remove('on'); tipTimer = 0; unsay();
    const e = $('g-end'); e.classList.toggle('win', won);
    e.querySelector('.big').textContent = won ? 'Spirit Banished' : 'Fallen';
    e.querySelector('.k').textContent = won ? '怨霊退散' : '斃れる';
    e.querySelector('p').textContent = won ? 'Ryōmen Sukuna, rear face: "One down. Sendai has a great many more who wait."' : 'Ryōmen Sukuna: "' + mocks[Math.floor(Math.random() * mocks.length)] + '"';
    const acts = e.querySelector('.acts');
    acts.innerHTML = won ? '<button class="gb p" data-e="menu">Return to title</button><button class="gb" data-e="again">Fight again</button>'
      : '<button class="gb p" data-e="again">Try again</button><button class="gb" data-e="menu">Return to title</button>';
    acts.querySelectorAll('button').forEach(b => b.addEventListener('click', () => b.dataset.e === 'again' ? resetFight() : exit()));
    e.classList.add('on'); setTimeout(() => acts.querySelector('button').focus({preventScroll: true}), 1700);
  }
  function save(o) { try { const c = JSON.parse(localStorage.getItem('skg-progress') || '{}'); localStorage.setItem('skg-progress', JSON.stringify({...c, ...o})); } catch (_) {} }

  /* ================= ANIMATION ================= */
  const AP = newPose(); let lastGhost = 0;
  function animateJosiah(dt) {
    const J = jFight;
    J.holder.visible = !(mode === 'cut' && P.cine === 'hidden');
    const st = mode === 'cut' ? 'cine:' + P.cine : P.state;
    const o = newPose(); stance(o, time);
    let rate = 14, ghostEvery = 0, directHip = false, directYaw = false;
    const moving = P.speed > 0.2 && (st === 'move' || st === 'heal' || st === 'cine:walk');
    if (moving) {
      if (st === 'cine:walk') { P.phase += dt * P.speed * 3.0; walkPose(o, P.phase, P.speed / 2.4); rate = 18; }
      else { P.phase += dt * P.speed * 2.1; const amt = Math.min(1, P.speed / TUNE.walk);
        if (P.lock && st === 'move') strafePose(o, P.phase, amt, P.localMove[0], P.localMove[1]); else runPose(o, P.phase, amt); rate = 18;
        if (st === 'move' && !P.lock && P.speed > 3.6) ghostEvery = 0.14; }
    }
    switch (st) {
      case 'cine:wait': crossedPose(o, time); rate = 6; break;
      case 'cine:idle': relaxed(o, time); break;
      case 'cine:down': downPose(o, 1, 0); rate = 22; break;
      case 'cine:rise': downPose(o, 1, P.riseK || 0); rate = 30; ghostEvery = 0.05; break;
      case 'cine:ready': readyPose(o, time); break;
      case 'roll': rollPose(o, clamp(P.t / TUNE.roll.dur, 0, 1)); rate = 30; directHip = true; ghostEvery = 0.04; break;
      case 'light': case 'light2': { const C = TUNE[st]; whipPose(o, st === 'light' ? 'R' : 'L', P.t, C); rate = 30; if (P.t > C.a0 && P.t < C.a1 + 0.04) ghostEvery = 0.05; break; }
      case 'light3': spinPose(o, P.t, TUNE.light3); rate = 32; directYaw = true; if (P.t > 0.1 && P.t < TUNE.light3.a1) ghostEvery = 0.035; break;
      case 'dash': dashPose(o, P.t, TUNE.dash); rate = 34; if (P.t < TUNE.dash.a1 + 0.05) ghostEvery = 0.03; break;
      case 'heavy': heavyPose(o, P.t, TUNE.heavy); rate = 26; if (P.t > 0.14 && P.t < 0.6) ghostEvery = 0.045; break;
      case 'heal': healPose(o, P.t, TUNE.heal.dur); break;
      case 'flash': flashPose(o, P.t); rate = 30; break;
      case 'hurt': hurtPose(o, P.t); rate = 22; break;
      case 'down': { const kip = seg(P.t, 0.72, 1.12); downPose(o, Math.min(1, P.t / 0.2), kip); rate = 24; if (kip > 0 && kip < 1) ghostEvery = 0.05; break; }
      case 'dead': downPose(o, 1, 0); rate = 10; break;
    }
    if (P.lock && mode === 'fight' && st === 'move') { const hy = clamp(wrap(facingTo(B.x, B.z) - P.yaw), -0.6, 0.6); o.Head[1] += hy * 0.6; o.Neck[1] += hy * 0.4; }
    for (const n of BN) {
      const c = AP[n], g = o[n], b = J.bones[n];
      for (let i = 0; i < 3; i++) { c[i] = g[i] + wrap(c[i] - g[i]); c[i] = (directHip && n === 'Hips' && i === 0) ? g[i] : damp(c[i], g[i], rate, dt); }
      if (b) b.rotation.set(c[0], c[1], c[2]);
    }
    AP.hipY = directHip ? o.hipY : damp(AP.hipY, o.hipY, rate, dt);
    AP.yawOff = directYaw ? o.yawOff : AP.yawOff + wrap(o.yawOff - AP.yawOff) * (1 - Math.exp(-rate * dt));
    if (J.bones.Hips) J.bones.Hips.position.y = HIP0 + AP.hipY;
    J.holder.position.set(P.x, P.air || 0, P.z); J.holder.rotation.y = P.yaw + AP.yawOff;
    J.can.visible = st === 'heal'; J.phone.visible = st === 'flash';
    J.holder.updateMatrixWorld(true);
    if (ghostEvery && time - lastGhost >= ghostEvery) { lastGhost = time; ghosts.spawn(); }
  }
  function animateChains(dt) {
    if (mode === 'cut') { if (cutT < 38.2) { chainR.hide(); chainL.hide(); } trailR.update(null, dt, cam); trailL.update(null, dt, cam); return; }
    const J = jFight, V = THREE.Vector3;
    const hR = J.handR(new V()), hL = J.handL(new V());
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), sx = Math.cos(P.yaw), sz = -Math.sin(P.yaw), air = P.air || 0;
    const dangle = (ch, h, ph) => { const e = h.clone().add(new V(Math.sin(time * 2 + ph) * 0.12 + fx * 0.1, -0.55, Math.cos(time * 1.7 + ph) * 0.12 + fz * 0.1));
      ch.bezier(h, h.clone().lerp(e, 0.5).add(new V(fx * 0.12, 0, fz * 0.12)), e, 1); };
    const st = P.state; let tipR = null, tipL = null;
    if (st === 'light' || st === 'light2') {
      const C = TUNE[st], right = st === 'light', ch = right ? chainR : chainL, h = right ? hR : hL, sgn = right ? 1 : -1;
      const ext = P.t < C.a0 ? ease(P.t / C.a0) : P.t < C.a1 + 0.05 ? 1 : 1 - ease(seg(P.t, C.a1 + 0.05, C.dur));
      const a = sgn * lerp(1.15, -1.15, ease(seg(P.t, C.a0 * 0.8, C.a1)));
      const reach = C.reach * (0.35 + 0.65 * ext);
      const e = new V(P.x + (fx * Math.cos(a) + sx * Math.sin(a)) * reach, 1.1, P.z + (fz * Math.cos(a) + sz * Math.sin(a)) * reach);
      ch.bezier(h, h.clone().lerp(e, 0.5).add(new V(sx * sgn * 0.6, 0.35, sz * sgn * 0.6)), e, Math.max(0.15, ext));
      dangle(right ? chainL : chainR, right ? hL : hR, 1);
      if (P.t > C.a0 * 0.7 && P.t < C.a1 + 0.06) { if (right) tipR = e; else tipL = e; }
    } else if (st === 'light3') {
      const C = TUNE.light3, ext = P.t < C.a0 * 0.5 ? 0.3 : P.t < C.a1 + 0.05 ? 1 : 1 - ease(seg(P.t, C.a1 + 0.05, C.dur));
      const y = P.yaw + AP.yawOff, gx = Math.sin(y), gz = Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y);
      for (const [ch, h, s] of [[chainR, hR, 1], [chainL, hL, -1]]) {
        const r = 3.3 * ext, e = new V(P.x + (rx * s - gx * 0.35 * s) * r, 1.15 + air + AP.hipY, P.z + (rz * s - gz * 0.35 * s) * r);
        ch.bezier(h, h.clone().lerp(e, 0.5).add(new V(-gx * 0.6 * s, 0.2, -gz * 0.6 * s)), e, 1);
        if (P.t > C.a0 * 0.5 && P.t < C.a1 + 0.05) { if (s > 0) tipR = e; else tipL = e; }
      }
    } else if (st === 'dash') {
      const C = TUNE.dash, ext = P.t < C.a0 ? ease(P.t / C.a0) : P.t < C.a1 + 0.08 ? 1 : 1 - ease(seg(P.t, C.a1 + 0.08, C.dur));
      const e = new V(P.x + fx * 3.3 * ext, 1.1, P.z + fz * 3.3 * ext);
      chainR.bezier(hR, hR.clone().lerp(e, 0.5).add(new V(0, 0.08, 0)), e, Math.max(0.1, ext)); dangle(chainL, hL, 2);
      if (P.t < C.a1 + 0.05) tipR = e;
    } else if (st === 'heavy') {
      const up = ease(seg(P.t, 0.14, 0.4)), dn = ease(seg(P.t, 0.46, 0.6)), rec = ease(seg(P.t, 0.72, TUNE.heavy.dur));
      for (const [ch, h, s] of [[chainR, hR, 1], [chainL, hL, -1]]) {
        const e = new V(P.x + fx * lerp(-0.4, 2.4, dn) + sx * s * 0.3, lerp(lerp(1.4, 4.4, up) + air, 0.06, dn), P.z + fz * lerp(-0.4, 2.4, dn) + sz * s * 0.3);
        ch.bezier(h, h.clone().lerp(e, 0.5).add(new V(0, 1.2 * (1 - dn) + 0.3, 0)), e, 1 - rec * 0.85);
        if (P.t > 0.3 && P.t < 0.66) { if (s > 0) tipR = e; else tipL = e; }
      }
    } else { dangle(chainR, hR, 0); dangle(chainL, hL, 2); }
    trailR.update(tipR, dt, cam); trailL.update(tipL, dt, cam);
  }
  function animateSpirit(dt) {
    const S2 = spirit;
    S2.root.visible = B.state !== 'hidden' && B.state !== 'gone';
    if (!S2.root.visible) return;
    S2.root.position.set(B.x, B.y, B.z); S2.root.rotation.y = B.yaw; S2.root.scale.setScalar(B.scale);
    S2.root.rotation.x = damp(S2.root.rotation.x, B.lean + (B.state === 'stagger' ? 0.35 : 0), 8, dt);
    S2.update(time, dt, B);
    // the hall reacts: eyes, inner light
    S2.eyeMat.emissiveIntensity = 3 + B.glow * 9;
    S2.light.intensity = 6 + B.glow * 14 + (B.state === 'stun' ? 0 : 0);
    S2.robeMat.emissive.setRGB(0.24 + B.flash * 1.2, 0.01 + B.flash * 0.9, 0.03 + B.flash * 0.8);
  }

  /* ---------------- camera ---------------- */
  function updateCamera(dt) {
    if (mode !== 'cut') {
      const tgt = new THREE.Vector3(P.x, P.state === 'down' || P.state === 'dead' ? 0.9 : 1.55, P.z);
      if (P.lock && B.state !== 'hidden') {
        const want = Math.atan2(B.x - P.x, B.z - P.z); camYaw = dampA(camYaw, want, 6, dt); camPitch = damp(camPitch, 0.26, 4, dt);
      } else if (P.speed > 1 && !mouseLocked && !camTouch && !isTouch) {
        camYaw = dampA(camYaw, P.yaw, 0.8, dt);  // gentle auto-follow for keyboard players
      }
      const cp = Math.cos(camPitch), d = camDist;
      let px = tgt.x - Math.sin(camYaw) * cp * d, pz = tgt.z - Math.cos(camYaw) * cp * d, py = tgt.y + Math.sin(camPitch) * d + 0.3;
      px = clamp(px, -ARENA.x - 0.6, ARENA.x + 0.6); pz = clamp(pz, -ARENA.z - 0.6, ARENA.z + 0.6); py = clamp(py, 0.3, 6.5);
      camPos.set(px, py, pz);
      if (P.lock && B.state !== 'hidden') camLook.copy(tgt).lerp(v3.set(B.x, 1.7 + B.y, B.z), 0.35); else camLook.copy(tgt);
    }
    cam.position.copy(camPos);
    if (shake > 0) { const s = shake * shake * 0.18; cam.position.x += rnd(-s, s); cam.position.y += rnd(-s, s); cam.position.z += rnd(-s, s); shake = Math.max(0, shake - dt * 2.2); }
    cam.lookAt(camLook);
  }

  /* ---------------- HUD ---------------- */
  const els = {hp: root.querySelector('.hp .val'), hpl: root.querySelector('.hp .lag'), st: root.querySelector('.st .val'),
    bh: root.querySelector('.boss .val'), bl: root.querySelector('.boss .lag'), dmg: $('g-dmg'), cof: $('g-coffee'), cof2: $('g-coffee2'),
    fcd: $('g-flashcd'), fcd2: $('g-flashcd2'), gold: $('g-gold'), lock: $('g-lock'), hurt: $('g-hurt'), white: $('g-white')};
  function updateHUD(dt) {
    els.hp.style.transform = `scaleX(${P.hp / TUNE.hp})`; els.hpl.style.transform = `scaleX(${P.hpLag / TUNE.hp})`;
    els.st.style.transform = `scaleX(${P.st / TUNE.st})`;
    els.bh.style.transform = `scaleX(${B.hp / TUNE.boss.hp})`; els.bl.style.transform = `scaleX(${B.hpLag / TUNE.boss.hp})`;
    els.dmg.textContent = B.dmgShow ? String(B.dmgShow) : ''; els.dmg.style.opacity = B.dmgShow ? 1 : 0;
    els.cof.textContent = P.coffee; els.cof2.textContent = '×' + P.coffee;
    const f = (P.flashCd / TUNE.flash.cd * 100).toFixed(1) + '%'; els.fcd.style.height = f; els.fcd2.style.height = f;
    const showLock = P.lock && mode === 'fight' && B.state !== 'hidden';
    els.lock.classList.toggle('on', showLock);
    if (showLock) { v3.set(B.x, 2.0 + B.y, B.z).project(cam); els.lock.style.transform = `translate(${(v3.x * 0.5 + 0.5) * innerWidth}px,${(-v3.y * 0.5 + 0.5) * innerHeight}px)`; }
    hurtA = Math.max(0, hurtA - dt * 1.8); els.hurt.style.opacity = Math.max(hurtA, P.hp < 30 && mode === 'fight' ? 0.35 + Math.sin(time * 4) * 0.1 : 0);
    flashA = Math.max(0, flashA - dt * 2.2); els.white.style.opacity = flashA;
    goldA = Math.max(0, goldA - dt * 1.6); els.gold.style.opacity = goldA;
    if (popT > 0) { popT -= dt; if (popT <= 0) $('g-pop').classList.remove('on'); }
    if (subTimer > 0) { subTimer -= dt; if (subTimer <= 0) unsay(); }
    if (tipTimer > 0) { tipTimer -= dt; if (tipTimer <= 0) $('g-tip').classList.remove('on'); }
  }

  /* ================= LOOP ================= */
  const clock = new THREE.Clock();
  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    let dt = Math.min(clock.getDelta(), 0.05);
    if (paused) { renderFrame(); return; }
    if (hitstop > 0) { hitstop -= dt; dt *= 0.06; }
    dt *= slowmo;
    time += dt;
    if (mode === 'cut') { pollPad(); cutT += dt; cutUpdate(cutT, dt); }
    else if (mode === 'fight') {
      updatePlayer(dt); if (mode === 'fight') updateBoss(dt); updateShots(dt); updateRings(dt);
      const c = collide(P.x, P.z, 0.45); P.x = c[0]; P.z = c[1];
      if (B.state !== 'hidden' && B.state !== 'gone' && B.state !== 'dying') {
        const dx = P.x - B.x, dz = P.z - B.z, d = Math.hypot(dx, dz), m = 1.25;
        if (d < m && d > 0.001 && P.state !== 'roll') { const push = (m - d); P.x += dx / d * push * 0.7; P.z += dz / d * push * 0.7; B.x -= dx / d * push * 0.3; B.z -= dz / d * push * 0.3; }
      }
    } else { updateRings(dt); updateShots(dt); if (B.state === 'dying') updateBoss(dt); if (P.state === 'dead') P.t += dt; }
    W.update(time, dt);
    animateJosiah(dt); animateSpirit(dt); animateChains(dt); ghosts.update(dt);
    fovKick = damp(fovKick, 0, 5, dt); cam.fov = baseFov + fovKick; cam.updateProjectionMatrix();
    FX.update(dt, S.emb);
    W.flashLight.intensity = Math.max(0, W.flashLight.intensity - dt * 200);
    updateCamera(dt); updateHUD(dt);
    renderFrame();
  }
  function renderFrame() { if (S.glow) comp.render(); else renderer.render(scene, cam); }

  function exit() {
    running = false; A.stop();
    removeEventListener('keydown', onKey); removeEventListener('keyup', onKeyUp); removeEventListener('mousemove', onMM);
    removeEventListener('pointermove', onPM); removeEventListener('pointerup', onPU); removeEventListener('pointercancel', onPU);
    removeEventListener('resize', resize); document.removeEventListener('pointerlockchange', onPL);
    if (document.pointerLockElement) document.exitPointerLock();
    renderer.dispose(); root.remove(); style.remove();
    if (opts.onExit) opts.onExit();
  }

  // test hooks
  window.__skg = {P, B, get mode() { return mode; }, skip: skipCut, push, exit, hurt: (d) => hurtPlayer(d, B.x, B.z, false), setT: t => { cutT = t; }, tune: TUNE, togglePause};

  if (opts.skipIntro) beginFight(false); else { root.classList.add('cine'); }
  A.resume();
  requestAnimationFrame(loop);
  return {exit};
}

/* ================================================================== */
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }

function carouselPoint(u) {
  // stadium-shaped belt: two straights (z = -7 ± 1.25) joined by semicircles
  const L = CAROUSEL.x2 - CAROUSEL.x1, r = 1.25, per = 2 * L + TAU * r; let s = ((u % 1) + 1) % 1 * per;
  if (s < L) return [CAROUSEL.x2 - s, CAROUSEL.z - r, Math.PI / 2];
  s -= L; if (s < Math.PI * r) { const a = s / r; return [CAROUSEL.x1 - Math.sin(a) * r, CAROUSEL.z - Math.cos(a) * r, Math.PI / 2 + a]; }
  s -= Math.PI * r; if (s < L) return [CAROUSEL.x1 + s, CAROUSEL.z + r, -Math.PI / 2];
  s -= L; const a = s / r; return [CAROUSEL.x2 + Math.sin(a) * r, CAROUSEL.z + Math.cos(a) * r, -Math.PI / 2 + a];
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = {g, c}; return t;
}

/* ---------------- Josiah model ---------------- */
function makeJosiah(model) {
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
function makeGhosts(scene, J, n) {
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
class Trail {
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
class ChainFX {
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

/* ---------------- particles, rings, thrown luggage ---------------- */
function buildFX(scene) {
  const N = 500, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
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
  // ambient embers
  let emberT = 0;
  const ringPool = [];
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false}));
    m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); ringPool.push(m); }
  const casePool = [];
  const caseMat = new THREE.MeshStandardMaterial({color: 0x2a0508, emissive: 0xff1a2a, emissiveIntensity: 1.4, transparent: true, opacity: 0.85, roughness: 0.6});
  for (let i = 0; i < 8; i++) { const m = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.22), caseMat); const h = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.04), caseMat); h.position.y = 0.23; m.add(b, h); m.visible = false; scene.add(m); casePool.push(m); }
  return {
    spark, burst,
    ringMesh(color) { const m = ringPool.find(r => !r.visible); if (m) { m.material.color.set(color); m.material.opacity = 0.9; } return m; },
    caseMesh() { return casePool.find(m => !m.visible); },
    update(dt, embers) {
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue; life[i] -= dt;
        vel[i * 3 + 1] -= 2.2 * dt * 0.3;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        const f = Math.max(0, Math.min(1, life[i] * 1.5)); col[i * 3] *= 0.985 + 0.015 * f; col[i * 3 + 1] *= 0.97; col[i * 3 + 2] *= 0.97;
        if (life[i] <= 0) pos[i * 3 + 1] = -99;
      }
      if (embers) { emberT -= dt; if (emberT <= 0) { emberT = 0.06; spark(rnd(-16, 16), rnd(0, 1), rnd(-10, 10), 0x8a1010, 0.25); } }
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    }
  };
}

/* ---------------- the spirit ---------------- */
function buildSpirit(scene) {
  const root = new THREE.Group(); scene.add(root); root.visible = false;
  const robeMat = new THREE.MeshStandardMaterial({color: 0x0d0305, emissive: 0x3a0208, roughness: 0.95, side: THREE.DoubleSide, transparent: true, opacity: 0.96});
  const robeG = new THREE.ConeGeometry(1.05, 3.1, 28, 12, true); robeG.translate(0, 1.55, 0);
  const base = robeG.attributes.position.array.slice();
  const robe = new THREE.Mesh(robeG, robeMat); robe.castShadow = true; root.add(robe);
  // tattered hem strips
  const tatters = [];
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.28, rnd(0.6, 1.2)), robeMat); m.position.set(Math.sin(a) * 1.0, -0.2, Math.cos(a) * 1.0); m.rotation.y = a; root.add(m); tatters.push(m); }
  // mask (hannya-like, horned, white)
  const maskG = new THREE.Group(); maskG.position.set(0, 3.45, 0.05); root.add(maskG);
  const white = new THREE.MeshStandardMaterial({color: 0xe9e0d0, roughness: 0.45});
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.42, 28, 20), white); face.scale.set(1, 1.18, 0.72); maskG.add(face);
  const hornM = new THREE.MeshStandardMaterial({color: 0xcbb37a, metalness: 0.4, roughness: 0.4});
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.55, 12), hornM); h.position.set(0.22 * s, 0.48, 0.05); h.rotation.z = -0.5 * s; h.rotation.x = -0.25; maskG.add(h); }
  const eyeMat = new THREE.MeshStandardMaterial({color: 0x330000, emissive: 0xff1428, emissiveIntensity: 5});
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8), eyeMat); e.scale.set(1.4, 0.7, 0.5); e.position.set(0.15 * s, 0.08, 0.27); maskG.add(e);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.05), new THREE.MeshStandardMaterial({color: 0x1a0a0a})); brow.position.set(0.15 * s, 0.19, 0.29); brow.rotation.z = 0.45 * s; maskG.add(brow);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.06), new THREE.MeshStandardMaterial({color: 0x120000, emissive: 0x550008})); mouth.position.set(0, -0.2, 0.28); maskG.add(mouth);
  for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.07, 6), white); t.position.set(-0.13 + i * 0.052, -0.17, 0.3); t.rotation.z = Math.PI; maskG.add(t); }
  // hair
  const hairM = new THREE.MeshStandardMaterial({color: 0x050505, roughness: 1, side: THREE.DoubleSide});
  const hair = [];
  for (let i = 0; i < 16; i++) { const a = (i / 15 - 0.5) * 2.6 + Math.PI; const h = new THREE.Mesh(new THREE.PlaneGeometry(0.07, rnd(1.4, 2.2)), hairM);
    h.geometry.translate(0, -h.geometry.parameters.height / 2, 0); h.position.set(Math.sin(a) * 0.4, 3.75, Math.cos(a) * 0.3); h.rotation.y = a; root.add(h); hair.push(h); }
  // long arms with claws
  const armM = new THREE.MeshStandardMaterial({color: 0x1a0608, emissive: 0x200004, roughness: 0.8});
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(0.82 * s, 2.85, 0); root.add(sh);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 2.1, 10), armM); up.position.y = -1.05; up.castShadow = true; sh.add(up);
    const hand = new THREE.Group(); hand.position.y = -2.15; sh.add(hand);
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.42, 6), white); c.position.set((i - 1.5) * 0.05, -0.2, 0.05); c.rotation.x = 0.35; hand.add(c); }
    arms.push(sh);
  }
  const light = new THREE.PointLight(0xff1a2a, 10, 9, 1.6); light.position.set(0, 2.4, 0.6); root.add(light);
  const update = (t, dt, B) => {
    const p = robeG.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const y = base[i + 1], k = 1 - y / 3.1;
      p[i] = base[i] * (1 + 0.12 * k) + Math.sin(t * 2.3 + y * 2.1 + base[i + 2] * 3) * 0.13 * k;
      p[i + 2] = base[i + 2] * (1 + 0.12 * k) + Math.cos(t * 1.9 + y * 1.7 + base[i] * 3) * 0.13 * k;
    }
    robeG.attributes.position.needsUpdate = true;
    tatters.forEach((m, i) => { m.rotation.x = Math.sin(t * 3 + i) * 0.35; });
    hair.forEach((h, i) => { h.rotation.x = -0.15 + Math.sin(t * 1.6 + i * 0.7) * 0.12; });
    // arm poses by state
    const [L, R] = arms, st = B.anim || B.state, bt = B.t || 0, wm = B.phase === 2 ? 0.8 : 1;
    let lx = -0.15 + Math.sin(t * 1.3) * 0.1, rx = -0.15 + Math.sin(t * 1.3 + 1) * 0.1, lz = -0.25, rz = 0.25, mx = 0, my = 0;
    if (st === 'swipe') {
      const w = 0.72 * wm, side = (B.swipeSide || 1); const k = bt < w ? ease(bt / w) : 1 - ease(seg(bt, w, w + 0.22));
      const arm = side > 0 ? 'R' : 'L';
      if (arm === 'R') { rx = lerp(-0.2, -2.7, k); rz = lerp(0.25, 1.1, k) - (bt > w ? 1.4 * seg(bt, w, w + 0.22) : 0); } else { lx = lerp(-0.2, -2.7, k); lz = lerp(-0.25, -1.1, k) + (bt > w ? 1.4 * seg(bt, w, w + 0.22) : 0); }
    } else if (st === 'lunge') { lx = rx = 0.9; lz = -0.6; rz = 0.6; }
    else if (st === 'barrage') { const k = Math.sin(bt * 10.5) * 0.5 + 0.5; rx = lerp(0.6, -1.9, k); lx = -1.2; }
    else if (st === 'wail' || st === 'transition' || st === 'rise') { lz = -1.5; rz = 1.5; lx = rx = -0.4; mx = -0.45; }
    else if (st === 'stun') { lx = rx = -2.3; lz = 0.5; rz = -0.5; my = Math.sin(t * 30) * 0.08; }
    else if (st === 'stagger') { lx = rx = 0.2; lz = -0.05; rz = 0.05; mx = 0.5; }
    else if (st === 'dying') { lz = -2.2; rz = 2.2; mx = -0.7; }
    L.rotation.x = damp(L.rotation.x, lx, 12, dt); L.rotation.z = damp(L.rotation.z, lz, 12, dt);
    R.rotation.x = damp(R.rotation.x, rx, 12, dt); R.rotation.z = damp(R.rotation.z, rz, 12, dt);
    maskG.rotation.x = damp(maskG.rotation.x, mx, 8, dt); maskG.rotation.y = my;
  };
  const setOpacity = o => { robeMat.opacity = 0.96 * o; [white, hornM, armM, hairM, eyeMat].forEach(m => { const tr = o < 1; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = o; }); };
  return {root, update, eyeMat, robeMat, light, setOpacity};
}

/* ---------------- the arrivals hall ---------------- */
function buildAirport(scene) {
  const W = {flicker: 0, mode: 'normal', lid: 0, doorK: 0};
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({color: c, roughness: 0.8, ...o});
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
  const rainTex = canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const x = Math.random() * w, y = Math.random() * h, l = 6 + Math.random() * 22; g.strokeStyle = `rgba(200,215,255,${0.08 + Math.random() * 0.25})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1, y + l); g.stroke(); } });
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
  const vend = canvasTex(256, 512, (g) => {
    g.fillStyle = '#e8edf2'; g.fillRect(0, 0, 256, 512); g.fillStyle = '#0d1b33'; g.fillRect(14, 14, 228, 300);
    const cols = ['#6b3a1e', '#e0b04e', '#2e7bd8', '#d23b2b', '#2b9a5a', '#f2f2f2'];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { g.fillStyle = cols[(r * 2 + c) % 6]; g.fillRect(24 + c * 37, 30 + r * 96, 24, 52); g.fillStyle = '#fff'; g.fillRect(22 + c * 37, 88 + r * 96, 30, 14);
      g.fillStyle = r === 0 ? '#d81e2a' : '#1e6ad8'; g.fillRect(22 + c * 37, 104 + r * 96, 30, 6); g.fillStyle = '#111'; g.font = '10px sans-serif'; g.fillText(r === 2 ? '160' : '130', 26 + c * 37, 99 + r * 96); }
    g.fillStyle = '#d81e2a'; g.font = '700 20px "Zen Kaku Gothic New", sans-serif'; g.fillText('あったか〜い', 20, 340);
    g.fillStyle = '#1e6ad8'; g.fillText('つめた〜い', 140, 340); g.fillStyle = '#222'; g.fillRect(30, 420, 196, 50);
  });
  for (const z of [-2, 0.2]) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.85, 1.0), [std(0xdfe4ea), std(0xdfe4ea), std(0xdfe4ea), std(0xdfe4ea), new THREE.MeshStandardMaterial({map: vend, emissive: 0xffffff, emissiveMap: vend, emissiveIntensity: 0.7}), std(0xdfe4ea)]);
    v.rotation.y = Math.PI / 2; v.position.set(-19.5, 0.93, z); v.castShadow = true; scene.add(v); }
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

/* ---------------- sound: everything synthesised ---------------- */
function makeAudio(shared, S) {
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
    ambient(on) {
      if (!ac || amb || !on) return;
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0.05; s.connect(f); f.connect(g); g.connect(out); s.start();
      const h = ac.createOscillator(), hg = ac.createGain(); h.frequency.value = 50; hg.gain.value = 0.02; h.connect(hg); hg.connect(out); h.start();
      amb = [s, h];
    },
    fightMusic(on, phase = 1) {
      if (!ac) return;
      if (music) { const m = music; music = null; m.g.gain.setTargetAtTime(0.0001, now(), 0.4); setTimeout(() => m.nodes.forEach(n => { try { n.stop(); } catch (_) {} }), 1500); }
      if (!on) return;
      const g = ac.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(phase === 2 ? 0.16 : 0.11, now(), 1); g.connect(out);
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = phase === 2 ? 1400 : 700; f.connect(g);
      const nodes = [];
      const base = phase === 2 ? 55 : 49;
      [1, 1.5, 2.0, 2.38].forEach((m, i) => { const o = ac.createOscillator(); o.type = i ? 'sawtooth' : 'square'; o.frequency.value = base * m; o.detune.value = rnd(-8, 8); const og = ac.createGain(); og.gain.value = i ? 0.12 : 0.2; o.connect(og); og.connect(f); o.start(); nodes.push(o); });
      const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = phase === 2 ? 2.2 : 1.1; lg.gain.value = phase === 2 ? 600 : 300; lfo.connect(lg); lg.connect(f.frequency); lfo.start(); nodes.push(lfo);
      music = {g, nodes};
    },
    stop() { if (amb) amb.forEach(n => { try { n.stop(); } catch (_) {} }); amb = null; A.fightMusic(false); if (out) { const o = out; setTimeout(() => o.disconnect(), 1600); } },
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
    victoryTone() { [392, 494, 587, 784].forEach((f, i) => tone(f, 'triangle', 2.4, 0.07, 0, i * 0.25)); }
  };
  return A;
}
