import {dispatch as legacy,foods,allIngredients} from './legacy-engine.js';
import {dispatchInteractive,shortage} from './interactive-engine.js';
export {foods,allIngredients,shortage};
export function dispatch(s,c,a={},meta={}){return s.interactionVersion===2||c.startsWith('WS_')||c.startsWith('RT_')?dispatchInteractive(s,c,a,meta):legacy(s,c,a,meta);}
