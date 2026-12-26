import { BIOMES, getFusionRecipe } from './biomes';
import { MAP_BY_ID } from './config';
import type {
  AchievementId,
  BiomeId,
  BuildingType,
  DishEventConfig,
  DishEventId,
  FactionId,
  MapId,
  MutationType,
  ResolvedEventView,
  StoryFlag,
  TechStage,
  WeatherType,
} from './types';

export interface EventOutcomeContext {
  faithDelta: number;
  entropyDelta: number;
  tempDelta: number;
  radDelta: number;
  unrestDelta: number;
  schismDelta: number;
  setWeather?: WeatherType;
  triggerComboName?: string;
  triggerComboColor?: string;
  addStoryFlag?: StoryFlag;
  queueEvent?: { eventId: DishEventId; delaySec: number; reason: string };
  addFood?: { faction: FactionId | 'all'; amount: number };
  startWar?: { attacker: FactionId; defender: FactionId; reason: string };
  stopWar?: boolean;
  formAlliance?: { a: FactionId; b: FactionId };
  fuseAllies?: { a: FactionId; b: FactionId };
  freezeStraitSec?: number;
  advanceTech?: { faction: FactionId | 'all'; xp: number; forceMinStage?: TechStage };
  spawnHero?: { faction: FactionId };
  triggerQuake?: { faction?: FactionId };
  triggerTsunami?: boolean;
  sparkRebels?: { faction?: FactionId };
  curePlague?: boolean;
  sparkPlague?: { faction?: FactionId };
  extinguishAllFires?: boolean;
  igniteWildfire?: { faction?: FactionId };
  pacifyRiots?: boolean;
  mutateArea?: { faction: FactionId; to: MutationType; count: number };
  buildStructure?: { faction: FactionId; type: BuildingType };
  unlockAchievement?: AchievementId;
  logLine: string;
}

