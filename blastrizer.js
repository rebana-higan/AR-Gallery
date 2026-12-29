import * as THREE from 'three';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);

// Keep all authored tracks, including channels with only a few keys.
// Sampling both boundaries makes a seamless ping-pong of the airborne pose possible.
export function hoverClip(clip,start,end){
 const tracks=clip.tracks.map(track=>{
  const it=track.createInterpolant(),times=[start,...Array.from(track.times).filter(t=>t>start&&t<end),end],values=[];
  const stride=track.getValueSize();
  for(const t of times)values.push(...Array.from(it.evaluate(t)).slice(0,stride));
  const out=track.clone();out.times=new Float32Array(times.map(t=>t-start));out.values=new Float32Array(values);return out;
 });
 return new THREE.AnimationClip(clip.name+' · Hover',end-start,tracks);
}

export function polishRobot(model,environment){
 const mats=new Set();
 model.traverse(o=>{if(!o.isMesh)return;o.castShadow=false;o.receiveShadow=false;o.frustumCulled=false;for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);});
 for(const m of mats){if(!m?.isMeshStandardMaterial)continue;
  m.metalness=.61;m.roughness=.14;m.envMap=environment;m.envMapIntensity=1.18;
  if(m.emissive?.getHex())m.emissiveIntensity=2.1;
  m.needsUpdate=true;
 }
}

// Reframe the supplied, animated station diorama. The original station, all
// asteroid meshes, textures and animation nodes remain; only parent placements change.
export function createStation(data,anchor){
 const group=new THREE.Group();group.name='Animated Space Station';anchor.add(group);
 const map=data.scene;group.add(map);
 const mixer=new THREE.AnimationMixer(map),clip=data.animations[0];
 if(!clip)throw new Error('ไม่พบอนิเมชั่น Space Station');
 const action=mixer.clipAction(clip);action.setLoop(THREE.LoopRepeat,Infinity).play();mixer.setTime(5.37);
 map.scale.multiplyScalar(.43);map.position.set(-3.25,2.55,-7.4);map.updateMatrixWorld(true);
 const rocks=[];
 map.traverse(o=>{
  if(/^Cube\d+_\d+$/.test(o.name))rocks.push(o);
  if(o.isMesh){o.castShadow=false;o.receiveShadow=false;if(o.isSkinnedMesh)o.frustumCulled=false;}
 });
 const materials=new Set();map.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);});
 for(const mat of materials){if(!mat?.isMeshStandardMaterial)continue;
  if(mat.name==='rock'){mat.color.multiplyScalar(.58);mat.roughness=.94;mat.metalness=.03;mat.envMapIntensity=.16;}
  else{mat.envMapIntensity=.37;if(mat.emissive?.getHex()||mat.emissiveMap)mat.emissiveIntensity=2.2;}
  mat.needsUpdate=true;
 }
 // Composition based on the provided view: station left, dark asteroids
 // framing the top/right and bottom, with a clear central foreground for the robot.
 const layout=[
  [-4.65,-1.65,-5.2,5.7], [4.7,3.05,-6.2,6.2], [1.7,.05,-8,2.5],
  [-.3,6.2,-8.4,3.9], [5.3,-2.6,-6.6,5.2],
  [-7.5,3.5,-15,2.8], [7.4,6.5,-17,3.6], [-9,-4,-17,4.5],
  [-8.1,6,-19,3.2], [8.6,-4.2,-19,3.6], [9.8,1.2,-22,4],
  [-10,1.0,-23,4], [-7,7.2,-25,2.2], [6.2,7.8,-25,2.6],
  [-6.3,-6.1,-26,2.8], [6.2,-6.3,-27,2.8], [-11,6,-28,3.2],
  [11,-7,-29,2.8], [12,4,-30,3.1], [-12,-7,-31,2.8]
 ];
 const ordered=['Cube003_163','Cube007_167','Cube004_164','Cube009_169','Cube005_165'];
 rocks.sort((a,b)=>{const j=ordered.indexOf(a.name),k=ordered.indexOf(b.name);return (j<0?100:j)-(k<0?100:k);});
 // Place a new offset parent, not the animated node itself.
 rocks.forEach((rock,i)=>{
  const parent=rock.parent;const b=new THREE.Box3().setFromObject(rock,true),c=b.getCenter(V()),s=b.getSize(V());
  const [x,y,z,size]=layout[i%layout.length],scale=size/Math.max(s.x,s.y,s.z,.001);
  const originalLocal=parent.worldToLocal(c.clone()),targetLocal=parent.worldToLocal(V(x,y,z));
  const wrapper=new THREE.Group();wrapper.name='Asteroid placement '+i;parent.add(wrapper);wrapper.add(rock);
  wrapper.scale.setScalar(scale);wrapper.position.copy(targetLocal).addScaledVector(originalLocal,-scale);
 });
 group.updateMatrixWorld(true);
 const light=new THREE.PointLight(0xff922d,12,8,2);light.position.set(-2.15,3.8,-6.15);group.add(light);
 return {group,mixer,action,update(dt){mixer.update(Math.min(dt,.12));}};
}
