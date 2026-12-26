import type {
  AchievementConfig,
  AchievementId,
  DropperConfig,
  DropperId,
  EraConfig,
  LabUpgradeConfig,
  LabUpgradeId,
  LawConfig,
  LawId,
  MapConfig,
  MapId,
  MetaUpgradeConfig,
  MetaUpgradeId,
  SeasonConfig,
  SeasonType,
} from './types';

export const TECH_STAGE_NAMES = ['远古薪火', '城邦冷兵器', '蒸汽工业', '现代摩天', '星际奇点'] as const;
export const DEFAULT_MAP_ID: MapId = 'volcanic_rift';

/**
 * 6 张地形地貌迥异的微缩世界。默认进入火山谷，疆域面板可选图或随机。
 */
export const MAPS: MapConfig[] = [
  {
    id: 'pangea_tribes',
    name: '远古废土盆地',
    shortName: '废土盆地',
    topologyTag: '1大洲 · 3群族',
    playHint: '挖掘坠舰或封存核心',
    tagline: '残骸埋在环形盆地，旧舰反应炉仍有回响。',
    traitDesc: '开舱可得工业技术，但泄漏会逼居民弃田撤离。',
    factions: [
      { id: 'alpha', name: '北炎族', color: '#facc15' },
      { id: 'beta', name: '东铁族', color: '#fb923c' },
      { id: 'gamma', name: '西林族', color: '#4ade80' },
    ],
    baseTemp: 21,
    baseRadiation: 0,
    accentColor: '#4ade80',
    liquidName: '近海',
    hasWater: false,
  },
  {
    id: 'four_archipelago',
    name: '千岛大都会',
    shortName: '千岛城',
    topologyTag: '4独立岛 · 4群族',
    playHint: '发展现代工程，决定沙洲用途',
    tagline: '四座主岛与碎沙洲隔水相望，现代工程可改造海岸。',
    traitDesc: '现代时代可选择填海造楼，或保留潮滩并架高架。',
    factions: [
      { id: 'alpha', name: '西北港', color: '#38bdf8' },
      { id: 'beta', name: '东北礁', color: '#facc15' },
      { id: 'gamma', name: '西南湾', color: '#4ade80' },
      { id: 'delta', name: '东南崖', color: '#fb7185' },
    ],
    baseTemp: 23,
    baseRadiation: 0,
    accentColor: '#38bdf8',
    liquidName: '十字海',
    hasWater: true,
  },
  {
    id: 'ring_atoll',
    name: '迷雾星海环礁',
    shortName: '星海环礁',
    topologyTag: '外环 + 中央圣岛',
    playHint: '开船探索外海奇观',
    tagline: '灯标之外藏着古老奇观，航船驶入后才会出现争夺。',
    traitDesc: '远航发现遗迹后，讨伐海怪夺取奇观或用灯标开安全航线。',
    factions: [
      { id: 'alpha', name: '西环族', color: '#2dd4bf' },
      { id: 'beta', name: '东环族', color: '#fb923c' },
      { id: 'gamma', name: '圣岛守卫', color: '#fde047' },
    ],
    baseTemp: 25,
    baseRadiation: 2,
    accentColor: '#2dd4bf',
    liquidName: '泻湖',
    hasWater: true,
  },
  {
    id: 'volcanic_rift',
    name: '双岸熔岩裂谷',
    shortName: '火山谷',
    topologyTag: '2岩岸 · 熔岩河',
    playHint: '降甘霖救火，向炉旁施烈焰',
    tagline: '玄武岩双岸夹着奔涌熔岩，天然铸铁场但常有山火与地震。',
    traitDesc: '蒸汽时代可架铁桥；油站建在桥头，抢油队会沿桥争夺。',
    factions: [
      { id: 'alpha', name: '黑曜左岸', color: '#f97316' },
      { id: 'beta', name: '熔炉右岸', color: '#ef4444' },
    ],
    baseTemp: 38,
    baseRadiation: 6,
    accentColor: '#f97316',
    liquidName: '熔岩',
    hasWater: true,
  },
  {
    id: 'glacier_shatter',
    name: '冰汽寒冬孤峰',
    shortName: '冰汽孤峰',
    topologyTag: '5浮冰 · 冻融地形',
    playHint: '连接地热核心与各部落',
    tagline: '地热核心立在雪原中心，暴雪会冻停边缘农田。',
    traitDesc: '地热可接通各部供暖塔，或集中供暖让边民迁往中心。',
    factions: [
      { id: 'alpha', name: '西霜部', color: '#93c5fd' },
      { id: 'beta', name: '东雪部', color: '#67e8f9' },
      { id: 'gamma', name: '极心营', color: '#e2e8f0' },
    ],
    baseTemp: -6,
    baseRadiation: 0,
    accentColor: '#93c5fd',
    liquidName: '冰海',
    hasWater: true,
  },
  {
    id: 'fungal_network',
    name: '世界巨树圣谷',
    shortName: '巨树圣谷',
    topologyTag: '4林地 · 根系通道',
    playHint: '保护主根，或开采巨树',
    tagline: '大根跨越谷地，工业砍伐会唤醒会夺路的活藤。',
    traitDesc: '护树保住根桥，砍伐能建炼厂但藤蔓会挡路毁田。',
    factions: [
      { id: 'alpha', name: '北菌部', color: '#c084fc' },
      { id: 'beta', name: '西翠部', color: '#4ade80' },
      { id: 'gamma', name: '东幽部', color: '#e879f9' },
    ],
    baseTemp: 22,
    baseRadiation: 12,
    accentColor: '#c084fc',
    liquidName: '灵沼',
    hasWater: true,
  },
];

export const MAP_BY_ID: Record<MapId, MapConfig> = MAPS.reduce(
  (acc, m) => {
    acc[m.id] = m;
    return acc;
  },
  {} as Record<MapId, MapConfig>,
);

