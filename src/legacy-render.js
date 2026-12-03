import {MATERIALS,NAMES,RECIPES,EQUIPMENT,UPGRADES,DAY_CONFIG,CARDS,STALL,cost,rating} from './data.js';
import {NODE_METADATA} from './nodes.js';
import {ASSETS} from './assets.js';
import {STORIES,TUTORIAL_TEXT,TUTORIAL_TASK,storyLines,splitSentences,PREP_INTRO} from './story.js';
import {currentWorld,totalCompleted,capacity} from './state.js';
import {shortage,foods,allIngredients} from './engine.js';
import {renderGameScene,tutorialSpeech,cardSceneSpeech,framedPanel} from './scenes/game-scenes.js';
let revision=0;
export const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const b=(label,c,a={},disabled=false,cls='')=>`<button class="${cls}" data-c="${c}" data-a="${esc(JSON.stringify(a))}" data-rev="${revision}" ${disabled?'disabled':''}>${esc(label)}</button>`;
export function asset(id,cls=''){const a=ASSETS[id];return a?`<div class="placeholder ${cls}" data-asset-id="${id}">${a.src?`<img src="${esc(a.src)}" alt="${esc(a.label.replace('占位',''))}">`:esc(a.label)}</div>`:'';}
const panel=(title,body)=>`<section class="panel"><h2>${esc(title)}</h2>${body}</section>`;
const materialText=inv=>Object.entries(inv).map(([k,n])=>`${NAMES[k]} ${n}`).join(' / ');
const disabledWhy=(why)=>`<p class="muted small">${esc(why)}</p>`;
const sessionName={main:'主线',practice:'练习（隔离）',demo:'课堂演示（隔离）',debug:'开发调试（隔离）'};
function titlePage(ui){
 const save=ui.saveInfo;
 return `<section class="title art-title"><h2>石斛小铺</h2>${renderGameScene(null,{title:true})}<p>陪外婆试营业三天，学做三款小食，整理三张来历卡，再去第四天上午的山下小集。</p><div class="toolbar">${b('新游戏','APP_NEW',{},false,'primary')}${b('继续游戏','APP_CONTINUE',{},save.status!=='valid')}${b('设置','APP_INFO',{kind:'settings'})}${b('课堂演示','APP_PRESET',{target:'day3',session:'demo'})}</div>${save.status==='valid'?`<p>存档：第${save.state.day}天 / ${esc(save.state.node)}。${save.interrupted?'继续将从当天早晨重新开始。':''}</p>`:save.status==='invalid'?`<div class="notice">存档损坏或版本不兼容：${esc(save.message)}。原始数据已保留。${b('重新读取','APP_REFRESH_SAVE')}${b('恢复有效备份','APP_RESTORE_BACKUP')}${b('导出原始存档','APP_EXPORT_RAW')}</div>`:'<p class="muted">尚无主线进度。</p>'}<p class="small">角色、小集和供货关系为剧情设定；食谱和秒数仅作游戏单位。</p></section>`;
}
function story(s){
 const step=storyLines(s)[s.line],node=STORIES[s.node];
 const actions=b(step.label||'继续',step.action||'NEXT',{},false,'primary')+(['D20','D30'].includes(s.node)&&s.tutorialDone[s.day]?b('跳过已完成的当日教学','SKIP_TUTORIAL'):'');
 return `<section><h2>${esc(node.title)}</h2>${renderGameScene(s,{speech:step,actionHtml:actions})}<p class="muted small">${s.line+1} / ${storyLines(s).length} 句</p></section>`;
}
function recipes(s){return `<p>杯、碗、碟和模具自动提供。公共基底独立计数。成品需符合清饮甜度。</p><table><thead><tr><th>食谱</th><th>原料</th><th>阶段 / 原时长</th><th>售价</th></tr></thead><tbody>${Object.entries(RECIPES).map(([k,r])=>`<tr><td>${esc(r.name)}${s.unlocked.includes(k)?'':'（正式尚未解锁）'}</td><td>${Object.entries(r.ingredients).map(([m,n])=>`${NAMES[m]}${n}`).join('＋')}</td><td>${r.kind==='drink'?'调配2秒':r.kind==='cake'?`蒸制${s.durations.cake}秒＋脱模2秒`:'加热12秒＋盛碗2秒'}</td><td>${r.price}</td></tr>`).join('')}</tbody></table><p>鲜茎1 → 洗切2秒 → 制浆${s.durations.pulp}秒 → 公共基底2。</p><p class="notice">手动模式下不产生真实等待时间。开始任务后，需要点击完成当前步骤。</p>`;}
function purchase(s,restock=false){
 const gap=shortage(s),bill=cost(s.cart),auto=!restock||s.modal.autoAllowed;
 return `${!restock?`<p>系统：${PREP_INTRO[s.day]}</p>`:''}<p>正式库存：${materialText(s.world.inventory)}；现金 ${s.cash}。</p>${restock?`<div class="notice">补货中已暂停。自动补缺前，请确认撤回所有未开工调配；不撤回时可手动填写购物车。${b('确认撤回全部未开工配料','RETURN_MIXES',{},auto)}</div>`:''}<p>完整订单资源缺口：${materialText(gap)}（${cost(gap)}斛币）${auto?'':'；撤回后重新计算'}</p><div class="mobile-scroll"><table><thead><tr><th>原料</th><th>单价</th><th>库存</th><th>购物车数量</th><th>小计</th></tr></thead><tbody>${Object.entries(MATERIALS).map(([k,m])=>`<tr><td>${m.name}</td><td>${m.price}</td><td>${s.world.inventory[k]}</td><td><label class="small">${m.name}采购数量 <input aria-label="${m.name}采购数量" type="number" inputmode="numeric" min="0" max="100000" step="1" value="${s.cart[k]}" data-cart="${k}" data-rev="${revision}"></label></td><td>${s.cart[k]*m.price}</td></tr>`).join('')}</tbody></table></div><p>购物车合计 <strong>${bill}</strong>，确认后余额 ${s.cash-bill}。加入购物车不扣钱。</p><div class="toolbar">${b('按缺口加入购物车','SUGGEST',{},!auto)}${b('确认采购','BUY',{},bill===0||bill>s.cash,'primary')}${!restock?b('取消采购','CANCEL_CART'):''}${cost(gap)>s.cash&&cost(gap)>0?b(s.ledger.aidUsed?'今日援助已领取':'领取外婆周转箱','AID',{},s.ledger.aidUsed||!auto):''}</div>${bill>s.cash?disabledWhy(`余额不足，还差${bill-s.cash}斛币；可调整数量，或符合条件时领取援助。`):''}${!restock?`<hr><div class="toolbar">${b('查看食谱','SHOW_MODAL',{kind:'recipes'})}${b('准备开门','PREPARE_OPEN',{},cost(gap)>0,'primary')}</div>${cost(gap)>0?disabledWhy('须补齐当天全部固定订单的资源，才能开门；备货阶段不能加工。'):disabledWhy('资源齐备。只有点击开门后才能开始制作。')}`:''}`;
}
const canTeach=(s,nodes)=>s.stage!=='TUTORIAL'||nodes.includes(s.node);
function inventory(s){
 const w=currentWorld(s),allowed=s.stage==='TUTORIAL'?({T11:['stem'],T14:['base','syrup'],T21:['base','flour','syrup'],T31:['base','broth']}[s.node]||[]):['stem','base','syrup','flour','broth'];
 return `<section class="panel"><h3>${s.stage==='TUTORIAL'?'独立教学原料':'原料库存与公共基底'}</h3><div class="inventory">${['stem','base','syrup','flour','broth'].map(k=>b(`${NAMES[k]} × ${k==='base'?w.base:w.inventory[k]}`,'SELECT',{kind:'material',id:k},!allowed.includes(k)||(k==='base'?w.base:w.inventory[k])<1,s.selection?.kind==='material'&&s.selection.id===k?'selected':'')).join('')}</div><p class="small muted">选中不扣料；成功放入目标时才扣一次。基底不占托盘。</p></section>`;
}
const STATUS={idle:'空闲',loaded:'已投料，未开工',mixing:'未开工调配',processing:'制作中，等待手动完成',processed:'处理后鲜茎待取',ready:'最终成品待取','await-unmold':'蒸制已完成，待脱模','await-bowl':'加热已完成，待盛碗'};
function equipment(s,key){
 const w=currentWorld(s),m=w.machines[key],t=s.stage==='TUTORIAL';
 const unlocked=key==='steamer'?s.unlocked.includes('cake')||t&&s.day===2:key==='heater'?s.unlocked.includes('soup')||t&&s.day===3:true;
 let body=`<div class="status">${STATUS[m.status]}</div>`;
 if(!unlocked)return `<section class="panel equipment"><h3>${EQUIPMENT[key]}</h3><p>尚未解锁</p></section>`;
 if(m.recipe)body+=`<p>目标：${RECIPES[m.recipe].name}</p>`;
 if(Object.keys(m.ingredients).length)body+=`<p>已投入：${materialText(m.ingredients)}</p>`;
 if(m.status==='idle'&&['A','B'].includes(key)){
  body+=`<p class="small">先选择食谱与清饮甜度</p><div class="toolbar">${Object.entries(RECIPES).map(([r,data])=>{
   const enable=t?canTeach(s,['T13','T14','T21','T31'])&&r===(s.day===1?'sweet':s.day===2?'cake':'soup')&&(s.day!==1||key==='A'):s.unlocked.includes(r);
   return b(data.name,'CONFIG_RECIPE',{machine:key,recipe:r},!enable);
  }).join('')}</div>`;
 }
 if(s.selection&&['material','processed','mixture'].includes(s.selection.kind)){
  const sel=s.selection;let valid=false;
  if(sel.kind==='material')valid=key==='wash'?sel.id==='stem'&&m.status==='idle':['A','B'].includes(key)&&m.status==='mixing'&&(RECIPES[m.recipe].ingredients[sel.id]||0)>(m.ingredients[sel.id]||0);
  if(sel.kind==='processed')valid=key==='pulp'&&m.status==='idle';
  if(sel.kind==='mixture')valid=key===(w.machines[sel.source].recipe==='cake'?'steamer':'heater')&&m.status==='idle';
  // Busy targets remain visibly explained; invalid attempts are also rejected by engine.
  if(valid)body+=b('放入选中物','PUT',{target:key},false,'primary');
  else if(sel.kind==='mixture'&&['steamer','heater'].includes(key)&&m.status!=='idle')body+='<p class="muted small">目标设备忙，配料保留在原调配区。</p>';
 }
 if(m.status==='loaded')body+=b(key==='wash'?'开始洗切':'开始制浆','START',{machine:key},false,'primary');
 if(m.status==='mixing'){
  const canWithdraw=canTeach(s,['T14','T21','T31']);
  if(canWithdraw){body+=Object.entries(m.ingredients).map(([k])=>b(`撤回${NAMES[k]}`,'WITHDRAW',{machine:key,material:k})).join('');body+=b('清空并返还','CLEAR',{machine:key});}
  if(allIngredients(m))body+=RECIPES[m.recipe].kind==='drink'?b('调配完成（开始）','START',{machine:key},!canTeach(s,['T15']),'primary'):b('送入设备（选择整份配料）','SELECT_MIXTURE',{machine:key},!canTeach(s,['T22','T32']),'primary');
  else body+=disabledWhy('材料未齐，不能开工。');
 }
 if(m.status==='processing')body+=`<p class="small">任务 ${esc(m.job.id.split(':').slice(-2).join(':'))} · 配置时长 ${m.job.duration}秒</p>${b('完成当前步骤','COMPLETE',{machine:key,taskId:m.job.id},false,'primary')}`;
 if(m.status==='processed')body+=b('选择处理后鲜茎','SELECT',{kind:'processed'},!canTeach(s,['T12']),s.selection?.kind==='processed'?'selected':'');
 if(m.status==='await-unmold')body+=b('开始脱模','START',{machine:key},false,'primary');
 if(m.status==='await-bowl')body+=b('开始盛碗','START',{machine:key},false,'primary');
 if(m.status==='ready')body+=`<p>${RECIPES[m.food.recipe].name} · 成品${esc(m.food.id.split(':').at(-1))}</p>${b('选择这份成品','SELECT',{kind:'food',id:m.food.id},!canTeach(s,['T16','T25','T34']),s.selection?.id===m.food.id?'selected':'')}`;
 if(!t&&['processed','ready','await-unmold','await-bowl'].includes(m.status))body+=b('丢弃产物…','SHOW_MODAL',{kind:'discard',machine:key},false,'danger');
 return `<section class="panel equipment" data-machine="${key}" data-status="${m.status}" data-recipe="${m.recipe||''}" data-ingredients="${esc(JSON.stringify(m.ingredients))}"><h3>${EQUIPMENT[key]}</h3>${body}</section>`;
}
function selection(s){
 const sel=s.selection;if(!sel)return '<p class="muted small">尚未选择物品。先点原料、整份配料或最终成品，再点目标。</p>';
 const text=sel.kind==='material'?NAMES[sel.id]:sel.kind==='processed'?'处理后鲜茎':sel.kind==='mixture'?`${EQUIPMENT[sel.source]}的整份配料`:sel.kind==='display'?STALL[sel.id]:'最终成品';
 return `<div class="selection">已选中：<strong>${esc(text)}</strong> ${b('取消选择','CANCEL_SELECTION')}</div>`;
}
function production(s){return `${inventory(s)}${selection(s)}<div class="grid">${Object.keys(EQUIPMENT).map(key=>equipment(s,key)).join('')}</div>`;}
function tutorial(s){
 const [who,text]=TUTORIAL_TEXT[s.node];
 const sentences=splitSentences(text),idx=s.tutorialSpeech||0;
 const scene=renderGameScene(s,{speech:tutorialSpeech(s)});
 if(idx<sentences.length-1)return `<h2>第${s.day}天免费教学</h2>${scene}${b('继续教学说明','TUTORIAL_NEXT',{},false,'primary')}<p>正式资源独立保留；先阅读当前说明。</p>`;
 return `<h2>第${s.day}天免费教学</h2>${scene}<p><strong>当前操作：</strong>${TUTORIAL_TASK[s.node]}</p><p class="small muted">画面中带文字的物件可点选；完整制作操作在下方。教学不消耗正式库存或现金。</p><details class="game-operating" open><summary>原料与设备操作</summary>${production(s)}<section class="panel"><h3>外婆的教学交付位</h3>${b('将选中成品交给外婆','DELIVER_TEACH',{},!['T16','T25','T34'].includes(s.node)||s.selection?.kind!=='food','primary')}${s.node==='T17'?`<p>无糖清饮：公共基底1；微甜清饮：公共基底1＋糖浆1。</p>${b('确认区别，结束教学','FINISH_TUTORIAL',{},idx<sentences.length-1,'primary')}`:''}</section></details><div class="toolbar">${b('重做教学','RESTART_TUTORIAL')}${b('暂停','SHOW_MODAL',{kind:'pause'})}</div>`;
}
function business(s){
 const config=DAY_CONFIG[s.day],active=s.active.map(id=>s.orders.find(o=>o.id===id)),queue=s.queue.map(id=>s.orders.find(o=>o.id===id));
 return `<h2>第${s.day}天试营业</h2><div class="toolbar">${b('下一位顾客','NEXT_CUSTOMER',{},s.arrivalIndex===s.orders.length,'primary')}${b('查看食谱','SHOW_MODAL',{kind:'recipes'})}${b('补货','SHOW_MODAL',{kind:'restock'})}${b('暂停','SHOW_MODAL',{kind:'pause'})}${b('重开当天…','SHOW_MODAL',{kind:'restart'})}${b('结束营业…','SHOW_MODAL',{kind:'close'},false,'danger')}</div><p class="small muted">已释放 ${s.arrivalIndex}/${s.orders.length} · 接待位 ${s.active.length}/${config.seats} · 原营业时长 ${config.duration}秒、耐心 ${config.patience}秒（当前不自动推进）</p>${s.arrivalIndex===s.orders.length?disabledWhy('全部固定订单均已释放，下一位顾客已禁用。'):''}${s.orders.every(o=>['completed','timeout'].includes(o.status))?'<div class="notice">所有订单已经终结，可以点击结束营业并确认。</div>':''}<div class="grid">${active.map(o=>`<section class="panel" data-order="${o.id}" data-recipe="${o.recipe}"><h3>${o.id} · ${o.customer}</h3><div class="order-portrait">${esc(o.customer)} · ${['陈叔','阿岚'].includes(o.customer)?'单人对白位置已接入；多人同时站位待确认':'立绘、站位与交付物摆放待确认'}</div><p><strong>${RECIPES[o.recipe].name}</strong></p><p>${esc(o.customer)}：“${esc(o.quote)}”</p>${b('查看订单','APP_INFO',{kind:'order',orderId:o.id})}${b('交付选中成品','DELIVER',{orderId:o.id},s.selection?.kind!=='food','primary')}${b('模拟此单超时','TIMEOUT',{orderId:o.id})}</section>`).join('')||'<p>暂无接待订单，点击下一位顾客。</p>'}</div><p>候客队列（先到先接待、队首不能入位时不越过）：${queue.map(o=>`${o.id} ${o.customer} ${RECIPES[o.recipe].name}`).join(' → ')||'空'}。候客尚未开始耐心。</p>${production(s)}<section class="panel"><h3>成品托盘 ${s.world.tray.length}/${capacity(s)}</h3>${b('把选中成品放入托盘','TRAY',{},s.selection?.kind!=='food'||s.world.tray.length>=capacity(s))}${s.world.tray.map(f=>`<div>${RECIPES[f.recipe].name} · ${esc(f.id.split(':').at(-1))} ${b('选择托盘成品','SELECT',{kind:'food',id:f.id},false,s.selection?.id===f.id?'selected':'')}${b('丢弃此成品…','SHOW_MODAL',{kind:'discard',foodId:f.id},false,'danger')}</div>`).join('')}${s.world.tray.length>=capacity(s)?disabledWhy('托盘满，来源位置的成品保持原状，仍可直接交付。'):''}</section><details><summary>查看全日固定订单表与终态</summary>${orderTable(s.orders)}</details>`;
}
function orderTable(orders){return `<table><thead><tr><th>订单</th><th>原到达秒数</th><th>角色</th><th>需求</th><th>状态</th></tr></thead><tbody>${orders.map(o=>`<tr><td>${o.id}</td><td>${o.arrival}</td><td>${o.customer}</td><td>${RECIPES[o.recipe].name}</td><td>${({unreleased:'未触发',queued:'候客',active:'接待中',completed:'已完成',timeout:'已超时',unfinished:'未完成'})[o.status]}</td></tr>`).join('')}</tbody></table>`;}
function settlement(s){
 const r=s.settlements[s.day];return `<h2>第${s.day}天结算</h2><div class="panel ledger"><div class="summary"><span>完成 <strong>${r.completed}/${r.total}</strong></span><span>日终现金 <strong>${r.cash}</strong></span></div><p>晨间${r.morningCash} − 采购${r.purchase} ＋ 收入${r.sales} − 实际耗材${r.fee} ＝ ${r.cash}</p><p>采购和交付时已分别记账；此页只展示，不再次扣款或加钱。晚间升级另列支出。</p><p>剩余采购库存：${materialText(r.inventory)}</p><p>外婆援助：${materialText(r.aid)}；来源成本 ${r.aidCost}（不计收入，不扣现金）。</p><p>清空公共基底 ${r.loss.base}；设备和成品损耗见明细。</p><details><summary>损耗与唯一结算记录</summary><pre>${esc(JSON.stringify(r.loss,null,2))}</pre><p>${esc(r.id)}</p></details></div>${b('收好账本','SETTLE_CONFIRM',{},false,'primary')}`;
}
function card(s){
 const cw=s.cardWork,c=CARDS[cw.type];return `<h2>整理来历卡 · ${c.name}</h2><p>${cw.type==='food'?'小集上介绍这三款小食，哪句话合适？':'点选条目，再点击目标位置；放错后可以重新选择调整。'}</p><div class="card-options">${c.items.map((text,i)=>b(`${cw.type==='food'?String.fromCharCode(65+i)+' · ':''}${text}`,'CARD_SELECT',{index:i},false,cw.chosen===i?'selected':'')).join('')}</div><p class="selection">${cw.chosen===null?'未选择条目':`已选择：${esc(c.items[cw.chosen])}`} ${cw.chosen!==null?b('取消选择','CARD_CANCEL'):''}</p>${cw.type==='food'?'':`<div class="slots">${c.slots.map((label,i)=>`<section class="slot"><h3>${label}</h3><p>${cw.slots[i]===undefined||cw.slots[i]===null?'空':esc(c.items[cw.slots[i]])}</p>${b('放入选中条目','CARD_PLACE',{slot:i},cw.chosen===null)}</section>`).join('')}</div>`}<div class="story-actions">${b(cw.type==='origin'?'阅读完整卡片':cw.type==='process'?'我分好了':'确认介绍','CARD_CHECK',{},cw.type==='food'&&cw.chosen===null,'primary')}</div>`;
}
function samples(s){return `<h2>查看鲜条与枫斗样品说明</h2><div class="grid"><section class="panel">${asset('sample-fresh')}<p>鲜条：对照茎段形态。</p>${b(s.samplesSeen.includes('fresh')?'鲜条说明已查看':'查看鲜条说明','VIEW_SAMPLE',{sample:'fresh'})}</section><section class="panel">${asset('sample-fengdou')}<p>枫斗：对照加工后的卷曲形态。</p>${b(s.samplesSeen.includes('fengdou')?'枫斗说明已查看':'查看枫斗说明','VIEW_SAMPLE',{sample:'fengdou'})}</section></div>${b('开始配对','BEGIN_PAIR',{},s.samplesSeen.length!==2,'primary')}`;}
function upgrades(s){return `<h2>第${s.day}晚 · 设备改进</h2><p>每晚最多一项，也可跳过。手动模式下不产生真实等待时间；升级后的时长仍会写入任务配置。</p><div class="grid">${Object.entries(UPGRADES).map(([k,u])=>`<section class="panel"><h3>${u.name}</h3><p>${u.effect}</p><p>价格 ${u.price}，当前现金 ${s.cash}</p>${b(s.upgrades.includes(k)?'已购买':s.eveningBought[s.day]?'今晚购买已完成':s.cash<u.price?`还差${u.price-s.cash}斛币`:'确认购买','BUY_UPGRADE',{upgrade:k},s.upgrades.includes(k)||!!s.eveningBought[s.day]||s.cash<u.price||k==='steam'&&!s.unlocked.includes('cake'))}</section>`).join('')}</div>${b(`进入第${s.day===1?'二':'三'}天`,'NEXT_DAY',{},false,'primary')}`;}
function stallView(s,interactive=true){
 return `<div class="slots">${STALL.map((name,i)=>`<section class="slot"><h3>${name}</h3>${s.stall.layout[i]===i?i<3?asset(['food-drink','food-cake','food-soup'][i]):`<p>${esc(CARDS[['origin','process','food'][i-3]].text)}</p>`:'<p>空位</p>'}${interactive?(s.stall.layout[i]===null?b('放到这个槽位','STALL_PLACE',{slot:i},s.selection?.kind!=='display'):b('撤回此物','STALL_REMOVE',{slot:i})):''}</section>`).join('')}</div>`;
}
function stall(s){return `<h2>布置试吃摊 · 六个固定槽位</h2><div class="notice">独立展示资源：不使用营业剩菜，不改变现金或经营库存。</div><p>点选物品，再点击对应槽位；放错不会改变布局。</p><div class="card-options">${STALL.map((name,i)=>b(`选择${name}`,'STALL_SELECT',{item:i},s.stall.layout.includes(i),s.selection?.id===i?'selected':'')).join('')}</div>${selection(s)}${stallView(s)}${s.stall.layout.every((v,i)=>v===i)?`<div class="panel"><p>小禾：“吃什么、原料从哪儿来、哪些是我们的新做法，都摆明白了。”</p>${b('店招排版A','STALL_SIGN',{sign:'A'},false,s.stall.sign==='A'?'selected':'')}${b('店招排版B','STALL_SIGN',{sign:'B'},false,s.stall.sign==='B'?'selected':'')}</div>`:disabledWhy('六件全部放对后，才开放店招选择。')}${b('确认摊位','STALL_CONFIRM',{},!s.stall.sign||!s.stall.layout.every((v,i)=>v===i),'primary')}`;}
function result(s){return `<h2>三天试营业结束 · ${rating(totalCompleted(s))}</h2><p>完成 ${totalCompleted(s)}/21 单（${(totalCompleted(s)/21*100).toFixed(1)}%） · 当前现金 ${s.cash}</p><p>三张来历卡已收录。第四天的小集故事已经完成。</p><div class="sign">${s.stall.sign==='A'?'石斛小铺｜三款当代创意小食':'石斛小铺 · 来处与做法'}</div>${stallView(s,false)}<div class="panel"><h3>每日账本</h3>${Object.values(s.settlements).map(r=>`<p>第${r.day}天：完成${r.completed}/${r.total}，采购${r.purchase}，销售${r.sales}，耗材${r.fee}，结算现金${r.cash}。</p>`).join('')}<p>晚间升级支出：${s.upgrades.map(k=>`${UPGRADES[k].name} ${UPGRADES[k].price}`).join('、')||'无'}。</p></div><div class="toolbar">${b('保存纪念图 PNG','APP_PNG')}${b('查看资料','APP_INFO',{kind:'sources'})}${[1,2,3].map(day=>b(`练习第${day}天`,'APP_PRACTICE',{day})).join('')}${b('回标题','APP_TITLE')}</div>`;}
function sources(){return `<p>本原型使用《石斛小铺_故事与交互执行稿_V1.1》（2026年10月24日）。执行稿列出的来源基线为《雁荡山石斛小食铺_完整游戏方案(1).docx》V1.0（2026年10月23日）；本次未另行取得或核验V1.0。</p>${Object.values(CARDS).map(c=>`<h3>${c.name}</h3><p>${esc(c.text)}</p>`).join('')}<p>执行稿未附更详细的加工步骤、外部出处或链接，本页不补写。角色、供货关系与小集均为剧情设定。</p>`;}
function modalContent(s){
 const m=s.modal;if(!m)return '';
 const data={close:['确认结束营业？','未交付的活动、候客和未触发订单将全部记为未完成。将返还未开工配料，记录损耗，清空日内加工物并扣实际耗材费。'],pause:['已暂停','制作、顾客到达和交付均暂停。点击继续后恢复。'],restart:['确认重开当天？','本次采购、收入、援助及设备进度将回滚到当天晨间；上日晚间升级保留。'],exit:['确认回标题？','已提交的晚间进度保留；营业中继续将从当天早晨重新开始。'],discard:['确认丢弃？','释放来源位置，记录损耗，不返还材料或现金。'],recipes:['食谱',null],restock:['暂停补货',null],lessonRecipe:['查看新菜食谱',null]};
 const [title,text]=data[m.kind];
 if(m.kind==='pause')return framedPanel(title,`<p>${esc(text)}</p>`,b('继续','CONFIRM_MODAL',{},false,'primary'));
 let body=m.kind==='recipes'||m.kind==='lessonRecipe'?recipes(s):m.kind==='restock'?purchase(s,true):`<p>${esc(text)}</p>`;
 return `<h2 id="modal-title">${title}</h2>${body}<div class="story-actions">${b(m.kind==='close'?'确认结束营业':m.kind==='lessonRecipe'?'确认食谱，进入教学':m.kind==='discard'?'确认丢弃':m.kind==='restart'?'确认重开':m.kind==='exit'?'确认回标题':'继续',m.kind==='restock'||m.kind==='recipes'?'CANCEL_MODAL':'CONFIRM_MODAL',{},false,'primary')}${['close','restart','exit','discard'].includes(m.kind)?b('取消','CANCEL_MODAL'):''}</div>`;
}
function appDialog(ui,s){
 const kind=ui.dialog?.kind;
 if(kind==='new')return `<h2 id="modal-title">确认新游戏</h2><p>开始新游戏将替换已有主线进度，是否继续？${ui.saveInfo.status==='invalid'?'损坏的原始数据会保留副本。':''}</p>${b('确认开始新游戏','APP_NEW_CONFIRM',{},false,'primary')}${b('取消','APP_CLOSE_INFO')}`;
 if(kind==='souvenir')return `<h2 id="modal-title">小集纪念图</h2><p>已生成1200×820基础PNG，可预览并保存。</p><img alt="石斛小铺结果与占位摊位纪念图" src="${esc(ui.dialog.url)}" style="width:100%;height:auto"><p><a href="${esc(ui.dialog.url)}" download="石斛小铺_小集纪念.png">下载PNG纪念图</a></p>${b('关闭纪念图','APP_CLOSE_INFO')}`;
 if(kind==='sources')return `<h2 id="modal-title">资料与卡片</h2>${sources()}${b('关闭资料','APP_CLOSE_INFO')}`;
 if(kind==='settings')return framedPanel('设置',`<p>顾客到达与制作进度由操作推进，暂未添加声音与动画。</p><p>对白字号</p>${b('标准字号','APP_FONT',{size:15})}${b('大字号','APP_FONT',{size:18})}`,b('关闭设置','APP_CLOSE_INFO'));
 if(kind==='help')return framedPanel('操作帮助',`<p>点击对白下的继续或画面操作条推进故事；进店、查看邀请和收好邀请需按指定按钮操作。</p><p>先选原料，再点目标设备投料，开始制作后点击完成。工作台上带文字的物件可操作；调配区A/B在画面下方。</p><p>查看订单后按食谱制作，选中真实成品再交付。图示数量以库存和订单数据为准。</p><p>未确认的位置与图示保留占位。暂停、配方与补货弹窗开启时，背后操作不可用。</p>`,b('关闭帮助','APP_CLOSE_INFO'));
 if(kind==='income'){
  const data=ui.title?ui.saveInfo.state:s;
  return framedPanel('营业收入',data?`<p>当前现金：<strong>${data.cash}</strong>斛币</p><p>当天采购 ${data.ledger.purchase}；当天收入 ${data.ledger.sales}。</p>${Object.values(data.settlements).map(r=>`<p>第${r.day}天：完成${r.completed}/${r.total}单，收入${r.sales}，结算现金${r.cash}。</p>`).join('')}`:'<p>开始或继续游戏后可查看当前账目。</p>',b('关闭收入','APP_CLOSE_INFO'));
 }
 if(kind==='pause')return framedPanel('已暂停','<p>点击继续游戏返回当前对白或操作。当前采用手动进度，不会在暂停时产生制作结果或顾客变化。</p>',b('继续游戏','APP_CLOSE_INFO'));
 if(kind==='order'){
  const o=s?.orders.find(o=>o.id===ui.dialog.orderId);
  return framedPanel(o?o.customer:'订单',o?`<strong>${esc(RECIPES[o.recipe].name)}</strong><p>${esc(o.quote)}</p><p class="order-art-placeholder">该食品在订单框内的图示待确认</p><p class="order-panel-note">手动试玩，卡框色条为原图图示；耐心由原操作推进。</p>`:'<p>当前订单不可用。</p>',b('关闭订单','APP_CLOSE_INFO'),{order:true});
 }

 return '';
}
function debug(s,ui){return `<section class="debug"><button data-c="APP_DEBUG_TOGGLE" aria-expanded="${ui.debugOpen}">${ui.debugOpen?'隐藏':'展开'}独立开发调试面板</button>${ui.debugOpen?`<h2>开发调试 · 当前会话：${sessionName[s?.session]||'标题'}</h2><p>下列跳转全部创建隔离会话，使用合法命令建立前置资源、卡片和账目，不覆盖主线。</p><div class="debug-controls">${b('开场与教学（隔离）','APP_PRESET',{target:'opening',session:'debug'})}${['day1','day2','day3','settle','stall','ending','result'].map((target,i)=>b(['第一天有效初态','第二天有效初态','第三天有效初态','第三天结算','布摊章节','小集结尾','成功测试结果'][i],'APP_PRESET',{target,session:'debug'})).join('')}${b('低完成率测试结果','APP_PRESET',{target:'result',session:'debug',success:false})}${b('重置调试会话','APP_PRESET',{target:'day1',session:'debug'})}${b('导出当前状态 JSON','APP_EXPORT_STATE',{},!s)}</div>${s?`<p>第${s.day}天 / ${s.stage} / ${s.node} / revision ${s.revision}</p><pre>${esc(JSON.stringify({cash:s.cash,inventory:s.world.inventory,base:s.world.base,equipment:s.world.machines,orders:s.orders,cards:s.cards,upgrades:s.upgrades,session:s.session,tutorialWorld:s.tutorialWorld,nodeMetadata:NODE_METADATA[s.node]},null,2))}</pre>`:''}`:''}</section>`;}
export function render(s,ui){
 revision=s?.revision||0;
 let body='';
 if(ui.title||!s)body=titlePage(ui);
 else {
  const views={STORY:story,TUTORIAL:tutorial,PREP:x=>`<h2>第${x.day}天采购备货</h2>${purchase(x)}`,BUSINESS:business,SETTLE:settlement,CARD:card,SAMPLES:samples,UPGRADE:upgrades,STALL:stall,RESULT:result};
  body=(views[s.stage]||(()=>'<p>请回标题继续游戏。</p>'))(s);
  if(!['STORY','TUTORIAL'].includes(s.stage))body=renderGameScene(s,{speech:s.stage==='CARD'?cardSceneSpeech(s):null})+body;
  body=`<div class="topline"><span class="mode">${sessionName[s.session]}</span><span>第${s.node.startsWith('E')||s.stage==='RESULT'?4:s.day}天</span><span>阶段 ${s.stage}</span><span>节点 ${s.node}</span><span>现金 ${s.cash}斛币</span><span>卡片 ${Object.values(s.cards).filter(Boolean).length}/3</span>${b('回标题…','SHOW_MODAL',{kind:'exit'})}${b('资料','APP_INFO',{kind:'sources'})}</div><div class="task"><strong>当前任务：</strong>${esc(s.stage==='TUTORIAL'?TUTORIAL_TASK[s.node]:s.stage==='STORY'?(storyLines(s)[s.line].label||'阅读当前对白并继续'):({PREP:'补齐资源后准备开门',BUSINESS:'释放顾客、按食谱制作并交付',SETTLE:'核对账本后收好',CARD:'完成当前卡片整理并确认',SAMPLES:'查看两张样品说明',UPGRADE:'最多选一项升级，或直接进入次日',STALL:'六件展示物放对后选择店招并确认',RESULT:'查看结果、保存纪念图或隔离练习'})[s.stage])}</div>${body}`;
 }
 const feedback=ui.feedback||s?.feedback||'请选择新游戏、继续游戏或隔离课堂演示。';
 const dialog=ui.dialog?appDialog(ui,s):!ui.title&&s?.modal?modalContent(s):'';
 return `<header><h1>石斛小铺 <span class="small muted">44镜头补充试玩版</span></h1><span class="small">三天试营业 · 三款小食 · 三张来历卡</span></header><main data-node="${ui.title?'TITLE':s?.node||'TITLE'}" data-stage="${ui.title?'TITLE':s?.stage||'TITLE'}" data-day="${s?.day||1}"><p class="game-rules-note">手动试玩：顾客到达与制作完成由操作推进。</p><div id="feedback" class="feedback ${ui.error?'error':''}" role="status" aria-live="polite">${esc(feedback)}</div>${body}${debug(s,ui)}<footer>已确认的美术按原分层布局接入；待补人物、物品和场景以文字占位。</footer></main>${dialog?`<dialog id="game-modal" class="${(['settings','help','income','pause','order'].includes(ui.dialog?.kind)||(!ui.dialog&&s?.modal?.kind==='pause'))?'illustrated-dialog':''} ${ui.dialog?.kind==='order'?'order-dialog':''}" aria-labelledby="modal-title">${dialog}</dialog>`:''}`;
}
