import { MAP_BY_ID } from './config';
import type {
  DishEventConfig,
  DishEventId,
  FactionId,
  MapId,
  MutationType,
  ResolvedEventView,
  StoryFlag,
  WeatherType,
} from './types';

/**
 * 36 个具象化培养皿事件：
 * - 前 6 个为【实时局势危机事件】，直接由皿内真实发生的饥荒/瘟疫/宣战/山火/传奇/暴动触发！
 * - 所有文案使用 {F1}/{F2} 占位符，弹出时自动绑定当前地图活着的真实族群名，彻底告别宽泛黑箱！
 * - 带有 defaultChoiceId：若玩家不点顶部提醒条，超时后按“放任演化”自然生效，绝不卡死操作。
 */
export const EVENTS: DishEventConfig[] = [
  // =========================================================================
  // 6 个实时局势危机事件（由皿内真实灾难/冲突直接触发）
  // =========================================================================
  {
    id: 'crisis_famine_raid',
    isCrisis: true,
    defaultChoiceId: 'watch_starve',
    chainLabel: '🚨 紧急局势 · 饥荒警报',
    title: '【{F1}·断粮抢仓】',
    desc: '{F1}粮仓濒临见底，已有族人饿得走不动路！酋长正集结饿民，准备越界强抢{F2}的粮食。',
    choices: [
      { id: 'drop_grain', label: '天降神粮救济{F1}', effectSummary: '{F1}立刻+52🌾  新垦农田  躁动-22  ★回馈', costFaith: 16 },
      { id: 'arm_raid', label: '暗中递上火把促成抢粮', effectSummary: '★+14  ◈+58  {F1}立刻向{F2}宣战冲锋!' },
      { id: 'watch_starve', label: '冷眼旁观（默认）', effectSummary: '免费  饥荒持续恶化，{F1}面临饿死或暴动风险' },
    ],
  },
  {
    id: 'crisis_plague_outbreak',
    isCrisis: true,
    defaultChoiceId: 'let_evolve',
    chainLabel: '🚨 紧急局势 · 瘟疫蔓延',
    title: '【{F1}·绿斑瘟疫】',
    desc: '{F1}聚居地爆发接触传染的绿斑瘟疫，染病者冒绿烟咳嗽，走近谁就传给谁，再不管会清皿！',
    choices: [
      { id: 'drop_cure', label: '空投定向抗体清零瘟疫', effectSummary: '治愈全皿病患 + 赋予永久免疫  ◈+72', costFaith: 20 },
      { id: 'quarantine_burn', label: '焦土隔离焚烧病源', effectSummary: '免费  立刻清除多数病源，但原地起小火、躁动+16' },
      { id: 'let_evolve', label: '放任自然筛选（默认）', effectSummary: '免费  瘟疫继续传染，极少数幸存者会变异出孢子抗性' },
    ],
  },
  {
    id: 'crisis_border_war',
    isCrisis: true,
    defaultChoiceId: 'watch_war',
    chainLabel: '🚨 紧急局势 · 全面开战',
    title: '【{F1}向{F2}全面宣战】',
    desc: '{F1}与{F2}为争地盘和粮仓彻底撕破脸，双方武装士兵已持矛列阵，随时可能灭族吞并！',
    choices: [
      { id: 'arm_attacker', label: '赐予{F1}铁矛强军助战', effectSummary: '{F1}战力暴涨、建哨塔  ◈+78  分裂+16', costFaith: 14 },
      { id: 'ceasefire', label: '降下极光强制停火和谈', effectSummary: '立刻停战  双族各+22🌾  躁动-24', costFaith: 18 },
      { id: 'watch_war', label: '坐山观虎斗（默认）', effectSummary: '★+12  战火升级，直到一方被吞并或力竭议和' },
    ],
  },
  {
    id: 'crisis_wildfire_panic',
    isCrisis: true,
    defaultChoiceId: 'let_burn',
    chainLabel: '🚨 紧急局势 · 山火逼城',
    title: '【{F1}·野火烧向农田】',
    desc: '干燥烈风把山火吹向{F1}的麦田与木屋，火线正一格格逼近，居民四散奔逃！',
    choices: [
      { id: 'rain_save', label: '倾盆甘霖扑灭全皿山火', effectSummary: '全皿灭火  {F1}+28🌾并种新田  降温-7°C', costFaith: 14 },
      { id: 'firebreak', label: '强拆外围木屋挖防火带', effectSummary: '免费  扑灭全部野火，但躁动+14、损失少许建设' },
      { id: 'let_burn', label: '任由野火吞噬（默认）', effectSummary: '免费  火势扩大、升温+8°C，极易烧光农田闹饥荒' },
    ],
  },
  {
    id: 'crisis_hero_coronation',
    isCrisis: true,
    defaultChoiceId: 'rally_crusade',
    chainLabel: '👑 文明里程碑 · 传奇崛起',
    title: '【{F1}拥立传奇大首领】',
    desc: '{F1}诞生了一位战功与威望无双的金冠传奇人物！全族聚在广场高呼，邻族{F2}寝食难安。',
    choices: [
      { id: 'bless_hero', label: '赐予王权建哨塔护国', effectSummary: '{F1}获哨塔+农田  ◈+88  大英雄气势暴涨', costFaith: 14 },
      { id: 'humble_hero', label: '趁势征收供奉平衡诸族', effectSummary: '★+26  分裂-14  各族暂保均势' },
      { id: 'rally_crusade', label: '任其率军北伐开疆（默认）', effectSummary: '免费  {F1}立刻向{F2}发动征服战、◈+55' },
    ],
  },
  {
    id: 'crisis_civil_riot',
    isCrisis: true,
    defaultChoiceId: 'let_riot',
    chainLabel: '🚨 紧急局势 · 城内起义',
    title: '【{F1}·怒民举火起义】',
    desc: '{F1}怨气彻底失控！大批怒民举着火把和抗议木牌围住自家炼油厂与神殿，扬言掀翻旧秩序！',
    choices: [
      { id: 'appease_bread', label: '减负发粮安抚民心', effectSummary: '立刻平息暴乱  躁动-40  {F1}+32🌾', costFaith: 18 },
      { id: 'thunder_crackdown', label: '落雷威慑强行清场', effectSummary: '免费  立刻镇压  ◈+62  但分裂+18且玻璃裂纹+1' },
      { id: 'let_riot', label: '放任起义洗牌（默认）', effectSummary: '免费  暴民打砸建筑产★骤降，但混乱带来高额◈' },
    ],
  },

  // =========================================================================
  // 剧情链 1：陨铁神教线 (metal_shard -> chain_relic_schism -> chain_orbital_signal)
  // =========================================================================
  {
    id: 'metal_shard',
    defaultChoiceId: 'worship',
    chainLabel: '剧情链 · 陨铁之谜 1/3',
    title: '【{F1}·天降炽热陨铁】',
    desc: '一块滚烫的异星陨铁砸在{F1}与{F2}交界处，两族探子都想抢先搬回自家锻造武器。',
    mapTwists: {
      volcanic_rift: '火山地形：熔岩热炼让化验直接熔出赛博义体与 +85◈！',
      fungal_network: '菌丝网：菌丝立刻包住碎片，化验直接长出荧光菌巢！',
      ring_atoll: '环礁坛：沉入中央泻湖会直接引爆电磁风暴！',
    },
    choices: [
      { id: 'worship', label: '让{F1}封为神圣圣物', effectSummary: '★+18  分裂+16  引发两族眼红', chainNextTag: '→ 续章:圣物争夺战' },
      { id: 'study', label: '命两族合力送作坊化验', effectSummary: '◈+48~85  按当前地图触发异变', chainNextTag: '→ 续章:天外信号' },
      { id: 'buy_shield', label: '花星封装成科研样本', effectSummary: '◈+84  辐射-12  安全高产', costFaith: 24 },
    ],
  },
  {
    id: 'chain_relic_schism',
    defaultChoiceId: 'back_crusade',
    chainLabel: '剧情链 · 陨铁之谜 2/3',
    title: '【{F1}与{F2}·圣物争夺战】',
    desc: '因为上次把陨铁封为圣物，{F2}指控{F1}独吞神赐铁矿，两族士兵已在边界亮出兵器！',
    choices: [
      { id: 'split_relic', label: '强行切成两半平分', effectSummary: '分裂-18  ◈+58  双族各+18🌾', chainNextTag: '→ 终章:天外信号' },
      { id: 'back_crusade', label: '默许全面开战抢夺', effectSummary: '立刻引爆两族战争  ◈+88  分裂+24', chainNextTag: '→ 终章:天外信号' },
      { id: 'confiscate', label: '花星没收归入实验室', effectSummary: '躁动-22  ◈+68  避免流血', costFaith: 22 },
    ],
  },
  {
    id: 'chain_orbital_signal',
    defaultChoiceId: 'amplify',
    chainLabel: '剧情链 · 陨铁之谜 3/3',
    title: '【{F1}·陨铁发出天外坐标】',
    desc: '{F1}供奉的陨铁突然亮起刺眼蓝光，笔直朝培养皿玻璃外发射规律脉冲！',
    choices: [
      { id: 'decode', label: '花星架台破译星际电波', effectSummary: '◈+165  诞生赛博义体 + 霓虹尖塔!', costFaith: 34 },
      { id: 'amplify', label: '顺势放大成全皿磁暴', effectSummary: '◈+120  切磁暴天气  裂纹+1' },
      { id: 'smash', label: '当场砸碎保一方平安', effectSummary: '皿体+18%  ★+24  平息躁动' },
    ],
  },

  // =========================================================================
  // 剧情链 2：劳资与幽灵工会线 (worker_petition -> union_strike -> chain_ghost_boardroom)
  // =========================================================================
  {
    id: 'worker_petition',
    defaultChoiceId: 'ignore',
    chainLabel: '剧情链 · 劳资风波 1/3',
    title: '【{F1}·矿工举牌请愿】',
    desc: '{F1}一群浑身黑油的工匠在炼油厂外举牌抗议，要求每天多发口粮并取消通宵轮班。',
    mapTwists: {
      volcanic_rift: '火山地形：酷热让火气翻倍，无视会导致躁动 +30！',
      ring_atoll: '环礁坛：可开放免税港化解抗议并狂赚商贸熵！',
    },
    choices: [
      { id: 'grant', label: '拨款发粮并批准轮休', effectSummary: '躁动-32  {F1}+26🌾  ◈+34', costFaith: 18 },
      { id: 'ignore', label: '当背景噪音无视', effectSummary: '免费  ◈+38  躁动+20', chainNextTag: '→ 续章:全皿大罢工' },
      { id: 'speedup', label: '加发铁具强行催工', effectSummary: '◈+62  1人过劳化鬼  躁动+16', chainNextTag: '→ 续章:全皿大罢工' },
      { id: 'atoll_port', label: '环礁专属：开免税港', effectSummary: '免费  躁动-25  ◈+84  发商船', mapOnly: 'ring_atoll' },
    ],
  },
  {
    id: 'union_strike',
    defaultChoiceId: 'ghost_scab',
    chainLabel: '剧情链 · 劳资风波 2/3',
    title: '【全皿跨族大罢工】',
    desc: '{F1}带头掀翻工具，连死对头{F2}的工匠也罕见加入联合停工，广场火把通明！',
    mapTwists: {
      volcanic_rift: '火山专属：可发免费地热取暖券零成本平息并赚工业熵！',
    },
    choices: [
      { id: 'pay_bonus', label: '咬牙发奖金补口粮', effectSummary: '躁动-42  全族+24🌾  提效24秒', costFaith: 30 },
      { id: 'ghost_scab', label: '招不吃饭的幽灵顶班', effectSummary: '幽灵+2  ◈+62  活人躁动+24', chainNextTag: '→ 终章:幽灵董事会' },
      { id: 'bolt_scare', label: '落雷劈碎广场强行复工', effectSummary: '◈+66  分裂+18  裂纹+1' },
      { id: 'lava_bonus', label: '火山专属：发地热券', effectSummary: '免费  躁动-28  ◈+78', mapOnly: 'volcanic_rift' },
    ],
  },
  {
    id: 'chain_ghost_boardroom',
    defaultChoiceId: 'sign_ghost',
    chainLabel: '剧情链 · 劳资风波 3/3',
    title: '【幽灵工会接管{F1}产线】',
    desc: '不眠不休的幽灵工人在{F1}成立了董事会，宣称只要交出夜班权，从此绝不闹饥荒也不罢工。',
    choices: [
      { id: 'sign_ghost', label: '签字移交夜班管理权', effectSummary: '赠幽灵熔炉 + 幽灵+3  ◈+115!' },
      { id: 'buyout', label: '花星买断工会股权', effectSummary: '躁动清零  ◈+148  保住活人主权', costFaith: 32 },
      { id: 'banish', label: '强光驱散夜班幽灵', effectSummary: '★+28  分裂-20  全皿升温+8°C' },
    ],
  },

  // =========================================================================
  // 剧情链 3：荧光菌丝觉醒线 (spore_bloom_hint -> spore_cuisine -> chain_mycelium_hive)
  // =========================================================================
  {
    id: 'spore_bloom_hint',
    defaultChoiceId: 'let_grow',
    chainLabel: '剧情链 · 菌丝觉醒 1/3',
    title: '【{F1}·田边钻出荧光巨菇】',
    desc: '{F1}潮湿的农田边一夜冒出一片发光紫蘑菇，饥肠辘辘的村民正犹豫要不要摘来煮汤。',
    preferredMaps: ['fungal_network'],
    mapTwists: {
      fungal_network: '菌丝网加成：放任生长立刻沿地脉联网，产熵额外 +40！',
      volcanic_rift: '火山地形：火烧反而烤出焦香蘑菇赚 ★+22！',
    },
    choices: [
      { id: 'let_grow', label: '放任长成荧光菌巢', effectSummary: '赠菌巢+孢子怪  {F1}+22🌾  辐射+18', chainNextTag: '→ 续章:荧光料理' },
      { id: 'sample', label: '花星规范封存采样', effectSummary: '◈+78  辐射-10  稳健科研', costFaith: 22 },
      { id: 'burn', label: '一把火烧个干净', effectSummary: '辐射-18  升温+10°C  小心带起火星' },
    ],
  },
  {
    id: 'spore_cuisine',
    defaultChoiceId: 'national_dish',
    chainLabel: '剧情链 · 菌丝觉醒 2/3',
    title: '【{F1}·荧光菌汤救急餐】',
    desc: '{F1}把荧光蘑菇熬成翠绿大锅汤，喝完管饱还抗瘟疫，就是脑袋顶开始长小伞盖。',
    preferredMaps: ['fungal_network'],
    choices: [
      { id: 'national_dish', label: '推广为全族抗饥荒国菜', effectSummary: '3人变孢子怪  全族+30🌾  ◈+75', chainNextTag: '→ 终章:母体联网' },
      { id: 'export_rival', label: '高价倒卖给敌族{F2}', effectSummary: '★+24  分裂+18  ◈+38' },
      { id: 'ban_food', label: '贴封条全面查封', effectSummary: '辐射-18  躁动+14' },
    ],
  },
  {
    id: 'chain_mycelium_hive',
    defaultChoiceId: 'merge_mind',
    chainLabel: '剧情链 · 菌丝觉醒 3/3',
    title: '【地下菌丝吞并全皿地脉】',
    desc: '所有菌巢在地下连成了巨型神经网络，{F1}与{F2}踩在地上就能直接共享念头与抗体！',
    choices: [
      { id: 'merge_mind', label: '接入共鸣菌网', effectSummary: '◈+155  孢子怪+3  清零瘟疫与分裂!' },
      { id: 'harvest_enzyme', label: '提取高价荧光酶', effectSummary: '★+45  ◈+75  辐射-15' },
      { id: 'quarantine', label: '花星注入抑菌剂', effectSummary: '辐射-35  皿体+16%  ◈+62', costFaith: 26 },
    ],
  },

  // =========================================================================
  // 剧情链 4：玻璃外的目光线 (glass_whisper -> fourth_wall_letter -> chain_dish_telescope)
  // =========================================================================
  {
    id: 'glass_whisper',
    defaultChoiceId: 'knock',
    chainLabel: '剧情链 · 穹顶之外 1/3',
    title: '【{F1}学者发现玻璃边界】',
    desc: '{F1}的探险队走到世界尽头，伸手摸到冰冷坚硬的透明高墙，上面映出一双巨大的眼睛。',
    choices: [
      { id: 'knock', label: '轻敲玻璃回应他们', effectSummary: '◈+56  裂纹+1  全族震撼', chainNextTag: '→ 续章:第四面墙来信' },
      { id: 'haze', label: '起雾遮挡视线', effectSummary: '切浓雾  躁动-16  暂缓觉醒' },
      { id: 'gift_star', label: '花星降下幻象极光掩饰', effectSummary: '切极光  ◈+84  躁动-22', costFaith: 24 },
    ],
  },
  {
    id: 'fourth_wall_letter',
    defaultChoiceId: 'reply',
    chainLabel: '剧情链 · 穹顶之外 2/3',
    title: '【{F1}用篝火拼出求问信】',
    desc: '{F1}居民在空地用篝火拼出一行大字：“外面那位，我们是你的文明，还是实验样本？”',
    choices: [
      { id: 'reply', label: '用火光回拼“继续演化”', effectSummary: '◈+86  裂纹+1  觉醒加速', chainNextTag: '→ 终章:穹顶望远镜' },
      { id: 'send_gift', label: '花星回赠神粮与宝箱', effectSummary: '全族+35🌾  躁动-28  ◈+52', costFaith: 24 },
      { id: 'wipe_msg', label: '直接吹散篝火假装没看见', effectSummary: '躁动+20  分裂+12  ◈+38' },
    ],
  },
  {
    id: 'chain_dish_telescope',
    defaultChoiceId: 'smile',
    chainLabel: '剧情链 · 穹顶之外 3/3',
    title: '【{F1}架起对准你的望远镜】',
    desc: '{F1}的学者与义体连夜造出巨型反射镜，稳稳对准玻璃外的你——他们看清了你的界面按钮！',
    choices: [
      { id: 'smile', label: '大方点头致意', effectSummary: '◈+168  诞生义体  裂纹+1' },
      { id: 'jam_lens', label: '花星发电磁脉冲致盲镜头', effectSummary: '皿体+18%  躁动-24  ◈+90', costFaith: 32 },
      { id: 'smash_scope', label: '一道落雷直接劈碎望远镜', effectSummary: '★+20  躁动+28  分裂+16' },
    ],
  },

  // =========================================================================
  // 剧情链 5：跨族黑市帝国线 (island_trade_fair -> strait_smuggler -> chain_star_bank)
  // =========================================================================
  {
    id: 'island_trade_fair',
    defaultChoiceId: 'tax',
    chainLabel: '剧情链 · 黑市帝国 1/3',
    title: '【{F1}与{F2}·边境粮食集市】',
    desc: '{F1}的麦子与{F2}的铁器在交界处摆出热闹黑市，暂时盖过了边境的火药味。',
    preferredMaps: ['four_archipelago', 'ring_atoll', 'pangea_tribes'],
    choices: [
      { id: 'tax', label: '放行并征收什一星税', effectSummary: '★+22  双族+18🌾  发商船', chainNextTag: '→ 续章:走私夜航' },
      { id: 'subsidize', label: '花星免税建永久商道', effectSummary: '◈+78  分裂-20  全族+28🌾', costFaith: 20, chainNextTag: '→ 续章:走私夜航' },
      { id: 'sabotage', label: '散布假账挑起两族火并', effectSummary: '立刻引发边境战火  ◈+56  分裂+22' },
    ],
  },
  {
    id: 'strait_smuggler',
    defaultChoiceId: 'cut_in',
    chainLabel: '剧情链 · 黑市帝国 2/3',
    title: '【{F1}·深夜走私船队】',
    desc: '{F1}商帮半夜偷运军火和紧缺口粮给{F2}，账本上全写着“普通蘑菇干”。',
    choices: [
      { id: 'cut_in', label: '默许走私并暗抽三成红利', effectSummary: '★+26  ◈+52  躁动+12', chainNextTag: '→ 终章:培养皿中央银行' },
      { id: 'bust_them', label: '当场查抄充公发粮', effectSummary: '★+16  全族+24🌾  分裂+16' },
      { id: 'legalize', label: '花星招安为官办海运', effectSummary: '◈+88  全族+20🌾  发船翻倍', costFaith: 24, chainNextTag: '→ 终章:培养皿中央银行' },
    ],
  },
  {
    id: 'chain_star_bank',
    defaultChoiceId: 'tax_bank',
    chainLabel: '剧情链 · 黑市帝国 3/3',
    title: '【{F1}开设星数中央银行】',
    desc: '{F1}巨商盖起闪亮大楼，竟然开始发行“信用星券”并垄断全皿粮价！',
    choices: [
      { id: 'tax_bank', label: '笑纳巨额红利并默许扩张', effectSummary: '★+52  赠空壳巨塔  躁动+22' },
      { id: 'bail_in', label: '花星入股改造为救灾金库', effectSummary: '◈+150  全族+40🌾  躁动-20', costFaith: 34 },
      { id: 'burst_now', label: '戳破泡沫没收全部存粮', effectSummary: '★+34  ◈+68  全族+30🌾  躁动+26' },
    ],
  },

  // =========================================================================
  // 精选地貌与生态随机事件 (15)
  // =========================================================================
  {
    id: 'strait_frost',
    defaultChoiceId: 'freeze',
    title: '【寒潮突袭{F1}与{F2}】',
    desc: '一股极地冷锋掠过培养皿，水面开始嘎吱结冰，{F1}的冬麦田眼看要冻死！',
    preferredMaps: ['glacier_shatter'],
    mapTwists: {
      volcanic_rift: '火山地形：寒潮撞上熔岩蒸腾出厚雾，直接暴涨 +82◈！',
      glacier_shatter: '碎冰原：五块浮冰彻底冻连，步兵全图直通并诞生双雪民！',
    },
    choices: [
      { id: 'freeze', label: '顺势冰封孵化耐寒雪民', effectSummary: '降温-16°C  诞生极寒雪民  ◈+46' },
      { id: 'warm_up', label: '花星燃起全城暖炉保田', effectSummary: '升温+12°C  全族+28🌾  躁动-16', costFaith: 18 },
      { id: 'lava_steam', label: '火山专属：引冷风炼蒸汽', effectSummary: '免费  切浓雾  ◈+88  ★+14', mapOnly: 'volcanic_rift' },
    ],
  },
  {
    id: 'ghost_inspector',
    defaultChoiceId: 'hire',
    title: '【{F1}·幽灵督察官降临】',
    desc: '一名戴黑框眼镜的半透明督察飘进{F1}粮仓与工坊，掏出本子核对谁在摸鱼。',
    choices: [
      { id: 'hire', label: '聘为本皿永久总监', effectSummary: '幽灵+2  ◈+54  活人躁动+14' },
      { id: 'bribe', label: '花星请他去敌族{F2}挑刺', effectSummary: '★+12  ◈+72  躁动-14', costFaith: 18 },
      { id: 'banish', label: '一道闪光直接超度', effectSummary: '躁动-22  ★+16' },
    ],
  },
  {
    id: 'dish_resonance_hum',
    defaultChoiceId: 'listen',
    title: '【玻璃皿底传来共振低鸣】',
    desc: '整个培养皿像音叉一样震动，{F1}的篝火和水面同时泛起规则同心波纹。',
    choices: [
      { id: 'listen', label: '让各族学者记录波形', effectSummary: '◈+62  裂纹+1  躁动+8' },
      { id: 'dampen', label: '花星垫上隔震硅胶垫', effectSummary: '皿体+18%  躁动-22  ◈+38', costFaith: 20 },
      { id: 'hum_back', label: '敲击皿壁反向共振', effectSummary: '切磁暴  ◈+76  分裂+12' },
    ],
  },
  {
    id: 'meteor_tourist_boom',
    defaultChoiceId: 'tickets',
    title: '【{F1}·陨石坑朝圣热】',
    desc: '{F1}的陨石坑被传成神迹入口，连{F2}的旅人都背着干粮跑来围观打卡。',
    choices: [
      { id: 'tickets', label: '围栅栏收香火门票', effectSummary: '★+28  赠陨石坑  躁动+10' },
      { id: 'excavate', label: '花星深挖坑底奇异矿脉', effectSummary: '◈+92  诞生电弧行者', costFaith: 24 },
      { id: 'cordon', label: '拉警戒线封锁防辐射', effectSummary: '辐射-16  躁动-14' },
    ],
  },
  {
    id: 'acid_cloud_front',
    defaultChoiceId: 'neutralize',
    title: '【酸雨毒云笼罩{F1}上空】',
    desc: '一团刺鼻的绿黄色酸云飘到{F1}农田正上方，淋下去不仅毁庄稼还可能诱发瘟疫！',
    choices: [
      { id: 'collect', label: '架槽收集酸液炼铁', effectSummary: '切酸雨  ◈+62  躁动+14  农田受损' },
      { id: 'neutralize', label: '花星撒碱粉化毒为甘霖', effectSummary: '转晴  全族+26🌾  雾霾清零  ◈+46', costFaith: 18 },
      { id: 'spore_party', label: '菌丝网专属：借酸雨催熟孢子', effectSummary: '免费  孢子怪+2  全族+20🌾  ◈+86', mapOnly: 'fungal_network' },
    ],
  },
  {
    id: 'neon_leak',
    defaultChoiceId: 'shield',
    title: '【{F1}·赛博芯片散落街头】',
    desc: '一盒来路不明的发光义体零件在{F1}市集打翻，工匠们眼睛都看直了。',
    choices: [
      { id: 'install', label: '当场给勇士装上义体', effectSummary: '义体+2  辐射+10  ◈+66' },
      { id: 'shield', label: '花星有序拆解仿制', effectSummary: '◈+88  躁动-10  稳步升级', costFaith: 24 },
      { id: 'sell_parts', label: '倒卖给邻族{F2}换经费', effectSummary: '★+28  分裂+12' },
    ],
  },
  {
    id: 'rumor_mill_surge',
    defaultChoiceId: 'ignore_it',
    title: '【{F1}与{F2}·毒井流言疯传】',
    desc: '有人在夜里疯传{F2}往{F1}的水井投了毒，{F1}长矛兵已经堵到边界骂街！',
    choices: [
      { id: 'fan_flames', label: '火上浇油促成边境大战', effectSummary: '立刻宣战  分裂+24  ◈+68' },
      { id: 'fact_check', label: '花星发通告验水辟谣', effectSummary: '分裂-26  躁动-22  停战  ◈+40', costFaith: 18 },
      { id: 'ignore_it', label: '任流言自由发酵', effectSummary: '★+16  分裂+14  躁动+10' },
    ],
  },
  {
    id: 'aurora_omen',
    defaultChoiceId: 'feast',
    title: '【极光降临·全皿停战夜】',
    desc: '罕见的翠绿极光铺满穹顶，正在对峙的{F1}与{F2}士兵不约而同放下了武器。',
    choices: [
      { id: 'feast', label: '趁机宣布全皿丰收祭', effectSummary: '切极光  停战  全族+28🌾  躁动-34' },
      { id: 'charge_towers', label: '花星架塔吸收极光能量', effectSummary: '切极光  ◈+105  高产脉冲', costFaith: 26 },
      { id: 'glacier_rite', label: '碎冰原专属：冰晶极光大典', effectSummary: '免费  雪民+2  全族+25🌾  ◈+88', mapOnly: 'glacier_shatter' },
    ],
  },
  {
    id: 'prophet_crab',
    defaultChoiceId: 'listen_crab',
    title: '【{F1}海岸爬出预言石蟹】',
    desc: '一只背壳刻满几何纹路的巨蟹爬上{F1}滩涂，钳子咔哒咔哒在沙地上画出预言。',
    choices: [
      { id: 'listen_crab', label: '奉为水神记录预言', effectSummary: '◈+56  随机换季  全族+14🌾' },
      { id: 'cook_crab', label: '直接架锅炖汤救灾', effectSummary: '{F1}+36🌾  ★+18  躁动-12' },
      { id: 'scan_crab', label: '花星做生物切片分析', effectSummary: '◈+88  孢子怪+1', costFaith: 22 },
    ],
  },
  {
    id: 'midnight_radio',
    defaultChoiceId: 'broadcast',
    title: '【{F1}截获神秘午夜电台】',
    desc: '{F1}工坊的铁丝网突然像收音机一样响起电流声，低沉重复着一串倒计时。',
    choices: [
      { id: 'broadcast', label: '接上喇叭全皿公放', effectSummary: '◈+64  分裂+14  切磁暴' },
      { id: 'decode_paid', label: '花星架线破译频段', effectSummary: '◈+96  裂纹+1  获高阶灵感', costFaith: 24 },
      { id: 'mute_radio', label: '拔掉铁丝息事宁人', effectSummary: '躁动-18  ★+16' },
    ],
  },
  {
    id: 'double_sun_lamp',
    defaultChoiceId: 'cool_lamp',
    title: '【头顶实验台灯突然加亮】',
    desc: '双倍强光照得整个培养皿酷热难耐，{F1}的干草屋和麦田已经开始冒焦烟！',
    choices: [
      { id: 'solar_rush', label: '趁强光拼命催产抢收', effectSummary: '升温+14°C  全族+16🌾  ◈+66  小心起火' },
      { id: 'cool_lamp', label: '花星装上遮光散热罩', effectSummary: '降温-12°C  扑灭火苗  躁动-18  ◈+46', costFaith: 18 },
      { id: 'mirror_war', label: '让{F1}拿铜镜反光灼烧{F2}', effectSummary: '引爆战火与小火  ◈+62  分裂+18' },
    ],
  },
  {
    id: 'relic_auction',
    defaultChoiceId: 'auction',
    title: '【{F1}挖出古文明遗物箱】',
    desc: '{F1}农民犁地时刨出一只金属遗物箱，里面装着种子、古刃和发光电池。',
    choices: [
      { id: 'auction', label: '分给各族竞拍充实国库', effectSummary: '★+32  全族+18🌾  分裂+10' },
      { id: 'buy_all', label: '花星全套买回实验室', effectSummary: '◈+98  诞生高级变异体', costFaith: 26 },
      { id: 'museum', label: '立起公共博物馆安民', effectSummary: '躁动-22  ◈+48  ★+12' },
    ],
  },
  {
    id: 'cyber_bug',
    defaultChoiceId: 'patch',
    title: '【{F1}义体出现集体卡顿】',
    desc: '{F1}刚改造完的义体战士突然集体原地转圈，嘴里不停复读昨天的战报。',
    choices: [
      { id: 'reboot', label: '落雷重启以毒攻毒', effectSummary: '电弧行者+2  ◈+62  分裂+10' },
      { id: 'patch', label: '花星推送热修复补丁', effectSummary: '义体+1  ◈+90  躁动-14', costFaith: 22 },
      { id: 'feature', label: '宣称这是仪式舞蹈糊弄过去', effectSummary: '★+22  躁动+14' },
    ],
  },
  {
    id: 'cold_snap_tea',
    defaultChoiceId: 'tea_house',
    title: '【寒夜篝火取暖危机】',
    desc: '入夜温度骤降，{F1}柴火见底，老弱居民瑟瑟发抖，连守夜哨兵都想溜回屋。',
    choices: [
      { id: 'tea_house', label: '添柴煮热麦粥暖全族', effectSummary: '升温+8°C  躁动-22  {F1}+22🌾' },
      { id: 'ice_sculpt', label: '让雪民带队就地建冰堡', effectSummary: '雪民+1  降温-8°C  ◈+56' },
      { id: 'grant_heater', label: '花星配发微型暖炉', effectSummary: '全族+24🌾  ★+10  ◈+74', costFaith: 20 },
    ],
  },
  {
    id: 'glass_condensation',
    defaultChoiceId: 'collect_dew',
    title: '【玻璃穹顶凝结巨型水珠】',
    desc: '冷热对流让穹顶聚起一滴晶莹大水珠，正悬在{F1}干渴的农田正上方摇摇欲坠！',
    choices: [
      { id: 'collect_dew', label: '精准滴落灌溉{F1}农田', effectSummary: '{F1}+38🌾  扑灭火源  新垦农田  ◈+40' },
      { id: 'prism', label: '借水珠折射虹光开化民智', effectSummary: '◈+62  切极光  躁动-14' },
      { id: 'wipe_lid', label: '花星擦净镜盖做高精度观测', effectSummary: '◈+92  皿体+10%  雾霾清零', costFaith: 22 },
    ],
  },
];

