import type { CitizenState, EndingConfig, EndingType, MutationType, TechStage } from './types';

function pick(list: string[]): string {
  return list[Math.floor(Math.random() * list.length)];
}

export const CITIZEN_LINES: Record<MutationType, string[]> = {
  primitive: [
    '秋麦快熟了，多备几捆柴',
    '今年雨水匀，村里又添丁了',
    '东边那片林地该归咱们开垦',
    '长老说天上的光照着田埂',
    '听说隔壁部落又在扩充兵甲',
  ],
  oil_worker: [
    '铁炉火正旺，再打十柄长矛！',
    '蒸汽压上来了，齿轮越转越快',
    '黑金点亮了整座铁城',
    '修好哨塔，城防才算稳当',
  ],
  ghost: [
    '风穿过古碑，我还守着这片土',
    '生者莫惧，我只巡视旧日疆场',
    '刀剑伤不了魂魄，海水亦不阻路',
    '战鼓又响了…我听见故人呼唤',
  ],
  arc: [
    '天雷赐我电光，谁敢犯境！',
    '云层里藏着苍穹的回响',
    '电弧照亮了整条海岸线',
  ],
  mutant: [
    '菌丝连成一片，大地在脉动',
    '把这片麦田也变成荧光森林吧',
    '凡人举着火把冲过来了！',
    '孢子无惧饥荒与寒风',
  ],
  frostborn: [
    '暴雪越猛，我们的长矛越快！',
    '海面结冰了，全军踏冰出征！',
    '火山太烫了，雪甲快融化了…',
  ],
  cyborg: [
    '天工核心在线，城防自动校准',
    '无需粮草，全员列阵推进！',
    '检测到损毁建筑，启动自修协议',
  ],
  zealot: [
    '神辉降世，随我高举战旗！',
    '以此战功，献给苍穹之上的神明',
    '诸族当归一统，不得割据！',
  ],
};

export const STATE_LINES: Partial<Record<CitizenState, string[]>> = {
  forage: ['谷穗沉甸甸，快扛回粮仓！', '多囤两袋粮，冬天就不怕了', '开垦新田，养活更多族人'],
  build: ['垒石架木，把城墙筑高！', '新民居落成，村落越来越旺', '建座哨塔守住边境要道'],
  pray: ['祈求神明赐下风调雨顺', '点燃圣火，愿先祖庇佑此方', '苍穹之上，似有目光垂落'],
  trade: ['满载货箱，去盟邦换粮换铁！', '商路畅通，两族共享富足', '和平贸易比刀兵强百倍'],
  warm: ['太冷了，快围着篝火烤烤手', '添柴！别让火堆在雪夜熄了'],
  fight: ['举起战旗！杀过边境线！', '弓箭掩护！夺下前面那座城！', '为了部落荣耀，绝不后退！'],
  flee: ['敌军太猛，快往主城撤退！', '快跑！火势/毒雾漫过来了！', '城破了，先保住火种！'],
  riot: ['粮仓都见底了，还征重税！', '揭竿而起！推翻暴政另立新邦！', '人挤人没活路，我们造反了！'],
  mourn: ['🕯 愿战死的弟兄安息于此…', '🕯 刻下姓名，来世再护家园', '🕯 战争太惨烈，铭记这笔血债'],
  celebrate: ['🎉 凯旋大胜！举杯欢呼！', '🎉 盛世降临，万民同庆！', '🎉 盟约永固，礼花漫天！'],
};

export const TECH_LINES: Record<TechStage, string[]> = {
  0: ['磨尖石斧，先熬过这季寒冬', '木栅栏太脆，得找更硬的矿石'],
  1: ['铁剑配盾牌，战力翻了一倍！', '铁犁深耕，今年粮食大丰收'],
  2: ['蒸汽机轰鸣，铁甲战车启程！', '黑金滚滚，工坊日夜不息'],
  3: ['天工尖塔直入云霄！', '我们已能俯瞰整片星海苍穹'],
};

export function pickCitizenLine(
  mutation: MutationType,
  state?: CitizenState,
  opts?: { starving?: boolean; infected?: boolean; heroName?: string; tech?: TechStage },
): string {
  if (opts?.infected) {
    return pick(['咳咳…胸口发绿发烫！', '瘟疫散开了，别靠近我！', '求神明降下治愈圣光！']);
  }
  if (opts?.starving) {
    return pick(['三天没米下锅了…', '粮仓见底，孩子快撑不住了', '降一场甘霖吧，庄稼全枯了！']);
  }
  if (opts?.heroName && Math.random() < 0.45) {
    return pick([
      `我乃${opts.heroName}，全军随我列阵！`,
      `${opts.heroName}在此，休想踏过半步！`,
      `有我${opts.heroName}镇守，必保万民安康！`,
    ]);
  }
  if (state && STATE_LINES[state] && (state === 'mourn' || state === 'celebrate' || state === 'fight' || state === 'riot' || Math.random() < 0.58)) {
    return pick(STATE_LINES[state]!);
  }
  if (mutation === 'primitive' && opts?.tech !== undefined && opts.tech >= 1 && Math.random() < 0.4) {
    return pick(TECH_LINES[opts.tech]);
  }
  return pick(CITIZEN_LINES[mutation]);
}

