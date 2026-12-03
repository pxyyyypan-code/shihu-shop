// Historical 44-shot integration contract; current realtime UI is covered by interactive.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,currentWorld} from '../src/state.js';
import {dispatch} from '../src/engine.js';
import {render} from '../src/legacy-render.js';
import {storyLines} from '../src/story.js';
import {command,routeStep,add,finishTask,baseBatch,makeFood} from '../src/debug.js';
import {gameScenePlan,renderGameScene} from '../src/scenes/game-scenes.js';
import {STORYBOARD} from '../src/scenes/layouts.js';

const ui={title:false,saveInfo:{status:'empty'},dialog:null,debugOpen:false,feedback:'',error:false};
function until(predicate){let s=newGame('debug');for(let i=0;i<250;i++){if(predicate(s))return s;s=routeStep(s);}throw Error('unreachable');}
function clickHot(s,label){
 const html=renderGameScene(s),tags=[...html.matchAll(/<button\b[^>]*>/g)].map(m=>m[0]);
 const tag=tags.find(t=>t.includes(`aria-label="${label}"`));assert.ok(tag,`Missing ${label}`);
 const c=tag.match(/data-c="([^"]+)"/)[1];
 const a=JSON.parse(tag.match(/data-a="([^"]*)"/)[1].replaceAll('&quot;','"'));
 const rev=Number(tag.match(/data-rev="(\d+)"/)[1]);
 const r=dispatch(s,c,a,{expectedRevision:rev,commandId:`art-${s.revision}`});assert.ok(r.ok,r.message);return r.state;
}
test('拆句后的小铺转场仍以进店命令为界，邀请不会提前出现',()=>{
 let s=command(newGame('debug'),'NEXT');let entered=false,count=0;
 while(s.node==='P01'){
  const step=storyLines(s)[s.line],p=gameScenePlan(s);
  assert.equal(p.location,entered?'小院':'石斛小铺外景');
  const art=render(s,ui);assert.ok(art.includes(step.text));
  if(step.action==='ENTER_SHOP')entered=true;
  s=command(s,step.action||'NEXT');count++;
 }assert.ok(count>7);assert.equal(s.flags.invitationRead,true);
});
test('已确认坐标被原样复用，游戏不会把参考整图冒充场景',()=>{
 let s=newGame('debug');const seen=new Set();
 for(let i=0;i<250;i++){
  const before=JSON.stringify(s),p=gameScenePlan(s),html=render(s,ui);
  assert.equal(JSON.stringify(s),before);assert.ok(!html.includes('storyboard/references/'));
  for(const l of p.layers)assert.deepEqual(l,STORYBOARD.scenes[p.shot-1].layers.find(x=>x.id===l.id));
  if(p.shot)seen.add(p.shot);if(s.stage==='RESULT')break;s=routeStep(s);
 }assert.ok(seen.has(1)&&seen.has(7)&&seen.has(21)&&seen.has(23));assert.equal(s.stage,'RESULT');assert.equal(s.cash,212);
});
test('工作台热点遵守选中、投料、任务完成的真实状态，鲜茎不会重复扣除',()=>{
 let s=until(s=>s.node==='T11');const cash=s.cash,inventory=JSON.stringify(s.world.inventory);
 s=clickHot(s,'选择鲜茎碗');assert.equal(s.tutorialWorld.inventory.stem,1);
 s=clickHot(s,'砧板：放入鲜茎');assert.equal(s.tutorialWorld.inventory.stem,0);
 s=clickHot(s,'砧板：开始洗切');s=clickHot(s,'砧板：完成洗切');assert.equal(s.node,'T12');
 assert.ok(renderGameScene(s).includes('prop.cutStems'));assert.ok(!renderGameScene(s).includes('prop.freshStems'));
 s=clickHot(s,'选择切段鲜茎碗');s=clickHot(s,'制浆机：放入切段鲜茎');
 assert.ok(!renderGameScene(s).includes('prop.cutStems'));assert.ok(renderGameScene(s).includes('机内原料状态素材待补'));
 s=clickHot(s,'制浆机：开始制浆');s=clickHot(s,'制浆机：完成制浆');
 assert.equal(s.node,'T13');assert.equal(s.tutorialWorld.base,2);assert.equal(s.cash,cash);assert.equal(JSON.stringify(s.world.inventory),inventory);
});
test('清饮美术只在真实成品存在时展示，并经同一命令交付',()=>{
 let s=until(s=>s.node==='T11');assert.ok(!renderGameScene(s).includes('data-asset-id="prop.drink"'));
 s=makeFood(baseBatch(s),'sweet');assert.equal(s.node,'T16');
 assert.ok(renderGameScene(s).includes('data-asset-id="prop.drink"'));
 s=clickHot(s,'选择清饮成品');const id=s.selection.id;
 s=clickHot(s,'清饮：交给外婆');assert.equal(s.node,'T17');assert.ok(!renderGameScene(s).includes(id));assert.equal(s.cash,80);
});
test('新版供货与晚间讲解按昼夜、姿态分开，送货不会生成库存',()=>{
 const delivery=until(s=>s.node==='D10');const p=gameScenePlan(delivery);
 assert.equal(p.location,'白天山路');assert.ok(p.layers.some(l=>l.assetId==='actor.lin.stem'));assert.equal(delivery.world.inventory.stem,0);
 const evening=until(s=>s.stage==='STORY'&&s.node==='C10');const e=gameScenePlan(evening);
 assert.equal(e.location,'夜间小铺外景');assert.ok(e.layers.some(l=>l.assetId==='actor.lin.inspect'));assert.ok(!e.layers.some(l=>l.assetId==='actor.lin.stem'));
});
test('新版米糕、菌菇羹按真实状态显示；小集复用新增分层素材',()=>{
 for(const day of [2,3]){const s=until(s=>s.stage==='TUTORIAL'&&s.day===day);const p=gameScenePlan(s);assert.equal(p.shot,21);assert.ok(p.layers.some(l=>l.assetId==="prop.steamer"));assert.ok(p.layers.some(l=>l.assetId==="prop.heater"));assert.ok(!p.layers.some(l=>["prop.drink","prop.cake","prop.soup"].includes(l.assetId)));}
 const s=until(s=>s.node==='E00');assert.ok(gameScenePlan(s).layers.some(l=>l.assetId==='scene.market.stall'));assert.ok(!renderGameScene(s).includes('场景美术待补'));
});

