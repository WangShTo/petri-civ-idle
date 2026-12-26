import { BIOMES, getFactionBiomeStats } from './biomes';
import { ERAS, LAWS, MAP_BY_ID, TECH_STAGE_NAMES } from './config';
import type { DishTerrain } from './terrain';
import type {
  CitizenRole,
  DiplomacyState,
  DishEventId,
  DishSlotState,
  EndingType,
  EraGoal,
  EraIndex,
  FactionId,
  LawId,
  MapId,
  RunMilestone,
  SeasonType,
  TechStage,
  ToastTone,
} from './types';

export function getFactionName(mapId: MapId, fac: FactionId): string {
  const cfg = MAP_BY_ID[mapId];
  return cfg.factions.find((f) => f.id === fac)?.name ?? fac;
}

export function relationKey(a: FactionId, b: FactionId): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function getRelation(d: DishSlotState, a: FactionId, b: FactionId): DiplomacyState {
  if (a === b) return 'allied';
  return d.relations[relationKey(a, b)] ?? 'neutral';
}

export function setRelation(d: DishSlotState, a: FactionId, b: FactionId, state: DiplomacyState): void {
  if (a === b) return;
  d.relations[relationKey(a, b)] = state;
}

export function getAlliesOf(d: DishSlotState, fac: FactionId, active: FactionId[]): FactionId[] {
  return active.filter((other) => other !== fac && d.factionAlive[other] && getRelation(d, fac, other) === 'allied');
}

export function countAlliances(d: DishSlotState, active: FactionId[]): number {
  let count = 0;
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      if (d.factionAlive[a] && d.factionAlive[b] && getRelation(d, a, b) === 'allied') count += 1;
    }
  }
  return count;
}

export function getTotalFood(d: DishSlotState): number {
  let sum = 0;
  for (const fac of Object.keys(d.factionFood) as FactionId[]) {
    if (d.factionAlive[fac]) sum += Math.max(0, d.factionFood[fac]);
  }
  return Math.round(sum);
}

/**
 * Land & settlement carrying capacity per faction:
 * Exceeding capacity drives real overpopulation tension, food shortage, border conquest or rebellion!
 */
export function getFactionCapacity(d: DishSlotState, fac: FactionId, hasExpansionLaw: boolean, fertLv: number): number {
  const huts = d.buildings.filter((b) => b.faction === fac && b.type === 'hut').length;
  const farms = d.buildings.filter((b) => b.faction === fac && b.type === 'farm').length;
  const territories = (Object.values(d.factionTerritory) as FactionId[]).filter((owner) => owner === fac).length;
  const bio = getFactionBiomeStats(d, fac);
  const base = (6 + huts * 3 + farms * 2 + territories * 4 + fertLv * 2) * (0.75 + bio.foodMult * 0.25);
  return Math.round(base * (hasExpansionLaw ? 1.4 : 1));
}

export function getHighestTech(d: DishSlotState, active: FactionId[]): TechStage {
  let best: TechStage = 0;
  for (const f of active) {
    if (d.factionAlive[f] && d.factionTech[f] > best) best = d.factionTech[f];
  }
  return best;
}

export function pushChronicleEntry(d: DishSlotState, text: string, tone: ToastTone = 'info', milestone?: RunMilestone): void {
  d.chronicle = text;
  const last = d.chronicleLog[0];
  if (last && last.text === text && last.year === d.year) return;
  d.chronicleLog.unshift({
    year: d.year,
    season: d.season,
    text,
    tone,
  });
  if (d.chronicleLog.length > 16) d.chronicleLog.pop();
  if (milestone) {
    // Keep one recent example of each kind per involved faction group.
    const previous = d.milestones.findIndex((entry) => entry.kind === milestone.kind &&
      entry.factions.length === milestone.factions.length && entry.factions.every((id) => milestone.factions.includes(id)));
    if (previous >= 0) d.milestones.splice(previous, 1);
    d.milestones.push(milestone);
    if (d.milestones.length > 24) d.milestones.shift();
  }
}

