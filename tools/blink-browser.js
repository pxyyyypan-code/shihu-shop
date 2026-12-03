import {BLINK_ASSETS} from '../src/blink-assets.js';
import {STORYBOARD} from '../src/scenes/layouts.js';
import {createCharacterBlinks} from '../src/blink-view.js';
import {createBlinkClock} from '../src/blink-clock.js';
import {patchHTML} from '../src/dom-patch.js';
const root=document.querySelector('#fixture'),status=document.querySelector('#status'),results=document.querySelector('#results');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const assert=(ok,message)=>{if(!ok)throw Error(message);};
let now=0,serial=0;const tasks=new Map();
const schedule=(fn,ms)=>{const id=++serial;tasks.set(id,{fn,due:now+ms});return id;},cancel=id=>tasks.delete(id);
function advance(ms){const until=now+ms;for(;;){const next=[...tasks].sort((a,b)=>a[1].due-b[1].due)[0];if(!next||next[1].due>until)break;now=next[1].due;tasks.delete(next[0]);next[1].fn();}now=until;}
const media={matches:false,addEventListener(){},removeEventListener(){}};
for(const id of Object.keys(BLINK_ASSETS)){const option=document.createElement('option');option.value=id;option.textContent=STORYBOARD.assets[id].name;document.querySelector('#pose').append(option);}
const blinks=createCharacterBlinks(root,{preference:media,clockFactory:options=>createBlinkClock({...options,random:()=>0,schedule,cancel})});
function markup(ids,{paused=false,effects='on',modal=false}={}){return `<div class="stage" data-paused="${paused}" data-effects="${effects}"><div class="stage-content">${ids.map(id=>{const a=STORYBOARD.assets[id];return `<div class="art-layer" data-layer-kind="actor" data-key="scene-layer:${id}" style="width:1728px;height:2304px;transform:scale(.19);margin-right:-1400px;margin-bottom:-1850px"><img src="../${a.src}" style="width:1728px;height:2304px;left:0px;top:0px" alt="${a.name}"></div>`;}).join('')}</div>${modal?'<div role="dialog">隔离遮挡面板</div>':''}</div>`;}
// Resolve game-relative frame paths when the harness lives in /tools/.
const base=document.createElement('base');base.href='../';document.head.append(base);
function mount(ids,options){patchHTML(root,markup(ids,options));blinks.sync();}
async function ready(){for(let i=0;i<160;i++){const rows=blinks.inspect();if(rows.every(r=>r.ready))return;if(rows.some(r=>r.failed))throw Error('图片解码失败');await wait(50);}throw Error('图片加载超时');}
document.querySelector('#run').addEventListener('click',async e=>{
 e.target.disabled=true;let passed=0,failed=0;
 async function check(name,fn){const li=document.createElement('li');try{await fn();passed++;li.textContent='通过：'+name;li.dataset.pass='true';}catch(error){failed++;li.textContent='失败：'+name+' — '+error.message;li.dataset.pass='false';}results.append(li);}
 await check('20组现用造型的40张帧可解码，沿用原始画布坐标',async()=>{for(const id of Object.keys(BLINK_ASSETS)){mount([id]);await ready();const window=root.querySelector('.blink-window');assert(window.dataset.blinkAsset===id,'造型对应错误');const [x,y,w,h]=BLINK_ASSETS[id].eyeRect;assert(parseFloat(window.style.left)===x&&parseFloat(window.style.top)===y&&parseFloat(window.style.width)===w&&parseFloat(window.style.height)===h,'眼区坐标错误');} });
 const id='actor.xiaohe.explain',other='actor.grandma.greet';
 await check('半睁—闭眼—半睁—睁眼，只改变眼部覆盖层',async()=>{mount([id]);await ready();const base=root.querySelector('.art-layer > img'),src=base.src,style=base.getAttribute('style');advance(3000);assert(blinks.inspect()[0].frame==='half','缺少半睁帧');advance(55);assert(blinks.inspect()[0].frame==='closed','缺少闭眼帧');advance(85);assert(blinks.inspect()[0].frame==='half','缺少恢复帧');advance(45);assert(blinks.inspect()[0].frame==='open','未恢复睁眼');assert(base.src===src&&base.getAttribute('style')===style,'原立绘被改写');});
 await check('对白重绘保留正在播放的帧和定时器',async()=>{advance(3000);const window=root.querySelector('.blink-window');mount([id]);assert(root.querySelector('.blink-window')===window,'眼层被替换');assert(blinks.inspect()[0].frame==='half','重绘重置动画');advance(55);assert(blinks.inspect()[0].frame==='closed','后续闭眼未执行');});
 await check('暂停和后台停止，恢复不补播旧动画',async()=>{mount([id],{paused:true});assert(tasks.size===0&&blinks.inspect()[0].frame==='open','暂停未清理');advance(20000);mount([id]);advance(3000);assert(blinks.inspect()[0].frame==='half','恢复失败');blinks.suspend();assert(tasks.size===0&&blinks.inspect()[0].frame==='open','后台未停止');blinks.resume();assert(tasks.size===1,'前台恢复失败');});
 await check('同屏两人各自计时，切换姿势与退出时释放旧动画',async()=>{mount([id,other]);await ready();advance(185);assert(blinks.inspect().length===2,'同屏人物缺失');mount(['actor.chen.hold']);await ready();assert(blinks.inspect().length===1&&blinks.inspect()[0].id==='actor.chen.hold'&&tasks.size===1,'旧造型未释放');mount([]);assert(tasks.size===0&&blinks.inspect().length===0,'退出后仍运行');});
 await check('转场副本不眨眼，缺少对应帧的思考姿势保持原图',async()=>{mount([id]);await ready();const copy=root.querySelector('.art-layer').cloneNode(true);copy.dataset.transitionOwned='';root.querySelector('.stage-content').append(copy);blinks.sync();assert(blinks.inspect().length===1,'转场副本新增计时器');copy.remove();mount(['actor.lan.think']);assert(blinks.inspect().length===0&&root.querySelector('img').src.includes('actor-lan-think'),'缺失帧错误替换造型');});
 await check('面板遮挡、关闭动作反馈及减少动态效果时保持睁眼',async()=>{mount([id]);await ready();mount([id],{modal:true});assert(tasks.size===0,'面板打开仍运行');mount([id],{effects:'off'});assert(tasks.size===0,'关闭动作仍运行');media.matches=true;mount([id]);assert(tasks.size===0,'减少动态效果仍运行');media.matches=false;mount([id]);assert(tasks.size===1,'重新开启失败');});
 blinks.destroy();assert(tasks.size===0,'销毁残留计时器');status.textContent=`完成：${passed}项通过，${failed}项失败。未读取或改写存档。`;root.innerHTML='';
});
let previewController;
document.querySelector('#preview').addEventListener('click',()=>{
 blinks.destroy();previewController?.destroy();const id=document.querySelector('#pose').value,a=STORYBOARD.assets[id],asset=BLINK_ASSETS[id],[x,y,w,h]=asset.eyeRect;
 const cx=x-120,cy=y-150,cw=w+240,ch=h+320;
 root.innerHTML=`<div class="stage" data-paused="false" data-effects="on"><div class="stage-content">${['睁眼','半睁眼','闭眼'].map(label=>`<div><h2>${label}</h2><div class="art-layer" data-layer-kind="actor" data-key="scene-layer:${id}" style="width:${cw}px;height:${ch}px;transform:scale(.58);transform-origin:0 0;margin-right:${-cw*.42}px;margin-bottom:${-ch*.42}px"><img src="${a.src}" alt="${a.name}" style="width:1728px;height:2304px;left:${-cx}px;top:${-cy}px"></div></div>`).join('')}</div></div>`;
 let index=0;previewController=createCharacterBlinks(root,{preference:media,clockFactory:({setFrame})=>{const frame=['open','half','closed'][index++];return {resume(){setFrame(frame);},pause(){setFrame('open');},destroy(){},active:false};}});previewController.sync();
});
