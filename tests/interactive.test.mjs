import test from 'node:test';
import assert from 'node:assert/strict';
import {newInteractiveGame,interactiveState,assertInteractive,shortage,trayCount} from '../src/interactive-engine.js';
import {dispatch} from '../src/engine.js';
import {currentWorld,clone,totalCompleted} from '../src/state.js';
import {buildPreset,solveCard} from '../src/debug.js';
import {RECIPES,cost,DAY_CONFIG} from '../src/data.js';
import {SaveStore} from '../src/save.js';
import {render} from '../src/stage-view.js';
import {WORKSHOP} from '../src/scenes/workshop-layout.js';
import {readFileSync,existsSync} from 'node:fs';
const cmd=(s,c,a={})=>{const r=dispatch(s,c,a);assert.equal(r.ok,true,`${s.node}/${c}: ${r.message}`);return r.state;};
const no=(s,c,a={})=>{const before=clone(s),r=dispatch(s,c,a);assert.equal(r.ok,false);assert.deepEqual(r.state,before);return r;};
const greet=s=>{while(s.intros.length)s=cmd(s,'RT_CUSTOMER_DONE');return s;};
function tick(s,n){let end=s.clock.time+n;for(let k=0;k<100&&s.clock.time<end-1e-6&&['BUSINESS','TUTORIAL'].includes(s.stage);k++){s=greet(s);s=cmd(s,'RT_TICK',{seconds:end-s.clock.time});}return greet(s);}
function prep(day=1){return interactiveState(buildPreset('day'+day));}
function business(day=1){let s=prep(day);s=cmd(s,'RT_SUGGEST');if(cost(s.cart))s=cmd(s,'RT_BUY');s=cmd(s,'RT_OPEN');if(s.stage==='STORY')s=cmd(s,'RT_SKIP_STORY');return greet(s);}
const fetch=(s,material,target)=>cmd(s,'WS_FETCH',{material,target});
function base(s){s=fetch(s,'stem','wash');s=cmd(s,'WS_START',{machine:'wash'});s=tick(s,s.durations.wash);s=cmd(s,'WS_PUT',{item:'processed',target:'pulp'});s=cmd(s,'WS_START',{machine:'pulp'});return tick(s,s.durations.pulp);}
function food(s,recipe){if(currentWorld(s).counter.base<1)s=base(s);if(['plain','sweet'].includes(recipe)){s=fetch(s,'base','glass');if(recipe==='sweet')s=fetch(s,'syrup','glass');return s;}
 for(const k of Object.keys(RECIPES[recipe].ingredients))s=fetch(s,k,recipe==='cake'?'bowl':'pot');
 if(recipe==='cake')s=cmd(s,'WS_PUT',{item:'bowl',target:'steamer'});
 s=tick(s,recipe==='cake'?s.durations.cake:s.durations.soup);return cmd(s,'WS_COLLECT',{machine:recipe==='cake'?'steamer':'heater'});}
const deliver=(s,order)=>{s=greet(s);const w=currentWorld(s),f=w.machines.A.food||w.tray[0];return cmd(s,'WS_DELIVER',{foodId:f.id,orderId:order?.id});};
function tutorial(s){if(s.day===1){s=food(s,'sweet');s=deliver(s);return cmd(s,'FINISH_TUTORIAL');}s=food(s,s.day===2?'cake':'soup');return deliver(s);}
function run(success){let s=newInteractiveGame('debug');for(let guard=0;guard<500&&s.stage!=='RESULT';guard++){
 if(s.modal){s=cmd(s,'CONFIRM_MODAL');continue;}
 switch(s.stage){
 case 'STORY':s=cmd(s,'RT_SKIP_STORY');break;
 case 'TUTORIAL':s=tutorial(s);break;
 case 'PREP':s=cmd(s,'RT_SUGGEST');if(cost(s.cart))s=cmd(s,'RT_BUY');s=cmd(s,'RT_OPEN');break;
 case 'BUSINESS':{
  s=greet(s);if(!success){s=tick(s,DAY_CONFIG[s.day].duration-s.clock.elapsed);break;}
  if(!s.active.length){s=tick(s,Math.min(DAY_CONFIG[s.day].duration-s.clock.elapsed,s.orders[s.arrivalIndex]?.arrival-s.clock.elapsed||600));break;}
  const o=s.orders.find(o=>o.id===s.active[0]);s=food(s,o.recipe);s=deliver(s,o);break;}
 case 'SETTLE':s=cmd(s,'SETTLE_CONFIRM');break;
 case 'CARD':s=solveCard(s);break;
 case 'SAMPLES':s=cmd(s,'VIEW_SAMPLE',{sample:'fresh'});s=cmd(s,'VIEW_SAMPLE',{sample:'fengdou'});s=cmd(s,'BEGIN_PAIR');break;
 case 'UPGRADE':if(success)s=cmd(s,'BUY_UPGRADE',{upgrade:s.day===1?'pulp':'steam'});s=cmd(s,'NEXT_DAY');break;
 case 'STALL':for(let i=0;i<6;i++){s=cmd(s,'STALL_SELECT',{item:i});s=cmd(s,'STALL_PLACE',{slot:i});}s=cmd(s,'STALL_CONFIRM');break;
 default:throw Error(s.stage);
 }assertInteractive(s);
 }assert.equal(s.stage,'RESULT');return s;}
