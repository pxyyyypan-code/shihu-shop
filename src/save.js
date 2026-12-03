import {VERSION} from './data.js';
import {assertInvariants,clone,restoreMorning} from './state.js';
import {STORIES,TUTORIAL_TEXT} from './story.js';
export const SAVE_KEY='shihu-shop:main:v1';
const BACKUP=SAVE_KEY+':backup';
const hash=text=>{let n=2166136261;for(const c of text){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return (n>>>0).toString(16);};
const volatile=s=>['PREP','BUSINESS','TUTORIAL'].includes(s.stage)||s.stage==='STORY'&&['D10','D12','D31'].includes(s.node);
export function validateSave(s){
 if(s.version!==VERSION||s.session!=='main'||!s.id||!Number.isInteger(s.day)||s.day<1||s.day>3)throw Error('存档版本或主线标识不兼容');
 if(!['STORY','PREP','BUSINESS','TUTORIAL','SETTLE','CARD','SAMPLES','UPGRADE','STALL','RESULT'].includes(s.stage))throw Error('存档阶段无效');
 if(s.stage==='STORY'&&(!STORIES[s.node]||!Number.isInteger(s.line)||s.line<0))throw Error('剧情节点损坏');
 if(s.stage==='TUTORIAL'&&!TUTORIAL_TEXT[s.node])throw Error('教学节点损坏');
 if(!s.cards||!s.upgrades||!s.mornings?.[s.day]||!s.ledger||!s.flags||!s.durations||!s.tutorialDone||!s.settlements)throw Error('缺少必要字段');
 for(const m of Object.values(s.mornings)){if(m.version!==VERSION||!m.world||!Number.isInteger(m.cash)||m.cash<0)throw Error('晨间快照损坏');}
 assertInvariants(s);return s;
}
export function encode(s){
 const interrupted=volatile(s);let state=interrupted?restoreMorning(s):clone(s);if(state.node==='P00'){state.node='P01';state.line=0;}state.modal=null;state.selection=null;
 const payload=JSON.stringify({state,interrupted});return JSON.stringify({version:VERSION,checksum:hash(payload),payload});
}
export function decode(raw){
 const envelope=JSON.parse(raw);if(envelope.version!==VERSION)throw Error('不兼容的存档版本');
 if(typeof envelope.payload!=='string'||hash(envelope.payload)!==envelope.checksum)throw Error('存档校验失败');
 const data=JSON.parse(envelope.payload);validateSave(data.state);
 if(data.interrupted)data.state.feedback='继续将从当天早晨重新开始。本次采购、收入、援助与临时进度不会保留。';
 return data;
}
export class SaveStore{
 constructor(storage){this.storage=storage;}
 inspect(){
  try{const raw=this.storage.getItem(SAVE_KEY);if(!raw)return {status:'empty'};return {status:'valid',...decode(raw)};}
  catch(e){return {status:'invalid',message:e.message,raw:this.storage.getItem(SAVE_KEY)};}
 }
 save(s){
  if(s.session!=='main'||s.stage==='TITLE')return false;
  const raw=encode(s),old=this.storage.getItem(SAVE_KEY);
  if(old){try{decode(old);this.storage.setItem(BACKUP,old);}catch{this.preserve(old);throw Error('原始存档损坏，已保留。请在标题选择恢复或确认新游戏。');}}
  this.storage.setItem(SAVE_KEY,raw);return true;
 }
 preserve(raw){this.storage.setItem(`${SAVE_KEY}:damaged:${Date.now()}`,raw);}
 replace(s){const old=this.storage.getItem(SAVE_KEY);if(old)this.preserve(old);this.storage.setItem(SAVE_KEY,encode(s));}
 // Called only after the player confirms an irreversible new run (or after a completed run).
 overwrite(s){
  if(s.session!=='main')throw Error('仅主线新游戏可替换存档');
  const raw=encode(s),keys=[];
  for(let i=0;i<this.storage.length;i++){const key=this.storage.key(i);if(key&&key.startsWith(SAVE_KEY+':'))keys.push(key);}
  this.storage.setItem(SAVE_KEY,raw);
  for(const key of keys)this.storage.removeItem(key);
 }
 restoreBackup(){const raw=this.storage.getItem(BACKUP);if(!raw)throw Error('没有有效备份，请导出原始数据后开始新游戏');const decoded=decode(raw);const old=this.storage.getItem(SAVE_KEY);if(old)this.preserve(old);this.storage.setItem(SAVE_KEY,raw);return decoded.state;}
}
