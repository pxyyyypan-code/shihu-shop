import {audioSettings} from './audio-policy.js';
import {cameraKey,stableScenePlan} from './scenes/stable-scenes.js';
import {STORYBOARD as SB} from './scenes/layouts.js';
import {gameScenePlan} from './scenes/game-scenes.js';
import {WORKSHOP as W} from './scenes/workshop-layout.js';
import {storyLines,STORIES} from './story.js';
import {MATERIALS,NAMES,RECIPES,DAY_CONFIG,CARDS,STALL,UPGRADES,cost,rating} from './data.js';
import {currentWorld,capacity,totalCompleted} from './state.js';
import {shortage,allIngredients} from './engine.js';
import {tutorialGuide} from './tutorial-guide.js';
import {usefulFeedback} from './feedback.js';
import {dayProgress,lightLevels} from './daylight.js';
import {rainyDay,windowRain} from './weather.js';
let activeLight=lightLevels(0),activeProgress=0,activeRain=false;
let activeGuide=new Set();
const guide=key=>activeGuide.has(key)?' guide-pulse':'';
export const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const attr=x=>esc(JSON.stringify(x));
const b=(label,c,a={},disabled=false,cls='')=>`<button class="${cls}${guide(c==='UI_TAB'?'tab:'+a.tab:c==='FINISH_TUTORIAL'?'finish':c==='UI_CLOSE'?'close-stock':'')}" data-c="${c}" data-a="${attr(a)}" ${disabled?'disabled':''}>${esc(label)}</button>`;
const rect=([x,y,w,h])=>`left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
const bounds=l=>{const [a,b,c,d,e,f]=l.matrix,w=l.crop[2]-l.crop[0],h=l.crop[3]-l.crop[1],p=[[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>[a*x+c*y+e,b*x+d*y+f]),xs=p.map(x=>x[0]),ys=p.map(x=>x[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)];};
function layer(l){if(l.kind!=='image')return l.rect?`<div class="pending" style="${rect(l.rect)}">${esc(l.name)}</div>`:'';
 const a=SB.assets[l.assetId],[x,y,r,b]=l.crop,img=`<img draggable="false" src="${a.src}" alt="" style="width:${a.size[0]}px;height:${a.size[1]}px;left:${-x}px;top:${-y}px">`;
 const environment=l.assetId.startsWith('scene.')&&!l.assetId.includes('.night.'),kind=l.assetId.split('.')[0];
 return `<div class="art-layer" data-key="scene-layer:${l.assetId}" data-layer-kind="${kind}" data-role="${kind==='actor'?l.assetId.split('.')[1]:''}" style="width:${r-x}px;height:${b-y}px;transform:matrix(${l.matrix.join(',')})">${img}${environment?`<div class="environment-dusk" data-lighting-layer="dusk" style="opacity:${activeLight.dusk}">${img}</div><div class="environment-night" data-lighting-layer="night" style="opacity:${activeLight.night}">${img}</div>`:''}</div>`;
}
export function icon(key,cls=''){const a=W.assets[key];if(!a)return `<span class="pending">${esc(key)}素材待补</span>`;const [x,y,r,b]=a.crop,w=r-x,h=b-y;return `<span class="sprite ${cls}" style="aspect-ratio:${w}/${h}"><img src="${a.src}" alt="" draggable="false" style="width:${a.size[0]/w*100}%;height:${a.size[1]/h*100}%;left:${-x/w*100}%;top:${-y/h*100}%"></span>`;}
function guidedIcon(key,token){return icon(key)+(activeGuide.has(token)?`<span class="guide-halo" aria-hidden="true">${icon(key)}</span>`:'');}
function ambientBackdrop(){return `<div class="environment-paper" data-lighting-layer="paper" style="opacity:${activeProgress}"></div>`;}
function background(){return `<div class="art-board" data-key="art-board" data-camera="17" data-location="制作工作台" style="background:#fff;width:983px;height:553px;transform:scale(1,1)">${ambientBackdrop()}${['back','front'].map(k=>layer({kind:'image',assetId:'scene.workbench.'+k,crop:W.assets[k].crop,matrix:W.background[k]})+(k==='back'&&activeRain?windowRain('workbench'):'')).join('')}</div>`;}
function hud(s){return ['settings','help','income','pause'].map((k,i)=>`<button data-key="hud:${k}" class="hud${guide('hud:'+k)}" style="left:6px;top:${12+i*71}px" data-c="UI_OPEN" data-a="${attr({kind:k==='income'?'stock':k,tab:k==='income'?'buy':null})}" aria-label="${{settings:'设置',help:'帮助',income:'采购与库存',pause:'暂停'}[k]}">${guidedIcon(k,'hud:'+k)}</button>`).join('')+(s?`<div class="top-status" data-key="top-status">${s.session==='main'?'主线':'隔离试玩'} · 第${s.stage==='STALL'||s.stage==='RESULT'||/^[FE]/.test(s.node)?4:s.day}天 · ${s.cash}斛币 ${s.stage==='BUSINESS'?'<strong data-clock></strong>':''}</div>`:'');}
// Place every text region relative to the actual cropped art frame, before scene scaling.
function fractionBox(frame,f){const [x,y,w,h]=bounds(frame);return [x+w*f[0],y+h*f[1],w*f[2],h*f[3]];}
function advanceHint(text='点击画面阅读下一句'){return `<span class="advance-hint" aria-hidden="true">${esc(text)}</span>`;}
function imageSlice(l,f){const a=SB.assets[l.assetId],[x,y,r,b]=l.crop,w=r-x,h=b-y,c=[x+w*f[0],y+h*f[1],w*f[2],h*f[3]];return `<span class="sprite"><img src="${a.src}" alt="" draggable="false" style="width:${a.size[0]/c[2]*100}%;height:${a.size[1]/c[3]*100}%;left:${-c[0]/c[2]*100}%;top:${-c[1]/c[3]*100}%"></span>`;}
function invitation(s,frame,step){
 const rect=box=>`left:${box[0]}px;top:${box[1]}px;width:${box[2]}px;height:${box[3]}px`;
 // Reuse the panel's own blank paper strip to cover the old two-option row, then reuse its green button.
 const paper=`<div class="invitation-paper" style="${rect(fractionBox(frame,[.135,.775,.75,.14]))}">${imageSlice(frame,[.135,.76,.75,.018])}</div>`;
 const button=`<button class="art-action invitation-keep" style="${rect(fractionBox(frame,[.3375,.787,.325,.132]))}" data-c="UI_KEEP_INVITATION">${imageSlice(frame,[.155,.781,.325,.132])}<span>收好邀请</span></button>`;
 return paper+`<h2 class="art-card-title invitation-title" style="${rect(fractionBox(frame,[.22,.015,.57,.13]))}">邀请函</h2><div class="speech-copy invitation-copy" style="${rect(fractionBox(frame,[.145,.255,.70,.47]))}"><p>${esc(step.text).replaceAll('｜','<br>')}</p></div>`+button;
}
function speechScene(s,{title=false,intro=null}={}){
 let plan,step;
 if(intro){plan={...gameScenePlan({...s,stage:'STORY',node:intro.customer==='陈叔'?'C20':'C30',line:0}),pending:[]};const shot=SB.scenes[(intro.customer==='周伯'?(intro.recipe==='cake'?48:47):intro.customer==='陈叔'?29:31)-1];plan.scene=shot;plan.shot=shot.id;plan.layers=shot.layers.filter(l=>l.assetId!=='ui.nameplate');if(!['陈叔','阿岚','周伯'].includes(intro.customer))plan.layers=shot.layers.filter(l=>l.assetId?.startsWith('scene.'));step={who:intro.customer,text:intro.quote};}
 else{plan=gameScenePlan(s,{title});if(s?.stage==='STORY'&&!title)step=storyLines(s)[s.line];}
 plan=stableScenePlan(plan);
 let layers=plan.layers.filter(l=>!l.assetId?.match(/^ui\.(settings|help|income|pause)$/));
 if(!step?.label)layers=layers.filter(l=>l.assetId!=='ui.nameplate');
 if(!step&&!title)layers=layers.filter(l=>!l.assetId?.startsWith('ui.')&&!l.assetId?.startsWith('prop.'));
 if(title)layers=layers.filter(l=>l.kind==='image');
 if(s?.node==='E01')layers=layers.map(l=>{
  if(!['ui.xiaoheSpeech','ui.grandmaSpeech'].includes(l.assetId))return l;
  const copy={...l,matrix:[...l.matrix]},[x,y]=bounds(copy),pos=l.assetId==='ui.xiaoheSpeech'?[70,24]:[640,72];copy.matrix[4]+=pos[0]-x;copy.matrix[5]+=pos[1]-y;
  if(l.assetId==='ui.xiaoheSpeech'){const w=l.crop[2]-l.crop[0],m=copy.matrix;m[4]+=m[0]*w;m[5]+=m[1]*w;m[0]*=-1;m[1]*=-1;}
  return copy;
 });
 let frame=layers.find(l=>['ui.xiaoheSpeech','ui.grandmaSpeech','ui.infoCard','ui.centralPanel'].includes(l.assetId));
 if(step&&['小禾','外婆'].includes(step.who)&&!plan.pending?.some(t=>t.includes(step.who))&&!layers.some(l=>l.assetId===`ui.${step.who==='小禾'?'xiaohe':'grandma'}Speech`)){
  const id=step.who==='小禾'?'ui.xiaoheSpeech':'ui.grandmaSpeech',template=SB.scenes.find(x=>x.layers.some(l=>l.assetId===id)&&x.title.includes(plan.location?.includes('夜间')?'夜':'厨房'))||SB.scenes[step.who==='小禾'?8:9];
  const found=template.layers.find(l=>l.assetId===id);if(found){layers=layers.filter(l=>!l.assetId?.endsWith('Speech'));layers.push(found);frame=found;}
 }
 const sw=plan.scene?.width||983,sh=plan.scene?.height||553,invitationStep=step?.who==='邀请';let text='';
 if(step&&frame){
  const card=frame.assetId==='ui.infoCard',panel=frame.assetId==='ui.centralPanel',who=step.who;
  if(invitationStep)text=invitation(s,frame,step);
  else if(card||panel){const titleBox=fractionBox(frame,card?[.25,.13,.63,.12]:[.22,.015,.57,.13]),bodyBox=fractionBox(frame,card?[.13,.30,.75,.53]:[.145,.255,.70,.47]);text=`<h2 class="art-card-title" style="${rect(titleBox)}">${esc(who)}</h2><div class="speech-copy art-card-copy" style="${rect(bodyBox)}"><p>${esc(step.text).replaceAll('｜','<br>')}</p></div><div class="art-frame-hint" style="${rect(fractionBox(frame,[.12,.79,.74,.07]))}">${advanceHint(intro?'点击画面，返回工作台':undefined)}</div>`;}
  else{text=`<div class="speech-copy bubble-copy" style="${rect(fractionBox(frame,s?.node==='E01'&&frame.assetId==='ui.xiaoheSpeech'?[.18,.17,.70,.55]:frame.assetId==='ui.grandmaSpeech'?[.19,.18,.65,.45]:[.18,.18,.67,.45]))}"><strong>${esc(who)}</strong><p>${esc(step.text).replaceAll('｜','<br>')}</p></div><div class="art-frame-hint" style="${rect(fractionBox(frame,s?.node==='E01'&&frame.assetId==='ui.xiaoheSpeech'?[.14,.73,.70,.07]:[.12,.66,.72,.085]))}">${advanceHint(intro?'点击画面，返回工作台':undefined)}</div>`;}
 }
 if(step?.label&&!invitationStep){const plate=layers.find(l=>l.assetId==='ui.nameplate');if(plate)text+=`<button class="art-action plate-action" style="${rect(fractionBox(plate,[.105,.16,.79,.66]))}" data-c="${step.action||'NEXT'}"><span>${esc(step.label)}</span></button>`;}
 const art=`<div class="art-board" data-key="art-board" data-camera="${cameraKey(plan.scene?.id)||'unknown'}" data-location="${esc(plan.location)}" data-story-node="${esc(s?.node)}" style="background:${plan.scene?.background||'#fff'};width:${sw}px;height:${sh}px;transform:scale(${983/sw},${553/sh})">${layers.some(l=>l.assetId?.startsWith('scene.')&&!l.assetId.includes('.night.'))?ambientBackdrop():''}${layers.map(l=>layer(l)+(activeRain&&['scene.workbench.back','scene.kitchen.back'].includes(l.assetId)?windowRain(l.assetId.includes('workbench')?'workbench':'kitchen'):'')+(l.assetId==='scene.market.stall'&&s?.flags.stallConfirmed&&(s.stage==='RESULT'||s.stage==='STORY'&&s.node.startsWith('E'))?stallDisplay(s):'')).join('')}${text}</div>`;
 return art+(step&&!frame?`<div class="narrator" data-key="narrator"><img src="${SB.assets['ui.narrator'].src}" alt="" draggable="false"><div class="narrator-copy">${['旁白','系统'].includes(step.who)?'':`<strong>${esc(step.who)}</strong>`}<p>${esc(step.text)}</p></div>${advanceHint(intro?'点击画面，返回工作台':undefined)}</div>`:'')+(intro&&!['陈叔','阿岚','周伯'].includes(intro.customer)?`<div class="actor-pending">${esc(intro.customer)}<br>人物站位待补</div>`:'');
}
const drag=(data)=>`data-drag="${attr(data)}"`;
const target=x=>`data-target="${x}"`;
const equipmentNames={board:'砧板',knife:'菜刀',blender:'制浆机',steamer:'蒸笼（米糕）',pot:'煲汤锅',bowl:'调制碗（米糕）',glass:'玻璃杯'};
function prop(key,label,box,attrs='',badge='',effect=''){
 const name=equipmentNames[key],quiet=['制浆机','蒸笼（米糕）','煲汤锅','玻璃杯'].includes(badge),status=quiet?'':badge.replace(/^调制碗 /,'配料 ');
 return `<button class="prop${guide('prop:'+key)}${name?' equipment':''}${effect?' machine-active machine-'+effect:''}" data-effect="${effect}" style="${rect(box)}" aria-label="${esc(label)}" data-guide-key="prop:${key}" ${attrs}>${guidedIcon(key,'prop:'+key)}${effect==='steamer'?'<span class="steam-effect" aria-hidden="true"><i></i><i></i><i></i></span>':effect==='pot'?'<span class="bubble-effect" aria-hidden="true"><i></i><i></i><i></i><i></i></span>':''}${name?`<span class="prop-name" aria-hidden="true">${name}</span>`:''}${status?`<span class="prop-status">${status}</span>`:''}</button>`;
}
const hints={T11:'打开钱币清单取鲜茎 → 拖到砧板 → 点击菜刀，等待2秒。',T12:'将切段鲜茎拖入制浆机 → 点击开始制浆。',T14:'取公共基底拖入玻璃杯；再加入一份糖浆，得到微甜清饮。',T16:'将微甜清饮拖给外婆。',T17:'清饮：基底1；微甜清饮：基底1＋糖浆1。',T21:'往右侧调制碗依次放入基底1、米粉1、糖浆1。',T22:'把配齐的调制碗拖到白色蒸笼。',T23:'蒸制中，完成后点击蒸笼取餐。',T24:'点击白色蒸笼，将米糕取到临时置物台。',T25:'把临时置物台的米糕拖给外婆。',T31:'把公共基底1、菌菇原料1放入深色煲汤锅。',T32:'煲汤中，完成后点击锅取餐。',T33:'点击煲汤锅，将菌菇羹取到临时置物台。',T34:'把临时置物台的菌菇羹拖给外婆。'};
function workshop(s,ui){
 const w=currentWorld(s),m=w.machines,r=W.rects;let out=background();
 out+=prop('board','砧板：放入鲜茎',r.board,target('wash'));
 out+=prop('knife','菜刀：开始切段',r.knife,`data-c="WS_START" data-a="${attr({machine:'wash'})}" data-cutting="${m.wash.status==='processing'}"`,m.wash.status==='processing'?'切段中':m.wash.status==='loaded'?'点击切段':'');
 out+=prop('blender','制浆机：放入切段鲜茎或点击开始',r.blender,`${target('pulp')} data-c="UI_BLENDER"`,m.pulp.status==='loaded'?'开始制浆':m.pulp.status==='processing'?'<span data-job="pulp"></span>':'制浆机',m.pulp.status==='processing'?'blender':'');
 out+=prop('steamer','白色蒸笼：米糕用',r.steamer,`${target('steamer')} data-c="WS_COLLECT" data-a="${attr({machine:'steamer'})}"`,m.steamer.status==='processing'?'<span data-job="steamer"></span>':m.steamer.food?'点击取米糕':'蒸笼（米糕）',m.steamer.status==='processing'?'steamer':'');
 out+=prop('pot','煲汤锅：放入基底和菌菇原料',r.pot,`${target('pot')} data-c="WS_COLLECT" data-a="${attr({machine:'heater'})}"`,m.heater.status==='processing'?'<span data-job="heater"></span>':m.heater.food?'点击取羹':'煲汤锅',m.heater.status==='processing'?'pot':'');
 out+=prop('bowl','调制碗：米糕配料',r.bowl,`${target('bowl')} ${allIngredients(m.B)?drag({kind:'item',item:'bowl'}):''}`,`调制碗 ${Object.values(m.B.ingredients).reduce((a,b)=>a+b,0)}/3`);
 out+=`<div class="mix-summary" style="left:786px;top:267px">${Object.entries(m.B.ingredients).map(([k,n])=>`${NAMES[k]}${n}`).join('＋')}${m.B.status==='mixing'?b('撤回配料','WS_CLEAR',{machine:'B'}):''}</div>`;
 if(m.heater.status==='mixing')out+=`<div class="mix-summary" style="left:658px;top:270px">${Object.entries(m.heater.ingredients).map(([k,n])=>`${NAMES[k]}${n}`).join('＋')}${b('撤回','WS_CLEAR',{machine:'heater'})}</div>`;
 out+=`<div class="tray-art equipment" tabindex="0" role="group" aria-label="临时置物台" style="${rect(r.tray)}">${icon('tray')}<span class="prop-name" aria-hidden="true">临时置物台</span></div><div class="tray-label" aria-label="临时置物台容量">${w.tray.length+(m.A.food?1:0)}/${capacity(s)}</div>`;
 const cupBox=[r.tray[0]+25+(!m.A.food?w.tray.length*73:0),r.tray[1]+8,43,61];
 if(!m.A.food&&w.tray.length<capacity(s))out+=prop('glass','玻璃杯：加入基底即成清饮',cupBox,target('glass'),'玻璃杯');
 if(m.A.food)out+=prop('drink',RECIPES[m.A.food.recipe].name,cupBox,`${target('glass')} data-ready="true" ${drag({kind:'food',id:m.A.food.id})}`,`${RECIPES[m.A.food.recipe].name}${m.A.editable&&m.A.food.recipe==='plain'?' · 可加糖':''}`);
 w.tray.forEach((f,i)=>out+=prop(f.recipe==='cake'?'cake':f.recipe==='soup'?'soup':'drink',RECIPES[f.recipe].name,[r.tray[0]+23+(i+(m.A.food?1:0))*73,r.tray[1]+13,66,51],drag({kind:'food',id:f.id}),RECIPES[f.recipe].name));
 if(['loaded','processing'].includes(m.wash.status))out+=`<div class="board-stems ${m.wash.status==='processing'?'chopping':''}" data-key="board-stems" role="img" aria-label="砧板上的铁皮石斛鲜茎" style="left:80px;top:268px;width:92px;height:55px">${assetIcon('prop.freshSample')}${m.wash.job?'<span class="cut-time" data-job="wash"></span>':''}</div>`;
 if(m.wash.status==='processed')out+=prop('processed','切段鲜茎：拖入制浆机',[214,336,69,48],drag({kind:'item',item:'processed'})+' data-ready="true"','已切好 · 拖入制浆机');
 const slots={stem:[292,333,63,47],base:r.base,flour:r.flour,broth:r.broth,syrup:r.syrup};
 for(const k of Object.keys(slots))if(w.counter[k]>0)out+=prop(k,`${NAMES[k]}，桌面${w.counter[k]}份`,slots[k],drag({kind:'item',item:k}),`${NAMES[k]} ×${w.counter[k]}`);
 if(['stem','syrup','flour','broth'].some(k=>w.counter[k]>0))out+=`<button class="return-stock" ${target('return')} data-c="UI_RETURN" aria-label="选中桌面原料后点此退回库存">退回库存</button>`;
 if(s.stage==='BUSINESS'){
  out+=`<div class="orders">${s.active.map(id=>{const o=s.orders.find(x=>x.id===id);return `<button class="order" ${target('order:'+id)} data-c="UI_ORDER" data-a="${attr({orderId:id})}" aria-label="${o.customer}订单，${RECIPES[o.recipe].name}"><strong>${o.customer} · ${RECIPES[o.recipe].name}</strong><span>${id} · <i data-patience="${id}"></i></span><progress data-pressure="${id}" max="${DAY_CONFIG[s.day].patience}" value="${o.patience}"></progress></button>`;}).join('')||'<div class="empty-orders">等待顾客到来</div>'}</div>`;
  out+=`<div class="queue">候客 ${s.queue.length}人 · 已到 ${s.arrivalIndex}/${s.orders.length}</div>`;
 }else out+=`<button class="teacher${guide('teacher')}" ${target('teacher')} data-c="UI_TEACHER">外婆教学交付位<br>拖入成品或选中后点此</button>`;
 out+=`<div class="task-strip">${esc(s.stage==='TUTORIAL'?hints[s.node]||'按照画内提示完成教学。':'拖拽或点击原料与器具制作。钱币按钮可采购、取料及查看收入。')}${s.node==='T17'?b('结束教学','FINISH_TUTORIAL'):''}</div>`;
 return out;
}
function frame(title,body,actions='',cls='',scrollKey=title){return `<section class="sheet ${cls}" data-key="sheet:${esc(title)}" aria-label="${esc(title)}"><div class="sheet-art">${cardSprite()}</div><h2>${esc(title)}</h2><div class="sheet-body" data-scroll-key="${esc(scrollKey)}">${body}</div><div class="sheet-actions">${actions}</div></section>`;}
function cardSprite(){const a=SB.assets['ui.infoCard'],l=SB.scenes.flatMap(s=>s.layers).find(l=>l.assetId==='ui.infoCard'),[x,y,r,b]=l.crop,w=r-x,h=b-y;return `<span class="sprite"><img src="${a.src}" alt="" draggable="false" style="width:${a.size[0]/w*100}%;height:${a.size[1]/h*100}%;left:${-x/w*100}%;top:${-y/h*100}%"></span>`;}
function income(s){return `<p>现金 <strong>${s.cash}</strong>斛币</p><p>今日：晨间${s.ledger.morningCash} − 采购${s.ledger.purchase} ＋ 销售${s.ledger.sales}</p><p>当日耗材费在关店时结算（最多8斛币）。</p>${Object.values(s.settlements).map(r=>`<p>第${r.day}天：收入${r.sales} / 采购${r.purchase} / 耗材${r.fee} / 完成${r.completed}/${r.total}</p>`).join('')}`;}
function stockSheet(s,ui,prep=false){
 const w=currentWorld(s),tab=ui.tab||'buy',canTake=['BUSINESS','TUTORIAL'].includes(s.stage),canBuy=['PREP','BUSINESS'].includes(s.stage),gap=shortage(s);let body=`<nav>${b('采购','UI_TAB',{tab:'buy'},false,tab==='buy'?'selected':'')}${b('库存','UI_TAB',{tab:'stock'},false,tab==='stock'?'selected':'')}${b('收入','UI_TAB',{tab:'income'},false,tab==='income'?'selected':'')}</nav>`;
 if(tab==='income')body+=income(s);
 else{
  body+=`<p class="compact">现金 ${s.cash}斛币 · ${canTake?'点击取一份；也可直接拖到器具。':'补齐今日资源后开门。'}</p>`;
  const keys=tab==='stock'?['stem','syrup','flour','broth']:Object.keys(MATERIALS);
  body+=keys.map(k=>{const n=k==='base'?w.base:w.inventory[k],qty=s.cart[k]||0;return `<div class="stock-row"><button class="stock-icon${guide('stock:'+k)}" aria-label="取出一份${NAMES[k]}" ${canTake&&n>0?drag({kind:'stock',item:k}):''} data-c="UI_TAKE" data-a="${attr({material:k})}" ${!canTake||n<1?'disabled':''}>${guidedIcon(k,'stock:'+k)}</button><div><strong>${NAMES[k]}</strong><small>库存${n} · 桌面${w.counter?.[k]||0}${k!=='base'?' · '+MATERIALS[k].price+'斛币':''}</small></div>${tab==='buy'?`<div class="quantity">${b('−','RT_CART',{material:k,quantity:Math.max(0,qty-1)},qty===0||!canBuy)}<output>${qty}</output>${b('＋','RT_CART',{material:k,quantity:qty+1},!canBuy)}</div>`:''}</div>`;}).join('');
  if(tab==='buy')body+=`<p class="compact">合计 ${cost(s.cart)} · 采购后余额 ${s.cash-cost(s.cart)}</p><div class="buttons">${b('按缺口加入','RT_SUGGEST',{},!canBuy)}${b('确认采购','RT_BUY',{},!cost(s.cart)||cost(s.cart)>s.cash||!canBuy)}${cost(gap)>s.cash?b('外婆周转箱','RT_AID',{},s.ledger.aidUsed||!canBuy):''}</div><p class="compact">缺口：${Object.entries(gap).map(([k,n])=>`${NAMES[k]}${n}`).join(' / ')}</p>`;
 }
 return frame(prep?'今日采购备货':'采购 · 库存 · 收入',body,prep?b('准备开门','RT_OPEN',{},cost(gap)>0):b('返回工作台','UI_CLOSE'),prep?'prep-sheet':'stock-sheet',`${s.node}:${prep?'prep':'stock'}:${tab}`);
}
const displayRects=[[516,326,86,38],[655,338,86,38],[805,338,86,38],[500,292,96,44],[650,292,96,44],[800,292,96,44]];
export const DISPLAY_RECTS=displayRects;
function assetIcon(id){const a=SB.assets[id];return `<span class="asset-icon"><img src="${a.src}" alt="" draggable="false"></span>`;}
function displayIcon(i){return i<3?`<span class="display-food" style="display:block;width:${i===0?34:80}%;height:100%;margin:auto">${icon(['drink','cake','soup'][i])}</span>`:`<span class="display-card"><strong>${STALL[i]}</strong><small>卡片素材占位</small></span>`;}
function stallDisplay(s,interactive=false){
 const placed=s.stall?.layout||[];
 let html=`<div class="market-display" data-key="market-display" aria-label="摊桌展示">${STALL.map((n,i)=>{
  if(!interactive&&placed[i]!==i)return '';
  const content=placed[i]===i?displayIcon(i):`<span class="slot-label">${n}</span>`;
  return interactive?`<button class="market-slot ${placed[i]===i?'filled':''}" style="${rect(displayRects[i])}" ${target('display:'+i)} ${placed[i]===i?drag({kind:'display',item:i}):''} data-c="STALL_PLACE" data-a="${attr({slot:i})}" aria-label="${n}展示位${placed[i]===i?'，已放置，可拖回物品栏':''}">${content}</button>`:`<div class="market-slot filled static" style="${rect(displayRects[i])}">${content}</div>`;
 }).join('')}</div>`;
 if(interactive)html+=`<section class="display-palette" aria-label="待摆展示物" ${target('display:return')}><p>待摆展示物 · 拖回此处可撤回</p><div>${STALL.map((n,i)=>`<button data-c="STALL_SELECT" data-a="${attr({item:i})}" ${drag({kind:'display',item:i})} aria-label="选择${n}" ${placed[i]===i?'disabled':''} class="${s.selection?.id===i?'selected':''}">${displayIcon(i)}<span>${n}</span></button>`).join('')}</div></section><div class="task-strip">把三款食品与三张卡片放到摊桌对应位置。${b('确认摊位','STALL_CONFIRM',{},!placed.every((v,i)=>v===i))}</div>`;
 return html;
}
function phasePanel(s){
 if(s.stage==='SETTLE'){const r=s.settlements[s.day];return frame('今日账本',`<h3>完成 ${r.completed}/${r.total} 单</h3><p>晨间${r.morningCash} − 采购${r.purchase} ＋ 销售${r.sales} − 耗材${r.fee} ＝ 现金${r.cash}</p><p>库存：${Object.entries(r.inventory).map(([k,n])=>`${NAMES[k]}${n}`).join(' / ')}</p><p>公共基底日终清空：${r.loss.base}份</p><p>此页只展示账目，不重复收支。</p>`,b('收好账本','SETTLE_CONFIRM'));}
 if(s.stage==='CARD'){
  const c=CARDS[s.cardWork.type],cw=s.cardWork;
  const options=c.items.map((t,i)=>`<button class="card-option ${cw.chosen===i?'selected':''}" data-c="CARD_SELECT" data-a="${attr({index:i})}" ${c.slots?drag({kind:'card',index:i}):''} aria-pressed="${cw.chosen===i}">${esc(t)}</button>`).join('');
  const slots=c.slots?`<div class="matching-targets">${c.slots.map((t,i)=>`<button class="matching-slot" ${target('card:'+i)} data-c="CARD_PLACE" data-a="${attr({slot:i})}" aria-label="${esc(t)}：${esc(c.items[cw.slots[i]]||'空位')}"><strong>${esc(t)}</strong><span>${esc(c.items[cw.slots[i]]||'拖到这里，或选中后点击')}</span></button>`).join('')}</div>`:'';
  return frame('整理来历卡 · '+c.name,`<p class="matching-instruction">${c.slots?'把上方条目拖到下方对应位置，也可点击选择和放置。':'选择合适的介绍。'}</p><div class="card-options">${options}</div>${slots}`,b('检查卡片','CARD_CHECK'),`matching-sheet matching-${cw.type}`);
 }
 if(s.stage==='SAMPLES')return frame('鲜条与枫斗',`<div class="sample-pair">${[['fresh','freshSample','鲜条','对照茎段形态。'],['fengdou','fengdouSample','枫斗','对照加工后的卷曲形态。']].map(([key,art,name,desc])=>`<button class="sample-item ${s.samplesSeen.includes(key)?'seen':''}" data-c="VIEW_SAMPLE" data-a="${attr({sample:key})}">${assetIcon('prop.'+art)}<strong>${name}</strong><span>${desc}</span><small>${s.samplesSeen.includes(key)?'已查看':'点击查看'}</small></button>`).join('')}</div>`,b('开始配对','BEGIN_PAIR',{},s.samplesSeen.length!==2),'sample-sheet');
 if(s.stage==='UPGRADE')return frame('设备改进',`<p>每晚最多一项，也可以直接进入次日。</p>${Object.entries(UPGRADES).map(([k,u])=>`<div class="upgrade-row"><strong>${u.name} · ${u.price}斛币</strong><p>${u.effect}</p>${b(s.upgrades.includes(k)?'已购买':'购买','BUY_UPGRADE',{upgrade:k},s.upgrades.includes(k)||!!s.eveningBought[s.day]||s.cash<u.price||k==='steam'&&!s.unlocked.includes('cake'))}</div>`).join('')}`,b('进入次日','NEXT_DAY'));
 if(s.stage==='STALL')return stallDisplay(s,true);
 if(s.stage==='RESULT')return `<section class="market-result" aria-label="小集纪念"><h2>小集纪念</h2><h3>${rating(totalCompleted(s))}</h3><p>完成 ${totalCompleted(s)}/21单<br>现金 ${s.cash}斛币</p><p>三张来历卡已收录。</p><div>${[1,2,3].map(day=>b('练习第'+day+'天','UI_PRACTICE',{day})).join('')}</div><div>${b('保存纪念图','UI_PNG')}${b('返回标题','UI_TITLE')}</div></section>`;
 return '';
}
function recipes(s){return `<p>鲜茎1 → 砧板切段2秒 → 制浆${s?.durations.pulp||6}秒 → 公共基底2。</p><p>无糖清饮：基底1，入杯即完成；取杯前可加糖浆1变微甜。</p><p>米糕：基底1＋米粉1＋糖浆1，调制碗配齐后拖到白色蒸笼，蒸${s?.durations.cake||16}秒。</p><p>菌菇羹：基底1＋菌菇原料1，放入深色锅自动煮12秒。</p><p>点击蒸笼或锅取成品；拖入订单卡交付。托盘满时成品留在设备。</p>`;}
function soundSettings(ui){
 const a=audioSettings(ui.audio);
 return `<fieldset class="audio-settings"><legend>声音</legend>${[['music','音乐'],['ambient','环境声'],['sfx','音效']].map(([key,label])=>`<div class="audio-row"><label for="audio-${key}">${label}</label><input data-key="audio-volume:${key}" id="audio-${key}" type="range" min="0" max="100" step="5" value="${Math.round(a[key]*100)}" data-audio-volume="${key}" aria-label="${label}音量"><output for="audio-${key}" data-audio-output="${key}">${Math.round(a[key]*100)}%</output></div>`).join('')}<button data-c="UI_AUDIO_MUTE" aria-pressed="${a.muted}">${a.muted?'开启声音':'全部静音'}</button>${b('试听音效','UI_AUDIO_TEST')}<p class="audio-status" data-audio-status>${esc(ui.audioStatus||'点击游戏后开启声音')}</p></fieldset>`;
}
function overlay(s,ui){
 if(ui.dialog?.kind==='stock')return `<div class="modal-shade" data-key="modal-shade" data-modal><div class="dialog-anchor" role="dialog" aria-modal="true" aria-label="采购库存">${stockSheet(s,ui)}</div></div>`;
 let kind=ui.dialog?.kind||s?.modal?.kind;if(!kind)return '';let title='',body='',actions=b('返回','UI_CLOSE');
 switch(kind){
 case 'settings':title='设置';body=`<p>营业和制作采用实时计时；顾客点单、采购取料和其他操作面板打开时继续计时。点击暂停或切到后台时停止计时。</p>${soundSettings(ui)}${b('标准字号','UI_FONT',{large:false})}${b('大字号','UI_FONT',{large:true})}<hr>${b('操作说明','UI_OPEN',{kind:'help'})}${b('隔离试玩与调试','UI_OPEN',{kind:'debug'})}${s?.stage==='TUTORIAL'?b('重做本次教学','RESTART_TUTORIAL'):''}${s&&['PREP','BUSINESS'].includes(s.stage)?b('重开当天…','UI_RESTART'):''}${s?b('导出当前状态','UI_EXPORT'):''}`;actions+=b('返回标题','UI_TITLE');break;
 case 'debug':title='隔离试玩';body=`<p>以下试玩不覆盖主线存档。</p>${b(ui.effects===false?'开启动作反馈':'关闭动作反馈','UI_EFFECTS')}${['opening','rain','day1','day2','day3','settle','card-origin','card-process','card-food','samples','chen','lan','market','stall','ending','result'].map(target=>b(({opening:'从开头',rain:'第二天雨天开场',day1:'第一天',day2:'第二天',day3:'第三天',settle:'日终账本','card-origin':'原料来处卡','card-process':'加工去向卡','card-food':'当代小食卡',samples:'鲜条与枫斗',chen:'陈叔对白',lan:'阿岚对白',market:'第四天布摊对白',stall:'小集摆摊',ending:'集市访客对白',result:'结果页'})[target],'UI_PRESET',{target})).join('')}${s?.session!=='main'&&s?`<details><summary>只读状态</summary><pre>${esc(JSON.stringify(s,null,2))}</pre></details>`:''}`;break;
 case 'help':title='操作与食谱';body=recipes(s)+`<p>点击钱币打开采购清单。点击原料图标取出一份，或直接拖到器具；取出时扣库存。桌面原料可拖回“退回库存”。</p><p>点击原料再点击目标也可投料。对白结束后点击画面回到工作台。</p>`;break;
 case 'pause':title='已暂停';body='<p>制作、营业倒计时、顾客到达与耐心均已暂停。</p>';actions=b('继续游戏','UI_CLOSE')+b('返回初始界面','UI_TITLE');break;
 case 'order':{const o=s.orders.find(o=>o.id===ui.dialog.orderId);title=o.customer+'的订单';body=`<p>${esc(o.quote)}</p><h3>${RECIPES[o.recipe].name}</h3><p>把对应成品拖到这张订单卡，或选中成品再点击卡片。</p>`;break;}
 case 'resume':title='游戏存档';body='<p>系统检测您已有游戏存档，是否继续。</p>';actions=b('继续游戏','UI_CONTINUE')+b('开始新游戏','UI_NEW');break;
 case 'new':title='覆盖存档确认';body='<p>开始新游戏后，旧存档及其可恢复备份将被覆盖，不再保留，无法恢复。是否确认开始新游戏？</p>';actions=b('取消','UI_CLOSE')+b('确认覆盖并开始','UI_NEW_CONFIRM');break;
 case 'recover':title='存档读取异常';body='<p>现有存档无法读取，原始数据尚未改动。可以恢复备份、导出原始数据，或选择开始新游戏。</p>';actions=b('返回','UI_CLOSE')+b('恢复备份','UI_RESTORE_BACKUP')+b('导出原始存档','UI_RAW_SAVE')+b('开始新游戏','UI_NEW');break;
 case 'souvenir':title='小集纪念图';body=`<img class="souvenir" src="${ui.dialog.url}" alt="小集纪念图"><a download="石斛小铺_纪念图.png" href="${ui.dialog.url}">下载PNG</a>`;break;
 case 'discard':title='丢弃成品';body='<p>确认丢弃选中的成品？此操作会释放位置，不返还原料或现金。</p>';actions=b('保留','CANCEL_MODAL')+b('确认丢弃','CONFIRM_MODAL');break;
 case 'lessonRecipe':title='新食谱';body=recipes(s);actions=b('确认食谱，开始教学','CONFIRM_MODAL');break;
 default:title='确认';body=`<p>${kind==='exit'?'返回标题？主线将按检查点保存。':kind==='restart'?'重开当天？本次营业收入和采购将回滚。':'是否确认此操作？'}</p>`;actions=b('取消','CANCEL_MODAL')+b('确认','CONFIRM_MODAL');
 }
 return `<div class="modal-shade" data-key="modal-shade" data-modal><div class="dialog-anchor" role="dialog" aria-modal="true" aria-label="${title}">${frame(title,body,actions,'modal-sheet'+(kind==='pause'?' pause-sheet':'')+(kind==='souvenir'?' souvenir-sheet':''))}</div></div>`;
}
export function render(s,ui){
 activeGuide=new Set(tutorialGuide(s,ui));activeProgress=ui.title?0:dayProgress(s);activeRain=!ui.title&&rainyDay(s);activeLight=lightLevels(activeProgress);
 let body='';if(ui.title||!s){body=speechScene(null,{title:true})+`<h1 class="visually-hidden">石斛小铺</h1><img class="title-logo" src="./assets/storyboard/title-logo.png" alt="石斛小铺" draggable="false"><button class="title-entry" data-c="UI_ENTER" aria-label="点击屏幕以继续"><span class="entry-prompt">点击屏幕以继续</span></button>`;}
 else if(s.intros?.length){const o=s.orders.find(o=>o.id===s.intros[0]);body=speechScene(s,{intro:o});}
 else if(['TUTORIAL','BUSINESS'].includes(s.stage))body=workshop(s,ui);
 else if(s.stage==='STORY')body=speechScene(s)+b('跳过剧情','RT_SKIP_STORY',{},false,'skip');
 else if(s.stage==='PREP')body=speechScene(s)+stockSheet(s,ui,true);
 else body=speechScene(s)+phasePanel(s);
 const shown=!ui.title&&s;return `<main class="game-viewport" data-key="game-viewport" data-stage="${shown?s.stage:'TITLE'}" data-node="${shown?s.node:'TITLE'}"><div class="stage" data-key="stage" data-effects="${ui.effects===false?'off':'on'}" data-paused="${!!s?.paused||!!ui.backgroundPaused||ui.dialog?.kind==='pause'||s?.modal?.kind==='pause'}" aria-label="石斛小铺游戏画面"><div class="stage-content" data-key="stage-content" data-run-key="${s?.id||'title'}" data-mode="${ui.title?'title':s?.intros?.length?'intro':['TUTORIAL','BUSINESS'].includes(s?.stage)?'workshop':s?.stage==='STORY'?'story':s?.stage}" data-daylight="${ui.title?0:dayProgress(s)}">${body}</div>${hud(shown?s:null)}${ui.selected?`<div class="selection-bar">已选择：${esc(ui.selected.kind==='food'?'成品':NAMES[ui.selected.item]||ui.selected.item)} ${b('取消选择','UI_CANCEL')}${ui.selected.kind==='food'&&s?.stage==='BUSINESS'?b('丢弃成品…','SHOW_MODAL',{kind:'discard',foodId:ui.selected.id}):''}</div>`:''}<div data-key="feedback" class="feedback ${ui.error?'error':''}" role="status" aria-live="polite">${esc(usefulFeedback(ui.feedback))}</div>${overlay(s,ui)}</div></main>`;
}
export function patchTime(root,s){if(!s)return;const levels=lightLevels(dayProgress(s)),content=root.querySelector('.stage-content');if(content){content.dataset.daylight=dayProgress(s);for(const el of content.querySelectorAll('[data-lighting-layer]'))el.style.opacity=levels[el.dataset.lightingLayer];}if(!['TUTORIAL','BUSINESS'].includes(s.stage))return;const w=currentWorld(s);const clock=root.querySelector('[data-clock]');if(clock)clock.textContent=`剩余 ${Math.ceil(Math.max(0,DAY_CONFIG[s.day].duration-s.clock.elapsed))}秒`;
 for(const el of root.querySelectorAll('[data-job]')){const m=w.machines[el.dataset.job];if(m?.job)el.textContent=`${Math.ceil(Math.max(0,m.job.end-s.clock.time))}秒`;}
 for(const id of s.active){const o=s.orders.find(o=>o.id===id),el=root.querySelector(`[data-patience="${id}"]`),p=root.querySelector(`[data-pressure="${id}"]`);if(el)el.textContent=`耐心${Math.ceil(o.patience)}秒`;if(p)p.value=o.patience;}}
