import {AUDIO_KEY,audioSettings,audioScene,audioEvents} from './audio-policy.js';

export const AUDIO_FILES=Object.freeze(Object.fromEntries(['theme','cooking','rain','crickets','click','success','error','arrival','pour','stir','paper'].map(id=>[id,new URL('../assets/audio/'+id+'.mp3',import.meta.url).href])));
const FX=['click','success','error','arrival','pour','stir','paper'];
export function createGameAudio({contextFactory=()=>new (window.AudioContext||window.webkitAudioContext)(),fetcher=(url)=>fetch(url),storage,onStatus=()=>{},now=()=>performance.now()}={}){
 let settings=audioSettings(),ctx=null,buses={},master=null,destroyed=false,unlocked=false,paused=false,scene=null,session=null,epoch=0,status='点击游戏后开启声音',serial=0;
 try{settings=audioSettings(JSON.parse(storage?.getItem(AUDIO_KEY)||'null'));}catch{}
 const buffers=new Map(),pending=new Map(),loops=new Map(),voices=new Set(),effects=new Map(),seen=new Set(),lastPlay=new Map();
 const emit=text=>{if(status!==text){status=text;onStatus(settings.muted?'已静音':text);}};
 const failed=new Set();
 function gain(param,value,seconds=.08){param.cancelScheduledValues(ctx.currentTime);param.setTargetAtTime(value,ctx.currentTime,Math.max(.008,seconds/3));}
 function mix(){if(!ctx)return;gain(master.gain,settings.muted?0:1);for(const key of ['music','ambient','sfx'])gain(buses[key].gain,settings[key]*(key==='music'?(scene?.musicLevel??1):key==='ambient'?(scene?.ambientLevel??1):1));}
 async function load(id){
  if(buffers.has(id))return buffers.get(id);
  if(failed.has(id)||destroyed)return null;
  if(!pending.has(id))pending.set(id,(async()=>{try{
   const response=await fetcher(AUDIO_FILES[id]);if(!response.ok)throw Error('HTTP '+response.status);
   const data=await response.arrayBuffer(),buffer=await ctx.decodeAudioData(data);
   if(!destroyed)buffers.set(id,buffer);return buffer;
  }catch{failed.add(id);emit('部分声音未能加载，游戏仍可继续');return null;}finally{pending.delete(id);}})());
  return pending.get(id);
 }
 function voice(id,buffer,group,{loop=false,level=1}={}){
  const source=ctx.createBufferSource(),volume=ctx.createGain();source.buffer=buffer;source.loop=loop;volume.gain.value=level;
  source.connect(volume);volume.connect(buses[group]);const v={id,source,volume,group,stopped:false};voices.add(v);
  source.onended=()=>{voices.delete(v);if(effects.get(id)===v)effects.delete(id);source.disconnect();volume.disconnect();};
  source.start();return v;
 }
 function stop(v,fade=0){if(!v||v.stopped)return;v.stopped=true;if(fade){gain(v.volume.gain,0,fade);v.source.stop(ctx.currentTime+fade);}else v.source.stop();}
 function stopEffects(){epoch++;for(const v of voices)if(v.group==='sfx')stop(v);effects.clear();}
 async function reconcile(group){
  const id=scene?.[group];const old=loops.get(group);
  if(old?.id===id&&!old.stopped)return;
  if(!id){stop(old,.35);loops.delete(group);return;}
  const token=serial,buffer=await load(id);
  if(!buffer||destroyed||paused||token!==serial||scene?.[group]!==id)return;
  const current=loops.get(group);if(current?.id===id&&!current.stopped)return;
  const next=voice(id,buffer,group,{loop:true,level:0});loops.set(group,next);gain(next.volume.gain,1,.65);stop(current,.65);
 }
 function reconcileAll(){if(!ctx||paused||!unlocked||destroyed)return;mix();void reconcile('music');void reconcile('ambient');}
 function updateContext(){
  if(!ctx||destroyed)return;
  if(paused){void ctx.suspend().catch(()=>{});return;}
  void ctx.resume().then(()=>{if(paused){void ctx.suspend().catch(()=>{});return;}reconcileAll();}).catch(()=>emit('浏览器暂停了声音，点击游戏重试'));
 }
 async function unlock(){
  if(destroyed)return;
  if(!ctx)try{
   ctx=contextFactory();master=ctx.createGain();master.connect(ctx.destination);
   for(const group of ['music','ambient','sfx']){buses[group]=ctx.createGain();buses[group].connect(master);}
   unlocked=true;mix();for(const id of FX)void load(id);
  }catch{emit('当前浏览器无法播放声音');return;}
  if(!paused){try{await ctx.resume();if(!failed.size)emit('声音已开启');}catch{emit('点击游戏以开启声音');}}
  if(paused){void ctx.suspend().catch(()=>{});return;}reconcileAll();
 }
 function sync(s,ui={},hidden=false){
  const nextSession=ui.title||!s?'title':`${s.id}:${s.session}:${s.day}`;
  const next=audioScene(s,ui,hidden);
  if(session!==nextSession){stopEffects();seen.clear();session=nextSession;}
  const changed=!scene||scene.music!==next.music||scene.ambient!==next.ambient;
  if(changed){serial++;stopEffects();}
  const pauseChanged=paused!==next.paused;paused=next.paused;scene=next;mix();
  if(pauseChanged){if(paused)stopEffects();updateContext();}else reconcileAll();
 }
 async function play(id,{key,delay=0}={}){
  if(!AUDIO_FILES[id]||!unlocked||destroyed||paused||settings.muted||!settings.sfx)return;
  if(key&&seen.has(key))return;if(key){seen.add(key);if(seen.size>512)seen.delete(seen.values().next().value);}
  const timestamp=now();if(timestamp-(lastPlay.get(id)??-Infinity)<(id==='click'?65:120))return;lastPlay.set(id,timestamp);
  const token=epoch,buffer=await load(id);
  if(!buffer||token!==epoch||paused||destroyed||settings.muted||!settings.sfx||now()-timestamp>750)return;
  stop(effects.get(id),.025);
  // Bound rapid input overlap; never queue old gameplay sounds for later playback.
  if(delay){await new Promise(resolve=>setTimeout(resolve,delay));if(token!==epoch||paused||destroyed||settings.muted||!settings.sfx)return;}
  const active=[...voices].filter(v=>v.group==='sfx'&&!v.stopped);if(active.length>=4)stop(active[0]);
  stop(effects.get(id),.025);const v=voice(id,buffer,'sfx');effects.set(id,v);
 }
 function record(before,after,command,args={},ok=true){
  const events=audioEvents(before,after,command,args,ok);
  for(const e of events)void play(e.sound,{key:`${after.id}:${after.session}:${after.day}:${e.key}`,delay:e.sound==='stir'&&events.some(x=>x.sound==='pour')?450:0});
 }
 function setSettings(patch){settings=audioSettings({...settings,...patch});if(settings.muted||!settings.sfx)stopEffects();mix();try{storage?.setItem(AUDIO_KEY,JSON.stringify(settings));}catch{}return {...settings};}
 function clear(){stopEffects();seen.clear();lastPlay.clear();}
 function destroy(){destroyed=true;serial++;clear();for(const v of voices)stop(v);loops.clear();buffers.clear();void ctx?.close().catch(()=>{});}
 // Read-only diagnostics used by the source-owned audio QA page, never game state.
 function inspect(){return {unlocked,paused,status,context:ctx?.state||'not-created',settings:{...settings},scene:scene&&{...scene},loaded:[...buffers.keys()],failed:[...failed],loops:[...loops.values()].filter(v=>!v.stopped).map(v=>v.id),effects:[...effects.values()].filter(v=>!v.stopped).map(v=>v.id),voices:[...voices].filter(v=>!v.stopped).length};}
 return {unlock,sync,play,record,setSettings,clear,destroy,inspect,get settings(){return {...settings};},get status(){return settings.muted?'已静音':status;}};
}
