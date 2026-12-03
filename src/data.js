export const VERSION = 1;
export const MATERIALS = {stem:{name:'鲜茎',price:4},syrup:{name:'糖浆',price:1},flour:{name:'米粉',price:3},broth:{name:'菌菇原料',price:4}};
export const NAMES = {...Object.fromEntries(Object.entries(MATERIALS).map(([k,v])=>[k,v.name])),base:'公共基底',processed:'处理后鲜茎'};
export const RECIPES = {
 plain:{name:'无糖清饮',kind:'drink',sweet:'无糖',price:12,ingredients:{base:1},duration:2},
 sweet:{name:'微甜清饮',kind:'drink',sweet:'微甜',price:12,ingredients:{base:1,syrup:1},duration:2},
 cake:{name:'米糕',kind:'cake',price:18,ingredients:{base:1,flour:1,syrup:1},duration:16,finishDuration:2},
 soup:{name:'菌菇羹',kind:'soup',price:20,ingredients:{base:1,broth:1},duration:12,finishDuration:2}
};
export const EQUIPMENT = {wash:'洗切区',pulp:'制浆机',A:'调配区A',B:'调配区B',steamer:'蒸制设备',heater:'加热设备'};
export const DURATIONS = {wash:2,pulp:6,drink:2,cake:16,unmold:2,soup:12,bowl:2};
export const UPGRADES = {
 pulp:{name:'顺手制浆机',price:30,effect:'制浆6秒变4秒，洗切仍2秒'},
 tray:{name:'加宽成品托盘',price:25,effect:'成品托盘1格变2格'},
 steam:{name:'保温蒸制设备',price:40,effect:'蒸制16秒变12秒，完成后直接取餐'}
};
export const DAY_CONFIG = {1:{duration:180,patience:60,warning:20,seats:2,recommended:4},2:{duration:210,patience:75,warning:25,seats:2,recommended:4},3:{duration:240,patience:90,warning:30,seats:3,recommended:6}};
const rows = {
 1:[[0,'周伯','plain','开门了？那就先来一杯不加糖的。'],[22,'阿岚','sweet','第一次喝，来一杯微甜的。'],[44,'周伯','plain','还是不加糖，喝着清爽。'],[66,'阿岚','sweet','这杯也要微甜。'],[88,'周伯','plain','慢慢来，我这杯不加糖。'],[110,'阿岚','sweet','最后再来一杯微甜的。']],
 2:[[0,'阿岚','plain','今天想试试不加糖的。'],[15,'周伯','cake','添新点心了？来一份。'],[35,'阿岚','sweet','这杯要微甜。'],[60,'周伯','cake','再带一份米糕回去。'],[85,'阿岚','plain','还是来杯不加糖的。'],[110,'周伯','cake','这份也帮我留好。']],
 3:[[0,'阿岚','sweet','这杯里用的就是石斛吗？'],[12,'周伯','cake','米糕来一份。'],[24,'陈叔','soup','新添了热的？我尝一碗。'],[50,'阿岚','plain','这杯不加糖。'],[65,'周伯','cake','还是这份点心。'],[80,'陈叔','soup','再带一碗。'],[110,'阿岚','sweet','微甜的，再来一杯。'],[125,'周伯','cake','最后一份，带回家。'],[140,'陈叔','soup','这一碗也帮我装好。']]
};
export const ordersFor = day=>rows[day].map(([arrival,customer,recipe,quote],i)=>({id:`D${day}-${String(i+1).padStart(2,'0')}`,arrival,customer,recipe,quote,status:'unreleased'}));
export const CARDS = {
 origin:{id:'card-origin',name:'原料来处',text:'原料：铁皮石斛鲜茎。故事供货来处：乐清，人工种植供货。供货者：林姨。收货时先核对名称与来处。',items:['铁皮石斛鲜茎','乐清·人工种植供货','林姨：先记清来处，再收好原料'],slots:['原料名称','故事供货来处','供货者留言']},
 process:{id:'card-process',name:'加工去向',text:'鲜条与枫斗是不同形态。本店玩法使用经处理鲜茎形成的公共基底；不把“先做枫斗”设置为所有食品的必经步骤。具体加工知识见资料页。',items:['鲜条','枫斗'],slots:['茎段形态','加工后的卷曲形态']},
 food:{id:'card-food',name:'当代小食',text:'本店三款食品是围绕石斛原料设计的当代创意小食。食谱与制作时长为游戏简化，不作为现实制作或食用指南；不以治疗效果作为售卖承诺。',items:['本店围绕石斛原料设计的当代创意小食','已经流传千年的本店三道固定配方','吃完就能治病']}
};
export const STALL = ['清饮','米糕','菌菇羹','原料来处','加工去向','当代小食'];
export const rating = n=>n>=18?'忙得漂亮':n>=13?'渐入佳境':'第一回开店';
export const RATING_LINES = {忙得漂亮:['几处设备轮着用，今天终于顺起来了。','手脚利落，话也讲得明白。'],渐入佳境:['有几单没赶上，不过比刚开门时有数了。','找到节奏，再慢慢练。'],第一回开店:['还会忙乱，下一回我想把顺序排好。','三样都学过了，重新来一遍就更熟。']};
export const emptyInventory = ()=>({stem:0,syrup:0,flour:0,broth:0});
export const cost = quantities=>Object.entries(quantities).reduce((s,[k,v])=>s+MATERIALS[k].price*v,0);