test('实时完整路线21单，保留原账本与两晚升级',()=>{const s=run(true);assert.equal(totalCompleted(s),21);assert.equal(s.cash,212);assert.deepEqual(Object.keys(s.settlements),['1','2','3']);assert.ok(Object.values(s.cards).every(Boolean));});
test('实时0单仍能完成来历卡与小集',()=>{const s=run(false);assert.equal(totalCompleted(s),0);assert.ok(Object.values(s.cards).every(Boolean));});
test('跳过剧情停在教学，不采购、不制作、不自动整理卡',()=>{let s=newInteractiveGame('debug');s=cmd(s,'RT_SKIP_STORY');assert.equal(s.node,'T11');assert.equal(s.cash,80);assert.equal(s.tutorialWorld.inventory.stem,1);assert.equal(s.tutorialWorld.base,0);no(s,'RT_SKIP_STORY');});
test('取一份扣库存一次、容器投料不重复扣、退库准确',()=>{let s=business();const initial=s.world.inventory.stem;s=cmd(s,'WS_TAKE',{material:'stem'});assert.equal(s.world.inventory.stem,initial-1);s=cmd(s,'WS_TAKE',{material:'stem'});assert.equal(s.world.counter.stem,2);s=cmd(s,'WS_RETURN',{material:'stem'});assert.equal(s.world.inventory.stem,initial-1);s=cmd(s,'WS_PUT',{item:'stem',target:'wash'});assert.equal(s.world.inventory.stem,initial-1);assert.equal(s.world.counter.stem,0);no(s,'WS_PUT',{item:'stem',target:'wash'});});
test('库存直接拖入错误器具事务回滚、无扣料',()=>{const s=business();no(s,'WS_FETCH',{material:'stem',target:'glass'});});
test('未完成制浆不能取基底，切段2秒、制浆6秒自动完成且一份产2',()=>{let s=business();s=fetch(s,'stem','wash');no(s,'WS_PUT',{item:'processed',target:'pulp'});s=cmd(s,'WS_START',{machine:'wash'});s=tick(s,1.99);assert.equal(s.world.machines.wash.status,'processing');s=tick(s,.01);s=cmd(s,'WS_PUT',{item:'processed',target:'pulp'});s=cmd(s,'WS_START',{machine:'pulp'});s=tick(s,5.99);assert.equal(s.world.base,0);s=tick(s,.01);assert.equal(s.world.counter.base,2);s=tick(s,1);assert.equal(s.world.counter.base,2);});
test('暂停同时冻结任务、到客、营业与耐心；恢复剩余时间',()=>{let s=business();s=fetch(s,'stem','wash');s=cmd(s,'WS_START',{machine:'wash'});s=tick(s,1);s=cmd(s,'RT_PAUSE',{value:true});const before=clone(s);s=cmd(s,'RT_TICK',{seconds:500});assert.equal(s.clock.time,before.clock.time);assert.equal(s.orders[0].patience,before.orders[0].patience);assert.equal(s.arrivalIndex,1);no(s,'WS_START',{machine:'wash'});s=cmd(s,'RT_PAUSE',{value:false});s=tick(s,1);assert.equal(s.world.machines.wash.status,'processed');});
test('顾客整屏对白继续计时，读完后保留订单回到工作台',()=>{let s=business();s=cmd(s,'RT_TICK',{seconds:30});assert.equal(s.clock.elapsed,30);assert.equal(s.intros.length,1);const n=s.clock.time;s=cmd(s,'RT_TICK',{seconds:5});assert.equal(s.clock.time,n+5);assert.equal(s.orders[1].patience,47);s=cmd(s,'RT_CUSTOMER_DONE');assert.equal(s.active.length,2);assert.equal(s.stage,'BUSINESS');});