export const DISH_EVENTS: Record<DishEventId, DishEventConfig> = {
  // =========================================================================
  // 11 LIVE REAL-TIME CRISIS & DYNASTY EVENTS
  // =========================================================================
  crisis_famine_raid: {
    id: 'crisis_famine_raid',
    title: '🌾 断粮危机：{F1}欲越境抢仓',
    isCrisis: true,
    defaultChoiceId: 'ignore',
    desc: '{F1}粮仓见底、农田枯黄，饿红眼的饥民抄起木矛，正商议突袭{F2}夺粮！',
    choices: [
      { id: 'drop_grain', label: '降下神粮赈灾', effectSummary: '-12★，{F1}+45🌾，止饥安民、免去战祸', costFaith: 12 },
      { id: 'raid_neighbor', label: '默许越境抢粮', effectSummary: '立刻引爆{F1}攻打{F2}的抢粮战，+◈36' },
      { id: 'ignore', label: '听天由命', effectSummary: '饥荒蔓延，民怨 +12，考验部落韧性' },
    ],
  },
  crisis_plague_outbreak: {
    id: 'crisis_plague_outbreak',
    title: '☣ 绿斑瘟疫：{F1}请求驱疫',
    isCrisis: true,
    defaultChoiceId: 'let_spread',
    desc: '{F1}城内燃起艾草浓烟，绿色毒雾沿街道扩散，染病者接连倒下！',
    choices: [
      { id: 'heal', label: '降下圣泉驱疫', effectSummary: '-14★，全世治愈瘟疫并获永久抗体！', costFaith: 14 },
      { id: 'quarantine', label: '严令封城隔离', effectSummary: '遏制外传并返还 +14★，但民怨 +12' },
      { id: 'let_spread', label: '任由自然筛选', effectSummary: '瘟疫继续蔓延，幸存者有概率生出抗体，+◈35' },
    ],
  },
  crisis_border_war: {
    id: 'crisis_border_war',
    title: '⚔ 烽火连天：{F1}与{F2}大决战',
    isCrisis: true,
    defaultChoiceId: 'escalate',
    desc: '{F1}与{F2}战旗猎猎、箭雨交织，边疆民居燃起滚滚浓烟，战局来到胜负分水岭！',
    choices: [
      { id: 'back_attacker', label: '助威{F1}决胜', effectSummary: '赐{F1}军粮与铁甲，加速攻城吞并，+◈44' },
      { id: 'mediate', label: '降下和平神谕', effectSummary: '-14★，立刻停战缔结盟约、共享商路！', costFaith: 14 },
      { id: 'escalate', label: '观望惨烈厮杀', effectSummary: '双方死战不止，战后将立起英雄墓碑，+◈50' },
    ],
  },
  crisis_wildfire_panic: {
    id: 'crisis_wildfire_panic',
    title: '🔥 山火逼城：{F1}农田告急',
    isCrisis: true,
    defaultChoiceId: 'burn_out',
    desc: '熊熊野火吞噬林地逼近{F1}粮仓，火光映红天穹，居民惊慌奔逃！',
    choices: [
      { id: 'rain', label: '唤来甘霖扑灭', effectSummary: '-12★，立刻扑灭全世明火、肥沃焦土 +28🌾', costFaith: 12 },
      { id: 'firebreak', label: '抢建防火沟渠', effectSummary: '灭火并获得焦炭冶炼经验，科技大进！' },
      { id: 'burn_out', label: '任由烈火肆虐', effectSummary: '高温 +6°C，可能烧毁农田，+◈34' },
    ],
  },
  crisis_hero_coronation: {
    id: 'crisis_hero_coronation',
    title: '👑 乱世英杰：{F1}传奇领袖崛起',
    isCrisis: true,
    defaultChoiceId: 'inspire',
    desc: '{F1}的传奇英雄威望如日中天，万民高呼其名，等待你指引他的宿命道路！',
    choices: [
      { id: 'conqueror', label: '赐予征伐王冠', effectSummary: '率军向{F2}发起统一圣战，士气暴涨 +◈52' },
      { id: 'inspire', label: '赐予贤王圣典', effectSummary: '全世民怨 -20，科技与粮仓双双丰收，+★24' },
      { id: 'alliance_king', label: '遣使号召诸族结盟', effectSummary: '与{F2}缔结黄金同盟，开启和平联邦！' },
    ],
  },
  crisis_civil_riot: {
    id: 'crisis_civil_riot',
    title: '✊ 民怨沸腾：{F1}爆发火把暴乱',
    isCrisis: true,
    defaultChoiceId: 'harsh',
    desc: '赋税、饥荒与拥挤逼出了怒火！{F1}的暴民高举火把冲向城心！',
    choices: [
      { id: 'concede', label: '开仓减赋安抚', effectSummary: '-14★，立刻平息暴乱，{F1}+32🌾、民怨 -28', costFaith: 14 },
      { id: 'harsh', label: '铁腕镇压乱党', effectSummary: '保住权威但埋下叛军火种，分裂 +14、+◈42' },
      { id: 'reform', label: '立宪分权改制', effectSummary: '平息暴乱并推动时代科技跃迁，+◈36' },
    ],
  },
  crisis_overpopulation: {
    id: 'crisis_overpopulation',
    title: '🏘 人满为患：{F1}土地承载告警',
    isCrisis: true,
    defaultChoiceId: 'expand_war',
    desc: '{F1}人丁爆满、田地不够分，年轻一辈吵着要越境抢地或另立新邦！',
    choices: [
      { id: 'expand_war', label: '默许扩土征伐', effectSummary: '{F1}向{F2}发动抢地大战，消化过剩人口 +◈46' },
      { id: 'new_farms', label: '赐下沃土开荒', effectSummary: '-14★，辟出新农田 +36🌾、民怨 -18', costFaith: 14 },
      { id: 'split_rebel', label: '放任分裂出走', effectSummary: '部分族人举旗另立叛军/新邦，局势大变！' },
    ],
  },
  crisis_unification_coronation: {
    id: 'crisis_unification_coronation',
    title: '👑 天下一统：{F1}加冕世界帝国！',
    isCrisis: true,
    defaultChoiceId: 'benevolent',
    desc: '漫长征伐终于落幕，{F1}将唯一国旗插遍四方，万民仰望苍穹等待新帝国国策！',
    choices: [
      { id: 'benevolent', label: '行仁政开黄金盛世', effectSummary: '全图欢庆、民怨 -26、赐粮建奇观，稳步走向[永耀帝国]！' },
      { id: 'iron_tax', label: '严法集权速推科技', effectSummary: '科技与声望暴涨 +◈110，但民怨 +22（小心叛军起义！）' },
    ],
  },
  crisis_rebel_secession: {
    id: 'crisis_rebel_secession',
    title: '🏴 裂土称王：帝国边疆燃起黑红叛旗！',
    isCrisis: true,
    defaultChoiceId: 'civil_war',
    desc: '旧邦遗民不堪压迫与拥挤，在{F2}故地燃起烽火自立叛军，向{F1}皇朝宣战！',
    choices: [
      { id: 'civil_war', label: '爆发惨烈平叛内战', effectSummary: '王朝与叛军正面血战，胜败将决定中兴或崩盘！' },
      { id: 'grant_federal', label: '改制诸族联邦和解', effectSummary: '-18★，停止流血，改建[和平同盟]，民怨 -28', costFaith: 18 },
    ],
  },
  crisis_earthquake_omen: {
    id: 'crisis_earthquake_omen',
    title: '🌋 地脉震颤：{F1}地下传出闷雷',
    isCrisis: true,
    defaultChoiceId: 'quake_hit',
    desc: '井水翻涌、鸟兽惊飞，{F1}脚下的地壳板块即将发生剧烈错动！',
    choices: [
      { id: 'quake_hit', label: '静观大地震重塑山河', effectSummary: '撕裂永久峡谷改变地形，且有高概率震出黄金/石油矿脉！' },
      { id: 'stabilize', label: '神力稳固地壳', effectSummary: '-16★，保住城防与农田，全世感恩 +◈38', costFaith: 16 },
    ],
  },
  crisis_tsunami_surge: {
    id: 'crisis_tsunami_surge',
    title: '🌊 骇浪将至：外海退潮百丈！',
    isCrisis: true,
    defaultChoiceId: 'let_wave',
    desc: '海水诡异暴退露出海底礁石，远方海平面升起一道遮天白浪！',
    choices: [
      { id: 'let_wave', label: '任由海啸重塑海岸', effectSummary: '巨浪横扫并永久淹没低洼滩涂，退潮后沃泥丰产 +◈55' },
      { id: 'evacuate', label: '神谕高地避难', effectSummary: '-12★，大幅减少伤亡，海啸仍会重塑海岸线！', costFaith: 12 },
    ],
  },

  // =========================================================================
  // 8 DISCOVERY & EVOLUTION STORY CHAINS (Gold / Oil / Steam / Mech / Relics)
  // =========================================================================
  disc_gold_vein: {
    id: 'disc_gold_vein',
    title: '✨ 平民奇遇：{F1}挖出巨型黄金矿脉！',
    chainLabel: '黄金时代奇遇 1/2',
    defaultChoiceId: 'mint_coin',
    desc: '{F1}一名农夫深耕掘土时，铁镐撞出刺眼金光——整条露天黄金脉暴露在阳光下！',
    choices: [
      { id: 'mint_coin', label: '铸金币通商万邦', effectSummary: '神恩 +38★、商队大兴（小心{F2}眼红劫掠！）', chainNextTag: '开启淘金商潮' },
      { id: 'gold_wonder', label: '秘藏黄金筑圣殿', effectSummary: '立起金色圣坛 +◈75，但重役埋下矿工不满', chainNextTag: '埋下矿潮伏笔' },
      { id: 'share_gold', label: '分金诸族缔结盟约', effectSummary: '与{F2}立刻结盟共享富足，民怨 -15 +◈45', chainNextTag: '开启黄金同盟' },
    ],
  },
  disc_gold_aftermath: {
    id: 'disc_gold_aftermath',
    title: '✨ 黄金余波：富庶引来风云变幻',
    chainLabel: '黄金时代奇遇 2/2',
    defaultChoiceId: 'defend_gold',
    desc: '{F1}的黄金传说传遍四海——{F2}陈兵边境蠢蠢欲动，城内矿工也在争夺分配权！',
    choices: [
      { id: 'defend_gold', label: '以金铸甲、整军备战', effectSummary: '推进科技至铁器/蒸汽，爆发黄金争夺战 +◈80' },
      { id: 'gold_charter', label: '设立万邦黄金银行', effectSummary: '与{F2}签下和平通商盟约，神恩 +48★！' },
    ],
  },
  disc_black_gold_oil: {
    id: 'disc_black_gold_oil',
    title: '🛢 黑金喷涌：{F1}凿出滚滚地下石油！',
    chainLabel: '工业机械进化 1/2',
    defaultChoiceId: 'ignite_steam',
    desc: '{F1}凿井取水时，漆黑粘稠的液体冲天喷涌，遇火竟燃起炽热烈焰——这是推动文明跨代的「黑金」！',
    choices: [
      { id: 'ignite_steam', label: '点燃蒸汽炉（工业革命！）', effectSummary: '{F1}立刻跃迁至【蒸汽黑金】时代！建炼炉 +◈95，伴生微雾霾', chainNextTag: '开启蒸汽纪元' },
      { id: 'black_fire_arms', label: '浇铸黑火战具征服四方', effectSummary: '{F1}战力飙升并向{F2}宣战，科技大进 +◈85', chainNextTag: '开启黑火争霸' },
      { id: 'seal_well', label: '封井护田、敬畏大地', effectSummary: '免除污染，全族农田大丰收 +45🌾、神恩 +28★' },
    ],
  },
  disc_steam_smoke: {
    id: 'disc_steam_smoke',
    title: '⚙ 齿轮轰鸣：{F1}迈向全自动化机械！',
    chainLabel: '工业机械进化 2/2',
    defaultChoiceId: 'mech_leap',
    desc: '自从点燃黑金，{F1}的工匠从蒸汽机一路研造出精密齿轮与自动机械臂，文明站在机械飞升门槛上！',
    choices: [
      { id: 'mech_leap', label: '跨入【机械星海】纪元！', effectSummary: '{F1}直升最高机械科技，建起天工尖塔并诞生首批义体！' },
      { id: 'clean_steam', label: '改良清洁蒸汽稳步发展', effectSummary: '清除雾霾、粮产大涨 +35🌾，稳冲和平星海结局！' },
    ],
  },
  disc_ancient_mech: {
    id: 'disc_ancient_mech',
    title: '🤖 地底遗骸：{F1}挖出史前机械核心！',
    chainLabel: '远古科技奇遇',
    defaultChoiceId: 'decode',
    desc: '{F1}矿工在深岩层掘出一具仍在闪烁蓝光的金属巨械，与周围石器茅屋格格不入！',
    choices: [
      { id: 'decode', label: '拆解逆向研究', effectSummary: '{F1}科技连跳一阶并诞生 1 名机械义体，+◈90！' },
      { id: 'worship', label: '奉为圣物立坛供奉', effectSummary: '神恩 +40★、士气大涨，但排斥外来异族' },
    ],
  },
  disc_iron_meteor: {
    id: 'disc_iron_meteor',
    title: '☄ 陨铁天降：{F1}拾获星辰寒铁',
    defaultChoiceId: 'forge_iron',
    desc: '一颗赤热流星坠入{F1}荒原，冷却后留下比石头坚硬十倍的天外精铁！',
    choices: [
      { id: 'forge_iron', label: '开炉锻造铁犁与铁剑', effectSummary: '{F1}跨入【铁器城邦】时代，建铁炉 +◈65！' },
      { id: 'trade_iron', label: '与{F2}共享铁艺换粮', effectSummary: '两族科技同升并缔结贸易和平，+32🌾！' },
    ],
  },
  disc_ancient_codex: {
    id: 'disc_ancient_codex',
    title: '📜 古碑法典：{F1}破译远古治世石碑',
    defaultChoiceId: 'enact_law',
    desc: '山崖崩塌露出一面刻满星图与律文的远古巨碑，长老们争论该如何践行碑文。',
    choices: [
      { id: 'enact_law', label: '依碑立仁政法典', effectSummary: '全世民怨 -22，神恩 +32★，推进和平演进' },
      { id: 'war_codex', label: '摘录兵法统军拓土', effectSummary: '{F1}诞生传奇将领并大幅提升战力！' },
    ],
  },
  disc_sacred_spring: {
    id: 'disc_sacred_spring',
    title: '💧 灵泉涌出：{F1}发现不枯治愈圣泉',
    defaultChoiceId: 'drink_spring',
    desc: '地震后的山谷渗出碧蓝泉水，饮者百病不侵、农田灌溉倍增！',
    choices: [
      { id: 'drink_spring', label: '引泉灌田治疫', effectSummary: '治愈疫病、{F1}+44🌾、建良田，民心大振' },
      { id: 'shrine_spring', label: '筑泉神庙迎诸族朝圣', effectSummary: '神恩 +36★，与{F2}关系转暖缔结通商' },
    ],
  },

  // =========================================================================
  // 5 SPECIES & HERO DRAG-DROP LINKAGE EVENTS
  // =========================================================================
  drag_hero_envoy: {
    id: 'drag_hero_envoy',
    title: '👑 孤胆使者：传奇英雄空降{F1}腹地！',
    chainLabel: '神手拖拽联动',
    defaultChoiceId: 'parley',
    desc: '你亲手将一名威名赫赫的传奇英雄投入{F1}领地！{F1}全军震动，枪戟齐指却无人敢先动！',
    choices: [
      { id: 'parley', label: '劝和缔结盟约', effectSummary: '英雄折服{F1}，立刻停战并与{F2}结成同盟！+◈68' },
      { id: 'duel', label: '斩将夺旗震慑四方', effectSummary: '英雄血战斩敌大涨军威，大幅削弱{F1}士气 +◈82' },
      { id: 'tribute', label: '令其纳粮进贡', effectSummary: '{F1}献上 +38★ 神恩与军粮，臣服示好！' },
    ],
  },
  drag_sky_machine: {
    id: 'drag_sky_machine',
    title: '🤖 天降神机：机械义体降临原始部落{F1}！',
    chainLabel: '神手拖拽联动',
    defaultChoiceId: 'reverse_engineer',
    desc: '仍在刀耕火种的{F1}先民围着从天而降的钢铁义体目瞪口呆——他们从未见过发光的金属生灵！',
    choices: [
      { id: 'reverse_engineer', label: '传授锻造与齿轮技艺', effectSummary: '{F1}立刻跳级跃迁至【蒸汽黑金】时代！建工坊 +◈90' },
      { id: 'deify', label: '奉为钢铁神明朝拜', effectSummary: '立起圣坛、神恩 +45★，但部族变得狂热排外' },
      { id: 'smash', label: '惊恐砸毁排斥异物', effectSummary: '民怨 +12，换取铁块资源 +◈40' },
    ],
  },
  drag_spore_heresy: {
    id: 'drag_spore_heresy',
    title: '🍄 异端入侵：孢子异种落入{F1}良田！',
    chainLabel: '神手拖拽联动',
    defaultChoiceId: 'crusade',
    desc: '你把荧光孢子异种丢进了{F1}的麦田！紫色菌丝瞬间爬满田埂，四周部落拉响号角！',
    choices: [
      { id: 'crusade', label: '诸族结成讨伐同盟', effectSummary: '{F1}与{F2}放下旧怨结盟清剿异端！+◈72' },
      { id: 'embrace', label: '试饮菌汤探索共生', effectSummary: '辐射 +14、催生菌巢并免除本季饥荒，走菌毯路线！' },
    ],
  },
  drag_ghost_haunt: {
    id: 'drag_ghost_haunt',
    title: '👻 幽冥夜袭：亡灵空降{F1}营地！',
    chainLabel: '神手拖拽联动',
    defaultChoiceId: 'terrify',
    desc: '半透明的幽蓝英灵穿墙飘入{F1}主城，火把瞬间变绿，守军魂飞魄散！',
    choices: [
      { id: 'terrify', label: '趁乱吓溃敌军士气', effectSummary: '{F1}军心大乱四散溃逃，{F2}趁机占尽优势 +◈65' },
      { id: 'ritual', label: '设坛超度立起古碑', effectSummary: '平息惊恐，获先祖庇佑 +36★，建墓碑与祭坛' },
    ],
  },
  drag_ice_fire_miracle: {
    id: 'drag_ice_fire_miracle',
    title: '❄🔥 冰火激荡：极寒雪民闯入炽热之地！',
    chainLabel: '神手拖拽联动',
    defaultChoiceId: 'crystal',
    desc: '雪民周身霜气与酷热熔岩碰撞出冲天白雾，蒸汽凝结成璀璨的冰火晶核！',
    choices: [
      { id: 'crystal', label: '采集冰火晶核推进科技', effectSummary: '瞬间降温 -10°C、科技大进 +◈88 +★28！' },
      { id: 'steam_bath', label: '化作甘霖浇灌四方', effectSummary: '全世补粮 +38🌾、扑灭山火并安抚民怨！' },
    ],
  },

  // =========================================================================
  // 7 LIVING DIPLOMACY & WORLD EVENTS
  // =========================================================================
  diplo_coalition_call: {
    id: 'diplo_coalition_call',
    title: '🛡 合纵盟书：{F1}邀{F2}共抗强权',
    defaultChoiceId: 'sign_pact',
    desc: '{F1}使节星夜兼程抵达{F2}营帐，提议立下攻守同盟、互派商队与援军！',
    choices: [
      { id: 'sign_pact', label: '赐福撮合两族结盟', effectSummary: '{F1}与{F2}正式结盟、通商补粮 +◈55！' },
      { id: 'sabotage', label: '暗中挑拨谈崩开战', effectSummary: '使节被逐，两族立刻爆发边境大战 +◈50' },
    ],
  },
  diplo_trade_caravan: {
    id: 'diplo_trade_caravan',
    title: '⛵ 跨邦大商队：{F1}满载特产抵境',
    defaultChoiceId: 'free_trade',
    desc: '{F1}与{F2}之间的商路日益繁盛，满载谷物、铁具与丝帛的大商队抵达集市！',
    choices: [
      { id: 'free_trade', label: '免税兴商共享繁荣', effectSummary: '全世 +32🌾、神恩 +30★，拉近联盟关系' },
      { id: 'tech_exchange', label: '交换锻造工艺图纸', effectSummary: '两族共同获得大额科技演进经验 +◈58' },
    ],
  },
  diplo_border_marriage: {
    id: 'diplo_border_marriage',
    title: '💐 联姻止戈：{F1}与{F2}共议和亲',
    defaultChoiceId: 'bless_union',
    desc: '连年对峙令百姓疲惫，两族长老提议以盛大联姻化解世仇！',
    choices: [
      { id: 'bless_union', label: '降下祥瑞促成美谈', effectSummary: '停战结盟、全图欢庆，民怨 -18 +◈48' },
      { id: 'reject_pride', label: '好战派撕毁婚约', effectSummary: '耻辱点燃复仇之火，两族再度宣战 +◈52' },
    ],
  },
  diplo_prophet_omen: {
    id: 'diplo_prophet_omen',
    title: '🌠 观星先知：{F1}贤者预言大变局',
    defaultChoiceId: 'blessing',
    desc: '{F1}的观星者指着苍穹星轨，预言即将迎来丰收黄金期或一场惊天劫难。',
    choices: [
      { id: 'blessing', label: '赐下极光祥瑞印证预言', effectSummary: '天降极光、农田丰产、全世敬畏 +★32' },
      { id: 'hero_prophecy', label: '点化先知为传奇领袖', effectSummary: '{F1}立刻诞生一名传奇英雄率族前行！' },
    ],
  },
  diplo_harvest_feast: {
    id: 'diplo_harvest_feast',
    title: '🌾 五谷丰登：{F1}举办秋收大典',
    defaultChoiceId: 'feast',
    desc: '今年雨水匀净，{F1}麦浪滚滚，族人燃起巨型篝火载歌载舞！',
    choices: [
      { id: 'feast', label: '与民同庆积蓄粮仓', effectSummary: '{F1}+45🌾、全族欢庆、民怨 -16 +★22' },
      { id: 'share_feast', label: '邀{F2}共宴结好', effectSummary: '两族共享余粮并缔结盟约 +◈54' },
    ],
  },
  diplo_war_memorial: {
    id: 'diplo_war_memorial',
    title: '🕯 战后立碑：{F1}追悼沙场英灵',
    defaultChoiceId: 'honor_peace',
    desc: '硝烟散尽后，{F1}幸存者在焦黑土地上立起石碑，点起长明烛哀悼逝去的亲人。',
    choices: [
      { id: 'honor_peace', label: '化悲痛为和平誓言', effectSummary: '铭记伤亡、民怨 -20、全世走向珍爱和平 +◈52' },
      { id: 'vow_vengeance', label: '立下血誓重整军备', effectSummary: '士气与科技跃升，准备下一轮复仇远征 +◈58' },
    ],
  },
  diplo_sky_crack_whisper: {
    id: 'diplo_sky_crack_whisper',
    title: '🔭 望远镜之谜：{F1}望见玻璃天幕',
    defaultChoiceId: 'hide_sky',
    desc: '{F1}机械学者望见星辰之外的圆壁，正猜疑造物主存在。',
    choices: [
      { id: 'hide_sky', label: '赐星海航图导和平', effectSummary: '◈+95 · 怨-18 · 指向星海启航' },
      { id: 'tap_glass', label: '敲响天幕展示神威', effectSummary: '◈+135 · 怨+24 · 觉醒破壁叛乱' },
    ],
  },

  // =========================================================================
  // 6 NATURAL BIOME / CROSS-BIOME EVENTS + ALLIANCE TRAIT FUSION
  // =========================================================================
  biome_forest_wildfire_spread: {
    id: 'biome_forest_wildfire_spread',
    title: '🔥 林火越境：{B1}烈焰逼近{B2}',
    chainLabel: '群系自然连锁',
    isCrisis: true,
    defaultChoiceId: 'joint_firebreak',
    desc: '{F1}密林爆发山火，强风正把火舌卷向{F2}农田！',
    choices: [
      { id: 'joint_firebreak', label: '两族联手掘隔离带', effectSummary: '灭火 · 结盟 · ◈+55 · ★-10', costFaith: 10 },
      { id: 'blame_war', label: '互相指责放火开战', effectSummary: '宣战 · 火焰蔓延 · ◈+58' },
    ],
  },
  biome_mountain_meltwater: {
    id: 'biome_mountain_meltwater',
    title: '⛰🌊 高山融雪冲刷{F2}沃土',
    chainLabel: '群系自然连锁',
    defaultChoiceId: 'irrigate',
    desc: '{F1}高山春雪急融，滚滚雪水奔涌灌入下游{F2}平原。',
    choices: [
      { id: 'irrigate', label: '筑渠化作千里沃田', effectSummary: '全图🌾+42 · 建农田 · ◈+52' },
      { id: 'ore_wash', label: '淘洗山洪沙金铸兵', effectSummary: '★+32 · {F1}科技+30 · ◈+55' },
    ],
  },
  biome_desert_sandstorm_oil: {
    id: 'biome_desert_sandstorm_oil',
    title: '🏜🛢 沙暴掀开{F1}黑金油田',
    chainLabel: '群系自然奇遇',
    defaultChoiceId: 'tap_oil',
    desc: '狂暴沙尘暴吹散沙丘，裸露出漆黑粘稠的古代石油层！',
    choices: [
      { id: 'tap_oil', label: '立炼油厂冲刺蒸汽', effectSummary: '{F1}直逼蒸汽 · ◈+78 · 温+4°' },
      { id: 'share_oil', label: '以黑金换{F2}粮草', effectSummary: '结盟 · 全图🌾+30 · ◈+64' },
    ],
  },
  biome_tundra_ice_bridge: {
    id: 'biome_tundra_ice_bridge',
    title: '❄🧊 寒潮南下：海峡冰封成路',
    chainLabel: '群系自然连锁',
    isCrisis: true,
    defaultChoiceId: 'ice_raid',
    desc: '{F1}极地寒潮冻住海峡，原本隔海的军队可直接踏冰行军！',
    choices: [
      { id: 'ice_raid', label: '趁冰封跨海奇袭{F2}', effectSummary: '海封35秒 · 宣战 · ◈+66' },
      { id: 'ice_trade', label: '开辟冰上毛皮商道', effectSummary: '海封35秒 · 结盟 · ★+28' },
    ],
  },
  biome_plain_locust_plague: {
    id: 'biome_plain_locust_plague',
    title: '🌾🦗 沃野蝗群过境遮天蔽日',
    chainLabel: '群系自然灾害',
    isCrisis: true,
    defaultChoiceId: 'forest_birds',
    desc: '{F1}连片农田招来亿万蝗群，庄稼顷刻面临绝收！',
    choices: [
      { id: 'forest_birds', label: '借邻邦林鸟药草治蝗', effectSummary: '保粮+28🌾 · 结盟 · ★-10', costFaith: 10 },
      { id: 'burn_fields', label: '焦土焚蝗绝后患', effectSummary: '粮-22🌾 · 科技+25 · ◈+48' },
    ],
  },
  biome_drag_culture_clash: {
    id: 'biome_drag_culture_clash',
    title: '🌍 跨境碰撞：{B1}来客入{B2}',
    chainLabel: '群系拖拽联动',
    defaultChoiceId: 'exchange',
    desc: '你亲手将{B1}族人送入{F1}（{B2}），异域技艺引发轰动！',
    choices: [
      { id: 'exchange', label: '传授异域技艺共荣', effectSummary: '{F1}科技+40 · 促结盟 · ◈+72' },
      { id: 'clash', label: '理念冲突爆发械斗', effectSummary: '宣战 · 战意高涨 · ◈+64' },
    ],
  },
  diplo_alliance_fusion: {
    id: 'diplo_alliance_fusion',
    title: '👑 文明合流：{FUSION}诞生！',
    chainLabel: '结盟优势融合',
    defaultChoiceId: 'deep_fusion',
    desc: '{F1}（{B1}）与{F2}（{B2}）盟情深厚，愿融汇双方群系绝技！',
    choices: [
      { id: 'deep_fusion', label: '优势融合·铸混血强邦', effectSummary: '双群系特性叠加 · 双色战袍 · ◈+110' },
      { id: 'loose_pact', label: '松散联邦·互通科技', effectSummary: '两族科技+35 · 民怨-20 · ★+36' },
    ],
  },
  legacy_ruins: {
    id: 'legacy_ruins',
    title: '前代遗址',
    chainLabel: '跨局遗产',
    desc: '{F1}在旧址发现前代人的谷窖与工艺图纸。你要让他们优先复原哪一项？',
    choices: [
      { id: 'restore_granary', label: '复建农田与谷仓', effectSummary: '粮食 +32 · 旧址新建农田' },
      { id: 'study_blueprints', label: '研读前代工艺图纸', effectSummary: '科技经验 +35' },
    ],
  },
};