test('57镜头保留4个参考按钮；艺术字缺图显式占位',()=>{
 assert.equal(STORYBOARD.scenes.length,57);
 for(const s of STORYBOARD.scenes)for(const id of ['ui.settings','ui.help','ui.income','ui.pause'])assert.ok(s.layers.some(l=>l.assetId===id));
 assert.deepEqual(STORYBOARD.scenes.filter(s=>s.layers.some(l=>l.kind==='placeholder')).map(s=>s.id),[2]);
 const title=render(null,{...ui,title:true});assert.ok(title.includes('艺术字独立素材待补'));assert.ok(!title.includes('class="scene-title"'));
});
test('新增米糕与羹成品热点可交付，原教学不收款、不计入正式库存',()=>{
 for(const day of [2,3]){
  let s=until(s=>s.stage==='TUTORIAL'&&s.day===day);s=makeFood(s,day===2?'cake':'soup');
  const p=gameScenePlan(s),wanted=day===2?'prop.cake':'prop.soup',other=day===2?'prop.soup':'prop.cake';
  assert.ok(p.layers.some(l=>l.assetId===wanted));assert.ok(!p.layers.some(l=>l.assetId===other));
  const cash=s.cash,inventory=JSON.stringify(s.world.inventory),name=day===2?'米糕':'菌菇羹';
  s=clickHot(s,'选择'+name+'成品');s=clickHot(s,name+'：交给外婆');assert.equal(s.cash,cash);assert.equal(JSON.stringify(s.world.inventory),inventory);assert.notEqual(s.stage,'TUTORIAL');
 }
});
test('新增小院与夜间厨房对白使用小禾专属气泡',()=>{
 for(const node of ['C20','C30']){
  let s=until(s=>s.stage==='STORY'&&s.node===node);
  while(storyLines(s)[s.line].who!=='小禾')s=command(s,'NEXT');
  const p=gameScenePlan(s);assert.equal(p.pending.length,0);assert.ok(p.layers.some(l=>l.assetId==='ui.xiaoheSpeech'));assert.ok(p.layers.some(l=>l.assetId.startsWith('actor.xiaohe.')));
 }
});
test('订单卡为只读展示，食品图示未知时占位；查看不更改库存和账目',()=>{
 const s=until(s=>s.stage==='BUSINESS');const before=JSON.stringify(s);
 const html=render(s,{...ui,dialog:{kind:'order',orderId:s.active[0]}});assert.ok(html.includes('order-panel'));assert.ok(html.includes('食品在订单框内的图示待确认'));assert.equal(JSON.stringify(s),before);
});
