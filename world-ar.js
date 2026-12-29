// Ground hit validation and bounded continuous locomotion.
export function horizontalFloor(matrix){return !!matrix&&Number.isFinite(matrix[13])&&matrix[5]>.88;}
export function walkPath(phase,radius=.75){
 return {x:radius*Math.sin(phase),z:radius*(1-Math.cos(phase)),yaw:Math.atan2(Math.cos(phase),Math.sin(phase))};
}
export function driftLoop(t,duration,leg=4.1){
 const phase=((t%(2*leg))+2*leg)%(2*leg);
 const u=phase<=leg?phase/leg:2-phase/leg;
 return Math.min(duration-.001,Math.max(0,(.5-.5*Math.cos(Math.PI*u))*duration));
}
