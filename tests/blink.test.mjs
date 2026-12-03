import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createBlinkClock} from '../src/blink-clock.js';
import {BLINK_ASSETS} from '../src/blink-assets.js';
import {STORYBOARD} from '../src/scenes/layouts.js';
function scheduler(){let time=0,serial=0;const tasks=new Map();return {tasks,schedule(fn,ms){const id=++serial;tasks.set(id,{fn,due:time+ms});return id;},cancel(id){tasks.delete(id);},advance(ms){const until=time+ms;for(;;){const next=[...tasks].sort((a,b)=>a[1].due-b[1].due)[0];if(!next||next[1].due>until)break;time=next[1].due;tasks.delete(next[0]);next[1].fn();}time=until;}};}
test('眨眼按半睁、闭眼、半睁、睁眼顺序，无每帧轮询',()=>{
 const s=scheduler(),frames=[],clock=createBlinkClock({...s,random:()=>0,setFrame:f=>frames.push(f)});
 clock.resume();assert.equal(s.tasks.size,1);s.advance(2999);assert.deepEqual(frames,[]);
 s.advance(1);assert.deepEqual(frames,['half']);s.advance(55);assert.equal(frames.at(-1),'closed');s.advance(85);assert.equal(frames.at(-1),'half');s.advance(45);assert.equal(frames.at(-1),'open');assert.equal(s.tasks.size,1);clock.destroy();assert.equal(s.tasks.size,0);
});
test('对白重绘重复resume不重置眨眼，暂停立即睁眼且恢复不补播',()=>{
 const s=scheduler(),frames=[],clock=createBlinkClock({...s,random:()=>0,setFrame:f=>frames.push(f)});
 clock.resume();s.advance(2000);clock.resume();s.advance(1000);assert.equal(frames.at(-1),'half');
 clock.pause();assert.equal(frames.at(-1),'open');assert.equal(s.tasks.size,0);s.advance(90000);assert.equal(frames.at(-1),'open');clock.resume();s.advance(2999);assert.equal(frames.at(-1),'open');s.advance(1);assert.equal(frames.at(-1),'half');clock.destroy();
});
test('不同人物独立计时，退出后不再回调',()=>{
 const s=scheduler(),a=[],b=[];const one=createBlinkClock({...s,random:()=>0,setFrame:f=>a.push(f)}),two=createBlinkClock({...s,random:()=>.7,role:'grandma',setFrame:f=>b.push(f)});
 one.resume();two.resume();s.advance(3100);assert.ok(a.includes('closed'));assert.deepEqual(b,[]);one.destroy();const length=a.length;s.advance(3000);assert.equal(a.length,length);assert.ok(b.includes('closed'));two.destroy();two.resume();assert.equal(s.tasks.size,0);
});
test('20个现用造型逐一匹配原素材，40帧原样复制且眼区不越界',()=>{
 const manifest=JSON.parse(readFileSync(new URL('../assets/blinks/manifest.json',import.meta.url)));
 assert.equal(Object.keys(BLINK_ASSETS).length,20);assert.equal(manifest.matched.length,20);assert.equal(manifest.unused.length,9);
 for(const [id,a] of Object.entries(BLINK_ASSETS)){
  const original=STORYBOARD.assets[id],record=manifest.matched.find(r=>r.id===id);assert.ok(original&&record);assert.deepEqual(a.size,original.size);
  const [x,y,w,h]=a.eyeRect;assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=a.size[0]&&y+h<=a.size[1]);
  for(const frame of ['half','closed']){const file=readFileSync(new URL('../'+a[frame],import.meta.url));assert.equal(file.readUInt32BE(16),a.size[0]);assert.equal(file.readUInt32BE(20),a.size[1]);assert.equal(createHash('sha256').update(file).digest('hex'),record.frames[frame].sha256);}
 }
 assert.deepEqual(manifest.missing.map(a=>a.id),['actor.lan.think']);assert.equal(BLINK_ASSETS['actor.lan.think'],undefined);
});
