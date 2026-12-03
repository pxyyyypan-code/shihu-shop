import {STORYBOARD} from './scenes/layouts.js';
const $=id=>document.getElementById(id);
const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state={index:Math.max(0,Math.min(STORYBOARD.scenes.length-1,(Number(location.hash.replace('#shot-',''))||1)-1)),mode:'layers',opacity:.5,hidden:new Set()};
const select=$('shot-select'),mode=$('view-mode'),stages=$('stages');
select.innerHTML=STORYBOARD.scenes.map(s=>`<option value="${s.id}">${String(s.id).padStart(2,'0')} · ${escape(s.title)}</option>`).join('');
$('filmstrip').innerHTML=STORYBOARD.scenes.map(s=>`<button type="button" data-shot="${s.id}" aria-label="分镜${s.id} ${escape(s.title)}"><img src="${s.reference}" alt="" loading="lazy">${String(s.id).padStart(2,'0')} · ${escape(s.title)}</button>`).join('');
let resizeObserver;
function layerMarkup(layer){
 if(state.hidden.has(layer.id))return '';
 if(layer.kind==='placeholder'){
  const [x,y,w,h]=layer.rect;return `<div class="placeholder-layer" data-layer-id="${layer.id}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px" role="img" aria-label="${escape(layer.name)}"><span class="placeholder-tag">${escape(layer.name)}</span></div>`;
 }
 const asset=STORYBOARD.assets[layer.assetId],[left,top,right,bottom]=layer.crop,[width,height]=asset.size;
 return `<div class="art-layer" data-layer-id="${layer.id}" data-asset-id="${asset.id}" data-source-crop="${layer.crop.join(',')}" style="width:${right-left}px;height:${bottom-top}px;transform:matrix(${layer.matrix.join(',')})"><img src="${asset.src}" alt="${escape(asset.name)}" draggable="false" width="${width}" height="${height}" style="width:${width}px;height:${height}px;left:${-left}px;top:${-top}px"></div>`;
}
function board(scene,type){
 const reference=type==='reference',overlay=type==='overlay';
 return `<figure><figcaption>${reference?'参考截图（原图）':overlay?'分层搭建 ＋ 参考截图叠合':'分层搭建（独立PNG）'}</figcaption><div class="artboard" data-shot-id="${scene.id}" data-view="${type}" style="aspect-ratio:${scene.width}/${scene.height};background:${scene.background||'#fff'}"><div class="surface" style="width:${scene.width}px;height:${scene.height}px;background:${scene.background||'#fff'}">${reference?'':`<div class="reconstruction">${scene.layers.map(layerMarkup).join('')}</div>`}${reference||overlay?`<img class="reference-image" src="${scene.reference}" alt="分镜${scene.id}参考原图" draggable="false" style="opacity:${overlay?state.opacity:1}">`:''}</div></div></figure>`;
}
function fitBoards(){
 document.querySelectorAll('.artboard').forEach(b=>{const surface=b.querySelector('.surface');surface.style.setProperty('--scene-scale',b.getBoundingClientRect().width/STORYBOARD.scenes[state.index].width);});
}
function render(){
 const scene=STORYBOARD.scenes[state.index];select.value=String(scene.id);mode.value=state.mode;
 $('prev').disabled=state.index===0;$('next').disabled=state.index===STORYBOARD.scenes.length-1;
 $('shot-title').textContent=`${String(scene.id).padStart(2,'0')} · ${scene.title}`;$('counter').textContent=`${scene.id} / ${STORYBOARD.scenes.length} · 参考画幅 ${scene.width} × ${scene.height}`;
 const missing=scene.layers.filter(l=>l.kind==='placeholder');
 $('status').textContent=missing.length?'该镜头有独立素材待补，已明确占位；已有图层按参考摆放。':'已使用本地独立素材搭建；可切换参考或叠合核对。';$('status').classList.toggle('pending',missing.length>0);
 stages.classList.toggle('split',state.mode==='split');
 stages.innerHTML=state.mode==='split'?board(scene,'layers')+board(scene,'reference'):board(scene,state.mode);
 $('opacity-control').hidden=state.mode!=='overlay';$('opacity-value').value=`${Math.round(state.opacity*100)}%`;
 $('script-node').textContent=`脚本节点：${scene.scriptNode}`;$('script-note').textContent=scene.scriptNote;
 $('layer-list').innerHTML=scene.layers.map(l=>{
  const asset=l.kind==='image'?STORYBOARD.assets[l.assetId]:null;
  return `<li><label><input type="checkbox" data-layer-toggle="${l.id}" ${state.hidden.has(l.id)?'':'checked'}><span>${escape(asset?.name||l.name)}<small>${asset?escape(asset.source):escape(l.reason||'对应素材待确认')}</small>${asset&&l.assetId==='ui.nameplate'?'<small>仅显示图集下方姓名条；原图中上方气泡不参与此镜头。</small>':''}</span></label></li>`;
 }).join('');
 $('pending-list').innerHTML=missing.length?`<li>镜头${scene.id}：${missing.map(l=>escape(l.name)).join("；")}，未自行补画或使用其他图片替换。</li>`:'<li>当前镜头无缺失素材占位。文字内容和交互尚未接入。</li>';
 document.querySelectorAll('#filmstrip button').forEach(b=>b.setAttribute('aria-current',String(Number(b.dataset.shot)===scene.id)));
 stages.dataset.ready='false';stages.setAttribute('aria-busy','true');
 const ready=()=>{if([...stages.querySelectorAll('img')].every(img=>img.complete)){stages.dataset.ready='true';stages.setAttribute('aria-busy','false');}};
 stages.querySelectorAll('img').forEach(img=>{img.addEventListener('load',ready,{once:true});img.addEventListener('error',()=>{
  if(!stages.contains(img))return;
  const box=img.closest('.art-layer')||img.parentElement;box.classList.add('load-error');box.setAttribute('role','img');box.setAttribute('aria-label',`素材加载失败：${img.alt}`);box.textContent=`素材加载失败：${img.alt}`;
  $('status').textContent='有素材加载失败，原位置已显示占位；请检查素材文件。';$('status').classList.add('pending');
  ready();
 },{once:true});});ready();
 resizeObserver?.disconnect();resizeObserver=new ResizeObserver(fitBoards);document.querySelectorAll('.artboard').forEach(b=>resizeObserver.observe(b));fitBoards();
 history.replaceState(null,'',`#shot-${scene.id}`);
}
function choose(index){state.index=Math.max(0,Math.min(STORYBOARD.scenes.length-1,index));state.hidden.clear();render();}
$('prev').addEventListener('click',()=>choose(state.index-1));$('next').addEventListener('click',()=>choose(state.index+1));
select.addEventListener('change',()=>choose(Number(select.value)-1));
mode.addEventListener('change',()=>{state.mode=mode.value;render();});
$('overlay-opacity').addEventListener('input',e=>{state.opacity=Number(e.target.value)/100;$('opacity-value').value=`${e.target.value}%`;stages.querySelectorAll('.reference-image').forEach(img=>img.style.opacity=state.opacity);});
$('reset').addEventListener('click',()=>{state.hidden.clear();state.mode='layers';render();});
$('layer-list').addEventListener('change',e=>{const id=e.target.dataset.layerToggle;if(!id)return;e.target.checked?state.hidden.delete(id):state.hidden.add(id);render();document.querySelector(`[data-layer-toggle="${id}"]`)?.focus({preventScroll:true});});
$('filmstrip').addEventListener('click',e=>{const target=e.target.closest('button[data-shot]');if(target)choose(Number(target.dataset.shot)-1);});
document.addEventListener('keydown',e=>{if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;if(e.key==='ArrowLeft'){e.preventDefault();choose(state.index-1);}if(e.key==='ArrowRight'){e.preventDefault();choose(state.index+1);}});
render();
