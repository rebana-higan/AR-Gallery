import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {hoverClip,polishRobot,createStation} from './blastrizer.js';
import {horizontalFloor,walkPath,driftLoop} from './world-ar.js';
import {supportsQuickLook,openQuickLook,resetQuickLook} from './quick-look.js?v=16';

const $=id=>document.getElementById(id);
const config=[
 {key:'godzilla',name:'Godzilla',desc:'Original animation · 3 actions',category:'MONSTER',file:'Godzilla_Animated.glb',actions:[['walk','เดิน','↟'],['roar','คำราม','≋'],['atomic','พ่นลำแสง','✦']],view:[1.7,.3,.55]},
 {key:'zombie',name:'Cuts Cat',desc:'แมวขี้อ้อน',category:'HORROR',file:'Cuts_Cat.glb',actions:[['scare','แมวอ้อน','✦']],view:[-.14,.10,1.0]},
 {key:'ae86',name:'Toyota AE86',desc:'Fujiwara Tofu Shop · Drift Circuit',category:'AUTOMOTIVE',file:'AE86_Drift.glb',actions:[['drift','เริ่มดริฟต์','▶']],view:[-1.2,.32,.55]},
 {key:'fnaf',name:'FNAF Rewritten',desc:'Freddy · Bonnie · Chica',category:'LIVE SHOW',file:'FNAF_Rewritten.glb',actions:[['show','เริ่มการแสดง','▶']],view:[.0,.16,2.0]},
 {key:'gundam',name:'Gundam Barbatos',desc:'ASW-G-08 · 4th Form',category:'MECHA · SPACE',file:'Barbatos.glb',actions:[['02-Mace','คทา Mace','✦'],['03-Sword','ดาบ Sword','⚔'],['04-Cannon','ปืน Cannon','⊕']],view:[.12,.06,1]},
 {key:'blastrizer',name:'Dot Blastrizer',desc:'Space Station · 3 combat forms',category:'MECHA · SPACE',file:'Dot_Blastrizer.glb',actions:[['Blast Sword','Blast Sword','⚔'],['Dual Blade','Dual Blade','✦'],['Ragnarok Phase','Ragnarok Phase','⊕']],view:[0,.04,1]}
];
const file=name=>'./assets/models/'+name, sound=name=>'./assets/audio/'+name;
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(39,1,.025,150);
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});}
catch(e){$('loading').hidden=true;$('errorBox').hidden=false;$('errorText').textContent='เบราว์เซอร์หรืออุปกรณ์นี้ไม่รองรับ WebGL';throw e;}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.24;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.xr.enabled=true;
$('canvasHost').append(renderer.domElement);
const pmrem=new THREE.PMREMGenerator(renderer), roomEnv=new RoomEnvironment();scene.environment=pmrem.fromScene(roomEnv,.035).texture;roomEnv.dispose();pmrem.dispose();
scene.add(new THREE.HemisphereLight(0xd8e8ff,0x554a43,2.0));
const key=new THREE.DirectionalLight(0xfff1de,3.1);key.position.set(4,7,5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-5;key.shadow.camera.right=5;key.shadow.camera.top=5;key.shadow.camera.bottom=-5;key.shadow.normalBias=.025;scene.add(key);
const rim=new THREE.DirectionalLight(0xa0c7ff,2.0);rim.position.set(-4,3,-4);scene.add(rim);
const fill=new THREE.DirectionalLight(0xffffff,.8);fill.position.set(0,2,-1);scene.add(fill);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.08;controls.enablePan=true;controls.minPolarAngle=.12;controls.maxPolarAngle=Math.PI*.92;controls.minDistance=.45;controls.maxDistance=18;controls.rotateSpeed=.7;controls.zoomSpeed=.8;
const anchor=new THREE.Group();scene.add(anchor);const motionRoot=new THREE.Group();anchor.add(motionRoot);const normalized=new THREE.Group();motionRoot.add(normalized);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(18,18),new THREE.ShadowMaterial({opacity:.24}));ground.rotation.x=-Math.PI/2;ground.position.y=-.012;ground.receiveShadow=true;anchor.add(ground);
let catHall=null;
let moonGroup=null,spaceStation=null,blastIdle=null,blastHover=null,blastFinished=null;
const glowOnly={value:0},godCharge={value:-.25},godStrength={value:0};
let godMaterials=[],carParked=false,zombieCam=null,idleTime=0,walkPhase=0,godForwardYaw=0,worldAnchor=null,lastHit=null,arStarting=false,arPlacementToken=0,hasFloorReference=false;
const CAT_SHADOW=1.80, CAT_BLACKOUT=5.13, CAT_RETURN=6.40, CAT_REVEAL=6.58, CAT_LUNGE=.48;
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const catRed=new THREE.DirectionalLight(0xb9000b,0),catCyan=new THREE.DirectionalLight(0x91b7ed,0);
catRed.position.set(-4.3,2.0,.5);catCyan.position.set(4.1,3.2,3.1);
for(const light of [catRed,catCyan]){
 light.target.position.set(0,1.0,.2);light.castShadow=false;light.shadow.mapSize.set(1024,1024);
 Object.assign(light.shadow.camera,{left:-2.8,right:2.8,top:2.8,bottom:-2.8,near:.1,far:13});light.shadow.camera.updateProjectionMatrix();
 light.shadow.bias=-.00015;light.shadow.normalBias=.008;light.shadow.radius=1;
 scene.add(light,light.target);
}
let current=null,model=null,modelGroup=null,trackMesh=null,mixer=null,clips=[],bones=new Map(),rest=new Map(),box=null,rawSize=null,center=null,modelScale=1,modelHeight=1,loadToken=0,busy=false,anim=null,activeAction=null,baseAction=null,secondAction=null,stage=null,beam=null,smoke=null,smokeItems=[],returnPath=null,returnYaw=0,carYaw0=0,carYawEnd=0,carEnd=new THREE.Vector3(),carStart=new THREE.Vector3(),framePrev=performance.now(),clock=0,toastTimer,arMode='3d',stream=null,xrSession=null,hitSource=null,placed=false,reticle=null;
const loader=new GLTFLoader();
const media={music:new Audio(),effects:new Set(),muted:false,engine:null};
media.music.preload='auto';media.music.loop=false;media.music.volume=.64;
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3600);}
function stopAudio(){media.music.pause();media.music.removeAttribute('src');media.music.load();if(media.engine){media.engine.pause();media.engine=null;}for(const a of media.effects){a.pause();a.removeAttribute('src');}media.effects.clear();}
function fx(name,v=.55,loop=false){const a=new Audio(sound(name));a.volume=Math.min(.8,Math.max(0,v));a.muted=media.muted;a.loop=loop;media.effects.add(a);a.addEventListener('ended',()=>media.effects.delete(a),{once:true});a.play().catch(()=>media.effects.delete(a));return a;}
function startMusic(name,vol){const started=anim;media.music.src=sound(name);media.music.muted=media.muted;media.music.volume=vol;media.music.play().catch(e=>{if(anim===started&&e.name!=='AbortError'){stopAction();toast('เปิดเสียงไม่ได้ แต่โมเดลยังเคลื่อนไหวอัตโนมัติ');}});}
function setMuted(value){media.muted=value;media.music.muted=value;for(const a of media.effects)a.muted=value;$('muteBtn').ariaPressed=String(value);$('muteBtn').ariaLabel=value?'เปิดเสียง':'ปิดเสียง';$('muteBtn').innerHTML=value?'<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9H3Zm12 0 6 6m0-6-6 6"/></svg>':'<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9H3Zm13 0c2 2 2 4 0 6m3-9c4 4 4 8 0 12"/></svg>';}
$('muteBtn').onclick=()=>setMuted(!media.muted);
function resize(){const r=$('viewer').getBoundingClientRect();if(!renderer.xr.isPresenting){renderer.setSize(r.width,r.height,false);camera.aspect=r.width/Math.max(1,r.height);camera.updateProjectionMatrix();}}
new ResizeObserver(resize).observe($('viewer'));resize();
function menu(open){$('drawer').hidden=!open;$('drawerBackdrop').hidden=!open;$('menuBtn').ariaExpanded=String(open);}
$('menuBtn').onclick=()=>menu($('drawer').hidden);$('closeMenu').onclick=()=>menu(false);$('drawerBackdrop').onclick=()=>menu(false);
$('creditsBtn').onclick=()=>$('credits').showModal();document.querySelector('.dialog-close').onclick=()=>$('credits').close();
config.forEach((c,i)=>{const b=document.createElement('button');b.className='model-item';b.dataset.key=c.key;b.innerHTML='<span class="num">'+String(i+1).padStart(2,'0')+'</span><span><strong>'+c.name+'</strong><small>'+c.desc+'</small></span><span class="arrow">›</span>';b.onclick=()=>{menu(false);if(current?.key!==c.key||!model)selectModel(c);};$('modelMenu').append(b);});
function updateButtons(){for(const b of $('actionBar').children){b.disabled=busy||!model||(arMode==='xr'&&!placed);const is=anim?.key===b.dataset.id;b.classList.toggle('active',!!is);b.setAttribute('aria-pressed',String(!!is));b.querySelector('.label').textContent=is&&current.actions.length===1?(current.key==='zombie'?'หยุดเอฟเฟกต์':'หยุด / เล่นใหม่'):b.dataset.label;}syncExpandedActions();}
function setupUi(){const i=config.indexOf(current);$('modelName').textContent=current.name;$('modelDesc').textContent=current.desc;$('category').textContent=current.category;$('modelCount').textContent=String(i+1).padStart(2,'0')+' / '+String(config.length).padStart(2,'0');$('warning').hidden=current.key!=='zombie';$('actionBar').classList.toggle('gundam-actions',['gundam','blastrizer'].includes(current.key));$('actionBar').innerHTML='';$('actionBar').classList.toggle('single',current.actions.length===1);for(const [id,label,icon] of current.actions){const b=document.createElement('button');b.dataset.id=id;b.dataset.label=label;b.className='action';b.innerHTML='<span class="action-icon">'+icon+'</span><span class="label">'+label+'</span>';b.onclick=()=>startAction(id);$('actionBar').append(b);}for(const b of $('modelMenu').children)b.classList.toggle('selected',b.dataset.key===current.key);updateButtons();}
function disposeTree(node){if(!node)return;const g=new Set(),m=new Set(),t=new Set();node.traverse(o=>{if(o.geometry)g.add(o.geometry);if(o.material){for(const mt of Array.isArray(o.material)?o.material:[o.material]){m.add(mt);for(const v of Object.values(mt))if(v?.isTexture&&v!==scene.environment)t.add(v);}}});g.forEach(x=>x.dispose());m.forEach(x=>x.dispose());t.forEach(x=>{x.dispose();x.source?.data?.close?.();});}
function resetTransforms(){if(modelGroup){modelGroup.position.set(0,0,0);modelGroup.rotation.set(0,0,0);}for(const [b,p] of rest){b.position.copy(p.p);b.quaternion.copy(p.q);b.scale.copy(p.s);}model?.updateMatrixWorld(true);}
function getBone(n){return bones.get(n)||bones.get(THREE.PropertyBinding.sanitizeNodeName(n))||null;}
function bonePos(n,out=new THREE.Vector3()){const b=getBone(n);return b?b.getWorldPosition(out):null;}
function posRaw(n){const b=getBone(n);return b?modelGroup.worldToLocal(b.getWorldPosition(new THREE.Vector3())):null;}
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
function worldAxisRot(b,axis,angle){if(!b||!angle)return;const w=b.getWorldQuaternion(new THREE.Quaternion()),p=b.parent?.getWorldQuaternion(new THREE.Quaternion())||new THREE.Quaternion();const q=new THREE.Quaternion().setFromAxisAngle(axis.clone().normalize(),angle);b.quaternion.copy(p.invert().multiply(q).multiply(w));b.updateMatrixWorld(true);}
function rawAxisRot(name,axis,angle){const q=modelGroup.getWorldQuaternion(new THREE.Quaternion());worldAxisRot(getBone(name),axis.clone().applyQuaternion(q),angle);}
function aimBone(b,end,target){if(!b||!end)return;const start=b.getWorldPosition(V()),now=end.getWorldPosition(V()).sub(start),desired=target.clone().sub(start);if(now.lengthSq()<1e-10||desired.lengthSq()<1e-10)return;const d=new THREE.Quaternion().setFromUnitVectors(now.normalize(),desired.normalize());const w=b.getWorldQuaternion(new THREE.Quaternion()),p=b.parent.getWorldQuaternion(new THREE.Quaternion());b.quaternion.copy(p.invert().multiply(d).multiply(w));b.updateMatrixWorld(true);}
function solveArm(side,targetRaw,poleRaw){const upper=getBone('DEF-upper_arm.'+side),fore=getBone('DEF-forearm.'+side),hand=getBone('DEF-hand.'+side);if(!upper||!fore||!hand)return;const a=upper.getWorldPosition(V()),e=fore.getWorldPosition(V()),h=hand.getWorldPosition(V());const len1=a.distanceTo(e),len2=e.distanceTo(h);let goal=modelGroup.localToWorld(targetRaw.clone()),pole=modelGroup.localToWorld(poleRaw.clone());const dir=goal.clone().sub(a),d=Math.max(Math.abs(len1-len2)+.002,Math.min(len1+len2-.002,dir.length()));dir.normalize();goal=a.clone().addScaledVector(dir,d);const u=(len1*len1-len2*len2+d*d)/(2*d);let bend=pole.sub(a);bend.addScaledVector(dir,-bend.dot(dir));if(bend.lengthSq()<1e-9)bend=V(side==='L'?1:-1,0,0);bend.normalize();const elbow=a.clone().addScaledVector(dir,u).addScaledVector(bend,Math.sqrt(Math.max(0,len1*len1-u*u)));aimBone(upper,fore,elbow);aimBone(fore,hand,goal);}
function clench(side,strength){
 const hand=getBone('DEF-hand.'+side),i=getBone('DEF-f_index.01.'+side),p=getBone('DEF-f_pinky.01.'+side),mid=getBone('DEF-f_middle.01.'+side);if(!hand||!i||!p||!mid)return;
 const fw=mid.getWorldPosition(V()).sub(hand.getWorldPosition(V())).normalize(),ac=i.getWorldPosition(V()).sub(p.getWorldPosition(V())).normalize();
 const normal=fw.clone().cross(ac).normalize().multiplyScalar(side==='L'?1:-1);
 for(const finger of ['index','middle','ring','pinky'])for(let j=1;j<=2;j++){
   const b=getBone('DEF-f_'+finger+'.0'+j+'.'+side),end=getBone('DEF-f_'+finger+'.0'+(j+1)+'.'+side);if(!b||!end)continue;
   const start=b.getWorldPosition(V()),delta=end.getWorldPosition(V()).sub(start);
   const desired=delta.clone().addScaledVector(normal,delta.length()*strength*(j===1?.85:1.6));aimBone(b,end,start.clone().add(desired));
 }
}
function setMeshFlags(o){o.traverse(x=>{if(x.isMesh){x.castShadow=true;x.receiveShadow=true;if(x.isSkinnedMesh)x.frustumCulled=false;}});}
function makeStage(size,c){const g=new THREE.BoxGeometry(size.x*1.25,Math.max(size.y*.055,.05),size.z*1.35),m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.72});const o=new THREE.Mesh(g,m);o.position.set(c.x,-g.parameters.height/2,c.z);o.receiveShadow=true;o.castShadow=true;return o;}
function fitView(obj,dir,margin=1.12){
 obj.updateMatrixWorld(true);
 dir=dir.clone().normalize();const right=V(0,1,0).cross(dir).normalize(),up=dir.clone().cross(right).normalize();
 const points=[],b=new THREE.Box3().setFromObject(obj,true);
 obj.traverse(o=>{if(!o.isMesh||!o.visible||!o.geometry?.attributes.position)return;const n=o.geometry.attributes.position.count,step=Math.max(1,Math.floor(n/10000));for(let i=0;i<n;i+=step){const p=o.getVertexPosition(i,V()).applyMatrix4(o.matrixWorld);if(Number.isFinite(p.x))points.push(p);}});
 if(!points.length){for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])points.push(V(x,y,z));}
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;
 for(const p of points){const x=p.dot(right),y=p.dot(up),z=p.dot(dir);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);z0=Math.min(z0,z);z1=Math.max(z1,z);}
 const target=right.clone().multiplyScalar((x0+x1)/2).addScaledVector(up,(y0+y1)/2).addScaledVector(dir,(z0+z1)/2);
 const vf=Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),hf=vf*Math.max(.25,camera.aspect);let distance=0;
 for(const p of points){const d=p.clone().sub(target);distance=Math.max(distance,d.dot(dir)+Math.abs(d.dot(right))*margin/hf,d.dot(dir)+Math.abs(d.dot(up))*margin/vf);}
 distance=Math.max(.28,distance+.025);if(current.key==='fnaf')distance*=.88;
 // Recenter according to the actual perspective projection, not the empty corners of an AABB.
 for(let k=0;k<3;k++){let l=Infinity,r=-Infinity,dn=Infinity,upn=-Infinity;for(const p of points){const d=p.clone().sub(target),z=Math.max(.03,distance-d.dot(dir));const x=d.dot(right)/z,y=d.dot(up)/z;l=Math.min(l,x);r=Math.max(r,x);dn=Math.min(dn,y);upn=Math.max(upn,y);}target.addScaledVector(right,(l+r)*.5*distance).addScaledVector(up,(dn+upn)*.5*distance);}
 controls.target.copy(target);camera.position.copy(target).addScaledVector(dir,distance);controls.minDistance=distance*.18;controls.maxDistance=Math.max(12,distance*6);controls.update();
}
function resetView(){
 if(current?.key==='blastrizer'&&model){
   const distance=Math.max(5.25,5.55/Math.max(.58,camera.aspect));
   const target=V(.13,1.38,0),dir=V(0,.04,1).normalize();
   controls.target.copy(target);camera.position.copy(target).addScaledVector(dir,distance);
   controls.minDistance=2.2;controls.maxDistance=15;controls.update();return;
 }
 if(current?.key==='gundam'&&model&&moonGroup){
   const dir=V(...current.view).normalize();
   const target=V(.15,1.20,-.12);
   const distance=Math.max(4.78,5.25/Math.max(.70,camera.aspect));
   controls.target.copy(target);camera.position.copy(target).addScaledVector(dir,distance);
   controls.minDistance=1.1;controls.maxDistance=22;controls.update();return;
 }
 if(!current||!model||!box)return;
 if(current.key==='ae86'){
   const prev=baseAction?.time||0,vis=modelGroup.visible;modelGroup.visible=true;setCarTime(clips[0].duration-.001);fitView(trackMesh||model,V(...current.view),1.08);
   setCarTime(prev);modelGroup.visible=vis;return;
 }
 fitView(model,V(...current.view),current.key==='fnaf'?1.06:current.key==='godzilla'?1.48:1.14);
}
$('resetBtn').onclick=()=>{if(arMode==='xr'){if(anim&&current?.key==='zombie')stopAction();restartScan();}else resetView();};
let photoStarfield=null;
function buildStarfield(){
 const c=document.createElement('canvas');c.width=1200;c.height=900;const ctx=c.getContext('2d');
 ctx.fillStyle='#000';ctx.fillRect(0,0,c.width,c.height);let seed=7108;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<345;i++){
   const x=rand()*c.width,y=rand()*c.height,r=.35+Math.pow(rand(),4)*1.45,opacity=.24+rand()*.69;
   ctx.fillStyle='rgba(225,237,255,'+opacity+')';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
   if(r>1.55){const glow=ctx.createRadialGradient(x,y,0,x,y,6);glow.addColorStop(0,'rgba(185,213,255,.32)');glow.addColorStop(1,'rgba(185,213,255,0)');ctx.fillStyle=glow;ctx.fillRect(x-6,y-6,12,12);}
 }
 photoStarfield=c;
 $('viewer').style.setProperty('--starfield','url("'+c.toDataURL('image/png')+'")');
}
buildStarfield();
function makeMoon(gltf){
 const g=new THREE.Group();const m=gltf.scene;g.add(m);m.updateMatrixWorld(true);
 const b=new THREE.Box3().setFromObject(m,true),c=b.getCenter(V()),size=b.getSize(V()),scale=3.70/Math.max(size.x,size.y,size.z);
 m.scale.multiplyScalar(scale);m.position.addScaledVector(c,-scale);
 m.traverse(o=>{if(!o.isMesh)return;const old=o.material;const tex=old.map;
  const mat=new THREE.MeshBasicMaterial({map:tex,color:0xffffff,toneMapped:false});
  // Illuminate the left hemisphere; a dark terminator reveals the lunar surface texture.
  mat.onBeforeCompile=sh=>{
   sh.vertexShader='varying vec3 lunarN;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n lunarN=normalize(normalMatrix*normal);');
   sh.fragmentShader='varying vec3 lunarN;\n'+sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n float sunlight=max(0.0,dot(normalize(lunarN),normalize(vec3(-0.94,0.17,0.19))));\n float shade=0.0007+0.91*pow(sunlight,0.84)*smoothstep(0.0,0.13,sunlight);\n diffuseColor.rgb*=shade;');
  };o.material=mat;old.dispose();o.castShadow=false;o.receiveShadow=false;
 });
 g.position.set(-.57,1.49,-2.48);anchor.add(g);return g;
}
function makeBeam(){
 const g=new THREE.Group(),time={value:0};
 const shader=new THREE.ShaderMaterial({
 uniforms:{uTime:time,uLayer:{value:0}},transparent:true,depthWrite:false,side:THREE.FrontSide,blending:THREE.AdditiveBlending,toneMapped:false,
 vertexShader:`uniform float uTime;varying vec2 vUv;varying vec3 vN;varying vec3 vView;
 void main(){vUv=uv;vec3 p=position;float y=p.y+.5;float taper=.33+.67*smoothstep(0.,.12,y);float ripple=1.+.07*sin(y*46.-uTime*30.)+.04*sin(y*89.+uTime*44.);p.xz*=taper*ripple;vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vView=-mv.xyz;gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`uniform float uTime;uniform float uLayer;varying vec2 vUv;varying vec3 vN;varying vec3 vView;
 void main(){float facing=clamp(dot(normalize(vView),normalize(vN)),0.,1.);float pulse=.85+.15*sin(vUv.y*34.-uTime*27.)*sin(vUv.x*31.+uTime*19.);
 vec3 color;float a;
 if(uLayer<.5){color=vec3(.70,.36,1.);a=.92*pow(facing,.38);}
 else if(uLayer<1.5){color=vec3(.41,.04,1.);a=.72*pow(facing,1.25);}
 else {color=vec3(.31,.018,.98);a=.20*pow(facing,2.3);}
 gl_FragColor=vec4(color,a*pulse*(1.-smoothstep(.85,1.,vUv.y)));}
 `});
 for(const [index,radius] of [[0,.105],[1,.20],[2,.37]]){
  const mat=shader.clone();mat.uniforms.uTime=time;mat.uniforms.uLayer.value=index;
  const cylinder=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,1,36,28,true),mat);cylinder.position.y=.5;g.add(cylinder);
 }shader.dispose();
 const orb=new THREE.Mesh(new THREE.SphereGeometry(.060,20,14),new THREE.MeshBasicMaterial({color:0x8737ff,transparent:true,opacity:.43,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));g.add(orb);g.userData.shader={uniforms:{uTime:time}};
 const light=new THREE.PointLight(0x702aff,2.8,.95,2);g.add(light);g.visible=false;anchor.add(g);return g;
}
function glowShader(shader){
 shader.uniforms.uGlowOnly=glowOnly;
 shader.fragmentShader='uniform float uGlowOnly;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','if(uGlowOnly > .5) outgoingLight=totalEmissiveRadiance;\n#include <opaque_fragment>');
}
function setupGodzillaMaterials(){
 godMaterials=[];godCharge.value=-.25;godStrength.value=0;
 model.traverse(o=>{if(!o.isMesh)return;
 // Coordinates are from the original bind pose: the tail extends along -Z,
 // so its phase travels continuously from tip to hips, then along the spine to head.
 const geom=o.geometry,pos=geom.attributes.position,j=geom.attributes.skinIndex,w=geom.attributes.skinWeight,phase=new Float32Array(pos.count),eyes=new Float32Array(pos.count);
 for(let i=0;i<pos.count;i++){
  const z=pos.getZ(i),y=pos.getY(i);
  phase[i]=z<-2.6 ? THREE.MathUtils.clamp((z+14.65)/12.05,0,1)*.64 : .64+.36*THREE.MathUtils.clamp((y-4.3)/6.6,0,1);
  if(j&&w)for(let k=0;k<4;k++){const ix=j.getComponent(i,k);if(ix===71||ix===81)eyes[i]+=w.getComponent(i,k);}
 }
 geom.setAttribute('chargePhase',new THREE.BufferAttribute(phase,1));geom.setAttribute('eyeMask',new THREE.BufferAttribute(eyes,1));
 for(const m of Array.isArray(o.material)?o.material:[o.material]){
  if(!m||godMaterials.includes(m))continue;m.side=THREE.DoubleSide;m.roughness=.85;m.metalness=0;
  if(m.emissiveMap){m.emissive.setRGB(.56,.015,1);m.emissiveIntensity=1;
   m.onBeforeCompile=sh=>{
    sh.uniforms.uCharge=godCharge;sh.uniforms.uStrength=godStrength;
    sh.vertexShader='attribute float chargePhase; attribute float eyeMask; varying float vChargePhase; varying float vEyeMask;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vChargePhase=chargePhase; vEyeMask=eyeMask;');
    sh.fragmentShader='uniform float uCharge; uniform float uStrength; varying float vChargePhase; varying float vEyeMask;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     vec3 e=texture2D(emissiveMap,vEmissiveMapUv).rgb;
     float mask=smoothstep(.006,.17,max(e.r,max(e.g,e.b)));
     float eye=smoothstep(.66,.96,vEyeMask);
     float charge=1.-smoothstep(uCharge-.10,uCharge+.055,vChargePhase);
     float energy=max(mask*charge,eye*smoothstep(.92,1.06,uCharge));
     float gray=dot(diffuseColor.rgb,vec3(.30,.59,.11));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(gray*.65,gray*.31,gray*.88),max(mask*.65,energy*uStrength*.4));
    `).replace('#include <emissivemap_fragment>',`
     totalEmissiveRadiance=vec3(.105,.005,1.0)*energy*uStrength*(.57+.43*mask);
    `);
    glowShader(sh);
   };m.customProgramCacheKey=()=> 'godzilla-v9-phase';
  }godMaterials.push(m);m.needsUpdate=true;
 }
 });
}
function godGlow(v){godStrength.value=0;godCharge.value=-.25;}
function setupGundamMaterials(){
 model.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){
  if(!m?.isMeshStandardMaterial)continue;
  m.metalness=.61;m.roughness=.105;m.envMap=scene.environment;m.envMapIntensity=1.08;
  m.emissiveIntensity=3.3;
  m.onBeforeCompile=glowShader;m.customProgramCacheKey=()=> 'gundam-v10-glow';m.needsUpdate=true;
 }});
}
// Selective soft optical glow from emissive textures, not from white armour.
const glowRT=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true}),glowTemp=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false}),glowBlur=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false});
const glowScene=new THREE.Scene(),glowCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const glowQuad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));
glowQuad.frustumCulled=false;glowScene.add(glowQuad);
const blurMaterial=new THREE.ShaderMaterial({uniforms:{source:{value:null},direction:{value:new THREE.Vector2()}},depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`uniform sampler2D source;uniform vec2 direction;varying vec2 vUv;void main(){vec3 c=texture2D(source,vUv).rgb*.227027;
 c+=(texture2D(source,vUv+direction*1.384615).rgb+texture2D(source,vUv-direction*1.384615).rgb)*.316216;
 c+=(texture2D(source,vUv+direction*3.230769).rgb+texture2D(source,vUv-direction*3.230769).rgb)*.070270;
 gl_FragColor=vec4(c,1.);}`});
