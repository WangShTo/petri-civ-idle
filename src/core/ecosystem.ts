import { ERAS, MAP_BY_ID } from './config';
import type { DishTerrain } from './terrain';
import type {
  CitizenRole,
  DishEventId,
  DishSlotState,
  EndingType,
  EraGoal,
  EraIndex,
  FactionId,
  MapId,
  SeasonType,
  ToastTone,
} from './types';

export function getFactionName(mapId: MapId, fac: FactionId): string {
  const cfg = MAP_BY_ID[mapId];
  return cfg.factions.find((f) => f.id === fac)?.name ?? fac;
}

export function getTotalFood(d: DishSlotState): number {
  let sum = 0;
  for (const fac of Object.keys(d.factionFood) as FactionId[]) {
    if (d.factionAlive[fac]) sum += Math.max(0, d.factionFood[fac]);
  }
  return Math.round(sum);
}

export function pushChronicleEntry(d: DishSlotState, text: string, tone: ToastTone = 'info'): void {
  d.chronicle = text;
  const last = d.chronicleLog[0];
  if (last && last.text === text && last.year === d.year) return;
  d.chronicleLog.unshift({
    year: d.year,
    season: d.season,
    text,
    tone,
  });
  if (d.chronicleLog.length > 14) d.chronicleLog.pop();
}

export function createEraGoals(era: EraIndex): EraGoal[] {
  if (era === 0) {
    return [
      { id: 'e0_pop', label: '全皿人口达到 14 人', current: 0, target: 14, done: false, rewardFaith: 18, rewardEntropy: 50 },
      { id: 'e0_farm', label: '总粮仓 ≥ 70 或建成 3 座农田', current: 0, target: 3, done: false, rewardFaith: 16, rewardEntropy: 45 },
    ];
  }
  if (era === 1) {
    return [
      { id: 'e1_survive', label: '挺过或化解 1 次天灾人祸', current: 0, target: 1, done: false, rewardFaith: 24, rewardEntropy: 140 },
      { id: 'e1_hero', label: '诞生 1 位传奇人物 或 开启多皿', current: 0, target: 1, done: false, rewardFaith: 26, rewardEntropy: 150 },
    ];
  }
  if (era === 2) {
    return [
      { id: 'e2_wonder', label: '建起 3 座高阶建筑(尖塔/方尖/菌巢/陨坑)', current: 0, target: 3, done: false, rewardFaith: 32, rewardEntropy: 360 },
      { id: 'e2_pop', label: '人口达 22 或促成 2 次联动/跨皿', current: 0, target: 2, done: false, rewardFaith: 34, rewardEntropy: 420 },
    ];
  }
  return [
    { id: 'e3_ufo', label: '擦除或击落 2 架叛乱飞碟', current: 0, target: 2, done: false, rewardFaith: 30, rewardEntropy: 0 },
    { id: 'e3_win', label: '将终局压制推进至 100%', current: 0, target: 100, done: false, rewardFaith: 40, rewardEntropy: 0 },
  ];
}

