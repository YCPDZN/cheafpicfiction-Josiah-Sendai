// Sendai — the engine. Cutscenes, exploration, Dark Souls-style fights, escapes and the QTE.
// What happens in each chapter (who, where, what is said) lives in chapters.js.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {BN, HIP0, newPose, stance, relaxed, crossedPose, runPose, walkPose, strafePose, whipPose, spinPose, dashPose, heavyPose, heavyAir, rollPose, healPose, flashPose, hurtPose, downPose, readyPose, sitPose, kneelPose, summonPose, starePose} from './poses.js';
import {TAU, clamp, lerp, wrap, damp, dampA, ease, seg, rnd, loadScript, makeJosiah, makeGhosts, Trail, ChainFX, buildFX, makeAudio} from './kit.js';
import {buildDemon, LOOKS} from './demons.js';
import {loadBossModel} from './demonModels.js';
import {CHAPTERS, ORDER} from './chapters.js';

export {CHAPTERS, ORDER};

const TUNE = {
  hp: 100, st: 100, stRegen: 44, stDelay: 0.55, walk: 4.4, lockWalk: 3.5,
  roll: {cost: 22, dur: 0.62, i0: 0.04, i1: 0.42, dist: 4.4},
  light: {cost: 15, dur: 0.6, a0: 0.19, a1: 0.33, dmg: 38, poise: 22, reach: 3.7, arc: 1.25},
  light2: {cost: 15, dur: 0.66, a0: 0.2, a1: 0.35, dmg: 44, poise: 24, reach: 3.7, arc: 1.25},
  light3: {cost: 18, dur: 0.85, a0: 0.22, a1: 0.5, dmg: 58, poise: 36, reach: 3.6, arc: Math.PI},
  dash: {cost: 20, dur: 0.55, a0: 0.07, a1: 0.28, dmg: 48, poise: 30, reach: 3.0, arc: 0.7, dist: 5.2},
  heavy: {cost: 30, dur: 1.15, a0: 0.56, a1: 0.7, dmg: 95, poise: 70, reach: 3.6, arc: 1.5},
  heal: {dur: 1.35, at: 0.85, amt: 45}, coffee: 3,
  flash: {cost: 10, dur: 0.55, at: 0.2, cd: 15, range: 10, arc: 0.8, stun: 2.6}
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
#g-bosses{position:absolute;left:50%;bottom:34px;transform:translateX(-50%);width:min(780px,64vw);display:grid;gap:10px}
#g-hud .boss{opacity:0;transition:opacity .6s}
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
#g.touch #g-bosses{bottom:auto;top:calc(max(16px,env(safe-area-inset-top)) + 34px);left:max(18px,env(safe-area-inset-left));transform:none;width:min(520px,calc(100% - 100px));gap:6px}
#g.touch #g-tip{display:none}
#g.chainless #g-btns [data-a="light"],#g.chainless #g-btns [data-a="heavy"]{display:none}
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
#g-hud .boss.esc .val{background:linear-gradient(#f3d27a,#a87a1e)}
#g-hud .boss.esc .lag{display:none}
#g-obj{position:absolute;right:max(18px,env(safe-area-inset-right));top:calc(max(14px,env(safe-area-inset-top)) + 54px);z-index:3;text-align:right;max-width:min(340px,46vw);opacity:0;transition:opacity .5s;pointer-events:none;text-shadow:0 1px 4px #000}
#g-obj.on{opacity:1}
#g-obj b{display:block;font:700 12px "Zen Kaku Gothic New",sans-serif;letter-spacing:.12em;color:#e0b04e}
#g-obj span{font-size:15px;color:#f1e7e3}
#g-obj .rit{margin-top:6px;height:7px;width:min(260px,40vw);margin-left:auto;background:rgba(0,0,0,.6);border:1px solid rgba(255,80,80,.4);display:none;overflow:hidden}
#g-obj .rit i{display:block;height:100%;width:100%;transform-origin:left center;background:linear-gradient(90deg,#7a0a12,#ff2a36)}
#g-obj.ritual .rit{display:block}
#g.touch #g-obj{top:auto;bottom:calc(max(14px,env(safe-area-inset-bottom)) + 250px)}
#g-qte{all:unset;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.8);z-index:9;width:180px;height:180px;border-radius:50%;display:grid;place-content:center;text-align:center;opacity:0;visibility:hidden;transition:opacity .15s,transform .15s;cursor:pointer;background:radial-gradient(circle,rgba(20,4,6,.85) 55%,rgba(20,4,6,0) 72%)}
#g-qte.on{opacity:1;visibility:visible;transform:translate(-50%,-50%) scale(1)}
#g-qte svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}
#g-qte circle{fill:none;stroke-width:6}
#g-qte .k{font:800 40px/1 "Shippori Mincho B1",serif;color:#ffe3a0;text-shadow:0 0 18px rgba(255,190,70,.9)}
#g-qte .n{font:900 30px/1 "Big Shoulders Display",Impact,sans-serif;letter-spacing:.08em;color:#fff;margin-top:6px}
#g-qte kbd{display:inline-block;margin-top:8px;font:700 13px "Zen Kaku Gothic New",sans-serif;border:1px solid #e0b04e;border-radius:4px;padding:1px 8px;color:#e0b04e}
#g-qte.ok .n{color:#7fe07f}#g-qte.bad .n{color:#ff4550}
#g-title .c{font:700 14px "Zen Kaku Gothic New",sans-serif;letter-spacing:.3em;color:#a89490;margin-bottom:14px;text-transform:uppercase}
#g-end .next{margin-top:14px;font:700 15px "Zen Kaku Gothic New",sans-serif;color:#e0b04e;letter-spacing:.06em}
@media (max-width:1100px){#g-tip{top:auto;bottom:190px;max-width:calc(100% - 40px)}}
@media (max-width:700px){#g-hud .boss .nm span{display:none}#g-btns{transform:scale(.88);transform-origin:right bottom}}
`;

const ICON_COFFEE = '<svg viewBox="0 0 34 34"><rect x="10" y="4" width="14" height="26" rx="2" fill="#6b3a1e"/><rect x="10" y="10" width="14" height="9" fill="#e8c25e"/><rect x="10" y="4" width="14" height="3" fill="#c9c9c9"/><path d="M14 13h6" stroke="#6b3a1e" stroke-width="2"/></svg>';
const ICON_PHONE = '<svg viewBox="0 0 34 34"><rect x="9" y="3" width="16" height="28" rx="3" fill="#111" stroke="#888"/><rect x="11" y="6" width="12" height="20" fill="#cfe3ff"/><circle cx="17" cy="11" r="4" fill="#fff"/><path d="M17 4v-3M23 6l2-2M11 6l-2-2" stroke="#fff" stroke-width="1.5"/></svg>';

function html(CH) {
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
  <div id="g-bosses"></div>
</div>
<div id="g-obj" aria-live="polite"><b>目標 · Objective</b><span></span><div class="rit"><i></i></div></div>
<div id="g-tip"></div>
<div id="g-sub" aria-live="polite"><b></b><span></span></div>
<div id="g-phone" aria-live="polite"><div class="h"><span class="ic"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M6 1C3 1 1 3 1 5.3c0 1.4.8 2.6 2 3.4L2.6 11 5 9.5h1c3 0 5-2 5-4.2S9 1 6 1z" fill="#fff"/></svg></span><span>Messages</span><span>now</span></div><strong></strong><span class="t"></span></div>
<div id="g-name"><div class="k"></div><hr><div class="n"></div></div>
<div id="g-title"><div class="c">${CH.label}</div><div class="k">${CH.card.k}</div><div class="n">${CH.card.n}</div><div class="d">${CH.card.d}</div></div>
<button id="g-qte" aria-label="Roll"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" stroke="rgba(224,176,78,.25)"/><circle id="g-qring" cx="50" cy="50" r="46" stroke="#e0b04e" stroke-dasharray="289" stroke-dashoffset="0"/></svg><div><div class="k">回避</div><div class="n">ROLL</div><kbd>Space · B · tap</kbd></div></button>
<button id="g-skip">Skip ›</button>
<button id="g-pbtn" aria-label="Pause">II</button>
<div id="g-touch"><div id="g-joy"><i></i></div><div id="g-btns">
  <button data-a="light"><span>Chain</span></button><button data-a="heavy"><span>Heavy</span></button>
  <button data-a="roll"><span>Roll</span></button><button data-a="lock"><span>Lock</span></button>
  <button data-a="heal"><div class="cd"></div><span>Coffee<br><b id="g-coffee2">×3</b></span></button><button data-a="flash"><div class="cd" id="g-flashcd2"></div><span>Flash</span></button>
</div></div>
<div id="g-end"><div class="big"></div><div class="k"></div><p></p><div class="next"></div><div class="acts"></div></div>
<div id="g-pause" role="dialog" aria-modal="true" aria-label="Paused"><h2>Paused</h2>
  <div class="acts"><button class="gb p" data-p="resume">Resume</button><button class="gb" data-p="restart">Restart</button><button class="gb" data-p="quit">Quit to title</button></div>
  <dl><dt>Move</dt><dd>WASD · left stick</dd><dt>Camera</dt><dd>Mouse (click to capture) · arrow keys · right stick</dd><dt>Chain attack</dt><dd>Left click · J · RB (press three times for the whirlwind)</dd><dt>Dash strike</dt><dd>Chain attack during a roll</dd><dt>Perfect dodge</dt><dd>Roll through an attack at the last moment</dd><dt>Heavy slam</dt><dd>Right click · K · RT</dd><dt>Roll</dt><dd>Space · B / Circle</dd><dt>Lock on</dt><dd>Q · middle click · R3 (press again to switch target)</dd><dt>Canned coffee</dt><dd>E · X / Square</dd><dt>Phone flash</dt><dd>F · Y / Triangle</dd></dl>
</div>`;
}

/* ================================================================== */
export async function start(opts = {}) {
  const CH = CHAPTERS[opts.chapter] || CHAPTERS.prologue;
  const S = opts.settings || {vol: 60, glow: true, emb: true, mot: false};
  const root = document.createElement('div'); root.id = 'g';
  const style = document.createElement('style'); style.textContent = CSS;
  root.innerHTML = html(CH); document.body.append(style, root);
  const $ = id => document.getElementById(id);
  const isTouch = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && !matchMedia('(pointer: fine)').matches);
  if (isTouch) root.classList.add('touch');
  if (CH.chainless) root.classList.add('chainless');  // a chapter where Josiah's chains won't come: no attacks, no gold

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
  const cam = new THREE.PerspectiveCamera(55, 1, 0.05, 220);
  const comp = new EffectComposer(renderer); comp.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.45, 0.72); comp.addPass(bloom); comp.addPass(new OutputPass());

  const W = CH.world(scene);
  const FX = buildFX(scene);

  /* ---------------- Josiah ---------------- */
  if (!window.JOSIAH_GLB) await loadScript('assets/josiah.js');
  const bin = Uint8Array.from(atob(window.JOSIAH_GLB), c => c.charCodeAt(0)).buffer;
  const jFight = makeJosiah((await new GLTFLoader().parseAsync(bin, '')).scene);
  scene.add(jFight.holder);
  const ghosts = makeGhosts(scene, jFight, 8);
  const trailR = new Trail(scene), trailL = new Trail(scene);
  const chainR = new ChainFX(scene, 46), chainL = new ChainFX(scene, 46);

  /* ---------------- state ---------------- */
  const PL = Object.assign({hp: TUNE.hp, start: TUNE.hp, coffee: TUNE.coffee}, CH.player || {});
  const P = {x: 0, z: 0, yaw: Math.PI, state: 'cine', t: 0, hp: PL.start, hpLag: PL.start, st: TUNE.st, stWait: 0, coffee: PL.coffee, flashCd: 0,
    hitSet: new Set(), moveX: 0, moveZ: 0, localMove: [0, 0], air: 0, perfCd: 0, dashQ: false, slam: false, speed: 0, phase: 0, lockT: null, rollDir: [0, 1], hurtDir: [0, 0],
    cine: 'hidden', healDone: false, fired: false, stepT: 0, look: 0, cineY: 0, riseK: 0, rollK: 0, chainsK: 0};
  // bosses: each has its own model, tuning and state. Rigged 3D models load per chapter; if one fails,
  // that boss falls back to the procedural demon.
  const models = {};
  for (const cfg of CH.bosses) {
    const L = typeof cfg.look === 'string' ? LOOKS[cfg.look] : cfg.look;
    if (L && L.model && !(L.model in models)) {
      try { models[L.model] = await loadBossModel(L.model); } catch (e) { console.warn('Boss model ' + L.model + ' did not load, using the procedural demon.', e); models[L.model] = null; }
    }
  }
  const bosses = CH.bosses.map((cfg, idx) => {
    const demon = buildDemon(scene, cfg.look, models, cfg);
    return {idx, cfg, demon, id: cfg.id, x: 0, z: 0, y: 0.4, yaw: 0, hp: cfg.hp, hpLag: cfg.hp, phase: 1, state: 'hidden', t: 0, combo: 0, poise: 0, stunImmune: 0,
      dmgShow: 0, dmgT: 0, flash: 0, hit: false, tx: 0, tz: 0, thrown: 0, scale: 1, glow: 0, lean: 0, think: 0.8, wailCd: 0, beamCd: 2, chanCd: 6, anim: 'idle',
      reveal: cfg.look === 'hitokui' ? 0 : 1, swipeSide: 1, aim: new THREE.Vector3(), from: new THREE.Vector3(), beamLen: 0, active: false};
  });
  const BYID = Object.fromEntries(bosses.map(b => [b.id, b]));
  const shots = [], rings = [];
  let mode = 'load', time = 0, hitstop = 0, slowmo = 1, shake = 0, running = true, paused = false;
  let cut = null, cutT = 0, evI = 0, stage = null, stageId = null, retryStage = null, ritual = 0, explore = null;
  let camYaw = Math.PI, camPitch = 0.22, camDist = 5.2, armLen = 5.2, camYawOff = 0, tallK = 0, flashA = 0, hurtA = 0;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), v3 = new THREE.Vector3(), v3b = new THREE.Vector3();
  const said = {};

  /* ---------------- UI helpers ---------------- */
  const sub = $('g-sub');
  let subTimer = 0;
  function say(who, text, dur = 3.2, red = false) {
    sub.querySelector('b').textContent = who; sub.querySelector('b').className = red ? 's' : '';
    sub.querySelector('span').textContent = text; sub.classList.add('on'); subTimer = dur;
    if (window.SKGVoice) window.SKGVoice(text);  // voice-over, if index.html has a recording for this line
  }
  function unsay() { sub.classList.remove('on'); subTimer = 0; }
  function phone(on, from, text) {
    const p = $('g-phone'); if (from) { p.querySelector('strong').textContent = from; p.querySelector('.t').textContent = text; }
    if (on && from && window.SKGVoice) window.SKGVoice(text);
    p.classList.toggle('on', on);
  }
  let tipTimer = 0, popT = 0;
  function pop(k, t) { const e = $('g-pop'); e.querySelector('b').textContent = k; e.querySelector('span').textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); popT = 1.1; }
  function tip(htmlText, dur) { if (isTouch) return; $('g-tip').innerHTML = htmlText; $('g-tip').classList.add('on'); tipTimer = dur; }
  function objective(text, ritualOn) { const o = $('g-obj'); if (!text) { o.classList.remove('on'); return; } o.querySelector('span').textContent = text; o.classList.toggle('ritual', !!ritualOn); o.classList.add('on'); }
  function title(on) { $('g-title').classList.toggle('on', on); }
  function nameCard(b, on) { const n = $('g-name'); if (b) { n.querySelector('.k').textContent = b.cfg.name; n.querySelector('.n').textContent = b.cfg.sub; } n.classList.toggle('on', on); }
  function buildBossBars(list, escape) {
    $('g-bosses').innerHTML = list.map((b, i) => `<div class="boss${escape ? ' esc' : ''}" data-b="${i}"><div class="nm"><b>${b.cfg.name}</b><span>${escape ? escape : b.cfg.sub}</span><em></em></div><div class="bar"><i class="lag"></i><i class="val"></i></div></div>`).join('');
    barEls = list.map((b, i) => { const e = $('g-bosses').querySelector(`[data-b="${i}"]`); return {b, e, val: e.querySelector('.val'), lag: e.querySelector('.lag'), dmg: e.querySelector('em')}; });
    requestAnimationFrame(() => barEls.forEach(x => x.e.classList.add('on')));
  }
  let barEls = [];

  /* ---------------- input ---------------- */
  const keys = new Set();
  const intent = [];  // buffered actions [name, time]
  const push = a => { if (qte && a === 'roll') { qteHit(); return; } intent.push([a, time]); if (intent.length > 3) intent.shift(); };
  let mouseLocked = false, joy = null, camTouch = null, touchMove = [0, 0];
  const onKey = e => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'escape' || k === 'p') { if (mode === 'play' || paused) { e.preventDefault(); togglePause(); } return; }
    if (paused) return;
    if (qte && (k === ' ' || k === 'enter' || k === 'j')) { e.preventDefault(); qteHit(); return; }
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
    if (qte) { qteHit(); return; }
    if (isTouch || mode !== 'play' || paused) return;
    if (!mouseLocked) { try { const r = cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (_) {} }
    if (e.button === 0) push('light'); else if (e.button === 2) push('heavy'); else if (e.button === 1) { e.preventDefault(); push('lock'); }
  });
  const onPL = () => { mouseLocked = document.pointerLockElement === cv; if (mouseLocked) $('g-tip').classList.remove('on'); else if (mode === 'play' && !paused && !isTouch) togglePause(true); };
  document.addEventListener('pointerlockchange', onPL);
  const onMM = e => { if (!mouseLocked) return; camYaw -= e.movementX * 0.0026; camPitch = clamp(camPitch + e.movementY * 0.002, -0.15, 0.95); };
  addEventListener('mousemove', onMM);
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
  $('g-qte').addEventListener('pointerdown', e => { e.preventDefault(); qteHit(); });
  let padPrev = [];
  function pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const g = pads && [...pads].find(p => p && p.connected); if (!g) return [0, 0];
    const b = g.buttons.map(x => x.pressed), was = i => padPrev[i];
    const map = {5: 'light', 7: 'heavy', 1: 'roll', 2: 'heal', 3: 'flash', 11: 'lock', 10: 'lock'};
    for (const i in map) if (b[i] && !was(i)) push(map[i]);
    if (b[9] && !was(9) && (mode === 'play' || paused)) togglePause();
    if (b[0] && !was(0) && mode === 'cut' && !qte) skipCut();
    padPrev = b;
    const dz = v => Math.abs(v) < 0.18 ? 0 : v;
    camYaw -= dz(g.axes[2] || 0) * 2.6 * 0.016; camPitch = clamp(camPitch + dz(g.axes[3] || 0) * 1.6 * 0.016, -0.15, 0.95);
    return [dz(g.axes[0] || 0), -dz(g.axes[1] || 0)];
  }
  $('g-skip').addEventListener('click', () => skipCut());
  $('g-pbtn').addEventListener('click', () => togglePause());
  root.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => {
    const a = b.dataset.p; if (a === 'resume') togglePause(false); if (a === 'restart') { togglePause(false); retry(); } if (a === 'quit') exit();
  }));
  function togglePause(force) {
    if (mode !== 'play' && !paused) return;
    paused = force === undefined ? !paused : force;
    $('g-pause').classList.toggle('on', paused);
    if (paused) { if (document.pointerLockElement) document.exitPointerLock(); root.querySelector('[data-p=resume]').focus(); A.duck(true); }
    else A.duck(false);
  }

  /* ---------------- resize ---------------- */
  let baseFov = 55, fovKick = 0, goldA = 0;
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); comp.setSize(w, h); bloom.setSize(w / 2, h / 2);
    cam.aspect = w / h; baseFov = w / h < 0.8 ? 68 : 55; cam.fov = baseFov; cam.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  /* ================= CUTSCENES ================= */
  // a cut is {len, ev: [[t, fn]], update(G, t, dt), end(G), qteAt?}. The chapter scripts drive actors and the camera.
  const shot = (x, y, z, lx, ly, lz) => { camPos.set(x, y, z); camLook.set(lx, ly, lz); };
  function runCut(name) {
    const c = typeof name === 'string' ? CH.cuts[name] : name;
    cut = c; cutT = 0; evI = 0; mode = 'cut'; qteDone = false; G.qteResult = null; G.qteAtT = null;
    root.classList.add('cine'); root.classList.remove('play');
    if (document.pointerLockElement) document.exitPointerLock();
    $('g-tip').classList.remove('on'); objective(null); P.lockT = null; P.state = 'cine'; P.chainsK = 0;
    for (const b of bosses) FX.beam(b.idx, null);
    if (c.start) c.start(G);
  }
  function cutUpdate(dt) {
    cutT += dt;
    while (evI < cut.ev.length && cutT >= cut.ev[evI][0]) { const f = cut.ev[evI][1]; evI++; f(G); if (!cut) return; }
    cut.update(G, cutT, dt);
    if (cut && cutT >= cut.len) finishCut();
  }
  function clearOverlays() { title(false); nameCard(null, false); phone(false); unsay(); }
  function finishCut() { const c = cut; cut = null; clearOverlays(); root.classList.remove('cine'); c.end(G); }
  function skipCut() {
    if (mode !== 'cut' || !cut || qte) return;
    if (cut.qteAt !== undefined && !qteDone) { if (cutT < cut.qteAt - 0.8) { clearOverlays(); cutT = cut.qteAt - 0.8; } return; }
    finishCut();
  }

  /* ---------------- QTE ---------------- */
  let qte = null, qteDone = false;
  function startQTE(o) {
    qte = {t: 0, dur: o.dur || 1.3, done: o.done}; qteDone = true; slowmo = 0.22; A.qte();
    const e = $('g-qte'); e.classList.remove('ok', 'bad'); e.classList.add('on'); e.focus({preventScroll: true});
  }
  function qteHit() { if (!qte) return; finishQTE(true); }
  function finishQTE(ok) {
    const q = qte; qte = null; slowmo = 1; G.qteResult = ok ? 'dodge' : 'hit'; G.qteAtT = cutT;
    const e = $('g-qte'); e.classList.add(ok ? 'ok' : 'bad'); e.querySelector('.n').textContent = ok ? 'DODGED' : 'TOO SLOW';
    setTimeout(() => { e.classList.remove('on'); e.querySelector('.n').textContent = 'ROLL'; }, 700);
    q.done(G, ok);
  }
  function qteUpdate(rawDt) {
    if (!qte) return; qte.t += rawDt;
    $('g-qring').setAttribute('stroke-dashoffset', String(289 * clamp(qte.t / qte.dur, 0, 1)));
    if (qte.t >= qte.dur) finishQTE(false);
  }

  /* ================= PLAY: explore, fight, escape ================= */
  // a stage is {kind: 'explore'|'fight'|'escape', setup(G), ...}; see chapters.js
  const marker = new THREE.Group(); marker.visible = false; scene.add(marker);
  const markM = new THREE.MeshBasicMaterial({color: 0xa040ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide});
  { const col = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 7, 20, 1, true), markM); col.position.y = 3.5; marker.add(col);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.15, 40), markM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; marker.add(ring); }
  function beginPlay(id) {
    const s = CH.stages[id]; stage = s; stageId = id; if (s.retry !== false) retryStage = id;
    mode = 'play'; root.classList.remove('cine'); root.classList.add('play'); clearOverlays();
    P.state = 'move'; P.t = 0; P.cine = null; P.chainsK = 0; P.lockT = null; intent.length = 0;
    camPitch = 0.2;
    for (const b of bosses) { b.active = false; FX.beam(b.idx, null); }
    s.setup(G);
    camYaw = P.yaw;
    const act = bosses.filter(b => b.active);
    if (s.kind === 'fight') { buildBossBars(act); P.lockT = act[0] || null; A.fightMusic(true, 1, CH.music || 49); }
    else if (s.kind === 'escape') { buildBossBars(act, s.barLabel || 'Escape'); A.fightMusic(true, 2, CH.music || 49); }
    else { $('g-bosses').innerHTML = ''; barEls = []; A.fightMusic(false); }
    ritual = s.ritual ? (s.ritualStart || 0) : 0;
    objective(s.objective || null, !!s.ritual);
    if (s.kind === 'explore') { explore = {i: 0, busy: 0}; showMarker(); }
    else { explore = null; marker.visible = false; }
    if (s.tip !== false && !said.tip && CH.chainless) { said.tip = 1; tip('<kbd>WASD</kbd> move · <kbd>Mouse</kbd> camera (click) · <kbd>Space</kbd> roll · <kbd>E</kbd> coffee · <kbd>F</kbd> phone flash. Your chains won\'t come.', 11); }
    if (s.tip !== false && !said.tip) { said.tip = 1; tip('<kbd>WASD</kbd> move · <kbd>Mouse</kbd> camera (click) · <kbd>Left click</kbd> chain · <kbd>Right click</kbd> heavy · <kbd>Space</kbd> roll (then click to dash-strike) · <kbd>Q</kbd> lock on · <kbd>E</kbd> coffee · <kbd>F</kbd> phone flash', 11); }
  }
  function showMarker() {
    const p = stage.points[explore.i]; if (!p) { marker.visible = false; return; }
    marker.visible = true; marker.position.set(p.x, 0, p.z); markM.color.set(stage.markColor || 0xa040ff);
    objective(p.obj || stage.objective);
  }
  function updateExplore(dt) {
    marker.rotation.y += dt * 0.6; markM.opacity = 0.25 + Math.sin(time * 3) * 0.08;
    if (explore.busy > 0) { explore.busy -= dt; if (explore.busy <= 0) { explore.i++; if (explore.i >= stage.points.length) { marker.visible = false; stage.done(G); return; } showMarker(); } return; }
    const p = stage.points[explore.i];
    if (p && Math.hypot(P.x - p.x, P.z - p.z) < (p.r || 1.6)) {
      marker.visible = false; A.chime(); let t = 0;
      for (const [who, text, red, d] of p.lines) { const dur = d || 2.6; setTimeout(() => { if (mode === 'play') say(who, text, dur, red); }, t * 1000); t += dur + 0.15; }
      if (p.on) p.on(G);
      explore.busy = t + 0.2;
    }
  }
  function resetPlayer() {
    for (const s of shots) s.mesh.visible = false; shots.length = 0;
    for (const r of rings) r.mesh.visible = false; rings.length = 0;
    Object.assign(P, {hp: PL.start, hpLag: PL.start, st: TUNE.st, stWait: 0, coffee: PL.coffee, flashCd: 0, lockT: null});
    for (const b of bosses) Object.assign(b, {hp: b.cfg.hp, hpLag: b.cfg.hp, phase: 1, poise: 0, stunImmune: 0, dmgShow: 0, dmgT: 0, wailCd: 0, beamCd: 2, chanCd: 6, scale: 1, state: 'hidden', active: false});
    for (const b of bosses) { b.demon.setOpacity(1); FX.beam(b.idx, null); }
  }
  function retry() {
    $('g-end').classList.remove('on', 'win'); slowmo = 1; intent.length = 0; A.fightMusic(false);
    resetPlayer(); if (CH.onRetry) CH.onRetry(G); beginPlay(retryStage || Object.keys(CH.stages)[0]);
  }

  const stUse = c => { P.st = Math.max(0, P.st - c); P.stWait = TUNE.stDelay; };
  const take = a => { for (let i = 0; i < intent.length; i++) if (intent[i][0] === a && time - intent[i][1] < 0.3) { intent.splice(i, 1); return true; } return false; };
  const peek = () => { while (intent.length && time - intent[0][1] > 0.3) intent.shift(); return intent.length ? intent[0][0] : null; };
  const facingTo = (x, z) => Math.atan2(x - P.x, z - P.z);
  const visible = b => b.active && b.state !== 'hidden' && b.state !== 'gone';
  const targetable = b => visible(b) && b.state !== 'dying';
  function nearestBoss(except) { let best = null, bd = 1e9; for (const b of bosses) { if (!targetable(b) || b === except) continue; const d = Math.hypot(b.x - P.x, b.z - P.z); if (d < bd) { bd = d; best = b; } } return best; }

  const ATK = ['light', 'light2', 'light3', 'dash', 'heavy'];
  const NEXT = {light: 'light2', light2: 'light3', light3: 'light', dash: 'light2', heavy: 'light'};
  function startAction(a, mv) {
    const l = Math.hypot(mv[0], mv[1]), T = P.lockT;
    if (a === 'roll' && P.st > 0) { stUse(TUNE.roll.cost); P.state = 'roll'; P.t = 0; P.dashQ = false;
      P.rollDir = l > 0.2 ? [mv[0] / l, mv[1] / l] : [Math.sin(P.yaw), Math.cos(P.yaw)];
      P.yaw = Math.atan2(P.rollDir[0], P.rollDir[1]); A.roll(); return true; }
    if (ATK.includes(a) && CH.chainless) { A.empty(); return false; }
    if (ATK.includes(a) && P.st > 0) {
      stUse(TUNE[a].cost); P.state = a; P.t = 0; P.hitSet.clear(); P.slam = false;
      if (T) P.yaw = facingTo(T.x, T.z); else if (l > 0.2) P.yaw = Math.atan2(mv[0], mv[1]);
      if (a === 'heavy') A.chargeUp(); else A.whoosh({light: 1, light2: 1.15, light3: 0.8, dash: 1.4}[a]);
      if (a === 'dash' || a === 'light3') { fovKick = Math.max(fovKick, 7); if (a === 'light3') A.chains(); }
      return true; }
    if (a === 'heal') { if (P.coffee <= 0) { A.empty(); return false; } P.coffee--; P.state = 'heal'; P.t = 0; P.healDone = false; A.canOpen();
      if (!said.heal && CH.healLine) { said.heal = 1; setTimeout(() => say(...CH.healLine), 600); } return true; }
    if (a === 'flash') { if (P.flashCd > 0) { A.empty(); return false; } if (P.st <= 0) return false; stUse(TUNE.flash.cost); P.state = 'flash'; P.t = 0; P.fired = false; return true; }
    return false;
  }
  function perfectDodge() {
    P.perfCd = 1.4; P.st = Math.min(TUNE.st, P.st + 20); if (!CH.chainless) { ghosts.burst(3); goldA = 0.45; } fovKick = Math.max(fovKick, -6);
    slowmo = 0.35; setTimeout(() => { if (slowmo === 0.35) slowmo = 1; }, 420);
    pop('見切り', 'Perfect dodge'); A.perfect(); FX.burst(P.x, 1.2, P.z, 22, 0xffd060, 3);
  }
  function hurtPlayer(dmg, fromX, fromZ, heavy) {
    if (P.state === 'dead' || mode !== 'play') return false;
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
    let ix = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0), iz = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0);
    const pad = pollPad(); ix += touchMove[0] + pad[0]; iz += touchMove[1] + pad[1];
    if (keys.has('arrowleft')) camYaw += 2.4 * dt; if (keys.has('arrowright')) camYaw -= 2.4 * dt;
    if (keys.has('arrowup')) camPitch = clamp(camPitch - 1.2 * dt, -0.15, 0.95); if (keys.has('arrowdown')) camPitch = clamp(camPitch + 1.2 * dt, -0.15, 0.95);
    const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    const mv = [fx * iz - fz * ix, fz * iz + fx * ix];
    const mvl = Math.hypot(mv[0], mv[1]);
    P.localMove = [mv[0] * Math.cos(P.yaw) - mv[1] * Math.sin(P.yaw), mv[0] * Math.sin(P.yaw) + mv[1] * Math.cos(P.yaw)];
    if (take('lock')) {  // lock on to the nearest; press again to switch; again to release
      const others = bosses.filter(targetable);
      if (!P.lockT) P.lockT = nearestBoss();
      else if (others.length > 1 && P.lockSwitched !== P.lockT) { const n = nearestBoss(P.lockT); P.lockSwitched = n; P.lockT = n; }
      else { P.lockT = null; P.lockSwitched = null; }
      A.tick();
    }
    if (P.lockT && !targetable(P.lockT)) { P.lockT = nearestBoss(); P.lockSwitched = null; }
    const L = P.lockT;
    P.t += dt; P.speed = 0;
    const st = P.state;
    if (st === 'move') {
      const a = peek(); if (a && a !== 'lock') { intent.shift(); if (startAction(a, mv)) return; }
      const sp = (L ? T.lockWalk : T.walk) * Math.min(1, mvl) * (CH.player && CH.player.speed || 1);
      P.x += mv[0] * sp * dt; P.z += mv[1] * sp * dt; P.speed = sp;
      if (L) P.yaw = dampA(P.yaw, facingTo(L.x, L.z), 12, dt);
      else if (mvl > 0.1) P.yaw = dampA(P.yaw, Math.atan2(mv[0], mv[1]), 12, dt);
    } else if (st === 'roll') {
      const k = P.t / T.roll.dur, v = T.roll.dist / T.roll.dur * 1.7 * Math.max(0, 1 - k) ** 0.7;
      P.x += P.rollDir[0] * v * dt; P.z += P.rollDir[1] * v * dt;
      if (peek() === 'light' && P.t > 0.2) { intent.shift(); P.dashQ = true; }
      if (P.t >= T.roll.dur) { P.state = 'move'; if (P.dashQ) { P.dashQ = false; startAction('dash', mv); } }
    } else if (ATK.includes(st)) {
      const C = T[st];
      let near = false; for (const b of bosses) if (visible(b) && Math.hypot(b.x - P.x, b.z - P.z) < 1.7) near = true;
      const fwd = v => { if (!near) { P.x += Math.sin(P.yaw) * v * dt; P.z += Math.cos(P.yaw) * v * dt; } };
      if (st === 'heavy') { if (P.t < 0.3 && L) P.yaw = dampA(P.yaw, facingTo(L.x, L.z), 10, dt); if (P.t > 0.14 && P.t < 0.58) fwd(5.0); }
      else if (st === 'dash') { if (P.t >= C.a0 && P.t < C.a1) fwd(C.dist / (C.a1 - C.a0)); else if (P.t < C.a0) fwd(2); }
      else if (st === 'light3') { if (P.t > C.a0 * 0.5 && P.t < C.a1) fwd(1.6); }
      else if (P.t < C.a0) { fwd(1.6); if (L) P.yaw = dampA(P.yaw, facingTo(L.x, L.z), 10, dt); }
      if (P.t >= C.a0 && P.t <= C.a1) for (const b of bosses) if (!P.hitSet.has(b)) tryHitBoss(b, C, st);
      if (st === 'heavy' && P.t >= 0.58 && !P.slam) { P.slam = true; slamFX(); }
      if (P.t > C.a1 + 0.08) {
        const a = peek();
        if (a === 'light') { intent.shift(); startAction(NEXT[st], mv); return; }
        if (a === 'roll' || a === 'heavy') { intent.shift(); if (startAction(a, mv)) return; }
      }
      if (P.t >= C.dur) P.state = 'move';
    } else if (st === 'heal') {
      const sp = 1.3 * Math.min(1, mvl); P.x += mv[0] * sp * dt; P.z += mv[1] * sp * dt; P.speed = sp;
      if (!P.healDone && P.t >= T.heal.at) { P.healDone = true; P.hp = Math.min(PL.hp, P.hp + T.heal.amt); A.heal(); FX.burst(P.x, 1.4, P.z, 16, 0xffc35a, 1.5); }
      if (P.t >= T.heal.dur) P.state = 'move';
    } else if (st === 'flash') {
      if (L) P.yaw = dampA(P.yaw, facingTo(L.x, L.z), 14, dt);
      if (!P.fired && P.t >= T.flash.at) { P.fired = true; P.flashCd = T.flash.cd; doFlash(); }
      if (P.t >= T.flash.dur) P.state = 'move';
    } else if (st === 'hurt') {
      const v = 3.5 * Math.max(0, 1 - P.t / 0.3); P.x += P.hurtDir[0] * v * dt; P.z += P.hurtDir[1] * v * dt;
      if (P.t >= 0.42) P.state = 'move';
    } else if (st === 'down') {
      const v = 7 * Math.max(0, 1 - P.t / 0.45); P.x += P.hurtDir[0] * v * dt; P.z += P.hurtDir[1] * v * dt;
      if (P.t >= 1.15) P.state = 'move';
    }
    P.air = P.state === 'heavy' ? heavyAir(P.t) : 0;
    if (P.speed > 0.5) { P.stepT -= dt * P.speed; if (P.stepT <= 0) { P.stepT = 0.62; A.step(); } }
  }

  const HITTABLE = ['idle', 'swipe', 'lunge', 'barrage', 'wail', 'stagger', 'stun', 'recover', 'beam', 'channel'];
  function tryHitBoss(B, C, st) {
    if (!B.active || !HITTABLE.includes(B.state)) return;
    const dx = B.x - P.x, dz = B.z - P.z, d = Math.hypot(dx, dz);
    if (d > C.reach + 0.9 * B.scale) return;
    const ang = Math.abs(wrap(Math.atan2(dx, dz) - P.yaw));
    if (ang > C.arc && d > 1.3) return;
    P.hitSet.add(B);
    const crit = B.state === 'stagger' || B.state === 'stun';
    const dmg = B.cfg.invuln ? 0 : Math.round(C.dmg * (crit ? 1.5 : 1) * rnd(0.95, 1.05));
    B.hp = Math.max(0, B.hp - dmg); B.dmgShow += dmg; B.dmgT = 2.4; B.flash = 1;
    hitstop = st === 'heavy' || st === 'light3' ? 0.11 : 0.06; shake = Math.max(shake, st === 'heavy' ? 0.55 : st === 'light3' || st === 'dash' ? 0.4 : 0.25);
    if (st === 'light3' || st === 'heavy') ghosts.spawn(0xfff0b0);
    A.hit(st === 'heavy', crit);
    FX.burst(B.x - dx / d * 0.7, 1.6 + B.y, B.z - dz / d * 0.7, st === 'heavy' || st === 'light3' ? 28 : 14, 0xffc34a, st === 'heavy' ? 5 : 3);
    FX.burst(B.x, 1.8 + B.y, B.z, 8, B.cfg.blood || 0xff2a2a, 2);
    if (B.state === 'channel') { B.poise = 999; if (B.cfg.lines && B.cfg.lines.interrupt && !said['int' + B.idx]) { said['int' + B.idx] = 1; say(...B.cfg.lines.interrupt); } }
    if (B.state === 'beam' && B.t < (B.cfg.moves.beam.w || 1.1) * (B.phase === 2 ? 0.8 : 1)) B.poise += C.poise;  // hitting the eye mid-charge
    if (B.state !== 'stagger' && B.state !== 'stun' && B.state !== 'transition') {
      B.poise += C.poise;
      if (B.poise >= B.cfg.poise[B.phase - 1]) { B.poise = 0; FX.beam(B.idx, null); setBoss(B, 'stagger'); A.stagger(); }
    }
    if (B.cfg.invuln) return;
    if (B.hp <= 0) { setBoss(B, 'dying'); return; }
    if (B.phase === 1 && B.cfg.p2 && B.hp <= B.cfg.hp * B.cfg.p2) setBoss(B, 'transition');
  }
  function slamFX() {
    const x = P.x + Math.sin(P.yaw) * 2.2, z = P.z + Math.cos(P.yaw) * 2.2; fovKick = Math.max(fovKick, 6); ghosts.burst(2);
    ringFX(x, z, 0xffc34a, 4.5, 0.45, false); FX.burst(x, 0.2, z, 26, 0xffc34a, 6); A.slam(); shake = Math.max(shake, 0.35);
  }
  function doFlash() {
    flashA = 0.85; A.flash(); W.flashLight.position.set(P.x + Math.sin(P.yaw) * 0.6, 1.5, P.z + Math.cos(P.yaw) * 0.6); W.flashLight.intensity = 60;
    for (const B of bosses) {
      if (!B.active) continue;
      const dx = B.x - P.x, dz = B.z - P.z, d = Math.hypot(dx, dz);
      const ang = Math.abs(wrap(Math.atan2(dx, dz) - P.yaw));
      if (d < TUNE.flash.range && ang < TUNE.flash.arc && ['idle', 'swipe', 'lunge', 'barrage', 'wail', 'recover', 'beam', 'channel'].includes(B.state)) {
        if (B.stunImmune > 0) { if (CH.flashImmuneLine) say(...CH.flashImmuneLine); continue; }
        FX.beam(B.idx, null); setBoss(B, 'stun'); B.stunImmune = 9; A.shriek();
        const fl = B.cfg.lines && B.cfg.lines.flash; if (fl && !said['fl' + B.idx]) { said['fl' + B.idx] = 1; say(...fl); }
      }
    }
  }

  /* ---------------- boss AI ---------------- */
  function setBoss(B, s) {
    B.state = s; B.t = 0;
    if (s === 'swipe' || s === 'lunge' || s === 'wail') { B.hit = false; A.bossWind(); }
    if (s === 'barrage') { B.thrown = 0; A.bossWind(); }
    if (s === 'beam') { B.hit = false; B.fired = false; A.beamCharge((B.cfg.moves.beam.w || 1.1) * (B.phase === 2 ? 0.8 : 1)); }
    if (s === 'channel') { A.ritual(); }
    if (s === 'transition') { A.scream(); W.lights('red'); if (W.board) W.board('sukuna'); shake = 1; B.phase = 2; B.poise = 0;
      ringFX(B.x, B.z, B.cfg.ring || 0xff2a2a, 14, 1.1, true, 14);
      (B.cfg.lines && B.cfg.lines.p2 || []).forEach(([t, ...l]) => setTimeout(() => { if (mode === 'play') say(...l); }, t * 1000));
      A.fightMusic(true, 2, CH.music || 49); }
    if (s === 'dying') { A.scream(); slowmo = 0.35; setTimeout(() => slowmo = 1, 1400); if (P.lockT === B) P.lockT = null; for (const sh of shots) if (sh.from === B) sh.life = 0;
      if (B.cfg.lines && B.cfg.lines.die) say(...B.cfg.lines.die);
      if (bosses.filter(b => b.active && b !== B && b.state !== 'gone' && b.state !== 'dying').length === 0) A.victoryTone(); }
  }
  function updateBoss(B, dt) {
    const cfg = B.cfg, M = cfg.moves;
    B.t += dt; B.stunImmune = Math.max(0, B.stunImmune - dt); B.wailCd = Math.max(0, B.wailCd - dt); B.beamCd = Math.max(0, B.beamCd - dt); B.chanCd = Math.max(0, B.chanCd - dt);
    B.hpLag = B.hpLag > B.hp ? Math.max(B.hp, B.hpLag - cfg.hp * 0.16 * dt * (B.dmgT < 1.6 ? 1 : 0)) : B.hp;
    if (B.dmgT > 0) { B.dmgT -= dt; if (B.dmgT <= 0) B.dmgShow = 0; }
    B.flash = Math.max(0, B.flash - dt * 6);
    const p2 = B.phase === 2, sm = (p2 ? 1.25 : 1) * (cfg.speedK || 1), wm = p2 ? 0.8 : 1;
    const dx = P.x - B.x, dz = P.z - B.z, d = Math.hypot(dx, dz), toP = Math.atan2(dx, dz);
    const face = (rate) => { B.yaw = dampA(B.yaw, toP, rate, dt); };
    const alive = P.state !== 'dead';
    const partner = bosses.find(o => o !== B && o.active && (o.state !== 'gone' && o.state !== 'dying' && o.state !== 'hidden'));
    const support = partner && Math.hypot(partner.x - P.x, partner.z - P.z) < d;  // the one further away hangs back and shoots
    B.anim = B.state; B.lean = damp(B.lean, 0, 4, dt);
    const hover = cfg.hover === undefined ? 0.4 : cfg.hover;
    B.y = damp(B.y, hover + Math.sin(time * 1.7) * 0.12 * (hover ? 1 : 0) + (B.state === 'wail' ? 1.1 * ease(seg(B.t, 0, 1.0 * wm)) : 0) + (B.state === 'channel' ? 0.8 : 0), 5, dt);
    switch (B.state) {
      case 'idle': {
        face(3.2); B.glow = damp(B.glow, 0.5, 3, dt);
        if (!alive) { B.x -= dx / (d || 1) * 0.8 * dt; break; }
        const want = cfg.chase ? 1.6 : support ? 7.5 : (cfg.want || 2.8);
        let sp = (cfg.speed || 2.3) * sm;
        if (cfg.chase && d > 10) sp *= 1.9;
        if (d > want + 0.4) { B.x += dx / d * sp * dt; B.z += dz / d * sp * dt; }
        else if (d < want - 0.8) { B.x -= dx / d * 1.2 * (support ? 2 : 1) * dt; B.z -= dz / d * 1.2 * (support ? 2 : 1) * dt; }
        B.x += -dz / (d || 1) * 0.6 * dt * Math.sin(time * 0.6 + B.idx * 2); B.z += dx / (d || 1) * 0.6 * dt * Math.sin(time * 0.6 + B.idx * 2);
        B.think -= dt * (support ? 0.6 : 1);
        if (B.think <= 0) {
          const r = Math.random();
          if (M.channel && stage && stage.ritual && B.chanCd <= 0 && (support || d > 7) && r < 0.4) { setBoss(B, 'channel'); B.chanCd = 14; }
          else if (M.wail && p2 && B.wailCd <= 0 && r < 0.25) { setBoss(B, 'wail'); B.wailCd = 9; }
          else if (support) { if (M.beam && B.beamCd <= 0 && r < 0.6) { setBoss(B, 'beam'); B.beamCd = 6; } else if (M.barrage) setBoss(B, 'barrage'); else B.think = 0.8; }
          else if (d < 4.0 && M.swipe) { const c = M.swipe.combo || [2, 3]; B.combo = Math.max(1, Math.round(rnd(1, p2 ? c[1] : c[0]))); B.swipeSide = 1; setBoss(B, 'swipe'); }
          else if (M.beam && d > 4.5 && B.beamCd <= 0 && r < 0.4) { setBoss(B, 'beam'); B.beamCd = 7; }
          else if (M.lunge && d < 11 && r < 0.55) setBoss(B, 'lunge');
          else if (M.barrage && d > 5) setBoss(B, 'barrage');
          else if (M.lunge) setBoss(B, 'lunge');
          else B.think = 0.5;
        }
        break; }
      case 'swipe': {
        const S = M.swipe, w = (S.w || 0.72) * wm, act = 0.22; B.swW = S.w || 0.72;
        if (B.t < w) { face(5); B.glow = damp(B.glow, 1, 8, dt); B.x += dx / (d || 1) * 1.2 * dt; B.z += dz / (d || 1) * 1.2 * dt; }
        else if (B.t < w + act) {
          B.x += Math.sin(B.yaw) * 3.5 * dt; B.z += Math.cos(B.yaw) * 3.5 * dt;
          if (B.t - dt < w) A.claw();
          if (!B.hit && d < (S.reach || 4.1) * B.scale) { const ang = Math.abs(wrap(toP - B.yaw)); if (ang < 1.35) { B.hit = true; hurtPlayer(p2 ? S.dmg * 1.15 : S.dmg, B.x, B.z, false); } }
        } else if (B.t > w + act + (B.combo > 1 ? 0.1 : 0.85)) {
          B.combo--; if (B.combo > 0) { B.t = 0.3 * wm; B.hit = false; B.swipeSide = -B.swipeSide; } else { B.think = rnd(0.5, 1.1) * wm * (cfg.thinkK || 1); setBoss(B, 'idle'); }
        }
        break; }
      case 'lunge': {
        const S = M.lunge, w = (S.w || 0.95) * wm;
        if (B.t < w) { face(4); B.glow = damp(B.glow, 1, 8, dt); B.lean = damp(B.lean, -0.35, 6, dt); B.x -= dx / (d || 1) * 0.8 * dt; B.z -= dz / (d || 1) * 0.8 * dt; B.tx = Math.sin(B.yaw); B.tz = Math.cos(B.yaw); }
        else if (B.t < w + 0.5) {
          if (B.t - dt < w) { A.whoosh(0.5); if (cfg.bite) A.bite(); }
          B.lean = 0.7; const v = (S.speed || 15) * sm; B.x += B.tx * v * dt; B.z += B.tz * v * dt;
          if (!B.hit && d < 1.6 * B.scale) { B.hit = true; hurtPlayer(p2 ? S.dmg * 1.15 : S.dmg, B.x, B.z, true); }
        } else if (B.t > w + 0.5 + 1.15 * wm) { B.think = rnd(0.4, 0.9) * (cfg.thinkK || 1); setBoss(B, 'idle'); }
        break; }
      case 'barrage': {
        const S = M.barrage, w = 0.8 * wm, n = p2 ? S.n[1] : S.n[0], gap = S.gap || 0.3;
        face(5); B.glow = damp(B.glow, 1, 6, dt);
        if (B.t > w && B.thrown < n && B.t > w + B.thrown * gap) { throwShot(B, S); B.thrown++; }
        if (B.t > w + n * gap + 0.9) { B.think = rnd(0.4, 1) * (cfg.thinkK || 1); setBoss(B, 'idle'); }
        break; }
      case 'beam': {
        const S = M.beam, w = (S.w || 1.1) * wm, dur = S.dur || 0.5;
        B.demon.eyeWorld(B.from);
        if (B.t < w) {
          face(B.t < w - 0.3 ? 2.6 : 0.4); B.glow = damp(B.glow, 1.6, 6, dt);
          const fd = Math.max(2, d), fx = Math.sin(B.yaw), fz = Math.cos(B.yaw), drop = (B.from.y - 1.1) / fd;
          B.beamLen = Math.min(S.len || 26, drop > 0.02 ? B.from.y / drop : 26);
          B.aim.set(B.from.x + fx * B.beamLen, B.from.y - drop * B.beamLen, B.from.z + fz * B.beamLen);
          FX.beam(B.idx, 'aim', B.from, B.aim, S.width || 0.9, S.color || 0xff3050, B.t / w);
          if (Math.random() < 0.5) FX.spark(B.from.x, B.from.y, B.from.z, S.color || 0xa040ff, 0.6);
        } else if (B.t < w + dur) {
          if (!B.fired) { B.fired = true; A.beamFire(); shake = Math.max(shake, 0.5); fovKick = Math.max(fovKick, 4); }
          FX.beam(B.idx, 'fire', B.from, B.aim, S.width || 0.9, S.color || 0xa040ff, 1 - seg(B.t, w + dur * 0.6, w + dur) * 0.9);
          if (Math.random() < 0.8) { const k = Math.random(); FX.spark(lerp(B.from.x, B.aim.x, k), lerp(B.from.y, B.aim.y, k), lerp(B.from.z, B.aim.z, k), S.color || 0xa040ff, 1.5); }
          if (!B.hit) {  // 2D distance from Josiah to the beam's ground track
            const ax = B.aim.x - B.x, az = B.aim.z - B.z, L2 = ax * ax + az * az || 1, u = clamp(((P.x - B.x) * ax + (P.z - B.z) * az) / L2, 0, 1);
            const px = B.x + ax * u, pz = B.z + az * u;
            if (u > 0.02 && Math.hypot(P.x - px, P.z - pz) < (S.width || 0.9) * 0.55 + 0.35) { B.hit = true; hurtPlayer(p2 ? S.dmg * 1.15 : S.dmg, B.x, B.z, true); }
          }
        } else { FX.beam(B.idx, null); if (B.t > w + dur + 0.8) { B.think = rnd(0.5, 1); setBoss(B, 'idle'); } }
        break; }
      case 'wail': {
        const w = 1.05 * wm;
        B.glow = damp(B.glow, 1.2, 6, dt);
        if (B.t >= w && !B.hit) { B.hit = true; A.scream(); ringFX(B.x, B.z, cfg.ring || 0xff2a2a, M.wail.r || 13, 1.15, true, M.wail.dmg); shake = 0.6; }
        if (B.t > w + 1.4) { B.think = 0.6; setBoss(B, 'idle'); }
        break; }
      case 'channel': {  // Kazai feeds the ritual from the edge of the circle; hitting him breaks it
        face(2); B.glow = damp(B.glow, 1.4, 4, dt);
        if (Math.random() < 0.5) FX.spark(B.x + rnd(-0.5, 0.5), B.y + rnd(2.5, 4), B.z + rnd(-0.5, 0.5), cfg.ring || 0xff4a10, 1);
        if (B.poise >= 999) { B.poise = 0; setBoss(B, 'stagger'); A.stagger(); break; }
        if (B.t > (M.channel.dur || 4)) { B.think = 0.4; setBoss(B, 'idle'); }
        break; }
      case 'stagger': B.glow = 0.2; B.lean = damp(B.lean, 0.5, 6, dt); if (B.t > 1.9) { B.think = 0.3; setBoss(B, 'idle'); } break;
      case 'stun': B.glow = 0.1; if (B.t > TUNE.flash.stun) { B.think = 0.2; setBoss(B, 'idle'); } break;
      case 'transition': B.glow = 1.5; if (B.t > 2.4) { B.think = 0.5; setBoss(B, 'idle'); } break;
      case 'dying': {
        FX.beam(B.idx, null);
        const k = seg(B.t, 0, 3.2); B.y = hover + k * 2.5; B.scale = (cfg.scale || 1) * (1 + k * 0.4); B.demon.setOpacity(1 - k); B.glow = 1.5 - k;
        if (Math.random() < 0.6) FX.spark(B.x + rnd(-1, 1), B.y + rnd(0.5, 3.5), B.z + rnd(-1, 1), cfg.ring || 0xff3030);
        if (B.t > 3.3) { B.state = 'gone'; checkCleared(); }
        break; }
    }
    if (B.state !== 'dying' && B.state !== 'gone') { const c = collide(B.x, B.z, 0.9 * B.scale); B.x = c[0]; B.z = c[1]; }
  }
  function checkCleared() {
    if (!stage || stage.kind !== 'fight' || mode !== 'play' || P.state === 'dead') return;
    if (bosses.every(b => !b.active || b.state === 'gone')) { A.fightMusic(false); W.lights('restore'); if (W.board) W.board('delayed'); stage.win(G); }
  }
  function throwShot(B, S) {
    const type = S.shot || 'case', fan = S.fan || 1, spread = S.spread || 0.22;
    const hx = B.x + Math.sin(B.yaw) * 0.8, hz = B.z + Math.cos(B.yaw) * 0.8, hy = (S.y || 2.6) * B.scale + B.y;
    const lead = 0.25, tx = P.x + (P.state === 'move' ? Math.sin(P.yaw) * P.speed * lead : 0), tz = P.z + (P.state === 'move' ? Math.cos(P.yaw) * P.speed * lead : 0);
    for (let f = 0; f < fan; f++) {
      const m = FX.shotMesh(type, S.color); if (!m) return;
      const off = fan > 1 ? (f / (fan - 1) - 0.5) * 2 * spread : 0;
      let dx = tx - hx, dz = tz - hz; const ca = Math.cos(off), sa = Math.sin(off); [dx, dz] = [dx * ca - dz * sa, dx * sa + dz * ca];
      const dy = 1.1 - hy, l = Math.hypot(dx, dy, dz) || 1, v = (S.speed || 12.5) * (B.phase === 2 ? 1.2 : 1);
      m.visible = true; m.position.set(hx, hy, hz);
      const s = {mesh: m, vx: dx / l * v, vy: dy / l * v, vz: dz / l * v, life: 2.4, spin: type === 'case' ? rnd(4, 9) : 0, dmg: S.dmg * (B.phase === 2 ? 1.15 : 1), type, from: B, color: S.color || 0xff2030};
      if (type === 'arrow') m.lookAt(hx + s.vx, hy + s.vy, hz + s.vz);
      shots.push(s);
    }
    if (type === 'arrow') A.arrow(); else A.throwCase();
  }
  function updateShots(dt) {
    const bd = W.bounds;
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i]; s.life -= dt; const m = s.mesh;
      m.position.x += s.vx * dt; m.position.y += s.vy * dt; m.position.z += s.vz * dt;
      if (s.spin) { m.rotation.x += s.spin * dt; m.rotation.y += s.spin * 0.6 * dt; }
      if (Math.random() < 0.5) FX.spark(m.position.x, m.position.y, m.position.z, s.color);
      const d = Math.hypot(m.position.x - P.x, m.position.y - 1.2, m.position.z - P.z);
      let dead = s.life <= 0 || m.position.y < 0.1 || m.position.x < bd.x1 - 1 || m.position.x > bd.x2 + 1 || m.position.z < bd.z1 - 1 || m.position.z > bd.z2 + 1;
      if (!dead && d < 0.85) { if (hurtPlayer(s.dmg, m.position.x - s.vx, m.position.z - s.vz, false) !== false || P.state !== 'roll') dead = true; }
      if (dead) { FX.burst(m.position.x, m.position.y, m.position.z, 10, s.color, 3); m.visible = false; shots.splice(i, 1); }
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
    const b = W.bounds;
    x = clamp(x, b.x1 + rad, b.x2 - rad); z = clamp(z, b.z1 + rad, b.z2 - rad);
    for (const [cx, cz, cr] of W.circles) { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), m = cr + rad; if (d < m && d > 0) { x = cx + dx / d * m; z = cz + dz / d * m; } }
    for (const [x1, z1, x2, z2] of W.boxes) { if (x > x1 - rad && x < x2 + rad && z > z1 - rad && z < z2 + rad) {
      const o = [x - (x1 - rad), (x2 + rad) - x, z - (z1 - rad), (z2 + rad) - z], mi = o.indexOf(Math.min(...o));
      if (mi === 0) x = x1 - rad; else if (mi === 1) x = x2 + rad; else if (mi === 2) z = z1 - rad; else z = z2 + rad; } }
    if (W.extra) [x, z] = W.extra(x, z, rad);
    return [x, z];
  }
  function updateRitual(dt) {
    const R = stage.ritual; if (!R) return;
    const chan = bosses.some(b => b.state === 'channel');
    ritual = Math.min(1, ritual + dt / R.dur * (chan ? R.chanK || 4 : 1));
    W.ritualK = ritual;
    if (ritual >= 1 && P.state !== 'dead') { P.state = 'dead'; P.t = 0; A.crack(); flashA = 1; shake = 1; die(R.lose); }
  }

  /* ---------------- end states ---------------- */
  function die(how) {
    slowmo = 0.3; A.fightMusic(false); A.death(); P.lockT = null;
    setTimeout(() => { slowmo = 1; }, 1500);
    setTimeout(() => endScreen(false, how), 1700);
  }
  function endChapter(o) {  // called by chapter scripts when the chapter is won
    save(o.unlock);
    endScreen(true, o);
  }
  function endScreen(won, o = {}) {
    mode = won ? 'win' : 'dead'; root.classList.remove('play', 'cine'); barEls.forEach(x => x.e.classList.remove('on')); objective(null);
    if (document.pointerLockElement) document.exitPointerLock();
    $('g-tip').classList.remove('on'); tipTimer = 0; unsay(); marker.visible = false;
    const e = $('g-end'); e.classList.toggle('win', won);
    const mocks = CH.mocks || ['A clerk, after all.'];
    e.querySelector('.big').textContent = o.big || (won ? 'Cleared' : 'Fallen');
    e.querySelector('.k').textContent = o.k || (won ? '' : '斃れる');
    e.querySelector('p').textContent = o.p || (won || !mocks.length ? '' : 'Ryōmen Sukuna: "' + mocks[Math.floor(Math.random() * mocks.length)] + '"');
    const nx = o.next && CHAPTERS[o.next];
    e.querySelector('.next').textContent = nx ? 'Unlocked: ' + nx.label + ' · ' + nx.title : '';
    const acts = e.querySelector('.acts');
    acts.innerHTML = won ? (nx ? `<button class="gb p" data-e="next">Continue to ${nx.label}</button>` : '') + `<button class="gb${nx ? '' : ' p'}" data-e="menu">Return to title</button>` + (o.replay !== false ? '<button class="gb" data-e="again">Replay fight</button>' : '')
      : '<button class="gb p" data-e="again">Try again</button><button class="gb" data-e="menu">Return to title</button>';
    acts.querySelectorAll('button').forEach(b => b.addEventListener('click', () => b.dataset.e === 'again' ? retry() : b.dataset.e === 'next' ? exit(o.next) : exit()));
    e.classList.add('on'); setTimeout(() => { const f = acts.querySelector('button'); if (f) f.focus({preventScroll: true}); }, 1700);
  }
  // progress: which chapters are unlocked / cleared, and where Continue should take you
  function save(unlock) {
    try {
      const c = JSON.parse(localStorage.getItem('skg-progress') || '{}');
      const un = new Set(c.unlocked || []), cl = new Set(c.cleared || []); un.add(CH.id);
      let last = CH.id;
      if (unlock !== undefined) { cl.add(CH.id); const list = [].concat(unlock || []); list.forEach(u => un.add(u)); if (list[0]) last = list[0]; }
      localStorage.setItem('skg-progress', JSON.stringify({...c, reached: true, last, unlocked: [...un], cleared: [...cl]}));
    } catch (_) {}
  }

  /* ================= ANIMATION ================= */
  const AP = newPose(); let lastGhost = 0;
  function animateJosiah(dt) {
    const J = jFight;
    const inCine = mode === 'cut' || P.state === 'cine';  // a cutscene pose holds through the end screen
    J.holder.visible = !(inCine && P.cine === 'hidden');
    const st = inCine ? 'cine:' + P.cine : P.state;
    const o = newPose(); stance(o, time);
    let rate = 14, ghostEvery = 0, directHip = false, directYaw = false;
    const moving = P.speed > 0.2 && (st === 'move' || st === 'heal' || st === 'cine:walk' || st === 'cine:run');
    if (moving) {
      if (st === 'cine:walk') { P.phase += dt * P.speed * 3.0; walkPose(o, P.phase, P.speed / 2.4); rate = 18; }
      else { P.phase += dt * P.speed * 2.1; const amt = Math.min(1, P.speed / TUNE.walk);
        if (P.lockT && st === 'move') strafePose(o, P.phase, amt, P.localMove[0], P.localMove[1]); else runPose(o, P.phase, amt); rate = 18;
        if (st === 'move' && !P.lockT && P.speed > 3.6) ghostEvery = 0.14; }
    }
    switch (st) {
      case 'cine:wait': crossedPose(o, time); rate = 6; break;
      case 'cine:idle': relaxed(o, time); o.Head[1] += P.look * 0.6; o.Neck[1] += P.look * 0.3; break;
      case 'cine:sit': sitPose(o, time, P.look); rate = 8; break;
      case 'cine:lie': downPose(o, 1, 0); o.Head[1] = P.look * 0.6; rate = 8; break;
      case 'cine:down': downPose(o, 1, 0); rate = 22; break;
      case 'cine:rise': downPose(o, 1, P.riseK || 0); rate = 30; ghostEvery = 0.05; break;
      case 'cine:ready': readyPose(o, time); break;
      case 'cine:roll': rollPose(o, clamp(P.rollK, 0, 1)); rate = 30; directHip = true; ghostEvery = 0.04; break;
      case 'cine:hurt': hurtPose(o, 0.21); rate = 18; break;
      case 'cine:kneel': kneelPose(o, time, P.up || 0); rate = 6; break;
      case 'cine:summon': summonPose(o, time, P.strain || 0); rate = 16; break;
      case 'cine:stare': starePose(o, time); rate = 8; break;
      case 'cine:heavy': heavyPose(o, P.riseK * TUNE.heavy.dur, TUNE.heavy); rate = 26; break;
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
    const L = P.lockT;
    if (L && mode === 'play' && st === 'move') { const hy = clamp(wrap(facingTo(L.x, L.z) - P.yaw), -0.6, 0.6); o.Head[1] += hy * 0.6; o.Neck[1] += hy * 0.4; }
    for (const n of BN) {
      const c = AP[n], g = o[n], b = J.bones[n];
      for (let i = 0; i < 3; i++) { c[i] = g[i] + wrap(c[i] - g[i]); c[i] = (directHip && n === 'Hips' && i === 0) ? g[i] : damp(c[i], g[i], rate, dt); }
      if (b) b.rotation.set(c[0], c[1], c[2]);
    }
    AP.hipY = directHip ? o.hipY : damp(AP.hipY, o.hipY, rate, dt);
    AP.yawOff = directYaw ? o.yawOff : AP.yawOff + wrap(o.yawOff - AP.yawOff) * (1 - Math.exp(-rate * dt));
    if (J.bones.Hips) J.bones.Hips.position.y = HIP0 + AP.hipY;
    J.holder.position.set(P.x, (inCine ? P.cineY : 0) + (P.air || 0), P.z); J.holder.rotation.y = P.yaw + AP.yawOff;
    J.can.visible = st === 'heal'; J.phone.visible = st === 'flash' || P.phoneOut;
    J.holder.updateMatrixWorld(true);
    if (ghostEvery && !CH.chainless && time - lastGhost >= ghostEvery) { lastGhost = time; ghosts.spawn(); }
  }
  function animateChains(dt) {
    const J = jFight, V = THREE.Vector3;
    if (mode === 'cut' || P.state === 'cine') {
      const k = P.chainsK;
      if (k <= 0) { chainR.hide(); chainL.hide(); }
      else for (const [ch, side] of [[chainR, 1], [chainL, -1]]) {
        const hand = (side > 0 ? J.handR : J.handL)(new V());
        const a = time * 3 + (side > 0 ? 0 : Math.PI);
        const end = new V(P.x + Math.cos(a) * 1.1 * k, P.cineY + 0.4 + k * 1.6 + Math.sin(time * 2 + side) * 0.3, P.z + Math.sin(a) * 1.1 * k);
        ch.bezier(hand, end.clone().lerp(hand, 0.5).add(new V(0, 0.6, 0)), end, k);
        if (Math.random() < 0.4 * k) FX.spark(P.x + rnd(-0.6, 0.6), rnd(0.6, 2), P.z + rnd(-0.6, 0.6), 0xffc34a);
      }
      trailR.update(null, dt, cam); trailL.update(null, dt, cam); return;
    }
    if (CH.chainless) { chainR.hide(); chainL.hide(); trailR.update(null, dt, cam); trailL.update(null, dt, cam); return; }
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
  function animateBosses(dt) {
    for (const B of bosses) {
      const D = B.demon;
      D.root.visible = B.state !== 'hidden' && B.state !== 'gone';
      if (!D.root.visible) continue;
      D.root.position.set(B.x, B.y, B.z); D.root.rotation.y = B.yaw; D.root.scale.setScalar(B.scale);
      D.root.rotation.x = damp(D.root.rotation.x, B.lean + (B.state === 'stagger' ? 0.35 : 0), 8, dt);
      D.update(time, dt, B);
      D.setGlow(B.glow, B.flash, B.reveal);
    }
  }

  /* ---------------- camera ---------------- */
  function updateCamera(dt) {
    if (mode !== 'cut') {
      const tgt = new THREE.Vector3(P.x, P.state === 'down' || P.state === 'dead' ? 0.9 : 1.55, P.z);
      const L = P.lockT && visible(P.lockT) ? P.lockT : null;
      // tall bosses (Sukuna is over four metres) pull the camera back and lower, looking up at them
      const tall = L ? clamp(((L.cfg.lockY || 2) * L.scale + L.y - 2.2) / 1.4, 0, 1) : 0;
      if (L) { const want = Math.atan2(L.x - P.x, L.z - P.z); camYaw = dampA(camYaw, want, 6, dt); camPitch = damp(camPitch, lerp(0.26, 0.06, tall), 4, dt); }
      else if (P.speed > 1 && !mouseLocked && !camTouch && !isTouch) camYaw = dampA(camYaw, P.yaw, 0.8, dt);
      tallK = damp(tallK, tall, 3, dt);
      // near walls the camera first swings round Josiah towards open space, then shortens its arm only as a last resort
      const cp = Math.cos(camPitch), fit = W.camClamp || (v => { const b = W.bounds; v.x = clamp(v.x, b.x1 - 0.6, b.x2 + 0.6); v.z = clamp(v.z, b.z1 - 0.6, b.z2 + 0.6); });
      const place = (yaw, d) => camPos.set(tgt.x - Math.sin(yaw) * cp * d, clamp(tgt.y + Math.sin(camPitch) * d + 0.3, 0.3, 6.5), tgt.z - Math.cos(yaw) * cp * d);
      const fits = (yaw, d) => { place(yaw, d); v3b.copy(camPos); fit(v3b); return v3b.distanceToSquared(camPos) < 1e-4; };
      let best = 0, bestD = 0;
      for (const off of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4]) {
        let d = camDist + tallK * 2.4; while (d > 1.6 && !fits(camYaw + off, d)) d -= 0.3;
        if (d > bestD + 0.5) { bestD = d; best = off; }
        if (d >= 3.6) break;
      }
      camYawOff = dampA(camYawOff, best, 4, dt); armLen = damp(armLen, bestD, bestD < armLen ? 12 : 3, dt);
      place(camYaw + camYawOff, armLen); fit(camPos);
      if (L) camLook.copy(tgt).lerp(v3.set(L.x, lerp(1.7, (L.cfg.lockY || 2) * L.scale * 0.95, tallK) + L.y, L.z), lerp(0.35, 0.5, tallK)); else camLook.copy(tgt);
    }
    cam.position.copy(camPos);
    if (shake > 0) { const s = shake * shake * 0.18; cam.position.x += rnd(-s, s); cam.position.y += rnd(-s, s); cam.position.z += rnd(-s, s); shake = Math.max(0, shake - dt * 2.2); }
    cam.lookAt(camLook);
  }

  /* ---------------- HUD ---------------- */
  const els = {hp: root.querySelector('.hp .val'), hpl: root.querySelector('.hp .lag'), st: root.querySelector('.st .val'),
    cof: $('g-coffee'), cof2: $('g-coffee2'), fcd: $('g-flashcd'), fcd2: $('g-flashcd2'), gold: $('g-gold'), lock: $('g-lock'), hurt: $('g-hurt'), white: $('g-white'), rit: root.querySelector('#g-obj .rit i')};
  function updateHUD(dt) {
    els.hp.style.transform = `scaleX(${P.hp / PL.hp})`; els.hpl.style.transform = `scaleX(${P.hpLag / PL.hp})`;
    els.st.style.transform = `scaleX(${P.st / TUNE.st})`;
    for (const x of barEls) {
      const b = x.b;
      if (stage && stage.kind === 'escape') { const k = stage.progress ? stage.progress(G) : 0; x.val.style.transform = `scaleX(${k})`; x.dmg.textContent = Math.round(k * 100) + '%'; x.dmg.style.opacity = 1; continue; }
      x.val.style.transform = `scaleX(${b.hp / b.cfg.hp})`; x.lag.style.transform = `scaleX(${b.hpLag / b.cfg.hp})`;
      x.dmg.textContent = b.dmgShow ? String(b.dmgShow) : ''; x.dmg.style.opacity = b.dmgShow ? 1 : 0;
      x.e.style.opacity = b.state === 'gone' ? 0.35 : '';
    }
    if (stage && stage.ritual) els.rit.style.transform = `scaleX(${ritual})`;
    els.cof.textContent = P.coffee; els.cof2.textContent = '×' + P.coffee;
    const f = (P.flashCd / TUNE.flash.cd * 100).toFixed(1) + '%'; els.fcd.style.height = f; els.fcd2.style.height = f;
    const L = P.lockT, showLock = L && mode === 'play' && visible(L);
    els.lock.classList.toggle('on', !!showLock);
    if (showLock) { v3.set(L.x, (L.cfg.lockY || 2.0) * L.scale + L.y, L.z).project(cam); els.lock.style.transform = `translate(${(v3.x * 0.5 + 0.5) * innerWidth}px,${(-v3.y * 0.5 + 0.5) * innerHeight}px)`; }
    hurtA = Math.max(0, hurtA - dt * 1.8); els.hurt.style.opacity = Math.max(hurtA, P.hp < 30 && mode === 'play' ? 0.35 + Math.sin(time * 4) * 0.1 : 0);
    flashA = Math.max(0, flashA - dt * 2.2); els.white.style.opacity = flashA;
    goldA = Math.max(0, goldA - dt * 1.6); els.gold.style.opacity = goldA;
    if (popT > 0) { popT -= dt; if (popT <= 0) $('g-pop').classList.remove('on'); }
    if (subTimer > 0) { subTimer -= dt; if (subTimer <= 0) unsay(); }
    if (tipTimer > 0) { tipTimer -= dt; if (tipTimer <= 0) $('g-tip').classList.remove('on'); }
  }

  /* ================= the context the chapter scripts drive ================= */
  const G = {THREE, P, B: BYID, bosses, W, FX, A, cam, camPos, camLook, TUNE, shot, say, unsay, phone, title, nameCard, pop, objective, runCut, beginPlay, endChapter, ringFX, ghosts,
    startQTE, qteResult: null, qteAtT: null, save, finishCut: () => { if (cut) finishCut(); },
    get time() { return time; }, get ritual() { return ritual; },
    flash(a) { flashA = Math.max(flashA, a); }, shake(a) { shake = Math.max(shake, a); }, fov(a) { fovKick = a; }, slow(a) { slowmo = a; },
    activate(b, o) { Object.assign(b, {active: true, state: 'idle', t: 0, think: 1.2, scale: b.cfg.scale || 1, y: b.cfg.hover === undefined ? 0.4 : b.cfg.hover, lean: 0, glow: 0.5}, o || {}); b.demon.setOpacity(1); },
    cine(b, o) { Object.assign(b, {state: 'cine'}, o); },
    hand(side, out) { return (side > 0 ? jFight.handR : jFight.handL)(out); }};

  /* ================= LOOP ================= */
  const clock = new THREE.Clock();
  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!paused) tick(dt);
    renderFrame();
  }
  function tick(dt) {
    const raw = dt;
    if (hitstop > 0) { hitstop -= dt; dt *= 0.06; }
    dt *= slowmo;
    time += dt;
    qteUpdate(raw);
    if (mode === 'cut') { pollPad(); cutUpdate(dt); }
    else if (mode === 'play') {
      updatePlayer(dt);
      for (const b of bosses) if (b.active && mode === 'play' && b.state !== 'gone') updateBoss(b, dt);
      updateShots(dt); updateRings(dt);
      if (mode === 'play' && stage) {
        if (explore) updateExplore(dt);
        if (stage.ritual) updateRitual(dt);
        if (stage.kind === 'escape' && stage.reached && stage.reached(G) && P.state !== 'dead') { A.fightMusic(false); stage.win(G); }
        if (stage.update) stage.update(G, dt);
      }
      const c = collide(P.x, P.z, 0.45); P.x = c[0]; P.z = c[1];
      for (const B of bosses) {
        if (!visible(B) || B.state === 'dying') continue;
        const dx = P.x - B.x, dz = P.z - B.z, d = Math.hypot(dx, dz), m = 1.25 * B.scale;
        if (d < m && d > 0.001 && P.state !== 'roll') { const pu = (m - d); P.x += dx / d * pu * 0.7; P.z += dz / d * pu * 0.7; B.x -= dx / d * pu * 0.3; B.z -= dz / d * pu * 0.3; }
      }
    } else { updateRings(dt); updateShots(dt); for (const b of bosses) if (b.state === 'dying') updateBoss(b, dt); if (P.state === 'dead') P.t += dt; }
    W.update(time, dt);
    animateJosiah(dt); animateBosses(dt); animateChains(dt); ghosts.update(dt);
    fovKick = damp(fovKick, 0, 5, dt); cam.fov = baseFov + fovKick; cam.updateProjectionMatrix();
    FX.update(dt, S.emb, W.bounds);
    W.flashLight.intensity = Math.max(0, W.flashLight.intensity - dt * 200);
    updateCamera(dt); updateHUD(dt);
  }
  function renderFrame() { if (S.glow) comp.render(); else renderer.render(scene, cam); }

  function exit(next) {
    if (!running) return;
    running = false; A.stop();
    removeEventListener('keydown', onKey); removeEventListener('keyup', onKeyUp); removeEventListener('mousemove', onMM);
    removeEventListener('pointermove', onPM); removeEventListener('pointerup', onPU); removeEventListener('pointercancel', onPU);
    removeEventListener('resize', resize); document.removeEventListener('pointerlockchange', onPL);
    if (document.pointerLockElement) document.exitPointerLock();
    renderer.dispose(); root.remove(); style.remove();
    if (opts.onExit) opts.onExit(next);
  }

  // test hooks
  window.__skg = {P, B: BYID, bosses, G, step: sec => { for (let i = 0; i < sec / 0.05 && running; i++) tick(0.05); }, get mode() { return mode; }, get stage() { return stageId; }, get cutT() { return cutT; }, skip: skipCut, push, exit, retry, play: beginPlay,
    hurt: (d) => hurtPlayer(d, P.x - 1, P.z, false), setT: t => { cutT = t; }, tune: TUNE, togglePause, chapter: CH.id, qte: () => qte, finish: id => { const b = BYID[id]; if (b && b.active && b.state !== 'gone' && b.state !== 'dying') { b.hp = 0; setBoss(b, 'dying'); } }, setRitual: v => { ritual = v; }};

  save();
  A.ambient(true, W.ambient || 'rain');
  if (opts.skipIntro && CH.firstStage) beginPlay(CH.firstStage); else runCut('intro');
  A.resume();
  requestAnimationFrame(loop);
  return {exit};
}
