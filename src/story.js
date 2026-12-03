// Exact dialogue from V1.1. Each record is one displayed sentence/utterance.
const l=(who,text,action=null,label=null)=>({who,text,action,label});
export const STORIES = {
 P00:{title:'新游戏与玩家身份',next:'P01',lines:[l('系统','你将扮演小禾，回到雁荡山下，和外婆一起经营石斛小铺。','NEXT','回到小铺')]},
 P01:{title:'回到小铺与小集邀请',next:'P02',lines:[
 l('旁白','假期里，小禾回到雁荡山下的家。外婆的小食铺歇业了一阵，旧招牌还挂在门口。小禾想进去看看，也陪外婆待上几天。'),
 l('小禾','外婆，我回来了！招牌还在呢，最近没开店吗？'),l('外婆','回来啦。一个人忙不过来，就歇了一阵。进来坐，厨房里的东西都还齐着。','ENTER_SHOP','进店'),
 l('小禾','这是给谁的？'),l('外婆','给咱们小铺的。三天后，山下要办个小集，问我们要不要摆个试吃摊。我还没拿定主意。','VIEW_INVITATION','查看邀请'),
 l('邀请','山下小集试吃摊邀请｜时间：第四天上午｜请准备自家小食，并向来客简单介绍食物与原料。'),l('系统','从今天起，还有三天可以准备。','KEEP_INVITATION','收好邀请')]},
 P02:{title:'约定三天试营业',next:'T10',lines:[
 l('小禾','那我们先试着开三天吧，我来帮忙。等小集开始，就把这三天学会的带过去。'),l('外婆','好。不过先别急着开门，要先学会做。'),
 l('外婆','做给人吃，要把味道做好；客人问起来，也要说清原料从哪儿来。'),l('小禾','那就一天学一道，再把来历记下来。'),
 l('外婆','今天先学清饮，明天添米糕，第三天试菌菇羹。三天收铺后，把介绍也理清楚，第四天上午再去小集。','VIEW_MENU','查看菜单'),
 l('菜单','第一天学清饮；第二天学米糕；第三天学菌菇羹。'),l('系统','试营业三天，整理三张来历卡，为小集试吃摊做准备。'),
 l('外婆','我先拿一份鲜茎和糖浆，陪你做杯微甜的。练习这份不算开店用的，学会了再去备货。'),l('小禾','好，先从这一杯开始。','BEGIN_TUTORIAL','先学第一杯')]},
 D10:{title:'林姨送来供货单',next:'D11',lines:[l('林姨','听说你们要开门，我把今天能供的原料列好了。'),l('小禾','我先按今天的单子备，免得一上来买多。'),l('林姨','行。鲜茎从哪儿来，收铺后我再跟你细讲。','NEXT','进入采购页')]},
 D12:{title:'正式开门',next:'B1',lines:[l('外婆','先看客人要哪一杯，别急着把糖都加上。'),l('小禾','记住了。先接单，再安排手里的活。','OPEN','开始营业')]},
 D13:{title:'营业结束',next:'D14',lines:[l('外婆','今天先到这里。做了多少、剩了什么，咱们一起看看。')]},
 D14:{title:'第一次对账',next:'SETTLE',lines:[l('小禾','刚才只顾着看杯子，现在才顾得上看账。'),l('外婆','别只看收了多少，也看看买了多少、剩了多少。','NEXT','查看结算')]},
 C10:{title:'林姨解释原料来处',next:'CARD_ORIGIN',lines:[l('林姨','刚才忙，没顾上说。供货记录里，来处和原料名称得记清楚。'),l('小禾','那这张卡就先把这两件事写明白。'),l('林姨','对。认清手里的鲜条，也记下它从哪儿来。','NEXT','整理原料来处卡')]},
 C11:{title:'收录原料来处卡',next:'U1',lines:[l('卡片','原料：铁皮石斛鲜茎。故事供货来处：乐清，人工种植供货。供货者：林姨。收货时先核对名称与来处。'),l('外婆','明天添一份米糕。先学会做，再开门。','COLLECT_CARD','收录卡片')]},
 U1:{title:'第一晚选择改进',next:'UPGRADE',lines:[l('外婆','手里留些周转的钱。想改哪一处，也可以先看看。'),l('小禾','先看明天最用得上的；不买也能开店。','NEXT','查看升级')]},
 D20:{title:'雨天添一道点心',next:'T20',lines:[l('小禾','今天下雨，还开吗？'),l('外婆','照常开。多一份能带走的点心，客人也多一个选择。'),l('小禾','昨天是杯里的，今天试试碟里的。','VIEW_RECIPE','查看米糕食谱')]},
 D22:{title:'第二天收铺',next:'SETTLE',lines:[l('小禾','今天得两边看着，比昨天忙多了。'),l('外婆','你已经知道哪一步该先做。咱们把账收好，再听陈叔讲讲原料。','NEXT','查看结算')]},
 C20:{title:'陈叔带来样品说明',next:'SAMPLES',lines:[l('陈叔','你们今天用的鲜条，和这份样品，外形差得挺多吧。'),l('小禾','这是枫斗？那做小食之前，也都要先做成这样吗？'),l('陈叔','不能这样理解。鲜条和加工样品要分清，加工后的去向也不能混着说。','NEXT','查看两张样品说明')]},
 C22:{title:'收录加工去向卡',next:'U2',lines:[l('卡片','鲜条与枫斗是不同形态。本店玩法使用经处理鲜茎形成的公共基底；不把“先做枫斗”设置为所有食品的必经步骤。具体加工知识见资料页。'),l('小禾','我明白了。不能因为都叫石斛，就把步骤说成一样。'),l('陈叔','分得清，再讲给客人听。','COLLECT_CARD','收录卡片')]},
 U2:{title:'第二晚选择改进',next:'UPGRADE',lines:[l('外婆','明天三样都上，要留心设备和托盘。'),l('小禾','我先把最容易堵住的地方理顺。','NEXT','查看升级')]},
 D30:{title:'最后一次试营业',next:'T30',lines:[l('外婆','明早就去小集。今天三样都试一遍，晚上再把介绍整理好。'),l('小禾','清饮、米糕，再加一碗热的。'),l('外婆','先学会这碗菌菇羹，再开门。','VIEW_RECIPE','查看羹汤食谱')]},
 D31:{title:'最后一天备货',next:'PREP3',lines:[l('小禾','今天三样都有，基底和各自的配料得分开算。'),l('外婆','剩下的先用上，缺多少再补多少。','NEXT','进入采购页')]},
 D32:{title:'最后一晚收铺',next:'SETTLE',lines:[l('小禾','三天都试过了。味道怎么做，我知道了；人家问起来，还得说得清。'),l('外婆','把账收好，再把那三张介绍理一理。','NEXT','查看结算')]},
 C30:{title:'阿岚问起这份小食',next:'C31',lines:[l('阿岚','我想问问，这几样是这里一直流传下来的老吃法吗？'),l('小禾','我们是在原料基础上设计的当代小食，不能说成一直流传的固定配方。'),l('阿岚','那也挺好。我想知道的，就是它从哪儿来，又怎么成了眼前这一份。','NEXT','整理菜单介绍')]},
 C32:{title:'收录当代小食卡',next:'F00',lines:[l('卡片','本店三款食品是围绕石斛原料设计的当代创意小食。食谱与制作时长为游戏简化，不作为现实制作或食用指南；不以治疗效果作为售卖承诺。'),l('小禾','原料的来处、加工的区别、我们自己的创意，这回都能分开讲了。'),l('外婆','三张都齐了。明天一早，咱们带着这三张介绍去小集。','COLLECT_CARD','收录卡片')]},
 F00:{title:'第四天 · 小集布摊',next:'F01',lines:[l('旁白','第四天上午，山下小集。'),l('小禾','外婆，今天展示用的样品准备好了吗？'),l('外婆','都备好了。你把三款和三张说明摆清楚就好。','NEXT','开始整理展示摊位')]},
 E00:{title:'带着介绍参加小集',next:'E01',lines:[l('系统','摊位摆好了，熟悉的客人也来了。'),l('周伯','这回不光能点吃的，旁边还有介绍。'),l('林姨','原料的来处，你们记清楚了。'),l('陈叔','鲜条和加工样品，也分明白了。'),l('阿岚','我再来，就知道怎么向朋友介绍了。')]},
 E01:{title:'回应三天的经营',next:'RESULT',lines:[l('外婆','这回人家问，你知道怎么讲了。'),l('小禾','不只是把东西做出来，也把来处和做法讲清楚了。')]}
};
export const TUTORIAL_TEXT = {
 T11:['外婆','先洗切这一份鲜茎。'],T12:['外婆','处理好，再送进制浆机。'],T13:['外婆','这一杯做微甜，先把口味选好。'],T14:['外婆','一份基底，再加一份糖浆。'],T15:['小禾','这样就齐了。'],T16:['外婆','先给我尝尝。'],T17:['外婆','这一杯做好了。给客人做时，还得看他要不要糖。'],
 T21:['外婆','先选米糕，再把三样配齐。'],T22:['外婆','配齐再送进蒸制设备。'],T23:['外婆','这边蒸着，手可以腾出来。开店时还能做另一单。'],T24:['外婆','还差取出来这一步。'],T25:['小禾','这一份也能出餐了。'],
 T31:['外婆','先把两份配齐。'],T32:['系统','把完整配料送入空加热设备。'],T33:['外婆','加热好了，还要盛出来。'],T34:['系统','将最终成品交给外婆的教学交付位。']
};
export const TUTORIAL_TASK = {
 T11:'选鲜茎，放入洗切区，开始并完成洗切',T12:'选处理后鲜茎，放入制浆机，开始并完成制浆',T13:'在调配区A选择微甜清饮',T14:'依次加入公共基底1、糖浆1',T15:'开始并完成调配',T16:'选微甜清饮，交给外婆教学位',T17:'确认配方区别并结束教学',
 T21:'在调配区选择米糕，配齐三份原料',T22:'将完整配料送入空蒸制设备',T23:'手动完成蒸制任务；调配区现已空闲',T24:'开始并完成脱模',T25:'选米糕交给外婆教学位',T31:'选择菌菇羹，加入基底和汤底',T32:'将完整配料送入加热设备并完成加热',T33:'开始并完成盛碗',T34:'选菌菇羹交给外婆教学位'
};
export function storyLines(s){
 if(s.node==='C30')return [s.flags.questionSeen?l('小禾','刚才那个问题，我想好怎么回答了'):l('阿岚','这杯里用的就是石斛吗'),...STORIES.C30.lines];
 if(s.node==='E01')return [...STORIES.E01.lines,...s.ratingLines.map((text,i)=>l(i?'外婆':'小禾',text))];
 return (STORIES[s.node]?.lines||[]).filter((step)=>s.presentationVersion<5||s.presentationVersion==null||keepPresentationLine(s.node,step,s.presentationVersion));
}