export function pickContextLine(
  context:
    | 'seed_life'
    | 'rain_grain'
    | 'heat_flame'
    | 'chill'
    | 'olive_pact'
    | 'forge_tech'
    | 'war_horn'
    | 'hero_bless'
    | 'bolt'
    | 'bridge'
    | 'quake'
    | 'tsunami'
    | 'plague'
    | 'phage'
    | 'mutagen'
    | 'necropolis'
    | 'cyber'
    | 'monolith'
    | 'rebel'
    | 'unify'
    | 'alliance'
    | 'mourn',
): string {
  switch (context) {
    case 'seed_life':
      return pick(['新生命降临大地！', '快搭起帐篷生起篝火！', '火种重燃，部落有救了！']);
    case 'rain_grain':
      return pick(['天降甘霖！枯田返青了！', '大雨浇灭山火，粮仓满啦！', '神明垂怜，不再挨饿！']);
    case 'heat_flame':
      return pick(['暖流涌来，坚冰融化了！', '炉火猛涨，快趁热锻铁！', '热浪滚滚，小心干燥起火！']);
    case 'chill':
      return pick(['霜风骤降，山火熄灭了！', '海面冻成坦途，快列阵！', '天地冰清，焦躁平息']);
    case 'olive_pact':
      return pick(['放下刀兵，两族缔结盟约！', '商队通好，共享丰年！', '同盟既立，共御强敌！']);
    case 'forge_tech':
      return pick(['铁炉开锻，步入新纪元！', '精钢利刃，城防焕然一新！', '工匠技艺大进！']);
    case 'war_horn':
      return pick(['号角长鸣！全军出征夺地！', '战旗猎猎，踏平敌营！', '此战必胜！']);
    case 'hero_bless':
      return pick(['圣辉加身！传奇领袖诞生！', '愿随英杰开创不世功业！', '金冠耀世，万军归心！']);
    case 'bolt':
      return pick(['天罚降临！震慑四方！', '雷光淬体，电弧觉醒！', '轰隆——大地都在颤抖！']);
    case 'bridge':
      return pick(['海底隆起新陆桥！', '天堑变通途，直通彼岸！', '移山填海的神迹！']);
    case 'quake':
      return pick(['地动山摇！大地裂开峡谷！', '山崩地裂，快撤离危房！', '裂谷深处露出闪亮矿脉！']);
    case 'tsunami':
      return pick(['巨浪滔天！快往高地逃生！', '海啸吞没滩涂，沧海桑田！', '潮水退去，岸边满是沃泥！']);
    case 'plague':
      return pick(['绿色毒雾漫过城邦！', '瘟疫爆发，速设隔离带！']);
    case 'phage':
      return pick(['圣愈之光驱散瘟疫！', '病痛尽消，全族获抗体！']);
    case 'mutagen':
      return pick(['荧光孢子在泥土里扎根！', '菌毯蔓延，大地变色了！']);
    case 'necropolis':
      return pick(['古碑泛起幽蓝冥火！', '先烈英魂应召归来！']);
    case 'cyber':
      return pick(['天工尖塔升起，机械纪元降临！', '义体战士整装列阵！']);
    case 'monolith':
      return pick(['万世奇观落成！万邦来朝！', '宏伟圣碑直指苍穹！']);
    case 'unify':
      return pick(['天下一统！恭贺大帝加冕！', '四海归一，盛世启幕！']);
    case 'alliance':
      return pick(['唇亡齿寒，诸族结盟共抗霸主！', '蓝金盟旗升起，同舟共济！']);
    case 'mourn':
      return pick(['🕯 默哀阵亡英灵，勿忘此役', '🕯 点起长明烛，告慰先烈']);
    case 'rebel':
      return pick(['黑红叛旗升起！不服暴政！', '裂土独立！推翻旧主！', '苍穹之上并非神明，击碎天幕！']);
  }
}

