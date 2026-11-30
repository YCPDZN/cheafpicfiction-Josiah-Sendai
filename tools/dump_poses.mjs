import * as P from '../poses.js';
const L={a0:.19,a1:.33,dur:.6}, S={a0:.22,a1:.5,dur:.85}, D={a0:.07,a1:.28,dur:.55}, H={dur:1.15};
const mk=(f,air=0)=>{const o=P.newPose(); P.stance(o,0); f(o); return {o,air};};
const out={
 'stance':mk(o=>{}),
 'crossed':mk(o=>P.crossedPose(o,0)),
 'run':mk(o=>P.runPose(o,Math.PI/2,1)),
 'whip wind':mk(o=>P.whipPose(o,'R',.17,L)),
 'whip snap':mk(o=>P.whipPose(o,'R',.33,L)),
 'spin':mk(o=>P.spinPose(o,.36,S)),
 'dash':mk(o=>P.dashPose(o,.2,D)),
 'leap':mk(o=>P.heavyPose(o,.36,H),P.heavyAir(.36)),
 'landing':mk(o=>P.heavyPose(o,.62,H)),
 'roll':mk(o=>P.rollPose(o,.4)),
 'heal':mk(o=>P.healPose(o,.7,1.35)),
 'flash':mk(o=>P.flashPose(o,.3)),
 'knocked':mk(o=>P.downPose(o,1,0)),
 'kip-up':mk(o=>P.downPose(o,1,.5)),
};
console.log(JSON.stringify(out));