export function getRunMilestones(d: DishSlotState): RunMilestone[] {
  const followed = d.followedFaction;
  const recent = [...d.milestones].reverse();
  const relevant = followed ? recent.filter((entry) => entry.factions.includes(followed)) : [];
  const selected = new Map<RunMilestone['kind'], RunMilestone>();
  for (const entry of [...relevant, ...recent]) {
    if (!selected.has(entry.kind)) selected.set(entry.kind, entry);
    if (selected.size === 3) break;
  }
  return d.milestones.filter((entry) => selected.get(entry.kind) === entry);
}

export function createEraGoals(era: EraIndex): EraGoal[] {
  if (era === 0) {
    return [
      { id: 'e0_pop', label: '全世人口达到 14 人', current: 0, target: 14, done: false, rewardFaith: 18, rewardEntropy: 55 },
      { id: 'e0_farm', label: '建成 3 座农田 或 任一族跨入铁器时代', current: 0, target: 3, done: false, rewardFaith: 18, rewardEntropy: 55 },
    ];
  }
  if (era === 1) {
    return [
      { id: 'e1_diplo', label: '缔结 1 次部落同盟 或 打赢/挺过 1 场灾战', current: 0, target: 1, done: false, rewardFaith: 26, rewardEntropy: 150 },
      { id: 'e1_tech', label: '迈入【蒸汽黑金】或 诞生传奇英雄', current: 0, target: 1, done: false, rewardFaith: 28, rewardEntropy: 165 },
    ];
  }
  if (era === 2) {
    return [
      { id: 'e2_wonder', label: '建成 2 座奇观/尖塔 或 一统整座世界', current: 0, target: 2, done: false, rewardFaith: 34, rewardEntropy: 360 },
      { id: 'e2_evo', label: '科技达机械纪元 或 触发 3 次神力联动', current: 0, target: 3, done: false, rewardFaith: 36, rewardEntropy: 420 },
    ];
  }
  return [
    { id: 'e3_climax', label: '完成终局大考（和平盛世加冕 或 破壁压制）', current: 0, target: 100, done: false, rewardFaith: 45, rewardEntropy: 0 },
    { id: 'e3_wonder', label: '维持世界稳固度 ≥ 60% 或 击落 2 架叛乱飞碟', current: 0, target: 2, done: false, rewardFaith: 35, rewardEntropy: 0 },
  ];
}

export function evaluateEraGoals(
  d: DishSlotState,
  ter: DishTerrain,
  combosAndAlliances: number,
): EraGoal[] {
  const newlyCompleted: EraGoal[] = [];
  const farms = d.buildings.filter((b) => b.type === 'farm').length;
  const legends = d.citizens.filter((c) => Boolean(c.legendName)).length;
  const highBlds = d.buildings.filter(
    (b) => b.type === 'cyber_spire' || b.type === 'monolith' || b.type === 'spore_hive',
  ).length;
  const bestTech = getHighestTech(d, ter.activeFactions);
  const alliances = countAlliances(d, ter.activeFactions);

  for (const g of d.eraGoals) {
    if (g.done) continue;
    switch (g.id) {
      case 'e0_pop':
        g.current = Math.min(g.target, d.citizens.length);
        break;
      case 'e0_farm':
        g.current = bestTech >= 1 ? g.target : Math.min(g.target, farms);
        break;
      case 'e1_diplo':
        g.current = Math.min(g.target, alliances + d.disastersSurvived);
        break;
      case 'e1_tech':
        g.current = Math.min(g.target, legends + (bestTech >= 2 ? 1 : 0));
        break;
      case 'e2_wonder':
        g.current = d.unifiedBy ? g.target : Math.min(g.target, highBlds);
        break;
      case 'e2_evo':
        g.current = bestTech >= 3 ? g.target : Math.min(g.target, combosAndAlliances);
        break;
      case 'e3_climax':
        g.current = d.rebellion.active
          ? Math.min(100, Math.round(d.rebellion.progress * 100))
          : Math.min(100, Math.round((d.entropy / ERAS[3].entropyGoal) * 100));
        break;
      case 'e3_wonder':
        g.current = d.rebellion.active
          ? Math.min(2, d.rebellion.defeatedUfos)
          : d.dishIntegrity >= 60 && highBlds >= 1
            ? 2
            : highBlds;
        break;
    }
    if (g.current >= g.target) {
      g.done = true;
      newlyCompleted.push(g);
    }
  }
  return newlyCompleted;
}