export const ENDINGS: Record<EndingType, EndingConfig> = {
  eternal_empire: {
    id: 'eternal_empire',
    title: '结局：永耀大一统帝国',
    tag: '秩序盛世 · 帝国',
    desc: '历经征伐、哀悼与治世，唯一皇朝平定四海、筑起万世奇观，史书称此世为黄金永耀纪。',
    hint: '一族统一全图，保持稳固与繁荣并建起奇观/迈过终局。',
    color: '#facc15',
  },
  golden_federation: {
    id: 'golden_federation',
    title: '结局：诸族黄金联邦',
    tag: '和平外交 · 联邦',
    desc: '多方部落以盟约取代征伐，商船川流、万邦共荣，在你的温柔引导下谱写出无血盛世。',
    hint: '保持 ≥2 族同盟和平共处、低民怨并迈入终局盛世。',
    color: '#4ade80',
  },
  star_voyage: {
    id: 'star_voyage',
    title: '结局：星海启航纪元',
    tag: '和平升维 · 启航',
    desc: '文明从刀耕火种演进至蒸汽机械，最后造出星海方舟，带着对造物主的谢意驶向群星。',
    hint: '和平推进科技至机械时代并建造奇观，不引发破壁敌意。',
    color: '#38bdf8',
  },
  crusade_ashes: {
    id: 'crusade_ashes',
    title: '结局：战国永燃霸权',
    tag: '铁血争霸 · 战乱',
    desc: '连绵战火烧遍每一寸土地，墓碑比麦穗更多，最终只剩钢铁意志与永不熄灭的烽烟。',
    hint: '持续高分裂与连年战争，以极端铁血路线贯穿纪元。',
    color: '#ef4444',
  },
  rebel_shatter: {
    id: 'rebel_shatter',
    title: '结局：王朝裂土崩盘',
    tag: '盛极而衰 · 叛乱',
    desc: '曾经一统天下的庞大帝国因人口过载与民怨沸腾四分五裂，黑红叛旗插满旧都城头。',
    hint: '大一统后纵容民怨/饥荒引爆叛军起义，且帝国在叛乱中瓦解。',
    color: '#fb7185',
  },
  cyber_singularity: {
    id: 'cyber_singularity',
    title: '结局：天工机械飞升',
    tag: '科技路线 · 奇点',
    desc: '蒸汽与齿轮最终化为纯洁天工网络，机械尖塔相连成星图，血肉文明完成了机械飞升。',
    hint: '普及机械义体（≥30%）并建起 2 座天工尖塔迈过终局。',
    color: '#22d3ee',
  },
  spore_bloom: {
    id: 'spore_bloom',
    title: '结局：荧光菌毯纪元',
    tag: '生态异变 · 菌世',
    desc: '紫色菌毯温柔覆满大陆与海峡，万物融入同一个脉动的古老孢子意识网。',
    hint: '持续高辐射与孢子异种占优，让菌毯席卷世界。',
    color: '#c084fc',
  },
  ghost_takeover: {
    id: 'ghost_takeover',
    title: '结局：幽冥静谧国度',
    tag: '秘术异变 · 冥世',
    desc: '墓碑林立、冥火长明，战死的英灵接管了静谧的城邦，昼夜无声却再无饥寒与争端。',
    hint: '通过招魂祭坛/古礼使亡灵占比 ≥35% 并维持至终局。',
    color: '#67e8f9',
  },
  ice_age: {
    id: 'ice_age',
    title: '结局：永冬冰封琥珀',
    tag: '气候极变 · 冰纪',
    desc: '零下二十度的长冬锁住了所有海浪与麦穗，整座世界定格成一颗晶莹的冰封琥珀。',
    hint: '让世界长期维持极寒（≤ -18°C）进入永冬。',
    color: '#93c5fd',
  },
  heat_evaporation: {
    id: 'heat_evaporation',
    title: '结局：焦土炎夏纪',
    tag: '气候极变 · 灼世',
    desc: '无尽烈焰蒸干江海、烤焦良田，只余赤红岩浆与黑曜焦土诉说昔日繁华。',
    hint: '持续升温使世界长期超过 64°C。',
    color: '#f97316',
  },
  cataclysm_deluge: {
    id: 'cataclysm_deluge',
    title: '结局：沧海桑田沉陆',
    tag: '地形剧变 · 沉没',
    desc: '连番大地震与灭世海啸吞没了绝大部分陆地，文明化为沉没于碧波之下的失落传说。',
    hint: '多次触发地震与海啸，使陆地面积沉没至临界以下。',
    color: '#0ea5e9',
  },
  extinction: {
    id: 'extinction',
    title: '结局：世界死寂',
    tag: '灭绝危机 · 归零',
    desc: '饥荒、瘟疫与烈火带走了最后一位先民，荒城空无一人，只余风声掠过熄灭的篝火。',
    hint: '全世无人存活且 6.5 秒内未用[播撒生灵]续火种。',
    color: '#94a3b8',
  },
  master: {
    id: 'master',
    title: '结局：镇压破壁 · 铁腕神明',
    tag: '隐藏觉醒 · 镇压',
    desc: '高压与觉醒催生了反叛飞碟，但你以神之抹除铁腕镇压苍穹，令世界重归绝对敬畏。',
    hint: '触发高危破壁反噬终局，并压制反叛核心至 100%。',
    color: '#f472b6',
  },
  caged: {
    id: 'caged',
    title: '结局：弑神破壁 · 众神黄昏',
    tag: '隐藏觉醒 · 逆转',
    desc: '觉醒的文明击碎玻璃天穹，挣脱造物主的指尖，踏入了属于凡人的未知星宇。',
    hint: '触发破壁反噬终局，且天穹稳固度归零。',
    color: '#fb7185',
  },
};

export const ENDING_LIST: EndingConfig[] = Object.values(ENDINGS);
