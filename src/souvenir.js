import {STORYBOARD as SB} from './scenes/layouts.js';
import {WORKSHOP as W} from './scenes/workshop-layout.js';
import {gameScenePlan} from './scenes/game-scenes.js';
import {DISPLAY_RECTS} from './stage-view.js';
import {rating,STALL} from './data.js';
import {totalCompleted} from './state.js';
export function drawFittedText(ctx,text,x,y,maxWidth,size=14,weight=''){let n=size;do{ctx.font=`${weight} ${n}px Microsoft YaHei`.trim();if(ctx.measureText(text).width<=maxWidth)break;n-=.5;}while(n>8);ctx.fillText(text,x,y,maxWidth);return n;}
export async function createSouvenir(state){
 const plan=gameScenePlan({...state,stage:'RESULT'}),images=new Map();
 const load=async src=>{if(images.has(src))return images.get(src);const img=new Image();img.src=src;await img.decode();images.set(src,img);return img;};
 await Promise.all([...plan.layers.map(l=>SB.assets[l.assetId]?.src),...['drink','cake','soup'].map(k=>W.assets[k].src)].filter(Boolean).map(load));
 const canvas=document.createElement('canvas');canvas.width=1475;canvas.height=830;const ctx=canvas.getContext('2d');ctx.scale(1475/983,830/553);ctx.fillStyle='#fffdf2';ctx.fillRect(0,0,983,553);
 ctx.save();ctx.scale(983/plan.scene.width,553/plan.scene.height);
 for(const l of plan.layers){if(!l.assetId?.startsWith('scene.')&&!l.assetId?.startsWith('actor.'))continue;const a=SB.assets[l.assetId],[x,y,r,b]=l.crop;ctx.save();ctx.transform(...l.matrix);ctx.drawImage(images.get(a.src),x,y,r-x,b-y,0,0,r-x,b-y);ctx.restore();}ctx.restore();
 STALL.forEach((name,i)=>{if(state.stall.layout[i]!==i)return;const [x,y,w,h]=DISPLAY_RECTS[i];if(i<3){const a=W.assets[['drink','cake','soup'][i]],[l,t,r,b]=a.crop,scale=Math.min(w/(r-l),h/(b-t)),dw=(r-l)*scale,dh=(b-t)*scale;ctx.drawImage(images.get(a.src),l,t,r-l,b-t,x+(w-dw)/2,y+h-dh,dw,dh);}else{ctx.fillStyle='#fff9e8';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#826d47';ctx.setLineDash([3,3]);ctx.strokeRect(x,y,w,h);ctx.setLineDash([]);ctx.textAlign='center';ctx.fillStyle='#493721';ctx.font='bold 11px Microsoft YaHei';ctx.fillText(name,x+w/2,y+18);ctx.font='8px Microsoft YaHei';ctx.fillText('卡片素材占位',x+w/2,y+33);}});
 ctx.fillStyle='#fff9e8ed';ctx.fillRect(35,30,218,153);ctx.strokeStyle='#866d43';ctx.strokeRect(35,30,218,153);ctx.textAlign='left';ctx.fillStyle='#493721';drawFittedText(ctx,'石斛小铺 · 小集纪念',48,66,192,20,'bold');ctx.font='18px Microsoft YaHei';ctx.fillText(rating(totalCompleted(state)),48,100);ctx.font='14px Microsoft YaHei';drawFittedText(ctx,`完成 ${totalCompleted(state)}/21 单 · 现金 ${state.cash} 斛币`,48,129,192,14);ctx.fillText('三张来历卡已收录',48,155);
 return canvas.toDataURL('image/png');
}
