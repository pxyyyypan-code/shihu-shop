import {currentWorld} from './state.js';
/** The guide follows owned items and device state, including the intermediate steps within a lesson. */
export function tutorialGuide(s,ui={}){
 if(!s||s.stage!=='TUTORIAL'||ui.title||s.modal||ui.dialog&&ui.dialog.kind!=='stock')return [];
 const w=currentWorld(s),m=w.machines;
 const take=k=>{
  if(ui.dialog?.kind==='stock')return k==='base'&&(ui.tab||'buy')!=='stock'?['tab:stock']:['stock:'+k];
  return ['hud:income'];
 };
 const ingredient=(key,target)=>w.counter[key]>0?ui.dialog?.kind==='stock'?['close-stock']:[ui.selected?.item===key?'prop:'+target:'prop:'+key]:take(key);
 const delivery=key=>[ui.selected?.kind==='food'?'teacher':'prop:'+key];
 if(s.day===1){
  if(s.node==='T11')return m.wash.status==='idle'?ingredient('stem','board'):m.wash.status==='loaded'?['prop:knife']:[];
  if(s.node==='T12')return m.wash.status==='processed'?[ui.selected?.item==='processed'?'prop:blender':'prop:processed']:m.pulp.status==='loaded'?['prop:blender']:[];
  if(s.node==='T14')return !m.A.food?ingredient('base','glass'):ingredient('syrup','drink');
  if(s.node==='T16')return delivery('drink');
  if(s.node==='T17')return ['finish'];
 }
 if(s.day===2){
  if(s.node==='T21'){const key=['base','flour','syrup'].find(k=>!m.B.ingredients[k]);return key?ingredient(key,'bowl'):['prop:bowl'];}
  if(s.node==='T22')return [ui.selected?.item==='bowl'?'prop:steamer':'prop:bowl'];
  if(s.node==='T24')return ['prop:steamer'];
  if(s.node==='T25')return delivery('cake');
 }
 if(s.day===3){
  if(s.node==='T31'){const key=['base','broth'].find(k=>!m.heater.ingredients[k]);return key?ingredient(key,'pot'):[];}
  if(s.node==='T33')return ['prop:pot'];
  if(s.node==='T34')return delivery('soup');
 }
 return [];
}