/**
 * 动态情境法则筛选器：
 * 绝不从总池盲抽！强制按【1张地图专属 + 1张当下局势应对 + 1张文明路线】定向挑选 3 张。
 */
export function selectContextualLaws(
  d: DishSlotState,
  ter: DishTerrain,
  activeLaws: LawId[],
): LawId[] {
  const pool = LAWS.filter((l) => !activeLaws.includes(l.id));
  if (pool.length <= 3) return pool.map((l) => l.id);

  const picked: LawId[] = [];
  const pushIfValid = (id?: LawId): boolean => {
    if (!id || picked.includes(id) || activeLaws.includes(id)) return false;
    picked.push(id);
    return true;
  };

  // Slot 1: Map-specific decree matching current mapId!
  const mapLaw = pool.find((l) => l.category === 'map' && l.mapOnly === d.mapId);
  if (mapLaw) {
    pushIfValid(mapLaw.id);
  } else {
    // Fallback to climate/terrain fit if already enacted this map's unique law
    if (d.temperature <= 5) pushIfValid('glacier_ice_granary');
    else if (d.temperature >= 34) pushIfValid('volcanic_obsidian_forge');
    else if (d.radiation >= 20) pushIfValid('fungal_symbiosis_pact');
  }

  // Slot 2: Live crisis / situation response decree!
  if (d.unifiedBy) {
    // Post-unification empire choice!
    pushIfValid(d.unrest >= 45 ? 'crisis_federal_autonomy' : 'crisis_imperial_centralize');
  } else if (d.famineActive || getTotalFood(d) <= 28) {
    pushIfValid('crisis_open_granaries');
  } else if (d.plagueActive || d.citizens.some((c) => c.infected > 0)) {
    pushIfValid('crisis_quarantine_edict');
  } else if (d.fires.length > 0 || d.floodTimer > 0) {
    pushIfValid('crisis_firebreak_guild');
  } else if (d.activeWar) {
    pushIfValid(Math.random() < 0.55 ? 'crisis_war_conscription' : 'crisis_peace_charter');
  } else if (d.overcrowded) {
    pushIfValid('crisis_colonial_expansion');
  } else {
    const crisisPool = pool.filter((l) => l.category === 'crisis' && !picked.includes(l.id));
    if (crisisPool.length > 0) {
      pushIfValid(crisisPool[Math.floor(Math.random() * crisisPool.length)].id);
    }
  }

  // Slot 3: Civilization route decree tailored to tech/diplomacy/species!
  const bestTech = getHighestTech(d, ter.activeFactions);
  const routeCandidates: LawId[] = [];
  if (bestTech <= 1) routeCandidates.push('route_steam_revolution', 'route_golden_trade', 'route_iron_hegemony', 'route_hero_epic');
  else if (bestTech === 2) routeCandidates.push('route_mech_ascension', 'route_aurora_festival', 'route_hero_epic', 'route_beyond_sky');
  else routeCandidates.push('route_aurora_festival', 'route_mech_ascension', 'route_beyond_sky', 'route_golden_trade');

  if (d.buildings.some((b) => b.type === 'tomb')) routeCandidates.unshift('route_soul_rites');
  if (d.radiation >= 18) routeCandidates.unshift('route_spore_covenant');

  for (const rid of routeCandidates) {
    if (picked.length >= 3) break;
    if (Math.random() < 0.65 || picked.length < 2) pushIfValid(rid);
  }

  // Fill any remaining slot cleanly from available pool (excluding mismatched mapOnly laws)
  const fallback = pool.filter((l) => !picked.includes(l.id) && (!l.mapOnly || l.mapOnly === d.mapId));
  while (picked.length < 3 && fallback.length > 0) {
    const idx = Math.floor(Math.random() * fallback.length);
    picked.push(fallback.splice(idx, 1)[0].id);
  }
  return picked.slice(0, 3);
}

