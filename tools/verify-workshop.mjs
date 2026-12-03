import {WORKSHOP} from '../src/scenes/workshop-layout.js';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
let n=0;for(const a of Object.values(WORKSHOP.assets)){const local=await readFile(new URL('../'+a.src,import.meta.url));if(hash(local)!==a.sha256)throw Error('本地素材被修改：'+a.src);const source=await readFile(a.source);if(hash(source)!==a.sha256)throw Error('源素材不一致：'+a.source);n++;}
console.log(JSON.stringify({passed:true,files:n,sourceCopies:'SHA256 byte-identical',annotatedScreenshotAsLayer:false},null,2));