const compositeMaterial=new THREE.ShaderMaterial({uniforms:{source:{value:glowBlur.texture},strength:{value:1.}},transparent:true,blending:THREE.AdditiveBlending,depthTest:false,depthWrite:false,toneMapped:false,
 vertexShader:blurMaterial.vertexShader,fragmentShader:`uniform sampler2D source;uniform float strength;varying vec2 vUv;void main(){vec3 c=texture2D(source,vUv).rgb*strength;gl_FragColor=vec4(c,clamp(max(c.r,max(c.g,c.b)),0.,1.));}`});
function renderWithGlow(){
 renderer.render(scene,camera);
 if(renderer.xr.isPresenting||busy||!model||!(current?.key==='gundam'||current?.key==='godzilla'&&godStrength.value>.03))return;
 const size=renderer.getDrawingBufferSize(new THREE.Vector2()),w=Math.max(2,Math.round(size.x/3)),h=Math.max(2,Math.round(size.y/3));
 for(const rt of [glowRT,glowTemp,glowBlur])if(rt.width!==w||rt.height!==h)rt.setSize(w,h);
 const groundWas=ground.visible,moonWas=moonGroup?.visible,beamWas=beam?.visible;
 ground.visible=false;if(moonGroup)moonGroup.visible=false;
 const shadowAuto=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;glowOnly.value=1;renderer.setRenderTarget(glowRT);renderer.render(scene,camera);glowOnly.value=0;renderer.shadowMap.autoUpdate=shadowAuto;
 ground.visible=groundWas;if(moonGroup)moonGroup.visible=moonWas;if(beam)beam.visible=beamWas;
 glowQuad.material=blurMaterial;blurMaterial.uniforms.source.value=glowRT.texture;blurMaterial.uniforms.direction.value.set(1.3/w,0);renderer.setRenderTarget(glowTemp);renderer.render(glowScene,glowCamera);
 blurMaterial.uniforms.source.value=glowTemp.texture;blurMaterial.uniforms.direction.value.set(0,1.3/h);renderer.setRenderTarget(glowBlur);renderer.render(glowScene,glowCamera);
 renderer.setRenderTarget(null);renderer.autoClear=false;glowQuad.material=compositeMaterial;compositeMaterial.uniforms.strength.value=current.key==='gundam'?2.4:1.9;renderer.render(glowScene,glowCamera);renderer.autoClear=true;
}
function makeSmoke(){const can=document.createElement('canvas');can.width=can.height=64;const cx=can.getContext('2d'),grad=cx.createRadialGradient(32,32,0,32,32,30);grad.addColorStop(0,'rgba(210,218,224,0.75)');grad.addColorStop(.35,'rgba(210,218,224,0.4)');grad.addColorStop(1,'rgba(210,218,224,0)');cx.fillStyle=grad;cx.fillRect(0,0,64,64);const tex=new THREE.CanvasTexture(can);const g=new THREE.Group();for(let i=0;i<44;i++){const m=new THREE.SpriteMaterial({map:tex,color:0xd9e1e7,transparent:true,opacity:0,depthWrite:false});const sp=new THREE.Sprite(m);sp.visible=false;g.add(sp);smokeItems.push({sp,life:0,v:V()});}anchor.add(g);return g;}
function hideSmoke(){for(const x of smokeItems){x.life=0;x.sp.visible=false;}}
let smokeCursor=0;
function smokeBurst(){if(!smoke||!model)return;for(const n of ['PK_86_Rig_backWheel1_L','PK_86_Rig_backWheel1_R']){const p=bonePos(n);if(!p)continue;const x=smokeItems[smokeCursor++%smokeItems.length];x.sp.position.copy(anchor.worldToLocal(p));x.sp.position.y*=.35;x.sp.visible=true;x.life=1.1;x.v=V((Math.random()-.5)*.22,.12+Math.random()*.12,(Math.random()-.5)*.22);x.sp.material.opacity=.6;x.sp.scale.setScalar(.18);}}
function stepSmoke(dt){for(const x of smokeItems){if(x.life<=0)continue;x.life-=dt;x.sp.visible=x.life>0;x.sp.position.addScaledVector(x.v,dt);x.sp.scale.setScalar(.18+(1.1-x.life)*.48);x.sp.material.opacity=Math.max(0,x.life*.45);}}
function getClip(name){return clips.find(c=>c.name.toLowerCase()===name.toLowerCase())||clips.find(c=>c.name.toLowerCase().includes(name.toLowerCase()));}
function playClip(name,loop=false,fade=.22){const c=getClip(name);if(!c||!mixer)return null;const old=activeAction;const a=mixer.clipAction(c);if(old&&old!==a){old.fadeOut(fade);}a.reset();a.enabled=true;a.clampWhenFinished=!loop;a.setLoop(loop?THREE.LoopRepeat:THREE.LoopOnce,loop?Infinity:1);a.setEffectiveWeight(1);a.setEffectiveTimeScale(1);if(old&&old!==a)a.fadeIn(fade);a.play();activeAction=a;return a;}
function startGundamIdle(){
 const clip=getClip('01-Idle');if(!clip||!mixer)return;
 const old=activeAction;const a=mixer.clipAction(clip);a.reset().setEffectiveWeight(1).setLoop(THREE.LoopRepeat,Infinity);a.clampWhenFinished=false;a.play();
 if(old&&old!==a){old.fadeOut(.24);a.fadeIn(.24);}
 baseAction=a;activeAction=a;
}
function startBlastIdle(){
 if(!mixer||!blastIdle)return;
 const old=activeAction,a=mixer.clipAction(blastIdle);
 a.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).setLoop(THREE.LoopPingPong,Infinity);a.clampWhenFinished=false;
 if(old&&old!==a){old.fadeOut(.24);a.fadeIn(.24);}a.play();activeAction=baseAction=a;
}
function freezePose(){mixer?.stopAllAction();if(current.key==='blastrizer'){activeAction=null;startBlastIdle();mixer.update(0);return;}if(current.key==='gundam'){activeAction=null;startGundamIdle();mixer.update(0);return;}if(current.key==='zombie'&&clips[0]){const a=mixer.clipAction(clips[0]);a.reset().play();a.paused=true;a.time=0;mixer.update(0);baseAction=a;
 }else if((current.key==='ae86'||current.key==='fnaf'||current.key==='godzilla'||current.key==='gundam')&&clips[0]){const a=mixer.clipAction(clips[0]);a.reset().play();a.paused=true;a.time=0;mixer.update(0);baseAction=a;}}
