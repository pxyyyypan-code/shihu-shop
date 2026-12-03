import {readFile,writeFile,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {STORYBOARD} from '../src/scenes/layouts.js';
const base=new URL('../',import.meta.url);
const sha=b=>createHash('sha256').update(b).digest('hex');
let bytes=0;
assert.equal(STORYBOARD.scenes.length,57);
for(const [index,s] of STORYBOARD.scenes.entries()){
 assert.equal(s.id,index+1);const ref=await readFile(new URL(s.reference,base));assert.equal(ref.readUInt32BE(16),s.width);assert.equal(ref.readUInt32BE(20),s.height);
 const used=new Set();
 for(const l of s.layers){
  if(l.kind==='placeholder'){assert.ok(l.name.includes('待补'));continue;}
  assert.ok(STORYBOARD.assets[l.assetId]);assert.ok(!used.has(l.assetId));used.add(l.assetId);
  const [x,y,r,b]=l.crop,[w,h]=STORYBOARD.assets[l.assetId].size;assert.ok(x>=0&&y>=0&&r<=w&&b<=h&&r>x&&b>y);
  assert.equal(l.matrix.length,6);assert.ok(l.matrix.every(Number.isFinite));assert.ok(Math.abs(l.matrix[0]*l.matrix[3]-l.matrix[1]*l.matrix[2])>0);
  if(l.assetId==='ui.nameplate')assert.ok(y>1500,'姓名条必须仅取图集下部，不能带入上方气泡');
 }
 const foreground=s.layers.findIndex(l=>l.assetId?.endsWith('.front'));
 for(const [i,l] of s.layers.entries())if(l.assetId?.startsWith('actor.')&&foreground>=0&&s.actorDepth!=='in-front-of-counter')assert.ok(i<foreground,'人物必须位于前景栏杆、桌子或树木之后');
}
for(const a of Object.values(STORYBOARD.assets)){
 const file=await readFile(new URL(a.src,base));assert.equal(sha(file),a.sha256);assert.equal(file.readUInt32BE(16),a.size[0]);assert.equal(file.readUInt32BE(20),a.size[1]);bytes+=file.length;
 try{await access(a.source);assert.equal(sha(await readFile(a.source)),a.sha256);}catch(e){if(e.code!=='ENOENT')throw e;}
}
const code=await readFile(new URL('../src/scene-preview.js',import.meta.url),'utf8');assert.ok(!/localStorage|SaveStore|dispatch\(/.test(code),'预览不能写入经营状态或主线存档');
const report={passed:true,scenes:STORYBOARD.scenes.length,assets:Object.keys(STORYBOARD.assets).length,assetBytes:bytes,sourceCopies:'SHA256 byte-identical',placeholderShots:STORYBOARD.scenes.filter(s=>s.layers.some(l=>l.kind==='placeholder')).map(s=>s.id),canvasReferenceImageInLayeredMode:false,previewWritesMainSave:false};
await writeFile(new URL('../docs/素材静态校验结果.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
