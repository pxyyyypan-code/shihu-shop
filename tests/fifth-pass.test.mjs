import test from 'node:test';
import assert from 'node:assert/strict';
import {dayProgress,lightLevels} from '../src/daylight.js';
import {transitionKind} from '../src/scene-transitions.js';
import {interactiveState} from '../src/interactive-engine.js';
import {buildPreset} from '../src/debug.js';
import {storyLines,STORIES,keepPresentationLine} from '../src/story.js';
import {gameScenePlan} from '../src/scenes/game-scenes.js';
import {stableScenePlan} from '../src/scenes/stable-scenes.js';
import {render} from '../src/stage-view.js';
const ui={title:false,dialog:null,tab:'buy',saveInfo:{status:'empty'}};
test('营业环境以已处理订单推进，超时同样推动日落；准备和教学仍是白天',()=>{
 const s=interactiveState(buildPreset('day1'));s.stage='BUSINESS';s.clock.elapsed=0;
 assert.equal(dayProgress(s),0);s.orders[0].status='completed';const a=dayProgress(s);assert.ok(a>0);s.orders[1].status='timeout';assert.ok(dayProgress(s)>a);
 s.orders.forEach(o=>o.status='timeout');assert.equal(dayProgress(s),1);
 for(const stage of ['PREP','TUTORIAL','STALL','RESULT'])assert.equal(dayProgress({...s,stage}),0);
 assert.ok(lightLevels(.5).dusk>0);assert.equal(lightLevels(0).night,0);assert.ok(lightLevels(1).night>.7);
});
test('光照渲染只复制环境原图，不给食物、人物或文字加蓝色蒙版',()=>{
 const s=interactiveState(buildPreset('day1'));s.stage='BUSINESS';s.orders[0].status='completed';const html=render(s,ui);assert.match(html,/data-lighting-layer="night"/);assert.match(html,/data-daylight="0\./);assert.doesNotMatch(html,/blue-screen|background:blue/);
});
test('仅删掉五页指定文案，收录卡片、下一天和其余加工知识仍保留',()=>{
 const s=interactiveState(buildPreset('card-origin'));s.stage='STORY';s.node='C11';s.line=0;
 assert.ok(storyLines(s).every(l=>l.who!=='卡片'));assert.ok(storyLines(s).some(l=>l.action==='COLLECT_CARD'));
 s.node='C22';const lines=storyLines(s);assert.ok(lines.some(l=>l.text.includes('鲜条与枫斗')));assert.ok(lines.some(l=>l.action==='COLLECT_CARD'));assert.ok(lines.every(l=>!l.text.includes('具体加工知识见资料页')));
});
test('旧存档中已删除页索引迁移到下一条保留对白，迁移不会重置进度',()=>{
 for(const node of ['C11','C22'])for(let i=0;i<STORIES[node].lines.length;i++){
  const s=buildPreset('card-origin');s.stage='STORY';s.node=node;s.line=i;delete s.presentationVersion;
  const n=interactiveState(s),kept=STORIES[node].lines.filter(l=>keepPresentationLine(node,l)),expected=Math.min(STORIES[node].lines.slice(0,i).filter(l=>keepPresentationLine(node,l)).length,kept.length-1);
  assert.equal(n.line,expected);assert.equal(n.cash,s.cash);assert.deepEqual(n.cards,s.cards);assert.deepEqual(interactiveState(n),n);
 }
});
test('林姨收尾对白用叶饰对话框；四位访客按原剧情顺序接入新分镜',()=>{
 const s=interactiveState(buildPreset('ending'));s.node='C10';s.line=storyLines(s).length-1;let p=gameScenePlan(s);assert.ok(p.layers.some(l=>l.assetId==='ui.grandmaSpeech'));
 s.node='E00';const visitors=storyLines(s).slice(1);assert.deepEqual(visitors.map(l=>l.who),['周伯','林姨','陈叔','阿岚']);
 for(const [i,id] of [57,56,55,53].entries()){s.line=i+1;p=gameScenePlan(s);assert.equal(p.shot,id);assert.ok(p.layers.some(l=>l.assetId?.endsWith('Speech')));}
 s.line=1;p=stableScenePlan(gameScenePlan(s));assert.ok(p.layers.find(l=>l.assetId==='ui.xiaoheSpeech').matrix[4]>=400);
});
test('访客画面保留六件展示物，放在摊位之后、访客之前的独立堆叠层',()=>{
 const s=interactiveState(buildPreset('ending'));s.line=1;const html=render(s,ui);assert.equal((html.match(/market-slot filled static/g)||[]).length,6);
 assert.ok(html.indexOf('scene-layer:scene.market.stall')<html.indexOf('data-key="market-display"'));
 assert.ok(html.indexOf('data-key="market-display"')<html.indexOf('scene-layer:actor.zhou.neutral'));
});
test('转场按场景、昼夜与点单分类；重开和返回标题不重放旧场景',()=>{
 const a={run:'a',mode:'story',camera:9,location:'厨房'};
 assert.deepEqual(transitionKind(a,{...a,camera:6,location:'小院'}),{kind:'scene',duration:500});
 assert.equal(transitionKind(a,{...a,camera:34,location:'夜间厨房'}).duration,850);
 assert.equal(transitionKind({...a,mode:'intro'},{...a,mode:'workshop'}).duration,180);
 assert.equal(transitionKind(a,a).duration,160);assert.equal(transitionKind(a,{...a,run:'b'}).duration,0);assert.equal(transitionKind(a,{...a,mode:'title'}).duration,0);
});
