import {experienceEvents,legalDropTargets} from './experience-events.js';
const data=el=>{try{return JSON.parse(el.dataset.drag);}catch{return null;}};
export function createExperience(root){
 const media=matchMedia('(prefers-reduced-motion: reduce)'),animations=new Set(),seen=new Set(),pending=[];let host=null,run=null,dragging=false,enabled=true,paused=false;
 const query=(selector,match=()=>true)=>[...root.querySelectorAll(selector)].find(el=>!el.closest('[data-transition-owned]')&&match(el));
 const target=name=>query('[data-target]',el=>el.dataset.target===name);
 const item=d=>query('[data-drag]',el=>{const a=data(el);return a&&a.kind===d.kind&&(d.id?a.id===d.id:a.item===d.item);});
 function box(el){if(!el)return null;const r=el.getBoundingClientRect(),stage=root.querySelector('.stage').getBoundingClientRect(),scale=stage.width/983;return {x:(r.x-stage.x)/scale,y:(r.y-stage.y)/scale,w:r.width/scale,h:r.height/scale};}
 function visual(el){const source=el?.querySelector('.sprite,.asset-icon');if(!source)return null;const clone=source.cloneNode(true);for(const n of [clone,...clone.querySelectorAll('*')]){n.removeAttribute('id');n.removeAttribute('data-key');n.removeAttribute('data-c');n.removeAttribute('data-drag');n.removeAttribute('data-target');n.style.animation='none';}return clone;}
 function ensure(){if(!host?.isConnected){host=document.createElement('div');host.className='experience-layer';host.setAttribute('data-transition-owned','');root.querySelector('.stage').append(host);}return host;}
 function remove(el){el.remove();if(host&&!host.childNodes.length){host.remove();host=null;}}
 function animate(el,frames,duration){const a=el.animate(frames,{duration,easing:'ease-out'});animations.add(a);if(paused)a.pause();a.finished.then(()=>{animations.delete(a);remove(el);},()=>{animations.delete(a);remove(el);});return a;}
 function ring(rect){if(!rect||!enabled||media.matches)return;const el=document.createElement('div');el.className='landing-ring';Object.assign(el.style,{left:rect.x+'px',top:rect.y+'px',width:rect.w+'px',height:rect.h+'px'});el.inert=true;el.setAttribute('aria-hidden','true');ensure().append(el);animate(el,[{opacity:.7,transform:'scale(.98)'},{opacity:0,transform:'scale(1.03)'}],180);}
 function fly(intent,destination){if(!intent?.visual||!intent.from||!destination||!enabled||media.matches||intent.drag)return;
  const el=document.createElement('div');el.className='experience-flight';el.inert=true;el.setAttribute('aria-hidden','true');el.append(intent.visual);const a=intent.from,b=destination;
  Object.assign(el.style,{left:a.x+'px',top:a.y+'px',width:a.w+'px',height:a.h+'px'});ensure().append(el);
  animate(el,[{opacity:.85,transform:'translate(0,-2px) scale(1.03)'},{opacity:0,transform:`translate(${b.x+b.w/2-a.x-a.w/2}px,${b.y+b.h/2-a.y-a.h/2}px) scale(.9)`}],170);
 }
 function note(event){
  const old=host?.querySelector('[data-note-key="'+event.key.replaceAll('"','')+'"]');if(old){for(const a of old.getAnimations())a.cancel();remove(old);}
  // Bounded feedback: newest customer note and newest completion note only.
  const channel=event.type==='complaint'?'complaint':'completed';for(const old of host?.querySelectorAll('[data-channel="'+channel+'"]')||[]){for(const a of old.getAnimations())a.cancel();remove(old);}
  const el=document.createElement('div');el.className='reaction-note '+channel;el.dataset.noteKey=event.key;el.dataset.channel=channel;el.setAttribute('role','status');el.setAttribute('aria-live','polite');
  const name=document.createElement('strong');name.textContent=event.name;const text=document.createElement('span');text.textContent=event.text;el.append(name,text);ensure().append(el);
  animate(el,media.matches||!enabled?[{opacity:1},{opacity:1}]:[{opacity:0,offset:0},{opacity:1,offset:.07},{opacity:1,offset:.9},{opacity:0,offset:1}],2200);
 }
 function clear(){dragging=false;for(const a of animations)a.cancel();animations.clear();host?.remove();host=null;pending.length=0;seen.clear();for(const el of root.querySelectorAll('.drop-eligible'))el.classList.remove('drop-eligible');}
 function sync(){paused=root.querySelector('.stage')?.dataset.paused==='true';for(const a of animations)if(paused)a.pause();else if(a.playState==='paused')a.play();}
 function capture(command,args,s){
  let source=null,dest=null,destName=null;
  if(command==='WS_TAKE'||command==='WS_FETCH'){source=item({kind:'stock',item:args.material});destName=command==='WS_FETCH'?args.target:'item:'+args.material;}
  else if(command==='WS_PUT'){source=item({kind:'item',item:args.item});destName=args.target;}
  else if(command==='WS_DELIVER'){source=item({kind:'food',id:args.foodId});destName=s.stage==='TUTORIAL'?'teacher':'order:'+args.orderId;}
  else if(command==='WS_START'){destName=args.machine==='wash'?'wash':'pulp';}
  else if(command==='WS_COLLECT'){source=target(args.machine==='heater'?'pot':'steamer');dest=root.querySelector('.tray-art');}
  if(destName&&!destName.startsWith('item:'))dest=target(destName);
  return {from:box(source),to:box(dest),visual:visual(source),destName,drag:dragging};
 }
 function record(before,after,command,args,ok,intent){
  if(ok&&before&&after&&(before.session!==after.session||(after.clock?.time||0)<(before.clock?.time||0)||command==='RESTART_TUTORIAL'))clear();
  for(const event of experienceEvents(before,after,command,args,ok))pending.push(event);
  if(ok&&intent&&(intent.from||intent.to||intent.destName))pending.push({type:'motion',intent});
 }
 function commit(s,ui){
  if(ui.title||!s){clear();run=null;return;}
  const key=s.id+':'+s.session+':'+s.day;if(run!==key){const next=pending.splice(0);clear();run=key;pending.push(...next);}
  enabled=ui.effects!==false;sync();
  const events=pending.splice(0).map(e=>{if(e.type==='motion'){const i=e.intent;e.destination=i.to||box(i.destName?.startsWith('item:')?item({kind:'item',item:i.destName.slice(5)}):target(i.destName));}else if(e.type==='completed')e.destination=box(e.machine==='wash'?item({kind:'item',item:'processed'}):e.machine==='pulp'?item({kind:'item',item:'base'}):target(e.machine==='heater'?'pot':'steamer'));return e;});
  for(const e of events){
   if(e.type==='motion'){fly(e.intent,e.destination);ring(e.destination);continue;}
   if(e.kind!=='wrong'){if(seen.has(e.key))continue;seen.add(e.key);}note(e);
   if(e.type==='completed')ring(e.destination);
  }
 }
 function highlight(s,d){for(const el of root.querySelectorAll('.drop-eligible'))el.classList.remove('drop-eligible');if(enabled)for(const name of legalDropTargets(s,d))target(name)?.classList.add('drop-eligible');}
 function endDrag(ghost,{ok,x,y,origin}){
  dragging=false;for(const el of root.querySelectorAll('.drop-eligible'))el.classList.remove('drop-eligible');
  if(!ghost)return;if(ok||media.matches||!enabled){ghost.remove();return;}
  ghost.inert=true;ghost.setAttribute('aria-hidden','true');ghost.setAttribute('data-transition-owned','');
  animate(ghost,[{transform:`translate(${x}px,${y}px) translate(-50%,-50%) scale(1.04)`},{transform:`translate(${origin[0]}px,${origin[1]}px) translate(-50%,-50%) scale(1)`,opacity:0}],170);
 }
 const reduced=()=>{if(media.matches){for(const a of [...animations])if(a.effect?.target?.classList.contains('reaction-note')){}else a.cancel();}};media.addEventListener('change',reduced);
 return {capture,record,commit,clear,sync,highlight,beginDrag(s,d){dragging=true;highlight(s,d);},endDrag,destroy(){clear();media.removeEventListener('change',reduced);}};
}