export const EVENT_BY_ID: Record<DishEventId, DishEventConfig> = EVENTS.reduce(
  (acc, ev) => {
    acc[ev.id] = ev;
    return acc;
  },
  {} as Record<DishEventId, DishEventConfig>,
);

/**
 * 动态把 {F1}/{F2} 替换成当前地图里真实存在的族群名，让每条突发事件和场上实况一一对应。
 */
export function resolveEventView(
  evId: DishEventId,
  mapId: MapId,
  primaryFaction?: FactionId,
  secondaryFaction?: FactionId,
): ResolvedEventView {
  const cfg = EVENT_BY_ID[evId];
  const mapCfg = MAP_BY_ID[mapId];
  const f1Info = mapCfg.factions.find((f) => f.id === primaryFaction) ?? mapCfg.factions[0];
  const f2Info =
    mapCfg.factions.find((f) => f.id === secondaryFaction && f.id !== f1Info.id) ??
    mapCfg.factions.find((f) => f.id !== f1Info.id) ??
    f1Info;

  const sub = (s: string): string => s.replace(/\{F1\}/g, f1Info.name).replace(/\{F2\}/g, f2Info.name);
  const rawTwist = cfg.mapTwists?.[mapId];

  return {
    id: cfg.id,
    title: sub(cfg.title),
    desc: sub(cfg.desc),
    chainLabel: cfg.chainLabel,
    mapTwist: rawTwist ? sub(rawTwist) : undefined,
    primaryFaction: f1Info.id,
    secondaryFaction: f2Info.id,
    choices: cfg.choices
      .filter((c) => !c.mapOnly || c.mapOnly === mapId)
      .map((c) => ({
        ...c,
        label: sub(c.label),
        effectSummary: sub(c.effectSummary),
      })),
  };
}

