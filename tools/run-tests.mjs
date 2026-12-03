import {readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const files=readdirSync(new URL('../tests/',import.meta.url)).filter(n=>n.endsWith('.test.mjs')&&n!=='browser.test.mjs').map(n=>'tests/'+n);
const result=spawnSync(process.execPath,['--test',...files],{stdio:'inherit',cwd:new URL('../',import.meta.url)});
process.exit(result.status??1);