/**
 * 5 种季节轮转。
 */
export const SEASONS: SeasonConfig[] = [
  {
    id: 'spring',
    name: '生发春',
    shortName: '春',
    icon: '🌸',
    color: '#86efac',
    tempOffset: 1,
    desc: '农田丰收 +35%、自然繁衍与建房加速',
  },
  {
    id: 'summer',
    name: '炎阳夏',
    shortName: '夏',
    icon: '☀',
    color: '#fbbf24',
    tempOffset: 12,
    desc: '文明演进加速，但干热易发山火与焦躁',
  },
  {
    id: 'autumn',
    name: '丰收秋',
    shortName: '秋',
    icon: '🍁',
    color: '#fb923c',
    tempOffset: -2,
    desc: '屯粮与神恩产出 +20%，强族常于秋后兴兵',
  },
  {
    id: 'winter',
    name: '肃杀冬',
    shortName: '冬',
    icon: '❄',
    color: '#93c5fd',
    tempOffset: -15,
    desc: '农田锐减易生饥荒，海面结冰可步兵渡海',
  },
  {
    id: 'anomaly',
    name: '星陨闰',
    shortName: '闰',
    icon: '🌀',
    color: '#e879f9',
    tempOffset: 4,
    desc: '天象剧变、矿脉奇遇与地震海啸风险齐升',
  },
];

export const SEASON_BY_ID: Record<SeasonType, SeasonConfig> = SEASONS.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<SeasonType, SeasonConfig>,
);

/**
 * 6 项单局神迹加护（消耗本局 ★ 神恩）。
 */
export const LAB_UPGRADES: LabUpgradeConfig[] = [
  {
    id: 'thermostat',
    name: '丰饶沃土',
    shortName: '沃土',
    desc: '世界承载上限 +6/级，缓解拥挤与民怨增速 -12%/级。',
    baseCost: 24,
    costScale: 1.75,
    maxLevel: 5,
    color: '#4ade80',
  },
  {
    id: 'lens',
    name: '神眸聚光',
    shortName: '聚光',
    desc: '空手吸球半径 +24%，拾取神恩/灵感球收益 +28%/级。',
    baseCost: 24,
    costScale: 1.75,
    maxLevel: 5,
    color: '#fde047',
  },
  {
    id: 'injector',
    name: '神力涌流',
    shortName: '涌流',
    desc: '神力冷却 -10%/级，外交/科技/灾变连锁声望 +15%/级。',
    baseCost: 28,
    costScale: 1.8,
    maxLevel: 5,
    color: '#c084fc',
  },
  {
    id: 'scanner',
    name: '先知圣眼',
    shortName: '圣眼',
    desc: '奇遇事件与秘宝收益 +22%/级，挖矿与奇物更易触发。',
    baseCost: 26,
    costScale: 1.78,
    maxLevel: 5,
    color: '#2dd4bf',
  },
  {
    id: 'glass_armor',
    name: '天穹护佑',
    shortName: '天穹',
    desc: '修复天穹 +20% 稳固度，减免叛乱与天灾建筑损毁 -16%/级。',
    baseCost: 30,
    costScale: 1.8,
    maxLevel: 5,
    color: '#fb7185',
  },
  {
    id: 'catalyst',
    name: '启蒙圣光',
    shortName: '启蒙',
    desc: '消耗 ★ 直接赐予大额 ◈ 文明声望并推动科技演进（可重复买）。',
    baseCost: 36,
    costScale: 1.4,
    maxLevel: 99,
    color: '#38bdf8',
    isConsumable: true,
  },
];

export const LAB_UPGRADE_BY_ID: Record<LabUpgradeId, LabUpgradeConfig> = LAB_UPGRADES.reduce(
  (acc, u) => {
    acc[u.id] = u;
    return acc;
  },
  {} as Record<LabUpgradeId, LabUpgradeConfig>,
);

/**
 * 6 项永久跨局创世遗珍（消耗结算获得的 ✨ 遗珍点，永久继承）。
 */
export const META_UPGRADES: MetaUpgradeConfig[] = [
  {
    id: 'meta_granary',
    name: '丰收祖种',
    shortName: '祖种',
    desc: '开局各族初始余粮 +18/级，全世农田收成 +15%/级。',
    baseCost: 12,
    costStep: 10,
    maxLevel: 5,
    color: '#86efac',
  },
  {
    id: 'meta_rain',
    name: '神迹甘霖',
    shortName: '甘霖',
    desc: '甘霖赐粮消耗 -2★/级，滋养与灭火范围 +25%/级。',
    baseCost: 14,
    costStep: 12,
    maxLevel: 5,
    color: '#38bdf8',
  },
  {
    id: 'meta_immunity',
    name: '生命韧性',
    shortName: '韧性',
    desc: '瘟疫致死率 -18%/级，病患自愈获得永久抗体概率 +14%/级。',
    baseCost: 15,
    costStep: 12,
    maxLevel: 5,
    color: '#a3e635',
  },
  {
    id: 'meta_eraser',
    name: '精准神手',
    shortName: '神手',
    desc: '神之抹除范围 +22%/级，拦截敌军/病源/火线返还 ★ +5/级。',
    baseCost: 15,
    costStep: 14,
    maxLevel: 5,
    color: '#f472b6',
  },
  {
    id: 'meta_legend',
    name: '英杰血脉',
    shortName: '英杰',
    desc: '传奇英雄更易诞生，其战力与率军鼓舞光环 +25%/级。',
    baseCost: 18,
    costStep: 15,
    maxLevel: 5,
    color: '#fde047',
  },
  {
    id: 'meta_star_seed',
    name: '创世神核',
    shortName: '神核',
    desc: '每次创世开局额外自带 +18★ 神恩，起步引导更从容。',
    baseCost: 14,
    costStep: 14,
    maxLevel: 5,
    color: '#fb923c',
  },
];

