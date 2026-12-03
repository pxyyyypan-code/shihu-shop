// Isolated presets are built by real commands, never by page-number-only changes.
import {newGame,clone,restoreMorning,currentWorld} from './state.js';
import {dispatch,foods} from './engine.js';
import {RECIPES} from './data.js';
import {storyLines,TUTORIAL_TEXT,splitSentences} from './story.js';
export function command(s,c,a={}){while(s.stage==='TUTORIAL'&&c!=='TUTORIAL_NEXT'&&(s.tutorialSpeech||0)<splitSentences(TUTORIAL_TEXT[s.node][1]).length-1){const next=dispatch(s,'TUTORIAL_NEXT');if(!next.ok)throw Error(next.message);s=next.state;}const r=dispatch(s,c,a);if(!r.ok)throw Error(`${s.node}/${c}: ${r.message}`);return r.state;}
export function finishTask(s,key){return command(s,'COMPLETE',{machine:key,taskId:currentWorld(s).machines[key].job.id});}
export function add(s,material,target){s=command(s,'SELECT',{kind:'material',id:material});return command(s,'PUT',{target});}
export function baseBatch(s){
 s=add(s,'stem','wash');s=command(s,'START',{machine:'wash'});s=finishTask(s,'wash');s=command(s,'SELECT',{kind:'processed'});s=command(s,'PUT',{target:'pulp'});s=command(s,'START',{machine:'pulp'});return finishTask(s,'pulp');
}
export function makeFood(s,recipe,mixer='A'){
 s=command(s,'CONFIG_RECIPE',{machine:mixer,recipe});
 for(const k of Object.keys(RECIPES[recipe].ingredients))s=add(s,k,mixer);
 if(RECIPES[recipe].kind==='drink'){s=command(s,'START',{machine:mixer});return finishTask(s,mixer);}
 const key=recipe==='cake'?'steamer':'heater';s=command(s,'SELECT_MIXTURE',{machine:mixer});s=command(s,'PUT',{target:key});s=finishTask(s,key);s=command(s,'START',{machine:key});return finishTask(s,key);
}
export function solveTutorial(s){
 if(s.day===1){s=baseBatch(s);s=makeFood(s,'sweet');s=command(s,'SELECT',{kind:'food',id:foods(s.tutorialWorld)[0].id});s=command(s,'DELIVER_TEACH');return command(s,'FINISH_TUTORIAL');}
 s=makeFood(s,s.day===2?'cake':'soup');s=command(s,'SELECT',{kind:'food',id:foods(s.tutorialWorld)[0].id});return command(s,'DELIVER_TEACH');
}
export function solveCard(s){
 if(s.cardWork.type==='food'){s=command(s,'CARD_SELECT',{index:0});return command(s,'CARD_CHECK');}
 const count=s.cardWork.type==='origin'?3:2;
 for(let i=0;i<count;i++){s=command(s,'CARD_SELECT',{index:i});s=command(s,'CARD_PLACE',{slot:i});}
 return command(s,'CARD_CHECK');
}
export function runBusiness(s,success=true){
 while(s.orders.some(o=>['unreleased','queued','active'].includes(o.status))){
  if(!s.active.length){s=command(s,'NEXT_CUSTOMER');continue;}
  const order=s.orders.find(o=>o.id===s.active[0]);
  if(success){if(s.world.base<1)s=baseBatch(s);s=makeFood(s,order.recipe);s=command(s,'SELECT',{kind:'food',id:foods(s.world).find(f=>f.recipe===order.recipe).id});s=command(s,'DELIVER',{orderId:order.id});}
  else s=command(s,'TIMEOUT',{orderId:order.id});
 }
 s=command(s,'SHOW_MODAL',{kind:'close'});return command(s,'CONFIRM_MODAL');
}
export function routeStep(s,{success=true,referenceUpgrades=true}={}){
 if(s.modal)return command(s,'CONFIRM_MODAL');
 switch(s.stage){
  case 'STORY':return command(s,storyLines(s)[s.line].action||'NEXT');
  case 'TUTORIAL':return solveTutorial(s);
  case 'PREP':s=command(s,'SUGGEST');s=command(s,'BUY');return command(s,'PREPARE_OPEN');
  case 'BUSINESS':return runBusiness(s,success);
  case 'SETTLE':return command(s,'SETTLE_CONFIRM');
  case 'SAMPLES':s=command(s,'VIEW_SAMPLE',{sample:'fresh'});s=command(s,'VIEW_SAMPLE',{sample:'fengdou'});return command(s,'BEGIN_PAIR');
  case 'CARD':return solveCard(s);
  case 'UPGRADE':if(referenceUpgrades&&success&&!s.eveningBought[s.day])s=command(s,'BUY_UPGRADE',{upgrade:s.day===1?'pulp':'steam'});return command(s,'NEXT_DAY');
  case 'STALL':for(let i=0;i<6;i++){s=command(s,'STALL_SELECT',{item:i});s=command(s,'STALL_PLACE',{slot:i});}s=command(s,'STALL_SIGN',{sign:'A'});return command(s,'STALL_CONFIRM');
  default:throw Error('路线没有后续步骤');
 }
}
export function buildPreset(target='day1',session='debug',success=true){
 if(!['debug','demo'].includes(session))throw Error('预设只可用于调试或课堂演示');
 let s=newGame(session);
 if(target==='opening')return s;
 for(let i=0;i<250;i++){
  if((target==='rain'&&s.node==='D20')||(target.startsWith('card-')&&s.stage==='CARD'&&s.cardWork.type===target.slice(5))||(target==='samples'&&s.stage==='SAMPLES')||(target==='chen'&&s.node==='C20')||(target==='lan'&&s.node==='C30')||(target==='market'&&s.node==='F00')||(target===`day${s.day}`&&s.stage==='PREP')||(target==='settle'&&s.day===3&&s.stage==='SETTLE')||(target==='stall'&&s.stage==='STALL')||(target==='ending'&&s.node==='E00')||(target==='result'&&s.stage==='RESULT'))return s;
  s=routeStep(s,{success});
 }
 throw Error('预设路线超出保护上限');
}
export function practice(s,day){const p=restoreMorning(clone(s),day,'practice');p.feedback=`练习第${day}天：与主线存档和成绩隔离。`;return p;}
