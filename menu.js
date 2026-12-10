/* Main menu scene: Josiah in the red-black void with golden chains circling him.
   S.mode (set by index.html from the save) picks the scene: 'sukuna' and 'hunt' are this one, arms folded;
   'vengeful' (after the hospital ending) has no chains, no gold light, and Josiah standing with his fists clenched.
   Runs after the classic script in index.html has set up window.SKG. Bundled into skg.bundle.js. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {loadScript} from './kit.js';
{
const S=window.SKG, host=document.getElementById('scene');
let renderer;
try{ renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'}); }catch(e){ window.hideLoader(); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
host.appendChild(renderer.domElement);

const scene=new THREE.Scene();
scene.background=new THREE.Color(0x070203); scene.fog=new THREE.FogExp2(0x1a0306,0.085);
const pm=new THREE.PMREMGenerator(renderer); scene.environment=pm.fromScene(new RoomEnvironment(),0.04).texture; scene.environmentIntensity=0.35;
const cam=new THREE.PerspectiveCamera(30,1,0.1,100);

/* lights: dim cool key, hard red rim from behind, gold bounce from the chains */
scene.add(new THREE.HemisphereLight(0x5a2a2a,0x080102,0.6));
const key=new THREE.SpotLight(0xffe2d0,26,14,0.5,0.6,1.4); key.position.set(-2.6,4.2,3.6); key.target.position.set(0,1.3,0); key.castShadow=true; key.shadow.mapSize.set(1024,1024); key.shadow.bias=-0.0004; scene.add(key,key.target);
const rimL=new THREE.PointLight(0xff1a24,30,9,1.6); rimL.position.set(-1.6,2.4,-1.8); scene.add(rimL);
const rimR=new THREE.PointLight(0xc4101a,26,9,1.6); rimR.position.set(1.8,1.6,-1.5); scene.add(rimR);
const goldL=new THREE.PointLight(0xffb44a,4,4,2); goldL.position.set(0,1.2,1.2); scene.add(goldL);

/* ground: black glass with a red pool */
const floor=new THREE.Mesh(new THREE.CircleGeometry(14,64),new THREE.MeshStandardMaterial({color:0x0b0204,roughness:0.35,metalness:0.6}));
floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; scene.add(floor);
const pool=new THREE.Mesh(new THREE.CircleGeometry(2.2,64),new THREE.MeshBasicMaterial({color:0x8a0610,transparent:true,opacity:0.35,blending:THREE.AdditiveBlending,depthWrite:false,
  map:(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'#fff');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})()}));
pool.rotation.x=-Math.PI/2; pool.position.y=0.005; scene.add(pool);

/* golden chains: instanced oval links flowing along tilted loops round Josiah */
const linkGeo=new THREE.TorusGeometry(0.07,0.019,10,28); linkGeo.scale(1.55,1,1);
const gold=new THREE.MeshStandardMaterial({color:0xe0a843,metalness:1,roughness:0.24,emissive:0x2a1400,envMapIntensity:2.2});
const chains=[
  {R:1.05,y:1.25,h:0.55,ph:0.0,sp:0.42,tilt:0.0},
  {R:1.32,y:0.9,h:0.8,ph:2.1,sp:-0.32,tilt:0.0},
  {R:1.6,y:1.8,h:0.45,ph:4.0,sp:0.24,tilt:0.0}].map(c=>{
  const pts=[]; for(let i=0;i<72;i++){const a=i/72*Math.PI*2, r=c.R*(1+0.07*Math.sin(a*3+c.ph)); pts.push(new THREE.Vector3(Math.cos(a)*r, c.y+c.h*Math.sin(a+c.ph)+0.08*Math.sin(a*5), Math.sin(a)*r*0.85));}
  const curve=new THREE.CatmullRomCurve3(pts,true); const L=curve.getLength(), step=0.19, n=Math.floor(L/step);
  const mesh=new THREE.InstancedMesh(linkGeo,gold,n); mesh.castShadow=true; mesh.frustumCulled=false; scene.add(mesh);
  return {...c,curve,L,step:L/n,n,mesh,off:0};});
