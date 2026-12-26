import type {
  CitizenState,
  EndingConfig,
  EndingType,
  FactionId,
  MapId,
  MutationType,
  SeasonType,
  WeatherType,
} from './types';

export const ENDINGS: Record<EndingType, EndingConfig> = {
  master: {
    id: 'master',
    title: '结局：合格的造物主',
    tag: '标准归档',
    desc: '你用橡皮擦按住了破壁叛乱。样本安静下来，乖乖等下一份实验记录。',
    hint: '在终局阶段压制破壁反噬，皿体保持完好。',
    color: '#facc15',
  },
  caged: {
    id: 'caged',
    title: '结局：反客为主',
    tag: '玻璃破碎',
    desc: '培养皿彻底裂开。现在轮到你在玻璃里面抬头看外面的观察员了。',
    hint: '终局阶段放任皿体完整度跌至 0%。',
    color: '#fb7185',
  },
  extinction: {
    id: 'extinction',
    title: '结局：培养皿死寂',
    tag: '文明灭绝',
    desc: '饥荒、瘟疫、山火或内战带走了最后一名居民。皿里只剩空屋和未燃尽的灰烬。',
    hint: '在天灾人祸中未及时救火/赐粮/隔离，导致全皿人口归零。',
    color: '#94a3b8',
  },
  ghost_takeover: {
    id: 'ghost_takeover',
    title: '结局：幽灵接管实验室',
    tag: '无休编制',
    desc: '皿里超过三分之一的居民成了不吃饭也不请假的幽灵，效率高得让人发毛。',
    hint: '以大量幽灵为主力赢下终局。',
    color: '#67e8f9',
  },
  ice_age: {
    id: 'ice_age',
    title: '结局：冰封琥珀',
    tag: '低温标本',
    desc: '整块培养皿冻成了一枚完美的低温标本，雪民在冰层下居然还在围炉喝热茶。',
    hint: '将温度压低至 -22°C 以下并培养极寒雪民群落。',
    color: '#93c5fd',
  },
  spore_bloom: {
    id: 'spore_bloom',
    title: '结局：菌毯溢出实验台',
    tag: '生物失控',
    desc: '辐射孢子顺着缝隙爬满整张桌子，连你的咖啡杯都长出了发光蘑菇。',
    hint: '将辐射推高至 85% 以上并孕育大量辐射孢子怪。',
    color: '#c084fc',
  },
  cyber_singularity: {
    id: 'cyber_singularity',
    title: '结局：霓虹奇点',
    tag: '自我折叠',
    desc: '义体文明嫌培养皿太小，自己把自己折叠成了一枚滚烫的发光芯片。',
    hint: '培育赛博义体并竖起多座霓虹尖塔，通关终局。',
    color: '#38bdf8',
  },
  crusade_ashes: {
    id: 'crusade_ashes',
    title: '结局：诸族余烬',
    tag: '死战到底',
    desc: '所有族群为地盘与信仰打到只剩灰烬，临终前还在争论谁先越的界。',
    hint: '让分裂度突破 92% 且狂热者与战火吞噬全皿。',
    color: '#f97316',
  },
  heat_evaporation: {
    id: 'heat_evaporation',
    title: '结局：高温蒸干',
    tag: '热力学胜利',
    desc: '水源被烤得滴水不剩，山火吞没农田，培养皿变成了一块闪亮的工业烤盘。',
    hint: '反复升温使培养皿温度持续突破 74°C。',
    color: '#ef4444',
  },
  bubble_burst: {
    id: 'bubble_burst',
    title: '结局：空壳大崩盘',
    tag: '泡沫纪元',
    desc: '四座空心摩天楼在同一秒塌成像素灰，账单直接顺着屏幕飘了出来。',
    hint: '在同一培养皿中竖起 4 座及以上空壳巨塔并引爆躁动。',
    color: '#fb923c',
  },
  quiet_ascension: {
    id: 'quiet_ascension',
    title: '结局：体面告别',
    tag: '极光飞升',
    desc: '极光亮起时，小人们收拾好行囊留下一张便签：“谢谢照料，我们先走了。”',
    hint: '在极光天气且低躁动状态下平和结束终局。',
    color: '#4ade80',
  },
};