test('营业采购随时可用，数量增减、扣款一次与建议库存计入桌面',()=>{let s=business();const cash=s.cash,stock=s.world.inventory.stem;s=cmd(s,'RT_CART',{material:'stem',quantity:2});assert.equal(s.cash,cash);s=cmd(s,'RT_CART',{material:'stem',quantity:1});s=cmd(s,'RT_BUY');assert.equal(s.cash,cash-4);assert.equal(s.world.inventory.stem,stock+1);no(s,'RT_BUY');const a=shortage(s);s=cmd(s,'WS_TAKE',{material:'stem'});assert.deepEqual(shortage(s),a);});
test('清饮入杯立即完成，只能在取杯前加一次糖',()=>{let s=base(business());s=fetch(s,'base','glass');assert.equal(s.world.machines.A.status,'ready');assert.equal(s.world.machines.A.food.recipe,'plain');s=fetch(s,'syrup','glass');assert.equal(s.world.machines.A.food.recipe,'sweet');no(s,'WS_FETCH',{material:'syrup',target:'glass'});});
test('拿取清饮后锁定甜度，错单不收钱不销毁',()=>{let s=base(business());s=fetch(s,'base','glass');s=cmd(s,'WS_SELECT_FOOD',{id:s.world.machines.A.food.id});no(s,'WS_FETCH',{material:'syrup',target:'glass'});s=tick(s,22-s.clock.elapsed);s=greet(s);no(s,'WS_DELIVER',{foodId:s.world.machines.A.food.id,orderId:s.active[1]});});
test('米糕固定三原料，无脱模阶段；临时台满则留在设备',()=>{let s=business(2);s=base(s);s=fetch(s,'base','glass');s=fetch(s,'base','bowl');s=fetch(s,'flour','bowl');no(s,'WS_PUT',{item:'bowl',target:'steamer'});s=fetch(s,'syrup','bowl');s=cmd(s,'WS_PUT',{item:'bowl',target:'steamer'});s=tick(s,16);assert.equal(s.world.machines.steamer.status,'ready');no(s,'WS_COLLECT',{machine:'steamer'});assert.equal(s.world.machines.steamer.food.recipe,'cake');});
test('菌菇原料与基底直接入锅，12秒后一次取餐，没有盛碗计时',()=>{let s=base(business(3));s=fetch(s,'broth','pot');assert.equal(s.world.machines.heater.status,'mixing');s=fetch(s,'base','pot');assert.equal(s.world.machines.heater.status,'processing');s=tick(s,12);assert.equal(s.world.machines.heater.status,'ready');s=cmd(s,'WS_COLLECT',{machine:'heater'});assert.equal(s.world.tray[0].recipe,'soup');no(s,'WS_COLLECT',{machine:'heater'});});
test('交付只认临时台与杯子，成品唯一所有权、一次收款',()=>{let s=food(business(),'plain'),f=s.world.machines.A.food.id,cash=s.cash,order=s.active[0];s=cmd(s,'WS_DELIVER',{foodId:f,orderId:order});assert.equal(s.cash,cash+12);no(s,'WS_DELIVER',{foodId:f,orderId:order});});
test('营业时间到自动关店、未完成记账一次，退回桌面原料',()=>{let s=business(),n=s.world.inventory.stem;s=cmd(s,'WS_TAKE',{material:'stem'});s=tick(s,180);assert.equal(s.stage,'STORY');assert.equal(s.world.inventory.stem,n);assert.equal(s.settlements[1].completed,0);const r=clone(s.settlements);s=cmd(s,'RT_TICK',{seconds:500});assert.deepEqual(s.settlements,r);no(s,'RT_CLOSE');});
test('耐心自动超时而候客入位，原固定顺序不随机',()=>{let s=business();s=tick(s,61);assert.equal(s.orders[0].status,'timeout');assert.equal(s.orders[2].status,'active');assert.equal(s.arrivalIndex,3);assert.equal(s.orders[2].patience,59);});
test('旧手动制作和放顾客命令在新版全部拒绝',()=>{const s=business();for(const c of ['CONFIG_RECIPE','COMPLETE','START','NEXT_CUSTOMER','TIMEOUT'])no(s,c);});
test('撤回基底仍在桌面，不能退入仓库',()=>{let s=base(business(2));const n=s.world.counter.base;s=fetch(s,'base','bowl');assert.equal(s.world.counter.base,n-1);s=cmd(s,'WS_CLEAR',{machine:'B'});assert.equal(s.world.counter.base,n);assert.equal(s.world.base,0);no(s,'WS_RETURN',{material:'base'});});

