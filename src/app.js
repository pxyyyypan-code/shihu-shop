import {createCharacterBlinks} from './blink-view.js';
import {createGameAudio} from './audio.js';
import {uiSound} from './audio-policy.js';
import {createExperience} from './experience-view.js';
import {createSceneTransitions} from './scene-transitions.js';
import {patchHTML} from './dom-patch.js';
import {explicitlyPaused,shouldRunClock} from './clock-policy.js';
import {interactiveState,newInteractiveGame} from './interactive-engine.js';
import {dispatch} from './engine.js';
import {clone,totalCompleted} from './state.js';
import {SaveStore} from './save.js';
import {buildPreset,practice} from './debug.js';
import {render,patchTime,icon} from './stage-view.js';
import {storyLines} from './story.js';
import {createSouvenir} from './souvenir.js';
import {entryDecision} from './entry-flow.js';
import {createFeedbackNotice,usefulFeedback} from './feedback.js';
const root=document.getElementById('app');let state=null,store,serial=0,dragging=null,suppressClick=false,lastFocus=null;
const transitions=createSceneTransitions(root),experience=createExperience(root),blinks=createCharacterBlinks(root);
const ui={title:true,saveInfo:{status:'empty'},dialog:null,tab:'buy',selected:null,feedback:'',error:false};
try{store=new SaveStore(localStorage);ui.saveInfo=store.inspect();}catch(e){ui.feedback='浏览器存储不可用，仍可进行隔离试玩。';}
let audioStorage;try{audioStorage=localStorage;}catch{}
const audio=createGameAudio({storage:audioStorage,onStatus:text=>{const el=root.querySelector('[data-audio-status]');if(el)el.textContent=text;}});
const client=crypto.randomUUID?.()||String(Date.now());
const notice=createFeedbackNotice((text,error)=>{ui.feedback=text;ui.error=error;const el=root.querySelector('.feedback');if(el){el.textContent=text;el.classList.toggle('error',error);}});
const scheduleFeedback=()=>notice.show(ui.feedback,ui.error);
function startNew(){audio.clear();const next=newInteractiveGame();store?.overwrite(next);state=next;ui.title=false;ui.dialog=null;ui.selected=null;}