export function evaluateEraGoals(
  d: DishSlotState,
  dishCount: number,
  combosAndTransfers: number,
): EraGoal[] {
  const newlyCompleted: EraGoal[] = [];
  const totalFood = getTotalFood(d);
  const farms = d.buildings.filter((b) => b.type === 'farm').length;
  const legends = d.citizens.filter((c) => Boolean(c.legendName)).length;
  const highBlds = d.buildings.filter(
    (b) => b.type === 'cyber_spire' || b.type === 'monolith' || b.type === 'spore_hive' || b.type === 'crater',
  ).length;

  for (const g of d.eraGoals) {
    if (g.done) continue;
    switch (g.id) {
      case 'e0_pop':
        g.current = Math.min(g.target, d.citizens.length);
        break;
      case 'e0_farm':
        g.current = totalFood >= 70 ? g.target : Math.min(g.target, farms);
        break;
      case 'e1_survive':
        g.current = Math.min(g.target, d.disastersSurvived);
        break;
      case 'e1_hero':
        g.current = Math.min(g.target, legends + (dishCount >= 2 ? 1 : 0));
        break;
      case 'e2_wonder':
        g.current = Math.min(g.target, highBlds);
        break;
      case 'e2_pop':
        g.current = d.citizens.length >= 22 ? g.target : Math.min(g.target, combosAndTransfers);
        break;
      case 'e3_ufo':
        g.current = Math.min(g.target, d.rebellion.defeatedUfos);
        break;
      case 'e3_win':
        g.current = Math.min(g.target, Math.round(d.rebellion.progress * 100));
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
 * 计算当前培养皿最直观的一句话实时播报（用于顶部 2 行「当前时刻简报」的第 2 行）。
 */
export function computeLiveStatus(d: DishSlotState, ter: DishTerrain): string {
  const m = d.mapId;
  if (d.extinctionTimer > 0) {
    const left = Math.max(0, 6.5 - d.extinctionTimer).toFixed(1);
    return `☠ 灭绝倒计时 ${left}s！皿内已无活人，快点[火花]续火种！`;
  }
  if (d.rebellion.active) {
    return `🚨 破壁反击！点选[橡皮擦]划掉飞碟与炮台，压制 ${Math.round(d.rebellion.progress * 100)}%`;
  }

  const alerts: string[] = [];
  const infectedCount = d.citizens.filter((c) => c.infected > 0).length;
  if (d.fires.length > 0) {
    alerts.push(`🔥山火蔓延(${d.fires.length}处)`);
  }
  if (infectedCount > 0) {
    alerts.push(`☣瘟疫传染(${infectedCount}人染病)`);
  }
  if (d.famineActive) {
    const starvingFac = ter.activeFactions.find((f) => d.factionAlive[f] && d.factionFood[f] <= 4);
    alerts.push(starvingFac ? `🌾${getFactionName(m, starvingFac)}断粮饥荒` : '🌾全皿闹饥荒');
  }
  if (d.activeWar) {
    const a = getFactionName(m, d.activeWar.attacker);
    const b = getFactionName(m, d.activeWar.defender);
    alerts.push(`⚔${a}正攻打${b}`);
  }
  if (d.riotActive) {
    alerts.push('✊怒民举火暴动');
  }
  if (d.floodTimer > 0) {
    alerts.push('🌊暴雨内涝淹田');
  }

  if (alerts.length > 0) {
    return `⚠ 告急：${alerts.slice(0, 2).join('；')}！`;
  }

  // Peacetime living ecosystem summary
  const livingFacs = ter.activeFactions.filter((f) => d.factionAlive[f]);
  if (livingFacs.length === 1 && ter.activeFactions.length > 1) {
    return `👑 ${getFactionName(m, livingFacs[0])}已一统全皿，正扩建城邦迎接新时代。`;
  }

  const farming = d.citizens.filter((c) => c.state === 'forage').length;
  const building = d.citizens.filter((c) => c.state === 'build').length;
  const praying = d.citizens.filter((c) => c.state === 'pray').length;
  const warming = d.citizens.filter((c) => c.state === 'warm').length;
  const trading = d.citizens.filter((c) => c.state === 'trade').length + d.boats.length;
  const hero = d.citizens.find((c) => Boolean(c.legendName));

  if (hero && Math.random() < 0.2) {
    return `👑 ${getFactionName(m, hero.faction)}【${hero.legendTitle}·${hero.legendName}】正巡视领地。`;
  }

  const parts: string[] = [];
  if (warming >= 2) parts.push('天冷聚火取暖');
  else if (farming >= 2) parts.push('农夫忙着耕田屯粮');
  if (building >= 1) parts.push('工匠正自主盖房扩城');
  if (trading >= 1) parts.push('跨族商队往来贸易');
  else if (praying >= 2) parts.push('居民围图腾虔诚祈祷');

  const f0 = livingFacs[0] ? getFactionName(m, livingFacs[0]) : '幸存部落';
  if (parts.length === 0) {
    return `${f0}等 ${livingFacs.length} 族正在开荒发展，局势暂稳。`;
  }
  return `${f0}等族${parts.slice(0, 2).join('，')}。`;
}

/**
 * 中期养成目标指引：告诉玩家当前最接近哪条单局演化终点。
 */
export function getCivRouteSummary(d: DishSlotState, ter: DishTerrain): { routeName: string; detail: string; color: string } {
  const living = ter.activeFactions.filter((f) => d.factionAlive[f]);
  const total = Math.max(1, d.citizens.length);
  const ghosts = d.citizens.filter((c) => c.mutation === 'ghost').length;
  const mutants = d.citizens.filter((c) => c.mutation === 'mutant').length;
  const cyborgs = d.citizens.filter((c) => c.mutation === 'cyborg').length;
  const frost = d.citizens.filter((c) => c.mutation === 'frostborn').length;

  if (living.length === 1 && ter.activeFactions.length > 1) {
    return { routeName: '铁血一统霸权', detail: `${getFactionName(d.mapId, living[0])}吞并全皿，可直冲破壁终局`, color: '#fb923c' };
  }
  if (d.radiation >= 50 || mutants / total >= 0.3) {
    return { routeName: '菌毯共生进化', detail: `辐射 ${Math.round(d.radiation)}%/85% · 孢子占比 ${Math.round((mutants / total) * 100)}%`, color: '#c084fc' };
  }
  if (d.temperature <= -10 || frost / total >= 0.25) {
    return { routeName: '冰封琥珀路线', detail: `低温 ${Math.round(d.temperature)}°C/-22°C · 雪民占比 ${Math.round((frost / total) * 100)}%`, color: '#93c5fd' };
  }
  if (cyborgs >= 3) {
    return { routeName: '霓虹赛博奇点', detail: `义体 ${cyborgs} 人 · 建 2 座霓虹尖塔并通关终局`, color: '#38bdf8' };
  }
  if (ghosts / total >= 0.28) {
    return { routeName: '幽灵接管路线', detail: `幽灵占比 ${Math.round((ghosts / total) * 100)}%/35% · 无视饥荒瘟疫`, color: '#67e8f9' };
  }
  if (d.weather === 'aurora' && d.unrest <= 30) {
    return { routeName: '极光和平飞升', detail: '保持低躁动与极光通关，达成体面告别', color: '#4ade80' };
  }
  const eraCfg = ERAS[d.era];
  return {
    routeName: '主线：破壁试炼',
    detail: `推进至【${eraCfg.name}】目标 ◈${Math.floor(d.entropy)}/${eraCfg.entropyGoal}`,
    color: '#fde047',
  };
}

/**
 * 依据当前皿内局势，选出最贴切的紧急危机事件（若无紧急灾难则返回 null，再从剧情链/地貌池抽）。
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
  if (d.activeWar) {
    return {
      eventId: 'crisis_border_war',
      primary: d.activeWar.attacker,
      secondary: d.activeWar.defender,
      titleHint: `${getFactionName(d.mapId, d.activeWar.attacker)}宣战${getFactionName(d.mapId, d.activeWar.defender)}`,
    };
  }
  if (d.riotActive || d.unrest >= 72) {
    const f = living[0];
    return { eventId: 'crisis_civil_riot', primary: f, secondary: otherOf(f), titleHint: `${getFactionName(d.mapId, f)}怒民举火起义` };
  }
  const hero = d.citizens.find((c) => Boolean(c.legendName));
  if (hero && !d.seenEvents.includes('crisis_hero_coronation')) {
    return {
      eventId: 'crisis_hero_coronation',
      primary: hero.faction,
      secondary: otherOf(hero.faction),
      titleHint: `${getFactionName(d.mapId, hero.faction)}传奇大英雄崛起`,
    };
  }
  return null;
}

const LEGEND_SYLLABLES = ['阿炎', '铁岩', '青穗', '霜牙', '赤羽', '墨工', '星眸', '石斧', '菌语', '沧澜', '烬火', '白鸦'];

export function rollLegendIdentity(role: CitizenRole, kills: number, immune: boolean): { name: string; title: string; deed: string } {
  const name = LEGEND_SYLLABLES[Math.floor(Math.random() * LEGEND_SYLLABLES.length)];
  if (kills >= 2 || role === 'soldier') {
    return { name, title: '铁矛王', deed: `沙场斩敌 ${Math.max(2, kills)} 人，震慑邻族` };
  }
  if (immune) {
    return { name, title: '瘟疫圣医', deed: '死里逃生获抗体，带领族人渡过疫劫' };
  }
  if (role === 'farmer' || role === 'builder') {
    return { name, title: '垦荒先驱', deed: '垦田建城救全族于饥荒严冬' };
  }
  return { name, title: '大先知', deed: '高寿长存并带领部落跨过动荡纪元' };
}

export function calculateRunLabPoints(d: DishSlotState, ending: EndingType): number {
  const survival = Math.min(24, Math.floor(d.year * 1.4));
  const eraPts = d.era * 9;
  const disasterPts = Math.min(25, d.disastersSurvived * 5);
  const popPts = Math.min(10, Math.floor(d.peakPopulation / 3));
  const clearBonus = ending !== 'extinction' && ending !== 'caged' ? 16 : 4;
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