const m4=new THREE.Matrix4(), vT=new THREE.Vector3(), vN=new THREE.Vector3(), vB=new THREE.Vector3(), up=new THREE.Vector3(0,1,0), pos=new THREE.Vector3();
function placeChains(dt,boost){
  for(const c of chains){ c.off=(c.off+dt*c.sp*(1+boost*3)+c.L)%c.L;
    for(let i=0;i<c.n;i++){ const u=((i*c.step+c.off)%c.L)/c.L; c.curve.getPointAt(u,pos); c.curve.getTangentAt(u,vT);
      vN.crossVectors(vT,up).normalize(); vB.crossVectors(vN,vT).normalize();
      if(i&1) m4.makeBasis(vT,vB,vN.negate()); else m4.makeBasis(vT,vN,vB);
      m4.setPosition(pos); c.mesh.setMatrixAt(i,m4); }
    c.mesh.instanceMatrix.needsUpdate=true; }
}

/* embers */
const EN=260, eg=new THREE.BufferGeometry(), ep=new Float32Array(EN*3), ev=new Float32Array(EN);
for(let i=0;i<EN;i++){ ep[i*3]=(Math.random()-.5)*7; ep[i*3+1]=Math.random()*4; ep[i*3+2]=-Math.random()*4-0.5+Math.random()*2; ev[i]=0.15+Math.random()*0.35; }
eg.setAttribute('position',new THREE.BufferAttribute(ep,3));
const embers=new THREE.Points(eg,new THREE.PointsMaterial({color:0xff3b2a,size:0.035,transparent:true,opacity:0.85,blending:THREE.AdditiveBlending,depthWrite:false}));
scene.add(embers);

/* post */
const comp=new EffectComposer(renderer); comp.addPass(new RenderPass(scene,cam));
const bloom=new UnrealBloomPass(new THREE.Vector2(1,1),0.55,0.5,0.62); comp.addPass(bloom); comp.addPass(new OutputPass());

/* Josiah: load the supplied model and fold his arms across his chest */
let josiah=null, head=null, chest=null, spine=null, arms={};
function crossArms(root){
  // pose the rig's shoulders and elbows into folded arms
  const pose={_L:{fwd:-0.3,out:-0.12,dir:[1,0.1,0.38]},_R:{fwd:-0.38,out:0.12,dir:[-1,0.2,0.46]}}, down=new THREE.Vector3(0,-1,0);
  for(const s in pose){ const p=pose[s], ua=root.getObjectByName('UpperArm'+s), fa=root.getObjectByName('ForeArm'+s); if(!ua||!fa) continue;
    const qu=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),p.fwd).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),p.out));
    const dl=new THREE.Vector3(...p.dir).normalize().applyQuaternion(qu.clone().invert());
    const axis=new THREE.Vector3().crossVectors(down,dl), ang=Math.atan2(axis.length(),down.dot(dl)); axis.normalize();
    ua.quaternion.copy(qu); fa.quaternion.setFromAxisAngle(axis,ang); }
}
(async()=>{
  try{
    if(!window.JOSIAH_GLB) await loadScript('assets/josiah.js');
    const bin=Uint8Array.from(atob(window.JOSIAH_GLB),c=>c.charCodeAt(0)).buffer;
    const gltf=await new GLTFLoader().parseAsync(bin,'');
    josiah=gltf.scene; crossArms(josiah); chest=josiah.getObjectByName('Chest');
    josiah.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.receiveShadow=true; o.frustumCulled=false; } });
    head=josiah.getObjectByName('Head'); spine=josiah.getObjectByName('Spine'); josiah.rotation.y=-0.22; scene.add(josiah);
    for(const n of ['UpperArm_L','UpperArm_R','ForeArm_L','ForeArm_R']){ const b=josiah.getObjectByName(n); if(b) arms[n]={b,crossed:b.quaternion.clone()}; }
    mode=null;
  }catch(e){ console.warn('model failed',e); }
  window.hideLoader();
})();

