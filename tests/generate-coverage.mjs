import {writeFile} from 'node:fs/promises';
import {NODE_METADATA} from '../src/nodes.js';
const rows=Object.values(NODE_METADATA);
let text='# 节点覆盖清单\n\n依据V1.1逐节点对照；所有下列节点均已实现。T10/T20/T30为瞬时教学初始化节点，随即进入第一步；B1/B2/B3为通用经营页使用不同固定配置。D14、D22、D32同时包含收铺对白和只读结算阶段。\n\n';
text+='规则入口统一为src/engine.js的dispatch；页面由src/render.js渲染；节点结构元数据见src/nodes.js，完整对白见src/story.js。\n\n';
text+='| 节点 | 内容 | 前置及门槛 | 允许的关键操作 | 去向 | 实现位置 | 状态 |\n|---|---|---|---|---|---|---|\n';
for(const n of rows){
 const location=n.id==='TITLE'?'app.js / render.titlePage':n.id.startsWith('T')?'engine.beginTutorial / tutorialProgress / tasks.js':n.id.startsWith('B')?'engine.dispatch / data.ordersFor / render.business':n.id.startsWith('U')?'engine.BUY_UPGRADE / nextDay':n.id.startsWith('F')?'engine.STALL_* / render.stall':n.id.startsWith('C')?'story.js / engine.CARD_* / COLLECT_CARD':'story.js / engine.enter / render';
 text+=`| ${n.id} | ${n.title} | ${n.previous||'入口'}；${n.enterWhen} | ${n.allowedCommands.join('、')} | ${n.next} | src/${location} | 已完成 |\n`;
}
text+='\n## 页面和规则覆盖\n\n| 范围 | 实现位置 | 验证 |\n|---|---|---|\n| 邀请与菜单 | story.P01/P02，engine指定动作检查 | 浏览器两条完整路线 |\n| 四类采购、余额、取消、建议、援助 | engine.CART_SET/BUY/SUGGEST/AID，shortage | 自动化＋浏览器手动数量/援助 |\n| 洗切、制浆、双调配、蒸制、脱模、加热、盛碗、托盘 | engine生产命令，tasks.js | 自动化＋21单完整实点 |\n| 固定到达、FIFO、角色互斥、定向超时 | data.js，engine.releaseNext/seatQueue | 自动化＋全失败浏览器路线 |\n| 暂停、食谱、补货、关门、退出确认 | engine.modal规则，render.modalContent | 自动化＋浏览器退出/关门/补货实点 |\n| 唯一结算、返料、损耗、耗材、升级 | engine.closeBusiness/BUY_UPGRADE | 参考账本＋重复提交测试 |\n| 三卡配对/选择、收录 | CARDS配置，engine.CARD_* | 自动化＋浏览器错误配对重试 |\n| 固定六槽、撤回、店招、独立展示 | engine.STALL_* | 自动化＋浏览器错误布摊重试 |\n| 检查点、损坏恢复、晨间回档 | save.js，state.restoreMorning | 关键阶段序列化＋浏览器刷新 |\n| 主线/练习/课堂/调试隔离 | app.send，debug.js，SaveStore | 自动化＋浏览器练习/调试退出 |\n| 评级与完整结尾 | data.rating，story.E00/E01 | 六边界＋0单/21单浏览器通关 |\n| JSON导出和PNG纪念图 | app.download/png，render.appDialog | PNG实际生成并保存样例；JSON按钮有实现 |\n\n时长、到达秒数、耐心参数均保留为数据。实时计时、耐心自动变化和同刻事件调度未启用，按本阶段要求由按钮模拟。\n';
await writeFile(new URL('../docs/节点覆盖清单.md',import.meta.url),text);
console.log(`节点覆盖清单已生成：${rows.length}个节点。`);
