import {STORYBOARD as SB} from './layouts.js';
import {WORKSHOP as W} from './workshop-layout.js';
// Preserve intentional camera changes; normalize only dialogue shots in one camera setup.
export const STABLE_GROUPS=[[1,2],[3,4,5],[6,7,8],[9,10,11,12,13,14,15,16],[17,18,19,20,21,22,26,27,28,29,30,31,32,33,47,48],[23,24,25],[34,35,36,37,38,39,40,49,50],[41,42,43,44],[45,46],[51,52,53,54,55,56],[57]];
const normalized=(l,scene)=>{const [a,b,c,d,e,f]=l.matrix,sx=983/scene.width,sy=553/scene.height;return {...l,matrix:[a*sx,b*sy,c*sx,d*sy,e*sx,f*sy]};};
const fixed=new Map();
for(const ids of STABLE_GROUPS){const map=new Map();for(const id of ids){const scene=SB.scenes[id-1];for(const l of scene.layers){if(l.kind==='image'&&/^(scene|actor|prop)\./.test(l.assetId)&&!map.has(l.assetId))map.set(l.assetId,normalized(l,scene));}}for(const id of ids)fixed.set(id,map);}
export function stableScenePlan(plan){
 if(!plan.scene)return plan;const map=fixed.get(plan.scene.id);
 return {...plan,scene:{...plan.scene,width:983,height:553},layers:plan.layers.map(l=>{
  if(l.kind!=='image')return l;
  if(l.assetId==='scene.workbench.back'||l.assetId==='scene.workbench.front'){const key=l.assetId.split('.').at(-1);return {...l,crop:W.assets[key].crop,matrix:W.background[key]};}
  const stable=(plan.scene.id===57&&l.assetId!=='actor.zhou.neutral'?fixed.get(51)?.get(l.assetId):null)||map?.get(l.assetId),result=stable?{...l,crop:stable.crop,matrix:[...stable.matrix]}:normalized(l,plan.scene);
  if(plan.scene.id===54&&l.assetId==='ui.xiaoheSpeech'){const m=result.matrix,w=result.crop[2]-result.crop[0],h=result.crop[3]-result.crop[1];m[4]+=400-Math.min(m[4],m[4]+m[0]*w,m[4]+m[2]*h,m[4]+m[0]*w+m[2]*h);m[5]+=12-Math.min(m[5],m[5]+m[1]*w,m[5]+m[3]*h,m[5]+m[1]*w+m[3]*h);}
  return result;
 })};
}

export const cameraKey=id=>Number(id)===57?51:STABLE_GROUPS.find(ids=>ids.includes(Number(id)))?.[0]||id;