function bindNames(
  text: string,
  mapId: MapId,
  primary?: FactionId,
  secondary?: FactionId,
  biomes?: Record<FactionId, BiomeId>,
): string {
  const cfg = MAP_BY_ID[mapId];
  const f1Id: FactionId = primary ?? cfg.factions[0]?.id ?? 'alpha';
  const f2Id: FactionId =
    secondary && secondary !== f1Id
      ? secondary
      : cfg.factions.find((f) => f.id !== f1Id)?.id ?? 'beta';
  const f1 = cfg.factions.find((f) => f.id === f1Id)?.name ?? '北境部';
  const f2 = cfg.factions.find((f) => f.id === f2Id)?.name ?? '邻邦';
  const b1Id: BiomeId = biomes?.[f1Id] ?? 'plain';
  const b2Id: BiomeId = biomes?.[f2Id] ?? 'mountain';
  const b1 = BIOMES[b1Id].shortName;
  const b2 = BIOMES[b2Id].shortName;
  const fusion = getFusionRecipe(b1Id, b2Id).name;
  return text
    .replace(/\{F1\}/g, f1)
    .replace(/\{F2\}/g, f2)
    .replace(/\{B1\}/g, b1)
    .replace(/\{B2\}/g, b2)
    .replace(/\{FUSION\}/g, fusion);
}

