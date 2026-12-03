import {DAY_CONFIG} from './data.js';
const clamp=x=>Math.min(1,Math.max(0,x));
// Presentation only: resolved orders lead the day; elapsed time prevents a stalled sun.
export function dayProgress(s){
 if(!s||['TUTORIAL','PREP','STALL','RESULT'].includes(s.stage)||/^[FE]/.test(s.node))return 0;
 if(s.stage==='BUSINESS'){
  const orders=s.orders||[],done=orders.filter(o=>!['unreleased','queued','active'].includes(o.status)).length;
  return clamp(Math.max(orders.length?done/orders.length:0,(s.clock?.elapsed||0)/DAY_CONFIG[s.day].duration*.65));
 }
 return s.settlements?.[s.day]?1:0;
}
export function lightLevels(progress){const p=clamp(progress);return {paper:p,dusk:Math.max(0,1-Math.abs(p-.5)/.5)*.46,night:clamp((p-.4)/.6)*.74};}