/* the scene for each menu mode */
let mode=null;
const fist=new THREE.Quaternion(), eu=new THREE.Euler();
function applyMode(m){
  mode=m; const v=m==='vengeful';
  for(const c of chains) c.mesh.visible=!v;
  pool.material.color.set(v?0xb0040c:0x8a0610); pool.material.opacity=v?0.5:0.35;
  if(!josiah) return;
  josiah.rotation.y=v?-0.05:-0.22;
  // vengeful: arms down at his sides, a little out from the body, elbows bent, fists clenched; otherwise folded
  const set=(n,x,z)=>{ const a=arms[n]; if(!a) return; if(v) a.b.quaternion.setFromEuler(eu.set(x,0,z)); else a.b.quaternion.copy(a.crossed); };
  set('UpperArm_L',0.12,-0.2); set('UpperArm_R',0.12,0.2); set('ForeArm_L',-0.4,0); set('ForeArm_R',-0.4,0);
  if(spine) spine.rotation.x=v?0.1:0;
}

/* framing: Josiah right of the menu on wide screens, centred above it on phones */
let narrow=false;
function resize(){ const w=host.clientWidth,h=host.clientHeight; renderer.setSize(w,h); comp.setSize(w,h); bloom.setSize(w,h);
  cam.aspect=w/h; narrow=w<=700||w/h<0.8;
  if(narrow){ cam.fov=34; cam.clearViewOffset(); } else { cam.fov=28; cam.setViewOffset(w,h,-w*0.17,0,w,h); }
  cam.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(host); resize();

const clock=new THREE.Clock(); let lash=0, t=0;
function frame(){
  if(S.paused){ clock.getDelta(); requestAnimationFrame(frame); return; }
  const dt=Math.min(clock.getDelta(),0.05); t+=dt; const slow=S.mot?0.35:1;
  if(S.lash){ lash=1; S.lash=0; } lash=Math.max(0,lash-dt*1.6);
  if(S.mode!==mode) applyMode(S.mode); const venge=mode==='vengeful';
  if(S.pulse){ if(!venge) goldL.intensity=9; S.pulse=0; } goldL.intensity+= ((venge?0:4)-goldL.intensity)*Math.min(1,dt*4);
  placeChains(dt*slow,lash);
  embers.visible=S.emb;
  if(S.emb){ for(let i=0;i<EN;i++){ let y=ep[i*3+1]+ev[i]*dt*slow; if(y>4.2) y=0; ep[i*3+1]=y; ep[i*3]+=Math.sin(t*0.7+i)*0.0015*slow; } eg.attributes.position.needsUpdate=true; }
  if(josiah){ josiah.position.y=Math.sin(t*1.3)*0.006;
    if(venge){
      // head lowered, glaring out from under his brow; heavy breathing; fists trembling
      if(head){ head.rotation.y=0.05*Math.sin(t*0.31*slow); head.rotation.x=0.24+0.015*Math.sin(t*0.5); }
      if(chest) chest.rotation.x=0.09+0.045*Math.sin(t*2.4);
      for(const s of ['L','R']){ const a=arms['ForeArm_'+s]; if(a) a.b.rotation.x=-0.4+Math.sin(t*31+(s==='L'?0:1.7))*0.012; }
    } else {
      if(head){ head.rotation.y=0.18*Math.sin(t*0.23*slow)+0.06*Math.sin(t*0.71*slow); head.rotation.x=0.05+0.02*Math.sin(t*0.4); }
      if(chest) chest.rotation.x=0.025*Math.sin(t*1.6); } }
  const dist=narrow?7.0:6.2, sway=S.mot?0:0.25;
  cam.position.set(Math.sin(t*0.11)*sway, narrow?1.9:1.55, dist+Math.cos(t*0.09)*sway*0.4); cam.lookAt(0,narrow?1.5:1.3,0);
  rimL.intensity=(venge?42:30)+Math.sin(t*2.3)*3+lash*30; rimR.intensity=venge?34:26; key.intensity=venge?18:26;
  if(S.glow) comp.render(); else renderer.render(scene,cam);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
}