export const META_UPGRADE_BY_ID: Record<MetaUpgradeId, MetaUpgradeConfig> = META_UPGRADES.reduce(
  (acc, u) => {
    acc[u.id] = u;
    return acc;
  },
  {} as Record<MetaUpgradeId, MetaUpgradeConfig>,
);

/**
 * 18 项创世神力滴管（3 页 × 6 格）：
 * - 第 1 页 6 项【开局全部解锁】：播撒生灵 / 甘霖赐粮 / 烈焰升温 / 寒霜降温 / 和平橄榄 / 神之抹除
 * - 第 2 页：科技演进、战争号角、英雄点化、雷霆、移山造陆、地震海啸
 * - 第 3 页：疫病攻防、稀有物种（孢子/亡灵/机芯）与万世奇观
 */
export const DROPPERS: DropperConfig[] = [
  // Page 1: 创世核心（生灵 / 甘霖 / 烈焰 / 寒霜 / 盟约 / 抹除）
  {
    id: 'seed_life',
    name: '播撒生灵',
    shortName: '生灵',
    costFaith: 8,
    cooldownSec: 0.6,
    desc: '在选定地域播下先民与聚落（也可在灭绝倒计时救急续脉）',
    comboHint: '人口超过承载力会激发土地矛盾，记得同步配[甘霖]垦田！',
    color: '#86efac',
  },
  {
    id: 'rain_grain',
    name: '甘霖赐粮',
    shortName: '甘霖',
    costFaith: 12,
    cooldownSec: 1.5,
    desc: '开垦良田、补粮 +36🌾、扑灭山火并安抚饥民暴动',
    comboHint: '饥荒/山火时降下 → 🌧久旱甘霖(+★+稳民心)',
    color: '#38bdf8',
  },
  {
    id: 'heat_flame',
    name: '烈焰升温',
    shortName: '烈焰',
    costFaith: 14,
    cooldownSec: 2.2,
    desc: '升温 +14°C、融化冰海、助燃炉火加速冶炼（过热会引山火烧敌田！）',
    comboHint: '冰原破冰救苗 / 融毁冰上敌军 / 助燃铁炉提速科技！',
    color: '#f97316',
  },
  {
    id: 'chill',
    name: '寒霜降温',
    shortName: '寒霜',
    costFaith: 16,
    cooldownSec: 3.2,
    desc: '降温 -14°C、封冻海面成冰桥、扑灭山火、极寒孕育雪民',
    comboHint: '高温≥40°C急冻 → ❄冰火晶化(+◈+★) | 冻海直通奇袭！',
    color: '#68c3ff',
  },
  {
    id: 'olive_pact',
    name: '和平橄榄',
    shortName: '盟约',
    costFaith: 18,
    cooldownSec: 3.5,
    desc: '令部落停战、与邻族缔结同盟、互派运粮商队、平息内乱',
    comboHint: '弱族结盟可组联军共抗霸主；全图和平可冲刺[黄金联邦]！',
    color: '#a3e635',
  },
  {
    id: 'eraser',
    name: '神之抹除',
    shortName: '擦除',
    costFaith: 14,
    cooldownSec: 1.8,
    desc: '按住划过：精准抹除入侵敌军/叛军、切瘟疫火线隔离带、拆废返★',
    comboHint: '护佑弱族挡敌军、截断瘟疫与山火并留下洁净隔离圈！',
    color: '#f472b6',
  },

  // Page 2: 科技演进、战争英雄与地形灾变
  {
    id: 'forge_tech',
    name: '赐铁铸兵',
    shortName: '铸铁',
    costFaith: 20,
    cooldownSec: 2.2,
    unlockEra: 0,
    desc: '推动部落从石器→铁器→蒸汽→机械跃迁，建铁炉哨塔与工匠兵',
    comboHint: '配[烈焰]炉温大涨→工业飞跃；拖工匠去原始部落可技术传火！',
    color: '#cbd5e1',
  },
  {
    id: 'war_horn',
    name: '战争号角',
    shortName: '号角',
    costFaith: 22,
    cooldownSec: 4.0,
    unlockEra: 0,
    desc: '吹响战号，令目标部落举起战旗向宿敌宣战并大举出征夺地',
    comboHint: '战后幸存者会围碑哀悼，胜方庆典插旗，一统全图可加冕帝国！',
    color: '#ef4444',
  },
  {
    id: 'hero_bless',
    name: '圣辉点化',
    shortName: '英雄',
    costFaith: 28,
    cooldownSec: 6.0,
    unlockAchId: 'blood_on_field',
    unlockEra: 0,
    desc: '点化一位凡人觉醒为带金冠光环的传奇英雄，统军征战或镇守安邦',
    comboHint: '空手把英雄拖去敌境 → 触发[孤胆使者]剧情；拖去灾区秒止暴！',
    color: '#fde047',
  },
  {
    id: 'bolt',
    name: '天罚雷霆',
    shortName: '落雷',
    costFaith: 22,
    cooldownSec: 2.8,
    unlockEra: 0,
    desc: '劈散暴乱与敌军，或赋能铁炉跃向电气时代（小心劈出山火）',
    comboHint: '精准雷击入侵首领 / 赋能工坊出电弧贤者',
    color: '#9be7ff',
  },
  {
    id: 'bridge',
    name: '移山造陆',
    shortName: '造陆',
    costFaith: 32,
    cooldownSec: 4.5,
    unlockAchId: 'first_alliance',
    unlockEra: 1,
    desc: '真实改写地形！在海中抬升陆桥与新陆地，连通孤岛商路与行军道',
    comboHint: '滴在海峡水面直接造出实心陆地，彻底改写孤岛战略格局！',
    color: '#d97706',
  },
  {
    id: 'quake_wave',
    name: '地震海啸',
    shortName: '震浪',
    costFaith: 36,
    cooldownSec: 6.5,
    unlockAchId: 'forge_age',
    unlockEra: 1,
    desc: '滴陆地→引发大地震撕裂峡谷震出矿脉；滴海域→掀大海啸永久淹没滩涂！',
    comboHint: '可一刀劈裂一统大帝国，或震裂地层暴露黄金/石油矿脉！',
    color: '#fb7185',
  },

  // Page 3: 生物攻防、稀有物种与万世奇观
  {
    id: 'plague_mist',
    name: '散布疫病',
    shortName: '疫雾',
    costFaith: 24,
    cooldownSec: 5.0,
    unlockAchId: 'surgical_hand',
    unlockEra: 1,
    desc: '在目标区域释放传染绿雾，削弱膨胀强族（与神愈/擦除形成攻防）',
    comboHint: '疫区可清晰看到绿色毒雾蔓延，及时[愈光]或[擦除]止损！',
    color: '#84cc16',
  },
  {
    id: 'plague_phage',
    name: '神愈抗疫',
    shortName: '愈光',
    costFaith: 24,
    cooldownSec: 4.2,
    unlockAchId: 'bountiful_rain',
    unlockEra: 1,
    desc: '彻底净化区域瘟疫并赋予永久免疫抗体，稳住受灾部落民心',
    comboHint: '瘟疫大爆发时施放 → 💉群体免疫(+◈+★)！',
    color: '#2dd4bf',
  },
  {
    id: 'mutagen',
    name: '秘境孢子',
    shortName: '孢子',
    costFaith: 32,
    cooldownSec: 5.0,
    unlockAchId: 'earth_shatter',
    unlockEra: 1,
    desc: '缓慢孕育孢子异种：沿途铺出荧光菌毯并吞噬农田（易引凡人合剿！）',
    comboHint: '空手把孢子异种拖进凡人农田 → 直接触发[异端讨伐]大事件！',
    color: '#c084fc',
  },
  {
    id: 'necropolis',
    name: '招魂冥火',
    shortName: '冥火',
    costFaith: 38,
    cooldownSec: 6.5,
    unlockAchId: 'mourn_the_fallen',
    unlockEra: 1,
    desc: '筑起招魂祭坛，从战死墓碑中唤出少量可穿海吓退敌军的亡灵',
    comboHint: '空手把亡灵拖进敌方大军 → 👻幽冥夜袭吓溃士气！',
    color: '#67e8f9',
  },
  {
    id: 'cyber_patch',
    name: '天工机芯',
    shortName: '机芯',
    costFaith: 48,
    cooldownSec: 7.0,
    unlockAchId: 'steam_awakening',
    unlockEra: 2,
    desc: '筑起天工尖塔并改造不吃粮、会自修建筑与炮台的机械义体',
    comboHint: '把机械义体拖去石器原始部落 → 触发[天降神机]逆向跃迁！',
    color: '#38bdf8',
  },
  {
    id: 'monolith',
    name: '万世奇观',
    shortName: '奇观',
    costFaith: 56,
    cooldownSec: 8.5,
    unlockAchId: 'world_unified',
    unlockEra: 2,
    desc: '矗立万世黄金奇观，大幅推进盛世/联邦/星海终局并吸引万邦朝拜',
    comboHint: '和平盛世下建 2 座奇观，可开启不流血的辉煌终局！',
    color: '#facc15',
  },
];

