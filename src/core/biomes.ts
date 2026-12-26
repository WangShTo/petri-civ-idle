import type { BiomeId, DishSlotState, FactionFusionInfo, FactionId, MapId } from './types';

export interface BiomeOutfitPalette {
  hat: string;
  hatHi: string;
  robe: string;
  robeHi: string;
  trim: string;
  banner: string;
}

export interface BiomeConfig {
  id: BiomeId;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  personalityTag: string;
  traitSummary: string;
  aggression: number; // 0..1 base war inclination
  combatMult: number; // base combat damage & hp multiplier
  techMult: number; // organic tech speed multiplier
  foodMult: number; // farming & population growth multiplier
  speedMult: number; // movement speed multiplier
  rangedPref: boolean; // prefers ranged bow/firearm attacks
  outfit: BiomeOutfitPalette;
  thoughts: string[];
  warCries: string[];
  peaceLines: string[];
}

export const BIOME_ORDER: BiomeId[] = ['plain', 'forest', 'mountain', 'desert', 'tundra'];

export const BIOME_BY_INDEX: Record<number, BiomeId> = {
  0: 'plain',
  1: 'forest',
  2: 'mountain',
  3: 'desert',
  4: 'tundra',
};

export const BIOME_TO_INDEX: Record<BiomeId, number> = {
  plain: 0,
  forest: 1,
  mountain: 2,
  desert: 3,
  tundra: 4,
};

export const BIOMES: Record<BiomeId, BiomeConfig> = {
  plain: {
    id: 'plain',
    name: '沃野平原',
    shortName: '平原',
    icon: '🌾',
    color: '#84cc16',
    personalityTag: '农耕·商盟',
    traitSummary: '粮产+35% · 善外交 · 好战低',
    aggression: 0.25,
    combatMult: 0.92,
    techMult: 1.05,
    foodMult: 1.38,
    speedMult: 1.02,
    rangedPref: false,
    outfit: {
      hat: '#ca8a04',
      hatHi: '#fde047',
      robe: '#1d4ed8',
      robeHi: '#60a5fa',
      trim: '#fef9c3',
      banner: '#eab308',
    },
    thoughts: ['🌾麦浪丰年', '🏘扩建新城', '🕊遣使互市', '🍞仓廪充实', '⚖修渠通商'],
    warCries: ['🛡保卫家园', '⚔被迫迎战'],
    peaceLines: ['🤝愿签商约', '🌾共享粮仓'],
  },
  forest: {
    id: 'forest',
    name: '翠影密林',
    shortName: '密林',
    icon: '🌲',
    color: '#22c55e',
    personalityTag: '游侠·护林',
    traitSummary: '远程弓箭 · 高移速 · 警惕山火',
    aggression: 0.48,
    combatMult: 1.08,
    techMult: 1.0,
    foodMult: 1.06,
    speedMult: 1.15,
    rangedPref: true,
    outfit: {
      hat: '#14532d',
      hatHi: '#4ade80',
      robe: '#713f12',
      robeHi: '#a16207',
      trim: '#86efac',
      banner: '#22c55e',
    },
    thoughts: ['🏹林边巡哨', '🌿采药筑棚', '🔥警惕烟火', '🌲古木佑民', '🦌林间伏猎'],
    warCries: ['🏹箭雨封林', '🌲擅入者死'],
    peaceLines: ['🌿赠予草药', '🕊停火护林'],
  },
  mountain: {
    id: 'mountain',
    name: '玄铁高山',
    shortName: '高山',
    icon: '⛰',
    color: '#94a3b8',
    personalityTag: '尚武·铁匠',
    traitSummary: '战力+32% · 锻造科技+30% · 好战',
    aggression: 0.82,
    combatMult: 1.32,
    techMult: 1.3,
    foodMult: 0.85,
    speedMult: 0.94,
    rangedPref: false,
    outfit: {
      hat: '#475569',
      hatHi: '#cbd5e1',
      robe: '#991b1b',
      robeHi: '#ef4444',
      trim: '#e2e8f0',
      banner: '#dc2626',
    },
    thoughts: ['⚒开山铸剑', '🛡锻造重甲', '⛰俯瞰低地', '🔥炉火正旺', '⚔磨刃待发'],
    warCries: ['⚔铁甲冲锋', '⛰踏平低地'],
    peaceLines: ['⚒以铁换粮', '🤝强者立约'],
  },
  desert: {
    id: 'desert',
    name: '烈日荒漠',
    shortName: '荒漠',
    icon: '🏜',
    color: '#f59e0b',
    personalityTag: '游骑·黑金',
    traitSummary: '移速+22% · 易掘石油 · 奇袭',
    aggression: 0.68,
    combatMult: 1.12,
    techMult: 1.24,
    foodMult: 0.82,
    speedMult: 1.22,
    rangedPref: true,
    outfit: {
      hat: '#d97706',
      hatHi: '#fde68a',
      robe: '#9a3412',
      robeHi: '#f97316',
      trim: '#fef3c7',
      banner: '#f59e0b',
    },
    thoughts: ['🌴守护绿洲', '🛢掘出黑油', '🐎沙海疾驰', '☀耐受烈日', '⚙炼油造机'],
    warCries: ['🐎疾骑劫营', '🔥沙暴突袭'],
    peaceLines: ['🐪驼队通商', '🛢黑油换粮'],
  },
  tundra: {
    id: 'tundra',
    name: '极寒冰原',
    shortName: '极地',
    icon: '❄',
    color: '#38bdf8',
    personalityTag: '寒霜·孤傲',
    traitSummary: '高血量 · 严寒再+25%战力 · 踏冰出征',
    aggression: 0.56,
    combatMult: 1.24,
    techMult: 0.94,
    foodMult: 0.84,
    speedMult: 0.97,
    rangedPref: false,
    outfit: {
      hat: '#cbd5e1',
      hatHi: '#f8fafc',
      robe: '#0369a1',
      robeHi: '#38bdf8',
      trim: '#e0f2fe',
      banner: '#38bdf8',
    },
    thoughts: ['❄踏雪巡边', '🧊静待冰封', '🛡霜甲护体', '🌌凝望极光', '⛵欲渡冰海'],
    warCries: ['❄寒潮南下', '⚔冰原怒吼'],
    peaceLines: ['❄赠予冰晶', '🕊极地休战'],
  },
};

