import {RECIPES,MATERIALS,DAY_CONFIG,UPGRADES,CARDS,STALL,emptyInventory,ordersFor,cost} from './data.js';
import {STORIES,storyLines,TUTORIAL_TEXT,splitSentences} from './story.js';
import {clone,idle,makeWorld,newGame,captureMorning,restoreMorning,currentWorld,dayLedger,nextId,capacity,assertInvariants,refreshRating} from './state.js';
import {requestTaskCompletion,settleTaskCompletion} from './tasks.js';
const check=(ok,message)=>{if(!ok)throw Error(message);};
const goodStages=['BUSINESS','TUTORIAL'];
const allIngredients = m=>m.recipe&&Object.entries(RECIPES[m.recipe].ingredients).every(([k,n])=>(m.ingredients[k]||0)===n);
export {allIngredients};
export const foods = w=>[...Object.entries(w.machines).filter(([,m])=>m.food).map(([source,m])=>({...m.food,source})),...w.tray.map(f=>({...f,source:'tray'}))];
export function shortage(s){
 const w=s.world,remaining=s.orders.filter(o=>['unreleased','queued','active'].includes(o.status)).map(o=>o.recipe);
 const supplies=foods(w).map(f=>f.recipe);
 for(const m of Object.values(w.machines))if(m.recipe&&['processing','await-unmold','await-bowl'].includes(m.status))supplies.push(m.recipe);
 for(const recipe of supplies){const i=remaining.indexOf(recipe);if(i>=0)remaining.splice(i,1);}
 const need={base:0,syrup:0,flour:0,broth:0};
 for(const recipe of remaining)for(const [k,n] of Object.entries(RECIPES[recipe].ingredients))need[k]+=n;
 const stemEquiv=w.inventory.stem+(['loaded','processing','processed'].includes(w.machines.wash.status)?1:0)+(['loaded','processing'].includes(w.machines.pulp.status)?1:0);
 return {stem:Math.ceil(Math.max(0,need.base-w.base-2*stemEquiv)/2),syrup:Math.max(0,need.syrup-w.inventory.syrup),flour:Math.max(0,need.flour-w.inventory.flour),broth:Math.max(0,need.broth-w.inventory.broth)};
}
function enter(s,node){
 s.selection=null;s.node=node;s.line=0;s.stage='STORY';
 if(node==='T10'||node==='T20'||node==='T30'){beginTutorial(s);return;}
 if(node==='D11'||node==='D21'||node==='PREP3'){
  s.stage='PREP';s.node=node==='PREP3'?'D31':node;s.cart=emptyInventory();s.feedback=s.day===1?'今日建议：鲜茎3、糖浆3，共15斛币。':'按现有库存计算采购缺口。';return;
 }
 if(node==='SETTLE'){s.stage='SETTLE';s.node=s.day===1?'D14':s.day===2?'D22':'D32';return;}
 if(node==='CARD_ORIGIN'||node==='C21'||node==='C31'){
  s.stage='CARD';s.node=node==='CARD_ORIGIN'?'C10':node;
  s.cardWork={type:node==='CARD_ORIGIN'?'origin':node==='C21'?'process':'food',slots:[],chosen:null,correct:false,samplesSeen:[]};return;
 }
 if(node==='SAMPLES'){s.stage='SAMPLES';s.node='C20';s.samplesSeen=[];return;}
 if(node==='UPGRADE'){s.stage='UPGRADE';s.node=`U${s.day}`;return;}
 if(node==='F01'){
  check(Object.values(s.cards).every(Boolean)&&Object.keys(s.settlements).length===3,'须完成三天结算和三张卡');s.stage='STALL';s.stall={layout:Array(6).fill(null),sign:null};return;
 }
 if(node==='RESULT'){s.flags.endingSeen=true;s.stage='RESULT';s.node='RESULT';return;}
 if(node==='E01')refreshRating(s);
 check(STORIES[node],`无效故事节点：${node}`);
}
function advanceLine(s){const ls=storyLines(s);if(s.line<ls.length-1)s.line++;else enter(s,STORIES[s.node].next);}
function beginTutorial(s){
 s.stage='TUTORIAL';s.tutorialWorld=makeWorld();s.node=s.day===1?'T11':s.day===2?'T21':'T31';s.line=0;
 const w=s.tutorialWorld;
 if(s.day===1){w.inventory.stem=1;w.inventory.syrup=1;}
 if(s.day===2){w.base=1;w.inventory.flour=1;w.inventory.syrup=1;}
 if(s.day===3){w.base=1;w.inventory.broth=1;}
 s.selection=null;s.tutorialSpeech=0;
}
function tutorialProgress(s,command,arg){
 if(s.stage!=='TUTORIAL')return;
 const m=s.tutorialWorld.machines;
 if(s.node==='T11'&&command==='COMPLETE'&&m.wash.status==='processed')s.node='T12';
 else if(s.node==='T12'&&command==='COMPLETE'&&m.pulp.status==='idle')s.node='T13';
 else if(s.node==='T13'&&command==='CONFIG_RECIPE')s.node='T14';
 else if(s.node==='T14'&&allIngredients(m.A))s.node='T15';
 else if(s.node==='T15'&&m.A.status==='ready')s.node='T16';
 else if(s.node==='T21'&&['A','B'].some(k=>allIngredients(m[k])))s.node='T22';
 else if(s.node==='T22'&&m.steamer.status==='processing')s.node='T23';
 else if(s.node==='T23'&&m.steamer.status==='await-unmold')s.node='T24';
 else if(s.node==='T24'&&m.steamer.status==='ready')s.node='T25';
 else if(s.node==='T31'&&['A','B'].some(k=>allIngredients(m[k])))s.node='T32';
 else if(s.node==='T32'&&m.heater.status==='await-bowl')s.node='T33';
 else if(s.node==='T33'&&m.heater.status==='ready')s.node='T34';
}
const tutorialCommands = {
 T11:['SELECT','CANCEL_SELECTION','PUT','START','COMPLETE'],T12:['SELECT','CANCEL_SELECTION','PUT','START','COMPLETE'],T13:['CONFIG_RECIPE'],T14:['CONFIG_RECIPE','SELECT','CANCEL_SELECTION','PUT','WITHDRAW','CLEAR'],T15:['START','COMPLETE'],T16:['SELECT','CANCEL_SELECTION','DELIVER_TEACH'],T17:['FINISH_TUTORIAL'],
 T21:['CONFIG_RECIPE','SELECT','CANCEL_SELECTION','PUT','WITHDRAW','CLEAR'],T22:['SELECT_MIXTURE','CANCEL_SELECTION','PUT'],T23:['COMPLETE'],T24:['START','COMPLETE'],T25:['SELECT','CANCEL_SELECTION','DELIVER_TEACH'],T31:['CONFIG_RECIPE','SELECT','CANCEL_SELECTION','PUT','WITHDRAW','CLEAR'],T32:['SELECT_MIXTURE','CANCEL_SELECTION','PUT','COMPLETE'],T33:['START','COMPLETE'],T34:['SELECT','CANCEL_SELECTION','DELIVER_TEACH']
};
function finishTutorial(s){
 s.tutorialDone[s.day]=true;s.tutorialWorld=null;s.selection=null;
 if(s.day===1){s.unlocked=['plain','sweet'];enter(s,'D10');}
 else enter(s,s.day===2?'D21':'D31');
}
function seatQueue(s){
 while(s.queue.length&&s.active.length<DAY_CONFIG[s.day].seats){
  const o=s.orders.find(x=>x.id===s.queue[0]);
  if(s.active.some(id=>s.orders.find(x=>x.id===id).customer===o.customer))break;
  s.queue.shift();s.active.push(o.id);o.status='active';o.patience=DAY_CONFIG[s.day].patience;
  if(o.id==='D3-01')s.flags.questionSeen=true;
 }
}
function releaseNext(s){
 check(s.arrivalIndex<s.orders.length,'全部固定订单均已释放，没有下一位顾客');
 const o=s.orders[s.arrivalIndex++];check(o.status==='unreleased','订单已触发');o.status='queued';s.queue.push(o.id);seatQueue(s);
}
function withdraw(s,key,ingredient=null){
 const w=currentWorld(s),m=w.machines[key];check(['A','B'].includes(key)&&m.status==='mixing','只能撤回未开工调配');
 for(const [k,n] of Object.entries(m.ingredients))if(ingredient===null||ingredient===k){if(k==='base')w.base+=n;else w.inventory[k]+=n;delete m.ingredients[k];}
 if(ingredient===null)w.machines[key]=idle();
}
function startJob(s,key,type,duration){const m=currentWorld(s).machines[key];m.status='processing';m.job={id:nextId(s,'task'),type,duration};}
function removeFood(w,food){
 if(food.source==='tray')w.tray=w.tray.filter(f=>f.id!==food.id);else w.machines[food.source]=idle();
}
function selectedFood(s){const f=foods(currentWorld(s)).find(f=>f.id===s.selection?.id);check(f,'选中的成品已不存在，请重新选择');return f;}
function closeBusiness(s){
 check(s.stage==='BUSINESS'&&!s.settlements[s.day],'当天已经关门或结算');
 s.stage='CLOSING';
 for(const o of s.orders)if(!['completed','timeout'].includes(o.status))o.status='unfinished';
 s.active=[];s.queue=[];
 for(const k of ['A','B'])if(s.world.machines[k].status==='mixing')withdrawFormal(s,k);
 const loss={base:s.world.base,machines:clone(s.world.machines),tray:clone(s.world.tray),discards:clone(s.ledger.discard)};
 const inventory=clone(s.world.inventory);s.world=makeWorld(inventory);
 const fee=Math.min(8,s.cash);s.cash-=fee;
 const record={id:`${s.id}:settle:${s.day}`,day:s.day,morningCash:s.ledger.morningCash,purchase:s.ledger.purchase,sales:s.ledger.sales,fee,cash:s.cash,completed:s.orders.filter(o=>o.status==='completed').length,total:s.orders.length,inventory,loss,aid:clone(s.ledger.aid),aidCost:s.ledger.aidCost,orders:clone(s.orders)};
 s.settlements[s.day]=record;s.selection=null;s.cart=emptyInventory();s.modal=null;enter(s,s.day===1?'D13':s.day===2?'D22':'D32');
}
function withdrawFormal(s,key){const m=s.world.machines[key];for(const [k,n] of Object.entries(m.ingredients)){if(k==='base')s.world.base+=n;else s.world.inventory[k]+=n;}s.world.machines[key]=idle();}
function nextDay(s){
 check(s.stage==='UPGRADE'&&s.day<3&&s.cards[s.day===1?'origin':'process'],'当前不能进入次日');
 s.day++;s.world=makeWorld(s.world.inventory);s.orders=ordersFor(s.day);s.active=[];s.queue=[];s.arrivalIndex=0;s.ledger=dayLedger(s.cash);s.cart=emptyInventory();s.modal=null;s.selection=null;
 enter(s,s.day===2?'D20':'D30');captureMorning(s,s.node);
}
function business(s){check(s.stage==='BUSINESS','仅营业中可操作');check(!s.modal,'暂停或确认框中不能营业');}
function production(s){check(goodStages.includes(s.stage),'当前阶段禁止制作，备货时不能提前加工');check(!s.modal,'暂停期间不能制作');}
export function dispatch(previous,command,a={},meta={}){
 try{
  if(meta.expectedRevision!==undefined)check(meta.expectedRevision===previous.revision,'页面已更新，请重新操作');
  if(meta.commandId)check(!previous.receipts.includes(meta.commandId),'该命令已提交');
  let s=clone(previous);
  if(s.modal&&!['CANCEL_MODAL','CONFIRM_MODAL','CART_SET','BUY','SUGGEST','AID','RETURN_MIXES'].includes(command))throw Error('请先处理当前弹窗或继续营业');
  if(s.modal?.kind!=='restock'&&['CART_SET','BUY','SUGGEST','AID','RETURN_MIXES'].includes(command)&&s.stage!=='PREP')throw Error('仅备货或补货页可采购');
  if(s.stage==='TUTORIAL'&&(s.tutorialSpeech||0)<splitSentences(TUTORIAL_TEXT[s.node][1]).length-1&&!['TUTORIAL_NEXT','SHOW_MODAL','RESTART_TUTORIAL','CANCEL_MODAL','CONFIRM_MODAL'].includes(command))throw Error('先阅读当前教学说明');
  if(s.stage==='TUTORIAL'&&!['SHOW_MODAL','RESTART_TUTORIAL','TUTORIAL_NEXT','CANCEL_MODAL','CONFIRM_MODAL'].includes(command))check(tutorialCommands[s.node]?.includes(command),'请先完成当前教学步骤');
  const oldTutorialNode=s.stage==='TUTORIAL'?s.node:null;
  let message='操作完成。';
  switch(command){
   case 'NEXT':case 'ENTER_SHOP':case 'VIEW_INVITATION':case 'KEEP_INVITATION':case 'VIEW_MENU':case 'BEGIN_TUTORIAL':case 'VIEW_RECIPE':case 'COLLECT_CARD':case 'OPEN':{
    check(s.stage==='STORY','当前不是对白节点');const step=storyLines(s)[s.line];check((step.action||'NEXT')===command,'必须先完成当前指定物件交互');
    if(command==='KEEP_INVITATION')s.flags.invitationRead=true;
    if(command==='VIEW_MENU'){check(s.flags.invitationRead,'先收好邀请');s.flags.menuRead=true;}
    if(command==='BEGIN_TUTORIAL')check(s.flags.menuRead,'先查看菜单');
    if(command==='VIEW_RECIPE'){s.modal={kind:'lessonRecipe',recipe:s.day===2?'cake':'soup'};break;}
    if(command==='COLLECT_CARD'){
     const type={C11:'origin',C22:'process',C32:'food'}[s.node];check(type&&s.cardWork?.correct,'尚未完成卡片');check(!s.cards[type],'卡片已收录');s.cards[type]=true;
     if(type==='origin')s.unlocked.push('cake');if(type==='process')s.unlocked.push('soup');
    }
    if(command==='OPEN'){check(cost(shortage(s))===0,'完整备货需求未满足');s.stage='BUSINESS';s.node=`B${s.day}`;s.line=0;s.world=makeWorld(s.world.inventory);releaseNext(s);message='正式开门，首单已进入候客队列并按规则入位。';break;}
    advanceLine(s);break;
   }
   case 'TUTORIAL_NEXT':check(s.stage==='TUTORIAL'&&(s.tutorialSpeech||0)<splitSentences(TUTORIAL_TEXT[s.node][1]).length-1,'没有下一句教学说明');s.tutorialSpeech=(s.tutorialSpeech||0)+1;break;
   case 'RESTART_TUTORIAL':check(s.stage==='TUTORIAL','当前不在教学');beginTutorial(s);message='教学已重置，正式资源未改变。';break;
   case 'FINISH_TUTORIAL':check(s.stage==='TUTORIAL'&&s.node==='T17','先完成教学交付');finishTutorial(s);message='教学世界已销毁，正式现金和库存不变。';break;
   case 'SKIP_TUTORIAL':check(s.stage==='STORY'&&['D20','D30'].includes(s.node)&&s.tutorialDone[s.day],'只有曾完成的当日教学可跳过');finishTutorial(s);break;
   case 'CART_SET':{
    check(s.stage==='PREP'||s.modal?.kind==='restock','当前不能采购');check(MATERIALS[a.material]&&Number.isSafeInteger(a.quantity)&&a.quantity>=0&&a.quantity<=100000,'采购数量必须是0至100000的整数');s.cart[a.material]=a.quantity;message='购物车已更新，尚未扣款。';break;
   }
   case 'SUGGEST':check(s.stage==='PREP'||s.modal?.kind==='restock'&&s.modal.autoAllowed,'营业自动补缺前须确认撤回未开工调配');s.cart=shortage(s);message=`已按现有资源计算缺口，共${cost(s.cart)}斛币；尚未扣款。`;break;
   case 'BUY':{
    check(s.stage==='PREP'||s.modal?.kind==='restock','当前不能采购');const bill=cost(s.cart);check(bill>0,'购物车为空');check(Object.values(s.cart).every(n=>Number.isSafeInteger(n)&&n>=0),'购物车数量非法');check(s.cash>=bill,`余额不足，还差${bill-s.cash}斛币`);
    s.cash-=bill;s.ledger.purchase+=bill;for(const k of Object.keys(MATERIALS))s.world.inventory[k]+=s.cart[k];s.cart=emptyInventory();message=`采购成功，扣款${bill}，原料已入库。`;break;
   }
   case 'CANCEL_CART':check(s.stage==='PREP','不在备货阶段');s.cart=emptyInventory();message='已取消采购，现金和库存未改变。';break;
   case 'AID':{
    check(s.stage==='PREP'||s.modal?.kind==='restock'&&s.modal.autoAllowed,'先确认撤回未开工配料以准确计算缺口');const gap=shortage(s),bill=cost(gap);check(bill>0,'没有缺口，无需援助');check(s.cash<bill,'现金足够购买缺口，不满足援助条件');check(!s.ledger.aidUsed,'今天已领取过援助');
    for(const k of Object.keys(gap)){s.world.inventory[k]+=gap[k];s.ledger.aid[k]+=gap[k];}s.ledger.aidCost=bill;s.ledger.aidUsed=true;s.cart=emptyInventory();message='外婆：先把缺的补齐，这箱记在今天的周转里。';break;
   }
   case 'PREPARE_OPEN':check(s.stage==='PREP'&&cost(shortage(s))===0,'完整需求未备齐，不能开门');if(s.day===1)enter(s,'D12');else {s.stage='BUSINESS';s.node=`B${s.day}`;s.world=makeWorld(s.world.inventory);releaseNext(s);}break;
   case 'SELECT':{
    production(s);const w=currentWorld(s);
    if(a.kind==='material'){
     check(['base',...Object.keys(MATERIALS)].includes(a.id),'未知原料');check((a.id==='base'?w.base:w.inventory[a.id])>0,'该原料库存为0');
     if(s.stage==='TUTORIAL')check(({T11:['stem'],T14:['base','syrup'],T21:['base','flour','syrup'],T31:['base','broth']}[s.node]||[]).includes(a.id),'当前教学不使用这份原料');
    }else if(a.kind==='processed')check(w.machines.wash.status==='processed','没有处理后鲜茎');
    else if(a.kind==='food')check(foods(w).some(f=>f.id===a.id),'成品不存在');else throw Error('未知选择类型');
    s.selection={kind:a.kind,id:a.id};message='已选中；点击目标投放，或取消选择。';break;
   }
   case 'CANCEL_SELECTION':s.selection=null;message='已取消选择。';break;
   case 'CONFIG_RECIPE':{
    production(s);const w=currentWorld(s),m=w.machines[a.machine];check(['A','B'].includes(a.machine)&&m.status==='idle','只能在空调配区选择食谱');check(RECIPES[a.recipe],'食谱不存在');
    if(s.stage==='TUTORIAL')check(a.recipe===(s.day===1?'sweet':s.day===2?'cake':'soup')&&(s.day!==1||a.machine==='A'),'当前教学只允许指定食谱和调配区');else check(s.unlocked.includes(a.recipe),'食谱尚未解锁');
    m.recipe=a.recipe;m.status='mixing';m.ingredients={};message=`已选择${RECIPES[a.recipe].name}，现在可以投料。`;break;
   }
   case 'PUT':{
    production(s);const w=currentWorld(s),m=w.machines[a.target],sel=s.selection;check(sel&&m,'先选择物品及有效目标');
    if(sel.kind==='material'){
     const k=sel.id;
     if(a.target==='wash'){check(k==='stem'&&m.status==='idle','洗切区只接收一份鲜茎，且必须空闲');check(w.inventory.stem>0,'鲜茎库存不足');w.inventory.stem--;m.status='loaded';m.ingredients={stem:1};}
     else {check(['A','B'].includes(a.target)&&m.status==='mixing','先在空调配区选择食谱');const n=RECIPES[m.recipe].ingredients[k];check(n,'这份原料不属于当前食谱');check((m.ingredients[k]||0)<n,'该原料已经加足，不能超量');check((k==='base'?w.base:w.inventory[k])>0,'原料不足');if(k==='base')w.base--;else w.inventory[k]--;m.ingredients[k]=(m.ingredients[k]||0)+1;}
    }else if(sel.kind==='processed'){
     check(a.target==='pulp'&&m.status==='idle'&&w.machines.wash.status==='processed','处理后鲜茎只能送入空制浆机');w.machines.wash=idle();m.status='loaded';m.ingredients={processed:1};
    }else if(sel.kind==='mixture'){
     const source=w.machines[sel.source];check(source?.status==='mixing'&&allIngredients(source),'原配料不完整或已移动');const target=source.recipe==='cake'?'steamer':source.recipe==='soup'?'heater':null;
     check(a.target===target,'请选择对应的蒸制或加热设备');check(m.status==='idle','目标设备忙，原配料已保留');m.ingredients=source.ingredients;m.recipe=source.recipe;w.machines[sel.source]=idle();startJob(s,a.target,m.recipe,s.durations[m.recipe]);
    }else throw Error('成品请交给订单或移至托盘');
    s.selection=null;message='投放成功，库存只在首次加入时扣除。';break;
   }
   case 'WITHDRAW':production(s);check(currentWorld(s).machines[a.machine]?.ingredients[a.material]>0,'该原料不在此调配区');withdraw(s,a.machine,a.material);message='已撤回该原料。';break;
   case 'CLEAR':production(s);withdraw(s,a.machine);message='未开工配料已全部返还。';break;
   case 'SELECT_MIXTURE':{
    production(s);const m=currentWorld(s).machines[a.machine];check(['A','B'].includes(a.machine)&&m.status==='mixing'&&allIngredients(m)&&['cake','soup'].includes(m.recipe),'需要完整米糕或羹汤配料');s.selection={kind:'mixture',source:a.machine};message='已选中整份配料，请点击对应设备投放。';break;
   }
   case 'START':{
    production(s);const m=currentWorld(s).machines[a.machine];check(m,'设备不存在');
    if(['wash','pulp'].includes(a.machine)){check(m.status==='loaded','需要先放入原料，设备不能忙');startJob(s,a.machine,a.machine,s.durations[a.machine]);}
    else if(['A','B'].includes(a.machine)){check(m.status==='mixing'&&allIngredients(m)&&RECIPES[m.recipe].kind==='drink','清饮配料未齐或食谱不符');startJob(s,a.machine,'drink',2);}
    else if(a.machine==='steamer'){check(m.status==='await-unmold','须先完成蒸制');startJob(s,a.machine,'unmold',2);}
    else if(a.machine==='heater'){check(m.status==='await-bowl','须先完成加热');startJob(s,a.machine,'bowl',2);}
    message='任务已开工，等待手动完成；开工后不退料。';break;
   }
   case 'COMPLETE':{
    production(s);const w=currentWorld(s),event=requestTaskCompletion(w,a.machine,a.taskId);settleTaskCompletion(w,event,p=>nextId(s,p));message='本次任务已完成并结算一次。';break;
   }
   case 'TRAY':{
    business(s);const w=s.world,f=selectedFood(s);check(f.source!=='tray','成品已经在托盘');check(w.tray.length<capacity(s),'托盘满了，成品保留在来源位置');removeFood(w,f);w.tray.push({id:f.id,recipe:f.recipe});s.selection=null;message='已移入托盘，来源位置释放。';break;
   }
   case 'DELIVER':{
    business(s);const o=s.orders.find(o=>o.id===a.orderId);check(o?.status==='active'&&s.active.includes(o.id),'只能交给接待位中有效的订单');const f=selectedFood(s);check(f.recipe===o.recipe,`这单要${RECIPES[o.recipe].name}，成品已保留`);
    removeFood(s.world,f);o.status='completed';o.foodId=f.id;s.cash+=RECIPES[o.recipe].price;s.ledger.sales+=RECIPES[o.recipe].price;s.active=s.active.filter(id=>id!==o.id);s.selection=null;seatQueue(s);message=`交付成功，收入${RECIPES[o.recipe].price}`;break;
   }
   case 'DELIVER_TEACH':{
    check(s.stage==='TUTORIAL'&&['T16','T25','T34'].includes(s.node),'尚未到教学交付步骤');const f=selectedFood(s);check(f.recipe===(s.day===1?'sweet':s.day===2?'cake':'soup'),'教学成品不匹配');removeFood(s.tutorialWorld,f);s.selection=null;
    if(s.day===1)s.node='T17';else finishTutorial(s);message='教学交付完成，不收款、不增加正式完成数。';break;
   }
   case 'NEXT_CUSTOMER':business(s);releaseNext(s);message='已按固定表释放下一张订单，并按队首规则尝试入位。';break;
   case 'TIMEOUT':{
    business(s);const o=s.orders.find(o=>o.id===a.orderId);check(o?.status==='active'&&s.active.includes(o.id),'只能模拟接待位中有效订单超时，候客不能超时');o.status='timeout';s.active=s.active.filter(id=>id!==o.id);seatQueue(s);message='我先去逛逛，下次再来。成品保留，现金未扣。';break;
   }
   case 'SHOW_MODAL':{
    check(!s.modal,'已有弹窗');const kinds=['close','pause','recipes','restock','restart','exit','discard'];check(kinds.includes(a.kind),'未知弹窗');if(s.stage==='TUTORIAL')check(['pause','exit'].includes(a.kind),'教学期间只允许暂停或退出，按当前步骤操作');
    if(['close','restock'].includes(a.kind))business(s);
    if(a.kind==='restart')check(['PREP','BUSINESS'].includes(s.stage),'已提交晚间进度后不能重开当天');
    if(a.kind==='pause')check(goodStages.includes(s.stage),'当前不需要暂停');
    if(a.kind==='discard'){production(s);const m=currentWorld(s).machines[a.machine];check(m&&['processed','ready','await-unmold','await-bowl'].includes(m.status)||a.foodId&&foods(currentWorld(s)).some(f=>f.id===a.foodId),'正在制作中或没有可丢弃产物');}
    s.modal={kind:a.kind,...(a.kind==='restock'?{autoAllowed:false}:{}),machine:a.machine,foodId:a.foodId};break;
   }
   case 'RETURN_MIXES':check(s.modal?.kind==='restock','不在补货页');for(const k of ['A','B'])if(s.world.machines[k].status==='mixing')withdrawFormal(s,k);s.modal.autoAllowed=true;s.selection=null;message='已撤回全部未开工配料，可按缺口采购或领取援助。';break;
   case 'CANCEL_MODAL':check(s.modal,'没有弹窗');if(s.modal.kind==='lessonRecipe')throw Error('请确认食谱后进入教学');s.modal=null;s.cart=emptyInventory();message='弹窗已关闭，恢复原状态。';break;
   case 'CONFIRM_MODAL':{
    check(s.modal,'没有待确认操作');const modal=s.modal;s.modal=null;
    if(modal.kind==='close')closeBusiness(s);
    else if(modal.kind==='restart')s=restoreMorning(s);
    else if(modal.kind==='lessonRecipe')beginTutorial(s);
    else if(modal.kind==='exit'){s.stage='TITLE';s.node='TITLE';}
    else if(modal.kind==='discard'){
     const w=currentWorld(s);if(modal.foodId){const f=foods(w).find(f=>f.id===modal.foodId);check(f,'成品已不存在');s.ledger.discard.push(clone(f));removeFood(w,f);}
     else {const m=w.machines[modal.machine];check(m&&['processed','ready','await-unmold','await-bowl'].includes(m.status),'该产物不能丢弃');if(s.stage!=='TUTORIAL')s.ledger.discard.push(clone(m));w.machines[modal.machine]=idle();}
     s.selection=null;message='已确认丢弃并释放位置，不返还材料或现金。';
    }else message='已继续。';break;
   }
   case 'SETTLE_CONFIRM':check(s.stage==='SETTLE'&&s.settlements[s.day],'尚无结算记录');enter(s,s.day===1?'C10':s.day===2?'C20':'C30');break;
   case 'VIEW_SAMPLE':check(s.stage==='SAMPLES'&&['fresh','fengdou'].includes(a.sample),'当前不能查看样品');if(!s.samplesSeen.includes(a.sample))s.samplesSeen.push(a.sample);message=a.sample==='fresh'?'鲜条：对照茎段形态。':'枫斗：对照加工后的卷曲形态。';break;
   case 'BEGIN_PAIR':check(s.stage==='SAMPLES'&&s.samplesSeen.length===2,'先查看两张样品说明');enter(s,'C21');break;
   case 'CARD_SELECT':check(s.stage==='CARD'&&Number.isInteger(a.index)&&CARDS[s.cardWork.type].items[a.index],'选择有效条目');s.cardWork.chosen=a.index;message='条目已选择，可以放入目标位置或重新选择。';break;
   case 'CARD_CANCEL':check(s.stage==='CARD','当前没有卡片');s.cardWork.chosen=null;message='已取消条目选择。';break;
   case 'CARD_PLACE':{
    check(s.stage==='CARD'&&s.cardWork.type!=='food','当前不是配对卡');const cw=s.cardWork;check(cw.chosen!==null,'先选择一条说明');check(Number.isInteger(a.slot)&&a.slot>=0&&a.slot<CARDS[cw.type].slots.length,'槽位不存在');
    cw.slots=cw.slots.map(x=>x===cw.chosen?null:x);cw.slots[a.slot]=cw.chosen;cw.chosen=null;message='已放置，可以重新选择调整。';break;
   }
   case 'CARD_CHECK':{
    check(s.stage==='CARD','当前没有待检查卡片');const cw=s.cardWork;
    if(cw.type==='food'){
     check(cw.chosen!==null,'请先选择介绍');check(cw.chosen===0,cw.chosen===1?'外婆：这三样是咱们这回做的，不能替它编一段来历。':'小禾：做小食不能拿这样的说法招呼客人。');
    }else check(CARDS[cw.type].slots.every((_,i)=>cw.slots[i]===i),cw.type==='process'?'再对照一下茎段与加工后的卷曲形态':'再核对原料名称、供货来处与供货者留言');
    cw.correct=true;enter(s,cw.type==='origin'?'C11':cw.type==='process'?'C22':'C32');message='正确，已展开完整卡片，阅读后确认收录。';break;
   }
   case 'BUY_UPGRADE':{
    check(s.stage==='UPGRADE'&&[1,2].includes(s.day),'当前不能升级');const u=UPGRADES[a.upgrade];check(u,'升级不存在');check(!s.eveningBought[s.day],'今晚已购买一项');check(!s.upgrades.includes(a.upgrade),'该升级已购买');check(a.upgrade!=='steam'||s.unlocked.includes('cake'),'先解锁米糕');check(s.cash>=u.price,`余额不足，还差${u.price-s.cash}斛币`);
    s.cash-=u.price;s.upgrades.push(a.upgrade);s.eveningBought[s.day]=a.upgrade;if(a.upgrade==='pulp')s.durations.pulp=4;if(a.upgrade==='steam')s.durations.cake=12;message='升级购买成功。手动模式下不产生真实等待时间。';break;
   }
   case 'NEXT_DAY':nextDay(s);break;
   case 'STALL_SELECT':check(s.stage==='STALL'&&Number.isInteger(a.item)&&a.item>=0&&a.item<6,'展示物无效');s.selection={kind:'display',id:a.item};message='已选展示物，点击对应槽位。';break;
   case 'STALL_PLACE':{
    check(s.stage==='STALL'&&s.selection?.kind==='display','先选择展示物');check(a.slot===s.selection.id&&STALL[a.slot],'位置不匹配，布局未改变');check(s.stall.layout[a.slot]===null,'槽位已有物品，请先撤回');s.stall.layout[a.slot]=s.selection.id;s.selection=null;if(s.stall.layout.every((v,i)=>v===i))s.node='F02';message='放置正确。';break;
   }
   case 'STALL_REMOVE':check(s.stage==='STALL'&&Number.isInteger(a.slot)&&s.stall.layout[a.slot]!==null,'该槽位为空');s.stall.layout[a.slot]=null;s.stall.sign=null;s.node='F01';s.selection=null;message='已撤回，可重新放置。';break;
   case 'STALL_SIGN':check(s.stage==='STALL'&&s.stall.layout.every((v,i)=>v===i)&&['A','B'].includes(a.sign),'六件正确后才可选择店招A/B');s.stall.sign=a.sign;break;
   case 'STALL_CONFIRM':check(s.stage==='STALL'&&s.stall.layout.every((v,i)=>v===i)&&s.stall.sign&&!s.flags.stallConfirmed,'须六槽正确且已选店招');s.flags.stallConfirmed=true;enter(s,'E00');break;
   default:throw Error(`未知命令：${command}`);
  }
  tutorialProgress(s,command,a);if(oldTutorialNode&&s.node!==oldTutorialNode)s.tutorialSpeech=0;s.feedback=message;s.revision++;
  if(meta.commandId){s.receipts.push(meta.commandId);s.receipts=s.receipts.slice(-200);}
  assertInvariants(s);return {ok:true,state:s,message};
 }catch(e){return {ok:false,state:previous,message:e.message};}
}
