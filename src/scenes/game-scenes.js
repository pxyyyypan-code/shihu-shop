import {STORYBOARD} from './layouts.js';
import {storyLines,TUTORIAL_TEXT,splitSentences} from '../story.js';
import {currentWorld} from '../state.js';
import {CARDS} from '../data.js';

const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isScene=l=>l.assetId?.startsWith('scene.');
const isActor=l=>l.assetId?.startsWith('actor.');
const isBubble=l=>['ui.xiaoheSpeech','ui.grandmaSpeech'].includes(l.assetId);
const scenes=STORYBOARD.scenes;
const hudIds=['ui.settings','ui.help','ui.income','ui.pause'];
const isHud=l=>hudIds.includes(l.assetId);
function shot(id,location,filter=()=>true,pending=[]){return {shot:id,location,scene:scenes[id-1],layers:scenes[id-1].layers.filter(l=>isHud(l)||filter(l)),pending};}
function kitchen(who='',{night=false,pair=true,point=false,pending=[]}={}){
 const id=night?(point?(who==='小禾'?39:38):(who==='小禾'?34:35)):(who==='小禾'?14:13);
 return shot(id,night?'夜间厨房':'厨房',l=>isScene(l)||l.assetId?.startsWith('actor.xiaohe.')||pair&&l.assetId?.startsWith('actor.grandma.')||(who==='小禾'?l.assetId==='ui.xiaoheSpeech':who==='外婆'&&l.assetId==='ui.grandmaSpeech'),pending);
}
function workbench(s){
 const w=currentWorld(s),wash=w.machines.wash,pulp=w.machines.pulp;
 const foods=[...Object.values(w.machines).flatMap(m=>m.food?[m.food]:[]),...w.tray];
 const focused=foods.find(f=>f.id===s.selection?.id)||foods[0];
 const rawOther=s.day>1&&wash.status==='idle'&&pulp.status==='idle'&&w.inventory.stem===0;
 const id=focused?(focused.recipe==='cake'||focused.recipe==='soup'?22:20):wash.status==='processed'?18:rawOther?21:w.base>0?19:17;
 const p=shot(id,'制作工作台',l=>{
  if(l.assetId==='prop.freshStems')return w.inventory.stem>0||['loaded','processing'].includes(wash.status);
  if(l.assetId==='prop.cutStems')return wash.status==='processed';
  if(l.assetId==='prop.baseBowl')return w.base>0;
  if(l.assetId==='prop.flour')return w.inventory.flour>0;
  if(l.assetId==='prop.mushroom')return w.inventory.broth>0;
  if(l.assetId==='prop.syrup')return w.inventory.syrup>0;
  if(l.assetId==='prop.drink')return !!focused&&['plain','sweet'].includes(focused.recipe);
  if(l.assetId==='prop.cake')return foods.some(f=>f.recipe==='cake');
  if(l.assetId==='prop.soup')return foods.some(f=>f.recipe==='soup');
  return true;
 });
 if(['loaded','processing'].includes(pulp.status))p.pending.push('制浆机内原料状态素材待补');
 if(Object.values(w.machines).some(m=>m.status==='mixing'))p.pending.push('调配区A/B的具体摆放待确认，以下方设备操作区为准');
 if(id===21&&w.inventory.syrup>0)p.pending.push('此备料状态的糖浆摆放待确认');
 if(foods.length>1&&focused&&['plain','sweet'].includes(focused.recipe))p.pending.push('其他成品的同时摆放待确认，完整成品在设备与托盘操作区');
 return p;
}
const neutralWorkbench=(pending=[])=>shot(26,'制作工作台',l=>isScene(l),pending);
const nightNodes=['D13','D14','D22','D32','U1','U2','C32','F00'];
export function gameScenePlan(s,{title=false}={}){
 if(title||!s)return shot(2,'石斛小铺外景');
 if(s.stage==='TUTORIAL'){
  if(s.day===1){
   if(['T11','T12','T13','T16'].includes(s.node))return workbench(s);
   if(s.node==='T15')return shot(15,'厨房');
   return kitchen(TUTORIAL_TEXT[s.node]?.[0]||'外婆',{pending:s.node==='T14'?['调配区摆放待确认，以下方操作区为准']:[]});
  }
  return workbench(s);
 }
 if(s.stage==='STORY'){
  const step=storyLines(s)[s.line],who=step?.who;
  if(s.node==='P00')return shot(1,'石斛小铺外景');
  if(s.node==='P01'){
   const entry=storyLines(s).findIndex(l=>l.action==='ENTER_SHOP');
   if(s.line<=entry)return shot(who==='旁白'?1:who==='小禾'?3:step.action==='ENTER_SHOP'?5:4,'石斛小铺外景');
   return shot(who==='小禾'?6:who==='外婆'?7:8,'小院');
  }
  if(s.node==='P02'){
   if(who==='菜单')return shot(12,'厨房');
   if(step.action==='VIEW_MENU')return shot(11,'厨房');
   if(who==='小禾')return shot(s.line<2?9:14,'厨房');
   if(who==='外婆')return shot(s.line<4?10:13,'厨房');
   return shot(13,'厨房',l=>isScene(l));
  }
  if(s.node==='D10')return shot(who==='小禾'?24:23,'白天山路');
  if(s.node==='C10')return shot(who==='小禾'?41:42,'夜间小铺外景');
  if(s.node==='C11'&&who==='卡片')return shot(44,'夜间小铺外景');
  if(s.node==='C20'||s.node==='C22'&&who!=='卡片')return shot(who==='小禾'?45:46,'小院');
  if(s.node==='C30')return shot(who==='小禾'?49:50,'夜间厨房');
  if(s.node==='E00'&&['周伯','林姨','陈叔','阿岚'].includes(who))return shot({'周伯':57,'林姨':56,'陈叔':55,'阿岚':53}[who],'山下小集',l=>isScene(l)||isActor(l)||isBubble(l));
  if(s.node==='F00'||s.node.startsWith('E'))return shot(who==='小禾'?51:52,'山下小集',l=>isScene(l)||isActor(l)||(['小禾','外婆'].includes(who)&&isBubble(l)));
  if(who==='卡片')return shot(37,'夜间厨房',l=>!isActor(l),s.node==='C22'?['加工去向卡的专属图示待补']:[]);
  if(step.label&&(['D14','D22','D32','U1','U2'].includes(s.node)||s.node==='C11'&&who==='外婆'))return shot(36,'夜间厨房');
  if(nightNodes.includes(s.node)||s.node==='C11')return kitchen(who,{night:true,point:s.node==='F00'});
  return kitchen(who,{pending:!['小禾','外婆','系统','旁白'].includes(who)?[`${who}的姿态、站位及随身物品待确认`]:[]});
 }
 if(s.stage==='CARD')return s.cardWork?.type==='origin'?shot(44,'夜间小铺外景'):shot(37,'夜间厨房',l=>!isActor(l),s.cardWork?.type==='process'?['鲜条与枫斗在此卡片内的图示布局待确认']:[]);
 if(s.stage==='PREP')return shot(25,'白天山路 · 原料采购');
 if(s.stage==='BUSINESS'){
  const w=s.world,busy=!!s.selection||Object.values(w.machines).some(m=>m.status!=='idle')||w.tray.length;
  const o=s.orders.find(o=>o.id===s.active[0]);
  if(!busy&&o?.customer==='陈叔')return shot(29,'制作工作台');
  if(!busy&&o?.customer==='阿岚')return shot(31,'制作工作台');
  const p=workbench(s);
  if(!busy&&o?.customer==='周伯')return shot(o.recipe==='cake'?48:47,'制作工作台');
  if(s.active.length>1)p.pending.push('多位顾客同时站位待确认，全部订单保留在下方接待区');
  return p;
 }
 if(s.stage==='SETTLE')return shot(37,'夜间厨房');
 if(s.stage==='UPGRADE')return shot(40,'夜间厨房 · 设备改进',()=>true,['托盘升级在卡片内的图示位置待确认，仍可在下方购买']);
 if(s.stage==='SAMPLES')return shot(46,'小院');
 if(s.stage==='STALL'||s.stage==='RESULT')return shot(51,'山下小集',l=>isScene(l)||isActor(l));
 return neutralWorkbench(['本段人物和物品摆放待确认']);
}