function captureRest(){rest.clear();model.traverse(b=>{if(b.isBone)rest.set(b,{p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()});});}
// The FNAF GLB is split only to fit GitHub's browser upload limit.
async function loadModelFile(c,onProgress){
 if(c.key!=='fnaf')return loader.loadAsync(file(c.file),onProgress);
 const total=59486432;
 let loaded=0;
 const chunks=await Promise.all([1,2,3].map(async i=>{
  const resp=await fetch(file('FNAF_Rewritten.part'+i+'.bin'));
  if(!resp.ok)throw new Error('โหลดไฟล์ FNAF ส่วน '+i+' ไม่สำเร็จ ('+resp.status+')');
  const part=new Uint8Array(await resp.arrayBuffer());
  const expected=i<3?20*1024*1024:total-40*1024*1024;
  if(part.byteLength!==expected)throw new Error('ไฟล์ FNAF ส่วน '+i+' ไม่ครบ');
  loaded+=part.byteLength;onProgress?.({loaded,total});
  return part;
 }));
 const glb=new Uint8Array(total);
 let offset=0;for(const part of chunks){glb.set(part,offset);offset+=part.byteLength;}
 return loader.parseAsync(glb.buffer,new URL('assets/models/',document.baseURI).href);
}
async function selectModel(c){
 resetQuickLook();resetQuickLookLabels();
 const token=++loadToken;stopAction(true);if(arMode==='xr')restartScan();idleTime=0;walkPhase=0;godForwardYaw=0;motionRoot.position.set(0,0,0);motionRoot.rotation.set(0,0,0);busy=true;model=null;current=c;carParked=false;zombieCam=null;controls.enabled=arMode!=='xr';setupUi();$('loading').hidden=false;$('errorBox').hidden=true;$('blackout').hidden=true;$('loadingText').textContent='กำลังโหลด '+c.name+'…';$('loadFill').style.width='8%';$('ready').textContent='กำลังโหลด';$('ready').classList.remove('ok');
 if(catHall){anchor.remove(catHall);disposeTree(catHall);catHall=null;}if(spaceStation){spaceStation.mixer.stopAllAction();anchor.remove(spaceStation.group);disposeTree(spaceStation.group);spaceStation=null;}blastIdle=null;blastHover=null;blastFinished=null;if(moonGroup){anchor.remove(moonGroup);disposeTree(moonGroup);moonGroup=null;}if(beam){anchor.remove(beam);disposeTree(beam);beam=null;}if(smoke){anchor.remove(smoke);disposeTree(smoke);smoke=null;smokeItems=[];}disposeTree(normalized);normalized.clear();normalized.position.set(0,0,0);normalized.scale.setScalar(1);mixer=null;clips=[];bones.clear();rest.clear();stage=null;trackMesh=null;activeAction=null;baseAction=null;secondAction=null;modelGroup=new THREE.Group();normalized.add(modelGroup);
 try{
  const promises=[loadModelFile(c,e=>{if(token===loadToken&&e.total)$('loadFill').style.width=Math.min(95,10+e.loaded/e.total*80)+'%';})];if(c.track)promises.push(loader.loadAsync(file(c.track)));if(c.key==='gundam')promises.push(loader.loadAsync(file('Moon.glb')));if(c.key==='blastrizer')promises.push(loader.loadAsync(file('Space_Station.glb')));if(c.key==='zombie')promises.push(loader.loadAsync('./assets/ar/hallway.glb?v=16'));
  const [gltf,track]=await Promise.all(promises);if(token!==loadToken){disposeTree(gltf.scene);if(track)disposeTree(track.scene);return;}
  model=gltf.scene;modelGroup.add(model);setMeshFlags(model);clips=gltf.animations;mixer=new THREE.AnimationMixer(model);model.traverse(x=>{if(x.isBone){bones.set(x.name,x);if(x.userData?.name)bones.set(x.userData.name,x);}});
  if(c.key==='blastrizer'){
   const idle=getClip('Blast Magnum');if(!idle)throw Error('ไม่พบ Blast Magnum');
   blastIdle=hoverClip(idle,6.3,Math.min(10.33,idle.duration-.02));
   // Start on the exact reference pose at 9.08 seconds, then ping-pong in its hover segment.
   freezePose();activeAction.time=9.08-6.3;mixer.update(0);
   polishRobot(model,scene.environment);
   blastHover=new Map(clips.filter(x=>x!==idle).map(x=>[x.name,hoverClip(x,Math.min(x.duration-1.5,6.8),x.duration-.02)]));
   blastFinished=ev=>{
    if(current?.key!=='blastrizer'||ev.action!==activeAction||!anim)return;
    const end=blastHover.get(anim.key);if(!end)return;
    const old=activeAction,a=mixer.clipAction(end);a.reset().setEffectiveWeight(1).setLoop(THREE.LoopPingPong,Infinity);a.clampWhenFinished=false;a.time=end.duration-.001;a.setEffectiveTimeScale(-1);old.fadeOut(.20);a.fadeIn(.20);a.play();activeAction=a;anim.duration=end.duration;
   };mixer.addEventListener('finished',blastFinished);
  }else freezePose();
  if(c.key==='godzilla')setupGodzillaMaterials();if(c.key==='gundam')setupGundamMaterials();model.updateMatrixWorld(true);captureRest();
  box=new THREE.Box3().setFromObject(model,true);const carBox=box.clone();rawSize=box.getSize(V());center=box.getCenter(V());
  if(c.key==='ae86'){setupCarPath();trackMesh=makeRoad();normalized.add(trackMesh);center=carEnd.clone();center.y=0;}
  if(!Number.isFinite(rawSize.x)||rawSize.length()<.01)throw Error('โมเดลไม่มีพื้นที่แสดงผล');
  const span=Math.max(rawSize.x,rawSize.y,rawSize.z);modelScale=c.key==='ae86'?.25:(c.key==='fnaf'?3.0:2.25)/span;
  normalized.scale.setScalar(modelScale);
  // center world at horizontal stage center; floor at zero.
  const bottom=c.key==='ae86'?0:carBox.min.y;
  normalized.position.set(-center.x*modelScale,-bottom*modelScale,-center.z*modelScale);
  normalized.userData.targetY=(rawSize.y*modelScale)*.44;if(c.key==='ae86')normalized.userData.targetY=.25;
  modelHeight=carBox.getSize(V()).y;
  if(c.key==='gundam'){
   normalized.scale.setScalar(.97);modelScale=.97;
   normalized.position.set(.71,-.08,.19);modelGroup.rotation.y=.09;
   moonGroup=makeMoon(track);
  }
  if(c.key==='blastrizer'){
   modelScale=.395;normalized.scale.setScalar(modelScale);
   normalized.position.set(.77-center.x*modelScale,.13-carBox.min.y*modelScale,-center.z*modelScale);
   modelGroup.rotation.y=.61;
   spaceStation=createStation(track,anchor);
  }
  if(c.key==='fnaf'){stage=makeStage(carBox.getSize(V()),V(center.x,0,center.z));stage.position.y=carBox.min.y-stage.geometry.parameters.height/2;normalized.add(stage);}
  normalized.updateMatrixWorld(true);ground.visible=c.key!=='ae86'&&c.key!=='gundam'&&c.key!=='blastrizer'&&arMode!=='xr';
  if(c.key==='godzilla'){beam=makeBeam();const nose=bonePos('Bn_Nose_00_087'),neck=bonePos('Bip001_Neck1_072');if(nose&&neck){const d=motionRoot.worldToLocal(nose).sub(motionRoot.worldToLocal(neck));godForwardYaw=Math.atan2(d.x,d.z);}}
  if(c.key==='ae86'){smoke=makeSmoke();carParked=false;modelGroup.visible=true;}
  if(c.key==='zombie'){
   catHall=new THREE.Group();const hall=track.scene;hall.scale.set(.18,.17,.075);hall.position.y=.17;
   const removed=new Set(['Cube003','Cube005','Cube007','Cube014','Cube015','Plane001','Plane004','Plane006','Plane007','Sphere005','Sphere006','Torus001']);
   hall.traverse(o=>{const n=o.name.replace(/[^a-zA-Z0-9]/g,'');if(removed.has(n))o.visible=false;if(new Set(['Cube001','Cube011','Cube012','Cube013','Plane010','Plane011','Plane012','Plane013','Plane014']).has(n)){o.scale.y*=.43;o.position.y*=.43;}if(o.isMesh&&o.name.replace(/[^a-zA-Z0-9]/g,'')==='Sphere001'){o.material=o.material.clone();o.material.emissive?.set(0xff1808);o.material.emissiveIntensity=1.9;}});
   catHall.add(hall);const light=new THREE.PointLight(0xe7ddff,15,5,2);light.position.set(0,2.0,1.45);catHall.add(light);const red=new THREE.PointLight(0xff1122,8,4,2);red.position.set(0,1.5,-2.8);catHall.add(red);
   catHall.visible=arMode==='xr';anchor.add(catHall);$('blackout').hidden=arMode==='xr';ground.visible=false;
  }clearCatEffects();$('viewer').classList.toggle('cat-scene',c.key==='zombie');$('viewer').classList.toggle('space-scene',c.key==='gundam');$('viewer').classList.toggle('blastrizer-scene',c.key==='blastrizer');setLighting(c.key==='zombie');
  if(arMode==='xr'){anchor.visible=placed;}else{anchor.visible=true;resetView();}if(c.key==='zombie')modelGroup.visible=false;
  busy=false;startBackgroundMotion();$('ready').textContent='พร้อม';$('ready').classList.add('ok');$('loadFill').style.width='100%';$('loading').hidden=true;updateButtons();
  window.dispatchEvent(new CustomEvent('modelready',{detail:c.key}));
 }catch(e){if(token!==loadToken)return;console.error(e);busy=false;model=null;$('loading').hidden=true;$('errorBox').hidden=false;$('errorText').textContent=e.message||'กรุณาลองใหม่';$('ready').textContent='ไม่พร้อม';updateButtons();}
}
$('retryBtn').onclick=()=>selectModel(current);
function stopAction(switching=false){clearCatEffects();stopAudio();anim=null;$('playing').hidden=true;$('progress').style.width='0%';if(beam)beam.visible=false;hideSmoke();if(!current||!model||switching){return;}mixer?.stopAllAction();activeAction=null;baseAction=null;secondAction=null;resetTransforms();if(current.key==='blastrizer'){startBlastIdle();modelGroup.rotation.y=.61;}else if(current.key==='godzilla'){freezePose();godGlow(.035);}else if(current.key==='zombie'){freezePose();if(modelGroup)modelGroup.visible=false;$('blackout').hidden=arMode==='xr';controls.enabled=arMode!=='xr';setLighting(true);if(zombieCam&&arMode!=='xr'){camera.position.copy(zombieCam.position);controls.target.copy(zombieCam.target);controls.update();}zombieCam=null;}else if(current.key==='ae86'||current.key==='fnaf'||current.key==='gundam'){freezePose();if(current.key==='gundam')modelGroup.rotation.y=.09;if(current.key==='ae86'){modelGroup.visible=true;carParked=false;}}startBackgroundMotion();updateButtons();}
function startBackgroundMotion(){
 if(!model||!mixer)return;
 if(current.key==='godzilla'){
  const c=getClip('idle');if(c){mixer.stopAllAction();activeAction=mixer.clipAction(c);activeAction.reset().setLoop(THREE.LoopRepeat,Infinity).play();activeAction.paused=true;}
 }else if(current.key==='ae86'){
  modelGroup.visible=true;carParked=false;
  baseAction=mixer.clipAction(clips[0]);baseAction.reset().play();baseAction.paused=true;
 }else if(current.key==='fnaf'&&clips[0]){
  baseAction=mixer.clipAction(clips[0]);baseAction.reset().play();baseAction.paused=true;
  secondAction=mixer.clipAction(clips[0].clone());secondAction.reset().play();secondAction.paused=true;secondAction.setEffectiveWeight(0);
 }
}
function walking(dt){
 const c=activeAction?.getClip();if(!c)return;
 const tick=Math.min(dt,.12);walkPhase+=tick*.38;
 const path=walkPath(walkPhase,.68);
 motionRoot.position.set(path.x,0,path.z);
 motionRoot.rotation.y=path.yaw-godForwardYaw;
 activeAction.time=(activeAction.time+tick)%c.duration;mixer.update(0);
 godGlow(.035);
}
function begin(key,duration,type='timer'){anim={key,duration,type,t:0,start:performance.now(),last:-1,cues:new Set()};$('playing').hidden=false;$('playingLabel').textContent=current.actions.find(x=>x[0]===key)?.[1]||key;updateButtons();}
function startAction(id){
 if(busy||!model||(arMode==='xr'&&!placed))return;
 if(current.key==='blastrizer'){
  if(anim?.key===id){anim=null;$('playing').hidden=true;startBlastIdle();updateButtons();return;}
  const clip=getClip(id);if(!clip)return;
  const old=activeAction,a=mixer.clipAction(clip);a.reset().setLoop(THREE.LoopOnce,1).setEffectiveWeight(1).setEffectiveTimeScale(1);a.clampWhenFinished=true;
  if(old&&old!==a){old.fadeOut(.28);a.fadeIn(.28);}a.play();activeAction=a;begin(id,clip.duration,'blastloop');return;
 }
 if(current.key==='gundam'){
  if(anim?.key===id){anim=null;$('playing').hidden=true;startGundamIdle();updateButtons();return;}
  const c=getClip(id);if(!c)return;
  const old=activeAction,a=mixer.clipAction(c);a.reset().setEffectiveWeight(1).setLoop(THREE.LoopRepeat,Infinity);a.clampWhenFinished=false;a.play();
  if(old&&old!==a){old.fadeOut(.24);a.fadeIn(.24);}activeAction=a;begin(id,c.duration,'gundamloop');return;
 }
 if(anim?.key===id){stopAction();return;}stopAction();
 if(current.key==='godzilla'){
  const name={walk:'idle',roar:'reply',atomic:'sp'}[id];const c=getClip(name);if(!c){toast('ไม่พบคลิปนี้');return;}
  mixer.stopAllAction();activeAction=mixer.clipAction(c);activeAction.reset().play();activeAction.paused=true;activeAction.setLoop(THREE.LoopOnce,1);activeAction.clampWhenFinished=true;
  if(id==='walk'){begin(id,c.duration,'walkloop');}
  else if(id==='roar'){begin(id,12.1,'godsound');startMusic('Godzilla_Roar_Sync.mp3',.67);}
  else{begin(id,11.6,'godsound');startMusic('Godzilla_Atomic_Sync.mp3',.65);}
 }else if(current.key==='zombie'){
  modelGroup.visible=true;if(arMode!=='xr'){resetView();zombieCam={position:camera.position.clone(),target:controls.target.clone()};controls.enabled=false;}
  begin(id,8.23,'catsound');$('playing').hidden=true;modelGroup.visible=false;$('blackout').hidden=arMode==='xr';$('viewer').classList.add('cat-suspense','cat-dark');startMusic('Cuts_Cat_Whisper_Jumpscare.mp3',.70);
 }else if(current.key==='ae86'){
  begin(id,26.57,'music');modelGroup.visible=true;carParked=false;startMusic('Tokyo_Drift.mp3',.63);media.engine=fx('Engine_Loop.wav',.23,true);if(baseAction)baseAction.paused=true;if(arMode!=='xr')resetView();
 }else if(current.key==='fnaf'){
  begin(id,249.104,'music');startMusic('Better_Weather.mp3',.70);baseAction=mixer.clipAction(clips[0]);baseAction.reset().play();baseAction.paused=true;secondAction=mixer.clipAction(clips[0].clone());secondAction.reset().play();secondAction.paused=true;secondAction.setEffectiveWeight(0);
 }
}
function ease(x){x=THREE.MathUtils.clamp(x,0,1);return x*x*(3-2*x);}
function ramp(t,a,b){return ease((t-a)/(b-a));}
function cue(id,t,at,name,volume=.63){if(t>=at&&!anim.cues.has(id)){anim.cues.add(id);fx(name,volume);}}
function rawRestPos(n){return posRaw(n);}
function lerpV(a,b,x){return a.clone().lerp(b,x);}
function setLighting(horror){
 const hemi=scene.children.find(o=>o.isHemisphereLight);if(hemi)hemi.intensity=horror?0:1.5;
 key.intensity=horror?0:2.55;key.color.set(horror?0x9cabaf:0xfff1de);rim.intensity=horror?0:1.45;rim.color.set(horror?0x7a1820:0xa0c7ff);fill.intensity=horror?0:.7;
 scene.environmentIntensity=horror?0:.65;renderer.toneMappingExposure=horror?.76:1.08;
 if(current?.key==='gundam'){
  if(hemi)hemi.intensity=.13;key.intensity=1.62;key.color.set(0xe0eaff);
  rim.intensity=2.65;rim.color.set(0x7199ff);fill.intensity=.12;
  scene.environmentIntensity=.50;renderer.toneMappingExposure=.73;key.castShadow=false;
 }
 if(current?.key==='blastrizer'){
   if(hemi)hemi.intensity=.22;key.intensity=2.5;key.color.set(0xe0ebff);rim.intensity=2.3;rim.color.set(0x719cff);fill.intensity=.26;
   scene.environmentIntensity=.66;renderer.toneMappingExposure=.86;
 }
 catRed.intensity=horror?2.55:0;catCyan.intensity=horror?4.2:0;catRed.castShadow=catCyan.castShadow=horror;key.castShadow=!horror&&current?.key!=='blastrizer';
}
function clearCatEffects(){
 $('viewer').classList.remove('cat-reveal','cat-attack','cat-suspense','cat-dark','cat-silhouette','zombie-reveal');
 $('catGrain').hidden=true;$('bloodOverlay').hidden=true;$('bloodOverlay').style.opacity='0';$('catFlicker').hidden=true;$('catFlicker').style.opacity='0';
}
// Analog sensor grain: fine stochastic luminance and occasional dust, not a full-screen strobe.
const grain=$('catGrain'),gc=grain.getContext('2d',{alpha:true});
let grainFrame=-1,grainData=null,grainSeed=123457;
function grainRand(){grainSeed=(Math.imul(grainSeed,1664525)+1013904223)>>>0;return grainSeed/4294967296;}
function drawGrain(t){
 const f=reduceMotion.matches?0:Math.floor(t*18);
 if(f===grainFrame&&grainData)return;grainFrame=f;
 const w=Math.min(780,Math.max(320,Math.floor($('viewer').clientWidth))),h=Math.max(180,Math.round(w*$('viewer').clientHeight/Math.max(1,$('viewer').clientWidth)));
 if(grain.width!==w||grain.height!==h||!grainData){grain.width=w;grain.height=h;grainData=gc.createImageData(w,h);}
 const d=grainData.data;
 for(let i=0;i<d.length;i+=4){
  const v=Math.floor(grainRand()*256);d[i]=v;d[i+1]=Math.max(0,Math.min(255,v+((grainRand()-.5)*22)));d[i+2]=v;d[i+3]=108;
 }
 gc.putImageData(grainData,0,0);
 // Tiny dust pixels, dark enough not to lighten the black stage.
 gc.fillStyle='rgba(162,178,175,.16)';
 for(let i=0;i<Math.floor(w*h/5900);i++)gc.fillRect(grainRand()*w,grainRand()*h,1,1);
}
function makeBlood(){
 const c=$('bloodOverlay');c.width=1200;c.height=900;const ctx=c.getContext('2d');let seed=7351;
 const r=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 ctx.clearRect(0,0,c.width,c.height);
 // Wet lens splatter: irregular joined silhouettes, dense dark rims, translucent interiors,
 // fine satellite spray and directional highlights. No symmetrical painted corner blobs.
 function drop(x,y,rx,ry,angle,stretch=0){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(rx,ry);
  const lobes=3+Math.floor(r()*5),phase=r()*6.28;
  const points=[];for(let i=0;i<48;i++){const a=i*Math.PI/24;const m=.82+.11*Math.sin(lobes*a+phase)+.075*Math.sin(2*a+phase)+.035*Math.cos(11*a);points.push([Math.cos(a)*m,Math.sin(a)*m]);}
  ctx.beginPath();for(let i=0;i<points.length;i++){const [x,y]=points[i],p=points[(i+1)%points.length];const mx=(x+p[0])/2,my=(y+p[1])/2;if(i===0)ctx.moveTo(mx,my);else ctx.quadraticCurveTo(x,y,mx,my);}ctx.closePath();
  const g=ctx.createRadialGradient(-.18,-.30,.025,.04,.06,1.03);
  g.addColorStop(0,'rgba(102,8,12,.49)');g.addColorStop(.37,'rgba(78,3,7,.64)');g.addColorStop(.72,'rgba(46,0,2,.87)');g.addColorStop(.96,'rgba(15,0,1,.98)');g.addColorStop(1,'rgba(8,0,0,.94)');
  ctx.fillStyle=g;ctx.fill();
  // specular wet edge and one small, irregular reflected light
  ctx.strokeStyle='rgba(134,26,29,.45)';ctx.lineWidth=.024;ctx.stroke();
  ctx.save();ctx.clip();ctx.strokeStyle='rgba(232,169,158,.44)';ctx.lineWidth=.022;ctx.lineCap='round';
  ctx.beginPath();ctx.ellipse(-.05,-.02,.65,.67,0,3.42,4.42);ctx.stroke();
  ctx.strokeStyle='rgba(255,229,216,.74)';ctx.lineWidth=.033;ctx.beginPath();ctx.ellipse(-.08,-.01,.66,.67,0,3.94,4.20);ctx.stroke();
  ctx.restore();ctx.restore();
 }
 function streak(x,y,w,len,angle){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);const bend=(r()-.5)*w;
  ctx.beginPath();ctx.moveTo(-w*.55,0);ctx.bezierCurveTo(-w*.7,len*.18,bend-w*.12,len*.64,bend-w*.08,len*.83);
  ctx.bezierCurveTo(bend-w*.36,len*.94,bend+w*.26,len*1.04,bend+w*.12,len*.91);
  ctx.bezierCurveTo(bend+w*.08,len*.65,w*.30,len*.19,w*.48,0);ctx.closePath();
  const g=ctx.createLinearGradient(-w,0,w,0);g.addColorStop(0,'rgba(22,0,0,.94)');g.addColorStop(.37,'rgba(95,3,7,.79)');g.addColorStop(.57,'rgba(44,0,1,.66)');g.addColorStop(1,'rgba(8,0,0,.93)');ctx.fillStyle=g;ctx.fill();ctx.restore();
 }
 // Asymmetrical impacts, with most of the face left clear.
 for(const [x,y,rr,dir] of [[86,120,61,.35],[1044,68,74,2.45],[1154,552,46,3.5],[198,844,69,5.3]]){
  for(let i=0;i<11;i++){const a=dir+(r()-.5)*2.3,d=rr*(.45+r()*3.2),rad=2+r()*8;drop(x+Math.cos(a)*d,y+Math.sin(a)*d,rad,rad*(1+r()*2.6),a);}
  for(let i=0;i<4;i++){let a=r()*6.28;drop(x+Math.cos(a)*rr*.55,y+Math.sin(a)*rr*.55,rr*(.28+r()*.42),rr*(.16+r()*.36),a);}
  drop(x,y,rr,rr*.62,dir);
  if(y<500){streak(x-rr*.16,y+rr*.30,rr*.28,70+r()*155,.02+(r()-.5)*.16);streak(x+rr*.49,y+rr*.14,rr*.12,30+r()*95,(r()-.5)*.1);}
 }
 for(let i=0;i<48;i++){const x=r()*c.width,y=r()*c.height;if(x>330&&x<875&&y>165&&y<700&&r()<.94)continue;const v=.9+r()*5.2;drop(x,y,v,v*(1+r()*1.4),r()*Math.PI);}
}
makeBlood();
function catArm(side,targetRaw,poleRaw){
 const ids=side==='L'?['Arm.L_09','Forearm.L_010','Hand.L_011']:['Arm.R_022','Forearm.R_023','Hand.R_024'];
 const [upper,fore,hand]=ids.map(getBone);if(!upper||!fore||!hand)return;
 const a=upper.getWorldPosition(V()),e=fore.getWorldPosition(V()),h=hand.getWorldPosition(V()),l1=a.distanceTo(e),l2=e.distanceTo(h);
 let goal=modelGroup.localToWorld(targetRaw.clone()),pole=modelGroup.localToWorld(poleRaw.clone()),dir=goal.clone().sub(a);
 const dist=THREE.MathUtils.clamp(dir.length(),Math.abs(l1-l2)+.004,l1+l2-.004);dir.normalize();goal=a.clone().addScaledVector(dir,dist);
 const u=(l1*l1-l2*l2+dist*dist)/(2*dist);let bend=pole.sub(a);bend.addScaledVector(dir,-bend.dot(dir)).normalize();
 const elbow=a.clone().addScaledVector(dir,u).addScaledVector(bend,Math.sqrt(Math.max(0,l1*l1-u*u)));aimBone(upper,fore,elbow);aimBone(fore,hand,goal);
}
function zombiePose(t){
 if(!baseAction)return;
 const v=$('viewer'),dark=(t<CAT_SHADOW)||(t>=CAT_BLACKOUT&&t<CAT_RETURN);
 const attacking=t>=CAT_REVEAL,elapsed=Math.max(0,t-CAT_REVEAL);
 v.classList.toggle('cat-dark',dark);v.classList.toggle('cat-silhouette',!dark&&!attacking);
 v.classList.toggle('cat-reveal',!dark);$('blackout').hidden=arMode==='xr'||!dark;
 modelGroup.visible=!dark;$('catGrain').hidden=dark;
 if(dark){catRed.intensity=catCyan.intensity=0;return;}
 drawGrain(t);
 // Actual 3D distance, not a 2D zoom illusion. A tiny silhouette at the far end of the view.
 const inAR=arMode==='xr';const far=inAR?V(0,.17/modelScale,-2.0/modelScale):V(.63/modelScale,-.28/modelScale,-5.7/modelScale);
 const p=attacking?ramp(elapsed,0,inAR?1.05:(reduceMotion.matches?.82:CAT_LUNGE)):0;
 if(!attacking){
  const first=t<CAT_BLACKOUT;
  const q=first?ramp(t,CAT_SHADOW,CAT_SHADOW+.75):ramp(t,CAT_RETURN,CAT_REVEAL);
  modelGroup.position.copy(far);
  // The authored source motion turns and inclines the head very slowly.
  baseAction.time=first?.10+1.05*ramp(t,CAT_SHADOW+.22,CAT_BLACKOUT-.42):.86;mixer.update(0);
  modelGroup.updateMatrixWorld(true);
  catRed.intensity=(.23+.12*q);catCyan.intensity=(.32+.30*q);
  if(first&&t>CAT_BLACKOUT-.22){const fade=1-ramp(t,CAT_BLACKOUT-.22,CAT_BLACKOUT);catRed.intensity*=fade;catCyan.intensity*=fade;}
  return;
 }
 if(!anim.cues.has('attack')){anim.cues.add('attack');v.classList.add('cat-attack');$('bloodOverlay').hidden=arMode==='xr';$('catFlicker').hidden=arMode==='xr';}
 // The lunge accelerates from the same distant position and ends at the lens.
 const post=Math.max(0,elapsed-CAT_LUNGE);
 baseAction.time=1.21+.065*Math.sin(post*7.1);mixer.update(0);
 modelGroup.position.copy(far).lerp(inAR?V(0,.17/modelScale,2.0/modelScale):V(0,modelHeight*.034,modelHeight*.24),p);if(inAR)modelGroup.position.y+=Math.sin(Math.PI*p)*.28/modelScale;
 modelGroup.updateMatrixWorld(true);
 const faceRaw=posRaw('frontface_07')||posRaw('head_05'),h=modelHeight;
 if(faceRaw)for(const side of ['L','R']){
  const ids=side==='L'?['Arm.L_09','Hand.L_011']:['Arm.R_022','Hand.R_024'];
  const a=posRaw(ids[0]),w=posRaw(ids[1]);if(!a||!w)continue;const sign=side==='L'?1:-1;
  const goal=faceRaw.clone().add(V(sign*h*.61,h*(side==='L'?.12:.02)+.018*h*Math.sin(post*6+sign),h*.21));
  catArm(side,w.clone().lerp(goal,p),a.clone().add(V(sign*h*.6,-h*.20,-h*.02)));
 }
 modelGroup.updateMatrixWorld(true);
 const face=bonePos('frontface_07')||bonePos('head_05');if(!face)return;
 if(arMode!=='xr'&&zombieCam){
  const target=face.clone().add(V(0,-.08,0)),dir=V(-.10,.035,1).normalize();
  const dist=camera.aspect<.82?1.36:1.08;
  const loc=target.clone().addScaledVector(dir,dist);
  // Keep the camera fixed while it runs across the distance, then close in over the last part.
  const camP=ramp(p,.56,1);
  camera.position.copy(zombieCam.position).lerp(loc,camP);controls.target.copy(zombieCam.target).lerp(target,camP);
  if(!reduceMotion.matches){const impact=(.018*Math.exp(-post*5)+.006)*camP;camera.position.x+=impact*Math.sin(elapsed*43);camera.position.y+=impact*.7*Math.cos(elapsed*31);}
  camera.lookAt(controls.target);
 }
 // Dark blue/red rim lighting; only gentle irregular power dips, no bright strobe.
 const dip=reduceMotion.matches?0:Math.pow(Math.max(0,Math.sin(post*2*Math.PI*1.2)),7)*(.32+.10*Math.sin(post*2.1));
 const illumination=.16+.84*ramp(p,.22,.85);
 catRed.intensity=2.10*illumination*(1-dip);catCyan.intensity=3.28*illumination*(1-dip);
 $('catFlicker').style.opacity=String(dip*.56);$('bloodOverlay').style.opacity=String(ramp(p,.83,1)*.99);
}
function updateBeam(t,power){
 if(!beam)return;beam.visible=power>.01;if(!beam.visible)return;
 const jaw=bonePos('Bn_Jaw_076'),nose=bonePos('Bn_Nose_00_087'),neck=bonePos('Bip001_Neck1_072');if(!jaw||!nose||!neck){beam.visible=false;return;}
 const forward=nose.clone().sub(neck).normalize();
 const origin=jaw.clone().lerp(nose,.65).addScaledVector(forward,.034);origin.y-=.031;
 const start=anchor.worldToLocal(origin.clone()),end=anchor.worldToLocal(origin.clone().addScaledVector(forward,3.0));const d=end.sub(start);
 beam.userData.shader.uniforms.uTime.value=t;beam.position.copy(start);beam.quaternion.setFromUnitVectors(V(0,1,0),d.clone().normalize());const pulse=.92+.09*Math.sin(t*29)+.05*Math.cos(t*51);beam.scale.set(pulse*power,d.length()*(.65+.35*power),pulse*power);
}
function animateGodzilla(t){
 if(!activeAction)return;let clipTime=0;
 if(anim.key==='walk'){clipTime=Math.min(t,activeAction.getClip().duration-.002);godGlow(.035);}
 else if(anim.key==='roar'){
   // sync silence 3.65 s, hold the original open-mouth segment during entire 6.32 s roar, then recover
   clipTime=t<4?t:t<10.32?4+(t-4)*3.0/6.32:7+Math.min(1,(t-10.32)/1.75)*3.29;
   godGlow(.035);
 }else{
   // charge from first frame, beam while mouth is open, recover after audio
   clipTime=t<4.95?t*2.35/4.95:t<9.15?2.35+(t-4.95)*3.15/4.20:5.50+Math.min(1,(t-9.15)/2.33)*2.56;
   godCharge.value=-.10+1.22*ramp(t,.12,4.86);godStrength.value=(2.15+.85*ramp(t,4.80,5.13))*(1-ramp(t,9.0,11.2));
 }
 activeAction.time=Math.min(clipTime,activeAction.getClip().duration-.002);mixer.update(0);model.updateMatrixWorld(true);
 if(anim.key==='atomic')updateBeam(t,ramp(t,4.94,5.13)*(1-ramp(t,8.92,9.15)));
}
function carHeading(){const f=posRaw('PK_86_Rig_frontWheel1_L'),b=posRaw('PK_86_Rig_backWheel1_L');return f&&b?Math.atan2(f.x-b.x,f.z-b.z):0;}
function setCarTime(t){if(!baseAction)return;baseAction.enabled=true;baseAction.paused=true;baseAction.time=THREE.MathUtils.clamp(t,0,clips[0].duration);mixer.update(0);model.updateMatrixWorld(true);}
function setupCarPath(){baseAction=mixer.clipAction(clips[0]);baseAction.reset().play();baseAction.paused=true;setCarTime(0);carStart=posRaw('PK_86_Rig_Root_M')||V();carYaw0=carHeading();setCarTime(clips[0].duration-.001);carEnd=posRaw('PK_86_Rig_Root_M')||V(-4.2,0,17.1);carYawEnd=carHeading();setCarTime(0);}
function makeRoad(){
 const g=new THREE.Group(),curve=new THREE.CatmullRomCurve3([V(0,0,-13),V(0,0,0),V(.12,0,7.5),V(-.7,0,12.8),V(-2.7,0,15.8),V(-4.3,0,17.2),V(-9,0,19.6),V(-17,0,20.7)],false,'centripetal');
 const n=144,points=curve.getSpacedPoints(n),half=3.65;
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d'),im=ctx.createImageData(256,256);let seed=7;
 for(let i=0;i<im.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=48+(seed%45);im.data[i]=v;im.data[i+1]=v+1;im.data[i+2]=v+3;im.data[i+3]=255;}ctx.putImageData(im,0,0);
 const asphalt=new THREE.CanvasTexture(c);asphalt.colorSpace=THREE.SRGBColorSpace;asphalt.wrapS=asphalt.wrapT=THREE.RepeatWrapping;asphalt.anisotropy=4;
 const mat=new THREE.MeshStandardMaterial({map:asphalt,color:0x92979e,roughness:.94,metalness:0});
 const stripe=(left,right,y,material,uvscale=1)=>{let pos=[],uv=[],ix=[],distance=0;for(let i=0;i<=n;i++){const p=points[i],t=points[Math.min(i+1,n)].clone().sub(points[Math.max(0,i-1)]).normalize(),normal=V(t.z,0,-t.x);if(i)distance+=p.distanceTo(points[i-1]);for(const d of [left,right]){const q=p.clone().addScaledVector(normal,d);pos.push(q.x,y,q.z);uv.push(d*uvscale,distance*uvscale);}if(i<n){const j=i*2;ix.push(j,j+2,j+1,j+1,j+2,j+3);}}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();const m=new THREE.Mesh(geo,material);m.receiveShadow=true;material.side=THREE.DoubleSide;g.add(m);};
 stripe(-half,half,0,mat,.9);stripe(-half-.16,-half,.005,new THREE.MeshStandardMaterial({color:0x282d32,roughness:1}));stripe(half,half+.16,.005,new THREE.MeshStandardMaterial({color:0x282d32,roughness:1}));
 const white=new THREE.MeshStandardMaterial({color:0xd9dbe0,roughness:.8}),yellow=new THREE.MeshStandardMaterial({color:0xe2b642,roughness:.84});
 stripe(-3.4,-3.27,.013,white);stripe(3.27,3.4,.013,white);stripe(-.065,.065,.014,yellow);
 const steel=new THREE.MeshStandardMaterial({color:0x888f97,metalness:.47,roughness:.52}),postmat=new THREE.MeshStandardMaterial({color:0x565f66,roughness:.8});
 for(const side of [-1,1]){
  stripe(side*3.65-.085,side*3.65+.085,.52,steel);stripe(side*3.65-.08,side*3.65+.08,.70,steel);
  for(let i=0;i<n;i+=5){const t=points[i+1].clone().sub(points[Math.max(i-1,0)]).normalize(),q=points[i].clone().addScaledVector(V(t.z,0,-t.x),side*3.68);const post=new THREE.Mesh(new THREE.BoxGeometry(.12,.78,.12),postmat);post.position.set(q.x,.39,q.z);post.castShadow=true;g.add(post);}
  const rails=new THREE.InstancedMesh(new THREE.BoxGeometry(.11,.19,1),steel,n);const dummy=new THREE.Object3D();for(let i=0;i<n;i++){const t=points[i+1].clone().sub(points[i]).normalize(),a=points[i].clone().addScaledVector(V(t.z,0,-t.x),side*3.65),b=points[i+1].clone().addScaledVector(V(t.z,0,-t.x),side*3.65);const length=a.distanceTo(b)+.06;dummy.position.copy(a.add(b).multiplyScalar(.5));dummy.position.y=.61;dummy.rotation.y=Math.atan2(t.x,t.z);dummy.scale.set(1,1,length);dummy.updateMatrix();rails.setMatrixAt(i,dummy.matrix);}rails.instanceMatrix.needsUpdate=true;g.add(rails);
 }
 return g;
}
function animateCar(t,dt){
 const duration=clips[0].duration;const ct=driftLoop(t,duration);
 if(!baseAction){baseAction=mixer.clipAction(clips[0]);baseAction.reset().play();baseAction.paused=true;}
 modelGroup.visible=true;setCarTime(ct);
 if(ct>1.02&&ct<2.50){smokeBurst();if(anim)cue('skid',t,1.4,'Tire_Skid.wav',.50);}
}
function animateFnaf(t){const clip=clips[0],cross=1.35,period=clip.duration-cross,phase=t%period,lap=Math.floor(t/period);if(!baseAction||!secondAction)return;const a=baseAction,b=secondAction;a.enabled=b.enabled=true;a.paused=b.paused=true;if(lap>0&&phase<cross){const w=ease(phase/cross);a.time=period+phase;b.time=phase;a.setEffectiveWeight(1-w);b.setEffectiveWeight(w);}else{a.time=phase;b.time=0;a.setEffectiveWeight(1);b.setEffectiveWeight(0);}mixer.update(0);}
function finishMusic(){stopAudio();anim=null;hideSmoke();$('playing').hidden=true;updateButtons();toast('เพลงจบแล้ว · โมเดลยังเคลื่อนไหวต่อ');}
function timeFmt(t){return Math.floor(Math.max(0,t)/60)+':'+String(Math.floor(Math.max(0,t)%60)).padStart(2,'0');}
let arAutoRemaining=0,arAutoLast=null;
function stepAutoAR(dt){
 if(arMode!=='xr'||!placed||busy||!model)return;
 arAutoRemaining-=Math.min(dt,.12);if(arAutoRemaining>0)return;
 const k=current.key;
 if(k==='godzilla'){
  if(arAutoLast==='walk'||arAutoLast===null){
   if(arAutoLast===null){arAutoLast='walk';arAutoRemaining=6;return;}
   const next=Math.random()<.5?'roar':'atomic';startAction(next);arAutoLast=next;arAutoRemaining=13;
  }else{stopAction();arAutoLast='walk';arAutoRemaining=6+Math.random()*3;}
 }else if(k==='gundam'||k==='blastrizer'){
  const ids=current.actions.map(a=>a[0]).filter(x=>x!==arAutoLast);
  const next=ids[Math.floor(Math.random()*ids.length)];startAction(next);arAutoLast=next;arAutoRemaining=13;
 }else if(k==='zombie'){
  if(anim)stopAction();else startAction('scare');arAutoRemaining=anim?11:4;
 }else{
  if(!arAutoLast){startAction(current.actions[0][0]);arAutoLast=current.actions[0][0];}
  arAutoRemaining=1000000;
 }
}
function step(dt){
 clock+=dt;
 if(!model||busy)return;
 if(arMode==='xr'&&!placed)return;
 stepAutoAR(dt);
 idleTime+=Math.min(dt,.12);
 if(current.key==='blastrizer'){
   mixer?.update(Math.min(dt,.12));spaceStation?.update(dt);
   modelGroup.position.y=.105*Math.sin(clock*2*Math.PI/3.9);
   if(anim){anim.t=activeAction?.time||0;$('progress').style.width=(anim.t/Math.max(.01,anim.duration)*100)+'%';$('timeLabel').textContent=timeFmt(anim.t)+' / '+timeFmt(anim.duration)+' ↻';}
   return;
 }
 if(current.key==='gundam'){
   mixer?.update(Math.min(dt,.16));
   // Gentle continuous zero-gravity drift complements the original rig motion in every clip.
   modelGroup.position.y=.065*Math.sin(clock*2*Math.PI/3.8);
   if(anim){anim.t=activeAction?.time||0;$('progress').style.width=(anim.t/Math.max(.01,anim.duration)*100)+'%';$('timeLabel').textContent=timeFmt(anim.t)+' / '+timeFmt(anim.duration)+' ↻';}
   return;
 }
 
 
 if(current.key==='godzilla'&&(!anim||anim.key==='walk')){walking(dt);if(anim){anim.t=activeAction.time;$('progress').style.width=(anim.t/anim.duration*100)+'%';$('timeLabel').textContent=timeFmt(anim.t)+' ↻';}return;}
 if(!anim){if(current.key==='ae86')animateCar(idleTime,dt);else if(current.key==='fnaf')animateFnaf(idleTime);}
 if(anim){
  if(anim.type==='music'||anim.type==='godsound'||anim.type==='catsound'){
   if(Number.isFinite(media.music.duration)&&media.music.duration>0)anim.duration=media.music.duration;
   anim.t=media.music.currentTime;
   if(media.music.ended){if(anim.type==='godsound'||anim.type==='catsound')stopAction();else finishMusic();return;}
  }else anim.t=(performance.now()-anim.start)/1000;
  const t=anim.t;
  if(anim.type==='pose')return;
  if(current.key==='godzilla')animateGodzilla(t);
  if(current.key==='zombie')zombiePose(t);
  if(current.key==='ae86')animateCar(idleTime,dt);
  if(current.key==='fnaf')animateFnaf(idleTime);
  $('progress').style.width=(Math.min(1,t/Math.max(.01,anim.duration))*100)+'%';$('timeLabel').textContent=timeFmt(t)+' / '+timeFmt(anim.duration);
  if(anim.type==='timer'&&t>=anim.duration){stopAction();return;}
 }
 stepSmoke(Math.min(.08,dt));
}
async function enterCamera(){if(!navigator.mediaDevices?.getUserMedia){toast('ต้องเปิด HTTPS หรือ localhost และอนุญาตกล้อง');return;}try{
 stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});$('cameraVideo').srcObject=stream;await $('cameraVideo').play();arMode='camera';$('viewer').classList.add('camera');$('modeTag').querySelector('span').textContent='CAMERA AR';$('arBtn').classList.add('on');$('arBtn').querySelector('span').textContent='ปิดกล้อง AR';$('modeNote').textContent='โหมดกล้อง • โมเดลวางบนภาพ ไม่ได้ล็อกกับพื้นจริง';$('hint').textContent='ปัดหมุน · ซูม · ลากสองนิ้วเพื่อเลื่อน';ground.visible=false;resize();toast('เปิดกล้องแล้ว');
 }catch(e){stream?.getTracks().forEach(t=>t.stop());stream=null;toast('เปิดกล้องไม่ได้: '+(e.name==='NotAllowedError'?'กรุณาอนุญาตกล้อง':e.message));}}