export interface EventOutcomeContext {
  mapId: MapId;
  primaryFaction: FactionId;
  secondaryFaction: FactionId;
  yieldMult: number;
  addFaith: (n: number) => void;
  addEntropy: (n: number) => void;
  addFood: (faction: FactionId | 'all', amount: number) => void;
  addFlag: (flag: StoryFlag) => void;
  queueFollowup: (eventId: DishEventId, delaySec: number, reason: string) => void;
  spawnCitizen: (m: MutationType, count?: number, faction?: FactionId) => void;
  mutateAny: (from: MutationType | null, to: MutationType, count: number) => void;
  spawnBuilding: (
    b: 'farm' | 'watchtower' | 'refinery' | 'totem' | 'ppt_tower' | 'furnace' | 'crater' | 'cyber_spire' | 'spore_hive',
    faction?: FactionId,
  ) => void;
  setWeather: (w: WeatherType) => void;
  shiftTemp: (delta: number) => void;
  shiftRad: (delta: number) => void;
  shiftUnrest: (delta: number) => void;
  shiftSchism: (delta: number) => void;
  shiftSmog: (delta: number) => void;
  shiftIntegrity: (delta: number) => void;
  addCracks: (n: number) => void;
  setPieTimer: (sec: number) => void;
  startWar: (attacker: FactionId, defender: FactionId, reason: string) => void;
  stopWar: () => void;
  curePlague: (grantImmunity: boolean) => void;
  sparkPlague: (faction: FactionId, count: number) => void;
  extinguishAllFires: () => void;
  igniteWildfire: (faction: FactionId, count: number) => void;
  pacifyRiots: () => void;
  launchRaids: () => void;
  shiftSeason: () => void;
  playThunder: () => void;
  unlockAch: (
    id: 'flesh_beta' | 'cold_adapted' | 'no_vacation_after_death' | 'decent_cooling' | 'mushroom_dish' | 'draw_first' | 'rumor_faster',
  ) => void;
}