function layerMarkup(l){
 if(l.kind==='placeholder')return `<div class="game-pending-layer" style="${rectStyle(l.rect)}" role="img" aria-label="${esc(l.name)}">${esc(l.name)}</div>`;
 const a=STORYBOARD.assets[l.assetId],[x,y,r,b]=l.crop;
 return `<div class="game-art-layer" data-asset-id="${esc(l.assetId)}" style="width:${r-x}px;height:${b-y}px;transform:matrix(${l.matrix.join(',')})"><img src="${esc(a.src)}" alt="" draggable="false" width="${a.size[0]}" height="${a.size[1]}" style="left:${-x}px;top:${-y}px"></div>`;
}
function bounds(l){
 const [a,b,c,d,e,f]=l.matrix,w=l.crop[2]-l.crop[0],h=l.crop[3]-l.crop[1];
 const pts=[[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>[a*x+c*y+e,b*x+d*y+f]);
 const x=Math.min(...pts.map(p=>p[0])),y=Math.min(...pts.map(p=>p[1]));
 return [x,y,Math.max(...pts.map(p=>p[0]))-x,Math.max(...pts.map(p=>p[1]))-y];
}
function innerRect(layer,fractions){const [x,y,w,h]=bounds(layer),[l,t,r,b]=fractions;return [x+w*l,y+h*t,w*r,h*b];}
function rectStyle([x,y,w,h]){return `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;}
function hudMarkup(plan,s,mobile=false){return plan.layers.filter(isHud).map(l=>{
 const kind={'ui.settings':'settings','ui.help':'help','ui.income':'income','ui.pause':'pause'}[l.assetId];
 const command=kind==='pause'&&['TUTORIAL','BUSINESS'].includes(s?.stage)?'SHOW_MODAL':'APP_INFO';
 const label={settings:'设置',help:'帮助',income:'查看收入',pause:'暂停'}[kind];
 return `<button type="button" class="${mobile?'mobile-hud-button':'game-hud-button'}" style="${mobile?'':rectStyle(bounds(l))}" data-c="${command}" data-a="${esc(JSON.stringify({kind}))}" data-rev="${s?.revision||0}" aria-label="画面${label}" title="${label}">${mobile?label:''}</button>`;
}).join('');}

// Frames remain independent PNGs; the native dialog supplies focus trapping.
export function framedPanel(title,body,actions,{order=false}={}){
 const a=STORYBOARD.assets[order?'ui.orderCard':'ui.centralPanel'];
 if(!a)return `<h2 id="modal-title">${esc(title)}</h2>${body}${actions}`;
 const l=scenes[order?32:25].layers.find(l=>l.assetId===a.id),[x,y,r,b]=l.crop,w=r-x,h=b-y;
 return `<div class="illustrated-panel ${order?'order-panel':''}" style="aspect-ratio:${w}/${h}"><div class="illustrated-panel-art" aria-hidden="true"><img src="${a.src}" alt="" style="width:${a.size[0]/w*100}%;left:${-x/w*100}%;top:${-y/h*100}%"></div><h2 id="modal-title">${esc(title)}</h2><div class="illustrated-panel-content">${body}</div><div class="illustrated-panel-actions">${actions}</div></div>`;
}

function cardDetails(plan,s){
 if(!s)return '';
 const card=plan.layers.find(l=>l.assetId==='ui.infoCard');if(!card)return '';
 const title=(text)=>`<div class="scene-card-title" style="${rectStyle(innerRect(card,[.25,.12,.62,.11]))}">${esc(text)}</div>`;
 if(s.stage==='PREP'){
  const rows=[['prop.freshStems','stem','鲜茎',4],['prop.syrup','syrup','糖浆',1],['prop.mushroom','broth','菌菇汤底',4],['prop.flour','flour','米粉',3]];
  return title('原料采购')+rows.map(([id,key,name,price])=>{
   const icon=plan.layers.find(l=>l.assetId===id);if(!icon)return '';
   const [x,y,w,h]=bounds(icon),[cx,cy,cw,ch]=bounds(card),quantity=s.cart[key];
   return `<div class="scene-catalog-row" style="${rectStyle([x+w+14,y,cx+cw-x-w-54,Math.max(h,52)])}"><strong>${name} · ${price}斛币</strong><span>库存 ${s.world.inventory[key]}　购物车 ${quantity}</span><button type="button" data-c="CART_SET" data-a="${esc(JSON.stringify({material:key,quantity:quantity+1}))}" data-rev="${s.revision}" aria-label="采购${name}增加1份">＋1</button></div>`;
  }).join('');
 }
 if(s.stage==='UPGRADE'){
  const rows=[['prop.blender','顺手制浆机','30斛币 · 制浆6秒变4秒'],['prop.steamer','保温蒸制设备','40斛币 · 蒸制16秒变12秒'],['prop.heater','加热设备','原规则暂无加热升级项']];
  return title('设备改进')+rows.map(([id,name,text])=>{
   const icon=plan.layers.find(l=>l.assetId===id);if(!icon)return '';const [x,y,w,h]=bounds(icon),[cx,cy,cw,ch]=bounds(card);
   return `<div class="scene-upgrade-row" style="${rectStyle([x+w+14,y+8,cx+cw-x-w-45,Math.max(h,55)])}"><strong>${name}</strong><p>${text}</p></div>`;
  }).join('');
 }
 return '';
}
function speechMarkup(plan,speech){
 if(!speech)return '';
 const frame=plan.layers.find(isBubble)||plan.layers.find(l=>['ui.centralPanel','ui.infoCard'].includes(l.assetId));
 if(!frame)return '';
 const card=frame.assetId==='ui.infoCard',panel=frame.assetId==='ui.centralPanel';
 const box=innerRect(frame,card?[.12,.28,.77,.59]:panel?[.15,.24,.74,.47]:[.13,.21,.73,.56]);
 const font=card||panel?16:speech.text.length>45?13:14;
 return `<div class="scene-speech ${card||panel?'scene-card-copy':''}" style="${rectStyle(box)};--base-font:${font}px" aria-hidden="true"><strong>${esc(speech.who)}</strong><p>${esc(speech.text).replaceAll('｜','<br>')}</p></div>`;
}
const hot=(l,label,c,a,rev)=>`<button type="button" class="scene-hotspot" style="${rectStyle(bounds(l))}" data-c="${c}" data-a="${esc(JSON.stringify(a))}" data-rev="${rev}" aria-label="${esc(label)}"><span>${esc(label)}</span></button>`;
function hotspots(plan,s){
 if(!s||!['TUTORIAL','BUSINESS'].includes(s.stage)||!plan.layers.some(l=>l.assetId==='prop.board'))return '';
 const t=s.stage==='TUTORIAL';
 if(t&&(s.tutorialSpeech||0)<splitSentences(TUTORIAL_TEXT[s.node][1]).length-1)return '';
 const w=currentWorld(s),rev=s.revision,by=id=>plan.layers.find(l=>l.assetId===id);let html='';
 const add=(id,label,c,a)=>{const l=by(id);if(l)html+=hot(l,label,c,a,rev);};
 const allowed=t?({T11:['stem'],T14:['base','syrup'],T21:['base','flour','syrup'],T31:['base','broth']}[s.node]||[]):['stem','base','syrup','flour','broth'];
 for(const [prop,id,label] of [['prop.freshStems','stem','鲜茎碗'],['prop.baseBowl','base','公共基底'],['prop.syrup','syrup','糖浆'],['prop.flour','flour','米粉'],['prop.mushroom','broth','菌菇汤底']]){
  if(allowed.includes(id)&&(id==='base'?w.base:w.inventory[id])>0)add(prop,'选择'+label,'SELECT',{kind:'material',id});
 }
 const wash=w.machines.wash,pulp=w.machines.pulp;
 if(wash.status==='processed'&&(!t||s.node==='T12'))add('prop.cutStems','选择切段鲜茎碗','SELECT',{kind:'processed'});
 for(const [key,prop,label] of [['wash','prop.board','砧板'],['pulp','prop.blender','制浆机'],['steamer','prop.steamer','蒸笼'],['heater','prop.heater','加热设备']]){
  const m=w.machines[key];let c,a,text;
  const validInput=key==='wash'?s.selection?.kind==='material'&&s.selection.id==='stem':key==='pulp'?s.selection?.kind==='processed':s.selection?.kind==='mixture'&&w.machines[s.selection.source].recipe===(key==='steamer'?'cake':'soup');
  const phase=!t||({wash:['T11'],pulp:['T12'],steamer:['T22','T23','T24','T25'],heater:['T32','T33','T34']}[key]).includes(s.node);
  if(!phase)continue;
  if(m.status==='idle'&&validInput){c='PUT';a={target:key};text=key==='wash'?'放入鲜茎':key==='pulp'?'放入切段鲜茎':'放入完整配料';}
  if(m.status==='loaded'){c='START';a={machine:key};text=key==='wash'?'开始洗切':'开始制浆';}
  if(m.status==='processing'){c='COMPLETE';a={machine:key,taskId:m.job.id};text=key==='wash'?'完成洗切':key==='pulp'?'完成制浆':'完成当前步骤';}
  if(['await-unmold','await-bowl'].includes(m.status)){c='START';a={machine:key};text=key==='steamer'?'开始脱模':'开始盛碗';}
  if(m.status==='ready'&&m.food){c='SELECT';a={kind:'food',id:m.food.id};text='选择成品';}
  if(c)add(prop,label+'：'+text,c,a);
 }
 const foods=[...Object.values(w.machines).flatMap(m=>m.food?[m.food]:[]),...w.tray];
 for(const [prop,recipes,label] of [['prop.drink',['plain','sweet'],'清饮'],['prop.cake',['cake'],'米糕'],['prop.soup',['soup'],'菌菇羹']]){
  const f=foods.find(f=>recipes.includes(f.recipe));if(!f)continue;
  const deliver=t&&['T16','T25','T34'].includes(s.node)&&s.selection?.id===f.id;
  add(prop,deliver?label+'：交给外婆':'选择'+label+'成品',deliver?'DELIVER_TEACH':'SELECT',deliver?{}:{kind:'food',id:f.id});
 }
 return html;
}

export function renderGameScene(s,{title=false,speech=null,actionHtml=''}={}){
 const plan=gameScenePlan(s,{title});
 if(!actionHtml&&s?.stage==='SAMPLES')actionHtml=`<button type="button" data-c="BEGIN_PAIR" data-a="{}" data-rev="${s.revision}" ${s.samplesSeen.length===2?'':'disabled'}>开始配对</button>`;
 if(!speech&&s?.stage==='SETTLE'){const r=s.settlements[s.day];speech={who:`第${s.day}天账本`,text:`完成 ${r.completed}/${r.total} 单。日终现金 ${r.cash} 斛币。采购 ${r.purchase}，收入 ${r.sales}，耗材 ${r.fee}。`};}
 if(!speech&&s?.stage==='BUSINESS'){const o=s.orders.find(o=>o.id===s.active[0]);if(o&&[29,31].includes(plan.shot))speech={who:o.customer,text:o.quote};}
 if(!actionHtml&&s?.stage==='TUTORIAL'&&s.node==='T15'){
  const m=currentWorld(s).machines.A,c=m.status==='mixing'?'START':m.status==='processing'?'COMPLETE':null;
  if(c){const a={machine:'A',...(c==='COMPLETE'?{taskId:m.job.id}:{})};actionHtml=`<button type="button" data-c="${c}" data-a="${esc(JSON.stringify(a))}" data-rev="${s.revision}">${c==='START'?'搅拌：开始调配':'搅拌：完成调配'}</button>`;}
 }
 const frame=plan.layers.find(isBubble)||plan.layers.find(l=>['ui.centralPanel','ui.infoCard'].includes(l.assetId));
 const nameplate=plan.layers.find(l=>l.assetId==='ui.nameplate');
 let art='';
 if(plan.scene){
  const sc=plan.scene;
  let overlays=speechMarkup(plan,speech);
  overlays+=hudMarkup(plan,s)+cardDetails(plan,s);
  if(nameplate&&actionHtml)overlays+=`<div class="scene-inline-action" style="${rectStyle(innerRect(nameplate,[.1,.17,.8,.66]))}">${actionHtml}</div>`;
  art=`<div class="game-artboard" data-scene-shot="${plan.shot}" style="aspect-ratio:${sc.width}/${sc.height};background:${sc.background||'#fff'}"><div class="game-surface" data-width="${sc.width}" data-height="${sc.height}" style="width:${sc.width}px;height:${sc.height}px;background:${sc.background||'#fff'}">${plan.layers.map(layerMarkup).join('')}${overlays}${hotspots(plan,s)}</div></div>`;
 }else art=`<div class="game-location-placeholder" role="img" aria-label="${esc(plan.location)}场景占位"><strong>${esc(plan.location)}</strong><span>场景美术待补</span></div>`;
 const transcript=speech?`<div class="scene-transcript ${frame?'has-art-speech':''}" role="region" aria-label="当前对白" tabindex="-1"><strong>${esc(speech.who)}</strong><p>${esc(speech.text)}</p></div>`:'';
 return `<figure class="game-scene" data-location="${esc(plan.location)}">${art}<figcaption class="scene-location">${esc(plan.location)}</figcaption></figure>${transcript}${plan.scene?`<div class="mobile-scene-hud">${hudMarkup(plan,s,true)}</div>`:''}${actionHtml?`<div class="scene-actions ${nameplate?'has-inline-action':''}">${actionHtml}</div>`:''}${plan.pending.length?`<div class="art-pending" aria-label="待补美术">${plan.pending.map(p=>`<span class="art-placeholder">${esc(p)}</span>`).join('')}</div>`:''}`;
}

export function tutorialSpeech(s){const [who,text]=TUTORIAL_TEXT[s.node];return {who,text:splitSentences(text)[s.tutorialSpeech||0]||text};}
export function cardSceneSpeech(s){const c=CARDS[s.cardWork?.type];return c?{who:c.name,text:'选择下方条目，再放到对应位置。完成后阅读并收录卡片。'}:null;}

// A single scale preserves approved layer matrices and text alignment, including
// after the standard/large font setting changes. Never write game state here.
let observer;
export function mountGameScenes(root){
 observer?.disconnect();
 const boards=[...root.querySelectorAll('.game-artboard')];
 const fit=()=>boards.forEach(board=>{
  const surface=board.querySelector('.game-surface');surface.style.transform=`scale(${board.getBoundingClientRect().width/Number(surface.dataset.width)})`;
  const text=surface.querySelector('.scene-speech'),transcript=board.closest('.game-scene').nextElementSibling;
  if(text&&transcript?.classList.contains('scene-transcript'))transcript.classList.toggle('is-overflow',text.scrollHeight>text.clientHeight+1);
 });
 observer=new ResizeObserver(fit);boards.forEach(board=>observer.observe(board));fit();
 boards.forEach(board=>{
  const images=[...board.querySelectorAll('img')];board.setAttribute('aria-busy','true');
  const ready=()=>{if(images.every(im=>im.complete)){board.dataset.ready='true';board.setAttribute('aria-busy','false');}};
  images.forEach(im=>{im.addEventListener('load',ready,{once:true});im.addEventListener('error',()=>{
   if(!root.contains(board))return;
   const missing=document.createElement('div');missing.className='scene-load-error';missing.setAttribute('role','status');missing.textContent=`素材加载失败：${STORYBOARD.assets[im.parentElement.dataset.assetId]?.name||'场景'}，请检查文件。`;board.after(missing);ready();
  },{once:true});});ready();
 });
}
