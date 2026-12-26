import type { DishEventConfig, DishEventId, MapId, MutationType, StoryFlag, WeatherType } from './types';

/**
 * 30 个培养皿突发事件：
 * - 包含 5 条完整 3 阶段因果剧情链（选完会埋下 StoryFlag 并定时推进第 2、第 3 幕！）
 * - 每个选项都带有直观明了的数值与因果标注（effectSummary + chainNextTag），拒绝模糊黑箱
 * - 不同地图会明确改写事件走向，部分地图提供专属第 4 选项
 */
export const EVENTS: DishEventConfig[] = [
  // =========================================================================
  // 剧情链 1：陨铁神教线 (metal_shard -> chain_relic_schism -> chain_orbital_signal)
  // =========================================================================
  {
    id: 'metal_shard',
    chainLabel: '剧情链 · 陨铁之谜 1/3',
    title: '天降陨铁碎片',
    desc: '培养皿中央掉进一块滚烫的异星金属，各族首领正围着它窃窃私语。',
    mapTwists: {
      volcanic_rift: '火山地形：熔岩热炼让化验直接熔出赛博义体与 +80◈！',
      fungal_network: '菌丝网：菌丝立刻包住碎片，化验直接长出荧光菌巢！',
      ring_atoll: '环礁坛：沉入中央泻湖会直接引爆电磁风暴！',
    },
    choices: [
      { id: 'worship', label: '封为神圣圣物', effectSummary: '★+18  分裂+16  引爆各族争夺', chainNextTag: '→ 续章:圣物争夺战' },
      { id: 'study', label: '送进作坊化验', effectSummary: '◈+45~80  按当前地图触发异变', chainNextTag: '→ 续章:天外信号' },
      { id: 'buy_shield', label: '花星封装切片', effectSummary: '◈+82  辐射-12  安全高产', costFaith: 26 },
    ],
  },
  {
    id: 'chain_relic_schism',
    chainLabel: '剧情链 · 陨铁之谜 2/3',
    title: '圣物争夺战爆发',
    desc: '因为你上次把陨铁封为圣物，两个强族现在为谁能保管它亮出了家伙。',
    choices: [
      { id: 'split_relic', label: '强行切成两半平分', effectSummary: '分裂-18  ◈+55  触发信号觉醒', chainNextTag: '→ 终章:天外信号' },
      { id: 'back_crusade', label: '默许全面开战抢夺', effectSummary: '分裂+26  ◈+85  立刻发兵混战', chainNextTag: '→ 终章:天外信号' },
      { id: 'confiscate', label: '花星收归实验室', effectSummary: '★-24  躁动-22  ◈+65', costFaith: 24 },
    ],
  },
  {
    id: 'chain_orbital_signal',
    chainLabel: '剧情链 · 陨铁之谜 3/3',
    title: '陨铁发出天外电波',
    desc: '那块陨铁突然亮起蓝光，开始往玻璃外面发送规律的脉冲坐标！',
    choices: [
      { id: 'decode', label: '花星架台破译信号', effectSummary: '◈+160  诞生义体 + 霓虹尖塔!', costFaith: 36 },
      { id: 'amplify', label: '顺势放大成全皿共鸣', effectSummary: '◈+120  切磁暴天气  裂纹+1' },
      { id: 'smash', label: '砸碎它保平安', effectSummary: '皿体+18%  ★+24  平息躁动' },
    ],
  },

  // =========================================================================
  // 剧情链 2：罢工与幽灵工会线 (worker_petition -> union_strike -> chain_ghost_boardroom)
  // =========================================================================
  {
    id: 'worker_petition',
    chainLabel: '剧情链 · 劳资风波 1/3',
    title: '工人举牌请愿',
    desc: '一群浑身油污的村民举木牌抗议工时太长，要求要么加餐要么放假。',
    mapTwists: {
      volcanic_rift: '火山地形：酷热让火气翻倍，无视会导致躁动 +30！',
      ring_atoll: '环礁坛：可开放免税港直接化解抗议并狂赚商贸熵！',
    },
    choices: [
      { id: 'grant', label: '拨款批准轮休', effectSummary: '躁动-32  ◈+32  口碑回升', costFaith: 20 },
      { id: 'ignore', label: '当背景噪音无视', effectSummary: '不花★  ◈+38  躁动+20', chainNextTag: '→ 续章:全皿大罢工' },
      { id: 'speedup', label: '加发铁具强行提效', effectSummary: '◈+62  1人过劳化鬼  躁动+16', chainNextTag: '→ 续章:全皿大罢工' },
      { id: 'atoll_port', label: '环礁专属：开免税港', effectSummary: '免★  躁动-25  ◈+82  发商船', mapOnly: 'ring_atoll' },
    ],
  },
  {
    id: 'union_strike',
    chainLabel: '剧情链 · 劳资风波 2/3',
    title: '全皿大罢工',
    desc: '此前积压的怨气总爆发！所有族群罕见联合停工，把工具堆在了广场上。',
    mapTwists: {
      volcanic_rift: '火山专属：可发免费地热取暖券零成本平息并赚工业熵！',
    },
    choices: [
      { id: 'pay_bonus', label: '咬牙补发星数奖金', effectSummary: '躁动-42  画饼提效24秒', costFaith: 32 },
      { id: 'ghost_scab', label: '招幽灵顶班替工', effectSummary: '幽灵+2  ◈+60  活人躁动+24', chainNextTag: '→ 终章:幽灵董事会' },
      { id: 'bolt_scare', label: '落雷威慑强行复工', effectSummary: '◈+64  分裂+18  裂纹+1' },
      { id: 'lava_bonus', label: '火山专属：发地热券', effectSummary: '免★  躁动-28  ◈+78', mapOnly: 'volcanic_rift' },
    ],
  },
  {
    id: 'chain_ghost_boardroom',
    chainLabel: '剧情链 · 劳资风波 3/3',
    title: '幽灵工会接管产线',
    desc: '你招来的夜班幽灵成立了工会，提出一份效率惊人但冰冷的永动方案。',
    choices: [
      { id: 'sign_ghost', label: '签字移交夜班管理权', effectSummary: '赠幽灵熔炉 + 幽灵+3  ◈+110!' },
      { id: 'buyout', label: '花星买断工会股权', effectSummary: '★+0  躁动清零  ◈+145', costFaith: 34 },
      { id: 'banish', label: '开启强光驱散幽灵', effectSummary: '★+28  分裂-20  全皿升温+8°C' },
    ],
  },

  // =========================================================================
  // 剧情链 3：荧光菌丝觉醒线 (spore_bloom_hint -> spore_cuisine -> chain_mycelium_hive)
  // =========================================================================
  {
    id: 'spore_bloom_hint',
    chainLabel: '剧情链 · 菌丝觉醒 1/3',
    title: '角落钻出荧光蘑菇',
    desc: '培养皿潮湿角落冒出一片荧光紫蘑菇，闻起来竟然有点香。',
    preferredMaps: ['fungal_network'],
    mapTwists: {
      fungal_network: '菌丝网加成：放任生长会立刻沿地脉联网，产熵额外 +40！',
      volcanic_rift: '火山地形：火烧反而烤出焦香蘑菇赚 ★+22！',
    },
    choices: [
      { id: 'let_grow', label: '放任长成菌巢', effectSummary: '赠菌巢 + 孢子怪  辐射+20  ◈+52', chainNextTag: '→ 续章:荧光料理' },
      { id: 'sample', label: '花星规范封存采样', effectSummary: '◈+78  辐射-10  稳健科研', costFaith: 24 },
      { id: 'burn', label: '一把火烧个干净', effectSummary: '辐射-18  温度+12°C  冒烟雾' },
    ],
  },
  {
    id: 'spore_cuisine',
    chainLabel: '剧情链 · 菌丝觉醒 2/3',
    title: '荧光蘑菇料理大赛',
    desc: '之前留下的蘑菇被厨师丢进大锅，整锅汤泛着让人心动的翠绿微光。',
    preferredMaps: ['fungal_network'],
    choices: [
      { id: 'national_dish', label: '评为本皿国菜推广', effectSummary: '3人变孢子怪  辐射+20  ◈+74', chainNextTag: '→ 终章:母体联网' },
      { id: 'export_rival', label: '贴牌专卖给敌对族', effectSummary: '★+22  分裂+18  ◈+38' },
      { id: 'ban_food', label: '贴封条全面查封', effectSummary: '辐射-18  躁动+14' },
    ],
  },
  {
    id: 'chain_mycelium_hive',
    chainLabel: '剧情链 · 菌丝觉醒 3/3',
    title: '地下菌网连成一体',
    desc: '所有菌巢在地下接通了神经网络，居民只需踩在草地上就能共享念头！',
    choices: [
      { id: 'merge_mind', label: '接入共鸣菌网', effectSummary: '◈+150  孢子怪+3  分裂清零!' },
      { id: 'harvest_enzyme', label: '提取高价荧光酶', effectSummary: '★+45  ◈+75  辐射-15' },
      { id: 'quarantine', label: '花星注入抑菌剂', effectSummary: '辐射-35  皿体+16%  ◈+60', costFaith: 28 },
    ],
  },

  // =========================================================================
  // 剧情链 4：玻璃外的目光线 (glass_whisper -> fourth_wall_letter -> chain_dish_telescope)
  // =========================================================================
  {
    id: 'glass_whisper',
    chainLabel: '剧情链 · 破壁前兆 1/3',
    title: '玻璃内壁规律敲击',
    desc: '培养皿侧壁传来三长两短的细小敲击声，似乎有人发现天空是硬的。',
    choices: [
      { id: 'tap_back', label: '伸手敲两下回应', effectSummary: '◈+82  玻璃裂纹+1  开启觉醒', chainNextTag: '→ 续章:玻璃纸条' },
      { id: 'seal', label: '花星涂胶加固皿壁', effectSummary: '皿体+18%  躁动-14  按住异动', costFaith: 28 },
      { id: 'listen', label: '凑近偷听记录', effectSummary: '◈+48  无副作用' },
    ],
  },
  {
    id: 'fourth_wall_letter',
    chainLabel: '剧情链 · 破壁前兆 2/3',
    title: '贴在玻璃上的歪扭纸条',
    desc: '有人用炭灰在内壁贴了字条：“外面的大手指，今天能不能少点两下？”',
    choices: [
      { id: 'reply_note', label: '隔着玻璃写回“不行”', effectSummary: '◈+96  裂纹+1  觉醒加速', chainNextTag: '→ 终章:反观测望远镜' },
      { id: 'pretend_blind', label: '假装没看见', effectSummary: '◈+38  躁动+12' },
      { id: 'wipe_note', label: '花星用清洁液擦净', effectSummary: '皿体+16%  躁动-18', costFaith: 26 },
    ],
  },
  {
    id: 'chain_dish_telescope',
    chainLabel: '剧情链 · 破壁前兆 3/3',
    title: '小人架起了反观测镜',
    desc: '一伙义体学者在山头搭起望远镜，镜头正死死盯着你的手指轨迹！',
    choices: [
      { id: 'wave_hand', label: '大方比个耶配合拍照', effectSummary: '◈+165  赠赛博尖塔  裂纹+1!' },
      { id: 'flash_lamp', label: '开强闪光灯致盲镜头', effectSummary: '皿体+14%  ◈+85  分裂+15' },
      { id: 'pay_grant', label: '花星给他们批科研经费', effectSummary: '◈+180  躁动-30  义体+2', costFaith: 38 },
    ],
  },

  // =========================================================================
  // 剧情链 5：跨族黑市帝国线 (island_trade_fair -> strait_smuggler -> chain_star_bank)
  // =========================================================================
  {
    id: 'island_trade_fair',
    chainLabel: '剧情链 · 黑市帝国 1/3',
    title: '跨族夜市悄悄开张',
    desc: '各族商贩趁夜摆起地摊，拿柴火换黑油，现场乱成一锅粥。',
    preferredMaps: ['four_archipelago', 'ring_atoll', 'pangea_tribes'],
    mapTwists: {
      four_archipelago: '四岛礁加成：四海客商云集，税收与商贸产熵翻倍！',
      ring_atoll: '环礁坛加成：泻湖免税夜市人气爆棚，收益 +50%！',
    },
    choices: [
      { id: 'tax', label: '派人收摊位星税', effectSummary: '★+22~34  躁动+12', chainNextTag: '→ 续章:午夜走私艇' },
      { id: 'sponsor', label: '出资发贸易补贴', effectSummary: '分裂-22  ◈+78~110  发商船', costFaith: 26, chainNextTag: '→ 续章:午夜走私艇' },
      { id: 'fake_coin', label: '暗中撒一把假筹码', effectSummary: '分裂+24  ◈+62  全场互撕' },
    ],
  },
  {
    id: 'strait_smuggler',
    chainLabel: '剧情链 · 黑市帝国 2/3',
    title: '午夜走私船队',
    desc: '上次夜市跑出来的商帮搞起了地下运输线，船舱里塞满禁运原液与压缩星数。',
    choices: [
      { id: 'blind_eye', label: '睁一只眼收保护费', effectSummary: '★+24  ◈+48  分裂+10', chainNextTag: '→ 终章:地下星数银行' },
      { id: 'seize', label: '花星派队扣货充公', effectSummary: '◈+90  辐射+10', costFaith: 28 },
      { id: 'sink_bolt', label: '一道小雷连船端掉', effectSummary: '分裂-16  电弧行者+1  ◈+46' },
    ],
  },
  {
    id: 'chain_star_bank',
    chainLabel: '剧情链 · 黑市帝国 3/3',
    title: '地下星数银行开张',
    desc: '商帮在皿底建起金库，问你要不要提取一笔巨额星数流动性。',
    choices: [
      { id: 'withdraw', label: '提取分红星数', effectSummary: '★+65  躁动+14  解燃眉之急!' },
      { id: 'invest_rd', label: '把资金全砸进科研', effectSummary: '◈+155  分裂-15' },
      { id: 'audit_raid', label: '突击查封抄家', effectSummary: '★+38  ◈+80  躁动+28' },
    ],
  },

  // =========================================================================
  // 15 个高互动独立 / 地图特化事件
  // =========================================================================
  {
    id: 'strait_frost',
    title: '骤冷寒锋过境',
    desc: '一股极寒气流扑向培养皿中央，气温瞬间断崖式下跌。',
    preferredMaps: ['glacier_shatter', 'volcanic_rift', 'four_archipelago'],
    mapTwists: {
      volcanic_rift: '火山反转：冷锋撞熔岩炸出黑曜石蒸汽暴走，◈+90 绝不结冰！',
      glacier_shatter: '碎冰加成：五块浮冰直接冻成一洲，直出双倍雪民！',
      ring_atoll: '环礁坛：泻湖冻成大溜冰场，全岛狂欢降躁动 -26！',
    },
    choices: [
      { id: 'skate', label: '顺势办冰上联赛', effectSummary: '按地图触发奇观（降躁/雪民/蒸汽暴走）' },
      { id: 'ice_road', label: '开放跨区直通通道', effectSummary: '◈+62  分裂+18  跨族摩擦' },
      { id: 'heat_lamp', label: '花星开台灯化冰', effectSummary: '温度+16°C  躁动-18', costFaith: 20 },
    ],
  },
  {
    id: 'ghost_inspector',
    title: '幽灵安全巡视员',
    desc: '戴袖标的幽灵飘过工地，冷冷地检查谁在违规加班。',
    choices: [
      { id: 'cooperate', label: '给它正式编制', effectSummary: '幽灵+2  隐患下降  解锁幽灵成就' },
      { id: 'bribe', label: '花星烧点纸钱打点', effectSummary: '◈+70  躁动-20', costFaith: 22 },
      { id: 'resist', label: '锁门拒绝接待', effectSummary: '省★  躁动+18  ◈+30' },
    ],
  },
  {
    id: 'dish_resonance_hum',
    title: '培养皿玻璃低鸣',
    desc: '玻璃壁发出低沉嗡鸣，像是仪器故障，也像文明在合唱。',
    mapTwists: {
      glacier_shatter: '碎冰原：冰层放大声波，调音产熵直接破百！',
      volcanic_rift: '火山谷：地壳共振升温 +12°C 并喷发高熵！',
    },
    choices: [
      { id: 'tune', label: '跟着敲节奏调音', effectSummary: '◈+68~102  裂纹+1  切磁暴/升温' },
      { id: 'dampen', label: '花星垫上静音棉', effectSummary: '皿体+18%  躁动-20', costFaith: 26 },
      { id: 'record', label: '录成圣歌循环放', effectSummary: '★+18  躁动-10' },
    ],
  },
  {
    id: 'meteor_tourist_boom',
    title: '陨石坑打卡热',
    desc: '焦黑坑边排满拍照小人，有人在卖“下次被砸中险”。',
    mapTwists: {
      volcanic_rift: '火山谷：熔岩温泉套餐卖爆，扩建收益 ×1.6！',
    },
    choices: [
      { id: 'promote', label: '花星扩建网红景区', effectSummary: '赠陨石坑  ◈+76~120', costFaith: 28 },
      { id: 'cap', label: '限流收门票', effectSummary: '★+18  躁动-12' },
      { id: 'free', label: '全皿免费拍照', effectSummary: '分裂-14  躁动+16  ◈+38' },
    ],
  },
  {
    id: 'acid_cloud_front',
    title: '绿色酸雨云压顶',
    desc: '一团浓绿怪云悬在培养皿正上方，随时准备倾盆而下。',
    preferredMaps: ['fungal_network', 'glacier_shatter'],
    mapTwists: {
      fungal_network: '菌丝网反转：酸雨是孢子营养液！放任下雨直出双孢子怪 +82◈！',
      glacier_shatter: '碎冰原反转：冻成酸冰雹，接酸可得 +84◈ 高纯冰晶！',
    },
    choices: [
      { id: 'shield', label: '花星拉起防酸雨棚', effectSummary: '天气转晴  清雾霾', costFaith: 22 },
      { id: 'collect', label: '拿铁桶接酸研究', effectSummary: '◈+54~84  辐射+12' },
      { id: 'ignore', label: '放任它随便下', effectSummary: '切酸雨天气  按地图触发连锁' },
    ],
  },
  {
    id: 'neon_leak',
    title: '霓虹招牌漏电',
    desc: '一段灯牌漏电，附近小人浑身冒微光，情绪稳定地亢奋。',
    mapTwists: {
      ring_atoll: '环礁坛：泻湖导电直接电出电弧行者！',
    },
    choices: [
      { id: 'embrace', label: '花星改造成全城霓虹', effectSummary: '赠霓虹尖塔 + 义体+1  ◈+75', costFaith: 42 },
      { id: 'tap', label: '偷接电线进作坊', effectSummary: '◈+52  ★+14' },
      { id: 'repair', label: '拉闸断电检修', effectSummary: '躁动-22  安全稳态' },
    ],
  },
  {
    id: 'rumor_mill_surge',
    title: '离谱谣言井喷',
    desc: '一条小道消息长出七个版本，三个都说是你亲口承诺的。',
    preferredMaps: ['pangea_tribes', 'four_archipelago'],
    choices: [
      { id: 'back_pie', label: '花星画块大饼压下去', effectSummary: '分裂-24  画饼提效20秒', costFaith: 22 },
      { id: 'fuel', label: '顺手添油加醋', effectSummary: '分裂+24  躁动+16  ◈+64' },
      { id: 'deny', label: '发一纸严正澄清', effectSummary: '◈+34  分裂+6' },
    ],
  },
  {
    id: 'aurora_omen',
    title: '天顶极光垂落',
    desc: '培养皿上空亮起大片荧光绿极光，像一张被批改过的报表。',
    preferredMaps: ['glacier_shatter'],
    mapTwists: {
      glacier_shatter: '碎冰原加成：极地磁极让极光收益额外 +50%！',
    },
    choices: [
      { id: 'pray', label: '组织全皿抬头观礼', effectSummary: '切极光  躁动-28  ★+18~26' },
      { id: 'measure', label: '架起光谱仪猛测', effectSummary: '切极光  ◈+64~96' },
      { id: 'ignore', label: '低头继续干活', effectSummary: '★+14  躁动+8' },
    ],
  },
  {
    id: 'prophet_crab',
    title: '背瓶盖的先知蟹',
    desc: '一只巨蟹爬上陆地，用钳子在地上画出了明天的气温曲线。',
    preferredMaps: ['ring_atoll', 'four_archipelago'],
    choices: [
      { id: 'listen', label: '听它预言立刻换季', effectSummary: '立刻随机换季  ◈+56' },
      { id: 'slice', label: '抓进实验室做切片', effectSummary: '◈+66~82  躁动+14' },
      { id: 'priest', label: '封为护岸大祭司', effectSummary: '★+18  躁动-18  狂热者+1' },
    ],
  },
  {
    id: 'midnight_radio',
    title: '午夜杂音广播',
    desc: '皿里一根弯铁丝意外收到隔壁实验室的播客，小人以为天在讲话。',
    choices: [
      { id: 'tune_in', label: '顺势转播科普频道', effectSummary: '◈+66  1人变电弧行者' },
      { id: 'cut_wire', label: '花星加装屏蔽罩', effectSummary: '分裂-18  躁动-18', costFaith: 20 },
      { id: 'white_noise', label: '混入催眠白噪音', effectSummary: '躁动-26  ★+14' },
    ],
  },
  {
    id: 'double_sun_lamp',
    title: '台灯忘关过热',
    desc: '观察灯烤了三小时，皿内热浪翻滚，水面直冒细泡。',
    preferredMaps: ['volcanic_rift', 'pangea_tribes'],
    mapTwists: {
      glacier_shatter: '碎冰原奇遇：融出天然温泉池，全岛泡汤 ◈+74 且躁动-26！',
    },
    choices: [
      { id: 'cool_down', label: '花星开冷风急散热', effectSummary: '温度-18°C  躁动-14', costFaith: 22 },
      { id: 'bake_salt', label: '趁热晒盐冲产熵', effectSummary: '温度+10°C  ◈+58~74' },
      { id: 'magnify', label: '拿放大镜继续烤', effectSummary: '温度+18°C  ◈+76  冲蒸干结局!' },
    ],
  },
  {
    id: 'relic_auction',
    title: '玻璃碎屑拍卖会',
    desc: '有人捡到一粒实验台掉落的玻璃渣，当成“苍穹残片”炒到天价。',
    choices: [
      { id: 'buy_back', label: '匿名花星回购补墙', effectSummary: '皿体+14%  ◈+72', costFaith: 30 },
      { id: 'counterfeit', label: '再抖三粒进去卖', effectSummary: '★+32  分裂+15  躁动+14' },
      { id: 'truth', label: '托梦戳穿它是垃圾', effectSummary: '分裂-22  ◈+36' },
    ],
  },
  {
    id: 'cyber_bug',
    title: '义体固件集体蓝屏',
    desc: '义体居民集体僵直在原地，机械臂以 45 度角同步报错。',
    mapTwists: {
      glacier_shatter: '碎冰原：低温自带液氮散热，热更新后收益 ×1.45！',
    },
    choices: [
      { id: 'hotfix', label: '花星推付费热更新', effectSummary: '义体+1  ◈+84~120', costFaith: 32 },
      { id: 'reboot', label: '拉闸强制重启', effectSummary: '躁动-24  ◈+26' },
      { id: 'call_feature', label: '公告称这是新特性', effectSummary: '免★  ◈+46  躁动+12' },
    ],
  },
  {
    id: 'cold_snap_tea',
    title: '寒潮避风茶话会',
    desc: '大风把不同族群逼进同一座避风岩洞，宿敌被迫围坐喝热水。',
    preferredMaps: ['glacier_shatter', 'pangea_tribes'],
    choices: [
      { id: 'share_fire', label: '添柴一起烤火和解', effectSummary: '分裂-24  躁动-20  ◈+44' },
      { id: 'frost_tax', label: '趁机征取暖星税', effectSummary: '★+24  躁动+16' },
      { id: 'pour_oil', label: '滴点黑油助燃升温', effectSummary: '温度+12°C  ◈+52  烟雾+25%' },
      { id: 'glacier_feast', label: '碎冰专属：办冰雕宴', effectSummary: '免★  ★+22  ◈+72  躁动-20', mapOnly: 'glacier_shatter' },
    ],
  },
  {
    id: 'glass_condensation',
    title: '皿盖悬着巨型水珠',
    desc: '顶盖凝起一颗大水珠，摇摇欲坠地悬在最热闹的聚落正上方。',
    mapTwists: {
      volcanic_rift: '火山谷：水珠砸进岩浆炸起漫天白雾，降温 -16°C 且 ◈+84！',
      glacier_shatter: '碎冰原：半空冻成冰晶矿，抖落可得 ★+16 与 ◈+76！',
    },
    choices: [
      { id: 'shake_drop', label: '弹一下让它掉下来', effectSummary: '按地图触发蒸汽/冰晶/洪水奇观' },
      { id: 'wipe', label: '花星拿棉签擦干', effectSummary: '皿体+12%  躁动-14', costFaith: 14 },
      { id: 'holy_water', label: '宣布这是天降圣水', effectSummary: '★+22  躁动+14' },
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

export interface EventOutcomeContext {
  mapId: MapId;
  yieldMult: number;
  addFaith: (n: number) => void;
  addEntropy: (n: number) => void;
  addFlag: (flag: StoryFlag) => void;
  queueFollowup: (eventId: DishEventId, delaySec: number, reason: string) => void;
  spawnCitizen: (m: MutationType, count?: number) => void;
  mutateAny: (from: MutationType | null, to: MutationType, count: number) => void;
  spawnBuilding: (b: 'refinery' | 'totem' | 'ppt_tower' | 'furnace' | 'crater' | 'cyber_spire' | 'spore_hive') => void;
  setWeather: (w: WeatherType) => void;
  shiftTemp: (delta: number) => void;
  shiftRad: (delta: number) => void;
  shiftUnrest: (delta: number) => void;
  shiftSchism: (delta: number) => void;
  shiftSmog: (delta: number) => void;
  shiftIntegrity: (delta: number) => void;
  addCracks: (n: number) => void;
  setPieTimer: (sec: number) => void;
  launchRaids: () => void;
  shiftSeason: () => void;
  playThunder: () => void;
  unlockAch: (id: 'flesh_beta' | 'cold_adapted' | 'no_vacation_after_death' | 'decent_cooling' | 'mushroom_dish' | 'draw_first' | 'rumor_faster') => void;
}

/**
 * 100% 强类型对应的事件结算器（覆盖全部 30 个事件 + 5 条剧情链 + 地图反转）。
 */
export function applyEventChoice(evId: DishEventId, choiceId: string, ctx: EventOutcomeContext): string {
  const e = (n: number): number => Math.round(n * ctx.yieldMult);
  const m = ctx.mapId;

  switch (evId) {
    // --- Chain 1: Meteor ---
    case 'metal_shard':
      if (choiceId === 'worship') {
        ctx.addFaith(18);
        ctx.shiftSchism(16);
        ctx.addFlag('meteor_cult');
        ctx.queueFollowup('chain_relic_schism', 38, '因封陨铁为圣物引发续章');
        return '陨铁被供上神坛！各族眼红不已，后续将爆发【圣物争夺战】。';
      }
      if (choiceId === 'study') {
        ctx.addFlag('meteor_lab');
        ctx.queueFollowup('chain_orbital_signal', 46, '化验唤醒了陨铁信号');
        if (m === 'volcanic_rift') {
          ctx.spawnCitizen('cyborg', 1);
          ctx.addEntropy(e(80));
          ctx.shiftTemp(8);
          ctx.unlockAch('flesh_beta');
          return '火山热炼生效：陨铁化作高温合金直出义体工，芯片开始发微光！';
        }
        if (m === 'fungal_network') {
          ctx.spawnBuilding('spore_hive');
          ctx.spawnCitizen('mutant', 1);
          ctx.shiftRad(14);
          ctx.addEntropy(e(64));
          return '菌丝瞬间包住陨铁长成金属菌巢，地下脉络开始闪烁！';
        }
        if (m === 'ring_atoll') {
          ctx.setWeather('mag_storm');
          ctx.addEntropy(e(70));
          return '陨铁沉入中央泻湖引发电磁风暴，后续将破译【天外电波】！';
        }
        ctx.spawnCitizen('oil_worker', 1);
        ctx.addEntropy(e(48));
        return '工坊敲开了陨铁外壳，里面的芯片正在默默启动…';
      }
      ctx.addEntropy(e(82));
      ctx.shiftRad(-12);
      return '花星封装切片完成：安全拿到大额科研熵并压低辐射。';

    case 'chain_relic_schism':
      if (choiceId === 'split_relic') {
        ctx.shiftSchism(-18);
        ctx.addEntropy(e(55));
        ctx.queueFollowup('chain_orbital_signal', 42, '切开圣物露出了发信器');
        return '圣物一分为二，切面露出了嗡嗡作响的天外发信器！';
      }
      if (choiceId === 'back_crusade') {
        ctx.shiftSchism(26);
        ctx.addEntropy(e(85));
        ctx.launchRaids();
        ctx.queueFollowup('chain_orbital_signal', 42, '战火激活了圣物核心');
        return '各族全面开战抢夺圣物，战火竟意外激活了陨铁核心！';
      }
      ctx.shiftUnrest(-22);
      ctx.addEntropy(e(65));
      return '你把圣物暂时没收进实验室，冲突迅速平息。';

    case 'chain_orbital_signal':
      if (choiceId === 'decode') {
        ctx.addEntropy(e(160));
        ctx.spawnBuilding('cyber_spire');
        ctx.spawnCitizen('cyborg', 1);
        ctx.unlockAch('flesh_beta');
        return '【陨铁链完结】电波破译成功！皿内立起赛博尖塔并狂飙 +160◈！';
      }
      if (choiceId === 'amplify') {
        ctx.addEntropy(e(120));
        ctx.setWeather('mag_storm');
        ctx.addCracks(1);
        return '【陨铁链完结】信号全皿共振，电磁风暴席卷全场！';
      }
      ctx.shiftIntegrity(18);
      ctx.addFaith(24);
      ctx.shiftUnrest(-16);
      return '【陨铁链完结】砸碎发信器换来满皿安宁与一笔星数补偿。';

    // --- Chain 2: Workers & Ghost Union ---
    case 'worker_petition':
      if (choiceId === 'grant') {
        ctx.shiftUnrest(-32);
        ctx.addEntropy(e(32));
        return '拨款批准轮休，举牌群众满意散去。';
      }
      if (choiceId === 'ignore') {
        ctx.shiftUnrest(m === 'volcanic_rift' ? 30 : 20);
        ctx.addEntropy(e(38));
        ctx.addFlag('workers_ignored');
        ctx.queueFollowup('union_strike', 40, '无视请愿酿成大罢工');
        return '你无视了请愿，各族工地悄悄串连，即将爆发【全皿大罢工】！';
      }
      if (choiceId === 'speedup') {
        ctx.addEntropy(e(62));
        ctx.shiftUnrest(16);
        ctx.mutateAny(null, 'ghost', 1);
        ctx.unlockAch('no_vacation_after_death');
        ctx.queueFollowup('union_strike', 42, '高压提效激怒工友');
        return '强行提效逼出首位夜班幽灵，活人准备发起【全皿大罢工】！';
      }
      ctx.shiftUnrest(-25);
      ctx.addEntropy(e(82));
      ctx.launchRaids();
      return '环礁免税港落地！抗议群众全跑去倒腾船货，产熵大涨！';

    case 'union_strike':
      if (choiceId === 'pay_bonus') {
        ctx.shiftUnrest(-42);
        ctx.setPieTimer(24);
        return '真金白银的星数发下去，罢工立刻和平复工！';
      }
      if (choiceId === 'ghost_scab') {
        ctx.spawnCitizen('ghost', 2);
        ctx.addEntropy(e(60));
        ctx.shiftUnrest(24);
        ctx.addFlag('ghost_union');
        ctx.unlockAch('no_vacation_after_death');
        ctx.queueFollowup('chain_ghost_boardroom', 44, '幽灵顶班后开始组工会');
        return '幽灵顶班保住了产线，但幽灵们开始密谋【接管董事会】！';
      }
      if (choiceId === 'bolt_scare') {
        ctx.playThunder();
        ctx.addEntropy(e(64));
        ctx.shiftSchism(18);
        ctx.addCracks(1);
        return '一道响雷震回工位，人群眼神里多了叛逆火苗。';
      }
      ctx.shiftUnrest(-28);
      ctx.addEntropy(e(78));
      return '火山特供：免费地热券让工人感动复工，工业产熵大涨！';

    case 'chain_ghost_boardroom':
      if (choiceId === 'sign_ghost') {
        ctx.spawnBuilding('furnace');
        ctx.spawnCitizen('ghost', 3);
        ctx.addEntropy(e(110));
        return '【劳资链完结】幽灵熔炉自动落成，夜班永动机全速开动！';
      }
      if (choiceId === 'buyout') {
        ctx.shiftUnrest(-80);
        ctx.addEntropy(e(145));
        return '【劳资链完结】花星买断工会股权，躁动清零且产熵暴涨！';
      }
      ctx.addFaith(28);
      ctx.shiftSchism(-20);
      ctx.shiftTemp(8);
      return '【劳资链完结】强光驱散夜班幽灵，换来一笔清净星数。';

    // --- Chain 3: Spore Hive ---
    case 'spore_bloom_hint':
      if (choiceId === 'let_grow') {
        ctx.spawnBuilding('spore_hive');
        ctx.spawnCitizen('mutant', 1);
        ctx.shiftRad(20);
        ctx.addEntropy(e(m === 'fungal_network' ? 92 : 52));
        ctx.addFlag('spore_fed');
        ctx.unlockAch('mushroom_dish');
        ctx.queueFollowup('spore_cuisine', 42, '蘑菇泛滥后被端上餐桌');
        return '角落长出荧光菌巢！厨师们已盯上它，后续将触发【荧光料理】！';
      }
      if (choiceId === 'sample') {
        ctx.addEntropy(e(78));
        ctx.shiftRad(-10);
        return '规范采样入瓶，安全拿熵又控住辐射。';
      }
      ctx.shiftRad(-18);
      ctx.shiftTemp(12);
      if (m === 'volcanic_rift') {
        ctx.addFaith(22);
        return '火山烤蘑菇意外香飘两岸，吃货凑来 ★+22！';
      }
      ctx.shiftSmog(0.22);
      return '一把火烧清蘑菇，顺带冒出一片黑烟。';

    case 'spore_cuisine':
      if (choiceId === 'national_dish') {
        ctx.mutateAny('primitive', 'mutant', 3);
        ctx.shiftRad(20);
        ctx.addEntropy(e(m === 'fungal_network' ? 105 : 74));
        ctx.addFlag('spore_networked');
        ctx.queueFollowup('chain_mycelium_hive', 44, '全皿食用荧光菌促成地下联网');
        return '荧光国菜封神！地下菌丝开始疯狂蔓延，将迎来【母体联网】！';
      }
      if (choiceId === 'export_rival') {
        ctx.addFaith(22);
        ctx.shiftSchism(18);
        ctx.addEntropy(e(38));
        return '贴牌卖给敌对族群赚了一笔 ★，对岸吃完后骂声震天。';
      }
      ctx.shiftRad(-18);
      ctx.shiftUnrest(14);
      return '全面查封厨房，辐射回落，厨师转行去了地下黑市。';

    case 'chain_mycelium_hive':
      if (choiceId === 'merge_mind') {
        ctx.addEntropy(e(150));
        ctx.spawnCitizen('mutant', 3);
        ctx.shiftSchism(-80);
        return '【菌丝链完结】全皿接入共鸣菌网！分裂清零、产熵暴涨 +150◈！';
      }
      if (choiceId === 'harvest_enzyme') {
        ctx.addFaith(45);
        ctx.addEntropy(e(75));
        ctx.shiftRad(-15);
        return '【菌丝链完结】提取高价荧光酶，星数与产熵双丰收！';
      }
      ctx.shiftRad(-35);
      ctx.shiftIntegrity(16);
      ctx.addEntropy(e(60));
      return '【菌丝链完结】抑菌剂精准控场，稳住生态平衡。';

    // --- Chain 4: Fourth Wall ---
    case 'glass_whisper':
      if (choiceId === 'tap_back') {
        ctx.addEntropy(e(82));
        ctx.addCracks(1);
        ctx.addFlag('glass_replied');
        ctx.queueFollowup('fourth_wall_letter', 42, '回敲玻璃让居民确认了你的存在');
        return '你敲了两下回应，皿里瞬间沸腾——后续将收到【玻璃内侧纸条】！';
      }
      if (choiceId === 'seal') {
        ctx.shiftIntegrity(18);
        ctx.shiftUnrest(-14);
        return '打上一圈加强胶，皿壁结实了不少。';
      }
      ctx.addEntropy(e(48));
      return '你听清了摩斯码节奏，大概在拼“放假”两个字。';

    case 'fourth_wall_letter':
      if (choiceId === 'reply_note') {
        ctx.addEntropy(e(96));
        ctx.addCracks(1);
        ctx.queueFollowup('chain_dish_telescope', 42, '你的回信激发了反观测计划');
        return '你回写了“不行”，学者们气得立刻立项【反观测望远镜】！';
      }
      if (choiceId === 'pretend_blind') {
        ctx.addEntropy(e(38));
        ctx.shiftUnrest(12);
        return '你假装没看见，纸条下多了行小字：“已读不回是吧”。';
      }
      ctx.shiftIntegrity(16);
      ctx.shiftUnrest(-18);
      return '清洁液擦净纸条，皿壁恢复透亮。';

    case 'chain_dish_telescope':
      if (choiceId === 'wave_hand') {
        ctx.addEntropy(e(165));
        ctx.spawnBuilding('cyber_spire');
        ctx.addCracks(1);
        return '【破壁链完结】你比了个耶，全皿惊叹产熵狂飙 +165◈！';
      }
      if (choiceId === 'flash_lamp') {
        ctx.shiftIntegrity(14);
        ctx.addEntropy(e(85));
        ctx.shiftSchism(15);
        return '【破壁链完结】闪光灯晃花了镜头，暂时保住观察隐私。';
      }
      ctx.addEntropy(e(180));
      ctx.shiftUnrest(-30);
      ctx.spawnCitizen('cyborg', 2);
      ctx.unlockAch('flesh_beta');
      return '【破壁链完结】给学者批了经费，他们转头替你猛刷 +180◈！';

    // --- Chain 5: Smuggler Empire ---
    case 'island_trade_fair':
      if (choiceId === 'tax') {
        const gain = m === 'four_archipelago' ? 34 : m === 'ring_atoll' ? 28 : 22;
        ctx.addFaith(gain);
        ctx.shiftUnrest(12);
        ctx.addFlag('smuggler_pact');
        ctx.queueFollowup('strait_smuggler', 42, '夜市催生地下走私航线');
        return `收进摊位税 ★+${gain}，商帮趁机筹建【午夜走私船队】！`;
      }
      if (choiceId === 'sponsor') {
        const mult = m === 'four_archipelago' ? 1.45 : m === 'ring_atoll' ? 1.35 : 1;
        ctx.shiftSchism(-22);
        ctx.addEntropy(e(Math.round(78 * mult)));
        ctx.launchRaids();
        ctx.queueFollowup('strait_smuggler', 44, '繁荣商贸衍生灰色走私');
        return '贸易补贴大热！航运产熵飙升，地下走私线也跟着活跃起来。';
      }
      ctx.shiftSchism(24);
      ctx.addEntropy(e(62));
      return '假筹码撒进夜市，讨价还价秒变跨族混战！';

    case 'strait_smuggler':
      if (choiceId === 'blind_eye') {
        ctx.addFaith(24);
        ctx.addEntropy(e(48));
        ctx.shiftSchism(10);
        ctx.queueFollowup('chain_star_bank', 44, '默许走私孕育出地下星数银行');
        return '收下过路费 ★+24，商帮迅速坐大，即将开设【地下星数银行】！';
      }
      if (choiceId === 'seize') {
        ctx.addEntropy(e(90));
        ctx.shiftRad(10);
        return '扣货充公，实验室直接收割大额禁运样本熵！';
      }
      ctx.playThunder();
      ctx.shiftSchism(-16);
      ctx.spawnCitizen('arc', 1);
      ctx.addEntropy(e(46));
      return '小雷精准端掉走私艇，船长游上岸成了电弧行者。';

    case 'chain_star_bank':
      if (choiceId === 'withdraw') {
        ctx.addFaith(65);
        ctx.shiftUnrest(14);
        return '【黑市链完结】提现地下分红 ★+65，实验室预算瞬间充裕！';
      }
      if (choiceId === 'invest_rd') {
        ctx.addEntropy(e(155));
        ctx.shiftSchism(-15);
        return '【黑市链完结】全额转投科研，文明跃迁进度狂飙 +155◈！';
      }
      ctx.addFaith(38);
      ctx.addEntropy(e(80));
      ctx.shiftUnrest(28);
      return '【黑市链完结】突击抄家星熵双收，就是民间怨声沸腾。';

    // --- 15 Standalone & Map-Special Events ---
    case 'strait_frost':
      if (choiceId === 'skate') {
        if (m === 'volcanic_rift') {
          ctx.setWeather('smog_fog');
          ctx.shiftTemp(10);
          ctx.addEntropy(e(90));
          return '火山反转：寒锋撞上熔岩炸出漫天黑曜石蒸汽，产熵暴走 +90◈！';
        }
        if (m === 'glacier_shatter') {
          ctx.shiftTemp(-14);
          ctx.spawnCitizen('frostborn', 2);
          ctx.addEntropy(e(68));
          ctx.unlockAch('cold_adapted');
          return '碎冰冻成一整块冰洲！诞生两名雪民且冰上狂欢！';
        }
        ctx.shiftTemp(-12);
        ctx.shiftUnrest(-26);
        ctx.addEntropy(e(48));
        return '全皿办起冰上联赛，连宿敌都忙着扔冰壶去了。';
      }
      if (choiceId === 'ice_road') {
        ctx.shiftSchism(18);
        ctx.addEntropy(e(62));
        ctx.launchRaids();
        return '通道开放，跨族摩擦带来了丰厚产熵。';
      }
      ctx.shiftTemp(16);
      ctx.shiftUnrest(-18);
      return '开台灯化冰稳温，全皿回归温和秩序。';

    case 'ghost_inspector':
      if (choiceId === 'cooperate') {
        ctx.spawnCitizen('ghost', 2);
        ctx.unlockAch('no_vacation_after_death');
        return '巡视员喜提永久编制，多出两名不领工资的夜班监管。';
      }
      if (choiceId === 'bribe') {
        ctx.addEntropy(e(70));
        ctx.shiftUnrest(-20);
        return '烧纸钱打点体面，换来安静工地与高熵报告。';
      }
      ctx.shiftUnrest(18);
      ctx.addEntropy(e(30));
      return '大门反锁没拦住穿墙幽灵，广场上贴满投诉信。';

    case 'dish_resonance_hum':
      if (choiceId === 'tune') {
        const gain = m === 'glacier_shatter' ? 102 : m === 'volcanic_rift' ? 90 : 68;
        ctx.addEntropy(e(gain));
        if (m === 'volcanic_rift') ctx.shiftTemp(12);
        else ctx.setWeather('mag_storm');
        ctx.addCracks(1);
        return `跟着节拍共振调音！收获 +${e(gain)}◈，皿壁多出一道细纹。`;
      }
      if (choiceId === 'dampen') {
        ctx.shiftIntegrity(18);
        ctx.shiftUnrest(-20);
        return '静音棉立刻止住共振，皿体完整度明显修复。';
      }
      ctx.addFaith(18);
      ctx.shiftUnrest(-10);
      return '嗡鸣声被谱成圣咏播放，稳收 ★+18。';

    case 'meteor_tourist_boom':
      if (choiceId === 'promote') {
        ctx.spawnBuilding('crater');
        ctx.addEntropy(e(m === 'volcanic_rift' ? 120 : 76));
        return m === 'volcanic_rift' ? '火山温泉陨石坑卖爆！产熵飙升 +120◈！' : '网红景区剪彩，排队人群狂刷产熵！';
      }
      if (choiceId === 'cap') {
        ctx.addFaith(18);
        ctx.shiftUnrest(-12);
        return '限流售票井井有条，门票 ★+18 落袋。';
      }
      ctx.shiftSchism(-14);
      ctx.shiftUnrest(16);
      ctx.addEntropy(e(38));
      return '免费开放口碑拉满，但满地垃圾气坏了环卫。';

    case 'acid_cloud_front':
      if (choiceId === 'shield') {
        ctx.setWeather('clear');
        ctx.shiftSmog(-0.35);
        ctx.unlockAch('decent_cooling');
        return '防酸棚及时张开，晴空回归、浓雾尽散。';
      }
      if (choiceId === 'collect') {
        ctx.addEntropy(e(m === 'glacier_shatter' ? 84 : 54));
        ctx.shiftRad(12);
        return m === 'glacier_shatter' ? '酸云冻成高纯冰晶雹，大赚 +84◈！' : '铁桶接回不少高能酸液样本。';
      }
      ctx.setWeather('acid_rain');
      if (m === 'fungal_network') {
        ctx.spawnCitizen('mutant', 2);
        ctx.shiftRad(18);
        ctx.addEntropy(e(82));
        return '菌丝网反转：酸雨成了顶级营养液，孢子怪狂欢 +82◈！';
      }
      ctx.shiftUnrest(14);
      ctx.addEntropy(e(42));
      return '绿雨淅沥落下，屋顶开始滋滋冒泡。';

    case 'neon_leak':
      if (choiceId === 'embrace') {
        ctx.spawnBuilding('cyber_spire');
        ctx.spawnCitizen('cyborg', 1);
        ctx.addEntropy(e(75));
        ctx.unlockAch('flesh_beta');
        return '全城霓虹改造竣工，赛博尖塔点亮夜空！';
      }
      if (choiceId === 'tap') {
        ctx.addEntropy(e(52));
        ctx.addFaith(14);
        if (m === 'ring_atoll') ctx.spawnCitizen('arc', 1);
        return '偷电接进作坊，灯更亮了，顺带电出静电火花。';
      }
      ctx.shiftUnrest(-22);
      return '断电检修一晚，大伙难得早睡了一次。';

    case 'rumor_mill_surge':
      if (choiceId === 'back_pie') {
        ctx.shiftSchism(-24);
        ctx.setPieTimer(20);
        ctx.unlockAch('draw_first');
        return '圆滚滚的大饼堵住了七个版本的谣言。';
      }
      if (choiceId === 'fuel') {
        ctx.shiftSchism(24);
        ctx.shiftUnrest(16);
        ctx.addEntropy(e(64));
        ctx.unlockAch('rumor_faster');
        return '你添了两句细节，谣言立刻演变成全图口水战！';
      }
      ctx.addEntropy(e(34));
      ctx.shiftSchism(6);
      return '严正澄清贴出去后，评论区多出了第八个版本。';

    case 'aurora_omen':
      if (choiceId === 'pray') {
        ctx.setWeather('aurora');
        ctx.addFaith(m === 'glacier_shatter' ? 26 : 18);
        ctx.shiftUnrest(-28);
        return '极光垂落全皿，居民抬头看呆，躁动暴跌。';
      }
      if (choiceId === 'measure') {
        ctx.setWeather('aurora');
        ctx.addEntropy(e(m === 'glacier_shatter' ? 96 : 64));
        return '光谱仪抓满极光数据，科研产熵暴涨！';
      }
      ctx.addFaith(14);
      ctx.shiftUnrest(8);
      return '大家低头继续拧螺丝，偶尔偷瞄天顶绿光。';

    case 'prophet_crab':
      if (choiceId === 'listen') {
        ctx.shiftSeason();
        ctx.addEntropy(e(56));
        return '先知蟹画完曲线钻进沙里，培养皿果然立刻换季！';
      }
      if (choiceId === 'slice') {
        ctx.shiftUnrest(14);
        ctx.addEntropy(e(m === 'fungal_network' ? 82 : 66));
        return '切片数据极佳，海滩信徒看你的眼神变深沉了。';
      }
      ctx.addFaith(18);
      ctx.shiftUnrest(-18);
      ctx.spawnCitizen('zealot', 1);
      return '护岸大祭司上任，沙滩上多出一排举瓶盖的信徒。';

    case 'midnight_radio':
      if (choiceId === 'tune_in') {
        ctx.addEntropy(e(66));
        ctx.mutateAny('primitive', 'arc', 1);
        return '科普广播让听众头皮发麻，直接进化成电弧行者！';
      }
      if (choiceId === 'cut_wire') {
        ctx.shiftSchism(-18);
        ctx.shiftUnrest(-18);
        return '屏蔽罩一扣，隔壁深夜播客彻底静音。';
      }
      ctx.shiftUnrest(-26);
      ctx.addFaith(14);
      return '白噪音催眠奇效，小人睡得香甜还梦出星数。';

    case 'double_sun_lamp':
      if (choiceId === 'cool_down') {
        ctx.shiftTemp(-18);
        ctx.shiftUnrest(-14);
        return '应急冷风吹散热浪，培养皿从铁板烧边缘拉回。';
      }
      if (choiceId === 'bake_salt') {
        ctx.shiftTemp(10);
        if (m === 'glacier_shatter') {
          ctx.shiftUnrest(-26);
          ctx.addEntropy(e(74));
          return '碎冰奇遇：台灯融出天然温泉池，全岛泡汤刷爆熵值！';
        }
        ctx.addEntropy(e(58));
        return '岸边晒出厚厚盐霜，工业作坊趁热赶工。';
      }
      ctx.shiftTemp(18);
      ctx.addEntropy(e(76));
      ctx.shiftUnrest(14);
      return '放大镜聚光直烤！温度猛蹿，离热力学蒸干更近一步！';

    case 'relic_auction':
      if (choiceId === 'buy_back') {
        ctx.shiftIntegrity(14);
        ctx.addEntropy(e(72));
        return '匿名回购碎片补墙，顺手拿到一批珍贵数据。';
      }
      if (choiceId === 'counterfeit') {
        ctx.addFaith(32);
        ctx.shiftSchism(15);
        ctx.shiftUnrest(14);
        return '再抖三粒玻璃渣进场，拍卖行沸腾，星数滚滚而来！';
      }
      ctx.shiftSchism(-22);
      ctx.addEntropy(e(36));
      return '托梦辟谣戳穿古董泡沫，各族一时陷入沉默。';

    case 'cyber_bug':
      if (choiceId === 'hotfix') {
        ctx.addEntropy(e(m === 'glacier_shatter' ? 120 : 84));
        ctx.spawnCitizen('cyborg', 1);
        ctx.unlockAch('flesh_beta');
        return m === 'glacier_shatter' ? '冰原液氮散热加持！热更新后义体超频 +120◈！' : '热更新推送完毕，义体恢复满载工作。';
      }
      if (choiceId === 'reboot') {
        ctx.shiftUnrest(-24);
        ctx.addEntropy(e(26));
        return '拉闸十秒重开，世界重归安详。';
      }
      ctx.addEntropy(e(46));
      ctx.shiftUnrest(12);
      return '“这不是蓝屏，是礼貌待机。”居民翻白眼接受了。';

    case 'cold_snap_tea':
      if (choiceId === 'share_fire') {
        ctx.shiftSchism(-24);
        ctx.shiftUnrest(-20);
        ctx.addEntropy(e(44));
        return '宿敌围炉喝完一壶热水，至少今晚不拆彼此屋顶了。';
      }
      if (choiceId === 'frost_tax') {
        ctx.addFaith(24);
        ctx.shiftUnrest(16);
        return '取暖星税精准落袋，小人们哆嗦着记下这笔账。';
      }
      if (choiceId === 'pour_oil') {
        ctx.shiftTemp(12);
        ctx.shiftSmog(0.25);
        ctx.addEntropy(e(52));
        return '一滴黑油让岩洞变桑拿，工业化顺带提速。';
      }
      ctx.addFaith(22);
      ctx.addEntropy(e(72));
      ctx.shiftUnrest(-20);
      return '碎冰特供：冰雕茶宴惊艳全皿，星数、产熵与口碑三丰收！';

    case 'glass_condensation':
      if (choiceId === 'shake_drop') {
        if (m === 'volcanic_rift') {
          ctx.shiftTemp(-16);
          ctx.addEntropy(e(84));
          return '火山蒸汽奇观：大水珠砸进岩浆炸起白雾，爽快降温又暴熵！';
        }
        if (m === 'glacier_shatter') {
          ctx.addEntropy(e(76));
          ctx.addFaith(16);
          return '碎冰异象：水珠半空冻成巨型冰晶砸下，矿工捡了大便宜！';
        }
        ctx.setWeather('acid_rain');
        ctx.addEntropy(e(48));
        return '弹指落下大水珠，小人们把这天记作“大洪水元年”。';
      }
      if (choiceId === 'wipe') {
        ctx.shiftIntegrity(12);
        ctx.shiftUnrest(-14);
        return '棉签擦得干干净净，危机消弭于无形。';
      }
      ctx.addFaith(22);
      ctx.shiftUnrest(14);
      return '屋顶湿透了，但“天降圣水”的香火星数立刻到账。';
  }
}
