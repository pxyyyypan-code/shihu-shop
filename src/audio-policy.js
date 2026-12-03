import {rainyDay} from './weather.js';
import {gameScenePlan} from './scenes/game-scenes.js';
import {experienceEvents} from './experience-events.js';

export const AUDIO_KEY='shihu-shop:audio:v1';
export const AUDIO_DEFAULTS=Object.freeze({music:.55,ambient:.4,sfx:.65,muted:false});
export function audioSettings(raw={}){
 const result={...AUDIO_DEFAULTS};
 for(const key of ['music','ambient','sfx'])if(typeof raw?.[key]==='number'&&Number.isFinite(raw[key]))result[key]=Math.max(0,Math.min(1,raw[key]));
 if(typeof raw?.muted==='boolean')result.muted=raw.muted;
 return result;
}
export function audioScene(s,ui={},hidden=false){
 const title=ui.title||!s,production=!title&&['TUTORIAL','BUSINESS'].includes(s.stage);
 const location=title?'':gameScenePlan(s).location;
 const rain=!title&&rainyDay(s),night=!title&&location.includes('夜间');
 return {music:production?'cooking':'theme',ambient:rain?'rain':night?'crickets':null,
  musicLevel:!title&&(s.stage==='STORY'||s.intros?.length)? .72:1,
  ambientLevel:night&&location.includes('厨房')?.55:1,
  paused:!!(hidden||ui.backgroundPaused||ui.dialog?.kind==='pause'||!title&&(s.paused||s.modal?.kind==='pause'))};
}
// Pure transaction-to-sound mapping. No sound is triggered by rendering a state.
export function audioEvents(before,after,command,args={},ok=true){
 if(!ok||!before||!after||before.id!==after.id||after.revision===before.revision)return [];
 const events=[];const add=(sound,key)=>events.push({sound,key});
 const action=command+':'+after.revision;
 if(after.stage==='BUSINESS'&&(after.intros||[]).some(id=>!(before.greeted||[]).includes(id)))add('arrival','arrive:'+after.intros.filter(id=>!(before.greeted||[]).includes(id)).join(','));
 const semantic=experienceEvents(before,after,command,args,true);
 if(semantic.some(e=>e.type==='completed'))add('success',semantic.filter(e=>e.type==='completed').map(e=>e.key).join(','));
 if(command==='WS_DELIVER'||command==='CARD_CHECK'||command==='STALL_CONFIRM'||command==='BUY_UPGRADE'||command==='RT_BUY')add('success',action);
 if(['CARD_DROP','CARD_PLACE','VIEW_SAMPLE'].includes(command))add('paper',action);
 if(['WS_PUT','WS_FETCH'].includes(command)){
  const item=args.item||args.material;
  if(['base','syrup'].includes(item)&&['glass','bowl','pot'].includes(args.target))add('pour',action);
  const a=before.stage==='TUTORIAL'?before.tutorialWorld:before.world,b=after.stage==='TUTORIAL'?after.tutorialWorld:after.world;
  if(args.target==='bowl'&&Object.values(b?.machines.B.ingredients||{}).reduce((a,n)=>a+n,0)===3&&Object.values(a?.machines.B.ingredients||{}).reduce((a,n)=>a+n,0)<3)add('stir',action+':mix');
 }
 return events;
}
export function uiSound(command,args={}){
 if(command==='UI_OPEN'&&['stock','help','order'].includes(args.kind)||command==='UI_TAB'||command==='UI_PNG')return 'paper';
 if(['WS_DELIVER','WS_PUT','WS_FETCH','CARD_CHECK','CARD_PLACE','CARD_DROP','STALL_CONFIRM','BUY_UPGRADE','RT_BUY'].includes(command))return null;
 return 'click';
}