export interface FusionRecipe {
  pairKey: string;
  name: string;
  icon: string;
  traitBadge: string;
  desc: string;
  combatBonus: number;
  techBonus: number;
  foodBonus: number;
  speedBonus: number;
  rangedGrant?: boolean;
  coldImmune?: boolean;
  heatImmune?: boolean;
}

function makeBiomePairKey(a: BiomeId, b: BiomeId): string {
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}

export const FUSION_RECIPES: Record<string, FusionRecipe> = {
  mountain_plain: {
    pairKey: 'mountain_plain',
    name: '铁麦联邦',
    icon: '⚔🌾',
    traitBadge: '重甲+爆人口',
    desc: '高山锻甲配平原大粮仓，人口与铁军兼得。',
    combatBonus: 0.28,
    techBonus: 0.22,
    foodBonus: 0.3,
    speedBonus: 0.05,
  },
  desert_forest: {
    pairKey: 'desert_forest',
    name: '燃沙游骑',
    icon: '🔥🏹',
    traitBadge: '燃素箭+高机动',
    desc: '密林弓术融合荒漠黑油，化作迅捷火骑。',
    combatBonus: 0.24,
    techBonus: 0.2,
    foodBonus: 0.1,
    speedBonus: 0.24,
    rangedGrant: true,
    heatImmune: true,
  },
  mountain_tundra: {
    pairKey: 'mountain_tundra',
    name: '霜钢军团',
    icon: '❄⚒',
    traitBadge: '霜甲+极寒无畏',
    desc: '极地坚躯覆以玄铁重甲，严冬反增战力。',
    combatBonus: 0.36,
    techBonus: 0.24,
    foodBonus: 0.08,
    speedBonus: 0.12,
    coldImmune: true,
  },
  forest_plain: {
    pairKey: 'forest_plain',
    name: '翡翠田盟',
    icon: '🌿🌾',
    traitBadge: '游侠+丰年',
    desc: '沃土农田得林间药草护佑，繁盛且抗灾。',
    combatBonus: 0.14,
    techBonus: 0.14,
    foodBonus: 0.36,
    speedBonus: 0.14,
    rangedGrant: true,
  },
  desert_mountain: {
    pairKey: 'desert_mountain',
    name: '黑金工坊',
    icon: '🛢⚙',
    traitBadge: '石油+锻造极速',
    desc: '黑油燃料驱动高山熔炉，蒸汽机械狂飙。',
    combatBonus: 0.24,
    techBonus: 0.45,
    foodBonus: 0.06,
    speedBonus: 0.15,
    heatImmune: true,
  },
  forest_mountain: {
    pairKey: 'forest_mountain',
    name: '铁木堡垒',
    icon: '🌲🛡',
    traitBadge: '重甲弓卫+铁壁',
    desc: '密林箭阵背靠玄铁山城，攻守一体难摧。',
    combatBonus: 0.34,
    techBonus: 0.2,
    foodBonus: 0.12,
    speedBonus: 0.1,
    rangedGrant: true,
  },
  desert_plain: {
    pairKey: 'desert_plain',
    name: '丝路商邦',
    icon: '🐪⚖',
    traitBadge: '商贸暴富+机动',
    desc: '平原粮队贯通荒漠绿洲，财富科技双飞。',
    combatBonus: 0.14,
    techBonus: 0.24,
    foodBonus: 0.26,
    speedBonus: 0.2,
    heatImmune: true,
  },
  plain_tundra: {
    pairKey: 'plain_tundra',
    name: '极光圣域',
    icon: '🌌🌾',
    traitBadge: '丰年+高血抗寒',
    desc: '南粮北运筑起暖冬城邦，安定且坚韧。',
    combatBonus: 0.2,
    techBonus: 0.16,
    foodBonus: 0.28,
    speedBonus: 0.08,
    coldImmune: true,
  },
  forest_tundra: {
    pairKey: 'forest_tundra',
    name: '冬林猎团',
    icon: '🌲❄',
    traitBadge: '隐林箭手+寒战',
    desc: '针叶林游侠踏雪追踪，远近皆精。',
    combatBonus: 0.28,
    techBonus: 0.14,
    foodBonus: 0.14,
    speedBonus: 0.18,
    rangedGrant: true,
    coldImmune: true,
  },
  desert_tundra: {
    pairKey: 'desert_tundra',
    name: '冰火双极',
    icon: '❄🔥',
    traitBadge: '全气候免疫+奇技',
    desc: '极寒与酷暑淬炼出无视天象的奇观民族。',
    combatBonus: 0.26,
    techBonus: 0.34,
    foodBonus: 0.12,
    speedBonus: 0.16,
    coldImmune: true,
    heatImmune: true,
  },
};