/**
 * 24 条情境动态法则（分 地图专属 / 局势回应 / 文明路线 三大类，每条均带立即可见的盘面生效反馈！）
 */
export const LAWS: LawConfig[] = [
  // ---- Map-Specific Decrees (6) ----
  {
    id: 'pangea_border_walls',
    name: '边疆长城法',
    category: 'map',
    tag: '地图专属 · 大陆',
    mapOnly: 'pangea_tribes',
    desc: '各族立刻在边境筑起哨塔防线，守城战力 +35%，减少无谓惨死。',
    immediateEffect: '立刻为所有存活部落各建 1 座边防哨塔并加固民居！',
    flavor: '筑高墙，方知疆界所在。',
    color: '#4ade80',
    iconKey: 'law_two_islands',
  },
  {
    id: 'archipelago_armada',
    name: '远洋舰队宪章',
    category: 'map',
    tag: '地图专属 · 群岛',
    mapOnly: 'four_archipelago',
    desc: '商船与战船发船提速 60%，每次靠岸额外送粮 +14🌾 与声望球。',
    immediateEffect: '立刻派出 2 支跨海舰队起航，全岛粮仓补给！',
    flavor: '海不是墙，是四通八达的大道。',
    color: '#38bdf8',
    iconKey: 'law_two_islands',
  },
  {
    id: 'atoll_sacred_tithe',
    name: '圣岛朝贡令',
    category: 'map',
    tag: '地图专属 · 环礁',
    mapOnly: 'ring_atoll',
    desc: '占据中央圣岛的势力产粮与神恩翻倍，外环诸族争夺更加激烈。',
    immediateEffect: '圣岛降下黄金赐福，产粮暴涨并立起金色圣坛！',
    flavor: '得圣岛者，得天下之心。',
    color: '#fde047',
    iconKey: 'law_hollow_totem',
  },
  {
    id: 'volcanic_obsidian_forge',
    name: '黑曜熔炉法典',
    category: 'map',
    tag: '地图专属 · 火山',
    mapOnly: 'volcanic_rift',
    desc: '高温与火山成为炼铁利器：科技演进 +45%，炎热不伤锻工。',
    immediateEffect: '立刻为火山两岸建铁炉，全族科技经验大幅跃进！',
    flavor: '凡人惧火，唯匠人以岩浆淬锋。',
    color: '#f97316',
    iconKey: 'law_robot_arm',
  },
  {
    id: 'glacier_ice_granary',
    name: '永冻冰窖储粮',
    category: 'map',
    tag: '地图专属 · 冰原',
    mapOnly: 'glacier_shatter',
    desc: '严冬与 ≤5°C 时粮仓消耗减半，冰面行军与渔猎神恩 +45%。',
    immediateEffect: '立刻为各部补冬粮 +40🌾，平复寒冬饥慌！',
    flavor: '冰雪封住大地，也封存了肉香。',
    color: '#93c5fd',
    iconKey: 'law_frozen_strait',
  },
  {
    id: 'fungal_symbiosis_pact',
    name: '幽林地脉共生',
    category: 'map',
    tag: '地图专属 · 幽林',
    mapOnly: 'fungal_network',
    desc: '将地脉孢子化为养分：辐射区抗饥抗病增强，声望产出 +38%。',
    immediateEffect: '地脉绿光涌动，治愈部分病患并赠丰厚灵感球！',
    flavor: '若与菌丝立约，幽暗亦生灯火。',
    color: '#c084fc',
    iconKey: 'law_spore_fission',
  },

  // ---- Live Crisis / Situation Response Decrees (8) ----
  {
    id: 'crisis_open_granaries',
    name: '开仓均粮赈灾',
    category: 'crisis',
    tag: '局势应对 · 饥荒',
    desc: '全世农田收成 +35%，富族自动向饥荒盟友调粮，饥荒民怨减半。',
    immediateEffect: '立刻全图普降救灾粮 +45🌾 并辟出新农田、解除饥荒！',
    flavor: '仓中有粟，民心乃安。',
    color: '#86efac',
    iconKey: 'law_sun_moon',
  },
  {
    id: 'crisis_war_conscription',
    name: '铁血征兵令',
    category: 'crisis',
    tag: '局势应对 · 战时',
    desc: '战时士兵战力 +40%、斩敌产双倍声望，加速攻城略地与一统。',
    immediateEffect: '立刻武装一批精锐战士并高举战旗冲锋！',
    flavor: '既已拔剑，便决出唯一之王。',
    color: '#ef4444',
    iconKey: 'law_robot_arm',
  },
  {
    id: 'crisis_peace_charter',
    name: '诸族停战盟约',
    category: 'crisis',
    tag: '局势应对 · 止战',
    desc: '战火平息、同盟商队收益翻倍，长期和平稳步走向黄金联邦！',
    immediateEffect: '立刻终止当前战争并促成存活部落结盟庆贺！',
    flavor: '化干戈为商旅，胜于白骨累累。',
    color: '#a3e635',
    iconKey: 'law_aurora_worship',
  },
  {
    id: 'crisis_quarantine_edict',
    name: '圣泉检疫律',
    category: 'crisis',
    tag: '局势应对 · 瘟疫',
    desc: '瘟疫传播速度大降 60%，自愈后永久获得抗体，治愈返还神恩。',
    immediateEffect: '立刻净化半数疫患并赋予全场守护光环！',
    flavor: '识疫而治，胜于焚城。',
    color: '#2dd4bf',
    iconKey: 'law_filter_lung',
  },
  {
    id: 'crisis_colonial_expansion',
    name: '拓荒殖民法',
    category: 'crisis',
    tag: '局势应对 · 人口压力',
    desc: '每座民居与农田承载力 +40%，鼓励人口盈余部族开垦荒原。',
    immediateEffect: '立刻缓解全世拥挤民怨 -24%，并新建 2 座聚落！',
    flavor: '地窄则争，地广则兴。',
    color: '#fbbf24',
    iconKey: 'law_parachute_crate',
  },
  {
    id: 'crisis_imperial_centralize',
    name: '大一统集权律',
    category: 'crisis',
    tag: '帝国治理 · 集权',
    desc: '统一帝国全图神恩与军力 +45%，但高民怨下叛军一旦起事更猛烈！',
    immediateEffect: '帝国主城立起威严军旗，清剿暴乱并大涨声望！',
    flavor: '车同轨，书同文，四海归一。',
    color: '#fb923c',
    iconKey: 'law_hollow_totem',
  },
  {
    id: 'crisis_federal_autonomy',
    name: '行省自治宪章',
    category: 'crisis',
    tag: '帝国治理 · 宽政',
    desc: '大幅降低统一后的叛军起义风险，开启长治久安的黄金盛世。',
    immediateEffect: '立刻安抚全部行省民怨 -30%，全图举火欢庆！',
    flavor: '放权于诸邦，乃能长享太平。',
    color: '#38bdf8',
    iconKey: 'law_aurora_worship',
  },
  {
    id: 'crisis_firebreak_guild',
    name: '水利防火行会',
    category: 'crisis',
    tag: '局势应对 · 灾防',
    desc: '山火蔓延速度减半，洪水与酷暑造成的建筑损毁大幅减轻。',
    immediateEffect: '立刻扑灭当前所有明火，降温 -8°C！',
    flavor: '沟渠纵横，火神亦止步。',
    color: '#60a5fa',
    iconKey: 'law_thermal_power',
  },

  // ---- Civilization Route Decrees (10) ----
  {
    id: 'route_golden_trade',
    name: '万邦金银商法',
    category: 'route',
    tag: '文明路线 · 商业盛世',
    desc: '商队与光球收益 +45%，和平通商直接积累黄金联邦与星海声望。',
    immediateEffect: '立刻洒下大量神恩与灵感金球，商队全速启程！',
    flavor: '驼铃与帆影所至，皆为沃土。',
    color: '#facc15',
    iconKey: 'law_rumor_economy',
  },
  {
    id: 'route_iron_hegemony',
    name: '尚武霸权律',
    category: 'route',
    tag: '文明路线 · 铁血帝国',
    desc: '战争产声望 +50%，士兵更容易晋升传奇统帅，推进一统天下。',
    immediateEffect: '立刻为领军首领铸甲加冕，士气飙升！',
    flavor: '青史墨迹，多以锋刃刻成。',
    color: '#fb7185',
    iconKey: 'law_two_islands',
  },
  {
    id: 'route_steam_revolution',
    name: '蒸汽黑金宪章',
    category: 'route',
    tag: '文明路线 · 工业跃迁',
    desc: '各部落科技演进速度 +55%，加速由刀耕火种步入蒸汽与机械纪元！',
    immediateEffect: '立刻为领跑部落建起工坊并推进科技跨代！',
    flavor: '齿轮转动之日，旧纪元终结。',
    color: '#cbd5e1',
    iconKey: 'law_robot_arm',
  },
  {
    id: 'route_mech_ascension',
    name: '天工机甲计划',
    category: 'route',
    tag: '文明路线 · 机械飞升',
    desc: '机械义体自动修城且战力倍增，开启机械奇点或星海启航路线。',
    immediateEffect: '立刻在主城降下天工尖塔并改造 2 名精英义体！',
    flavor: '血肉终朽，唯有天工长存。',
    color: '#38bdf8',
    iconKey: 'law_thunder',
  },
  {
    id: 'route_soul_rites',
    name: '英灵招魂古礼',
    category: 'route',
    tag: '文明路线 · 幽冥秘术',
    desc: '战死英灵有概率化为护族亡灵继续守护墓碑与边疆（开启冥界路线）。',
    immediateEffect: '在墓地筑起招魂祭坛并唤出 2 名守墓英灵！',
    flavor: '英雄虽逝，英魂犹守山河。',
    color: '#67e8f9',
    iconKey: 'law_ghost_badge',
  },
  {
    id: 'route_spore_covenant',
    name: '荧光孢子契约',
    category: 'route',
    tag: '文明路线 · 菌毯共生',
    desc: '孢子异种缓慢扩展菌毯并耐饥耐疫，走向奇幻孢子共生生态。',
    immediateEffect: '催生一座荧光菌巢并让灵沼光辉散落大地！',
    flavor: '大地呼吸着紫色的光。',
    color: '#c084fc',
    iconKey: 'law_spore_fission',
  },
  {
    id: 'route_hero_epic',
    name: '史诗英雄歌谣',
    category: 'route',
    tag: '文明路线 · 传奇人物',
    desc: '传奇英雄诞生率翻倍、光环加倍，哀悼墓碑可长期提升全族士气。',
    immediateEffect: '立刻在最繁荣部落中点化 1 位传奇英雄！',
    flavor: '英雄的姓名，比城墙更长寿。',
    color: '#fde047',
    iconKey: 'law_meteor_tourism',
  },
  {
    id: 'route_storm_baptism',
    name: '雷霆试炼律',
    category: 'route',
    tag: '文明路线 · 雷电神罚',
    desc: '落雷存活率提至 88%，劈中者进化为掌控雷电的电弧贤者。',
    immediateEffect: '降下祥瑞天雷点化贤者，全盘涌出灵感球！',
    flavor: '能承天雷者，方配执掌火种。',
    color: '#9be7ff',
    iconKey: 'law_thunder',
  },
  {
    id: 'route_aurora_festival',
    name: '极光丰年大祭',
    category: 'route',
    tag: '文明路线 · 太平盛世',
    desc: '召唤澄澈极光天象，全世农田丰收且民怨稳步回落，直指和平结局。',
    immediateEffect: '天穹立刻浮现极光，全世欢庆、民怨 -20%！',
    flavor: '抬头望见彩幕，人间暂息兵戈。',
    color: '#69ffd2',
    iconKey: 'law_aurora_worship',
  },
  {
    id: 'route_beyond_sky',
    name: '凝视苍穹禁律',
    category: 'route',
    tag: '高危路线 · 弑神觉醒',
    desc: '声望产出暴涨 +45%，但文明开始察觉玻璃苍穹，将引爆破壁反噬终局！',
    immediateEffect: '立刻注入 +120◈ 声望，苍穹裂开细纹！',
    flavor: '他们终于抬起头，直视造物主的手指。',
    color: '#f43f5e',
    iconKey: 'law_cracked_dish',
  },
];

