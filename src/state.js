import {emptyInventory,DURATIONS,ordersFor,VERSION,RATING_LINES,rating} from './data.js';
export const clone = x=>structuredClone(x);
export const idle = ()=>({status:'idle',ingredients:{},recipe:null,job:null,food:null});
export const makeWorld = (inventory=emptyInventory())=>({inventory:{...inventory},base:0,machines:Object.fromEntries(['wash','pulp','A','B','steamer','heater'].map(k=>[k,idle()])),tray:[]});
export const dayLedger = cash=>({morningCash:cash,purchase:0,sales:0,aidUsed:false,aidCost:0,aid:emptyInventory(),discard:[]});
export function newGame(session='main'){
 const s={version:VERSION,id:globalThis.crypto?.randomUUID?.()||`run-${Date.now()}-${Math.random()}`,session,revision:0,seq:0,day:1,stage:'STORY',node:'P00',line:0,cash:80,world:makeWorld(),tutorialWorld:null,unlocked:[],tutorialDone:{1:false,2:false,3:false},cards:{origin:false,process:false,food:false},upgrades:[],durations:{...DURATIONS},settlements:{},mornings:{},eveningBought:{},flags:{invitationRead:false,menuRead:false,questionSeen:false,endingSeen:false,stallConfirmed:false},orders:ordersFor(1),arrivalIndex:0,queue:[],active:[],ledger:dayLedger(80),selection:null,cart:emptyInventory(),modal:null,cardWork:null,stall:{layout:Array(6).fill(null),sign:null},ratingLines:[],feedback:'欢迎回到石斛小铺。',receipts:[]};
 captureMorning(s,'P01');return s;
}
export function captureMorning(s,node){
 const copy=clone(s);delete copy.mornings;copy.node=node;copy.line=0;copy.stage='STORY';copy.modal=null;copy.selection=null;copy.feedback='新的一天，从早晨开始。';s.mornings[s.day]=copy;
}
export function restoreMorning(s,day=s.day,session=s.session){
 const m=s.mornings[day];if(!m)throw Error('没有该日晨间快照');
 const out=clone(m);out.mornings=clone(s.mornings);out.session=session;out.revision=s.revision;out.modal=null;out.tutorialDone={...out.tutorialDone,...s.tutorialDone};out.feedback='继续将从当天早晨重新开始。本次采购、收入、援助与设备进度已回滚。';return out;
}
export const currentWorld = s=>s.stage==='TUTORIAL'?s.tutorialWorld:s.world;
export const totalCompleted = s=>Object.values(s.settlements).reduce((n,x)=>n+x.completed,0);
export function refreshRating(s){s.ratingLines=RATING_LINES[rating(totalCompleted(s))];}
export const nextId = (s,prefix)=>`${s.id}:${s.session}:${prefix}:${++s.seq}`;
export const capacity = s=>s.upgrades.includes('tray')?2:1;
export function assertInvariants(s){
 if(!Number.isSafeInteger(s.cash)||s.cash<0)throw Error('现金不变量失败');
 const ids=[];
 for(const w of [s.world,s.tutorialWorld].filter(Boolean)){
  for(const n of [...Object.values(w.inventory),w.base])if(!Number.isSafeInteger(n)||n<0)throw Error('库存不变量失败');
  for(const m of Object.values(w.machines)){
   if(m.food)ids.push(m.food.id);
   for(const n of Object.values(m.ingredients))if(!Number.isSafeInteger(n)||n<0)throw Error('配料不变量失败');
   if(m.status==='processing'&&!m.job)throw Error('缺少制作任务');
  }
  ids.push(...w.tray.map(f=>f.id));
  if(w.tray.length>capacity(s))throw Error('托盘超量');
 }
 if(new Set(ids).size!==ids.length)throw Error('成品所有权重复');
 if(new Set(s.upgrades).size!==s.upgrades.length)throw Error('重复升级');
 if(s.active.length> (s.day===3?3:2))throw Error('接待位超量');
 const activeOrders=s.active.map(id=>s.orders.find(o=>o.id===id));
 if(activeOrders.some(o=>!o||o.status!=='active'))throw Error('接待位订单无效');
 if(new Set(activeOrders.map(o=>o.customer)).size!==activeOrders.length)throw Error('同角色重复入位');
 if(s.queue.some(id=>s.orders.find(o=>o.id===id)?.status!=='queued'))throw Error('队列无效');
 if(new Set([...s.active,...s.queue]).size!==s.active.length+s.queue.length)throw Error('订单归属重复');
 if(Object.values(s.settlements).some(r=>r.cash<0||r.completed<0))throw Error('结算不变量失败');
 return true;
}