/**
 * 顶部 2 行「实时局势简报」的第 2 行：一眼看懂当前世界正在发生什么！
 */
export function computeLiveStatus(d: DishSlotState, ter: DishTerrain): string {
  const m = d.mapId;
  if (d.extinctionTimer > 0) {
    const left = Math.max(0, 6.5 - d.extinctionTimer).toFixed(1);
    return `☠ 灭绝 ${left}s · 速播生灵`;
  }
  if (d.rebellion.active) {
    return `🚨 破壁压制 ${Math.round(d.rebellion.progress * 100)}%`;
  }
  if (d.tsunamis.length > 0) return '🌊 海啸袭岸';
  if (d.iceStraitTimer > 0) return `🧊 海峡冰封 ${Math.ceil(d.iceStraitTimer)}s`;

  const alerts: string[] = [];
  const infectedCount = d.citizens.filter((c) => c.infected > 0).length;
  if (d.fires.length > 0) alerts.push(`🔥山火×${d.fires.length}`);
  if (infectedCount > 0) alerts.push(`☣瘟疫×${infectedCount}`);
  if (d.famineActive) alerts.push('🌾饥荒');
  if (d.activeWar) {
    alerts.push(`⚔${getFactionName(m, d.activeWar.attacker)}攻${getFactionName(m, d.activeWar.defender)}`);
  }
  if (d.rebelFaction) alerts.push(`🚩叛军起义`);
  else if (d.riotActive) alerts.push('💢暴动');
  if (d.overcrowded && alerts.length < 2) alerts.push('🏘爆满');

  if (alerts.length > 0) return alerts.slice(0, 2).join(' · ');
  if (d.mourningTimer > 0) return '🕯 围碑哀悼';
  if (d.celebrationTimer > 0) return '🎉 举邦欢庆';

  const bestTech = getHighestTech(d, ter.activeFactions);
  const techTag = TECH_STAGE_NAMES[bestTech];
  if (d.unifiedBy) {
    const bio = BIOMES[d.factionBiomes[d.unifiedBy] ?? 'plain'];
    return `👑 ${bio.icon}${getFactionName(m, d.unifiedBy)}一统 · ${techTag}`;
  }
  const alliances = countAlliances(d, ter.activeFactions);
  if (alliances > 0) return `🕊 ${alliances}组同盟 · ${techTag}`;
  return `🌍 多群系演化 · ${techTag}`;
}

/**
 * 中期养成路线指引：清晰展示当前文明最接近的终局走向！
 */