export function resolveEventView(
  eventId: DishEventId,
  mapId: MapId,
  primary?: FactionId,
  secondary?: FactionId,
  biomes?: Record<FactionId, BiomeId>,
): ResolvedEventView {
  const cfg = DISH_EVENTS[eventId];
  const visibleChoices = cfg.choices
    .filter((c) => !c.mapOnly || c.mapOnly === mapId)
    .map((c) => ({
      ...c,
      label: bindNames(c.label, mapId, primary, secondary, biomes),
      effectSummary: bindNames(c.effectSummary, mapId, primary, secondary, biomes),
    }));
  const rawTwist = cfg.mapTwists?.[mapId];
  return {
    id: cfg.id,
    title: bindNames(cfg.title, mapId, primary, secondary, biomes),
    desc: bindNames(cfg.desc, mapId, primary, secondary, biomes),
    chainLabel: cfg.chainLabel,
    mapTwist: rawTwist ? bindNames(rawTwist, mapId, primary, secondary, biomes) : undefined,
    primaryFaction: primary,
    secondaryFaction: secondary,
    choices: visibleChoices,
  };
}

export function resolveDishEventOutcome(
  eventId: DishEventId,
  choiceId: string,
  mapId: MapId,
  primary: FactionId = 'alpha',
  secondary: FactionId = 'beta',
): EventOutcomeContext {
  const out: EventOutcomeContext = {
    faithDelta: 0,
    entropyDelta: 24,
    tempDelta: 0,
    radDelta: 0,
    unrestDelta: 0,
    schismDelta: 0,
    logLine: '历史翻过了新的一页。',
  };
  const f1Name = MAP_BY_ID[mapId].factions.find((f) => f.id === primary)?.name ?? '主族';
  const f2Name = MAP_BY_ID[mapId].factions.find((f) => f.id === secondary)?.name ?? '邻邦';

  switch (eventId) {
    case 'crisis_famine_raid':
      if (choiceId === 'drop_grain') {
        out.faithDelta = -12;
        out.entropyDelta = 34;
        out.unrestDelta = -18;
        out.addFood = { faction: primary, amount: 45 };
        out.logLine = `你降下神粮救济${f1Name}，饥荒与兵戈一并化解。`;
      } else if (choiceId === 'raid_neighbor') {
        out.entropyDelta = 38;
        out.schismDelta = 16;
        out.startWar = { attacker: primary, defender: secondary, reason: '饥荒抢粮' };
        out.logLine = `${f1Name}饥民拔矛越境，向${f2Name}发起抢粮大战！`;
      } else {
        out.unrestDelta = 12;
        out.entropyDelta = 18;
        out.logLine = `${f1Name}在苦熬饥荒，田野一片枯黄。`;
      }
      break;

    case 'crisis_plague_outbreak':
      if (choiceId === 'heal') {
        out.faithDelta = -14;
        out.entropyDelta = 46;
        out.unrestDelta = -18;
        out.curePlague = true;
        out.triggerComboName = '💉 圣泉驱疫';
        out.triggerComboColor = '#2dd4bf';
        out.logLine = '圣泉洗净全世疫毒，幸存部落尽获抗体！';
      } else if (choiceId === 'quarantine') {
        out.faithDelta = 14;
        out.entropyDelta = 30;
        out.unrestDelta = 12;
        out.logLine = `${f1Name}封城自保，疫势稍缓但城内怨气升腾。`;
      } else {
        out.entropyDelta = 35;
        out.logLine = '绿雾继续在城邦游走，等待强健者生出抗体。';
      }
      break;

    case 'crisis_border_war':
      if (choiceId === 'back_attacker') {
        out.entropyDelta = 46;
        out.addFood = { faction: primary, amount: 26 };
        out.advanceTech = { faction: primary, xp: 30 };
        out.startWar = { attacker: primary, defender: secondary, reason: '神明助威决战' };
        out.logLine = `${f1Name}获神赐兵甲，举旗猛攻${f2Name}！`;
      } else if (choiceId === 'mediate') {
        out.faithDelta = -14;
        out.entropyDelta = 42;
        out.schismDelta = -22;
        out.unrestDelta = -14;
        out.stopWar = true;
        out.formAlliance = { a: primary, b: secondary };
        out.logLine = `神谕止戈！${f1Name}与${f2Name}放下刀兵缔结和平盟约！`;
      } else {
        out.entropyDelta = 52;
        out.schismDelta = 14;
        out.logLine = '两军血战边境，刀光与箭雨映红整片大陆！';
      }
      break;

    case 'crisis_wildfire_panic':
      if (choiceId === 'rain') {
        out.faithDelta = -12;
        out.entropyDelta = 40;
        out.tempDelta = -6;
        out.extinguishAllFires = true;
        out.addFood = { faction: 'all', amount: 28 };
        out.logLine = '大雨倾盆浇灭山火，草木灰肥沃了整片农田！';
      } else if (choiceId === 'firebreak') {
        out.entropyDelta = 42;
        out.extinguishAllFires = true;
        out.advanceTech = { faction: primary, xp: 35 };
        out.logLine = `${f1Name}开渠截火并收焦炭入炉，锻造技艺大进！`;
      } else {
        out.tempDelta = 6;
        out.entropyDelta = 34;
        out.igniteWildfire = { faction: primary };
        out.logLine = '山火借风势席卷林野，滚滚浓烟遮蔽天空！';
      }
      break;

    case 'crisis_hero_coronation':
      if (choiceId === 'conqueror') {
        out.entropyDelta = 56;
        out.schismDelta = 16;
        out.startWar = { attacker: primary, defender: secondary, reason: '英雄东征一统' };
        out.logLine = `${f1Name}传奇统帅剑指${f2Name}，大军浩荡出征！`;
      } else if (choiceId === 'alliance_king') {
        out.entropyDelta = 50;
        out.unrestDelta = -18;
        out.formAlliance = { a: primary, b: secondary };
        out.logLine = `${f1Name}英杰以仁德服人，与${f2Name}共立黄金盟约！`;
      } else {
        out.faithDelta = 24;
        out.entropyDelta = 45;
        out.unrestDelta = -20;
        out.addFood = { faction: 'all', amount: 24 };
        out.advanceTech = { faction: primary, xp: 30 };
        out.logLine = `${f1Name}贤王颁行新政，民安粮足、声望大涨！`;
      }
      break;

    case 'crisis_civil_riot':
      if (choiceId === 'concede') {
        out.faithDelta = -14;
        out.entropyDelta = 34;
        out.unrestDelta = -28;
        out.pacifyRiots = true;
        out.addFood = { faction: primary, amount: 32 };
        out.logLine = `开仓放粮平息了${f1Name}的火把暴乱。`;
      } else if (choiceId === 'reform') {
        out.entropyDelta = 42;
        out.unrestDelta = -18;
        out.pacifyRiots = true;
        out.advanceTech = { faction: primary, xp: 36 };
        out.logLine = `${f1Name}立宪改制，动荡化作制度与技艺的飞跃！`;
      } else {
        out.entropyDelta = 44;
        out.schismDelta = 14;
        out.sparkRebels = { faction: primary };
        out.logLine = '铁腕镇压虽暂保城门，却逼出了黑红叛军！';
      }
      break;

    case 'crisis_overpopulation':
      if (choiceId === 'new_farms') {
        out.faithDelta = -14;
        out.entropyDelta = 36;
        out.unrestDelta = -18;
        out.addFood = { faction: primary, amount: 36 };
        out.buildStructure = { faction: primary, type: 'farm' };
        out.logLine = `神赐良田缓解了${f1Name}的人口拥挤！`;
      } else if (choiceId === 'split_rebel') {
        out.entropyDelta = 44;
        out.sparkRebels = { faction: primary };
        out.logLine = `${f1Name}过剩青年另举大旗，割据自立！`;
      } else {
        out.entropyDelta = 48;
        out.startWar = { attacker: primary, defender: secondary, reason: '人口膨胀抢地' };
        out.logLine = `${f1Name}因地窄人稠，悍然向${f2Name}发动扩土战争！`;
      }
      break;

    case 'crisis_unification_coronation':
      out.addStoryFlag = 'empire_crowned';
      if (choiceId === 'benevolent') {
        out.entropyDelta = 85;
        out.unrestDelta = -26;
        out.addFood = { faction: primary, amount: 50 };
        out.buildStructure = { faction: primary, type: 'monolith' };
        out.logLine = `${f1Name}登基行仁政、竖盛世碑，全图礼花齐鸣！`;
      } else {
        out.entropyDelta = 115;
        out.unrestDelta = 22;
        out.advanceTech = { faction: primary, xp: 60 };
        out.logLine = `${f1Name}推行严酷集权强推科技，盛世之下暗流涌动！`;
      }
      break;

    case 'crisis_rebel_secession':
      if (choiceId === 'grant_federal') {
        out.faithDelta = -18;
        out.entropyDelta = 64;
        out.unrestDelta = -28;
        out.stopWar = true;
        out.pacifyRiots = true;
        out.formAlliance = { a: primary, b: secondary };
        out.logLine = `帝国让步改制诸族联邦，${f1Name}与${f2Name}握手言和！`;
      } else {
        out.entropyDelta = 75;
        out.schismDelta = 20;
        out.startWar = { attacker: secondary, defender: primary, reason: '裂土叛乱内战' };
        out.logLine = `${f2Name}黑红叛军直扑皇城，全面平叛内战打响！`;
      }
      break;

    case 'crisis_earthquake_omen':
      if (choiceId === 'stabilize') {
        out.faithDelta = -16;
        out.entropyDelta = 40;
        out.unrestDelta = -10;
        out.logLine = '你的神力稳住了剧烈错动的板块，城邦毫发无损！';
      } else {
        out.entropyDelta = 62;
        out.triggerQuake = { faction: primary };
        out.queueEvent = { eventId: 'disc_gold_vein', delaySec: 20, reason: '地震撕裂地层露出矿脉' };
        out.logLine = '大地震撕裂山川！碎岩深处隐约透出奇异金光…';
      }
      break;

    case 'crisis_tsunami_surge':
      if (choiceId === 'evacuate') {
        out.faithDelta = -12;
        out.entropyDelta = 48;
        out.triggerTsunami = true;
        out.unrestDelta = -8;
        out.logLine = '你提前示警避难，海啸重塑了海岸线却保住了火种！';
      } else {
        out.entropyDelta = 65;
        out.triggerTsunami = true;
        out.addFood = { faction: 'all', amount: 25 };
        out.logLine = '滔天白浪吞没低洼滩涂，退潮后留下肥沃海泥！';
      }
      break;

    // ---- Discovery & Evolution Chains ----
    case 'disc_gold_vein':
      out.unlockAchievement = 'gold_vein_choice';
      if (choiceId === 'mint_coin') {
        out.faithDelta = 38;
        out.entropyDelta = 60;
        out.addStoryFlag = 'gold_trade';
        out.queueEvent = { eventId: 'disc_gold_aftermath', delaySec: 34, reason: '黄金商潮引来觊觎' };
        out.triggerComboName = '✨ 黄金铸币潮';
        out.triggerComboColor = '#facc15';
        out.logLine = `${f1Name}铸造金币通商四海，财富滚滚而来！`;
      } else if (choiceId === 'gold_wonder') {
        out.entropyDelta = 78;
        out.unrestDelta = 14;
        out.addStoryFlag = 'gold_wonder';
        out.buildStructure = { faction: primary, type: 'totem' };
        out.queueEvent = { eventId: 'disc_gold_aftermath', delaySec: 36, reason: '金殿劳役风波' };
        out.logLine = `${f1Name}以万两黄金立起圣殿，气势恢宏！`;
      } else {
        out.entropyDelta = 52;
        out.unrestDelta = -15;
        out.addStoryFlag = 'gold_alliance';
        out.formAlliance = { a: primary, b: secondary };
        out.logLine = `${f1Name}慷慨分金，与${f2Name}立下黄金盟约！`;
      }
      break;

    case 'disc_gold_aftermath':
      if (choiceId === 'gold_charter') {
        out.faithDelta = 48;
        out.entropyDelta = 68;
        out.unrestDelta = -14;
        out.formAlliance = { a: primary, b: secondary };
        out.logLine = `${f1Name}与${f2Name}共设万邦金库，步入和平商业盛世！`;
      } else {
        out.entropyDelta = 82;
        out.advanceTech = { faction: primary, xp: 55, forceMinStage: 1 };
        out.startWar = { attacker: secondary, defender: primary, reason: '黄金矿脉争夺战' };
        out.logLine = `${f2Name}眼红金脉悍然兴兵，${f1Name}以黄金铸甲迎战！`;
      }
      break;

    case 'disc_black_gold_oil':
      out.unlockAchievement = 'black_gold_rush';
      if (choiceId === 'ignite_steam') {
        out.entropyDelta = 96;
        out.tempDelta = 4;
        out.addStoryFlag = 'oil_steam';
        out.advanceTech = { faction: primary, xp: 85, forceMinStage: 2 };
        out.buildStructure = { faction: primary, type: 'refinery' };
        out.mutateArea = { faction: primary, to: 'oil_worker', count: 3 };
        out.queueEvent = { eventId: 'disc_steam_smoke', delaySec: 38, reason: '蒸汽工业向机械跃进' };
        out.triggerComboName = '⚙ 蒸汽工业革命';
        out.triggerComboColor = '#fb923c';
        out.logLine = `${f1Name}点燃黑金蒸汽炉，一举跨入【蒸汽黑金】时代！`;
      } else if (choiceId === 'black_fire_arms') {
        out.entropyDelta = 86;
        out.schismDelta = 16;
        out.addStoryFlag = 'oil_weapons';
        out.advanceTech = { faction: primary, xp: 65, forceMinStage: 2 };
        out.startWar = { attacker: primary, defender: secondary, reason: '黑火军备远征' };
        out.logLine = `${f1Name}以黑金炼制火器，向${f2Name}发动降维征服！`;
      } else {
        out.faithDelta = 28;
        out.entropyDelta = 48;
        out.unrestDelta = -12;
        out.addStoryFlag = 'oil_sealed';
        out.addFood = { faction: primary, amount: 45 };
        out.logLine = `${f1Name}封存黑金油井，守住了碧水良田！`;
      }
      break;

    case 'disc_steam_smoke':
      if (choiceId === 'mech_leap') {
        out.entropyDelta = 125;
        out.advanceTech = { faction: primary, xp: 110, forceMinStage: 3 };
        out.buildStructure = { faction: primary, type: 'cyber_spire' };
        out.mutateArea = { faction: primary, to: 'cyborg', count: 2 };
        out.triggerComboName = '🤖 机械纪元觉醒';
        out.triggerComboColor = '#38bdf8';
        out.logLine = `${f1Name}冲破齿轮极限，正式步入【机械星海】纪元！`;
      } else {
        out.entropyDelta = 88;
        out.unrestDelta = -16;
        out.addFood = { faction: 'all', amount: 35 };
        out.setWeather = 'aurora';
        out.logLine = `${f1Name}发明清洁蒸汽机，碧空如洗、民生兴旺！`;
      }
      break;

    case 'disc_ancient_mech':
      if (choiceId === 'decode') {
        out.entropyDelta = 92;
        out.addStoryFlag = 'relic_decoded';
        out.advanceTech = { faction: primary, xp: 90, forceMinStage: 2 };
        out.mutateArea = { faction: primary, to: 'cyborg', count: 1 };
        out.logLine = `${f1Name}破译史前机械核心，工艺瞬间跨越数百年！`;
      } else {
        out.faithDelta = 42;
        out.entropyDelta = 52;
        out.addStoryFlag = 'relic_worshipped';
        out.buildStructure = { faction: primary, type: 'totem' };
        out.logLine = `${f1Name}将史前巨械尊为天启神像，香火鼎盛！`;
      }
      break;

    case 'disc_iron_meteor':
      if (choiceId === 'forge_iron') {
        out.entropyDelta = 68;
        out.advanceTech = { faction: primary, xp: 75, forceMinStage: 1 };
        out.buildStructure = { faction: primary, type: 'refinery' };
        out.logLine = `${f1Name}以星辰陨铁开炉铸兵，正式跨入【铁器城邦】！`;
      } else {
        out.entropyDelta = 58;
        out.addFood = { faction: 'all', amount: 32 };
        out.advanceTech = { faction: 'all', xp: 45, forceMinStage: 1 };
        out.formAlliance = { a: primary, b: secondary };
        out.logLine = `${f1Name}与${f2Name}共享陨铁锻艺，两邦携手共进！`;
      }
      break;

    case 'disc_ancient_codex':
      if (choiceId === 'war_codex') {
        out.entropyDelta = 64;
        out.spawnHero = { faction: primary };
        out.logLine = `${f1Name}悟透古碑兵法，一位乱世将星横空出世！`;
      } else {
        out.faithDelta = 32;
        out.entropyDelta = 56;
        out.unrestDelta = -22;
        out.logLine = `${f1Name}颁行远古仁政法典，四海民风顿然清朗！`;
      }
      break;

    case 'disc_sacred_spring':
      if (choiceId === 'drink_spring') {
        out.entropyDelta = 52;
        out.curePlague = true;
        out.addFood = { faction: primary, amount: 44 };
        out.buildStructure = { faction: primary, type: 'farm' };
        out.logLine = `治愈灵泉滋养${f1Name}，田野翠绿、百病全消！`;
      } else {
        out.faithDelta = 36;
        out.entropyDelta = 48;
        out.formAlliance = { a: primary, b: secondary };
        out.logLine = `诸族共赴${f1Name}灵泉朝圣，借泉水立盟通好！`;
      }
      break;

    // ---- Species & Hero Drag-Drop Events ----
    case 'drag_hero_envoy':
      out.unlockAchievement = 'hero_envoy';
      if (choiceId === 'parley') {
        out.entropyDelta = 72;
        out.stopWar = true;
        out.formAlliance = { a: primary, b: secondary };
        out.triggerComboName = '👑 孤胆使者缔盟';
        out.triggerComboColor = '#fde047';
        out.logLine = `传奇英雄孤身折服${f1Name}，化干戈为同盟佳话！`;
      } else if (choiceId === 'tribute') {
        out.faithDelta = 38;
        out.entropyDelta = 58;
        out.addFood = { faction: secondary, amount: 30 };
        out.logLine = `${f1Name}畏服英雄威名，献上厚礼与军粮！`;
      } else {
        out.entropyDelta = 84;
        out.schismDelta = 15;
        out.startWar = { attacker: secondary, defender: primary, reason: '英雄斩首突袭' };
        out.logLine = `传奇英雄深入${f1Name}斩将夺旗，引爆决战高潮！`;
      }
      break;

    case 'drag_sky_machine':
      out.unlockAchievement = 'sky_machine_drop';
      if (choiceId === 'reverse_engineer') {
        out.entropyDelta = 94;
        out.advanceTech = { faction: primary, xp: 95, forceMinStage: 2 };
        out.buildStructure = { faction: primary, type: 'refinery' };
        out.triggerComboName = '🤖 天降神机启蒙';
        out.triggerComboColor = '#38bdf8';
        out.logLine = `${f1Name}拆解天降神机，直接由刀耕火种跃入蒸汽机械！`;
      } else if (choiceId === 'deify') {
        out.faithDelta = 45;
        out.entropyDelta = 54;
        out.buildStructure = { faction: primary, type: 'totem' };
        out.logLine = `${f1Name}将机械义体供奉为天降神明，狂热膜拜！`;
      } else {
        out.entropyDelta = 42;
        out.unrestDelta = 12;
        out.logLine = `${f1Name}惊恐砸毁外来机甲，却也拾得了首批精钢！`;
      }
      break;

    case 'drag_spore_heresy':
      out.unlockAchievement = 'spore_heresy';
      if (choiceId === 'crusade') {
        out.entropyDelta = 74;
        out.addStoryFlag = 'spore_crusade';
        out.formAlliance = { a: primary, b: secondary };
        out.triggerComboName = '⚔ 诸族合剿异端';
        out.triggerComboColor = '#fb923c';
        out.logLine = `${f1Name}与${f2Name}因孢子威胁握手结盟，共组讨伐联军！`;
      } else {
        out.entropyDelta = 68;
        out.radDelta = 14;
        out.addStoryFlag = 'spore_symbiotic';
        out.addFood = { faction: primary, amount: 34 };
        out.buildStructure = { faction: primary, type: 'spore_hive' };
        out.logLine = `${f1Name}接纳了荧光孢子，紫色菌巢与麦田共生！`;
      }
      break;

    case 'drag_ghost_haunt':
      out.unlockAchievement = 'ghost_whisper';
      if (choiceId === 'terrify') {
        out.entropyDelta = 66;
        out.unrestDelta = 12;
        out.triggerComboName = '👻 幽冥夜袭惊魂';
        out.triggerComboColor = '#67e8f9';
        out.logLine = `亡灵空降${f1Name}营地，守军魂飞魄散士气大跌！`;
      } else {
        out.faithDelta = 36;
        out.entropyDelta = 52;
        out.buildStructure = { faction: primary, type: 'tomb' };
        out.logLine = `${f1Name}设坛祭拜英灵，换得冥界静谧庇佑！`;
      }
      break;

    case 'drag_ice_fire_miracle':
      out.unlockAchievement = 'ice_fire_clash';
      if (choiceId === 'crystal') {
        out.entropyDelta = 90;
        out.faithDelta = 28;
        out.tempDelta = -10;
        out.advanceTech = { faction: primary, xp: 55 };
        out.triggerComboName = '❄🔥 冰火晶核奇观';
        out.triggerComboColor = '#38bdf8';
        out.logLine = '冰火相撞凝出奇异晶核，驱动部落工艺突飞猛进！';
      } else {
        out.entropyDelta = 62;
        out.tempDelta = -8;
        out.unrestDelta = -16;
        out.extinguishAllFires = true;
        out.addFood = { faction: 'all', amount: 38 };
        out.logLine = '漫天白雾化作清甜甘霖，浇灭山火滋润万亩良田！';
      }
      break;

    // ---- Diplomacy & World Events ----
    case 'diplo_coalition_call':
      if (choiceId === 'sign_pact') {
        out.entropyDelta = 56;
        out.unrestDelta = -10;
        out.formAlliance = { a: primary, b: secondary };
        out.addFood = { faction: 'all', amount: 18 };
        out.logLine = `${f1Name}与${f2Name}立下攻守同盟，商旗飘扬！`;
      } else {
        out.entropyDelta = 54;
        out.schismDelta = 18;
        out.startWar = { attacker: primary, defender: secondary, reason: '和谈破裂宣战' };
        out.logLine = `盟约谈崩，${f1Name}与${f2Name}立刻拔剑相向！`;
      }
      break;

    case 'diplo_trade_caravan':
      if (choiceId === 'tech_exchange') {
        out.entropyDelta = 60;
        out.advanceTech = { faction: 'all', xp: 40 };
        out.logLine = '跨邦商队带来锻造与水利图纸，全世技艺齐升！';
      } else {
        out.faithDelta = 30;
        out.entropyDelta = 46;
        out.addFood = { faction: 'all', amount: 32 };
        out.logLine = '商路畅通无阻，各族粮仓丰盈、神恩广聚！';
      }
      break;

    case 'diplo_border_marriage':
      if (choiceId === 'bless_union') {
        out.entropyDelta = 52;
        out.unrestDelta = -18;
        out.stopWar = true;
        out.formAlliance = { a: primary, b: secondary };
        out.logLine = `${f1Name}与${f2Name}联姻止戈，万民载歌载舞！`;
      } else {
        out.entropyDelta = 54;
        out.startWar = { attacker: primary, defender: secondary, reason: '毁约之耻' };
        out.logLine = '婚约被撕，积怨瞬间化作漫天战火！';
      }
      break;

    case 'diplo_prophet_omen':
      if (choiceId === 'hero_prophecy') {
        out.entropyDelta = 54;
        out.spawnHero = { faction: primary };
        out.logLine = `神辉垂落，${f1Name}先知觉醒为乱世传奇！`;
      } else {
        out.faithDelta = 32;
        out.entropyDelta = 46;
        out.setWeather = 'aurora';
        out.logLine = '漫天极光印证预言，万民敬拜高呼盛世将至！';
      }
      break;

    case 'diplo_harvest_feast':
      if (choiceId === 'share_feast') {
        out.entropyDelta = 56;
        out.addFood = { faction: 'all', amount: 28 };
        out.formAlliance = { a: primary, b: secondary };
        out.logLine = `${f1Name}设丰收宴邀${f2Name}同乐，两族缔结友谊！`;
      } else {
        out.faithDelta = 22;
        out.entropyDelta = 42;
        out.unrestDelta = -16;
        out.addFood = { faction: primary, amount: 45 };
        out.logLine = `${f1Name}庆贺五谷丰登，粮仓堆得满满当当！`;
      }
      break;

    case 'diplo_war_memorial':
      if (choiceId === 'vow_vengeance') {
        out.entropyDelta = 58;
        out.advanceTech = { faction: primary, xp: 35 };
        out.schismDelta = 14;
        out.logLine = `${f1Name}对着阵亡碑立下复仇血誓，磨砺更强锋刃！`;
      } else {
        out.entropyDelta = 54;
        out.unrestDelta = -20;
        out.schismDelta = -16;
        out.logLine = '长明烛火抚平创伤，人们立誓珍视来之不易的和平。';
      }
      break;

    case 'diplo_sky_crack_whisper':
      if (choiceId === 'tap_glass') {
        out.entropyDelta = 135;
        out.unrestDelta = 24;
        out.addStoryFlag = 'sky_awoken';
        out.logLine = '天幕回响震醒学者，反叛暗潮涌动。';
      } else {
        out.entropyDelta = 96;
        out.unrestDelta = -18;
        out.setWeather = 'aurora';
        out.logLine = '星海航图点亮，文明和平筹建方舟。';
      }
      break;

    case 'biome_forest_wildfire_spread':
      out.unlockAchievement = 'cross_biome_spark';
      if (choiceId === 'joint_firebreak') {
        out.faithDelta = -10;
        out.entropyDelta = 58;
        out.extinguishAllFires = true;
        out.formAlliance = { a: primary, b: secondary };
        out.triggerComboName = '🔥🤝 联手护林止火';
        out.triggerComboColor = '#4ade80';
        out.logLine = `${f1Name}与${f2Name}联手扑灭跨境林火并结盟！`;
      } else {
        out.entropyDelta = 60;
        out.igniteWildfire = { faction: secondary };
        out.startWar = { attacker: secondary, defender: primary, reason: '林火延烧' };
        out.logLine = `林火烧毁农田，${f2Name}怒向${f1Name}宣战！`;
      }
      break;

    case 'biome_mountain_meltwater':
      out.unlockAchievement = 'cross_biome_spark';
      if (choiceId === 'ore_wash') {
        out.faithDelta = 32;
        out.entropyDelta = 56;
        out.advanceTech = { faction: primary, xp: 34 };
        out.logLine = `${f1Name}借山洪淘得富矿，锻兵科技大进！`;
      } else {
        out.entropyDelta = 52;
        out.addFood = { faction: 'all', amount: 42 };
        out.buildStructure = { faction: secondary, type: 'farm' };
        out.logLine = `高山雪水化作良田春汛，全境粮丰！`;
      }
      break;

    case 'biome_desert_sandstorm_oil':
      out.unlockAchievement = 'black_gold_rush';
      if (choiceId === 'share_oil') {
        out.entropyDelta = 64;
        out.addFood = { faction: 'all', amount: 30 };
        out.formAlliance = { a: primary, b: secondary };
        out.logLine = `${f1Name}以荒漠黑金换粮，两族结成商盟！`;
      } else {
        out.entropyDelta = 78;
        out.tempDelta = 4;
        out.advanceTech = { faction: primary, xp: 60, forceMinStage: 2 };
        out.buildStructure = { faction: primary, type: 'refinery' };
        out.addStoryFlag = 'oil_steam';
        out.triggerComboName = '🏜🛢 荒漠黑金觉醒';
        out.triggerComboColor = '#f59e0b';
        out.logLine = `${f1Name}建起荒漠炼油厂，率先轰鸣蒸汽！`;
      }
      break;

    case 'biome_tundra_ice_bridge':
      out.unlockAchievement = 'cross_biome_spark';
      out.freezeStraitSec = 36;
      out.tempDelta = -8;
      if (choiceId === 'ice_trade') {
        out.faithDelta = 28;
        out.entropyDelta = 58;
        out.formAlliance = { a: primary, b: secondary };
        out.logLine = `海峡冰封成商道，${f1Name}与${f2Name}踏冰通商！`;
      } else {
        out.entropyDelta = 66;
        out.startWar = { attacker: primary, defender: secondary, reason: '踏冰南下' };
        out.triggerComboName = '❄⚔ 冰封海峡远征';
        out.triggerComboColor = '#38bdf8';
        out.logLine = `极地军趁海面结冰，直扑${f2Name}海岸！`;
      }
      break;

    case 'biome_plain_locust_plague':
      out.unlockAchievement = 'cross_biome_spark';
      if (choiceId === 'forest_birds') {
        out.faithDelta = -10;
        out.entropyDelta = 54;
        out.addFood = { faction: primary, amount: 28 };
        out.formAlliance = { a: primary, b: secondary };
        out.logLine = `${f2Name}林鸟助阵灭蝗，两族情谊深厚！`;
      } else {
        out.entropyDelta = 48;
        out.addFood = { faction: primary, amount: -22 };
        out.advanceTech = { faction: primary, xp: 28 };
        out.logLine = `${f1Name}焚田灭蝗，痛定思痛改良农具。`;
      }
      break;

    case 'biome_drag_culture_clash':
      out.unlockAchievement = 'cross_biome_spark';
      if (choiceId === 'exchange') {
        out.entropyDelta = 72;
        out.advanceTech = { faction: primary, xp: 42 };
        out.formAlliance = { a: primary, b: secondary };
        out.triggerComboName = '🌍✨ 跨群系技艺交融';
        out.triggerComboColor = '#38bdf8';
        out.logLine = `异域来客传授群系绝技，${f1Name}科技跃升！`;
      } else {
        out.entropyDelta = 64;
        out.startWar = { attacker: primary, defender: secondary, reason: '异域摩擦' };
        out.logLine = `群系理念冲突点燃火药桶，两族交兵！`;
      }
      break;

    case 'diplo_alliance_fusion':
      if (choiceId === 'deep_fusion') {
        out.entropyDelta = 110;
        out.unrestDelta = -10;
        out.fuseAllies = { a: primary, b: secondary };
        out.unlockAchievement = 'biome_fusion';
        out.triggerComboName = '👑 文明合流·双系融合！';
        out.triggerComboColor = '#fde047';
        out.logLine = `${f1Name}与${f2Name}优势合流，铸就双色混血强邦！`;
      } else {
        out.faithDelta = 36;
        out.entropyDelta = 74;
        out.unrestDelta = -20;
        out.advanceTech = { faction: 'all', xp: 35 };
        out.logLine = `${f1Name}与${f2Name}结成松散科技联邦，和平共荣。`;
      }
      break;

    case 'legacy_ruins':
      out.entropyDelta = 0;
      if (choiceId === 'restore_granary') {
        out.addFood = { faction: primary, amount: 32 };
        out.buildStructure = { faction: primary, type: 'farm' };
        out.logLine = `${f1Name}修复前代谷仓，在遗址旁重新开垦农田。`;
      } else {
        out.advanceTech = { faction: primary, xp: 35 };
        out.logLine = `${f1Name}拼起前代工艺图纸，将失传的技艺带回工坊。`;
      }
      break;
  }

  return out;
}
