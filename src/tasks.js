import {RECIPES} from './data.js';
import {idle} from './state.js';
// A timer adapter can emit this same event after duration instead of the manual request.
export function requestTaskCompletion(world,machine,taskId){
 const m=world.machines[machine];
 if(!m||m.status!=='processing'||!m.job||m.job.id!==taskId)throw Error('只有已经开始且仍有效的任务才能完成');
 return {type:'TASK_FINISHED',machine,taskId};
}
// Separate settlement rejects stale task IDs and consumes each task once.
export function settleTaskCompletion(world,event,createId){
 const m=world.machines[event.machine];
 if(m?.status!=='processing'||m.job?.id!==event.taskId)throw Error('任务已结算或不存在');
 const type=m.job.type;m.job=null;
 if(type==='wash'){m.status='processed';return;}
 if(type==='pulp'){world.base+=2;world.machines[event.machine]=idle();return;}
 if(type==='cake'){m.status='await-unmold';return;}
 if(type==='soup'){m.status='await-bowl';return;}
 m.status='ready';m.food={id:createId('food'),recipe:m.recipe};
 if(!RECIPES[m.recipe])throw Error('任务食谱无效');
}