// Keep the wording; split multi-sentence utterances so the screen shows one sentence.
export const splitSentences = text=>text.match(/[^。！？]+[。！？]?/gu)||[text];
for(const node of Object.values(STORIES))node.lines=node.lines.flatMap(step=>{
 const parts=splitSentences(step.text);return parts.map((text,i)=>({...step,text,action:i===parts.length-1?step.action:null,label:i===parts.length-1?step.label:null}));
});

export const PREP_INTRO={1:'今日建议：鲜茎3、糖浆3，共15斛币。',2:'零库存需求：鲜茎3、糖浆4、米粉3，共25。已有采购单位先抵扣。',3:'零库存建议：鲜茎5、糖浆5、米粉3、菌菇汤底3，共46。已有采购单位先抵扣。'};

export const REMOVED_PROCESS_LINE='本店玩法使用经处理鲜茎形成的公共基底；不把“先做枫斗”设置为所有食品的必经步骤。';
export function keepPresentationLine(node,step,version=6){return !(node==='C11'&&step.who==='卡片')&&!(node==='C22'&&(step.text==='具体加工知识见资料页。'||version>=6&&step.text===REMOVED_PROCESS_LINE));}
export function migratePresentation(s){
 const version=s.presentationVersion||0;if(version>=6)return;
 if(s.stage==='STORY'&&['C11','C22'].includes(s.node)){
  const original=STORIES[s.node].lines,old=version>=5?original.filter(step=>keepPresentationLine(s.node,step,5)):original,index=Math.max(0,s.line||0),kept=old.filter(step=>keepPresentationLine(s.node,step,6));
  s.line=Math.min(old.slice(0,index).filter(step=>keepPresentationLine(s.node,step,6)).length,kept.length-1);
 }
 s.presentationVersion=6;
}
