import {BLINK_ASSETS} from './blink-assets.js';
import {createBlinkClock} from './blink-clock.js';

// Keep the approved base sprite. Only an inspected eye window is overlaid, so
// incidental AI changes to clothing, outlines, mouth and props never flash.
export function createCharacterBlinks(root,{preference,clockFactory=createBlinkClock}={}){
 const media=preference||matchMedia('(prefers-reduced-motion: reduce)'),records=new Map();
 let destroyed=false,suspended=false;
 const owns=el=>el.closest('[data-transition-owned]');
 function dispose(r){r.alive=false;r.clock.destroy();r.window.remove();for(const im of Object.values(r.images))im.removeAttribute('src');}
 function create(layer,asset,id){
  const doc=root.ownerDocument,base=layer.querySelector('img'),[x,y,w,h]=asset.eyeRect;
  const window=doc.createElement('span'),feather=doc.createElement('span');
  window.className='blink-window';window.dataset.transitionOwned='';window.dataset.blinkAsset=id;window.dataset.blinkFrame='open';window.dataset.blinkReady='false';window.setAttribute('aria-hidden','true');
  Object.assign(window.style,{left:(x+parseFloat(base.style.left))+'px',top:(y+parseFloat(base.style.top))+'px',width:w+'px',height:h+'px'});
  feather.className='blink-feather';window.append(feather);layer.append(window);
  const images={};
  for(const frame of ['half','closed']){const im=doc.createElement('img');im.alt='';im.draggable=false;im.className='blink-frame';im.dataset.eyeFrame=frame;
   Object.assign(im.style,{width:asset.size[0]+'px',height:asset.size[1]+'px',left:-x+'px',top:-y+'px',opacity:'0'});images[frame]=im;feather.append(im);}
  const r={layer,window,images,asset,id,ready:false,loading:false,failed:false,wanted:false,alive:true};
  r.clock=clockFactory({role:asset.role,setFrame(frame){window.dataset.blinkFrame=frame;for(const [name,im] of Object.entries(images))im.style.opacity=name===frame?'1':'0';}});
  return r;
 }
 async function load(r){
  if(r.loading||r.failed||r.ready)return;r.loading=true;
  try{
   await Promise.all(Object.entries(r.images).map(async([frame,im])=>{im.src=r.asset[frame];await im.decode();if(im.naturalWidth!==r.asset.size[0]||im.naturalHeight!==r.asset.size[1])throw Error('Frame dimensions differ');}));
   if(!r.alive||destroyed)return;r.ready=true;r.window.dataset.blinkReady='true';if(r.wanted)r.clock.resume();
  }catch{if(r.alive){r.failed=true;r.window.dataset.blinkReady='failed';r.clock.pause();}}
  finally{r.loading=false;}
 }
 function sync(){
  if(destroyed)return;
  const stage=root.querySelector('.stage'),content=root.querySelector('.stage-content');
  const enabled=!!stage&&!suspended&&!root.ownerDocument.hidden&&!media.matches&&stage.dataset.paused!=='true'&&stage.dataset.effects!=='off'&&!root.querySelector('[role="dialog"]');
  const layers=new Set([...content?.querySelectorAll('.art-layer[data-layer-kind="actor"]')||[]].filter(el=>!owns(el)));
  for(const [layer,r] of records)if(!layers.has(layer)||!layer.isConnected){dispose(r);records.delete(layer);}
  for(const layer of layers){
   const id=layer.dataset.key?.replace('scene-layer:',''),asset=BLINK_ASSETS[id];if(!asset)continue;
   let r=records.get(layer);if(!r){r=create(layer,asset,id);records.set(layer,r);}
   r.wanted=enabled;
   if(!enabled)r.clock.pause();else if(r.ready)r.clock.resume();else void load(r);
  }
 }
 media.addEventListener('change',sync);
 return {sync,suspend(){suspended=true;sync();},resume(){suspended=false;sync();},destroy(){destroyed=true;for(const r of records.values())dispose(r);records.clear();media.removeEventListener('change',sync);},
  inspect(){return [...records.values()].map(r=>({id:r.id,ready:r.ready,failed:r.failed,active:r.clock.active,frame:r.window.dataset.blinkFrame}));}};
}