/**
 * 36 项全新创世文明史诗成就（MC 像素风弹窗 + 永久解锁神力滴管）。
 */
export const ACHIEVEMENTS: AchievementConfig[] = [
  // Branch 1: evolve (演进与创世)
  { id: 'genesis_spark', branch: 'evolve', title: '创世初光', desc: '首次播撒生灵，点亮微缩世界的薪火。', isChallenge: false, iconKey: 'flame' },
  { id: 'bountiful_rain', branch: 'evolve', title: '风调雨顺', desc: '降下甘霖赐粮，救旱灭火或育出良田。', isChallenge: false, parentId: 'genesis_spark', unlockDropperId: 'plague_phage', iconKey: 'weather' },
  { id: 'heat_and_frost', branch: 'evolve', title: '寒暑由心', desc: '在同一世界中同时施展过烈焰升温与寒霜降温。', isChallenge: false, parentId: 'genesis_spark', iconKey: 'snowflake' },
  { id: 'forge_age', branch: 'evolve', title: '青铜与铁', desc: '任意部落从刀耕火种演进至【铁器城邦】时代。', isChallenge: false, parentId: 'bountiful_rain', unlockDropperId: 'quake_wave', iconKey: 'chimney' },
  { id: 'steam_awakening', branch: 'evolve', title: '黑金与蒸汽', desc: '任意部落跃迁至【蒸汽黑金】时代。', isChallenge: false, parentId: 'forge_age', unlockDropperId: 'cyber_patch', iconKey: 'lightbulb' },
  { id: 'mech_horizon', branch: 'evolve', title: '天工机甲纪', desc: '见证文明从石器一路演化至【机械星海】时代。', isChallenge: true, parentId: 'steam_awakening', iconKey: 'cyborg' },
  { id: 'gold_vein_choice', branch: 'evolve', title: '黄金矿脉', desc: '平民掘出黄金矿脉并由你裁决命运走向。', isChallenge: false, parentId: 'forge_age', iconKey: 'crate' },
  { id: 'black_gold_rush', branch: 'evolve', title: '地底黑金', desc: '触发地下喷涌石油奇遇，改写文明演进。', isChallenge: false, parentId: 'forge_age', iconKey: 'chimney' },
  { id: 'wonder_builder', branch: 'evolve', title: '万世奇观', desc: '竖起一座宏伟的黄金奇观或天工尖塔。', isChallenge: false, parentId: 'steam_awakening', iconKey: 'blueprint' },
  { id: 'long_chronicle', branch: 'evolve', title: '千年编年史', desc: '引领微缩文明繁衍生息至第 25 年。', isChallenge: false, parentId: 'bountiful_rain', iconKey: 'lightbulb' },

  // Branch 2: rivalry (外交、征战、哀悼与一统)
  { id: 'first_alliance', branch: 'rivalry', title: '合纵连横', desc: '促成或见证两个部落缔结正式同盟。', isChallenge: false, parentId: 'genesis_spark', unlockDropperId: 'bridge', iconKey: 'boat' },
  { id: 'blood_on_field', branch: 'rivalry', title: '血染沙场', desc: '爆发一场部落大战，亲历旗帜与刀光交锋。', isChallenge: false, parentId: 'genesis_spark', unlockDropperId: 'hero_bless', iconKey: 'swords' },
  { id: 'mourn_the_fallen', branch: 'rivalry', title: '缅怀英灵', desc: '见证幸存族人在墓碑前点烛哀悼阵亡者。', isChallenge: false, parentId: 'blood_on_field', unlockDropperId: 'necropolis', iconKey: 'ghost_worker' },
  { id: 'coalition_war', branch: 'rivalry', title: '义军同盟', desc: '同盟诸族联手对抗强权或异端威胁。', isChallenge: true, parentId: 'first_alliance', iconKey: 'versus' },
  { id: 'hero_born', branch: 'rivalry', title: '乱世英杰', desc: '世界诞生首位带名号的传奇英雄。', isChallenge: false, parentId: 'blood_on_field', iconKey: 'borrow_fire' },
  { id: 'world_unified', branch: 'rivalry', title: '天下一统', desc: '一个部落吞并诸侯，一统整座世界加冕称帝！', isChallenge: true, parentId: 'blood_on_field', unlockDropperId: 'monolith', iconKey: 'swords' },
  { id: 'rebel_uprising', branch: 'rivalry', title: '裂土称王', desc: '大一统帝国之后爆发叛军起义，天下再起风云。', isChallenge: true, parentId: 'world_unified', iconKey: 'rumor' },
  { id: 'decree_architect', branch: 'rivalry', title: '立宪传世', desc: '颁布 3 条情境文明诏令重塑世界秩序。', isChallenge: false, parentId: 'first_alliance', iconKey: 'blueprint' },
  { id: 'fate_weaver', branch: 'rivalry', title: '命运编织者', desc: '单局裁决 5 次重大历史事件或奇遇抉择。', isChallenge: false, parentId: 'decree_architect', iconKey: 'rumor' },
  { id: 'biome_fusion', branch: 'rivalry', title: '文明合流', desc: '促成两个不同群系同盟融合双方优势，诞生混血强邦！', isChallenge: true, parentId: 'first_alliance', iconKey: 'versus' },
  { id: 'cross_biome_spark', branch: 'mutate', title: '跨境碰撞', desc: '触发自然群系连锁事件，或空手将族人拖入异群系引发交融。', isChallenge: false, parentId: 'genesis_spark', iconKey: 'map' },

  // Branch 3: mutate (物种联动、地形灾变与防疫)
  { id: 'surgical_hand', branch: 'mutate', title: '精准神手', desc: '用神之抹除拦截入侵敌军、截断火线或隔离瘟疫。', isChallenge: false, parentId: 'genesis_spark', unlockDropperId: 'plague_mist', iconKey: 'fan' },
  { id: 'earth_shatter', branch: 'mutate', title: '地动山摇', desc: '亲历大地震撕裂大地并永久改写山川地形。', isChallenge: false, parentId: 'forge_age', unlockDropperId: 'mutagen', iconKey: 'meteor' },
  { id: 'tsunami_survivor', branch: 'mutate', title: '沧海桑田', desc: '亲历大海啸横扫海岸并永久淹没低地。', isChallenge: true, parentId: 'earth_shatter', iconKey: 'weather' },
  { id: 'land_raiser', branch: 'mutate', title: '移山填海', desc: '使用移山造陆从海中抬升新的陆地通道。', isChallenge: false, parentId: 'first_alliance', iconKey: 'map' },
  { id: 'plague_doctor', branch: 'mutate', title: '悬壶济世', desc: '化解一场蔓延中的致命瘟疫。', isChallenge: false, parentId: 'bountiful_rain', iconKey: 'flask' },
  { id: 'herd_immunity', branch: 'mutate', title: '群体免疫', desc: '在疫区降下神愈抗疫，让多名居民获得永久抗体。', isChallenge: false, parentId: 'plague_doctor', iconKey: 'lightbulb' },
  { id: 'hero_envoy', branch: 'mutate', title: '孤胆使者', desc: '空手将传奇英雄拖入敌境，触发史诗外交联动！', isChallenge: true, parentId: 'hero_born', iconKey: 'borrow_fire' },
  { id: 'sky_machine_drop', branch: 'mutate', title: '天降神机', desc: '空手将机械义体拖至原始部落，引发技术震撼！', isChallenge: true, parentId: 'steam_awakening', iconKey: 'cyborg' },
  { id: 'spore_heresy', branch: 'mutate', title: '孢子异端', desc: '将孢子异种投放到凡人良田，触发菌毯蔓延或讨伐！', isChallenge: false, parentId: 'earth_shatter', iconKey: 'mushroom' },
  { id: 'ice_fire_clash', branch: 'mutate', title: '冰火激荡', desc: '将雪民拖入酷热火山区，引发蒸汽爆裂奇观。', isChallenge: false, parentId: 'heat_and_frost', iconKey: 'snowflake' },
  { id: 'ghost_whisper', branch: 'mutate', title: '幽冥夜袭', desc: '将亡灵拖入敌军或城邦，引发幽冥惊魂。', isChallenge: false, parentId: 'mourn_the_fallen', iconKey: 'ghost_majority' },
  { id: 'frozen_march', branch: 'mutate', title: '踏冰行军', desc: '让海域结冰，使军队或居民直接徒步跨海。', isChallenge: false, parentId: 'heat_and_frost', iconKey: 'snowflake' },

  // Branch 4: rebel (史诗探索与多结局收藏)
  { id: 'all_seasons', branch: 'rebel', title: '四时轮转', desc: '见证春夏秋冬或星陨闰季的沧桑变迁。', isChallenge: false, parentId: 'genesis_spark', iconKey: 'weather' },
  { id: 'relic_seeker', branch: 'rebel', title: '秘宝拾遗', desc: '亲手开启 5 份漂流至世界的神秘遗物。', isChallenge: false, parentId: 'genesis_spark', iconKey: 'crate' },
  { id: 'world_wanderer', branch: 'rebel', title: '万界巡礼', desc: '在至少 3 张不同地形世界中谱写文明。', isChallenge: true, parentId: 'long_chronicle', iconKey: 'map' },
  { id: 'first_ending', branch: 'rebel', title: '史诗落幕', desc: '见证任意一种文明终局并铭刻进史诗结局馆。', isChallenge: false, parentId: 'long_chronicle', iconKey: 'specimen' },
  { id: 'six_epics', branch: 'rebel', title: '六重纪元', desc: '累计达成 6 种截然不同的文明结局！', isChallenge: true, parentId: 'first_ending', iconKey: 'specimen' },
];

