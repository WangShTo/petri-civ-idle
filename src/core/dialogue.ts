import { BIOMES } from './biomes';
import type { BiomeId, CitizenState, EndingConfig, EndingType, MutationType, TechStage } from './types';

function pick(list: string[]): string {
  return list[Math.floor(Math.random() * list.length)];
}

export const CITIZEN_LINES: Record<MutationType, string[]> = {
  primitive: ['🌾耕种', '🏘筑屋', '🔥添柴', '👀远眺'],
  oil_worker: ['⚒铸剑', '⚙蒸汽!', '🛢炼油', '🛡修城'],
  ghost: ['👻巡疆', '🕯故土', '🌊渡海'],
  arc: ['⚡雷淬', '🌩电涌'],
  mutant: ['🍄菌脉', '🌿铺毯', '⚠避火'],
  frostborn: ['❄霜矛', '🧊踏冰', '🔥怕热'],
  cyborg: ['🤖校准', '🔧自修', '⚡列阵'],
  zealot: ['👑圣战', '⚔一统'],
};

export const STATE_LINES: Partial<Record<CitizenState, string[]>> = {
  forage: ['🌾丰收', '🧺屯粮'],
  build: ['🔨筑城', '🧱建塔'],
  pray: ['✨祈愿', '🙏敬神'],
  trade: ['⛵通商', '📦换粮'],
  warm: ['🔥烤火', '❄好冷'],
  fight: ['⚔冲锋!', '🏹放箭!', '🛡迎战!'],
  flee: ['💨撤退!', '🔥快跑!'],
  riot: ['🚩造反!', '💢抗税!'],
  mourn: ['🕯哀悼', '🪦安息'],
  celebrate: ['🎉凯旋!', '✨盛世!'],
};

export const TECH_LINES: Record<TechStage, string[]> = {
  4: ['雷达有回波，天空背后还有人。', '轨道电梯下一班即将出发。'],
  0: ['🪨磨石', '🪵筑栅'],
  1: ['⚔铁剑', '⚒铁犁'],
  2: ['⚙蒸汽!', '🚂轰鸣'],
  3: ['🛸星图', '🗼天工'],
};

export function pickCitizenLine(
  mutation: MutationType,
  state?: CitizenState,
  opts?: { starving?: boolean; infected?: boolean; heroName?: string; tech?: TechStage; biome?: BiomeId },
): string {
  if (opts?.infected) return pick(['☣染疫!', '🤢求愈!']);
  if (opts?.starving) return pick(['🥣缺粮!', '🌾求雨!']);
  if (opts?.heroName && Math.random() < 0.45) {
    return pick([`👑${opts.heroName}!`, `⚔随我杀!`]);
  }
  if (state && STATE_LINES[state] && (state === 'mourn' || state === 'celebrate' || state === 'fight' || state === 'riot' || Math.random() < 0.5)) {
    return pick(STATE_LINES[state]!);
  }
  if (opts?.biome && mutation === 'primitive' && Math.random() < 0.72) {
    return pick(BIOMES[opts.biome].thoughts);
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
      return pick(['✨新生!', '🔥燃火!']);
    case 'rain_grain':
      return pick(['🌧甘霖!', '🌾返青!']);
    case 'heat_flame':
      return pick(['🔥炉旺!', '☀升温!']);
    case 'chill':
      return pick(['❄霜降!', '🧊降温!']);
    case 'olive_pact':
      return pick(['🕊结盟!', '🤝停战!']);
    case 'forge_tech':
      return pick(['⚒铸铁!', '⚙跃迁!']);
    case 'war_horn':
      return pick(['📯出征!', '⚔夺地!']);
    case 'hero_bless':
      return pick(['👑英杰!', '✨金冠!']);
    case 'bolt':
      return pick(['⚡天罚!', '🌩雷鸣!']);
    case 'bridge':
      return pick(['⛰造陆!', '🌉通途!']);
    case 'quake':
      return pick(['🌋地震!', '⛏矿脉!']);
    case 'tsunami':
      return pick(['🌊海啸!', '💨撤高地!']);
    case 'plague':
      return pick(['☣疫雾!', '⚠隔离!']);
    case 'phage':
      return pick(['💚痊愈!', '💉免疫!']);
    case 'mutagen':
      return pick(['🍄孢子!', '🌿异变!']);
    case 'necropolis':
      return pick(['👻招魂!', '🕯冥火!']);
    case 'cyber':
      return pick(['🤖机芯!', '🗼天工!']);
    case 'monolith':
      return pick(['🏛奇观!', '👑朝拜!']);
    case 'unify':
      return pick(['👑一统!', '🎉加冕!']);
    case 'alliance':
      return pick(['🕊合纵!', '🤝同盟!']);
    case 'mourn':
      return pick(['🕯默哀', '🪦铭记']);
    case 'rebel':
      return pick(['🚩起义!', '⚔裂土!']);
  }
}

export const ENDINGS: Record<EndingType, EndingConfig> = {
  nuclear_winter: { id: 'nuclear_winter', title: '结局：核冬废土', tag: '黑金都市', desc: '反应炉过载，黑尘切断电网。幸存者离开摩天城，在暗下来的道路上寻找新的家园。', hint: '在反应炉危机中选择继续增载。', color: '#fb923c' },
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
