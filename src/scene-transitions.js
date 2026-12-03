// Visual-only transitions. Commands, clocks and inventory never wait for animation.
export function transitionKind(before,after){
 if(before?.mode==='title'&&after&&after.mode!=='title')return {kind:'scene',duration:500};
 if(!before||!after||before.run!==after.run||after.mode==='title')return {kind:'none',duration:0};
 if(['intro','workshop'].includes(before.mode)&&['intro','workshop'].includes(after.mode)&&before.mode!==after.mode)return {kind:'local',duration:180};
 if(before.camera!==after.camera){
  const nightChange=before.location?.includes('夜间')!==after.location?.includes('夜间');
  return {kind:'scene',duration:nightChange?850:500};
 }
 return {kind:'local',duration:160};
}
const owned=el=>el.closest?.('[data-transition-owned]');
function metadata(content){const art=content?.querySelector('.art-board');return content?{run:content.dataset.runKey,mode:content.dataset.mode,camera:art?.dataset.camera,location:art?.dataset.location}:null;}
const key=el=>el.dataset.key||el.className;
const localNodes=content=>[...content.querySelectorAll('.art-layer[data-layer-kind="actor"],.art-layer[data-layer-kind="ui"],.speech-copy,.art-frame-hint,.narrator,.sheet')].filter(el=>!owned(el)&&!el.closest('.sheet .sheet'));
function signature(el){if(el.matches('.art-layer'))return key(el)+'|'+el.getAttribute('style');return el.className+'|'+el.textContent+'|'+el.getAttribute('style');}
function snapshot(source){
 const copy=source.cloneNode(true);copy.setAttribute('data-transition-owned','');copy.setAttribute('aria-hidden','true');copy.inert=true;
 copy.querySelectorAll('[data-transition-owned]').forEach(el=>el.remove());
 const originals=[source,...source.querySelectorAll('*')].filter(n=>n===source||!owned(n)),copies=[copy,...copy.querySelectorAll('*')];
 for(let i=0;i<copies.length;i++){
  const n=copies[i];n.removeAttribute('id');n.removeAttribute('data-key');n.removeAttribute('data-c');n.removeAttribute('data-drag');n.removeAttribute('data-target');n.removeAttribute('autofocus');n.setAttribute('tabindex','-1');
  const style=originals[i]&&getComputedStyle(originals[i]);
  if(style&&n.hasAttribute('data-lighting-layer')){n.style.transition='none';n.style.opacity=style.opacity;}
  if(style?.animationName&&style.animationName!=='none'){n.style.animation='none';n.style.transform=style.transform;n.style.opacity=style.opacity;}
 }
 return copy;
}
export function createSceneTransitions(root,{preference}={}){
 const media=preference||matchMedia('(prefers-reduced-motion: reduce)'),animations=new Set(),clones=new Set();let generation=0,paused=false;
 function clear(){generation++;for(const animation of animations)animation.cancel();animations.clear();for(const clone of clones)clone.remove();clones.clear();}
 function syncPause(){paused=root.querySelector('.stage')?.dataset.paused==='true';for(const a of animations)if(paused)a.pause();else if(a.playState==='paused')a.play();}
 function animate(el,from,to,duration,onEnd){
  const a=el.animate([{opacity:from},{opacity:to}],{duration,easing:'ease-in-out'});animations.add(a);if(paused)a.pause();
  a.finished.then(()=>{animations.delete(a);onEnd?.();},()=>{animations.delete(a);});
 }
 function prepare(html){
  const template=root.ownerDocument.createElement('template');template.innerHTML=html;
  const old=root.querySelector('.stage-content'),next=template.content.querySelector('.stage-content'),before=metadata(old),after=metadata(next),change=transitionKind(before,after);
  if(!old||change.kind==='none'||media.matches){clear();return null;}
  if(change.kind==='scene'){
   clear();return {kind:'scene',duration:change.duration,token:generation,copy:snapshot(old)};
  }
  const oldNodes=localNodes(old),newNodes=localNodes(next),oldMap=new Map(oldNodes.map(el=>[key(el),el])),newMap=new Map(newNodes.map(el=>[key(el),el]));
  const exits=oldNodes.filter(el=>!newMap.has(key(el))||signature(el)!==signature(newMap.get(key(el))));
  const entries=newNodes.filter(el=>!oldMap.has(key(el))||signature(el)!==signature(oldMap.get(key(el))));
  if(!exits.length&&!entries.length)return null;
  clear();
  return {kind:'local',duration:change.duration,token:generation,exits:exits.map(el=>({copy:snapshot(el),parent:el.parentElement,nextKeys:[...el.parentElement.children].slice([...el.parentElement.children].indexOf(el)+1).map(key)})),entries:entries.map(key)};
 }
 function commit(plan){
  syncPause();if(!plan||plan.token!==generation)return;
  if(plan.kind==='scene'){
   plan.copy.classList.add('transition-snapshot');root.querySelector('.stage').append(plan.copy);clones.add(plan.copy);
   const images=[...root.querySelectorAll('.stage-content img')];
   // Decode ahead behind the old view; input and simulation remain live.
   Promise.race([Promise.allSettled(images.map(im=>im.decode?.())),new Promise(resolve=>setTimeout(resolve,600))]).then(()=>{
    if(plan.token!==generation)return;
    animate(plan.copy,1,0,plan.duration,()=>{plan.copy.remove();clones.delete(plan.copy);});
   });
  }else{
   for(const {copy,parent,nextKeys} of plan.exits){if(!parent.isConnected)continue;const sibling=[...parent.children].find(el=>!owned(el)&&nextKeys.includes(key(el)));parent.insertBefore(copy,sibling||null);clones.add(copy);animate(copy,1,0,plan.duration,()=>{copy.remove();clones.delete(copy);});}
   for(const el of localNodes(root.querySelector('.stage-content')))if(plan.entries.includes(key(el)))animate(el,0,1,plan.duration);
  }
 }
 const reduced=()=>{if(media.matches)clear();};media.addEventListener('change',reduced);
 return {prepare,commit,syncPause,clear,destroy(){clear();media.removeEventListener('change',reduced);}};
}