test('旧版存档继续可初始化，新版调试不覆盖主线',()=>{const memory=new Map(),storage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};const store=new SaveStore(storage);let old=buildPreset('day2');old.session='main';store.replace(old);const raw=memory.get('shihu-shop:main:v1');const s=interactiveState(store.inspect().state);assert.equal(s.day,2);assert.equal(s.world.counter.stem,0);const d=business(3);store.save(d);assert.equal(memory.get('shihu-shop:main:v1'),raw);});
test('新版全部阶段渲染为单画布，没有页面外设备按钮或手动完成入口',()=>{const ui={title:false,dialog:null,tab:'buy',saveInfo:{status:'empty'}};for(const target of ['opening','day1','day2','day3','settle','stall','result']){const s=interactiveState(buildPreset(target)),html=render(s,ui);assert.match(html,/class="stage"/);assert.doesNotMatch(html,/<dialog|<footer|<header|完成当前步骤|下一位顾客|模拟此单超时|先选择食谱/);assert.equal((html.match(/<main/g)||[]).length,1);}});
test('工作台图片是独立原图，主要器具布局与Word第5图一致',()=>{for(const a of Object.values(WORKSHOP.assets))assert.ok(existsSync(new URL('../'+a.src,import.meta.url)));assert.ok(WORKSHOP.rects.blender[0]<WORKSHOP.rects.steamer[0]);assert.ok(WORKSHOP.rects.steamer[0]<WORKSHOP.rects.pot[0]);assert.ok(WORKSHOP.rects.pot[0]<WORKSHOP.rects.bowl[0]);});


test('临时台升级允许两份，第三份保留在设备且不能覆盖',()=>{let s=business(2);s.upgrades.push('tray');s=base(s);s=fetch(s,'base','glass');s=food(s,'cake');assert.equal(trayCount(s.world),2);s=base(s);s=fetch(s,'base','bowl');s=fetch(s,'flour','bowl');s=fetch(s,'syrup','bowl');s=cmd(s,'WS_PUT',{item:'bowl',target:'steamer'});s=tick(s,16);const before=s.world.tray[0].id;no(s,'WS_COLLECT',{machine:'steamer'});assert.equal(s.world.tray[0].id,before);});
test('新版命令重复提交和旧版本拒绝，没有二次扣库',()=>{const s=business(),a={material:'stem'},r=dispatch(s,'WS_TAKE',a,{commandId:'one'});assert.ok(r.ok);assert.equal(dispatch(r.state,'WS_TAKE',a,{commandId:'one'}).ok,false);assert.equal(dispatch(r.state,'WS_TAKE',a,{expectedRevision:s.revision}).ok,false);assert.equal(r.state.world.counter.stem,1);});
test('关门与任务同时到期时优先关门，不产出第二份成品',()=>{let s=business();s=tick(s,178);s=fetch(s,'stem','wash');s=cmd(s,'WS_START',{machine:'wash'});s=tick(s,2);assert.ok(s.settlements[1]);assert.equal(s.world.machines.wash.status,'idle');assert.equal(s.settlements[1].loss.machines.wash.status,'processing');});
test('未拿起的无糖杯可以转微甜，采购建议不多算一份基底',()=>{let s=base(business());s=fetch(s,'base','glass');s.orders.forEach((o,i)=>{if(i!==1)o.status='completed';});s.active=[];s.intros=[];s.arrivalIndex=2;s.orders[1].status='active';s.active=[s.orders[1].id];s=interactiveState(s);s=greet(s);s.world.inventory.stem=0;s.world.base=0;assert.deepEqual(shortage(s),{stem:0,syrup:0,flour:0,broth:0});});
test('新版关店和清理成品不会重复结算，丢弃仍要求确认',()=>{let s=food(business(),'plain'),f=s.world.machines.A.food.id;s=cmd(s,'SHOW_MODAL',{kind:'discard',foodId:f});assert.equal(s.world.machines.A.food.id,f);s=cmd(s,'CANCEL_MODAL');assert.equal(s.world.machines.A.food.id,f);s=cmd(s,'SHOW_MODAL',{kind:'discard',foodId:f});s=cmd(s,'CONFIRM_MODAL');assert.equal(s.world.machines.A.food,null);assert.equal(s.ledger.discard.length,1);});
