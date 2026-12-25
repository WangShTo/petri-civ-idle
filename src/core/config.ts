import type {
  AchievementConfig,
  AchievementId,
  DishEventConfig,
  DishEventId,
  DropperConfig,
  DropperId,
  EraConfig,
  LabUpgradeConfig,
  LabUpgradeId,
  LawConfig,
  LawId,
  MapConfig,
  MapId,
  SeasonConfig,
  SeasonType,
} from './types';

/**
 * 5 张风格、地形、初始气候与事件走向迥异的培养皿地图。
 */
export const MAPS: MapConfig[] = [
  {
    id: 'twin_islands',
    name: '双岛海峡',
    shortName: '双岛',
    tagline: '经典双岸对峙，适合挑起跨海较劲。',
    traitDesc: '气候均衡；搭桥与航运最顺畅，跨岛政治事件频发。',
    baseTemp: 20,
    baseRadiation: 0,
    accentColor: '#38bdf8',
    liquidName: '海峡',
  },
  {
    id: 'ring_atoll',
    name: '环形珊瑚礁',
    shortName: '环礁',
    tagline: '中央深蓝泻湖被环岛包围，走私船绕得停不下来。',
    traitDesc: '商贸产熵 +14%，谣言与分裂扩散 +25%，泻湖易现潮汐异象。',
    baseTemp: 25,
    baseRadiation: 2,
    accentColor: '#2dd4bf',
    liquidName: '泻湖',
  },
  {
    id: 'volcanic_rift',
    name: '火山裂谷盘',
    shortName: '火山',
    tagline: '玄武岩双岸夹着炽热岩浆裂缝，天然地热炼钢厂。',
    traitDesc: '初始 38°C、永不自然结冰；炼油工业产熵 +22%，高温易躁动。',
    baseTemp: 38,
    baseRadiation: 8,
    accentColor: '#f97316',
    liquidName: '熔岩',
  },
  {
    id: 'glacier_basin',
    name: '极地冰原皿',
    shortName: '冰原',
    tagline: '碎冰群岛漂在深寒水域，连骂街都要先把嘴哈暖。',
    traitDesc: '初始 -6°C、极易冰封通行；雪民与低温事件收益翻倍，星数偏紧。',
    baseTemp: -6,
    baseRadiation: 0,
    accentColor: '#93c5fd',
    liquidName: '冰峡',
  },
  {
    id: 'fungal_swamp',
    name: '荧光菌沼皿',
    shortName: '菌沼',
    tagline: '紫青色孢子湿地泡在荧光泥沼里，样本比实验员还活跃。',
    traitDesc: '初始 18% 辐射且衰减缓慢；变异与孢子产熵 +25%，极易菌毯失控。',
    baseTemp: 23,
    baseRadiation: 18,
    accentColor: '#c084fc',
    liquidName: '菌沼',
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
 * 5 种随机加权季节（含稀有「错乱季」）。
 */
export const SEASONS: SeasonConfig[] = [
  {
    id: 'spring',
    name: '萌发春',
    shortName: '春',
    icon: '🌸',
    color: '#86efac',
    tempOffset: 1,
    desc: '繁衍与建屋加速，培养皿显得人畜无害。',
  },
  {
    id: 'summer',
    name: '酷热夏',
    shortName: '夏',
    icon: '☀',
    color: '#fbbf24',
    tempOffset: 13,
    desc: '工业产熵 +15%，但温度与躁动同步抬头。',
  },
  {
    id: 'autumn',
    name: '干燥秋',
    shortName: '秋',
    icon: '🍁',
    color: '#fb923c',
    tempOffset: -2,
    desc: '星数产出 +15%，秋风让小道消息跑得更快。',
  },
  {
    id: 'winter',
    name: '严寒冬',
    shortName: '冬',
    icon: '❄',
    color: '#93c5fd',
    tempOffset: -15,
    desc: '海面更易结冰步行，除雪民外移速略降。',
  },
  {
    id: 'anomaly',
    name: '错乱季',
    shortName: '闰',
    icon: '🌀',
    color: '#e879f9',
    tempOffset: 4,
    desc: '温控仪抽风！事件频率与变异率飙升，温辐随机跳变。',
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
 * 6 项实验室升级（核心 ★ 星数消耗口）。
 */
export const LAB_UPGRADES: LabUpgradeConfig[] = [
  {
    id: 'thermostat',
    name: '精密温控盘',
    shortName: '温控',
    desc: '人口上限 +5/级，并压低全皿躁动增速 10%/级。',
    baseCost: 26,
    costScale: 1.85,
    maxLevel: 5,
    color: '#60a5fa',
  },
  {
    id: 'lens',
    name: '高倍聚光镜',
    shortName: '聚光',
    desc: '空手吸球/聚光半径 +24%，拾取光球收益 +28%/级。',
    baseCost: 28,
    costScale: 1.85,
    maxLevel: 5,
    color: '#fde047',
  },
  {
    id: 'injector',
    name: '高压微滴管',
    shortName: '增压',
    desc: '全滴管冷却 -10%/级，变异概率 +15%/级。',
    baseCost: 34,
    costScale: 1.9,
    maxLevel: 5,
    color: '#c084fc',
  },
  {
    id: 'scanner',
    name: '异常观测仪',
    shortName: '观测',
    desc: '突发事件与漂流箱收益 +22%/级，缩短漂流箱刷新间隔。',
    baseCost: 30,
    costScale: 1.85,
    maxLevel: 5,
    color: '#2dd4bf',
  },
  {
    id: 'glass_armor',
    name: '强化玻璃壁',
    shortName: '护壁',
    desc: '立即修复 +18% 皿体完整度，终局导弹伤害 -16%/级。',
    baseCost: 36,
    costScale: 1.9,
    maxLevel: 5,
    color: '#fb7185',
  },
  {
    id: 'catalyst',
    name: '纪元催熟液',
    shortName: '催熟',
    desc: '消耗 ★ 直接注入大额 ◈ 熵值（随时代提高）并催生新样本。',
    baseCost: 42,
    costScale: 1.45,
    maxLevel: 99,
    color: '#4ade80',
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
 * 15 种滴管，按 3 页 × 5 个排列。
 * 数值收紧：基础星数门槛提高，且局内每次使用同款滴管会上浮 14%（橡皮擦固定价格防卡死）。
 */
export const DROPPERS: DropperConfig[] = [
  // Page 1
  {
    id: 'spark',
    name: '灵感火花',
    shortName: '火花',
    costFaith: 8,
    cooldownSec: 0.45,
    desc: '往培养皿里抖一点灵感。村民会当成神谕，其实只是你手抖。',
    color: '#ffe066',
  },
  {
    id: 'oil',
    name: '黑油滴',
    shortName: '黑油',
    costFaith: 20,
    cooldownSec: 1.5,
    desc: '滴下去就能烧，烧完就能冒烟。工业革命的味道，呛人但上头。',
    color: '#8a5a2b',
  },
  {
    id: 'totem',
    name: '黄金图腾',
    shortName: '图腾',
    costFaith: 34,
    cooldownSec: 2.8,
    desc: '一块会发光的石头。只要够亮，就会有人把它当信仰。',
    color: '#f2b632',
  },
  {
    id: 'bolt',
    name: '落雷',
    shortName: '落雷',
    costFaith: 26,
    cooldownSec: 3.2,
    desc: '精准打击，随机受灾。被劈中的幸运儿可能变异，也可能只是熟了。',
    color: '#9be7ff',
  },
  {
    id: 'bridge',
    name: '跨海木桥',
    shortName: '搭桥',
    costFaith: 54,
    cooldownSec: 6.5,
    unlockAchId: 'cross_island_migration',
    desc: '把两岸连起来，让两边有机会面对面互相看不顺眼。',
    color: '#c98b5b',
  },
  // Page 2
  {
    id: 'ghost_furnace',
    name: '幽灵熔炉',
    shortName: '鬼炉',
    costFaith: 66,
    cooldownSec: 8.5,
    unlockAchId: 'no_vacation_after_death',
    desc: '燃料是加班费，产品是幽灵。炉子从不熄火，因为员工也从不休息。',
    color: '#7cf5d5',
  },
  {
    id: 'pie',
    name: '空头大饼',
    shortName: '画饼',
    costFaith: 42,
    cooldownSec: 5.5,
    unlockAchId: 'draw_first',
    desc: '先画出来，再讨论怎么实现。信仰增长很快，兑现日期待定。',
    color: '#ff9f6e',
  },
  {
    id: 'overdrive',
    name: '全员超频',
    shortName: '超频',
    costFaith: 58,
    cooldownSec: 7.5,
    unlockAchId: 'left_right_feud',
    desc: '速度翻倍，寿命减半。老板说这叫追求效率，员工说这叫早退。',
    color: '#ff5d73',
  },
  {
    id: 'chill',
    name: '体面降温',
    shortName: '降温',
    costFaith: 36,
    cooldownSec: 6.0,
    unlockAchId: 'decent_cooling',
    desc: '给过热的脑子降降温。散热很体面，至少不是被炸凉的。',
    color: '#68c3ff',
  },
  {
    id: 'mutagen',
    name: '突变原液',
    shortName: '突变',
    costFaith: 46,
    cooldownSec: 5.0,
    unlockAchId: 'chimney_taller',
    desc: '一瓶来历不明的绿色液体。说明书只有四个字：少量多次。',
    color: '#b26bff',
  },
  // Page 3
  {
    id: 'weather_seed',
    name: '天气种子',
    shortName: '天气',
    costFaith: 50,
    cooldownSec: 6.5,
    unlockAchId: 'lights_still_on',
    desc: '往云层里撒一把种子。至于长出来的是雨还是冰雹，全看它心情。',
    color: '#7fd4ff',
  },
  {
    id: 'cyber_patch',
    name: '赛博补丁',
    shortName: '补丁',
    costFaith: 82,
    cooldownSec: 8.0,
    unlockAchId: 'smite_test',
    desc: '哪里疼就补哪里。补完之后不疼了，但也不太像原来那个了。',
    color: '#39e6ff',
  },
  {
    id: 'meteor',
    name: '天外陨石',
    shortName: '陨石',
    costFaith: 72,
    cooldownSec: 9.5,
    unlockAchId: 'borrow_fire',
    desc: '从培养皿外面扔进来的东西。对居民来说是神迹，对你来说只是手滑。',
    color: '#ff8a4c',
  },
  {
    id: 'rumor',
    name: '小道消息',
    shortName: '谣言',
    costFaith: 40,
    cooldownSec: 6.5,
    unlockAchId: 'rumor_faster',
    desc: '一条未经证实的消息，传播速度大约是真相的四倍。',
    color: '#ff7aa8',
  },
  {
    id: 'eraser',
    name: '橡皮擦',
    shortName: '擦除',
    costFaith: 60,
    cooldownSec: 4.0,
    unlockAchId: 'glass_tappable',
    desc: '实验记录写错了可以擦，叛军炮台和锁死的按钮也能一并擦掉。',
    color: '#f472b6',
  },
];

/**
 * 28 条共生法则。可相互叠出流派，支持付费重随。
 */
export const LAWS: LawConfig[] = [
  {
    id: 'day_night_shift',
    name: '白夜班',
    desc: '把一天排成两个白班，星数与产熵同步提升，居民疲惫也跟着加倍。',
    flavor: '灯一直亮着，就没人知道现在是几点。',
    color: '#ffcf5c',
    iconKey: 'law_sun_moon',
  },
  {
    id: 'ghost_tenure',
    name: '幽灵留任',
    desc: '居民过劳倒下后高概率转为无休幽灵继续干活，省下招聘费。',
    flavor: '工龄照算，年假照欠。',
    color: '#7cf5d5',
    iconKey: 'law_ghost_badge',
  },
  {
    id: 'smog_adapt',
    name: '烟雾改造',
    desc: '给肺装上滤芯。黑油工人顶着浓雾干活时星数产出 +45%。',
    flavor: '空气质量指数已经变成了背景色。',
    color: '#8b93a3',
    iconKey: 'law_filter_lung',
  },
  {
    id: 'strait_rivalry',
    name: '隔岸较劲',
    desc: '只要两岛互相看不顺眼，全局产熵 +25%，海峡交锋掉更多灵感球。',
    flavor: '友谊第一，比赛第二，邻居第三。',
    color: '#ff7b6b',
    iconKey: 'law_two_islands',
  },
  {
    id: 'arc_baptism',
    name: '雷电洗礼',
    desc: '落雷几乎不再劈死人，改为大概率唤醒带电的电弧行者。',
    flavor: '信则有，不信则焦。',
    color: '#9be7ff',
    iconKey: 'law_thunder',
  },
  {
    id: 'hollow_landmark',
    name: '空壳地标',
    desc: '立刻在右岸竖起空壳巨塔，且图腾类建筑星数收益大幅提高。',
    flavor: '里面是空的，但灯光预算很满。',
    color: '#f2b632',
    iconKey: 'law_hollow_totem',
  },
  {
    id: 'air_drop_lore',
    name: '跨岛空投学',
    desc: '把居民空手抓去对面岛时，额外引爆一次高额熵增与信仰波动。',
    flavor: '包装破损不影响信仰到账。',
    color: '#c98b5b',
    iconKey: 'law_parachute_crate',
  },
  {
    id: 'iron_arms',
    name: '全员铁臂',
    desc: '立刻改造一批原住民为工业工人，炼油厂与黑油工人产出 +30%。',
    flavor: '能拧螺丝，也能拧巴。',
    color: '#b7c4d6',
    iconKey: 'law_robot_arm',
  },
  {
    id: 'beyond_glass',
    name: '玻璃之外',
    desc: '立刻注入 90 点熵值，全局产熵 +35%，居民开始抬头盯住玻璃外。',
    flavor: '外面没有神，只有下一份报告。',
    color: '#ff5d73',
    iconKey: 'law_cracked_dish',
  },
  {
    id: 'frozen_strait',
    name: '冰封海峡',
    desc: '立刻降温，且 0°C 以下海峡即结冰可步行（火山熔岩除外）。',
    flavor: '物流停了，敌意直达。',
    color: '#8fe3ff',
    iconKey: 'law_frozen_strait',
  },
  {
    id: 'spore_fission',
    name: '孢子裂变',
    desc: '荧光孢子怪会定期自动分裂增殖，样本数量迅速盖过观察者。',
    flavor: '孢子不遵守编制，只遵守指数。',
    color: '#8dd46b',
    iconKey: 'law_spore_fission',
  },
  {
    id: 'acid_tax',
    name: '酸雨税',
    desc: '酸雨天气期间，炼油厂向被淋湿的屋顶加收维修星数税。',
    flavor: '下雨天免费，修屋顶另算。',
    color: '#b6e34a',
    iconKey: 'law_acid_tax',
  },
  {
    id: 'rumor_economy',
    name: '谣言经济',
    desc: '教派分裂度越高，越容易靠小道消息收割额外星数。',
    flavor: '汇率随心情波动。',
    color: '#ff7aa8',
    iconKey: 'law_rumor_economy',
  },
  {
    id: 'second_evolution',
    name: '二次进化',
    desc: '皿内共存 ≥4 种变异体时，生态混战让全局产熵暴涨 +55%。',
    flavor: '进化也得走流程。',
    color: '#b26bff',
    iconKey: 'law_second_evolution',
  },
  {
    id: 'aurora_worship',
    name: '极光崇拜',
    desc: '极光天气下产熵 +55%，全体居民抬头看天顺便平复躁动。',
    flavor: '抬头的时间比干活的时间长。',
    color: '#69ffd2',
    iconKey: 'law_aurora_worship',
  },
  {
    id: 'meteor_tourism',
    name: '陨石旅游',
    desc: '陨石坑改造成网红打卡点，星数门票翻倍暴涨。',
    flavor: '危险地段，禁止不拍照。',
    color: '#ff8a4c',
    iconKey: 'law_meteor_tourism',
  },
  {
    id: 'thermal_power',
    name: '温差发电',
    desc: '同时存在雪民与黑油工人时，冷暖对流带来 +45% 额外星数。',
    flavor: '冷暖不均终于派上了用场。',
    color: '#ffc06b',
    iconKey: 'law_thermal_power',
  },
  {
    id: 'strike_entropy',
    name: '熵增罢工',
    desc: '任意一岛躁动超 60% 时，混乱现场反而让全局产熵 +48%。',
    flavor: '混乱没有工资，所以也不打卡。',
    color: '#a78bfa',
    iconKey: 'law_strike_entropy',
  },
  {
    id: 'ghost_board',
    name: '幽灵董事会',
    desc: '幽灵数量 ≥8 时，董事会定期自动审批新建空壳巨塔。',
    flavor: '表决一致通过，因为没人还喘气。',
    color: '#7cf5d5',
    iconKey: 'law_ghost_board',
  },
  {
    id: 'dish_resonance',
    name: '培养皿共鸣',
    desc: '每多生效 1 条法则，全皿产熵与星数获得叠加共鸣加成。',
    flavor: '频率对上了，就别问之后。',
    color: '#ff5d73',
    iconKey: 'law_dish_resonance',
  },
  // 8 new v3 Laws
  {
    id: 'star_austerity',
    name: '星数节流阀',
    desc: '所有滴管实际消耗的星数减免 22%，且单局涨幅放缓一半。',
    flavor: '抠门不是美德，是续命。',
    color: '#fde047',
    iconKey: 'law_sun_moon',
  },
  {
    id: 'smuggler_ferry',
    name: '走私夜渡',
    desc: '跨海小船发船提速，每次靠岸同时吐出星数球与灵感球。',
    flavor: '报关单上只写了“土特产”。',
    color: '#2dd4bf',
    iconKey: 'law_two_islands',
  },
  {
    id: 'mushroom_soup',
    name: '荧光菌汤锅',
    desc: '辐射 ≥30% 时全体产熵 +35%，并降低居民因辐射导致的减员。',
    flavor: '喝完不用开灯就能找拖鞋。',
    color: '#a855f7',
    iconKey: 'law_spore_fission',
  },
  {
    id: 'double_lens',
    name: '双层聚光镜',
    desc: '空手聚光吸球直接额外 +40% 收益，且有概率把光球升级为灵感球。',
    flavor: '阳光免费，但聚焦要收税。',
    color: '#facc15',
    iconKey: 'law_hollow_totem',
  },
  {
    id: 'overtime_dividend',
    name: '过劳红利',
    desc: '全员超频与画饼持续时间延长 50%，并额外喷出可拾取光球。',
    flavor: '奖杯归集体，黑眼圈归个人。',
    color: '#fb7185',
    iconKey: 'law_robot_arm',
  },
  {
    id: 'ice_sculpture',
    name: '极寒冰雕展',
    desc: '冬季或低温（≤5°C）期间，星数产出额外 +45%，躁动大幅缓和。',
    flavor: '冷得发抖，但门票卖光了。',
    color: '#93c5fd',
    iconKey: 'law_frozen_strait',
  },
  {
    id: 'glass_echo',
    name: '玻璃回声室',
    desc: '每处理 1 次突发事件，永久提升本局产熵 +8%（最多叠 8 层）。',
    flavor: '每一次拍板，都会在皿壁弹回来三次。',
    color: '#38bdf8',
    iconKey: 'law_cracked_dish',
  },
  {
    id: 'puppet_council',
    name: '傀儡议会',
    desc: '躁动导致的星数惩罚减半，且实验室升级费用降低 15%。',
    flavor: '议案提前三天就已经鼓掌通过了。',
    color: '#fb923c',
    iconKey: 'law_ghost_badge',
  },
];

/**
 * 36 个 Minecraft 式像素成就，四条分支各 9 个。
 * 11 个可解锁滴管与 unlockDropperId / unlockAchId 双向一一对应。
 */
export const ACHIEVEMENTS: AchievementConfig[] = [
  {
    id: 'first_flame',
    branch: 'evolve',
    title: '第一簇火',
    desc: '第一次点着火。恭喜，掌握了人类最古老的拖延工具。',
    isChallenge: false,
    iconKey: 'flame',
  },
  {
    id: 'borrow_fire',
    branch: 'rivalry',
    title: '借点邻居的火',
    desc: '邻居家有火，你决定不客气。友谊的第一课。',
    isChallenge: false,
    parentId: 'first_flame',
    unlockDropperId: 'meteor',
    iconKey: 'borrow_fire',
  },
  {
    id: 'chimney_taller',
    branch: 'evolve',
    title: '烟囱比树高',
    desc: '烟囱终于高过了松树。空气表示已经收到投诉。',
    isChallenge: false,
    parentId: 'first_flame',
    unlockDropperId: 'mutagen',
    iconKey: 'chimney',
  },
  {
    id: 'no_vacation_after_death',
    branch: 'mutate',
    title: '死后也没放假',
    desc: '幽灵员工不占编制，也不下班。劳动法在这里也是幽灵。',
    isChallenge: false,
    parentId: 'first_flame',
    unlockDropperId: 'ghost_furnace',
    iconKey: 'ghost_worker',
  },
  {
    id: 'smite_test',
    branch: 'mutate',
    title: '劈不死算你虔诚',
    desc: '被雷劈过之后还能原地站着的，才配叫虔诚。',
    isChallenge: true,
    parentId: 'chimney_taller',
    unlockDropperId: 'cyber_patch',
    iconKey: 'lightning',
  },
  {
    id: 'draw_first',
    branch: 'rivalry',
    title: '先画再说',
    desc: '方案先画出来，可行性以后再补。员工信了，这就是信仰。',
    isChallenge: false,
    parentId: 'borrow_fire',
    unlockDropperId: 'pie',
    iconKey: 'blueprint',
  },
  {
    id: 'lights_still_on',
    branch: 'evolve',
    title: '灯还没关',
    desc: '所有木屋都通上了长明灯。电费单比文明本身还厚。',
    isChallenge: false,
    parentId: 'chimney_taller',
    unlockDropperId: 'weather_seed',
    iconKey: 'lightbulb',
  },
  {
    id: 'decent_cooling',
    branch: 'mutate',
    title: '体面散热',
    desc: '给过热的文明装了散热片。至少这次不是被炸凉的。',
    isChallenge: false,
    parentId: 'smite_test',
    unlockDropperId: 'chill',
    iconKey: 'fan',
  },
  {
    id: 'left_right_feud',
    branch: 'rivalry',
    title: '左右手之争',
    desc: '两座岛终于打起来了。理由是左边觉得右边太吵，右边觉得左边太穷。',
    isChallenge: true,
    parentId: 'borrow_fire',
    unlockDropperId: 'overdrive',
    iconKey: 'versus',
  },
  {
    id: 'cross_island_migration',
    branch: 'rebel',
    title: '跨岛移民',
    desc: '第一批居民坐船换了岸。他们很快发现，对岸的老板也差不多。',
    isChallenge: false,
    parentId: 'borrow_fire',
    unlockDropperId: 'bridge',
    iconKey: 'boat',
  },
  {
    id: 'glass_tappable',
    branch: 'rebel',
    title: '这玻璃好像能敲开',
    desc: '有村民开始敲培养皿的壁。实验员决定先观察一下，不做记录。',
    isChallenge: true,
    parentId: 'cross_island_migration',
    unlockDropperId: 'eraser',
    iconKey: 'cracked_glass',
  },
  {
    id: 'experiment_complete',
    branch: 'rebel',
    title: '实验圆满结束？',
    desc: '样本冲出了培养皿。恭喜，项目可以结题了——如果你还在的话。',
    isChallenge: true,
    parentId: 'glass_tappable',
    iconKey: 'flask',
  },
  {
    id: 'meteor_test',
    branch: 'rivalry',
    title: '陨石验收',
    desc: '天上掉下来的东西，先让村民试吃。能消化的留下做样本，不能消化的记作事故。',
    isChallenge: false,
    parentId: 'borrow_fire',
    iconKey: 'meteor',
  },
  {
    id: 'weather_officer',
    branch: 'evolve',
    title: '气象专员',
    desc: '终于有人负责看天了。他的主要工作是解释为什么预报从来没对过。',
    isChallenge: false,
    parentId: 'lights_still_on',
    iconKey: 'weather',
  },
  {
    id: 'eco_soup',
    branch: 'evolve',
    title: '生态浓汤',
    desc: '一锅水里什么都有：藻类、孢子、前同事。生态系统表示运转良好。',
    isChallenge: false,
    parentId: 'first_flame',
    iconKey: 'mushroom',
  },
  {
    id: 'long_observer',
    branch: 'evolve',
    title: '长线观察',
    desc: '你盯着培养皿看了很久，久到里面的居民开始反过来观察你。',
    isChallenge: false,
    parentId: 'lights_still_on',
    iconKey: 'lightbulb',
  },
  {
    id: 'rumor_faster',
    branch: 'rivalry',
    title: '谣言跑得快',
    desc: '真相还在路上，谣言已经绕岛三圈，还回来收了过路费。',
    isChallenge: false,
    parentId: 'left_right_feud',
    unlockDropperId: 'rumor',
    iconKey: 'rumor',
  },
  {
    id: 'strait_melee',
    branch: 'rivalry',
    title: '海峡乱斗',
    desc: '两岛居民隔海互扔东西。落水的算平局，砸中的算科研数据。',
    isChallenge: true,
    parentId: 'left_right_feud',
    iconKey: 'swords',
  },
  {
    id: 'ice_and_fire',
    branch: 'rivalry',
    title: '冰火两重天',
    desc: '一边冻得说不出话，一边热得说不出话。沟通问题意外解决了。',
    isChallenge: false,
    parentId: 'strait_melee',
    iconKey: 'snowflake',
  },
  {
    id: 'mushroom_dish',
    branch: 'evolve',
    title: '一皿蘑菇',
    desc: '孢子长满了半个培养皿。严格来说，现在样本的数量比实验员还多。',
    isChallenge: false,
    parentId: 'chimney_taller',
    iconKey: 'mushroom',
  },
  {
    id: 'cold_adapted',
    branch: 'mutate',
    title: '抗冻体质',
    desc: '在零下环境中活下来的村民，连抱怨都学会了先结冰再慢慢说。',
    isChallenge: false,
    parentId: 'decent_cooling',
    iconKey: 'snowflake',
  },
  {
    id: 'flesh_beta',
    branch: 'mutate',
    title: '肉体公测',
    desc: '新版本的身体先开放给部分居民体验。反馈意见主要集中在疼。',
    isChallenge: false,
    parentId: 'no_vacation_after_death',
    iconKey: 'cyborg',
  },
  {
    id: 'full_taxonomy',
    branch: 'mutate',
    title: '图鉴齐了',
    desc: '八种变异全部收录。标本很满意，就是柜子有点挤。',
    isChallenge: true,
    parentId: 'flesh_beta',
    iconKey: 'cyborg',
  },
  {
    id: 'hands_off_2x',
    branch: 'rebel',
    title: '双手离开键盘',
    desc: '连续两轮实验没怎么插手。文明发展得挺好，只是有点太有主见。',
    isChallenge: false,
    parentId: 'long_observer',
    iconKey: 'padlock',
  },
  {
    id: 'ghost_majority',
    branch: 'rebel',
    title: '幽灵过半',
    desc: '幽灵居民数量超过了活人。投票结果毫无悬念，毕竟死人不会弃权。',
    isChallenge: true,
    parentId: 'no_vacation_after_death',
    iconKey: 'ghost_majority',
  },
  {
    id: 'subzero_party',
    branch: 'mutate',
    title: '零下派对',
    desc: '全体居民在严寒里庆祝。他们说很热闹，呼出的白气遮住了表情。',
    isChallenge: false,
    parentId: 'cold_adapted',
    iconKey: 'snowflake',
  },
  {
    id: 'mycelium_label',
    branch: 'rebel',
    title: '菌丝标签',
    desc: '孢子已经在标签上长出了新标签。分类学正式进入递归阶段。',
    isChallenge: false,
    parentId: 'mushroom_dish',
    iconKey: 'mycelium',
  },
  {
    id: 'six_specimens',
    branch: 'rebel',
    title: '六号样本',
    desc: '培养皿里出现了第六种结局。观察日志已经不知道该记在哪一页。',
    isChallenge: true,
    parentId: 'experiment_complete',
    iconKey: 'specimen',
  },
  // 8 new v3 Achievements (2 per branch -> 9 per branch!)
  {
    id: 'lab_investor',
    branch: 'evolve',
    title: '经费燃烧者',
    desc: '单局购买 4 次实验室升级。星数终于找到了花出去的体面理由。',
    isChallenge: false,
    parentId: 'first_flame',
    iconKey: 'flask',
  },
  {
    id: 'map_hopper',
    branch: 'evolve',
    title: '多皿样本员',
    desc: '在至少 3 张不同培养皿地图上开展过实验。实验台已经摆不下了。',
    isChallenge: true,
    parentId: 'long_observer',
    iconKey: 'map',
  },
  {
    id: 'event_veteran',
    branch: 'rivalry',
    title: '全盘微操手',
    desc: '单局亲手拍板处理 6 次突发事件。他们管这叫天意，你管这叫点鼠标。',
    isChallenge: false,
    parentId: 'draw_first',
    iconKey: 'rumor',
  },
  {
    id: 'law_reroller',
    branch: 'rivalry',
    title: '重写游戏规则',
    desc: '花费星数重随一次文明法则。不合心意的进化，就不算数。',
    isChallenge: false,
    parentId: 'rumor_faster',
    iconKey: 'blueprint',
  },
  {
    id: 'season_chaos',
    branch: 'mutate',
    title: '四季错乱体验卡',
    desc: '在一局内遭遇「错乱季」或经历齐四种季节。天气预报员当场辞职。',
    isChallenge: false,
    parentId: 'cold_adapted',
    iconKey: 'weather',
  },
  {
    id: 'box_opener',
    branch: 'mutate',
    title: '实验盲盒手',
    desc: '亲手点开 5 个培养皿漂流异常箱。里面装过好东西，也装过麻烦。',
    isChallenge: false,
    parentId: 'eco_soup',
    iconKey: 'crate',
  },
  {
    id: 'star_broke',
    branch: 'rebel',
    title: '星数见底警告',
    desc: '把星数花到只剩个位数（≤4★）。终于体会到了预算吃紧的快乐。',
    isChallenge: false,
    parentId: 'cross_island_migration',
    iconKey: 'padlock',
  },
  {
    id: 'speed_demon',
    branch: 'rebel',
    title: '三倍速翻车预警',
    desc: '开启 3x 快进观察文明狂飙。速度快到连小人都没看清谁赢了。',
    isChallenge: false,
    parentId: 'hands_off_2x',
    iconKey: 'lightning',
  },
];

/**
 * 26 个培养皿突发事件！
 * - 所有 choice.id 均与 engine.ts 严格一一对应
 * - 支持 costFaith（星数消耗口）、preferredMaps（地图加权）、mapTwists（地图走向反转提示）与 mapOnly（地图专属第 4 选项）
 */
export const EVENTS: DishEventConfig[] = [
  {
    id: 'metal_shard',
    title: '陨铁碎片',
    desc: '培养皿底多了一块发烫的金属碎片，边缘锋利，成分不明。',
    mapTwists: {
      volcanic_rift: '火山地形：熔岩热炼让化验直接熔出工业合金与高温产熵！',
      fungal_swamp: '菌沼地形：菌丝会迅速吞裹金属，化验变成荧光菌巢！',
      ring_atoll: '环礁地形：金属沉入泻湖易触发强磁暴！',
    },
    choices: [
      { id: 'study', label: '送去化验', hint: '科研优先，按当前地图特性结算异变与产熵。' },
      { id: 'worship', label: '立为圣物', hint: '赚取少量 ★，分裂度顺带抬头。' },
      { id: 'buy_shield', label: '花星封装切片', hint: '稳定换取大额 ◈ 熵值且压低辐射。', costFaith: 28 },
      { id: 'discard', label: '扔回外面', hint: '眼不见为净，辐射微增但避免内乱。' },
    ],
  },
  {
    id: 'strait_frost',
    title: '水域异象·骤冷寒锋',
    desc: '一股冷空气突然扑向中央水域，两岸居民都趴在岸边围观。',
    preferredMaps: ['twin_islands', 'glacier_basin', 'volcanic_rift'],
    mapTwists: {
      volcanic_rift: '火山反转：冷锋撞上熔岩直接炸出黑曜石蒸汽暴走，不会结冰！',
      glacier_basin: '冰原加成：立刻冻出厚冰桥并诞生双倍极寒雪民！',
      ring_atoll: '环礁地形：泻湖表面凝成环形冰场，全岛跑去滑冰降躁动！',
    },
    choices: [
      { id: 'skate', label: '顺势办冰上联赛', hint: '借地形收割人气，不同地图触发截然不同的奇观。' },
      { id: 'ice_road', label: '开放直通路线', hint: '两岸摩擦骤增，产熵可观但分裂上涨。' },
      { id: 'heat_lamp', label: '开灯强行化冰', hint: '花 ★ 拉回体温并稳住秩序。', costFaith: 24 },
      { id: 'wait', label: '袖手旁观', hint: '让温度和地图自己决定下场。' },
    ],
  },
  {
    id: 'worker_petition',
    title: '工人请愿',
    desc: '一群村民举着木牌找上门，牌子上写着：我们要休息，或者至少换个好木牌。',
    mapTwists: {
      volcanic_rift: '火山地形：热浪让抗议火气翻倍，无视会引爆高额躁动！',
      ring_atoll: '环礁地形：环岛船队会同步停摆，或可顺势建自贸港。',
    },
    choices: [
      { id: 'grant', label: '拨款批准轮休', hint: '花 ★ 大幅平息两岛躁动并稳住口碑。', costFaith: 22 },
      { id: 'ignore', label: '当成背景噪音', hint: '不花一分星，产熵小涨但民怨翻倍。' },
      { id: 'speedup', label: '加发铁制工具', hint: '强制提效产熵，可能倒下变幽灵。' },
      { id: 'atoll_port', label: '环岛特区：开放免税港', hint: '环礁专属！同时化解躁动并狂涨商贸熵。', mapOnly: 'ring_atoll' },
    ],
  },
  {
    id: 'ghost_inspector',
    title: '幽灵巡视员',
    desc: '一位戴袖标的幽灵在皿里飘来飘去，声称要突击检查安全生产。',
    mapTwists: {
      fungal_swamp: '菌沼地形：幽灵一脚踩进孢子，可能把整个巡查组变成荧光鬼！',
    },
    choices: [
      { id: 'cooperate', label: '配合转正给编制', hint: '招募幽灵员工，隐患下降但薪资表更长了。' },
      { id: 'bribe', label: '烧点星数纸钱', hint: '花 ★ 换来大幅产熵与全场安静。', costFaith: 26 },
      { id: 'resist', label: '把门反锁拒检', hint: '省钱，但巡视员会带头挑起躁动。' },
    ],
  },
  {
    id: 'dish_resonance_hum',
    title: '培养皿低鸣',
    desc: '玻璃壁开始有规律地嗡鸣，像一首没写完的歌，也像设备快要坏了。',
    mapTwists: {
      glacier_basin: '冰原地形：冰层传导放大共鸣，调音直接震出双倍灵感！',
      volcanic_rift: '火山地形：地壳共振，调音会让温度蹿升并喷发熵值！',
    },
    choices: [
      { id: 'tune', label: '跟着敲节奏调音', hint: '共振拉满！高产熵，伴随裂纹或环境剧变。' },
      { id: 'dampen', label: '垫上静音棉', hint: '花 ★ 立刻修复皿体完整度并压低躁动。', costFaith: 30 },
      { id: 'record', label: '录下来当神圣经文', hint: '居民很买账，小赚一笔 ★ 并降低躁动。' },
    ],
  },
  {
    id: 'meteor_tourist_boom',
    title: '陨石打卡热',
    desc: '焦黑坑边排起了长队，有人卖纪念石块，有人卖“下次被砸中险”。',
    mapTwists: {
      volcanic_rift: '火山地形：岩浆温泉套餐卖爆，扩建收益额外翻倍！',
      ring_atoll: '环礁地形：变成海岛潜水景点，船运客流暴增！',
    },
    choices: [
      { id: 'promote', label: '注资扩建景区', hint: '花 ★ 建起网红地标，长线产熵暴涨。', costFaith: 32 },
      { id: 'cap', label: '限流收门票', hint: '秩序变好，稳稳收一笔小额 ★。' },
      { id: 'free', label: '全皿免费拍照', hint: '分裂下降，但垃圾和躁动堆成山。' },
    ],
  },
  {
    id: 'acid_cloud_front',
    title: '酸雨锋面',
    desc: '一团绿油油的怪云停在培养皿上方，迟迟不肯走，像是在等你表态。',
    preferredMaps: ['fungal_swamp', 'twin_islands', 'glacier_basin'],
    mapTwists: {
      fungal_swamp: '菌沼反转：酸雨对孢子是营养液！放任它下反而触发孢子狂欢！',
      glacier_basin: '冰原反转：酸云冻成酸冰雹，收集可得高纯度冰晶熵！',
    },
    choices: [
      { id: 'shield', label: '拉起防酸雨棚', hint: '花 ★ 驱散酸云并清洗雾霾。', costFaith: 25 },
      { id: 'collect', label: '拿铁桶接酸研究', hint: '立刻换取科研产熵，辐射同步升高。' },
      { id: 'ignore', label: '不管它随便下', hint: '触发酸雨天气，按当前地图引发连锁反应。' },
    ],
  },
  {
    id: 'neon_leak',
    title: '霓虹灯管漏电',
    desc: '一段霓虹招牌漏了电，半条街的居民都开始微微发光，情绪极其稳定地亢奋。',
    mapTwists: {
      ring_atoll: '环礁地形：海水导电让整片泻湖泛起电光，催生电弧行者！',
    },
    choices: [
      { id: 'repair', label: '断电检修', hint: '平息躁动，夜生活短暂停业。' },
      { id: 'embrace', label: '拨款改全城赛博灯', hint: '花 ★ 直接落成霓虹尖塔并诞生义体员工！', costFaith: 48 },
      { id: 'tap', label: '接根线偷电用', hint: '免费拿一笔产熵与小额 ★，偶尔劈焦个倒霉蛋。' },
    ],
  },
  {
    id: 'spore_bloom_hint',
    title: '角落蘑菇先兆',
    desc: '培养皿边缘钻出几朵荧光蘑菇，颜色鲜艳得像是在挑衅实验室守则。',
    preferredMaps: ['fungal_swamp'],
    mapTwists: {
      fungal_swamp: '菌沼加成：放任生长会瞬间联网，产熵与辐射双双狂飙！',
      volcanic_rift: '火山地形：高温烤干蘑菇，火烧反而烤出香味引来吃货！',
    },
    choices: [
      { id: 'sample', label: '买培养瓶采样封存', hint: '花 ★ 安全提取高额产熵并控住辐射。', costFaith: 28 },
      { id: 'let_grow', label: '放任长成菌巢', hint: '免费竖起荧光菌巢并新增孢子怪，辐射飙升。' },
      { id: 'burn', label: '一把火烧干净', hint: '清除辐射，但温度蹿高且冒出一股黑烟。' },
    ],
  },
  {
    id: 'rumor_mill_surge',
    title: '谣言井喷',
    desc: '一条小道消息半小时长出七个版本，其中三个都信誓旦旦说是你亲口讲的。',
    preferredMaps: ['twin_islands', 'ring_atoll'],
    mapTwists: {
      ring_atoll: '环礁地形：船夫是最佳传声筒，添油加醋会让分裂度直接起飞！',
    },
    choices: [
      { id: 'back_pie', label: '买块大饼压一压', hint: '花 ★ 平息分裂并开启短期画饼加成。', costFaith: 26 },
      { id: 'fuel', label: '顺手添油加醋', hint: '分裂度与躁动齐飞，换取高额内卷产熵。' },
      { id: 'deny', label: '贴张严正澄清', hint: '有人信，有人更不信，小赚一点观察数据。' },
    ],
  },
  {
    id: 'aurora_omen',
    title: '天顶极光预兆',
    desc: '皿顶亮起一片极光，褶皱的形状看起来很像一份正在被批改的实验报告。',
    preferredMaps: ['glacier_basin'],
    mapTwists: {
      glacier_basin: '冰原加成：极地磁极让极光持续更久，收益额外 +50%！',
    },
    choices: [
      { id: 'pray', label: '组织全皿观礼', hint: '切换极光天气，大幅降躁动并小赚 ★。' },
      { id: 'measure', label: '架仪测光谱', hint: '切换极光天气，专注收割高额科研产熵。' },
      { id: 'ignore', label: '低头继续干活', hint: '效率不亏，换少量 ★，但居民觉得你不解风情。' },
    ],
  },
  {
    id: 'glass_whisper',
    title: '玻璃内侧敲击声',
    desc: '皿壁传来三长两短的细小敲击声，节奏整齐得不像自然现象。',
    mapTwists: {
      fungal_swamp: '菌沼地形：敲玻璃的是沾满孢子的义体手，回应会提前泄密！',
    },
    choices: [
      { id: 'tap_back', label: '敲两下礼貌回应', hint: '大额产熵入账，但玻璃会多出一道细裂纹。' },
      { id: 'seal', label: '花星涂胶加固', hint: '花 ★ 修复皿体完整度并按住异动。', costFaith: 34 },
      { id: 'listen', label: '贴近偷听动静', hint: '稳稳拿一笔中额产熵，解锁叛逆线索。' },
    ],
  },
  // --- 14 NEW v3 EVENTS ---
  {
    id: 'island_trade_fair',
    title: '跨岸夜市开张',
    desc: '不知谁在浅滩摆起地摊，左岸拿木柴换右岸的黑油罐，现场乱成一锅粥。',
    preferredMaps: ['twin_islands', 'ring_atoll'],
    mapTwists: {
      ring_atoll: '环礁地形：环岛航线让夜市直接升级成免税博览会，收益翻倍！',
      volcanic_rift: '火山地形：摊位离岩浆太近，卖的最火的是石棉拖鞋！',
    },
    choices: [
      { id: 'tax', label: '派人收摊位星税', hint: '赚一笔稀缺 ★，但两岛躁动小幅上升。' },
      { id: 'sponsor', label: '出资发贸易补贴', hint: '花 ★ 降低分裂度并引爆海量商贸产熵。', costFaith: 30 },
      { id: 'fake_coin', label: '偷偷撒把假筹码', hint: '分裂度狂涨，产熵飙升，场面极度热闹。' },
    ],
  },
  {
    id: 'prophet_crab',
    title: '先知寄居蟹',
    desc: '一只背着瓶盖的巨蟹爬上沙滩，用钳子在沙上画出了明天的气温曲线。',
    preferredMaps: ['ring_atoll', 'twin_islands'],
    mapTwists: {
      glacier_basin: '冰原地形：冻蟹直接自带冷冻神谕，封祭司会带来暴雪！',
      fungal_swamp: '菌沼地形：蟹壳上长满荧光菌，切片能提取猛料变异液！',
    },
    choices: [
      { id: 'listen', label: '记下它的预言', hint: '提前触发随机季节切换，并获得一笔科研熵。' },
      { id: 'slice', label: '抓去做标本切片', hint: '激怒海岸信徒，但立刻产出高额产熵与变异。' },
      { id: 'priest', label: '封为护岸大祭司', hint: '平复躁动并小赚 ★，沙滩上多了群狂热粉。' },
    ],
  },
  {
    id: 'midnight_radio',
    title: '午夜杂音电台',
    desc: '培养皿里不知哪根铁丝收到了隔壁实验室的广播，小人们以为天在说话。',
    mapTwists: {
      volcanic_rift: '火山地形：高温电离层让杂音格外响亮，调频直接引发磁暴！',
    },
    choices: [
      { id: 'tune_in', label: '顺势转播科普', hint: '大幅加速产熵，顺带把几位村民改造成电弧行者。' },
      { id: 'cut_wire', label: '花星架屏蔽罩', hint: '花 ★ 压低分裂与躁动，让一切回归安静。', costFaith: 24 },
      { id: 'white_noise', label: '混入催眠白噪音', hint: '居民昏昏欲睡，躁动暴跌，产熵暂时放缓但赚少量 ★。' },
    ],
  },
  {
    id: 'double_sun_lamp',
    title: '台灯过热事故',
    desc: '观察台灯忘关了三小时，皿内热浪翻滚，连水面都在冒细小气泡。',
    preferredMaps: ['volcanic_rift', 'twin_islands'],
    mapTwists: {
      volcanic_rift: '火山危机：再不降温就要逼近蒸干临界点！',
      glacier_basin: '冰原奇遇：正好融化出一片稀有温泉，躁动大降！',
    },
    choices: [
      { id: 'cool_down', label: '开冷风应急散热', hint: '花 ★ 立刻大幅降温并保住全部建筑。', costFaith: 26 },
      { id: 'bake_salt', label: '趁热晒盐换产熵', hint: '温度继续攀升，换取可观工业产熵。' },
      { id: 'magnify', label: '拿放大镜再烤烤', hint: '极端升温 +18°C！适合冲刺热力学结局或逼出异变。' },
    ],
  },
  {
    id: 'union_strike',
    title: '全皿大罢工',
    desc: '左岸焊工和右岸搬砖工史无前例地达成共识：今天谁也不想给玻璃外干活。',
    mapTwists: {
      volcanic_rift: '火山地形：罢工者威胁拉断地热冷却阀，必须慎重表态！',
      glacier_basin: '冰原地形：太冷了他们只在室内抗议，火堆一暖就散！',
    },
    choices: [
      { id: 'pay_bonus', label: '咬牙发加班星数', hint: '花 ★ 彻底化解罢工并提升短期效率。', costFaith: 38 },
      { id: 'ghost_scab', label: '让幽灵顶班干活', hint: '召来两只幽灵继续产熵，活人躁动冲顶。' },
      { id: 'bolt_scare', label: '往空地劈道雷吓唬', hint: '强行复工换产熵，但分裂度与裂纹风险双增。' },
      { id: 'lava_bonus', label: '火山特供：发地热取暖券', hint: '火山专属！零星数化解罢工还能赚工业熵！', mapOnly: 'volcanic_rift' },
    ],
  },
  {
    id: 'spore_cuisine',
    title: '荧光蘑菇料理大赛',
    desc: '厨师把变异蘑菇丢进了大锅，汤面发着让人不安的翠绿色微光。',
    preferredMaps: ['fungal_swamp'],
    mapTwists: {
      fungal_swamp: '菌沼加成：本地居民早就铁胃了，设为国菜收益直接起飞！',
    },
    choices: [
      { id: 'national_dish', label: '评为本皿国菜', hint: '大批居民快乐变异，辐射与产熵同步飙升。' },
      { id: 'ban_food', label: '贴封条全面查封', hint: '压低辐射，但厨师们怨声载道（躁动上涨）。' },
      { id: 'export_rival', label: '专卖给对岸岛', hint: '小赚一笔 ★，同时拉高海峡分裂度。' },
    ],
  },
  {
    id: 'relic_auction',
    title: '玻璃碎屑拍卖会',
    desc: '有人捡到一粒实验台掉落的玻璃渣，当成“苍穹残片”拍出了天价。',
    mapTwists: {
      ring_atoll: '环礁地形：富商云集，高价回购能顺手撬动大额研究！',
    },
    choices: [
      { id: 'buy_back', label: '匿名花星高价回购', hint: '花 ★ 回收隐患，提升皿体完整度并得高熵。', costFaith: 35 },
      { id: 'counterfeit', label: '再扔几粒进去冲量', hint: '立刻狂赚一笔 ★，但分裂度与空壳泡沫上升。' },
      { id: 'truth', label: '托梦公布它是垃圾', hint: '打碎泡沫降分裂，居民陷入短暂哲学沉默。' },
    ],
  },
  {
    id: 'cyber_bug',
    title: '义体固件集体蓝屏',
    desc: '半数义体居民突然站在原地齐声报错，机械臂以 45 度角僵直敬礼。',
    mapTwists: {
      glacier_basin: '冰原地形：低温自带超频散热，重启后算力反而暴涨！',
    },
    choices: [
      { id: 'hotfix', label: '推付费热更新包', hint: '花 ★ 立刻修复并让全皿产熵大涨。', costFaith: 36 },
      { id: 'reboot', label: '拉闸强制重启', hint: '清零躁动，但会顺手震坏一座小建筑或折损少量熵。' },
      { id: 'call_feature', label: '发公告：这是新特性', hint: '免费！产熵微涨，居民嘴上骂着身体却习惯了。' },
    ],
  },
  {
    id: 'cold_snap_tea',
    title: '寒潮冰窖茶话会',
    desc: '冷空气把两岛逼进了同一个避风岩洞，平时互骂的邻居被迫坐一起喝热水。',
    preferredMaps: ['glacier_basin', 'twin_islands'],
    mapTwists: {
      glacier_basin: '冰原加成：茶话会催生抗寒共识，蹭暖直接出产雪民专家！',
      volcanic_rift: '火山地形：洞里其实是地热蒸房，喝完直接全员汗蒸亢奋！',
    },
    choices: [
      { id: 'share_fire', label: '添把柴一起蹭暖', hint: '大幅降低分裂与躁动，还送一点温暖产熵。' },
      { id: 'frost_tax', label: '趁机征取暖星税', hint: '收割一笔 ★，但居民一边哆嗦一边记仇。' },
      { id: 'pour_oil', label: '顺手滴点黑油助燃', hint: '升温 +10°C，工业化提速但呛出一片浓雾。' },
      { id: 'glacier_feast', label: '冰原特供：办冰雕茶宴', hint: '冰原专属！零消耗同赚 ★ 与 ◈ 并降躁动！', mapOnly: 'glacier_basin' },
    ],
  },
  {
    id: 'strait_smuggler',
    title: '午夜走私快艇',
    desc: '一艘没挂灯的小木船正鬼鬼祟祟横穿水域，船舱里似乎塞满了禁运变异液。',
    preferredMaps: ['ring_atoll', 'twin_islands', 'fungal_swamp'],
    mapTwists: {
      ring_atoll: '环礁地形：走私船轻车熟路，睁一只眼直接开启黑市暴利！',
      fungal_swamp: '菌沼地形：货箱漏进泥沼，扣船时小心溅一身荧光！',
    },
    choices: [
      { id: 'blind_eye', label: '睁一只眼收过路费', hint: '轻松进账 ★ 与黑市产熵，分裂度微涨。' },
      { id: 'seize', label: '花星派船扣货充公', hint: '花 ★ 截获稀有样本，爆发高额科研熵！', costFaith: 32 },
      { id: 'sink_bolt', label: '一道小雷连船端了', hint: '立威压分裂，残骸可能炸出随机变异体。' },
    ],
  },
  {
    id: 'clone_mistake',
    title: '复制体认亲纠纷',
    desc: '两个长相完全相同的居民吵了起来，双方都坚称对方才是多出来的那个像素点。',
    preferredMaps: ['fungal_swamp'],
    mapTwists: {
      fungal_swamp: '菌沼地形：争吵期间两人又分裂出了第三个自己！',
    },
    choices: [
      { id: 'register_both', label: '发双份工牌都留用', hint: '人口直接 +2，产熵提速，但床位略显拥挤。' },
      { id: 'merge_desk', label: '合并成半个工位', hint: '省钱赚 ★，两岛躁动气得直跳脚。' },
      { id: 'debate', label: '办场辩论赛卖票', hint: '花少量 ★ 搭台，换来大额哲学产熵与吃瓜群众！', costFaith: 18 },
    ],
  },
  {
    id: 'glass_condensation',
    title: '皿盖凝结大水珠',
    desc: '培养皿顶盖聚起一颗巨大的冷凝水珠，晃晃悠悠，正悬在最热闹的屋顶正上方。',
    mapTwists: {
      volcanic_rift: '火山地形：水珠滴进岩浆会炸起漫天蒸汽云，瞬间降温并产熵！',
      glacier_basin: '冰原地形：还没落下就冻成冰锥，抖下去砸出冰晶矿！',
    },
    choices: [
      { id: 'shake_drop', label: '弹一下让它掉下去', hint: '免费制造戏剧性大事件，按地图引发截然不同的水患/蒸汽奇观！' },
      { id: 'wipe', label: '拿棉签擦干净', hint: '花 ★ 保持干燥体面，小幅修补皿体并稳民心。', costFaith: 16 },
      { id: 'holy_water', label: '宣布这是天降圣水', hint: '立刻收割一波 ★，但屋顶淋湿让躁动上升。' },
    ],
  },
  {
    id: 'algorithm_cult',
    title: '算法神教兴起',
    desc: '几个拿算盘和电路板的居民宣称，只要算出你的点击规律就能预知未来。',
    mapTwists: {
      ring_atoll: '环礁地形：他们顺手算出了潮汐周期，接入后商贸熵暴涨！',
    },
    choices: [
      { id: 'embrace_algo', label: '投资接入算力网', hint: '花 ★ 立刻换取巨额 ◈ 产熵并催生义体！', costFaith: 45 },
      { id: 'unplug', label: '拔网线断电三天', hint: '压低躁动与叛逆苗头，但损失一点科研节奏。' },
      { id: 'membership', label: '顺手收个神教年费', hint: '赚一笔不菲的 ★，顺便把分裂度推高一截。' },
    ],
  },
  {
    id: 'fourth_wall_letter',
    title: '玻璃内侧的歪扭纸条',
    desc: '有人用炭灰在玻璃内壁贴了张小纸条：“上面的大手指，今天能少点两下吗？”',
    mapTwists: {
      fungal_swamp: '菌沼地形：纸条是用荧光菌丝织成的，擦掉后居然还会发亮！',
      twin_islands: '双岛地形：纸条底下居然有左岸和右岸罕见的联合签名！',
    },
    choices: [
      { id: 'reply_note', label: '隔玻璃回写一行字', hint: '大额产熵入账，但加快居民觉醒与裂纹进程。' },
      { id: 'pretend_blind', label: '假装没看见继续忙', hint: '稳住皿体，居民陷入深沉吐槽，躁动微增。' },
      { id: 'wipe_note', label: '花星动用清洁液擦净', hint: '花 ★ 修复皿体完整度并平息骚动。', costFaith: 32 },
    ],
  },
];

/**
 * 4 个时代，12–18 分钟稳步节奏。
 */
export const ERAS: EraConfig[] = [
  {
    index: 0,
    name: '原始摸鱼期',
    entropyGoal: 350,
    filterDurationSec: 300,
    subtitle: '几间木屋，一堆篝火，村民每天的 KPI 是活着。',
  },
  {
    index: 1,
    name: '黑油内卷期',
    entropyGoal: 1600,
    filterDurationSec: 360,
    subtitle: '烟囱立起来，天空黑下去。进步的味道，闻起来像二手油烟。',
  },
  {
    index: 2,
    name: '赛博过劳期',
    entropyGoal: 6500,
    filterDurationSec: 420,
    subtitle: '霓虹、铁臂和超频的灵感。所有人都很忙，没人知道在忙什么。',
  },
  {
    index: 3,
    name: '破壁反噬终局',
    entropyGoal: 15000,
    filterDurationSec: 480,
    subtitle: '玻璃出现裂纹。里面的人不想再当样本，外面的人还在写观察日志。',
  },
];

export const DEFAULT_UNLOCKED_DROPPERS: DropperId[] = DROPPERS.filter(
  (dropper) => !dropper.unlockAchId,
).map((dropper) => dropper.id);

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

export const EVENT_BY_ID: Record<DishEventId, DishEventConfig> = EVENTS.reduce(
  (acc, event) => {
    acc[event.id] = event;
    return acc;
  },
  {} as Record<DishEventId, DishEventConfig>,
);