function persist(){if(store&&state?.session==='main')try{store.save(state);ui.saveInfo=store.inspect();}catch(e){ui.feedback='存档未能写入：'+e.message;ui.error=true;}}
function resize(){const stage=root.querySelector('.stage');if(!stage)return;const scale=Math.min(innerWidth/983,innerHeight/553);stage.style.transform=`translate(-50%,-50%) scale(${scale})`;}
function draw(){
 const scrolls=new Map([...root.querySelectorAll('[data-scroll-key]')].map(el=>[el.dataset.scrollKey,el.scrollTop]));
 const active=document.activeElement,focus=active?.dataset?.c?{c:active.dataset.c,a:active.dataset.a}:null,wasModal=!!root.querySelector('[role="dialog"]');
 ui.audio=audio.settings;ui.audioStatus=audio.status;
 const html=render(state,ui),transition=transitions.prepare(html);
 patchHTML(root,html);resize();patchTime(root,state);transitions.commit(transition);
 for(const el of root.querySelectorAll('[data-scroll-key]'))if(scrolls.has(el.dataset.scrollKey))el.scrollTop=scrolls.get(el.dataset.scrollKey);
 const modal=root.querySelector('[role="dialog"]');root.querySelector('.stage-content').inert=!!modal;for(const h of root.querySelectorAll('.hud'))h.inert=!!modal;
 if(modal&&(!wasModal||!modal.contains(document.activeElement))){const same=focus&&[...modal.querySelectorAll('button')].find(x=>x.dataset.c===focus.c&&x.dataset.a===focus.a);(same||modal.querySelector('button,a'))?.focus({preventScroll:true});}
 else if(!modal&&wasModal){const el=lastFocus&&[...root.querySelectorAll('button')].find(x=>x.dataset.c===lastFocus.c&&x.dataset.a===lastFocus.a);el?.focus({preventScroll:true});}
 else if(!modal&&focus&&!document.activeElement?.isConnected){const el=[...root.querySelectorAll('button')].find(x=>x.dataset.c===focus.c&&x.dataset.a===focus.a);el?.focus({preventScroll:true});}
 experience.commit(state,ui);experience.highlight(state,ui.selected);audio.sync(state,ui,document.hidden);blinks.sync();syncClockLoop();
}
function engine(c,a={},save=true){const before=state,intent=experience.capture(c,a,state),r=dispatch(state,c,a,{expectedRevision:state.revision,commandId:c==='RT_TICK'?undefined:`${client}:${++serial}`});experience.record(before,r.state,c,a,r.ok,intent);if(!r.ok)throw Error(r.message);state=r.state;audio.sync(state,ui,document.hidden);audio.record(before,state,c,a,r.ok);if(save&&c!=='RT_PAUSE'){ui.feedback=usefulFeedback(r.message);persist();}return r;}
function syncPause(){if(state&&!ui.title){const p=explicitlyPaused(state,ui,document.hidden);if(state.paused!==p)engine('RT_PAUSE',{value:p},false);}}
function download(name,data,type='application/json'){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function send(c,a={}){ui.feedback='';ui.error=false;try{
 switch(c){
 case 'UI_ENTER':ui.saveInfo=store?.inspect()||{status:'empty'};{const decision=entryDecision(ui.saveInfo);if(decision==='new')startNew();else ui.dialog={kind:decision};}break;
 case 'UI_NEW':ui.dialog={kind:'new'};break;
 case 'UI_NEW_CONFIRM':if(ui.dialog?.kind!=='new')throw Error('没有新游戏确认');startNew();break;
 case 'UI_CONTINUE':{const saved=store?.inspect();if(saved?.status!=='valid')throw Error('没有有效存档');state=interactiveState(saved.state);state.paused=false;ui.title=false;ui.dialog=null;ui.selected=null;ui.feedback=state.feedback;break;}
 case 'UI_KEEP_INVITATION':{
  if(ui.title||state?.stage!=='STORY'||state.node!=='P01'||storyLines(state)[state.line].who!=='邀请')throw Error('当前没有待收好的邀请函');
  for(let i=0;i<20&&state.stage==='STORY'&&state.node==='P01';i++){const step=storyLines(state)[state.line];if(step.who!=='邀请'&&step.action!=='KEEP_INVITATION')break;engine(step.action||'NEXT',{},false);}
  ui.feedback='';persist();break;
 }
 case 'UI_PRESET':audio.clear();state=interactiveState(buildPreset(a.target,'debug'));state.paused=false;ui.title=false;ui.dialog=null;ui.selected=null;ui.feedback='隔离试玩，不覆盖主线存档。';break;
 case 'UI_PRACTICE':audio.clear();state=interactiveState(practice(state,a.day));state.paused=false;ui.dialog=null;ui.selected=null;break;
 case 'UI_TITLE':persist();ui.title=true;ui.dialog=null;ui.selected=null;ui.saveInfo=store?.inspect()||{status:'empty'};break;
 case 'UI_OPEN':lastFocus={c:document.activeElement?.dataset.c,a:document.activeElement?.dataset.a};if(a.kind==='stock'&&!state)throw Error('开始游戏后可查看库存');ui.dialog={kind:a.kind};ui.tab=a.tab||'buy';ui.selected=null;break;
 case 'UI_CLOSE':if(ui.dialog?.kind==='new'){ui.dialog={kind:ui.saveInfo.status==='invalid'?'recover':'resume'};break;}if(state?.modal){if(state.modal.kind==='lessonRecipe')engine('CONFIRM_MODAL');else engine('CANCEL_MODAL');}ui.dialog=null;break;
 case 'UI_TAB':ui.tab=a.tab;break;
 case 'UI_EFFECTS':ui.effects=ui.effects===false;experience.clear();break;
 case 'UI_AUDIO_MUTE':audio.setSettings({muted:!audio.settings.muted});break;
 case 'UI_AUDIO_TEST':await audio.unlock();void audio.play('success');break;
 case 'UI_FONT':root.style.setProperty('--text-scale',a.large?'1.15':'1');break;
 case 'UI_REFRESH_SAVE':ui.saveInfo=store.inspect();break;
 case 'UI_RESTORE_BACKUP':state=interactiveState(store.restoreBackup());state.paused=false;ui.title=false;ui.dialog=null;break;
 case 'UI_RAW_SAVE':download('石斛小铺_原始存档.txt',ui.saveInfo.raw||'','text/plain');break;
 case 'UI_EXPORT':download('石斛小铺_当前状态.json',JSON.stringify(state,null,2));break;
 case 'UI_PNG':ui.dialog={kind:'souvenir',url:await createSouvenir(state)};break;
 case 'UI_CANCEL':ui.selected=null;break;
 case 'UI_TAKE':engine('WS_TAKE',a);ui.selected=null;ui.feedback='已取出一份到工作台，可继续取料；取完后点击返回工作台。';break;
 case 'UI_RESTART':audio.clear();ui.dialog=null;syncPause();engine('SHOW_MODAL',{kind:'restart'});break;
 case 'RESTART_TUTORIAL':audio.clear();ui.dialog=null;syncPause();engine('RESTART_TUTORIAL');ui.selected=null;break;
 case 'UI_RETURN':if(ui.selected?.kind!=='item')throw Error('先选中桌面原料');drop(ui.selected,'return');break;
 case 'UI_BLENDER':engine('WS_START',{machine:'pulp'});break;
 case 'UI_ORDER':if(ui.selected?.kind==='food')drop(ui.selected,'order:'+a.orderId);else ui.dialog={kind:'order',orderId:a.orderId};break;
 case 'UI_TEACHER':if(ui.selected?.kind==='food')drop(ui.selected,'teacher');else throw Error('先选中成品或拖入成品');break;
 default:if(!state||ui.title)throw Error('请先开始游戏');engine(c,a);ui.selected=null;
 }
 if(state?.stage==='TITLE'){ui.title=true;ui.dialog=null;}syncPause();
 }catch(e){ui.feedback=e.message;ui.error=true;void audio.play('error');}scheduleFeedback();draw();}
function choose(data){if(data.kind==='food')engine('WS_SELECT_FOOD',{id:data.id});ui.selected=data;ui.feedback='已选中，请点击目标或直接拖拽。';scheduleFeedback();}
function drop(data,to){
 if(data.kind==='stock'){
  const panel=ui.dialog;try{if(to==='table')engine('WS_TAKE',{material:data.item});else engine('WS_FETCH',{material:data.item,target:to});}finally{ui.dialog=panel;}
 }else if(data.kind==='card'){if(!to.startsWith('card:'))throw Error('请放到卡片的对应位置');engine('CARD_DROP',{index:data.index,slot:Number(to.split(':')[1])});}
 else if(data.kind==='display'){if(to==='display:return')engine('STALL_REMOVE',{slot:data.item});else{if(!to.startsWith('display:'))throw Error('请放到摊桌上的对应位置');engine('STALL_DROP',{item:data.item,slot:Number(to.split(':')[1])});}}
 else if(data.kind==='food'){if(!to.startsWith('order:')&&to!=='teacher')throw Error('请把成品交给对应顾客订单或外婆');engine('WS_DELIVER',{foodId:data.id,orderId:to.split(':').slice(1).join(':')});}
 else if(to==='return')engine('WS_RETURN',{material:data.item});else engine('WS_PUT',{item:data.item,target:to});
 ui.selected=null;
}
root.addEventListener('pointerdown',()=>{void audio.unlock();},{capture:true});
root.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')void audio.unlock();},{capture:true});
root.addEventListener('input',e=>{const channel=e.target.dataset.audioVolume;if(!['music','ambient','sfx'].includes(channel))return;audio.setSettings({[channel]:Number(e.target.value)/100});const output=root.querySelector('[data-audio-output="'+channel+'"]');if(output)output.textContent=e.target.value+'%';});
root.addEventListener('click',e=>{
 if(suppressClick){suppressClick=false;e.preventDefault();return;}
 const button=e.target.closest('button'),data=button?.dataset.drag,target=button?.dataset.target;
 if(button?.disabled)return;
 try{
  if(ui.selected&&target){drop(ui.selected,target);ui.feedback='';scheduleFeedback();draw();return;}
  if(button?.dataset.c){const args=JSON.parse(button.dataset.a||'{}'),sound=uiSound(button.dataset.c,args);if(sound&&button.dataset.c!=='UI_AUDIO_TEST')void audio.play(sound);send(button.dataset.c,args);return;}
  if(data){choose(JSON.parse(data));void audio.play('click');draw();experience.highlight(state,ui.selected);return;}
  if(ui.dialog||state?.modal||e.target.closest('[data-modal],.sheet,.hud,.task-strip,.selection-bar,.return-stock,.orders'))return;
  if(ui.title){void audio.play('click');send('UI_ENTER');return;}
  if(state&&!ui.title&&state.intros.length){void audio.play('click');send('RT_CUSTOMER_DONE');return;}
  if(state&&!ui.title&&state.stage==='STORY'){void audio.play('click');const step=storyLines(state)[state.line];send(step.action||'NEXT');}
 }catch(err){ui.feedback=err.message;ui.error=true;void audio.play('error');scheduleFeedback();draw();}
});
root.addEventListener('selectstart',e=>{if(!e.target.closest('input,textarea,pre,[data-selectable]'))e.preventDefault();});
root.addEventListener('pointerdown',e=>{if(!e.target.closest('input,textarea,pre,[data-selectable]')){const selection=window.getSelection();if(selection?.rangeCount&&root.contains(selection.anchorNode))selection.removeAllRanges();}const el=e.target.closest('[data-drag]');if(!el||el.disabled||e.button!==0)return;dragging={data:JSON.parse(el.dataset.drag),x:e.clientX,y:e.clientY,pointer:e.pointerId,active:false,ghost:el.cloneNode(true)};});
document.addEventListener('pointermove',e=>{const d=dragging;if(!d||d.pointer!==e.pointerId)return;
 if(!d.active&&Math.hypot(e.clientX-d.x,e.clientY-d.y)>6){d.active=true;try{if(d.data.kind==='food')engine('WS_SELECT_FOOD',{id:d.data.id},false);}catch(err){dragging=null;ui.feedback=err.message;ui.error=true;void audio.play('error');scheduleFeedback();draw();return;}
  experience.beginDrag(state,d.data);d.ghost.className='drag-ghost';d.ghost.inert=true;d.ghost.setAttribute('aria-hidden','true');d.ghost.removeAttribute('style');d.ghost.removeAttribute('data-c');d.ghost.removeAttribute('data-target');document.body.append(d.ghost);if(d.data.kind==='stock'){root.classList.add('drag-stock');root.querySelector('.stage-content').inert=false;}}
 if(d.active){e.preventDefault();d.ghost.style.transform=`translate3d(${e.clientX}px,${e.clientY}px,0) translate(-50%,-50%) scale(1.04)`;}
},{passive:false});
document.addEventListener('pointerup',e=>{const d=dragging;if(!d||d.pointer!==e.pointerId)return;dragging=null;if(!d.active)return;suppressClick=true;setTimeout(()=>{suppressClick=false;},0);const el=document.elementFromPoint(e.clientX,e.clientY),to=el?.closest('[data-target]')?.dataset.target;
 let landed=false;try{if(d.data.kind==='stock'&&!to&&el?.closest('.stage'))drop(d.data,'table');else if(to)drop(d.data,to);else throw Error('未放入目标，原物品保留。');landed=true;}catch(err){ui.feedback=err.message;ui.error=true;void audio.play('error');}
 experience.endDrag(d.ghost,{ok:landed,x:e.clientX,y:e.clientY,origin:[d.x,d.y]});root.classList.remove('drag-stock');syncPause();persist();scheduleFeedback();draw();});
document.addEventListener('pointercancel',()=>{experience.endDrag(null,{ok:false});if(dragging?.active){dragging.ghost.remove();suppressClick=true;setTimeout(()=>{suppressClick=false;},0);}dragging=null;root.classList.remove('drag-stock');draw();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();if(dragging){experience.endDrag(null,{ok:false});dragging.ghost.remove();dragging=null;root.classList.remove('drag-stock');}else if(ui.selected){ui.selected=null;draw();}else if(ui.dialog||state?.modal)send('UI_CLOSE');else if(state&&!ui.title)send('UI_OPEN',{kind:'pause'});}
 const modal=root.querySelector('[role="dialog"]');if(e.key==='Tab'&&modal){const xs=[...modal.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled)')];if(!xs.length)return;const first=xs[0],last=xs.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
 if((e.key===' '||e.key==='Enter')&&document.activeElement===document.body&&!ui.dialog){e.preventDefault();root.querySelector('.stage-content')?.click();}
});
function autoPause(){ui.backgroundPaused=true;experience.endDrag(null,{ok:false});if(state&&!ui.title&&['BUSINESS','TUTORIAL'].includes(state.stage)){if(dragging){dragging.ghost.remove();dragging=null;root.classList.remove('drag-stock');}ui.dialog={kind:'pause'};syncPause();}draw();}
document.addEventListener('visibilitychange',()=>{if(document.hidden)autoPause();else{ui.backgroundPaused=false;draw();}});
window.addEventListener('focus',()=>{if(ui.backgroundPaused){ui.backgroundPaused=false;draw();}});
window.addEventListener('blur',autoPause);
window.addEventListener('pagehide',()=>{audio.sync(state,{...ui,backgroundPaused:true},true);blinks.suspend();});
window.addEventListener('pageshow',()=>blinks.resume());
window.addEventListener('resize',resize);window.addEventListener('beforeunload',persist);
const signature=s=>JSON.stringify([s.stage,s.node,s.line,s.active,s.queue,s.arrivalIndex,s.intros,s.world.counter,s.tutorialWorld?.counter,...Object.values((s.stage==='TUTORIAL'?s.tutorialWorld:s.world).machines).map(m=>[m.status,m.food,m.ingredients]),s.world.tray,s.tutorialWorld?.tray,s.cash]);
let previous=performance.now(),acc=0,frameId=0;
function syncClockLoop(){if(shouldRunClock(state,ui,document.hidden)){if(!frameId){previous=performance.now();frameId=requestAnimationFrame(tick);}}else{if(frameId)cancelAnimationFrame(frameId);frameId=0;acc=0;}}
function tick(now){const dt=(now-previous)/1000;previous=now;
 if(shouldRunClock(state,ui,document.hidden)){
  acc+=Math.min(dt,600);if(acc>=.1){const before=signature(state);try{engine('RT_TICK',{seconds:acc},false);if(signature(state)!==before){if(!['BUSINESS','TUTORIAL'].includes(state.stage)){ui.dialog=null;ui.selected=null;syncPause();}if(!dragging?.active)draw();if(state.stage==='STORY'||state.stage==='SETTLE')persist();}else patchTime(root,state);}catch(err){ui.feedback=err.message;ui.error=true;void audio.play('error');scheduleFeedback();draw();}acc=0;}
 }else acc=0;frameId=shouldRunClock(state,ui,document.hidden)?requestAnimationFrame(tick):0;}
Object.defineProperty(window,'__SHIHU_INSPECT__',{value:()=>clone(state)});
draw();