/**
 * 4 大文明纪元（不再强行把和平玩家逼进第 4 时代打飞碟！）
 */
export const ERAS: EraConfig[] = [
  {
    index: 0,
    name: '远古薪火',
    entropyGoal: 260,
    filterDurationSec: 340,
    subtitle: '播撒先民、开垦农田，抵御严冬与初生部落的土地争端。',
    objectiveHint: '用[生灵/甘霖]稳固粮仓，用[铸铁/盟约/号角]开启部落格局',
  },
  {
    index: 1,
    name: '城邦冷兵器',
    entropyGoal: 710,
    filterDurationSec: 400,
    subtitle: '铁器锻造、合纵连横、瘟疫山火与地震海啸交织的乱世。',
    objectiveHint: '结盟或一统天下，留意挖出黄金/石油奇遇与地形灾变！',
  },
  {
    index: 2,
    name: '蒸汽工业',
    entropyGoal: 1500,
    filterDurationSec: 460,
    subtitle: '蒸汽机械轰鸣、大一统盛世或裂土叛乱，文明迈向终极分岔口。',
    objectiveHint: '和平建奇观冲[帝国/联邦/星海]，或高压唤醒[破壁弑神]！',
  },
  {
    index: 3,
    name: '现代摩天不夜城',
    entropyGoal: 3000,
    filterDurationSec: 480,
    subtitle: '黄金加冕、星海启航，或破壁反噬——由你的引导决定终章！',
    objectiveHint: '完成盛世加冕冲向终局；若触发破壁叛乱，用[擦除]镇压飞碟！',
  },
];