function closeCamera(){stream?.getTracks().forEach(t=>t.stop());stream=null;$('cameraVideo').pause();$('cameraVideo').srcObject=null;$('viewer').classList.remove('camera');set3dMode();}
function set3dMode(){if(catHall)catHall.visible=false;arAutoRemaining=0;if(arMode==='xr'&&anim)stopAction();arMode='3d';document.body.classList.remove('xr','xr-scanning');$('modeTag').querySelector('span').textContent='3D VIEW';$('arBtn').classList.remove('on');$('arBtn').querySelector('span').textContent='เปิดกล้อง AR';$('modeNote').textContent='โหมด 3D • AR สแกนพื้นจริงบน iPhone และ Android ที่รองรับ';$('hint').textContent='ลากเพื่อหมุน · บีบสองนิ้วเพื่อซูม';$('arHint').hidden=true;anchor.position.set(0,0,0);anchor.quaternion.identity();anchor.scale.setScalar(1);anchor.visible=true;ground.visible=current?.key!=='ae86'&&current?.key!=='zombie'&&current?.key!=='gundam'&&current?.key!=='blastrizer';if(spaceStation)spaceStation.group.visible=true;controls.enabled=true;placed=false;resize();resetView();updateButtons();}
function restartScan(){
 arAutoRemaining=0;arAutoLast=null;
 if(current?.key==='zombie'&&anim)stopAction();
 arPlacementToken++;worldAnchor?.delete?.();worldAnchor=null;lastHit=null;placed=false;anchor.visible=false;if(reticle)reticle.visible=false;
 document.body.classList.add('xr-scanning');$('arHint').hidden=false;$('arHint').textContent='ขยับกล้องช้า ๆ แล้วเล็งพื้นเรียบ รอวงแหวนสีเขียว';updateButtons();
}
function placeXR(){
 if(busy||!lastHit||!reticle?.visible||placed)return;
 const session=xrSession,hit=lastHit,token=++arPlacementToken;
 anchor.position.setFromMatrixPosition(reticle.matrix);
 const cam=renderer.xr.getCamera(),dir=cam.getWorldPosition(V()).sub(anchor.position);
 anchor.quaternion.setFromAxisAngle(V(0,1,0),Math.atan2(dir.x,dir.z));
 const scale={godzilla:.83,zombie:.68,ae86:.55,fnaf:.75,gundam:.70,blastrizer:.63}[current.key]||.75;if(catHall)catHall.visible=current.key==='zombie';
 anchor.scale.setScalar(scale);anchor.visible=true;placed=true;reticle.visible=false;
 document.body.classList.remove('xr-scanning');$('arHint').hidden=false;
 $('arHint').textContent=current.key==='zombie'?'วางแล้ว · เอฟเฟกต์สยองขวัญจะเริ่มเอง':'วางแล้ว · เล่นท่าทางอัตโนมัติ · เดินดูรอบโมเดลได้';
 if(hit.createAnchor)try{Promise.resolve(hit.createAnchor()).then(a=>{if(xrSession===session&&placed&&token===arPlacementToken)worldAnchor=a;else a.delete?.();}).catch(()=>{});}catch{}
 arAutoRemaining=.70;arAutoLast=null;
 updateButtons();
}
async function enterXR(){
 if(arStarting)return;arStarting=true;
 if(expanded)setExpanded(false);
 try{
  const session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test','dom-overlay'],domOverlay:{root:$('app')},optionalFeatures:['local-floor','anchors']});
  xrSession=session;
  session.addEventListener('end',()=>{arPlacementToken++;worldAnchor?.delete?.();worldAnchor=null;lastHit=null;hitSource?.cancel?.();hitSource=null;xrSession=null;if(reticle)reticle.visible=false;set3dMode();},{once:true});
  hasFloorReference=false;try{await session.requestReferenceSpace('local-floor');hasFloorReference=true;}catch{}
  renderer.xr.setReferenceSpaceType(hasFloorReference?'local-floor':'local');await renderer.xr.setSession(session);
  arMode='xr';controls.enabled=false;ground.visible=false;document.body.classList.add('xr');$('modeTag').querySelector('span').textContent='WORLD AR';$('arBtn').classList.add('on');$('arBtn').querySelector('span').textContent='ออกจาก AR';
  if(!reticle){reticle=new THREE.Mesh(new THREE.RingGeometry(.12,.15,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x75f8b7,side:THREE.DoubleSide,depthTest:false}));reticle.matrixAutoUpdate=false;reticle.renderOrder=100;scene.add(reticle);}
  restartScan();const viewer=await session.requestReferenceSpace('viewer');hitSource=await session.requestHitTestSource({space:viewer});session.addEventListener('select',placeXR);
  updateButtons();
 }catch(e){console.warn('WebXR unavailable',e);if(xrSession)await xrSession.end().catch(()=>{});xrSession=null;set3dMode();offerCamera();}
 finally{arStarting=false;}
}
function resetQuickLookLabels(){
 $('arBtn').querySelector('span').textContent='เปิดกล้อง AR';
 if($('fullArBtn')){$('fullArBtn').title='เปิดกล้อง AR';$('fullArBtn').setAttribute('aria-label','เปิดกล้อง AR');}
}
function setQuickLookLabels(text){
 $('arBtn').querySelector('span').textContent=text;
 if($('fullArBtn')){$('fullArBtn').title=text;$('fullArBtn').setAttribute('aria-label',text);}
}
function offerCamera(){
 if(confirm('อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับการสแกนพื้นจริง\nต้องการใช้โหมดกล้องแบบซ้อนภาพแทนหรือไม่? โหมดนี้ไม่ล็อกตำแหน่งกับพื้นจริง'))enterCamera();
}
async function toggleAR(){
 if(arStarting)return;
 if(current?.key==='zombie'&&anim)stopAction();
 if(arMode==='camera'){closeCamera();return;}
 if(arMode==='xr'){await xrSession?.end();return;}
 if(!model||busy){toast('กรุณารอโหลดโมเดลให้เสร็จ');return;}
 if(supportsQuickLook()){
  if(current.key==='zombie'&&!confirm('ฉากแมวอ้อนจะเริ่มเล่นอัตโนมัติ มีท่าทางสยองขวัญ ต้องการเปิด AR หรือไม่?'))return;
  openQuickLook(current.key,{
   reset:resetQuickLookLabels,
   notice:toast,
   progress:p=>{setQuickLookLabels('เตรียม AR '+Math.round(p*100)+'%');if(p===0)toast('กำลังเตรียมไฟล์ AR ขนาดใหญ่ กรุณารอ');},
   prepared:()=>{setQuickLookLabels('AR พร้อม · แตะเพื่อวาง');toast('ดาวน์โหลดเสร็จแล้ว กดเปิด AR อีกครั้ง');}
  });return;
 }
 if(navigator.xr?.requestSession&&xrSupported!==false){await enterXR();return;}
 offerCamera();
}
$('arBtn').onclick=toggleAR;
$('app').addEventListener('beforexrselect',ev=>{if(ev.target?.closest?.('button,aside,dialog'))ev.preventDefault();});
const xrPointers=new Map();let pinchDistance=0;
$('viewer').addEventListener('pointerdown',e=>{if(arMode!=='xr'||!placed||e.target.closest('button'))return;xrPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(xrPointers.size===2){const [a,b]=[...xrPointers.values()];pinchDistance=Math.hypot(a.x-b.x,a.y-b.y);} });
$('viewer').addEventListener('pointermove',e=>{if(arMode!=='xr'||!placed||!xrPointers.has(e.pointerId))return;const old=xrPointers.get(e.pointerId);xrPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(xrPointers.size===1){anchor.rotateY((e.clientX-old.x)*.008);}else if(xrPointers.size===2){const [a,b]=[...xrPointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinchDistance>0)anchor.scale.setScalar(THREE.MathUtils.clamp(anchor.scale.x*d/pinchDistance,.18,2.3));pinchDistance=d;}});
for(const n of ['pointerup','pointercancel','pointerleave'])$('viewer').addEventListener(n,e=>{xrPointers.delete(e.pointerId);pinchDistance=0;});
let xrSupported=null;if(navigator.xr?.isSessionSupported)navigator.xr.isSessionSupported('immersive-ar').then(x=>xrSupported=x).catch(()=>xrSupported=false);else xrSupported=false;
function xrFrame(frame){
 if(!frame||!xrSession||!hitSource||!reticle)return;
 const ref=renderer.xr.getReferenceSpace();if(!ref)return;
 if(placed){if(worldAnchor){const pose=frame.getPose(worldAnchor.anchorSpace,ref);if(pose)anchor.position.setFromMatrixPosition(new THREE.Matrix4().fromArray(pose.transform.matrix));}return;}
 lastHit=null;reticle.visible=false;
 for(const hit of frame.getHitTestResults(hitSource)){
  const pose=hit.getPose(ref),matrix=pose?.transform.matrix;if(!horizontalFloor(matrix)||(hasFloorReference&&Math.abs(matrix[13])>.28))continue;
  lastHit=hit;reticle.matrix.fromArray(matrix);reticle.visible=true;break;
 }
 $('arHint').textContent=reticle.visible?'พบพื้นแล้ว · แตะวงแหวนเพื่อวางโมเดล':'กำลังสแกนพื้น · ขยับกล้องช้า ๆ และเล็งลงพื้น';
}
// Expanded viewer and composited snapshots (model plus camera feed when in CAMERA AR).
let expanded=false, photoUrl=null, photoFile=null, takingPhoto=false;
function syncExpandedActions(){
 const bar=$('fullActions');if(!bar)return;
 const regular=[...$('actionBar').children];
 if(bar.children.length!==regular.length||regular.some((b,i)=>bar.children[i]?.dataset.id!==b.dataset.id)){
  bar.replaceChildren(...regular.map(b=>{
   const a=document.createElement('button');a.dataset.id=b.dataset.id;a.onclick=()=>startAction(b.dataset.id);return a;
  }));
 }
 regular.forEach((b,i)=>{const a=bar.children[i];a.textContent=b.dataset.label;a.disabled=b.disabled;a.classList.toggle('active',b.classList.contains('active'));a.setAttribute('aria-pressed',b.getAttribute('aria-pressed')||'false');});
}
function setExpanded(on){
 if(on&&arMode==='xr'){toast('โหมด WORLD AR แสดงเต็มจออยู่แล้ว');return;}
 if(expanded===on)return;
 const oldAspect=camera.aspect;
 expanded=on;document.body.classList.toggle('viewer-expanded',on);
 $('expandedControls').hidden=!on;
 $('expandBtn').setAttribute('aria-pressed',String(on));
 $('expandBtn').setAttribute('aria-label',on?'ออกจากหน้าจอขยาย':'ขยายเต็มหน้าจอ');
 $('expandBtn').title=on?'ออกจากหน้าจอขยาย':'ขยายเต็มหน้าจอ';
 $('expandBtn').querySelector('path').setAttribute('d',on?'M3 8h5V3m13 5h-5V3M3 16h5v5m13-5h-5v5':'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5');
 resize();
 // Preserve the user's orbit angle and scale the distance only to compensate for aspect change.
 if(controls.enabled&&oldAspect>0&&camera.aspect>0){
  const factor=Math.max(1,1/camera.aspect)/Math.max(1,1/oldAspect)*(on?.90:1/.90);
  camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);controls.update();
 }
 syncExpandedActions();
}
$('expandBtn').onclick=()=>setExpanded(!expanded);
$('fullCloseBtn').onclick=()=>setExpanded(false);
$('fullArBtn').onclick=toggleAR;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&expanded&&!$('photoDialog').open)setExpanded(false);});
function drawCover(ctx,source,w,h){
 const sw=source.videoWidth||source.width,sh=source.videoHeight||source.height;
 if(!sw||!sh)return;
 const scale=Math.max(w/sw,h/sh),dw=sw*scale,dh=sh*scale;
 ctx.drawImage(source,(w-dw)/2,(h-dh)/2,dw,dh);
}
function takePhoto(){
 if(takingPhoto||busy||!model)return toast('กรุณารอโมเดลพร้อมก่อนถ่ายภาพ');
 if(arMode==='xr')return toast('โหมด WORLD AR ไม่สามารถถ่ายภาพกล้องโดยตรงได้');
 const video=$('cameraVideo');
 if(arMode==='camera'&&video.readyState<2)return toast('กรุณารอภาพกล้องก่อนถ่าย');
 takingPhoto=true;
 try{
  resize();renderWithGlow();
  const source=renderer.domElement,output=document.createElement('canvas');
  output.width=source.width;output.height=source.height;
  const w=output.width,h=output.height,ctx=output.getContext('2d'),v=$('viewer');
  if(arMode==='camera'){
   ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);
   if(getComputedStyle(video).visibility!=='hidden'){
    ctx.filter=getComputedStyle(video).filter;drawCover(ctx,video,w,h);ctx.filter='none';
   }
  }else if(current.key==='gundam'){ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);if(photoStarfield)drawCover(ctx,photoStarfield,w,h);}
  else if(current.key==='blastrizer'){ctx.fillStyle='#121019';ctx.fillRect(0,0,w,h);}
  else if(current.key==='zombie'){ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);}
  else{const g=ctx.createRadialGradient(w*.5,h*.36,0,w*.5,h*.36,Math.max(w,h)*.8);g.addColorStop(0,'#323b43');g.addColorStop(.65,'#171e24');g.addColorStop(1,'#11171b');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);}
  // Capture immediately after rendering so WebGL's non-preserved buffer is still valid.
  ctx.filter=getComputedStyle($('canvasHost')).filter;ctx.drawImage(source,0,0,w,h);ctx.filter='none';
  if(current.key==='zombie'){
   if(!$('blackout').hidden){ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);}
   if(!$('catGrain').hidden){ctx.save();ctx.globalAlpha=parseFloat(getComputedStyle($('catGrain')).opacity)||.7;ctx.globalCompositeOperation='overlay';ctx.drawImage($('catGrain'),0,0,w,h);ctx.restore();}
   if(!$('catFlicker').hidden){ctx.fillStyle='rgba(0,0,0,'+(parseFloat(getComputedStyle($('catFlicker')).opacity)||0)+')';ctx.fillRect(0,0,w,h);}
   if(!$('bloodOverlay').hidden){ctx.save();ctx.globalAlpha=parseFloat(getComputedStyle($('bloodOverlay')).opacity)||0;ctx.drawImage($('bloodOverlay'),0,0,w,h);ctx.restore();}
  }
  const filename='AR-Gallery-'+current.key+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png';
  output.toBlob(blob=>{
   takingPhoto=false;if(!blob){toast('บันทึกภาพไม่สำเร็จ');return;}
   if(photoUrl)URL.revokeObjectURL(photoUrl);
   photoUrl=URL.createObjectURL(blob);photoFile=new File([blob],filename,{type:'image/png'});
   $('photoPreview').src=photoUrl;$('photoDownload').href=photoUrl;$('photoDownload').download=filename;
   $('photoShare').hidden=!(navigator.canShare?.({files:[photoFile]})&&navigator.share);
   $('photoDialog').showModal();
  },'image/png');
 }catch(e){takingPhoto=false;console.warn(e);toast('ถ่ายภาพไม่สำเร็จ กรุณาลองใหม่');}
}
$('photoBtn').onclick=takePhoto;
$('photoClose').onclick=()=>$('photoDialog').close();
$('photoShare').onclick=async()=>{if(!photoFile)return;try{await navigator.share({files:[photoFile],title:'AR Gallery'});}catch(e){if(e.name!=='AbortError')toast('แชร์ภาพไม่สำเร็จ');}};

