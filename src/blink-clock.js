// Visual-only finite steps; one timeout per visible character, no game-state writes.
export const BLINK_STEPS=[['half',55],['closed',85],['half',45]];
export function createBlinkClock({setFrame,role='',random=Math.random,schedule=setTimeout,cancel=clearTimeout}){
 let active=false,timer=null,disposed=false;
 const sample=()=>Math.max(0,Math.min(.999999,random()));
 const wait=()=> (['grandma','zhou'].includes(role)?3600:3000)+sample()*3000;
 function arm(fn,delay){timer=schedule(()=>{timer=null;if(active&&!disposed)fn();},delay);}
 function step(i){if(i===BLINK_STEPS.length){setFrame('open');arm(()=>step(0),wait());return;}
  const [frame,delay]=BLINK_STEPS[i];setFrame(frame);arm(()=>step(i+1),delay);
 }
 function pause(){active=false;if(timer!==null)cancel(timer);timer=null;setFrame('open');}
 return {resume(){if(active||disposed)return;active=true;arm(()=>step(0),wait());},pause,
  destroy(){pause();disposed=true;},get active(){return active;}};
}