export function getFusionRecipe(a: BiomeId, b: BiomeId): FusionRecipe {
  const key = makeBiomePairKey(a, b);
  if (FUSION_RECIPES[key]) return FUSION_RECIPES[key];
  const cfg = BIOMES[a];
  return {
    pairKey: key,
    name: `${cfg.shortName}大联邦`,
    icon: `${cfg.icon}👑`,
    traitBadge: '同源强化+共荣',
    desc: '同源族群合流共治，战力与科技全面跃升。',
    combatBonus: 0.22,
    techBonus: 0.22,
    foodBonus: 0.22,
    speedBonus: 0.12,
  };
}

/**
 * Default rich multi-biome assignment per map so EVERY map naturally showcases
 * contrasting climates, outfits, behaviors, and cross-biome linkage!
 */
export function defaultFactionBiomesForMap(mapId: MapId): Record<FactionId, BiomeId> {
  if (mapId === 'pangea_tribes') {
    return { alpha: 'plain', beta: 'mountain', gamma: 'forest', delta: 'desert' };
  }
  if (mapId === 'four_archipelago') {
    return { alpha: 'forest', beta: 'mountain', gamma: 'plain', delta: 'desert' };
  }
  if (mapId === 'ring_atoll') {
    return { alpha: 'forest', beta: 'desert', gamma: 'plain', delta: 'mountain' };
  }
  if (mapId === 'volcanic_rift') {
    return { alpha: 'mountain', beta: 'desert', gamma: 'plain', delta: 'tundra' };
  }
  if (mapId === 'glacier_shatter') {
    return { alpha: 'tundra', beta: 'mountain', gamma: 'forest', delta: 'plain' };
  }
  // fungal_network
  return { alpha: 'forest', beta: 'plain', gamma: 'tundra', delta: 'desert' };
}