renderer.setAnimationLoop((now,frame)=>{const dt=Math.max(0,Math.min(1.0,(now-framePrev)/1000));framePrev=now;xrFrame(frame);step(dt);if(!renderer.xr.isPresenting&&controls.enabled)controls.update();renderWithGlow();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(anim)stopAction();if(arMode==='camera')closeCamera();}});
window.addEventListener('pagehide',()=>{stopAudio();stream?.getTracks().forEach(t=>t.stop());});
window.addEventListener('unhandledrejection',e=>console.warn('Async operation:',e.reason));
if(location.hostname==='localhost'||location.hostname==='127.0.0.1'){
 window.arDiagnostics=()=>({key:current?.key,ready:!busy,worldAR:arMode,placed,walkPosition:motionRoot.position.toArray(),walkYaw:motionRoot.rotation.y,anim:anim?.key,t:anim?.t,clipTime:activeAction?.time,activeClip:activeAction?.getClip().name,godCharge:godCharge.value,godStrength:godStrength.value,clips:clips.map(c=>({name:c.name,duration:c.duration})),moonVisible:moonGroup?.visible,spaceTime:spaceStation?.action.time,carParked,carVisible:modelGroup?.visible,carTime:baseAction?.time,beam:beam?.visible,camera:camera.position.toArray(),target:controls.target.toArray(),catVisible:current?.key==='zombie'?modelGroup?.visible:undefined,catAttack:$('viewer').classList.contains('cat-attack'),bloodOpacity:$('bloodOverlay').style.opacity,media:{time:media.music.currentTime,duration:media.music.duration,paused:media.music.paused}});
}
selectModel(config[0]);
