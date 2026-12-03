import {dispatch as legacy,shortage as oldShortage,foods,allIngredients} from './legacy-engine.js';
import {newGame,clone,idle,currentWorld,capacity,nextId,assertInvariants} from './state.js';
import {MATERIALS,RECIPES,DAY_CONFIG,cost,emptyInventory} from './data.js';
import {storyLines,migratePresentation} from './story.js';
const check=(yes,message)=>{if(!yes)throw Error(message);};
const raw=['stem','syrup','flour','broth','base'];
const stock=()=>({stem:0,syrup:0,flour:0,broth:0,base:0});
function normalize(s){
 migratePresentation(s);
 if(s.stage==='STORY'&&s.node==='P00'){s.node='P01';s.line=0;}
 s.interactionVersion=2;s.clock??={time:0,elapsed:0,day:s.day};s.paused??=false;s.greeted??=[];s.intros??=[];
 for(const w of [s.world,s.tutorialWorld].filter(Boolean))w.counter??=stock();
 if(['TUTORIAL','BUSINESS'].includes(s.stage)){const w=currentWorld(s);w.counter.base+=w.base;w.base=0;}
 if(s.clock.day!==s.day){s.clock={time:s.clock.time,elapsed:0,day:s.day};s.greeted=[];s.intros=[];}
 if(s.stage==='TUTORIAL'){if(['T13','T15'].includes(s.node))s.node='T14';s.tutorialSpeech=999;}
 if(s.stage==='BUSINESS')syncSeats(s);return s;
}
export function interactiveState(previous){return normalize(clone(previous));}
export const newInteractiveGame=(session='main')=>interactiveState(newGame(session));
function apply(s,c,a={}){const r=legacy(s,c,a);check(r.ok,r.message);Object.assign(s,r.state);return normalize(s);}
// Timer events continue behind non-pause confirmation dialogs.
function systemApply(s,c,a={}){const modal=s.modal;s.modal=null;apply(s,c,a);if(s.stage==='BUSINESS')s.modal=modal;}
function syncSeats(s){
 for(const id of s.active){const o=s.orders.find(o=>o.id===id);o.deadline??=s.clock.time+DAY_CONFIG[s.day].patience;if(!s.greeted.includes(id)){s.greeted.push(id);s.intros.push(id);}}
 s.intros=s.intros.filter(id=>s.active.includes(id));
}
export function shortage(s){
 if(s.interactionVersion!==2)return oldShortage(s);
 const w=s.world,available={...w.inventory,base:w.base},remaining=s.orders.filter(o=>['unreleased','queued','active'].includes(o.status)).map(o=>o.recipe);
 for(const k of raw)available[k]+=w.counter?.[k]||0;
 for(const m of Object.values(w.machines))if(m.status==='mixing')for(const [k,n] of Object.entries(m.ingredients))available[k]+=n;
 let extraSyrup=0;
 for(const f of foods(w)){let i=remaining.indexOf(f.recipe);if(i>=0)remaining.splice(i,1);else if(f.source==='A'&&f.recipe==='plain'&&w.machines.A.editable&&(i=remaining.indexOf('sweet'))>=0){remaining.splice(i,1);extraSyrup++;}}
 for(const m of Object.values(w.machines))if(m.recipe&&m.status==='processing'){const i=remaining.indexOf(m.recipe);if(i>=0)remaining.splice(i,1);}
 const need={base:0,syrup:extraSyrup,flour:0,broth:0};
 for(const recipe of remaining)for(const [k,n] of Object.entries(RECIPES[recipe].ingredients))need[k]+=n;
 const stem=available.stem+(['loaded','processing','processed'].includes(w.machines.wash.status)?1:0)+(['loaded','processing'].includes(w.machines.pulp.status)?1:0);
 return {stem:Math.ceil(Math.max(0,need.base-available.base-2*stem)/2),syrup:Math.max(0,need.syrup-available.syrup),flour:Math.max(0,need.flour-available.flour),broth:Math.max(0,need.broth-available.broth)};
}
function production(s){check(['TUTORIAL','BUSINESS'].includes(s.stage),'当前不能制作');check(!s.paused&&!s.modal&&!s.intros.length,'请先阅读顾客对白或关闭弹窗');}
function take(s,k){check(k!=='base','公共基底直接从工作台取用');check(raw.includes(k),'原料无效');const w=currentWorld(s),n=k==='base'?w.base:w.inventory[k];check(n>0,'这份原料库存不足');if(k==='base')w.base--;else w.inventory[k]--;w.counter[k]++;}
function lesson(s,node){if(s.stage==='TUTORIAL'){s.node=node;s.tutorialSpeech=999;}}
function unlocked(s,r){check(s.stage==='TUTORIAL'?r===(s.day===1?'sweet':s.day===2?'cake':'soup')||s.day===1&&r==='plain':s.unlocked.includes(r),'这道食谱尚未解锁');}
function job(s,key,type,duration){const m=currentWorld(s).machines[key];m.status='processing';m.job={id:nextId(s,'task'),type,duration,end:s.clock.time+duration};}
export const trayCount=w=>w.tray.length+(w.machines.A.food?1:0);
function put(s,item,target){
 production(s);const w=currentWorld(s),m=w.machines;
 if(item==='processed'){check(target==='pulp'&&m.wash.status==='processed'&&m.pulp.status==='idle','切段鲜茎只能放入空制浆机');m.wash=idle();m.pulp={...idle(),status:'loaded',ingredients:{processed:1}};return;}
 if(item==='bowl'){check(target==='steamer'&&m.B.status==='mixing'&&allIngredients(m.B),'先把米糕三份原料配齐');check(m.steamer.status==='idle','蒸具正忙，配料仍留在调制碗');m.steamer={...idle(),recipe:'cake',ingredients:{...m.B.ingredients}};m.B=idle();job(s,'steamer','cake',s.durations.cake);lesson(s,'T23');return;}
 check(raw.includes(item)&&w.counter[item]>0,'先从清单取出这份原料');
 if(target==='wash'){check(item==='stem'&&m.wash.status==='idle','砧板只接收一份鲜茎，且必须空闲');m.wash={...idle(),status:'loaded',ingredients:{stem:1}};w.counter.stem--;return;}
 if(target==='glass'){
  unlocked(s,item==='syrup'?'sweet':'plain');
  if(item==='base'){check(m.A.status==='idle','玻璃杯已装有清饮');check(trayCount(w)<capacity(s),'临时置物台已满，请先交付成品');m.A={...idle(),status:'ready',recipe:'plain',ingredients:{base:1},editable:true,food:{id:nextId(s,'food'),recipe:'plain'}};}
  else{check(item==='syrup'&&m.A.food?.recipe==='plain'&&m.A.editable,'先加入基底；拿取后不能再加糖，也不能重复加糖');m.A.recipe='sweet';m.A.food.recipe='sweet';m.A.ingredients.syrup=1;}
  w.counter[item]--;if(s.day===1&&m.A.food.recipe==='sweet')lesson(s,'T16');return;
 }
 const key=target==='bowl'?'B':target==='pot'?'heater':null;check(key,'请选择砧板、玻璃杯、调制碗或煲汤锅');
 const recipe=key==='B'?'cake':'soup';unlocked(s,recipe);check(['idle','mixing'].includes(m[key].status),'设备忙，原料保留在桌面');
 const need=RECIPES[recipe].ingredients;check(need[item]&&(m[key].ingredients[item]||0)<need[item],'此原料不适用或已经放足');
 if(m[key].status==='idle')m[key]={...idle(),status:'mixing',recipe};m[key].ingredients[item]=(m[key].ingredients[item]||0)+1;w.counter[item]--;
 if(allIngredients(m[key])){if(key==='B')lesson(s,'T22');else{job(s,'heater','soup',s.durations.soup);lesson(s,'T32');}}
}
function finishJob(s,key){
 const w=currentWorld(s),m=w.machines[key],type=m.job.type;m.job=null;
 if(type==='wash'){m.status='processed';lesson(s,'T12');}
 else if(type==='pulp'){w.counter.base+=2;w.machines[key]=idle();lesson(s,'T14');}
 else{m.status='ready';m.food={id:nextId(s,'food'),recipe:m.recipe};lesson(s,type==='cake'?'T24':'T33');}
 s.feedback=type==='wash'?'鲜茎已切好，拖入制浆机。':type==='pulp'?'制浆完成，工作台增加了两份公共基底。':'制作完成，点击设备放到临时置物台。';
}
function close(s){
 for(const k of Object.keys(MATERIALS)){s.world.inventory[k]+=s.world.counter[k];s.world.counter[k]=0;}
 const pot=s.world.machines.heater;if(pot.status==='mixing'){for(const [k,n] of Object.entries(pot.ingredients))if(k==='base')s.world.base+=n;else s.world.inventory[k]+=n;s.world.machines.heater=idle();}
 s.world.base+=s.world.counter.base;s.world.counter.base=0;s.intros=[];s.paused=false;s.modal=null;
 // Settle the base exactly once before normalization can migrate a production save.
 for(const [command,args] of [['SHOW_MODAL',{kind:'close'}],['CONFIRM_MODAL',{}]]){const r=legacy(s,command,args);check(r.ok,r.message);Object.assign(s,r.state);}
 normalize(s);
}
function serviceNext(s){
 if(s.stage!=='BUSINESS'||s.paused||s.modal?.kind==='pause'||s.active.length||s.queue.length)return;
 if(s.arrivalIndex<s.orders.length)systemApply(s,'NEXT_CUSTOMER');
 else if(s.orders.every(o=>!['unreleased','queued','active'].includes(o.status)))close(s);
}
function advance(s,dt){
 check(Number.isFinite(dt)&&dt>=0&&dt<=600,'无效时间增量');if(s.paused||s.modal?.kind==='pause'||!['BUSINESS','TUTORIAL'].includes(s.stage))return;
 serviceNext(s);if(!['BUSINESS','TUTORIAL'].includes(s.stage))return;
 const end=s.clock.time+dt;
 for(let guard=0;guard<2000&&s.clock.time<end-1e-8;guard++){
  let next=end,w=currentWorld(s);
  for(const m of Object.values(w.machines))if(m.status==='processing')next=Math.min(next,m.job.end);
  if(s.stage==='BUSINESS'){
   next=Math.min(next,s.clock.time+DAY_CONFIG[s.day].duration-s.clock.elapsed);
   if(s.arrivalIndex<s.orders.length)next=Math.min(next,s.clock.time+Math.max(0,s.orders[s.arrivalIndex].arrival-s.clock.elapsed));
   for(const id of s.active)next=Math.min(next,s.orders.find(o=>o.id===id).deadline);
  }
  const delta=Math.max(0,next-s.clock.time);s.clock.time=next;if(s.stage==='BUSINESS')s.clock.elapsed+=delta;
  if(s.stage==='BUSINESS'&&s.clock.elapsed>=DAY_CONFIG[s.day].duration-1e-7){close(s);return;}
  if(s.stage==='BUSINESS')for(const id of [...s.active]){const o=s.orders.find(o=>o.id===id);if(o.deadline<=s.clock.time+1e-7)systemApply(s,'TIMEOUT',{orderId:id});}
  for(const key of Object.keys(currentWorld(s).machines)){const m=currentWorld(s).machines[key];if(m.status==='processing'&&m.job.end<=s.clock.time+1e-7)finishJob(s,key);}
  if(s.stage==='BUSINESS'){
   while(s.arrivalIndex<s.orders.length&&s.orders[s.arrivalIndex].arrival<=s.clock.elapsed+1e-7)systemApply(s,'NEXT_CUSTOMER');
   for(const id of s.active){const o=s.orders.find(o=>o.id===id);o.patience=Math.max(0,o.deadline-s.clock.time);}
   serviceNext(s);if(s.stage!=='BUSINESS')return;
  }
 }
}
export function assertInteractive(s){assertInvariants(s);for(const w of [s.world,s.tutorialWorld].filter(Boolean)){for(const n of Object.values(w.counter))check(Number.isSafeInteger(n)&&n>=0,'桌面原料数量无效');check(trayCount(w)<=capacity(s),'临时置物台超量');}return true;}
const forbidden=new Set(['SELECT','PUT','CONFIG_RECIPE','START','COMPLETE','SELECT_MIXTURE','TRAY','DELIVER','DELIVER_TEACH','NEXT_CUSTOMER','TIMEOUT']);
export function dispatchInteractive(previous,c,a={},meta={}){
 try{
  if(meta.expectedRevision!==undefined)check(meta.expectedRevision===previous.revision,'画面已更新，请重新操作');if(meta.commandId)check(!previous.receipts.includes(meta.commandId),'该操作已经提交');
  let s=normalize(clone(previous));const oldStage=s.stage,oldDay=s.day;check(!forbidden.has(c),'请使用画内操作，制作、到客与超时已由实时系统处理');if(c!=='RT_TICK')s.feedback='';
  switch(c){
   case 'RT_TICK':advance(s,a.seconds);break;
   case 'RT_PAUSE':s.paused=!!a.value;break;
   case 'RT_CUSTOMER_DONE':check(s.intros.length,'当前没有顾客对白');s.intros.shift();break;
   case 'RT_SKIP_STORY':check(s.stage==='STORY','只能跳过剧情对白');for(let n=0;n<250&&s.stage==='STORY';n++){const step=storyLines(s)[s.line];apply(s,step.action||'NEXT');if(s.modal?.kind==='lessonRecipe')apply(s,'CONFIRM_MODAL');}break;
   case 'WS_TAKE':check(['TUTORIAL','BUSINESS'].includes(s.stage),'仅制作时取料');take(s,a.material);break;
   case 'WS_FETCH':production(s);if(a.material!=='base')take(s,a.material);put(s,a.material,a.target);break;
   case 'WS_RETURN':{production(s);const w=currentWorld(s);check(a.material!=='base','公共基底保留在工作台，可直接投料');check(raw.includes(a.material)&&w.counter[a.material]>0,'桌面没有这份原料');w.counter[a.material]--;if(a.material==='base')w.base++;else w.inventory[a.material]++;break;}
   case 'WS_PUT':put(s,a.item,a.target);break;
   case 'WS_START':{production(s);const m=currentWorld(s).machines[a.machine];check(['wash','pulp'].includes(a.machine)&&m.status==='loaded','先放入鲜茎，且设备不能忙');job(s,a.machine,a.machine,s.durations[a.machine]);break;}
   case 'WS_COLLECT':{production(s);const w=currentWorld(s),m=w.machines[a.machine];check(['steamer','heater'].includes(a.machine)&&m.food,'设备中没有完成的食品');check(trayCount(w)<capacity(s),'临时置物台已满，成品保留在设备');w.tray.push({...m.food});w.machines[a.machine]=idle();lesson(s,a.machine==='steamer'?'T25':'T34');break;}
   case 'WS_SELECT_FOOD':{production(s);const w=currentWorld(s),f=foods(w).find(f=>f.id===a.id);check(f&&['A','tray'].includes(f.source),'先将设备成品取到临时置物台');s.selection={kind:'food',id:a.id};if(f.source==='A')w.machines.A.editable=false;break;}
   case 'WS_DELIVER':{production(s);const f=foods(currentWorld(s)).find(f=>f.id===a.foodId);check(f&&['A','tray'].includes(f.source),'成品已移动或需先从设备取出');s.selection={kind:'food',id:f.id};if(s.stage==='TUTORIAL')apply(s,'DELIVER_TEACH');else apply(s,'DELIVER',{orderId:a.orderId});break;}
   case 'WS_CLEAR':{production(s);const w=currentWorld(s),m=w.machines[a.machine];check(['B','heater'].includes(a.machine)&&m.status==='mixing','只能撤回未开工配料');for(const [k,n] of Object.entries(m.ingredients))w.counter[k]+=n;w.machines[a.machine]=idle();break;}
   case 'RT_CART':check(['PREP','BUSINESS'].includes(s.stage),'当前不能采购');check(MATERIALS[a.material]&&Number.isSafeInteger(a.quantity)&&a.quantity>=0&&a.quantity<=100000,'采购数量须为0至100000整数');s.cart[a.material]=a.quantity;break;
   case 'RT_SUGGEST':check(['PREP','BUSINESS'].includes(s.stage),'当前不能采购');s.cart=shortage(s);break;
   case 'RT_BUY':{check(['PREP','BUSINESS'].includes(s.stage),'当前不能采购');const bill=cost(s.cart);check(bill>0&&bill<=s.cash,'购物车为空或余额不足');for(const k of Object.keys(MATERIALS)){check(Number.isSafeInteger(s.cart[k])&&s.cart[k]>=0,'采购数量无效');s.world.inventory[k]+=s.cart[k];}s.cash-=bill;s.ledger.purchase+=bill;s.cart=emptyInventory();s.feedback=`采购成功，扣款${bill}斛币。`;break;}
   case 'RT_AID':{check(['PREP','BUSINESS'].includes(s.stage),'当前不能领取');const gap=shortage(s),bill=cost(gap);check(bill>s.cash&&!s.ledger.aidUsed,'未满足援助条件或今日已领取');for(const k of Object.keys(MATERIALS)){s.world.inventory[k]+=gap[k];s.ledger.aid[k]+=gap[k];}s.ledger.aidUsed=true;s.ledger.aidCost=bill;break;}
   case 'RT_OPEN':check(s.stage==='PREP'&&cost(shortage(s))===0,'请补齐当天原料');apply(s,'PREPARE_OPEN');break;
   case 'RT_CLOSE':check(s.stage==='BUSINESS','当前未营业');close(s);break;
   case 'CARD_DROP':apply(s,'CARD_SELECT',{index:a.index});apply(s,'CARD_PLACE',{slot:a.slot});break;
   case 'STALL_DROP':apply(s,'STALL_SELECT',{item:a.item});apply(s,'STALL_PLACE',{slot:a.slot});break;
   case 'STALL_CONFIRM':check(s.stage==='STALL'&&s.stall.layout.every((v,i)=>v===i),'请先摆齐六件展示物');s.stall.sign='fixed';apply(s,c,a);break;
   default:apply(s,c,a);
  }
  normalize(s);if(s.stage==='BUSINESS'&&(oldStage!=='BUSINESS'||oldDay!==s.day)){s.clock.elapsed=0;s.clock.day=s.day;syncSeats(s);}serviceNext(s);s.revision=previous.revision+1;
  if(meta.commandId)s.receipts=[...previous.receipts,meta.commandId].slice(-200);assertInteractive(s);return {ok:true,state:s,message:s.feedback};
 }catch(e){return {ok:false,state:previous,message:e.message};}
}