export interface EffectiveFactionBiomeStats {
  biome: BiomeId;
  fusedWith: BiomeId | null;
  fusion: FactionFusionInfo | null;
  aggression: number;
  combatMult: number;
  techMult: number;
  foodMult: number;
  speedMult: number;
  rangedPref: boolean;
  coldImmune: boolean;
  heatImmune: boolean;
  outfit: BiomeOutfitPalette;
  bannerSecondaryColor: string | null;
}

export function getFactionBiomeStats(d: Pick<DishSlotState, 'factionBiomes' | 'factionFusions' | 'temperature'>, fac: FactionId): EffectiveFactionBiomeStats {
  const biome: BiomeId = d.factionBiomes?.[fac] ?? 'plain';
  const cfg = BIOMES[biome];
  const fusion = d.factionFusions?.[fac] ?? null;

  let combatMult = cfg.combatMult;
  let techMult = cfg.techMult;
  let foodMult = cfg.foodMult;
  let speedMult = cfg.speedMult;
  let rangedPref = cfg.rangedPref;
  let coldImmune = biome === 'tundra';
  let heatImmune = biome === 'desert';
  let outfit: BiomeOutfitPalette = { ...cfg.outfit };
  let bannerSecondaryColor: string | null = null;

  if (fusion) {
    const recipe = getFusionRecipe(biome, fusion.withBiome);
    const partner = BIOMES[fusion.withBiome];
    combatMult += recipe.combatBonus;
    techMult += recipe.techBonus;
    foodMult += recipe.foodBonus;
    speedMult += recipe.speedBonus;
    if (recipe.rangedGrant) rangedPref = true;
    if (recipe.coldImmune) coldImmune = true;
    if (recipe.heatImmune) heatImmune = true;
    // Dual-tone fused outfit: keeps own headwear + partner's distinctive cloak/trim!
    outfit = {
      hat: cfg.outfit.hat,
      hatHi: cfg.outfit.hatHi,
      robe: partner.outfit.robe,
      robeHi: partner.outfit.robeHi,
      trim: partner.outfit.hatHi,
      banner: cfg.outfit.banner,
    };
    bannerSecondaryColor = partner.outfit.banner;
  }

  // Climate reactivity per biome
  if (d.temperature < 10) {
    if (biome === 'tundra' || coldImmune) {
      combatMult *= 1.22;
      speedMult *= 1.15;
    } else if (biome === 'desert' && !coldImmune) {
      speedMult *= 0.85;
    }
  } else if (d.temperature > 36) {
    if (biome === 'desert' || heatImmune) {
      speedMult *= 1.12;
      combatMult *= 1.1;
    } else if (biome === 'tundra' && !heatImmune) {
      combatMult *= 0.86;
    }
  }

  return {
    biome,
    fusedWith: fusion ? fusion.withBiome : null,
    fusion,
    aggression: cfg.aggression,
    combatMult,
    techMult,
    foodMult,
    speedMult,
    rangedPref,
    coldImmune,
    heatImmune,
    outfit,
    bannerSecondaryColor,
  };
}