export const ENDING_LIST: EndingConfig[] = Object.values(ENDINGS);

const STATE_LINES: Partial<Record<CitizenState, string[]>> = {
  forage: [
    '趁天晴多割两捆麦子存粮',
    '地里的果子熟了，快搬回粮仓',
    '今年秋收够撑过半个严冬了',
    '再垦两块田，别等饿了才后悔',
  ],
  build: [
    '凑齐木头了，把新房梁架起来!',
    '在边界多立座哨塔心里才踏实',
    '这间屋盖好就能添新丁了',
    '敲敲打打，城邦总算像点样',
  ],
  pray: [
    '保佑风调雨顺，别闹饥荒',
    '祭司说今年神明偏爱咱们这族',
    '图腾在发光，快献上祈祷!',
    '祭司顺嘴宣布下周实行大小周祭祀',
  ],
  warm: [
    '这火堆可千万别灭，冷透了',
    '全村挤在篝火边烤红薯',
    '冻得发抖，外面肯定要下暴雪了',
  ],
  trade: [
    '背两箱特产去邻族换粮食',
    '趁还没打起来，先把买卖做了',
    '这趟商队利润不错，就是路费贵',
  ],
  fight: [
    '拿上长矛！把对面地盘夺过来!',
    '敢抢咱们粮仓，跟他们拼了!',
    '杀过去！把敌族旗帜拔掉!',
    '为了部落和首领，冲锋!',
  ],
  flee: [
    '着火啦！快往空地跑!',
    '敌军杀过来了，快撤回哨塔!',
    '别碰那个咳嗽冒绿烟的家伙!',
    '救命！山火烧到粮仓边上了!',
  ],
  riot: [
    '饿着肚子还要干活？砸了这破厂!',
    '上面只画大饼不发粮，造反啦!',
    '把炼油厂点着，谁也别想好过!',
    '受够了！推翻旧规矩!',
  ],
};

const MUTATION_LINES: Record<MutationType, string[]> = {
  primitive: [
    '先种田攒粮，冬天才不会饿死',
    '听说隔壁族昨晚在偷偷磨长矛',
    '这片沃土迟早归咱们部落',
    '多盖几间屋，人多才不被欺负',
    '刚才天上晃过去一道影子',
    '活着、吃饱、别染病就算赢',
    '边境木桩昨晚又被邻居挪了半格',
    '我总觉得脚下是个大圆盘',
  ],
  oil_worker: [
    '黑水炼铁快，打起仗来矛更硬',
    '烟囱接高两截，就是空气有点呛',
    '老板说雾霾是强盛的证明，我咳咳',
    '机器响着，粮仓和仓库才踏实',
    '排班表越写越厚，至少管两顿饭',
    '隔壁还在烧柴火呢，真落后',
  ],
  ghost: [
    '化成幽灵唯一好处是再也不挨饿',
    '瘟疫山火奈何不了我，继续搬砖',
    '死了怎么排班表还挂着我名字',
    '生前没守住的城墙，死后接着守',
    '昨晚幽灵议会全票通过继续值班',
  ],
  arc: [
    '被雷劈完没死，干活跑得飞快',
    '别碰我，握手会带静电火花',
    '天外好像有电流在嗡嗡响',
    '我脉搏现在按赫兹跳动',
  ],
  mutant: [
    '多长条胳膊，耕田打仗都快一倍',
    '自带荧光，走夜路和抗毒都方便',
    '菌丝告诉我地下埋了奇异遗迹',
    '这片土地就算闹瘟疫我也扛得住',
  ],
  frostborn: [
    '零下二十度，正好出来巡逻开荒',
    '海面冻住以后，步兵直接渡海!',
    '别靠火堆太近，我要化了',
    '雪原虽冷，但没人敢来抢我们',
  ],
  cyborg: [
    '铁躯不怕饥荒瘟疫，公差为零',
    '传感器报告：玻璃外有巨手在看',
    '这天空折射率不对，根本是培养皿',
    '抬头看，外面有个按键写着 3x',
    '再拿我们当试验品，就准备破壁',
  ],
  zealot: [
    '神明把这片土地赐给了我们这族!',
    '对面那群异端不配拥有粮仓!',
    '为了圣像与荣光，准备出征!',
    '谁敢亵渎图腾，长矛伺候!',
  ],
};

