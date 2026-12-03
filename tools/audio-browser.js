import {createGameAudio,AUDIO_FILES} from '../src/audio.js';
import {interactiveState,newInteractiveGame} from '../src/interactive-engine.js';
import {dispatch} from '../src/engine.js';
import {buildPreset} from '../src/debug.js';
const list=document.querySelector('#results'),status=document.querySelector('#status'),diagnostics=document.querySelector('#diagnostics');
let ctx,analyser,requests=0,created=0,passed=0,failed=0;
const sound=createGameAudio({contextFactory:()=>{created++;ctx=new AudioContext();analyser=ctx.createAnalyser();analyser.fftSize=2048;analyser.connect(ctx.destination);const original=ctx.createGain.bind(ctx);ctx.createGain=()=>{const n=original(),connect=n.connect.bind(n);n.connect=target=>connect(target===ctx.destination?analyser:target);return n;};return ctx;},fetcher:url=>{requests++;return fetch(url);}});
const title={title:true},ui={title:false};sound.sync(null,title);
const assert=(yes,message)=>{if(!yes)throw Error(message);};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let n=0;n<160;n++){if(fn())return;await delay(50);}throw Error('等待状态超时');}
function rms(){const values=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(values);return Math.sqrt(values.reduce((a,n)=>a+n*n,0)/values.length);}
const command=(s,c,a={})=>{const r=dispatch(s,c,a);assert(r.ok,r.message);sound.sync(r.state,ui);sound.record(s,r.state,c,a,r.ok);return r.state;};
async function test(name,fn){const li=document.createElement('li');list.append(li);try{await fn();passed++;li.textContent='通过：'+name;li.dataset.pass='true';}catch(e){failed++;li.textContent='失败：'+name+' — '+e.message;li.dataset.pass='false';}diagnostics.textContent=JSON.stringify(sound.inspect(),null,2);}
document.querySelector('#run').onclick=async e=>{
 e.target.disabled=true;
 const untouched=created===0&&requests===0;
 // Resume directly in the trusted click; no asynchronous test work before it.
 const unlocked=sound.unlock();
 await test('点击之前没有创建上下文、请求或播放音频',()=>assert(untouched,'出现自动播放或预下载'));
 await unlocked;
 await test('首次点击启用真实音频上下文并播放开场BGM',async()=>{await until(()=>sound.inspect().loops.includes('theme'));assert(ctx.state==='running','上下文未运行');await delay(400);assert(rms()>0.000001,'输出没有音频信号');});
 await test('11个MP3全部能解码且包含非静音采样',async()=>{for(const [id,url] of Object.entries(AUDIO_FILES)){const response=await fetch(url);assert(response.ok,id+'下载失败');const b=await ctx.decodeAudioData(await response.arrayBuffer());assert(b.duration>.1,id+'长度异常');const samples=b.getChannelData(0);let peak=0;for(let i=0;i<samples.length;i+=43)peak=Math.max(peak,Math.abs(samples[i]));assert(peak>.0001,id+'没有有效声音');}});
 const rain=interactiveState(buildPreset('rain'));
 await test('第二天开场播放雨声，教学和营业切做饭BGM',async()=>{sound.sync(rain,ui);await until(()=>sound.inspect().loops.includes('rain'));sound.sync({...rain,stage:'BUSINESS'},ui);await until(()=>sound.inspect().loops.includes('cooking'));assert(sound.inspect().loops.includes('rain'),'教学营业时雨声丢失');});
 await test('暂停冻结播放时钟，暂停期间短音效不排队，恢复循环位置',async()=>{sound.sync(rain,{...ui,dialog:{kind:'pause'}});await until(()=>ctx.state==='suspended');const t=ctx.currentTime;await sound.play('arrival');await delay(180);assert(ctx.currentTime===t,'暂停时音频仍运行');assert(!sound.inspect().effects.length,'暂停还播放短音效');sound.sync(rain,ui);await until(()=>ctx.state==='running');assert(ctx.currentTime>=t,'恢复时钟错误');});
 await test('收铺切换蟋蟀声，第三天及集市不会残留雨声或虫声',async()=>{sound.sync({...rain,node:'D22'},ui);await until(()=>sound.inspect().loops.includes('crickets'));assert(!sound.inspect().loops.includes('rain'),'收铺仍下雨');sound.sync({...rain,day:3,node:'D30'},ui);await delay(400);assert(!sound.inspect().loops.some(x=>['rain','crickets'].includes(x)),'第三天残留环境声');sound.sync(interactiveState(buildPreset('ending')),ui);assert(!sound.inspect().scene.ambient,'集市有夜晚声');});
 await test('真实教学链的倒水、配料与交付正常，音效不改变库存和现金',async()=>{let s=command(newInteractiveGame('debug'),'RT_SKIP_STORY');s=command(s,'WS_FETCH',{material:'stem',target:'wash'});s=command(s,'WS_START',{machine:'wash'});s=command(s,'RT_TICK',{seconds:2});s=command(s,'WS_PUT',{item:'processed',target:'pulp'});s=command(s,'WS_START',{machine:'pulp'});s=command(s,'RT_TICK',{seconds:6});s=command(s,'WS_PUT',{item:'base',target:'glass'});await delay(10);assert(sound.inspect().effects.includes('pour'),'倒水事件未播放');s=command(s,'WS_FETCH',{material:'syrup',target:'glass'});s=command(s,'WS_DELIVER',{foodId:s.tutorialWorld.machines.A.food.id});assert(s.node==='T17'&&s.cash===80,'教学事务发生变化');});
 await test('快速重复操作限制并发，静音后输出归零',async()=>{for(const id of ['click','paper','pour','stir','error','arrival'])await sound.play(id);assert(sound.inspect().effects.length<=4,'短音效叠加过多');sound.setSettings({muted:true});await delay(350);assert(rms()<.00001,'静音后仍有声音');sound.setSettings({muted:false,music:.25,ambient:.2,sfx:.35});assert(sound.settings.music===.25&&sound.settings.sfx===.35,'独立音量未更新');});
 await test('后台暂停与回到前台正确，结束清理所有声音',async()=>{sound.sync(null,{title:true,backgroundPaused:true});await until(()=>ctx.state==='suspended');const t=ctx.currentTime;await delay(100);assert(ctx.currentTime===t,'后台声音仍运行');sound.sync(null,title);await until(()=>ctx.state==='running');sound.destroy();await until(()=>ctx.state==='closed');assert(sound.inspect().voices===0,'结束后仍有声音源');});
 status.textContent=`完成：${passed}项通过，${failed}项失败。未读取或改写主线存档。`;document.body.dataset.result=failed?'failed':'passed';
};
window.addEventListener('pagehide',()=>sound.destroy());
