import {RECIPES} from './data.js';
const complaint={
 '周伯':{wrong:'这份和我点的不一样，再瞧瞧订单吧。',timeout:'等得有点久，我先去逛逛，下次再来。'},
 '陈叔':{wrong:'这份拿错了，照着单子再核对一下。',timeout:'我先忙别的去，这一单就先算了。'},
 '阿岚':{wrong:'好像不是我点的那一份，麻烦再看看。',timeout:'等了好一会儿，我先去别处看看啦。'},
 '林姨':{wrong:'这份对不上单子，再核对一下吧。',timeout:'我还得去送货，下次再来尝。'}
};
export const complaintText=(name,type)=>complaint[name]?.[type]||(type==='wrong'?'这份和我点的不一样，请再核对一下。':'等得有点久，我先离开了。');
export function experienceEvents(before,after,command,args={},ok=true){
 if(!before||!after||before.id!==after.id||before.day!==after.day)return [];
 const result=[];
 if(!ok){
  if(command!=='WS_DELIVER'||before.stage!=='BUSINESS'||before.paused||before.modal||before.intros?.length)return result;
  const o=before.orders.find(o=>o.id===args.orderId&&o.status==='active'),w=before.world,f=[...w.tray,...w.machines.A.food?[w.machines.A.food]:[]].find(f=>f.id===args.foodId);
  if(o&&f&&f.recipe!==o.recipe)result.push({type:'complaint',kind:'wrong',key:'wrong:'+o.id,name:o.customer,text:complaintText(o.customer,'wrong')});
  return result;
 }
 for(const old of before.orders||[]){const current=after.orders.find(o=>o.id===old.id);if(!current||current.status===old.status)continue;
  if(current.status==='timeout'&&old.status==='active')result.push({type:'complaint',kind:'timeout',key:'timeout:'+old.id,name:old.customer,text:complaintText(old.customer,'timeout')});
  if(current.status==='completed')result.push({type:'delivered',key:'delivered:'+old.id,name:old.customer,text:`${RECIPES[current.recipe].name}已交付 · ＋${RECIPES[current.recipe].price}斛币`});
 }
 if(command==='RT_TICK'){
  const a=before.stage==='TUTORIAL'?before.tutorialWorld:before.world,b=before.stage==='TUTORIAL'?after.tutorialWorld:after.world;
  for(const [machine,m] of Object.entries(a?.machines||{}))if(m.status==='processing'&&m.job&&m.job.end<=after.clock.time+1e-7&&b?.machines[machine]?.job?.id!==m.job.id){
   result.push({type:'completed',key:'job:'+m.job.id,machine,name:machine==='wash'?'洗切完成':machine==='pulp'?'制浆完成':'制作完成',text:machine==='wash'?'鲜茎已切好，可以送进制浆机。':machine==='pulp'?'公共基底已备好，工作台增加2份。':'成品已做好，可以取餐。'});
  }
 }
 return result;
}
export function legalDropTargets(s,data){
 if(!s||!['TUTORIAL','BUSINESS'].includes(s.stage)||s.paused||s.modal||s.intros?.length||!data)return [];
 const w=s.stage==='TUTORIAL'?s.tutorialWorld:s.world,m=w.machines,raw=data.kind==='stock'||data.kind==='item',item=data.item;
 if(data.kind==='food'){const f=[...w.tray,...Object.values(m).flatMap(x=>x.food?[x.food]:[])].find(f=>f.id===data.id);return !f?[]:s.stage==='TUTORIAL'?(f.recipe===(s.day===1?'sweet':s.day===2?'cake':'soup')?['teacher']:[]):(s.orders||[]).filter(o=>o.status==='active'&&o.recipe===f.recipe).map(o=>'order:'+o.id);}
 if(!raw||data.kind==='stock'&&!(w.inventory[item]>0)||data.kind==='item'&&!['processed','bowl'].includes(item)&&!(w.counter[item]>0))return [];
 if(item==='processed')return m.wash.status==='processed'&&m.pulp.status==='idle'?['pulp']:[];
 if(item==='bowl')return m.B.status==='mixing'&&Object.entries(RECIPES.cake.ingredients).every(([k,n])=>m.B.ingredients[k]===n)&&m.steamer.status==='idle'?['steamer']:[];
 const targets=[];if(item==='stem'&&m.wash.status==='idle')targets.push('wash');
 const unlocked=s.stage==='TUTORIAL'?[s.day===1?'plain':s.day===2?'cake':'soup',...s.day===1?['sweet']:[]]:s.unlocked;
 if(unlocked.includes('plain')&&item==='base'&&m.A.status==='idle'&&w.tray.length< (s.upgrades.includes('tray')?2:1))targets.push('glass');
 if(unlocked.includes('sweet')&&item==='syrup'&&m.A.food?.recipe==='plain'&&m.A.editable)targets.push('glass');
 for(const [machine,recipe,target] of [['B','cake','bowl'],['heater','soup','pot']])if(unlocked.includes(recipe)&&['idle','mixing'].includes(m[machine].status)&&RECIPES[recipe].ingredients[item]&&(m[machine].ingredients[item]||0)<RECIPES[recipe].ingredients[item])targets.push(target);
 return targets;
}