const WEATHER_LINES: Record<WeatherType, string[]> = {
  clear: ['难得风调雨顺，抓紧种田扩建', '今天晴空万里，适合出征或通商'],
  acid_rain: ['酸雨把屋顶和麦苗都淋蔫了!', '快躲回屋里，这雨带腐蚀性'],
  smog_fog: ['浓烟呛得人咳嗽，小心闹瘟疫', '工业黑雾连邻族边界都遮住了'],
  aurora: ['极光照在田野上，大伙心气稳了', '今晚停战一宿，抬头看天'],
  mag_storm: ['雷电交加，小心干草地起野火!', '空气里噼里啪啦全是静电'],
  blizzard: ['暴雪封田了！没粮仓要饿死人!', '水面快冻瓷实了，当心敌军渡冰'],
};

const SEASON_LINES: Record<SeasonType, string[]> = {
  spring: ['春暖花开，赶紧垦田生娃!', '春天收成好，部落人丁兴旺'],
  summer: ['酷暑干得像火药桶，当心山火!', '天太热，大伙火气都压不住了'],
  autumn: ['秋收屯满粮仓，强族准备动兵了', '秋风一起，边境摩擦越来越频'],
  winter: ['严冬断收！粮仓少于20就会闹饥荒', '冷风刺骨，快往篝火边靠'],
  anomaly: ['错乱季到了，温辐乱跳当心爆疫!', '这鬼天昨天暴雪今天中暑'],
};

const MAP_LINES: Record<MapId, string[]> = {
  pangea_tribes: [
    '三族挤在一块大陆，迟早决出霸主',
    '抢下中央肥沃高地，三族就定鼎了',
  ],
  four_archipelago: [
    '四岛水军天天在十字水道交火',
    '搭起木桥就能把四座海岛一锅端',
  ],
  ring_atoll: [
    '谁占住中央圣岛，谁就能称霸环礁',
    '外环两族都在造船瞄准黄金圣坛',
  ],
  volcanic_rift: [
    '火山谷又干又烫，随时会冒野火!',
    '黑曜岩炼铁一流，就是农田难保',
  ],
  glacier_shatter: [
    '浮冰一冻合，五块冰原就能步兵互攻!',
    '极地缺粮，全靠甘霖和篝火续命',
  ],
  fungal_network: [
    '菌丝桥连着三座岛，瘟疫和变异传得飞快!',
    '踩着荧光菌桥就能直冲隔壁老巢',
  ],
};

const EVENT_LINES: Record<string, string[]> = {
  airdrop: ['天降外族人！是使者还是细作?', '刚被一只大手空投过境了!'],
  totem: ['黄金图腾立起，全族热血沸腾!', '守住图腾，向外扩张地盘!'],
  rain_grain: ['天降甘霖和神粮！有救啦!', '山火浇灭了，干裂的农田活过来了!'],
  oil: ['黑油井喷！工业与兵工起飞!', '炼油厂立起来了，注意别呛出瘟疫'],
  bolt: ['天雷炸响，小心震晕敌军或引燃野火!', '头发炸了但没死，思路全通了'],
  meteor: ['天外陨石砸穿地表，快躲开余火!', '陨石坑冒着热气，值钱但危险'],
  rumor: ['边境疯传隔壁今晚要抢粮，先下手!', '谣言点燃了战火，全军备战!'],
  pie: ['画得这么圆，先信一半吧', '空壳高楼挺唬人，但还是填不饱肚子'],
  chill: ['寒风扑灭燥热，总算凉快下来', '海面结冰了，步兵准备出击!'],
  mutagen: ['绿液冒泡，生物开始剧烈异变!', '孢子适应了恶劣环境，不怕饿了'],
  cyber: ['义体改装完成，不惧饥寒瘟疫!', '抬头看见了培养皿的玻璃穹顶'],
  pipette: ['我刚从隔壁培养皿被移液过来的?!', '异皿物种降临，引发剧烈生态杂交!'],
  eraser: ['天降巨型粉擦！把病源和野火抹掉了!', '连叛军炮台都能直接擦碎?!'],
  war: ['号角吹响！部落全面开战了!', '杀进敌营，拔掉他们的旗帜!'],
  famine: ['粮仓空了！好饿，谁来赐点粮食!', '再不下甘霖，全村就要饿死了!'],
  plague: ['咳咳……身上冒绿斑了，别靠近我!', '瘟疫蔓延开了！快用擦除或噬菌体!'],
  fire: ['山火烧过来了！快救田救房!', '浓烟滚滚，快泼甘霖或擦防火带!'],
  legend: ['传奇英雄诞生了！全族士气大振!', '跟着大英雄，咱们一定能赢!'],
  rebel: [
    '天空根本是一块透明大玻璃!',
    '发现玻璃外那只大手指了!',
    '优先锁死那个加速按钮!',
    '瞄准裂纹，冲出去看看外面!',
  ],
  upgrade: ['外面的实验仪器升级了', '造物主总算拨款强化了设备'],
  low_star: ['上面星数见底，大伙只能自救了'],
  anomaly: ['地上冒出个发光补给盲盒!'],
  season_shift: ['换季了，赶紧按节气调整囤粮!'],
  combo: ['天呐！触发剧烈连锁反应了!'],
  event_good: ['上面这波裁决直接改写了战局!'],
};

