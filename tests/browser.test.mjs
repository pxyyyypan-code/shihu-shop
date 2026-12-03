import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {storyLines,TUTORIAL_TEXT,splitSentences} from '../src/story.js';
import {RECIPES} from '../src/data.js';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const artifacts=process.env.BROWSER_ARTIFACTS||'tests/artifacts';
await mkdir(artifacts,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
const errors=[],visited=new Set(),log=[];
let clicks=0;
async function setup(){const context=await browser.newContext({viewport:{width:1365,height:1000},acceptDownloads:true});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await page.goto(process.env.TEST_URL||'http://127.0.0.1:4173');return {context,page};}
const state=p=>p.evaluate(()=>window.__SHIHU_INSPECT__());
async function click(p,c,a={}){
 const inModal=await p.locator('dialog[open]').count();
 const items=p.locator(`${inModal?'dialog[open] ':''}button[data-c="${c}"]`);
 let target=null;
 for(let i=0;i<await items.count();i++){const el=items.nth(i),data=JSON.parse(await el.getAttribute('data-a')||'{}');if(Object.entries(a).every(([k,v])=>data[k]===v)&&await el.isEnabled()&&await el.isVisible()){target=el;break;}}
 assert.ok(target,`缺少可用按钮 ${c} ${JSON.stringify(a)} @ ${(await state(p))?.node}`);
 await target.click();clicks++;
 const feedback=await p.locator('#feedback').getAttribute('class');assert.ok(!feedback.includes('error'),`按钮操作失败 ${c}: ${await p.locator('#feedback').innerText()}`);
}
async function add(p,k,target){await click(p,'SELECT',{kind:'material',id:k});await click(p,'PUT',{target});}
async function complete(p,key){const s=await state(p),w=s.stage==='TUTORIAL'?s.tutorialWorld:s.world;await click(p,'COMPLETE',{machine:key,taskId:w.machines[key].job.id});}
async function base(p){await add(p,'stem','wash');await click(p,'START',{machine:'wash'});await complete(p,'wash');await click(p,'SELECT',{kind:'processed'});await click(p,'PUT',{target:'pulp'});await click(p,'START',{machine:'pulp'});await complete(p,'pulp');}
async function make(p,recipe){await click(p,'CONFIG_RECIPE',{machine:'A',recipe});for(const k of Object.keys(RECIPES[recipe].ingredients))await add(p,k,'A');if(RECIPES[recipe].kind==='drink'){await click(p,'START',{machine:'A'});await complete(p,'A');}else{const key=recipe==='cake'?'steamer':'heater';await click(p,'SELECT_MIXTURE',{machine:'A'});await click(p,'PUT',{target:key});await complete(p,key);await click(p,'START',{machine:key});await complete(p,key);}}
const allFoods=w=>[...Object.values(w.machines).filter(m=>m.food).map(m=>m.food),...w.tray];
async function teaching(p){let s=await state(p);
 if((s.tutorialSpeech||0)<splitSentences(TUTORIAL_TEXT[s.node][1]).length-1){await click(p,'TUTORIAL_NEXT');return;}
 const w=s.tutorialWorld;
 if(s.node==='T11'||s.node==='T12'){
  const k=s.node==='T11'?'wash':'pulp',m=w.machines[k];
  if(m.status==='idle'){if(!s.selection)await click(p,'SELECT',k==='wash'?{kind:'material',id:'stem'}:{kind:'processed'});else await click(p,'PUT',{target:k});}
  else if(m.status==='loaded')await click(p,'START',{machine:k});else await complete(p,k);return;
 }
 if(['T13','T21','T31','T14'].includes(s.node)){
  const recipe=s.day===1?'sweet':s.day===2?'cake':'soup',m=w.machines.A;
  if(m.status==='idle')await click(p,'CONFIG_RECIPE',{machine:'A',recipe});else{const k=Object.keys(RECIPES[recipe].ingredients).find(k=>!m.ingredients[k]);if(!s.selection)await click(p,'SELECT',{kind:'material',id:k});else await click(p,'PUT',{target:'A'});}return;
 }
 if(s.node==='T15'){if(w.machines.A.status==='mixing')await click(p,'START',{machine:'A'});else await complete(p,'A');return;}
 if(['T22','T32'].includes(s.node)){
  const key=s.day===2?'steamer':'heater';if(w.machines[key].status==='processing')await complete(p,key);else if(!s.selection)await click(p,'SELECT_MIXTURE',{machine:'A'});else await click(p,'PUT',{target:key});return;
 }
 if(s.node==='T23'){await complete(p,'steamer');return;}
 if(['T24','T33'].includes(s.node)){const key=s.day===2?'steamer':'heater';if(w.machines[key].status==='processing')await complete(p,key);else await click(p,'START',{machine:key});return;}
 if(['T16','T25','T34'].includes(s.node)){if(s.selection?.kind==='food')await click(p,'DELIVER_TEACH');else await click(p,'SELECT',{kind:'food',id:allFoods(w)[0].id});return;}
 if(s.node==='T17'){await click(p,'FINISH_TUTORIAL');return;}
 throw Error('未知教学节点'+s.node);
}
async function step(p,success=true){
 const s=await state(p);visited.add(s.node);
 if(s.modal){await click(p,'CONFIRM_MODAL');return;}
 switch(s.stage){
  case 'STORY':await click(p,storyLines(s)[s.line].action||'NEXT');break;
  case 'TUTORIAL':await teaching(p);break;
  case 'PREP':await click(p,'SUGGEST');if(Object.values((await state(p)).cart).some(Boolean))await click(p,'BUY');await click(p,'PREPARE_OPEN');break;
  case 'BUSINESS':{
   if(!s.active.length&&s.arrivalIndex<s.orders.length){await click(p,'NEXT_CUSTOMER');break;}
   if(!s.active.length){await click(p,'SHOW_MODAL',{kind:'close'});break;}
   const order=s.orders.find(o=>o.id===s.active[0]);
   if(!success){await click(p,'TIMEOUT',{orderId:order.id});break;}
   if(s.world.base===0)await base(p);await make(p,order.recipe);const f=allFoods((await state(p)).world).find(f=>f.recipe===order.recipe);await click(p,'SELECT',{kind:'food',id:f.id});await click(p,'DELIVER',{orderId:order.id});break;
  }
  case 'SETTLE':await click(p,'SETTLE_CONFIRM');break;
  case 'CARD':if(s.cardWork.type==='food')await click(p,'CARD_SELECT',{index:0});else{for(let i=0;i<(s.cardWork.type==='origin'?3:2);i++){await click(p,'CARD_SELECT',{index:i});await click(p,'CARD_PLACE',{slot:i});}}await click(p,'CARD_CHECK');break;
  case 'SAMPLES':await click(p,'VIEW_SAMPLE',{sample:'fresh'});await click(p,'VIEW_SAMPLE',{sample:'fengdou'});await click(p,'BEGIN_PAIR');break;
  case 'UPGRADE':if(success)await click(p,'BUY_UPGRADE',{upgrade:s.day===1?'pulp':'steam'});await click(p,'NEXT_DAY');break;
  case 'STALL':for(let i=0;i<6;i++){await click(p,'STALL_SELECT',{item:i});await click(p,'STALL_PLACE',{slot:i});}await click(p,'STALL_SIGN',{sign:'A'});await click(p,'STALL_CONFIRM');break;
  default:throw Error('未知页面'+s.stage);
 }
}
async function run(p,success){for(let i=0;i<500;i++){const s=await state(p);if(s.stage==='RESULT')return s;await step(p,success);}throw Error('流程超限');}
try{
 const {context,page}=await setup();await click(page,'APP_NEW');
 const success=await run(page,true);
 assert.equal(success.cash,212);assert.deepEqual(Object.values(success.settlements).map(r=>r.completed),[6,6,9]);assert.deepEqual(Object.values(success.settlements).map(r=>r.cash),[129,156,212]);
 await page.screenshot({path:`${artifacts}/complete-result.png`,fullPage:true});
 await click(page,'APP_PNG');assert.equal(await page.locator('dialog img').evaluate(img=>img.naturalWidth),1200);const downloadEvent=page.waitForEvent('download');await page.getByRole('link',{name:'下载PNG纪念图'}).click();const download=await downloadEvent;await download.saveAs(`${artifacts}/souvenir.png`);await click(page,'APP_CLOSE_INFO');
 const main=await page.evaluate(()=>localStorage.getItem('shihu-shop:main:v1'));
 await click(page,'APP_PRACTICE',{day:2});assert.equal((await state(page)).session,'practice');assert.equal(await page.evaluate(()=>localStorage.getItem('shihu-shop:main:v1')),main);
 await click(page,'SHOW_MODAL',{kind:'exit'});await click(page,'CONFIRM_MODAL');await click(page,'APP_NEW');await click(page,'APP_CLOSE_INFO');assert.equal(await page.evaluate(()=>localStorage.getItem('shihu-shop:main:v1')),main);
 await click(page,'APP_NEW');await click(page,'APP_NEW_CONFIRM');const failure=await run(page,false);assert.equal(Object.values(failure.settlements).reduce((n,r)=>n+r.completed,0),0);assert.ok(failure.flags.endingSeen);await page.screenshot({path:`${artifacts}/all-failed-result.png`,fullPage:true});
 log.push('浏览器实际点击：新游戏21单全交付，现金129/156/212；全超时0单完整结尾；纪念PNG下载；练习隔离；新游戏取消不覆盖。');
 await context.close();
 const reload=await setup();await click(reload.page,'APP_NEW');
 for(let i=0;i<250&&(await state(reload.page)).stage!=='BUSINESS';i++)await step(reload.page,true);
 const pre=await state(reload.page);assert.equal(pre.cash,65);await reload.page.reload();await click(reload.page,'APP_CONTINUE');const after=await state(reload.page);assert.equal(after.cash,80);assert.equal(after.node,'P01');assert.equal(after.world.inventory.stem,0);
 await click(reload.page,'APP_DEBUG_TOGGLE');await click(reload.page,'APP_PRESET',{target:'day3',session:'debug'});assert.equal((await state(reload.page)).session,'debug');await reload.page.setViewportSize({width:390,height:844});await reload.page.screenshot({path:`${artifacts}/mobile-prep.png`,fullPage:true});assert.equal(await reload.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 log.push('营业刷新从P01晨间恢复80/库存0；隔离第三天有效初态；390px窄屏无横向溢出。');
 await reload.context.close();assert.deepEqual(errors,[]);
 const report={passed:true,clicks,visited:[...visited].sort(),consoleErrors:errors,checks:log};await writeFile(`${artifacts}/browser-report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