export function getCivRouteSummary(d: DishSlotState, ter: DishTerrain): { routeName: string; detail: string; color: string } {
  const living = ter.activeFactions.filter((f) => d.factionAlive[f]);
  const total = Math.max(1, d.citizens.length);
  const ghosts = d.citizens.filter((c) => c.mutation === 'ghost').length;
  const mutants = d.citizens.filter((c) => c.mutation === 'mutant').length;
  const cyborgs = d.citizens.filter((c) => c.mutation === 'cyborg').length;
  const bestTech = getHighestTech(d, ter.activeFactions);
  const alliances = countAlliances(d, ter.activeFactions);
  const wonders = d.buildings.filter((b) => b.type === 'monolith' || b.type === 'cyber_spire').length;

  if (d.rebellion.active || d.storyFlags.includes('sky_awoken') || d.glassCracks >= 3) {
    return { routeName: '高危：破壁觉醒线', detail: '民怨与觉醒将引爆破壁大战（镇压/逆转）', color: '#f43f5e' };
  }
  if (d.unifiedBy) {
    return {
      routeName: d.rebelFaction ? '王朝内战危机' : '永耀大一统帝国线',
      detail: d.rebelFaction
        ? '叛军裂土起义！镇压可中兴，败亡则裂土崩盘'
        : `${getFactionName(d.mapId, d.unifiedBy)}已统一，稳民怨建奇观即可加冕盛世`,
      color: d.rebelFaction ? '#fb7185' : '#facc15',
    };
  }
  if (alliances >= 1 && d.unrest <= 38 && !d.activeWar) {
    return {
      routeName: bestTech >= 3 ? '星海启航和平线' : '诸族黄金联邦线',
      detail: `同盟 ${alliances} 组 · 奇观 ${wonders} 座 · 保持低民怨直达和平终局`,
      color: bestTech >= 3 ? '#38bdf8' : '#4ade80',
    };
  }
  if (d.radiation >= 45 || mutants / total >= 0.28) {
    return { routeName: '荧光菌毯共生线', detail: `辐射 ${Math.round(d.radiation)}% · 孢子占比 ${Math.round((mutants / total) * 100)}%`, color: '#c084fc' };
  }
  if (d.temperature <= -10) {
    return { routeName: '永冬冰封琥珀线', detail: `气温 ${Math.round(d.temperature)}°C / -18°C 冰封界限`, color: '#93c5fd' };
  }
  if (cyborgs >= 3 && bestTech >= 3) {
    return { routeName: '天工机械飞升线', detail: `机械义体 ${cyborgs} 人 · 建 2 座天工尖塔即可飞升`, color: '#22d3ee' };
  }
  if (ghosts / total >= 0.25) {
    return { routeName: '幽冥静谧国度线', detail: `亡灵占比 ${Math.round((ghosts / total) * 100)}%/35% · 冥火接管`, color: '#67e8f9' };
  }
  const eraCfg = ERAS[d.era];
  return {
    routeName: `纪元演进 · ${TECH_STAGE_NAMES[bestTech]}`,
    detail: `推进【${eraCfg.name}】◈${Math.floor(d.entropy)}/${eraCfg.entropyGoal}（和战皆有结局）`,
    color: '#fde047',
  };
}

/**
 * 依据当前世界实况，优先触发最贴切的危机或奇遇事件！
 */