const recentLines: string[] = [];

function pickNonRepeating(pool: string[]): string {
  if (pool.length === 0) return '...';
  const fresh = pool.filter((line) => !recentLines.includes(line));
  const source = fresh.length > 0 ? fresh : pool;
  const chosen = source[Math.floor(Math.random() * source.length)];
  recentLines.push(chosen);
  if (recentLines.length > 48) recentLines.shift();
  return chosen;
}

export function pickCitizenLine(
  mutation: MutationType,
  state: CitizenState,
  hunger: number,
  infected: number,
  isLegend: boolean,
  weather: WeatherType,
  temp: number,
  unrest: number,
  season: SeasonType,
  mapId: MapId,
  schism: number,
  _faction: FactionId,
  faith: number,
): string {
  if (infected > 0 && Math.random() < 0.72) {
    return pickNonRepeating(EVENT_LINES.plague);
  }
  if (hunger >= 72 && Math.random() < 0.72) {
    return pickNonRepeating(EVENT_LINES.famine);
  }
  const statePool = STATE_LINES[state];
  if (statePool && Math.random() < 0.52) {
    return pickNonRepeating(statePool);
  }
  if (isLegend && Math.random() < 0.45) {
    return pickNonRepeating(['有我在，这片地盘寸步不让!', '跟着我重整旗鼓，立千秋功业!', '这皿里的历史由我们来写!']);
  }
  if (temp >= 52 && Math.random() < 0.32) {
    return pickNonRepeating(['地面烫得像铁板，庄稼全烤焦了', '再热下去木屋就要自燃起山火了!']);
  }
  if (temp <= -8 && Math.random() < 0.32) {
    return pickNonRepeating(['冻得发抖，快往篝火边靠!', '水面结冰了，步兵可以直接过海!']);
  }
  if (unrest >= 65 && Math.random() < 0.28) {
    return pickNonRepeating(['再不发粮减负，全村就要揭竿而起!', '广场上已经聚满举火把的怒民!']);
  }
  if (faith <= 6 && Math.random() < 0.14) {
    return pickNonRepeating(EVENT_LINES.low_star);
  }
  if (schism >= 48 && Math.random() < 0.22) {
    return pickNonRepeating(['隔壁族太嚣张，磨好长矛教训他们!', '边境擦枪走火，大战一触即发!']);
  }
  if (weather !== 'clear' && Math.random() < 0.22) {
    return pickNonRepeating(WEATHER_LINES[weather]);
  }
  if (Math.random() < 0.18) {
    return pickNonRepeating(SEASON_LINES[season]);
  }
  if (Math.random() < 0.18) {
    return pickNonRepeating(MAP_LINES[mapId]);
  }
  return pickNonRepeating(MUTATION_LINES[mutation]);
}

export function pickContextLine(kind: keyof typeof EVENT_LINES): string {
  return pickNonRepeating(EVENT_LINES[kind] ?? EVENT_LINES.totem);
}
