import test from 'node:test';
import assert from 'node:assert/strict';
import {interactiveState,newInteractiveGame} from '../src/interactive-engine.js';
import {dispatch} from '../src/engine.js';
import {buildPreset} from '../src/debug.js';
import {rainyDay,windowRain} from '../src/weather.js';
import {experienceEvents,legalDropTargets} from '../src/experience-events.js';
import {storyLines,STORIES,keepPresentationLine,REMOVED_PROCESS_LINE} from '../src/story.js';
import {gameScenePlan} from '../src/scenes/game-scenes.js';
import {stableScenePlan,cameraKey} from '../src/scenes/stable-scenes.js';
import {STORYBOARD as SB} from '../src/scenes/layouts.js';
import {render,DISPLAY_RECTS} from '../src/stage-view.js';
import {cost} from '../src/data.js';
const ui={title:false,dialog:null,tab:'buy',saveInfo:{status:'empty'}};
const cmd=(s,c,a={})=>{const r=dispatch(s,c,a);assert.ok(r.ok,r.message);return r.state;};
function business(day=1){let s=interactiveState(buildPreset('day'+day));s=cmd(s,'RT_SUGGEST');if(cost(s.cart))s=cmd(s,'RT_BUY');s=cmd(s,'RT_OPEN');if(s.stage==='STORY')s=cmd(s,'RT_SKIP_STORY');while(s.intros.length)s=cmd(s,'RT_CUSTOMER_DONE');return s;}
function sweet(s){s=cmd(s,'WS_FETCH',{material:'stem',target:'wash'});s=cmd(s,'WS_START',{machine:'wash'});s=cmd(s,'RT_TICK',{seconds:2});s=cmd(s,'WS_PUT',{item:'processed',target:'pulp'});s=cmd(s,'WS_START',{machine:'pulp'});s=cmd(s,'RT_TICK',{seconds:s.durations.pulp});s=cmd(s,'WS_PUT',{item:'base',target:'glass'});return cmd(s,'WS_FETCH',{material:'syrup',target:'glass'});}
test('第二天开场教学营业有雨；收铺、第三天、标题和采购不误下雨',()=>{
 const s=interactiveState(buildPreset('rain'));assert.equal(s.node,'D20');assert.ok(rainyDay(s));assert.match(render(s,ui),/data-weather="rain"/);
 for(const stage of ['TUTORIAL','BUSINESS'])assert.ok(rainyDay({...s,stage}));
 for(const x of [{...s,node:'D22'},{...s,stage:'SETTLE'},{...s,stage:'PREP'},{...s,day:3}])assert.equal(rainyDay(x),false);
 assert.doesNotMatch(render(s,{...ui,title:true}),/data-weather="rain"/);assert.match(windowRain('workbench'),/clip-path:polygon/);
});
test('错单抱怨来自真实顾客和错误配方；成品现金耐心与库存全部保留',()=>{
 const s=sweet(business()),o=s.orders.find(o=>o.id===s.active[0]),args={foodId:s.world.machines.A.food.id,orderId:o.id},before=structuredClone(s),r=dispatch(s,'WS_DELIVER',args);
 assert.equal(r.ok,false);assert.deepEqual(r.state,before);const events=experienceEvents(s,r.state,'WS_DELIVER',args,r.ok);assert.equal(events.length,1);assert.equal(events[0].name,o.customer);assert.equal(events[0].kind,'wrong');
 assert.deepEqual(experienceEvents({...s,paused:true},s,'WS_DELIVER',args,false),[]);
 assert.deepEqual(experienceEvents(s,s,'WS_DELIVER',{...args,orderId:'bad'},false),[]);
});
test('教学错误不触发顾客抱怨；其他非法操作也不伪造错单',()=>{const s=sweet(business()),args={foodId:s.world.machines.A.food.id,orderId:s.active[0]};assert.deepEqual(experienceEvents({...s,stage:'TUTORIAL'},s,'WS_DELIVER',args,false),[]);assert.deepEqual(experienceEvents(s,s,'WS_PUT',{},false),[]);});
test('耐心到期只发一次对应顾客事件，不改变自动离场与后续接待规则',()=>{const s=business(),n=cmd(s,'RT_TICK',{seconds:65}),events=experienceEvents(s,n,'RT_TICK',{seconds:65});assert.ok(events.some(e=>e.kind==='timeout'&&e.name==='周伯'));assert.deepEqual(experienceEvents(n,n,'RT_TICK',{seconds:0}),[]);assert.equal(n.cash,s.cash);});
test('洗切与制浆完成跟随任务ID，不因普通重画、暂停或加载重播',()=>{
 let s=business();s=cmd(s,'WS_FETCH',{material:'stem',target:'wash'});s=cmd(s,'WS_START',{machine:'wash'});let n=cmd(s,'RT_TICK',{seconds:2}),e=experienceEvents(s,n,'RT_TICK',{seconds:2});assert.equal(e.filter(x=>x.type==='completed').length,1);assert.equal(e[0].machine,'wash');assert.deepEqual(experienceEvents(n,n,'RT_PAUSE',{},true),[]);
 s=cmd(n,'WS_PUT',{item:'processed',target:'pulp'});s=cmd(s,'WS_START',{machine:'pulp'});n=cmd(s,'RT_TICK',{seconds:s.durations.pulp});e=experienceEvents(s,n,'RT_TICK');assert.equal(e.filter(x=>x.machine==='pulp').length,1);assert.equal(n.world.counter.base,2);
});
test('合法投放提示只对应可接受原料和配方，忙碌、错单与暂停不提示',()=>{
 let s=business();assert.deepEqual(legalDropTargets(s,{kind:'stock',item:'stem'}),['wash']);s=cmd(s,'WS_FETCH',{material:'stem',target:'wash'});assert.deepEqual(legalDropTargets(s,{kind:'stock',item:'stem'}),[]);s=cmd(s,'WS_START',{machine:'wash'});s=cmd(s,'RT_TICK',{seconds:2});assert.deepEqual(legalDropTargets(s,{kind:'item',item:'processed'}),['pulp']);assert.deepEqual(legalDropTargets({...s,paused:true},{kind:'item',item:'processed'}),[]);
});
test('版本5旧存档删除新增说明页时映射到下一保留对白，迁移幂等',()=>{
 const old=STORIES.C22.lines.filter(l=>keepPresentationLine('C22',l,5));const i=old.findIndex(l=>l.text===REMOVED_PROCESS_LINE);assert.ok(i>=0);
 const s=buildPreset('card-process');Object.assign(s,{stage:'STORY',node:'C22',line:i,presentationVersion:5});const n=interactiveState(s);assert.equal(n.presentationVersion,6);assert.notEqual(storyLines(n)[n.line].text,REMOVED_PROCESS_LINE);assert.deepEqual(interactiveState(n),n);assert.deepEqual(n.cards,s.cards);assert.equal(n.cash,s.cash);
});
test('叙述框隐藏系统标签但保留正文；结尾角色台词归属不互换',()=>{const s=interactiveState(buildPreset('ending'));assert.doesNotMatch(render(s,ui),/<strong>系统<\/strong>/);assert.match(render(s,ui),/摊位摆好了/);s.node='E01';s.line=0;assert.equal(storyLines(s)[0].who,'外婆');assert.equal(storyLines(s)[1].who,'小禾');assert.match(render(s,ui),/这回人家问/);});
test('57号周伯使用独立原图和镜像气泡，共享场景稳定且六物品保留',()=>{const s=interactiveState(buildPreset('ending'));s.line=1;const p=gameScenePlan(s);assert.equal(p.shot,57);assert.equal(SB.scenes.length,57);assert.equal(cameraKey(57),51);assert.ok(p.layers.find(l=>l.assetId==='ui.xiaoheSpeech').matrix[0]<0);const stable=stableScenePlan(p),a=stableScenePlan({scene:SB.scenes[50],layers:SB.scenes[50].layers});assert.deepEqual(stable.layers.find(l=>l.assetId==='scene.market.back').matrix,a.layers.find(l=>l.assetId==='scene.market.back').matrix);assert.equal((render(s,ui).match(/market-slot filled static/g)||[]).length,6);assert.ok(DISPLAY_RECTS[0][0]>505&&DISPLAY_RECTS[0][1]<338);});