export function pickCrisisEventIfUrgent(
  d: DishSlotState,
  ter: DishTerrain,
): { eventId: DishEventId; primary: FactionId; secondary: FactionId; titleHint: string } | null {
  const living = ter.activeFactions.filter((f) => d.factionAlive[f]);
  if (living.length === 0) return null;
  const otherOf = (f: FactionId): FactionId => living.find((x) => x !== f) ?? ter.activeFactions.find((x) => x !== f) ?? f;

  if (d.fires.length >= 2) {
    const f = ter.factionAt(d.fires[0].x, d.fires[0].y);
    return { eventId: 'crisis_wildfire_panic', primary: f, secondary: otherOf(f), titleHint: `${getFactionName(d.mapId, f)}山火逼城` };
  }
  const infectedCit = d.citizens.find((c) => c.infected > 0);
  if (infectedCit && d.citizens.filter((c) => c.infected > 0).length >= 2) {
    return {
      eventId: 'crisis_plague_outbreak',
      primary: infectedCit.faction,
      secondary: otherOf(infectedCit.faction),
      titleHint: `${getFactionName(d.mapId, infectedCit.faction)}爆发绿斑瘟疫`,
    };
  }
  const starvingFac = living.find((f) => d.factionFood[f] <= 8);
  if (starvingFac) {
    return {
      eventId: 'crisis_famine_raid',
      primary: starvingFac,
      secondary: otherOf(starvingFac),
      titleHint: `${getFactionName(d.mapId, starvingFac)}断粮欲抢仓`,
    };
  }
  if (d.rebelFaction && d.unifiedBy && !d.seenEvents.includes('crisis_rebel_secession')) {
    return {
      eventId: 'crisis_rebel_secession',
      primary: d.unifiedBy,
      secondary: d.rebelFaction,
      titleHint: `${getFactionName(d.mapId, d.rebelFaction)}叛军裂土称王`,
    };
  }
  if (d.activeWar) {
    return {
      eventId: 'crisis_border_war',
      primary: d.activeWar.attacker,
      secondary: d.activeWar.defender,
      titleHint: `${getFactionName(d.mapId, d.activeWar.attacker)}决战${getFactionName(d.mapId, d.activeWar.defender)}`,
    };
  }
  if (d.overcrowded && !d.seenEvents.includes('crisis_overpopulation')) {
    const f = living[0];
    return {
      eventId: 'crisis_overpopulation',
      primary: f,
      secondary: otherOf(f),
      titleHint: `${getFactionName(d.mapId, f)}人满为患争土地`,
    };
  }
  if (d.riotActive || d.unrest >= 72) {
    const f = living[0];
    return { eventId: 'crisis_civil_riot', primary: f, secondary: otherOf(f), titleHint: `${getFactionName(d.mapId, f)}爆发火把暴乱` };
  }
  const hero = d.citizens.find((c) => Boolean(c.legendName));
  if (hero && !d.seenEvents.includes('crisis_hero_coronation')) {
    return {
      eventId: 'crisis_hero_coronation',
      primary: hero.faction,
      secondary: otherOf(hero.faction),
      titleHint: `${getFactionName(d.mapId, hero.faction)}传奇英雄崛起`,
    };
  }
  return null;
}

const LEGEND_SYLLABLES = ['阿炎', '铁岩', '青穗', '霜牙', '赤羽', '墨工', '星眸', '石斧', '沧澜', '烬火', '玄甲', '白鸦'];

export function rollLegendIdentity(role: CitizenRole, kills: number, immune: boolean): { name: string; title: string; deed: string } {
  const name = LEGEND_SYLLABLES[Math.floor(Math.random() * LEGEND_SYLLABLES.length)];
  if (kills >= 2 || role === 'soldier') {
    return { name, title: '冠军侯', deed: `沙场斩敌 ${Math.max(2, kills)} 人，旗指所向披靡` };
  }
  if (immune) {
    return { name, title: '济世圣医', deed: '劫后重生获抗体，带领族人走出瘟疫阴霾' };
  }
  if (role === 'farmer' || role === 'builder') {
    return { name, title: '垦荒先驱', deed: '开垦良田筑起高城，救全族于饥荒严冬' };
  }
  return { name, title: '大先知', deed: '以智慧引领部落跨越时代动荡' };
}

export function calculateRunLabPoints(d: DishSlotState, ending: EndingType): number {
  const survival = Math.min(24, Math.floor(d.year * 1.4));
  const eraPts = d.era * 10;
  const disasterPts = Math.min(25, d.disastersSurvived * 5);
  const popPts = Math.min(10, Math.floor(d.peakPopulation / 3));
  const clearBonus = ending !== 'extinction' && ending !== 'caged' && ending !== 'rebel_shatter' ? 18 : 6;
  return Math.max(8, 6 + survival + eraPts + disasterPts + popPts + clearBonus);
}

export function seasonIcon(s: SeasonType): string {
  switch (s) {
    case 'spring':
      return '🌸';
    case 'summer':
      return '☀';
    case 'autumn':
      return '🍁';
    case 'winter':
      return '❄';
    case 'anomaly':
      return '🌀';
  }
}
