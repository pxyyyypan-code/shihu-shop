export const usefulFeedback=text=>/^(?:操作完成[。.!！]?|教学世界已销毁.*|已按固定表释放.*|条目已选择.*|已选展示物.*|教学交付完成，不收款.*)$/.test(String(text||'').trim())?'':String(text||'');
export function createFeedbackNotice(onChange,{setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let timer=null,generation=0;
 return {show(text,error=false){generation++;if(timer!==null)clearTimer(timer);timer=null;const value=usefulFeedback(text);onChange(value,!!value&&error);if(value){const token=generation;timer=setTimer(()=>{if(token===generation){timer=null;onChange('',false);}},3000);}},clear(){this.show('');}};
}