/**
 * 100% 强类型对应的事件结算器（覆盖全部 6 个实时危机事件 + 30 个剧情链/地貌事件）。
 */
export function applyEventChoice(evId: DishEventId, choiceId: string, ctx: EventOutcomeContext): string {
  const e = (n: number): number => Math.round(n * ctx.yieldMult);
  const m = ctx.mapId;
  const f1 = ctx.primaryFaction;
  const f2 = ctx.secondaryFaction;

  switch (evId) {
    // =========================================================================
    // 6 实时局势危机事件
    // =========================================================================
    case 'crisis_famine_raid':
      if (choiceId === 'drop_grain') {
        ctx.addFood(f1, 52);
        ctx.spawnBuilding('farm', f1);
        ctx.shiftUnrest(-22);
        ctx.addFaith(12);
        ctx.addEntropy(e(36));
        return '神粮与新麦田稳住了粮荒，饥民欢呼跪拜，危机解除！';
      }
      if (choiceId === 'arm_raid') {
        ctx.addFaith(14);
        ctx.addEntropy(e(58));
        ctx.shiftSchism(20);
        ctx.startWar(f1, f2, '抢粮大战');
        ctx.launchRaids();
        return '火把点燃了饥民怒火！全面抢粮战争瞬间打响！';
      }
      ctx.shiftUnrest(16);
      ctx.shiftSchism(14);
      ctx.addFood(f1, -10);
      return '你袖手旁观，粮荒继续吞噬虚弱的族人。';

    case 'crisis_plague_outbreak':
      if (choiceId === 'drop_cure') {
        ctx.curePlague(true);
        ctx.addEntropy(e(72));
        ctx.shiftUnrest(-14);
        return '定向抗体清零瘟疫，幸存居民获得永久免疫！';
      }
      if (choiceId === 'quarantine_burn') {
        ctx.curePlague(false);
        ctx.igniteWildfire(f1, 1);
        ctx.shiftUnrest(16);
        ctx.addEntropy(e(42));
        return '焦土隔离斩断了传染链，但原地冒起了需要留意的火苗。';
      }
      ctx.sparkPlague(f1, 2);
      ctx.mutateAny('primitive', 'mutant', 1);
      ctx.addEntropy(e(34));
      return '瘟疫继续肆虐，个别顽强者开始朝耐毒孢子方向异变。';

    case 'crisis_border_war':
      if (choiceId === 'arm_attacker') {
        ctx.spawnBuilding('watchtower', f1);
        ctx.addEntropy(e(78));
        ctx.shiftSchism(16);
        ctx.startWar(f1, f2, '铁矛征服战');
        ctx.launchRaids();
        return '精良铁矛装备到位！攻势升级，邻族地盘岌岌可危！';
      }
      if (choiceId === 'ceasefire') {
        ctx.stopWar();
        ctx.setWeather('aurora');
        ctx.addFood(f1, 22);
        ctx.addFood(f2, 22);
        ctx.shiftUnrest(-24);
        ctx.shiftSchism(-20);
        ctx.addEntropy(e(45));
        return '极光压住了剑拔弩张的杀气，双族暂且停火休养！';
      }
      ctx.addFaith(12);
      ctx.shiftSchism(14);
      ctx.startWar(f1, f2, '边境血战');
      ctx.launchRaids();
      return '你冷眼观战，两族杀红了眼，战火愈演愈烈！';

    case 'crisis_wildfire_panic':
      if (choiceId === 'rain_save') {
        ctx.extinguishAllFires();
        ctx.addFood(f1, 28);
        ctx.spawnBuilding('farm', f1);
        ctx.shiftTemp(-7);
        ctx.addEntropy(e(46));
        ctx.unlockAch('decent_cooling');
        return '倾盆甘霖浇灭全皿山火，烧焦的土地重新抽芽！';
      }
      if (choiceId === 'firebreak') {
        ctx.extinguishAllFires();
        ctx.shiftUnrest(14);
        ctx.addEntropy(e(36));
        return '紧急拆房挖出防火带挡住火势，但居民心疼不已。';
      }
      ctx.igniteWildfire(f1, 2);
      ctx.shiftTemp(8);
      ctx.shiftUnrest(12);
      return '烈风助长山火连片蔓延，农田与木屋正陷入火海！';

    case 'crisis_hero_coronation':
      if (choiceId === 'bless_hero') {
        ctx.spawnBuilding('watchtower', f1);
        ctx.spawnBuilding('farm', f1);
        ctx.addEntropy(e(88));
        ctx.addFaith(12);
        return '大英雄加冕建塔扩田，全族进入黄金上升期！';
      }
      if (choiceId === 'humble_hero') {
        ctx.addFaith(26);
        ctx.shiftSchism(-14);
        ctx.addEntropy(e(35));
        return '你借机收走丰厚供奉，暂且压住了一族独大的野心。';
      }
      ctx.addEntropy(e(55));
      ctx.startWar(f1, f2, '英雄征服战');
      ctx.launchRaids();
      return '大英雄拔矛一呼，率领大军跨界北伐！';

    case 'crisis_civil_riot':
      if (choiceId === 'appease_bread') {
        ctx.pacifyRiots();
        ctx.shiftUnrest(-40);
        ctx.addFood(f1, 32);
        ctx.addEntropy(e(44));
        return '发粮减负瞬间瓦解起义，街道重归秩序！';
      }
      if (choiceId === 'thunder_crackdown') {
        ctx.pacifyRiots();
        ctx.playThunder();
        ctx.addEntropy(e(62));
        ctx.shiftSchism(18);
        ctx.addCracks(1);
        return '惊雷驱散了火把人群，但裂痕与怨恨转入地下。';
      }
      ctx.addEntropy(e(52));
      ctx.shiftUnrest(14);
      ctx.igniteWildfire(f1, 1);
      return '起义军点燃了工坊火把，混乱里倒也迸出新制度的火苗。';

    // =========================================================================
    // Chain 1: Meteor
    // =========================================================================
    case 'metal_shard':
      if (choiceId === 'worship') {
        ctx.addFaith(18);
        ctx.shiftSchism(16);
        ctx.addFlag('meteor_cult');
        ctx.queueFollowup('chain_relic_schism', 55, '因封陨铁为圣物引发续章');
        return '陨铁被供上神坛！邻族眼红不已，后续将爆发【圣物争夺战】。';
      }
      if (choiceId === 'study') {
        ctx.addFlag('meteor_lab');
        ctx.queueFollowup('chain_orbital_signal', 62, '化验陨铁唤醒天外电波');
        if (m === 'volcanic_rift') {
          ctx.addEntropy(e(85));
          ctx.spawnCitizen('cyborg', 1, f1);
          ctx.unlockAch('flesh_beta');
          return '火山熔岩热炼出首批赛博义体！◈+85，续章【天外信号】即将到来。';
        }
        if (m === 'fungal_network') {
          ctx.addEntropy(e(66));
          ctx.spawnBuilding('spore_hive', f1);
          ctx.unlockAch('mushroom_dish');
          return '荧光菌丝裹住陨铁长出新菌巢！◈+66。';
        }
        if (m === 'ring_atoll') {
          ctx.addEntropy(e(76));
          ctx.setWeather('mag_storm');
          return '陨铁沉入泻湖引发电磁风暴！◈+76。';
        }
        ctx.addEntropy(e(52));
        ctx.spawnCitizen('arc', 1, f1);
        return '铁匠敲出带电火花，诞生电弧行者！后续将触发【天外信号】。';
      }
      ctx.addEntropy(e(84));
      ctx.shiftRad(-12);
      return '陨铁被安全封装成科研样本，高额熵值稳稳到账！';

    case 'chain_relic_schism':
      if (choiceId === 'split_relic') {
        ctx.shiftSchism(-18);
        ctx.addEntropy(e(58));
        ctx.addFood(f1, 18);
        ctx.addFood(f2, 18);
        ctx.queueFollowup('chain_orbital_signal', 58, '切开陨铁暴露发射核');
        return '切开陨铁平分后，断面居然露出蓝光发射核！';
      }
      if (choiceId === 'back_crusade') {
        ctx.shiftSchism(24);
        ctx.addEntropy(e(88));
        ctx.startWar(f1, f2, '圣物圣战');
        ctx.launchRaids();
        ctx.queueFollowup('chain_orbital_signal', 55, '战火震醒陨铁核心');
        return '圣物争夺战全面爆发！剧烈震动唤醒了陨铁核心。';
      }
      ctx.shiftUnrest(-22);
      ctx.addEntropy(e(68));
      return '你没收了陨铁，两族气鼓鼓地退回各自地盘。';

    case 'chain_orbital_signal':
      if (choiceId === 'decode') {
        ctx.addEntropy(e(165));
        ctx.spawnCitizen('cyborg', 2, f1);
        ctx.spawnBuilding('cyber_spire', f1);
        ctx.unlockAch('flesh_beta');
        return '破译成功！霓虹尖塔拔地而起，文明认知飞跃！';
      }
      if (choiceId === 'amplify') {
        ctx.addEntropy(e(120));
        ctx.setWeather('mag_storm');
        ctx.addCracks(1);
        return '磁暴席卷全皿，玻璃边缘咔嗒震出一道细裂纹！';
      }
      ctx.shiftIntegrity(18);
      ctx.addFaith(24);
      ctx.shiftUnrest(-24);
      return '砸碎了发射器，培养皿恢复平静并修复了不少完整度。';

    // =========================================================================
    // Chain 2: Workers & Ghost Union
    // =========================================================================
    case 'worker_petition':
      if (choiceId === 'grant') {
        ctx.shiftUnrest(-32);
        ctx.addFood(f1, 26);
        ctx.addEntropy(e(34));
        return '发粮加轮休，工匠们心满意足地回到工坊。';
      }
      if (choiceId === 'atoll_port') {
        ctx.shiftUnrest(-25);
        ctx.addEntropy(e(84));
        ctx.addFood('all', 18);
        ctx.launchRaids();
        return '环礁免税港大开！货船满载口粮往来，抗议就地解散！';
      }
      if (choiceId === 'speedup') {
        ctx.addEntropy(e(62));
        ctx.mutateAny('oil_worker', 'ghost', 1);
        ctx.shiftUnrest(16);
        ctx.unlockAch('no_vacation_after_death');
        ctx.addFlag('workers_ignored');
        ctx.queueFollowup('union_strike', 58, '强行催工埋下罢工火种');
        return '效率猛涨，但一名累倒的工匠化作了幽灵；续章【大罢工】正在酝酿。';
      }
      ctx.addEntropy(e(38));
      ctx.shiftUnrest(m === 'volcanic_rift' ? 30 : 20);
      ctx.addFlag('workers_ignored');
      ctx.queueFollowup('union_strike', 55, '无视请愿引发总爆发');
      return m === 'volcanic_rift' ? '火山高温里无视请愿，怒气瞬间翻倍！' : '抗议者举着木牌散去，怨气继续发酵。';

    case 'union_strike':
      if (choiceId === 'pay_bonus') {
        ctx.shiftUnrest(-42);
        ctx.addFood('all', 24);
        ctx.setPieTimer(24);
        ctx.addEntropy(e(44));
        return '真金白银配口粮果然管用，全皿迅速复工！';
      }
      if (choiceId === 'lava_bonus') {
        ctx.shiftUnrest(-28);
        ctx.addEntropy(e(78));
        return '火山地热券零成本化解了全皿大罢工！';
      }
      if (choiceId === 'ghost_scab') {
        ctx.spawnCitizen('ghost', 2, f1);
        ctx.addEntropy(e(62));
        ctx.shiftUnrest(24);
        ctx.unlockAch('no_vacation_after_death');
        ctx.addFlag('ghost_union');
        ctx.queueFollowup('chain_ghost_boardroom', 56, '夜班幽灵顺势接管产线');
        return '幽灵顶班效率惊人，但它们正筹备【幽灵董事会】！';
      }
      ctx.playThunder();
      ctx.addEntropy(e(66));
      ctx.shiftSchism(18);
      ctx.addCracks(1);
      return '一道惊雷劈碎广场，罢工被迫中止但裂痕加深。';

    case 'chain_ghost_boardroom':
      if (choiceId === 'sign_ghost') {
        ctx.spawnBuilding('furnace', f1);
        ctx.spawnCitizen('ghost', 3, f1);
        ctx.addEntropy(e(115));
        ctx.unlockAch('no_vacation_after_death');
        return '幽灵董事会正式掌管夜班！幽灵熔炉拔地而起。';
      }
      if (choiceId === 'buyout') {
        ctx.shiftUnrest(-100);
        ctx.addEntropy(e(148));
        return '高价买断股权，活人重掌产线，全皿一片祥和！';
      }
      ctx.addFaith(28);
      ctx.shiftSchism(-20);
      ctx.shiftTemp(8);
      return '强光驱散幽灵，各族松了口气并献上大量信仰。';

    // =========================================================================
    // Chain 3: Spore Awakening
    // =========================================================================
    case 'spore_bloom_hint':
      if (choiceId === 'let_grow') {
        ctx.spawnBuilding('spore_hive', f1);
        ctx.spawnCitizen('mutant', 1, f1);
        ctx.addFood(f1, 22);
        ctx.shiftRad(18);
        ctx.addEntropy(e(m === 'fungal_network' ? 92 : 52));
        ctx.unlockAch('mushroom_dish');
        ctx.addFlag('spore_fed');
        ctx.queueFollowup('spore_cuisine', 58, '荧光蘑菇走上餐桌');
        return '荧光菌巢迅速扎根！续章【荧光菌汤】即将上演。';
      }
      if (choiceId === 'sample') {
        ctx.addEntropy(e(78));
        ctx.shiftRad(-10);
        return '标准封存切片，稳健收获大量认知熵！';
      }
      ctx.shiftRad(-18);
      ctx.shiftTemp(10);
      ctx.shiftSmog(0.18);
      if (m === 'volcanic_rift') {
        ctx.addFaith(22);
        return '熔岩热浪把蘑菇烤出焦香，意外大赚 +22★！';
      }
      ctx.igniteWildfire(f1, 1);
      return '一把火清掉了蘑菇，记得留意溅起的火星。';

    case 'spore_cuisine':
      if (choiceId === 'national_dish') {
        ctx.mutateAny(null, 'mutant', 3);
        ctx.addFood('all', 30);
        ctx.shiftRad(18);
        ctx.addEntropy(e(75));
        ctx.addFlag('spore_networked');
        ctx.queueFollowup('chain_mycelium_hive', 58, '菌丝地下连网觉醒');
        return '荧光菌汤管饱又提神！地下菌网正在悄悄连通。';
      }
      if (choiceId === 'export_rival') {
        ctx.addFaith(24);
        ctx.shiftSchism(18);
        ctx.addEntropy(e(38));
        return '邻族喝完嘴唇发绿，一边骂街一边狂买！';
      }
      ctx.shiftRad(-18);
      ctx.shiftUnrest(14);
      return '查封了菌汤摊，但饿肚子的食客怨声载道。';

    case 'chain_mycelium_hive':
      if (choiceId === 'merge_mind') {
        ctx.addEntropy(e(155));
        ctx.spawnCitizen('mutant', 3, f1);
        ctx.curePlague(true);
        ctx.shiftSchism(-100);
        return '地下菌网合体！全皿瘟疫清零、分裂化解，进入共生纪元！';
      }
      if (choiceId === 'harvest_enzyme') {
        ctx.addFaith(45);
        ctx.addEntropy(e(75));
        ctx.shiftRad(-15);
        return '提取出高纯度荧光酶，星数与认知双丰收！';
      }
      ctx.shiftRad(-35);
      ctx.shiftIntegrity(16);
      ctx.addEntropy(e(62));
      return '抑菌剂稳住了失控的菌毯，皿壁危机解除。';

    // =========================================================================
    // Chain 4: Fourth Wall
    // =========================================================================
    case 'glass_whisper':
      if (choiceId === 'knock') {
        ctx.addEntropy(e(56));
        ctx.addCracks(1);
        ctx.addFlag('glass_replied');
        ctx.queueFollowup('fourth_wall_letter', 60, '回敲玻璃引发第四面墙书信');
        return '全族齐刷刷抬头盯住你的手指！后续将收到【篝火来信】。';
      }
      if (choiceId === 'haze') {
        ctx.setWeather('smog_fog');
        ctx.shiftUnrest(-16);
        return '浓雾遮住了玻璃壁，学者们以为刚才只是海市蜃楼。';
      }
      ctx.setWeather('aurora');
      ctx.addEntropy(e(84));
      ctx.shiftUnrest(-22);
      return '绚丽极光转移了大家的注意力，顺便大赚认知！';

    case 'fourth_wall_letter':
      if (choiceId === 'reply') {
        ctx.addEntropy(e(86));
        ctx.addCracks(1);
        ctx.queueFollowup('chain_dish_telescope', 62, '回复引发望远镜建造');
        return '他们看懂了你的回复，开始日夜筹建【穹顶望远镜】！';
      }
      if (choiceId === 'send_gift') {
        ctx.addFood('all', 35);
        ctx.shiftUnrest(-28);
        ctx.addEntropy(e(52));
        return '神粮与礼物从天而降，居民高喊“是慈爱的造物主！”。';
      }
      ctx.shiftUnrest(20);
      ctx.shiftSchism(12);
      ctx.addEntropy(e(38));
      return '篝火被莫名吹散，大家反倒更加确定外面有人在偷看。';

    case 'chain_dish_telescope':
      if (choiceId === 'smile') {
        ctx.addEntropy(e(168));
        ctx.spawnCitizen('cyborg', 2, f1);
        ctx.addCracks(1);
        ctx.unlockAch('flesh_beta');
        return '他们清清楚楚看到了你！赛博觉醒进程大幅提速。';
      }
      if (choiceId === 'jam_lens') {
        ctx.shiftIntegrity(18);
        ctx.shiftUnrest(-24);
        ctx.addEntropy(e(90));
        return '电磁干扰烧掉了镜片，你安全延缓了破壁危机。';
      }
      ctx.playThunder();
      ctx.addFaith(20);
      ctx.shiftUnrest(28);
      ctx.shiftSchism(16);
      return '望远镜化作焦炭，但也彻底点燃了怀疑的火种。';

    // =========================================================================
    // Chain 5: Smuggler Empire
    // =========================================================================
    case 'island_trade_fair':
      if (choiceId === 'tax') {
        ctx.addFaith(22);
        ctx.addFood(f1, 18);
        ctx.addFood(f2, 18);
        ctx.launchRaids();
        ctx.addFlag('smuggler_pact');
        ctx.queueFollowup('strait_smuggler', 58, '黑市繁荣催生走私船队');
        return '星税与粮食双收！商帮开始暗中组建【走私船队】。';
      }
      if (choiceId === 'subsidize') {
        ctx.addEntropy(e(78));
        ctx.shiftSchism(-20);
        ctx.addFood('all', 28);
        ctx.launchRaids();
        ctx.queueFollowup('strait_smuggler', 60, '商道繁华滋生地下夜航');
        return '永久商道打通，全皿粮仓丰足、民心大稳！';
      }
      ctx.shiftSchism(22);
      ctx.addEntropy(e(56));
      ctx.startWar(f1, f2, '集市翻脸大战');
      ctx.launchRaids();
      return '假账曝光，热闹集市瞬间变成拔刀混战！';

    case 'strait_smuggler':
      if (choiceId === 'cut_in') {
        ctx.addFaith(26);
        ctx.addEntropy(e(52));
        ctx.shiftUnrest(12);
        ctx.queueFollowup('chain_star_bank', 62, '黑市资本孵化中央银行');
        return '三成干股落袋为安，商帮正密谋开一家【中央银行】！';
      }
      if (choiceId === 'bust_them') {
        ctx.addFaith(16);
        ctx.addFood('all', 24);
        ctx.shiftSchism(16);
        return '查抄的走私粮分给了饥民，顺带没收了星数。';
      }
      ctx.addEntropy(e(88));
      ctx.addFood('all', 20);
      ctx.launchRaids();
      ctx.queueFollowup('chain_star_bank', 60, '官办海运膨胀为金融巨头');
      return '官办海运风生水起，很快要升级成金融帝国！';

    case 'chain_star_bank':
      if (choiceId === 'tax_bank') {
        ctx.addFaith(52);
        ctx.spawnBuilding('ppt_tower', f1);
        ctx.shiftUnrest(22);
        ctx.unlockAch('draw_first');
        return '巨额分红到账！空壳银行大楼金光闪闪地立了起来。';
      }
      if (choiceId === 'bail_in') {
        ctx.addEntropy(e(150));
        ctx.addFood('all', 40);
        ctx.shiftUnrest(-20);
        return '救灾金库运行稳健，全皿粮足民安、认知大涨！';
      }
      ctx.addFaith(34);
      ctx.addEntropy(e(68));
      ctx.addFood('all', 30);
      ctx.shiftUnrest(26);
      return '戳破金融泡沫，存粮全部开仓放给百姓！';

    // =========================================================================
    // Standalone Events (15)
    // =========================================================================
    case 'strait_frost':
      if (choiceId === 'lava_steam') {
        ctx.setWeather('smog_fog');
        ctx.addEntropy(e(88));
        ctx.addFaith(14);
        return '冷风撞上火山熔岩蒸腾出厚重工业蒸汽，认知狂飙！';
      }
      if (choiceId === 'freeze') {
        ctx.shiftTemp(-16);
        ctx.spawnCitizen('frostborn', m === 'glacier_shatter' ? 2 : 1, f1);
        ctx.addEntropy(e(46));
        ctx.unlockAch('cold_adapted');
        return '水域迅速封冻，极寒雪民迈着稳健步伐登上舞台！';
      }
      ctx.shiftTemp(12);
      ctx.addFood('all', 28);
      ctx.shiftUnrest(-16);
      return '全城暖炉保住了冬麦田，大家喝着热汤谢神恩。';

    case 'ghost_inspector':
      if (choiceId === 'hire') {
        ctx.spawnCitizen('ghost', 2, f1);
        ctx.addEntropy(e(54));
        ctx.shiftUnrest(14);
        ctx.unlockAch('no_vacation_after_death');
        return '幽灵督察走马上任，工坊纪律瞬间严苛起来。';
      }
      if (choiceId === 'bribe') {
        ctx.addFaith(12);
        ctx.addEntropy(e(72));
        ctx.shiftUnrest(-14);
        return '督察飘去邻族疯狂挑刺，你这边反而轻松不少。';
      }
      ctx.shiftUnrest(-22);
      ctx.addFaith(16);
      return '闪光送走了冷面督察，村民们欢呼雀跃！';

    case 'dish_resonance_hum':
      if (choiceId === 'listen') {
        ctx.addEntropy(e(62));
        ctx.addCracks(1);
        ctx.shiftUnrest(8);
        return '学者记下了共振频率，玻璃壁传来轻微回响。';
      }
      if (choiceId === 'dampen') {
        ctx.shiftIntegrity(18);
        ctx.shiftUnrest(-22);
        ctx.addEntropy(e(38));
        return '垫上硅胶垫，培养皿重新稳如泰山！';
      }
      ctx.setWeather('mag_storm');
      ctx.addEntropy(e(76));
      ctx.shiftSchism(12);
      return '反向敲壁激起整皿磁暴，电磁火花四溅！';

    case 'meteor_tourist_boom':
      if (choiceId === 'tickets') {
        ctx.addFaith(28);
        ctx.spawnBuilding('crater', f1);
        ctx.shiftUnrest(10);
        return '陨石坑围栏收门票收得盆满钵满！';
      }
      if (choiceId === 'excavate') {
        ctx.addEntropy(e(92));
        ctx.spawnCitizen('arc', 1, f1);
        return '坑底挖出高能奇异矿，诞生带电行者！';
      }
      ctx.shiftRad(-16);
      ctx.shiftUnrest(-14);
      return '拉上警戒线隔离辐射，换来一方清净。';

    case 'acid_cloud_front':
      if (choiceId === 'spore_party') {
        ctx.spawnCitizen('mutant', 2, f1);
        ctx.addFood('all', 20);
        ctx.addEntropy(e(86));
        ctx.unlockAch('mushroom_dish');
        return '菌丝网把酸雨酿成肥液，孢子族群大丰收！';
      }
      if (choiceId === 'collect') {
        ctx.setWeather('acid_rain');
        ctx.addEntropy(e(62));
        ctx.shiftUnrest(14);
        ctx.addFood(f1, -12);
        return '酸雨灌满炼铁槽，工业产熵大涨但麦苗有点蔫。';
      }
      ctx.setWeather('clear');
      ctx.addFood('all', 26);
      ctx.shiftSmog(-1);
      ctx.addEntropy(e(46));
      ctx.unlockAch('decent_cooling');
      return '中和后的甘霖洗净空气，全皿农田喝了个饱！';

    case 'neon_leak':
      if (choiceId === 'install') {
        ctx.spawnCitizen('cyborg', 2, f1);
        ctx.shiftRad(10);
        ctx.addEntropy(e(66));
        ctx.unlockAch('flesh_beta');
        return '两名勇士换上闪亮义体，从此不惧饥寒！';
      }
      if (choiceId === 'shield') {
        ctx.addEntropy(e(88));
        ctx.shiftUnrest(-10);
        return '逆向拆解零件，技术树稳步跃进！';
      }
      ctx.addFaith(28);
      ctx.shiftSchism(12);
      return '把零件高价倒卖给邻族，星数大涨！';

    case 'rumor_mill_surge':
      if (choiceId === 'fan_flames') {
        ctx.shiftSchism(24);
        ctx.addEntropy(e(68));
        ctx.startWar(f1, f2, '毒井冤案大战');
        ctx.launchRaids();
        ctx.unlockAch('rumor_faster');
        return '毒井谣言彻底炸锅！两族长矛兵冲过边界互砍！';
      }
      if (choiceId === 'fact_check') {
        ctx.stopWar();
        ctx.shiftSchism(-26);
        ctx.shiftUnrest(-22);
        ctx.addEntropy(e(40));
        return '当众验水澄清谣言，避免了一场惨烈血战！';
      }
      ctx.addFaith(16);
      ctx.shiftSchism(14);
      ctx.shiftUnrest(10);
      return '吃瓜群众传得起劲，顺手收割了一波星数。';

    case 'aurora_omen':
      if (choiceId === 'glacier_rite') {
        ctx.setWeather('aurora');
        ctx.spawnCitizen('frostborn', 2, f1);
        ctx.addFood('all', 25);
        ctx.addEntropy(e(88));
        ctx.unlockAch('cold_adapted');
        return '冰原极光折射出奇观，雪民大兴、粮仓充盈！';
      }
      if (choiceId === 'feast') {
        ctx.setWeather('aurora');
        ctx.stopWar();
        ctx.addFood('all', 28);
        ctx.shiftUnrest(-34);
        ctx.addEntropy(e(48));
        return '极光丰收祭让全皿放下屠刀，其乐融融！';
      }
      ctx.setWeather('aurora');
      ctx.addEntropy(e(105));
      return '聚能塔截获整波极光粒子，认知值猛跳一大截！';

    case 'prophet_crab':
      if (choiceId === 'listen_crab') {
        ctx.addEntropy(e(56));
        ctx.addFood('all', 14);
        ctx.shiftSeason();
        return '石蟹预言应验，季节瞬间轮转！';
      }
      if (choiceId === 'cook_crab') {
        ctx.addFood(f1, 36);
        ctx.addFaith(18);
        ctx.shiftUnrest(-12);
        return '一锅鲜美大蟹汤直接顶掉半个月口粮！';
      }
      ctx.addEntropy(e(88));
      ctx.spawnCitizen('mutant', 1, f1);
      return '切片研究揭示奇异节肢基因，认知猛涨！';

    case 'midnight_radio':
      if (choiceId === 'broadcast') {
        ctx.addEntropy(e(64));
        ctx.shiftSchism(14);
        ctx.setWeather('mag_storm');
        return '全皿公放神秘倒计时，空气电花劈啪作响！';
      }
      if (choiceId === 'decode_paid') {
        ctx.addEntropy(e(96));
        ctx.addCracks(1);
        return '破译出高维频段，收获海量认知！';
      }
      ctx.shiftUnrest(-18);
      ctx.addFaith(16);
      return '拔掉铁丝后世界清净下来，睡了个好觉。';

    case 'double_sun_lamp':
      if (choiceId === 'solar_rush') {
        ctx.shiftTemp(14);
        ctx.addFood('all', 16);
        ctx.addEntropy(e(66));
        ctx.igniteWildfire(f1, 1);
        return '强光催熟抢收一笔，但干草堆冒出了野火苗！';
      }
      if (choiceId === 'cool_lamp') {
        ctx.shiftTemp(-12);
        ctx.extinguishAllFires();
        ctx.shiftUnrest(-18);
        ctx.addEntropy(e(46));
        ctx.unlockAch('decent_cooling');
        return '遮光散热罩一盖，温度与焦烟瞬间回落！';
      }
      ctx.shiftSchism(18);
      ctx.addEntropy(e(62));
      ctx.igniteWildfire(f2, 1);
      ctx.startWar(f1, f2, '铜镜灼烧复仇战');
      ctx.launchRaids();
      return '铜镜反光点着了邻族屋顶，两族彻底打成一团！';

    case 'relic_auction':
      if (choiceId === 'auction') {
        ctx.addFaith(32);
        ctx.addFood('all', 18);
        ctx.shiftSchism(10);
        return '遗物箱拍出天价，星数与种子双双入库！';
      }
      if (choiceId === 'buy_all') {
        ctx.addEntropy(e(98));
        ctx.spawnCitizen('cyborg', 1, f1);
        return '遗物里藏着完好能源核，直接孵化出赛博战士！';
      }
      ctx.shiftUnrest(-22);
      ctx.addEntropy(e(48));
      ctx.addFaith(12);
      return '建起公共博物馆，凝聚了各族的历史认同。';

    case 'cyber_bug':
      if (choiceId === 'reboot') {
        ctx.playThunder();
        ctx.spawnCitizen('arc', 2, f1);
        ctx.addEntropy(e(62));
        ctx.shiftSchism(10);
        return '落雷硬重启，顺带劈出两名带电行者！';
      }
      if (choiceId === 'patch') {
        ctx.spawnCitizen('cyborg', 1, f1);
        ctx.addEntropy(e(90));
        ctx.shiftUnrest(-14);
        return '热修复补丁推送成功，义体阵列重回巅峰！';
      }
      ctx.addFaith(22);
      ctx.shiftUnrest(14);
      return '居民将信将疑地围观了半天“机械传统舞”。';

    case 'cold_snap_tea':
      if (choiceId === 'tea_house') {
        ctx.shiftTemp(8);
        ctx.shiftUnrest(-22);
        ctx.addFood(f1, 22);
        ctx.addEntropy(e(34));
        return '热腾腾的麦粥稳住了寒夜，人人暖呼呼的！';
      }
      if (choiceId === 'ice_sculpt') {
        ctx.spawnCitizen('frostborn', 1, f1);
        ctx.shiftTemp(-8);
        ctx.addEntropy(e(56));
        ctx.unlockAch('cold_adapted');
        return '雪民顺势垒出坚固冰堡，抗寒与防守两不误！';
      }
      ctx.addFood('all', 24);
      ctx.addFaith(10);
      ctx.addEntropy(e(74));
      return '微型暖炉配热食，严冬里的生产与士气不降反升！';

    case 'glass_condensation':
      if (choiceId === 'collect_dew') {
        ctx.addFood(f1, 38);
        ctx.extinguishAllFires();
        ctx.spawnBuilding('farm', f1);
        ctx.addEntropy(e(40));
        return '大水珠精准浇透麦田，顺手扑灭火星并新垦一亩田！';
      }
      if (choiceId === 'prism') {
        ctx.addEntropy(e(62));
        ctx.setWeather('aurora');
        ctx.shiftUnrest(-14);
        return '彩虹棱镜照亮全皿，学者灵感泉涌！';
      }
      ctx.addEntropy(e(92));
      ctx.shiftIntegrity(10);
      ctx.shiftSmog(-1);
      return '擦净镜盖视野通透，科研精度与皿体双升！';
  }
}
