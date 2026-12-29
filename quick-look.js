// Apple Quick Look: select a pre-baked action sequence and launch the native AR viewer.
// Large USDZ files use valid uncompressed USDZ bytes reassembled from GitHub-friendly chunks.
const variants={godzilla:2,zombie:1,ae86:1,fnaf:1,gundam:2,blastrizer:2};
const large={fnaf0:4,blastrizer0:2,blastrizer1:2};
let pending=null,ready=null;
export function supportsQuickLook(){
 const a=document.createElement('a');
 try{return a.relList.supports('ar');}catch{return false;}
}
export function pickVariant(key,rng=Math.random){
 const count=variants[key]||1;
 const i=Math.min(count-1,Math.floor(rng()*count));return key+i;
}
function launch(url){
 const a=document.createElement('a');a.rel='ar';a.href=url;if(url.startsWith('blob:'))a.download='AR-Gallery.usdz';
 const img=document.createElement('img');img.alt='AR';img.src='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD+wAAAAASUVORK5CYII=';
 a.append(img);a.style.cssText='position:fixed;width:1px;height:1px;left:0;top:0;opacity:0;pointer-events:none';
 document.body.append(a);a.click();setTimeout(()=>a.remove(),3000);
}
export function resetQuickLook(){
 if(ready){const url=ready.url;ready=null;setTimeout(()=>URL.revokeObjectURL(url),120000);}
 if(pending){pending.controller.abort();pending=null;}
}
export function openQuickLook(key,callbacks){
 if(ready?.key===key){
  const url=ready.url;ready=null;callbacks.reset();launch(url);setTimeout(()=>URL.revokeObjectURL(url),15*60*1000);return;
 }
 if(pending?.key===key){callbacks.notice('กำลังเตรียมโมเดล AR กรุณารอ');return;}
 resetQuickLook();const id=pickVariant(key),count=large[id];
 if(!count){callbacks.reset();launch(new URL('assets/ar/'+id+'.usdz?v=16',document.baseURI).href);return;}
 const controller=new AbortController();const token={key,controller};pending=token;callbacks.progress(0);
 (async()=>{
  try{
   const chunks=[];for(let i=1;i<=count;i++){
    const res=await fetch(new URL('assets/ar/'+id+'.part'+i+'.bin?v=16',document.baseURI),{signal:controller.signal});if(!res.ok)throw Error('ดาวน์โหลดส่วน '+i+' ไม่สำเร็จ ('+res.status+')');
    chunks.push(await res.blob());if(pending!==token)return;callbacks.progress(i/count);
   }
   if(pending!==token)return;
   const blob=new Blob(chunks,{type:'model/vnd.usdz+zip'});ready={key,url:URL.createObjectURL(blob)};pending=null;
   callbacks.prepared();
  }catch(e){if(pending!==token)return;pending=null;callbacks.reset();callbacks.notice('เตรียม AR ไม่สำเร็จ: '+e.message);}
 })();
}