ERAS.push({ index: 4, name: '星际奇点', entropyGoal: 6600, filterDurationSec: 480, subtitle: '地面文明已望向群星。', objectiveHint: '前往终局现场，观察阵列或方舟完成。' });

// Page 1 (6 core creation/climate/diplomacy/eraser droppers) unlocked immediately
export const DEFAULT_UNLOCKED_DROPPERS: DropperId[] = DROPPERS.slice(0, 6).map((d) => d.id);

DROPPERS.push({ id: 'black_obelisk', name: '黑色方尖碑', shortName: '黑碑', costFaith: 34, cooldownSec: 85, unlockEra: 0, color: '#d8b4fe', desc: '在有居民的安全地点投下，引来朝拜。共鸣完成后，仅该部落跨入现代。', comboHint: '对岸仍可保留草屋与篝火。' });

export const DROPPER_BY_ID: Record<DropperId, DropperConfig> = DROPPERS.reduce(
  (acc, dropper) => {
    acc[dropper.id] = dropper;
    return acc;
  },
  {} as Record<DropperId, DropperConfig>,
);

export const LAW_BY_ID: Record<LawId, LawConfig> = LAWS.reduce(
  (acc, law) => {
    acc[law.id] = law;
    return acc;
  },
  {} as Record<LawId, LawConfig>,
);

export const ACHIEVEMENT_BY_ID: Record<AchievementId, AchievementConfig> = ACHIEVEMENTS.reduce(
  (acc, achievement) => {
    acc[achievement.id] = achievement;
    return acc;
  },
  {} as Record<AchievementId, AchievementConfig>,
);
