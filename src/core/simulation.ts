import { actCitizen, farmMultiplier, portClosed, tickActs } from './acts';
import { createEraGoals } from './ecosystem';
import { BIOMES, getFactionBiomeStats } from './biomes';
import { ERAS, MAP_BY_ID, TECH_STAGE_NAMES } from './config';
import { pickCitizenLine } from './dialogue';
import {
  evaluateEraGoals,
  getAlliesOf,
  getFactionCapacity,
  getFactionName,
  getHighestTech,
  getRelation,
  getTotalFood,
  pickCrisisEventIfUrgent,
  pushChronicleEntry,
  relationKey,
  rollLegendIdentity,
  setRelation,
} from './ecosystem';
import { DishTerrain, WORLD_HALF, WORLD_RADIUS } from './terrain';
import type {
  AchievementId,
  Building,
  BuildingType,
  Citizen,
  CitizenRole,
  DishEventId,
  DishSlotState,
  EndingType,
  FactionId,
  FireSpot,
  LawId,
  MutationType,
  ParticleKind,
  SeasonType,
  TechStage,
  ToastTone,
} from './types';

export interface SimHost {
  readonly state: {
    activeDishIndex: number;
    dishes: DishSlotState[];
    labUpgrades: Record<'thermostat' | 'lens' | 'injector' | 'scanner' | 'glass_armor' | 'catalyst', number>;
    metaUpgrades: Record<'meta_granary' | 'meta_rain' | 'meta_immunity' | 'meta_eraser' | 'meta_legend' | 'meta_star_seed', number>;
    hallOfFame: { name: string; title: string; factionName: string; mapName: string; year: number; deed: string }[];
    stats: {
      combosTriggered: number;
      alliancesFormed: number;
      warsFought: number;
      boatsArrived: number;
      buildingsLost: number;
      quakesTriggered: number;
      tsunamisTriggered: number;
    };
    speedMultiplier: number;
    speed2xLocked: boolean;
    tiltedDropperId: string | null;
    pendingLawChoices: LawId[];
    activeLaws: LawId[];
    ending: EndingType | null;
    tutorialStep: number;
  };
  nextId(prefix: string): string;
  hasLaw(id: LawId): boolean;
  isSeaFrozenIn(d: DishSlotState): boolean;
  maxCitizensCap(): number;
  rollWeightedSeason(mapId: DishSlotState['mapId'], prev: SeasonType): SeasonType;
  unlockAchievement(id: AchievementId): void;
  pushInfoToast(text: string, tone?: ToastTone): void;
  addFaithIn(d: DishSlotState, amount: number, wx: number, wy: number, silent?: boolean): void;
  addEntropyIn(d: DishSlotState, amount: number, wx: number, wy: number): void;
  spawnCitizenIn(
    d: DishSlotState,
    ter: DishTerrain,
    mutation: MutationType,
    faction: FactionId,
    x: number,
    y: number,
    role?: CitizenRole,
  ): Citizen | null;
  mutateCitizenIn(d: DishSlotState, c: Citizen, to: MutationType): void;
  killCitizenIn(
    d: DishSlotState,
    c: Citizen,
    cause: 'famine' | 'plague' | 'war' | 'fire' | 'frost' | 'bolt' | 'fatigue' | 'other',
  ): void;
  spawnBuildingIn(d: DishSlotState, type: BuildingType, faction: FactionId, x: number, y: number): Building | null;
  spawnOrbIn(d: DishSlotState, x: number, y: number, value: number, kind: 'faith' | 'insight'): void;
  spawnBurstIn(d: DishSlotState, wx: number, wy: number, color: string, count: number, kind: ParticleKind): void;
  addFloatingTextIn(d: DishSlotState, x: number, y: number, text: string, color: string, inScreenSpace?: boolean): void;
  addSpeechBubbleIn(d: DishSlotState, x: number, y: number, text: string, danger?: boolean, inScreenSpace?: boolean): void;
  triggerShake(sec: number, mag: number, flashColor: string): void;
  triggerCombo(d: DishSlotState, title: string, color: string, entropy: number, faith: number, wx: number, wy: number): void;
  applyTerrainModIn(d: DishSlotState, ter: DishTerrain, mod: DishSlotState['terrainMods'][number]): number;
  triggerEarthquakeIn(d: DishSlotState, ter: DishTerrain, wx: number, wy: number): void;
  triggerTsunamiIn(d: DishSlotState, ter: DishTerrain, originX?: number, originY?: number): void;
  advanceFactionTech(d: DishSlotState, fac: FactionId, xp: number, forceMinStage?: TechStage): void;
  formAllianceIn(d: DishSlotState, ter: DishTerrain, a: FactionId, b: FactionId): boolean;
  fuseAlliesIn(d: DishSlotState, ter: DishTerrain, a: FactionId, b: FactionId): boolean;
  startWarIn(d: DishSlotState, a: FactionId, b: FactionId, reason: string): void;
  sparkRebellionUprising(d: DishSlotState, ter: DishTerrain, imperialFac: FactionId): void;
  recordDisasterSurvived(d: DishSlotState): void;
  offerLawChoicesFor(d: DishSlotState, ter: DishTerrain): void;
  startAwakeningRebellion(d: DishSlotState): void;
  updateRebellion(d: DishSlotState, simDt: number, isFocused: boolean): void;
  finishRun(ending: EndingType): void;
  resolveEventInSlot(d: DishSlotState, ter: DishTerrain, eventId: DishEventId, choiceId: string): void;
  saveMeta(): void;
  sfx: {
    playEraUp(): void;
    playAlarm(): void;
    playCombo(): void;
    playThunder(): void;
  };
}

export function spawnFireSpot(host: SimHost, d: DishSlotState, ter: DishTerrain, x: number, y: number): FireSpot | null {
  if (d.fires.length >= 18) return null;
  if (!ter.isWalkable(x, y, false, false)) return null;
  if (d.fires.some((f) => Math.hypot(f.x - x, f.y - y) < 13)) return null;
  const fire: FireSpot = {
    id: host.nextId('fire'),
    x,
    y,
    intensity: 0.9 + Math.random() * 0.5,
    life: 16 + Math.random() * 9,
    spreadCooldown: 4.5 + Math.random() * 3.5,
  };
  d.fires.push(fire);
  host.applyTerrainModIn(d, ter, { kind: 'scorch', x, y, radius: 8 });
  return fire;
}

export function launchCrossFactionBoat(host: SimHost, d: DishSlotState, ter: DishTerrain, isTrade: boolean): void {
  if (d.boats.length >= 6) return;
  const living = ter.activeFactions.filter((f) => d.factionAlive[f] && !portClosed(d, f));
  if (living.length < 2 || (d.mapId === 'volcanic_rift' && !d.bridgeBuilt && d.acts.route !== 'sea')) return;
  const from = d.acts.route === 'sea' && d.acts.leader && living.includes(d.acts.leader) ? d.acts.leader : living[Math.floor(Math.random() * living.length)];
  const to = living.find((f) => f !== from) ?? living[0];
  const start = ter.factionDocks[from];
  const target = ter.factionDocks[to];
  d.boats.push({
    id: host.nextId('boat'),
    from,
    to,
    x: start.x,
    y: start.y,
    targetX: target.x,
    targetY: target.y,
    progress: 0,
    speed: 0.14 + (host.hasLaw('archipelago_armada') ? 0.08 : 0),
    cargo: 8 + d.era * 5,
    kind: isTrade ? 'trade' : 'war',
    state: 'outbound',
  });
}

export function tickDishSimulation(
  host: SimHost,
  d: DishSlotState,
  ter: DishTerrain,
  simDt: number,
  realDt: number,
  isFocused: boolean,
): void {
  d.timeSec += simDt;
  d.eraTimeSec += simDt;
  d.year = Math.max(1, Math.floor(d.timeSec / 20) + 1);
  if (d.year >= 25) host.unlockAchievement('long_chronicle');
  if (d.citizens.length > d.peakPopulation) d.peakPopulation = d.citizens.length;

  // Cooldown / FX timers
  if (d.overdriveTimer > 0) d.overdriveTimer = Math.max(0, d.overdriveTimer - simDt);
  if (d.chillTimer > 0) d.chillTimer = Math.max(0, d.chillTimer - simDt);
  if (d.pieTimer > 0) d.pieTimer = Math.max(0, d.pieTimer - simDt);
  if (d.floodTimer > 0) d.floodTimer = Math.max(0, d.floodTimer - simDt);
  if (d.iceStraitTimer > 0) d.iceStraitTimer = Math.max(0, d.iceStraitTimer - simDt);
  if (d.biomeEventCooldown > 0) d.biomeEventCooldown = Math.max(0, d.biomeEventCooldown - realDt);
  if (d.celebrationTimer > 0) d.celebrationTimer = Math.max(0, d.celebrationTimer - simDt);
  if (d.mourningTimer > 0) d.mourningTimer = Math.max(0, d.mourningTimer - simDt);
  if (d.comboBanner) {
    d.comboBanner.timer -= realDt;
    if (d.comboBanner.timer <= 0) d.comboBanner = null;
  }
  if (d.decreeBeam) {
    d.decreeBeam.timer -= realDt;
    if (d.decreeBeam.timer <= 0) d.decreeBeam = null;
  }
  for (let i = d.cleanZones.length - 1; i >= 0; i--) {
    d.cleanZones[i].life -= simDt;
    if (d.cleanZones[i].life <= 0) d.cleanZones.splice(i, 1);
  }
  for (let i = d.slashes.length - 1; i >= 0; i--) {
    d.slashes[i].life -= realDt;
    if (d.slashes[i].life <= 0) d.slashes.splice(i, 1);
  }
  for (let i = d.projectiles.length - 1; i >= 0; i--) {
    const p = d.projectiles[i];
    p.progress += simDt * p.speed;
    if (p.progress >= 1) {
      host.spawnBurstIn(d, p.toX, p.toY, p.color, 4, 'spark');
      d.projectiles.splice(i, 1);
    }
  }

  // Celebration fireworks VFX
  if (d.celebrationTimer > 0 && Math.random() < simDt * 2.4) {
    const pt = ter.pickRandomPlayablePoint();
    const cols = ['#fde047', '#38bdf8', '#fb7185', '#4ade80', '#e879f9'];
    host.spawnBurstIn(d, pt.x, pt.y - 6, cols[Math.floor(Math.random() * cols.length)], 9, 'firework');
  }

  // Season rotation (every ~38 sim sec)
  d.seasonTimer += simDt;
  if (d.seasonTimer >= 38) {
    d.seasonTimer = 0;
    d.season = host.rollWeightedSeason(d.mapId, d.season);
    if (!d.seasonsExperienced.includes(d.season)) d.seasonsExperienced.push(d.season);
    if (d.seasonsExperienced.length >= 4 || d.season === 'anomaly') host.unlockAchievement('all_seasons');
    if (isFocused) {
      const nameMap: Record<SeasonType, string> = {
        spring: '🌸 生发春：麦田丰收，人口繁衍加速',
        summer: '☀ 炎阳夏：酷热干爽，留神山火与躁动',
        autumn: '🍁 丰收秋：屯粮丰产，强族常趁秋出兵',
        winter: '❄ 肃杀冬：农田减产，海面结冰可步兵跨海',
        anomaly: '🌀 星陨闰：天象剧变，地脉奇遇与震浪频发',
      };
      pushChronicleEntry(d, nameMap[d.season], d.season === 'winter' || d.season === 'anomaly' ? 'warn' : 'info');
    }
  }

  // Climate & weather drift
  const mapCfg = MAP_BY_ID[d.mapId];
  const seasonTempOffset =
    d.season === 'summer' ? 11 : d.season === 'winter' ? -15 : d.season === 'anomaly' ? (Math.sin(d.timeSec * 0.4) > 0 ? 12 : -10) : 0;
  const refineries = d.buildings.filter((b) => b.type === 'refinery' && b.active).length;
  const farms = d.buildings.filter((b) => b.type === 'farm').length;
  const targetTemp = mapCfg.baseTemp + seasonTempOffset + refineries * 2.0 + d.fires.length * 2.4 - (d.chillTimer > 0 ? 13 : 0);
  d.temperature += (targetTemp - d.temperature) * Math.min(1, simDt * 0.14);

  const smogTarget = Math.min(1, refineries * 0.11 + d.fires.length * 0.08 - farms * 0.025);
  d.smogLevel += (Math.max(0, smogTarget) - d.smogLevel) * Math.min(1, simDt * 0.16);
  if (d.smogLevel > 0.35) d.smogSeconds += simDt;

  // Unrest drift (driven by overcrowding, famine, war, smog — soothed by peace, aurora, upgrades)
  const calmFactor = 1 - host.state.labUpgrades.thermostat * 0.12;
  let unrestDrift = -0.35;
  if (d.famineActive) unrestDrift += 1.65;
  if (d.overcrowded) unrestDrift += 1.25;
  if (d.activeWar) unrestDrift += 0.65;
  if (d.smogLevel > 0.45) unrestDrift += 0.55;
  if (d.weather === 'aurora' || host.hasLaw('route_aurora_festival')) unrestDrift -= 1.2;
  if (d.unifiedBy && host.hasLaw('crisis_federal_autonomy')) unrestDrift -= 1.0;
  if (d.unifiedBy && host.hasLaw('crisis_imperial_centralize')) unrestDrift += 0.7;
  d.unrest = Math.max(0, Math.min(100, d.unrest + unrestDrift * calmFactor * simDt));

  if (d.weatherTimer > 0) {
    d.weatherTimer -= simDt;
    if (d.weatherTimer <= 0) d.weather = 'clear';
  } else if (Math.random() < simDt * 0.015) {
    if (d.temperature <= 0) d.weather = 'blizzard';
    else if (d.smogLevel > 0.55) d.weather = 'smog_fog';
    else if (d.season === 'anomaly') d.weather = 'mag_storm';
    else if (d.unrest <= 30 && Math.random() < 0.45) d.weather = 'aurora';
    d.weatherTimer = 18;
  }

  // Update sweeping Tsunami waves (permanently submerge coastal lowlands!)
  updateTsunamis(host, d, ter, simDt, isFocused);

  // Update Wildfires
  updateWildfires(host, d, ter, simDt, isFocused);

  // Update Boats
  updateBoats(host, d, ter, simDt, isFocused);

  // Update Citizens (all 5 differentiated species, mourning, celebrations, war, farming, building!)
  updateCitizens(host, d, ter, simDt, isFocused);

  // Update Orbs & Relics
  for (let i = d.orbs.length - 1; i >= 0; i--) {
    const o = d.orbs[i];
    o.life -= simDt;
    o.x += o.vx * simDt;
    o.y += o.vy * simDt;
    o.vx *= 0.94;
    o.vy *= 0.94;
    if (o.life <= 0) d.orbs.splice(i, 1);
  }
  for (let i = d.anomalies.length - 1; i >= 0; i--) {
    const a = d.anomalies[i];
    a.life -= simDt;
    a.bobPhase += simDt * 3.5;
    if (a.life <= 0) d.anomalies.splice(i, 1);
  }
  for (let i = d.particles.length - 1; i >= 0; i--) {
    const p = d.particles[i];
    p.life -= simDt;
    p.x += p.vx * simDt;
    p.y += p.vy * simDt;
    if (p.gravity) p.vy += p.gravity * simDt;
    if (p.life <= 0) d.particles.splice(i, 1);
  }
  for (let i = d.floatingTexts.length - 1; i >= 0; i--) {
    const f = d.floatingTexts[i];
    f.life -= realDt;
    f.y -= (f.inScreenSpace ? 18 : 6) * realDt;
    if (f.life <= 0) d.floatingTexts.splice(i, 1);
  }
  for (let i = d.speechBubbles.length - 1; i >= 0; i--) {
    const s = d.speechBubbles[i];
    s.life -= realDt;
    if (s.life <= 0) d.speechBubbles.splice(i, 1);
  }

  // Passive economy, food, carrying capacity, diplomacy, natural tech evolution & disasters (every 1.0 sim sec)
  d.passiveTick += simDt;
  if (d.passiveTick >= 1.0) {
    d.passiveTick -= 1.0;
    tickEconomyAndSociety(host, d, ter, isFocused);
  }

  // Active War & Conquest loop
  d.battleTick += simDt;
  if (d.battleTick >= 1.2) {
    d.battleTick -= 1.2;
    tickWarAndDiplomacy(host, d, ter, isFocused);
  }

  // Natural Disasters & Civilian Gold/Oil Discovery loop (every 8s)
  d.disasterTick += simDt;
  if (d.disasterTick >= 8.0) {
    d.disasterTick -= 8.0;
    tickNaturalDisasters(host, d, ter, isFocused);
  }

  // Ambient concise biome-flavored speech bubbles (max 3 on screen)
  d.chatterTick += simDt;
  if (d.chatterTick >= 4.4 && isFocused && d.citizens.length > 0 && d.speechBubbles.length < 3) {
    d.chatterTick = 0;
    const c = d.citizens[Math.floor(Math.random() * d.citizens.length)];
    const line = pickCitizenLine(c.mutation, c.state, {
      starving: c.hunger >= 68,
      infected: c.infected > 0,
      heroName: c.legendName,
      tech: d.factionTech[c.faction],
      biome: d.factionBiomes[c.faction],
    });
    host.addSpeechBubbleIn(d, c.x, c.y - 10, line, c.infected > 0 || c.state === 'riot' || c.state === 'fight');
  }

  // Floating mystery relic drops
  d.anomalyTick += simDt;
  const anomInterval = Math.max(16, 30 - host.state.labUpgrades.scanner * 2.5);
  if (d.anomalyTick >= anomInterval && d.anomalies.length < 2) {
    d.anomalyTick = 0;
    const pt = ter.pickRandomPlayablePoint();
    const kinds: DishSlotState['anomalies'][number]['kind'][] = ['crate', 'crystal', 'bottle', 'spore_pod', 'core'];
    d.anomalies.push({
      id: host.nextId('anom'),
      x: pt.x,
      y: pt.y,
      kind: kinds[Math.floor(Math.random() * kinds.length)],
      life: 24,
      maxLife: 24,
      bobPhase: 0,
    });
  }

  if (isFocused) {
    tickActs(host, d, ter, simDt, realDt);
    tickActProgression(host, d, ter);
  }

  // Update 2-line live status string
  d.liveStatusLine = computeLiveStatusSafe(d, ter);
}

function computeLiveStatusSafe(d: DishSlotState, ter: DishTerrain): string {
  // Imported cleanly from ecosystem
  return computeLiveStatusBridge(d, ter);
}
import { computeLiveStatus as computeLiveStatusBridge } from './ecosystem';

function updateTsunamis(host: SimHost, d: DishSlotState, ter: DishTerrain, simDt: number, isFocused: boolean): void {
  for (let i = d.tsunamis.length - 1; i >= 0; i--) {
    const w = d.tsunamis[i];
    w.pos += simDt * 34;
    const cx = w.originX + w.dirX * w.pos;
    const cy = w.originY + w.dirY * w.pos;

    // Visual foam spray along wave crest
    if (Math.random() < simDt * 18) {
      const px = -w.dirY;
      const py = w.dirX;
      const off = (Math.random() - 0.5) * w.width;
      host.spawnBurstIn(d, cx + px * off, cy + py * off, '#bae6fd', 2, 'pixel');
    }

    // Permanently submerge coastal lowlands when the crest hits land!
    if (!w.appliedSubmerge && w.pos >= w.maxPos * 0.38) {
      w.appliedSubmerge = true;
      const px = -w.dirY;
      const py = w.dirX;
      for (const frac of [-0.32, 0, 0.32]) {
        const sx = cx + px * w.width * frac;
        const sy = cy + py * w.width * frac;
        if (ter.isInsideDish(sx, sy)) {
          host.applyTerrainModIn(d, ter, { kind: 'submerge', x: sx, y: sy, radius: 13 });
        }
      }
      // Extinguish fires & damage low coastal structures
      d.fires = d.fires.filter((f) => Math.hypot(f.x - cx, f.y - cy) > 34);
      for (let bi = d.buildings.length - 1; bi >= 0; bi--) {
        const b = d.buildings[bi];
        if (ter.heightAt(b.x, b.y) < 0.415 || Math.hypot(b.x - cx, b.y - cy) < 22) {
          b.hp -= 55 * (1 - host.state.labUpgrades.glass_armor * 0.14);
          if (b.hp <= 0) {
            d.buildings.splice(bi, 1);
            host.state.stats.buildingsLost += 1;
          }
        }
      }
      // Push or sweep citizens caught on newly submerged beaches
      for (const c of d.citizens) {
        if (Math.hypot(c.x - cx, c.y - cy) < 26) {
          c.x += w.dirX * 10;
          c.y += w.dirY * 10;
          c.state = 'flee';
          if (c.mutation !== 'ghost' && Math.random() < 0.35) c.hp -= 28;
        }
      }
      if (isFocused) host.triggerShake(0.35, 5, '#38bdf8');
    }

    if (w.pos >= w.maxPos) {
      d.tsunamis.splice(i, 1);
      host.recordDisasterSurvived(d);
    }
  }
}

function updateWildfires(host: SimHost, d: DishSlotState, ter: DishTerrain, simDt: number, isFocused: boolean): void {
  const fireSpreadMult = host.hasLaw('crisis_firebreak_guild') ? 0.5 : 1;
  for (let i = d.fires.length - 1; i >= 0; i--) {
    const f = d.fires[i];

    if (Math.random() < simDt * 5) {
      host.spawnBurstIn(d, f.x, f.y - 2, Math.random() < 0.5 ? '#f97316' : '#fde047', 1, 'spark');
    }

    // The first rescue waits for the player and leaves nearby buildings and citizens safe.
    if (f.tutorial) continue;
    f.life -= simDt * (d.temperature < 15 ? 1.8 : 1);
    f.spreadCooldown -= simDt * fireSpreadMult;

    // Check surgical eraser clean zone firebreak!
    const inClean = d.cleanZones.some((z) => Math.hypot(z.x - f.x, z.y - f.y) <= z.radius + 3);
    if (inClean) {
      d.fires.splice(i, 1);
      continue;
    }

    // Spread wildfire across dry land
    if (f.spreadCooldown <= 0 && d.fires.length < 14 && d.temperature >= 26) {
      f.spreadCooldown = 6.2 + Math.random() * 4;
      const ang = Math.random() * Math.PI * 2;
      const nx = f.x + Math.cos(ang) * 11;
      const ny = f.y + Math.sin(ang) * 11;
      const blocked = d.cleanZones.some((z) => Math.hypot(z.x - nx, z.y - ny) <= z.radius + 2);
      if (!blocked && ter.isWalkable(nx, ny, false, false)) {
        spawnFireSpot(host, d, ter, nx, ny);
      }
    }

    // Damage nearby farms & huts
    for (let bi = d.buildings.length - 1; bi >= 0; bi--) {
      const b = d.buildings[bi];
      if (b.type === 'tomb' || b.type === 'crater') continue;
      if (Math.hypot(b.x - f.x, b.y - f.y) < 10) {
        b.hp -= simDt * 7.5 * (1 - host.state.labUpgrades.glass_armor * 0.12);
        if (b.hp <= 0) {
          d.buildings.splice(bi, 1);
          host.state.stats.buildingsLost += 1;
          if (isFocused) host.addFloatingTextIn(d, b.x, b.y - 6, '烧毁!', '#fb923c');
        }
      }
    }

    if (f.life <= 0) {
      d.fires.splice(i, 1);
      if (d.fires.length === 0) host.recordDisasterSurvived(d);
    }
  }
}

function updateBoats(host: SimHost, d: DishSlotState, ter: DishTerrain, simDt: number, isFocused: boolean): void {
  const boatInterval = host.hasLaw('archipelago_armada') ? 8 : 14;
  d.boatSpawnTick += simDt;
  if (d.boatSpawnTick >= boatInterval && ter.activeFactions.filter((f) => d.factionAlive[f]).length >= 2) {
    d.boatSpawnTick = 0;
    if (!d.activeWar || d.acts.route === 'sea') launchCrossFactionBoat(host, d, ter, true);
  }

  for (let i = d.boats.length - 1; i >= 0; i--) {
    const b = d.boats[i];
    if (portClosed(d, b.from) || portClosed(d, b.to)) continue;
    b.progress += simDt * b.speed;
    const fromPt = ter.factionDocks[b.from];
    const toPt = ter.factionDocks[b.to];
    const t = Math.min(1, b.progress);
    b.x = fromPt.x + (toPt.x - fromPt.x) * t;
    b.y = fromPt.y + (toPt.y - fromPt.y) * t;

    if (b.progress >= 1) {
      host.state.stats.boatsArrived += 1;
      const tradeMult = host.hasLaw('route_golden_trade') ? 1.45 : 1;
      const armadaFood = host.hasLaw('archipelago_armada') ? 14 : 6;
      if (b.kind === 'trade') {
        d.factionFood[b.to] = Math.min(160, d.factionFood[b.to] + armadaFood);
        d.factionTechXp[b.to] += 4;
        host.spawnOrbIn(d, b.x, b.y, Math.round(b.cargo * tradeMult), 'faith');
      } else {
        // War boat lands raiders!
        if (d.citizens.length < host.maxCitizensCap()) {
          host.spawnCitizenIn(d, ter, 'primitive', b.from, toPt.x, toPt.y, 'soldier');
        }
        host.spawnOrbIn(d, b.x, b.y, Math.round(b.cargo * 1.1), 'insight');
        if (isFocused) host.addFloatingTextIn(d, toPt.x, toPt.y - 6, '⚔ 战船登陆!', '#fb7185');
      }
      d.boats.splice(i, 1);
    }
  }
}

function updateCitizens(host: SimHost, d: DishSlotState, ter: DishTerrain, simDt: number, isFocused: boolean): void {
  const frozenSea = host.isSeaFrozenIn(d);
  const immunityLv = host.state.metaUpgrades.meta_immunity || 0;
  const plagueDamp = host.hasLaw('crisis_quarantine_edict') ? 0.45 : 1;
  const aliveFactions = ter.activeFactions.filter((f) => d.factionAlive[f]);

  for (let i = d.citizens.length - 1; i >= 0; i--) {
    const c = d.citizens[i];
    if (c.heldByGod) continue;

    c.stepPhase += simDt * 7.5;
    c.timer -= simDt;
    if (c.attackCooldown > 0) c.attackCooldown -= simDt;

    // 1. Species & Biome passive traits (deep mechanical differentiation!)
    const bioStats = getFactionBiomeStats(d, c.faction);
    if (c.mutation === 'mutant') {
      // Regenerates HP & slowly spreads luminous mycelium + converts mortal farms!
      c.hp = Math.min(c.maxHp, c.hp + simDt * 3.0);
      if (Math.random() < simDt * 0.09 && !ter.isMyceliumAt(c.x, c.y)) {
        host.applyTerrainModIn(d, ter, { kind: 'mycelium', x: c.x, y: c.y, radius: 9 });
      }
      const nearFarm = d.buildings.find((b) => b.type === 'farm' && Math.hypot(b.x - c.x, b.y - c.y) < 16);
      if (nearFarm && Math.random() < simDt * 0.08) {
        nearFarm.type = 'spore_hive';
        d.radiation = Math.min(100, d.radiation + 5);
        if (isFocused) host.addFloatingTextIn(d, nearFarm.x, nearFarm.y - 8, '🍄菌化!', '#c084fc');
      }
    } else if (c.mutation === 'cyborg') {
      // Auto-repairs nearby damaged friendly buildings & builds defense turrets!
      const damaged = d.buildings.find((b) => b.faction === c.faction && b.hp < b.maxHp && Math.hypot(b.x - c.x, b.y - c.y) < 34);
      if (damaged) {
        damaged.hp = Math.min(damaged.maxHp, damaged.hp + simDt * 14);
        if (Math.random() < simDt * 2) host.spawnBurstIn(d, damaged.x, damaged.y, '#38bdf8', 1, 'spark');
      }
    } else if (c.mutation === 'frostborn') {
      if (d.temperature >= 38 && !host.hasLaw('volcanic_obsidian_forge') && !bioStats.heatImmune) {
        c.hp -= simDt * 4.2;
      }
    } else if (c.mutation === 'ghost') {
      // Ghost fear aura: frightens nearby enemy mortals!
      for (const other of d.citizens) {
        if (other.faction !== c.faction && other.mutation !== 'ghost' && other.mutation !== 'cyborg') {
          if (Math.hypot(other.x - c.x, other.y - c.y) < 26 && Math.random() < simDt * 0.8) {
            other.state = 'flee';
            other.targetX = other.x + (other.x - c.x) * 1.5;
            other.targetY = other.y + (other.y - c.y) * 1.5;
          }
        }
      }
    }

    // 2. Hunger & Starvation (Ghosts & Cyborgs don't eat!)
    if (c.mutation !== 'ghost' && c.mutation !== 'cyborg') {
      const hungerRate = c.mutation === 'mutant' ? 0.55 : host.hasLaw('glacier_ice_granary') && d.temperature <= 5 ? 0.72 : 1.0;
      c.hunger += simDt * 1.65 * hungerRate;
      if (c.hunger >= 36) {
        if (d.factionFood[c.faction] >= 1.6) {
          d.factionFood[c.faction] -= 1.6;
          c.hunger = Math.max(0, c.hunger - 40);
          c.hp = Math.min(c.maxHp, c.hp + 8);
        } else {
          // Starving!
          if (c.hunger >= 72) {
            c.hp -= simDt * 4.5;
            if (c.hp <= 0) {
              host.killCitizenIn(d, c, 'famine');
              continue;
            }
          }
        }
      }
    }

    // 3. Contagious Plague
    if (c.infected > 0) {
      const inClean = d.cleanZones.some((z) => Math.hypot(z.x - c.x, z.y - c.y) <= z.radius);
      if (inClean) {
        c.infected = Math.max(0, c.infected - simDt * 24);
      } else {
        const dmgScale = Math.max(0.25, 1 - immunityLv * 0.18);
        c.infected += simDt * 5.2 * dmgScale;
        c.hp -= simDt * (c.illness?.mode === 'indoors' ? 1.8 : 2.7) * dmgScale;

        // Spread to nearby non-immune mortals
        if (c.illness?.mode !== 'indoors' && Math.random() < simDt * 0.55 * plagueDamp) {
          for (const other of d.citizens) {
            if (other !== c && other.infected === 0 && !other.immune && Math.hypot(other.x - c.x, other.y - c.y) < 12) {
              other.infected = 10;
              d.plagueActive = true;
              host.spawnBurstIn(d, other.x, other.y, '#84cc16', 4, 'ring');
              break;
            }
          }
        }

        // Self-recovery with permanent immunity!
        if (Math.random() < simDt * (0.045 + immunityLv * 0.025 + (host.hasLaw('crisis_quarantine_edict') ? 0.05 : 0))) {
          c.infected = 0;
          c.immune = true;
          c.hp = Math.min(c.maxHp, c.hp + 20);
          if (isFocused) host.addFloatingTextIn(d, c.x, c.y - 6, '自愈抗体!', '#a3e635');
        }
      }

      if (c.hp <= 0) {
        host.killCitizenIn(d, c, 'plague');
        continue;
      }
    }

    // 4. Fire burn hazard
    const nearFire = d.fires.find((f) => !f.tutorial && Math.hypot(f.x - c.x, f.y - c.y) < 13);
    if (nearFire) {
      c.hp -= simDt * (bioStats.heatImmune ? 3.5 : 9);
      c.state = 'flee';
      if (c.hp <= 0) {
        host.killCitizenIn(d, c, 'fire');
        continue;
      }
    }

    // 5. Extreme cold / heat hazard
    if (d.temperature <= -16 && !bioStats.coldImmune && c.mutation !== 'frostborn' && c.mutation !== 'ghost' && c.mutation !== 'cyborg') {
      c.hp -= simDt * 2.2;
      if (c.hp <= 0) {
        host.killCitizenIn(d, c, 'frost');
        continue;
      }
    }

    if (actCitizen(host, d, ter, c, simDt)) continue;
    if (farmMultiplier(d, c.faction) === 0 && (c.state === 'forage' || c.role === 'farmer')) {
      c.state = 'idle';
      c.targetX = c.x;
      c.targetY = c.y;
      continue;
    }

    // 6. Combat engagement (Wars, Rebels, or Spore Crusade!)
    const enemy = d.activeWar?.scene ? null : findHostileTarget(d, c, aliveFactions);
    if (enemy) {
      const dist = Math.hypot(enemy.x - c.x, enemy.y - c.y);
      const isRanged =
        c.mutation === 'cyborg' ||
        d.factionTech[c.faction] >= 2 ||
        bioStats.rangedPref ||
        (c.role === 'soldier' && d.factionTech[c.faction] >= 1);
      const engageDist = isRanged ? 38 : 14;
      c.state = 'fight';
      if (c.carry === 'none') {
        c.carry = c.legendName ? 'banner' : d.factionTech[c.faction] >= 2 ? 'rifle' : 'spear';
      }
      c.targetX = enemy.x;
      c.targetY = enemy.y;

      if (dist <= engageDist && c.attackCooldown <= 0) {
        c.attackCooldown = isRanged ? 1.25 : 0.95;
        let dmg = (14 + d.factionTech[c.faction] * 7) * bioStats.combatMult;
        if (c.role === 'soldier' || c.role === 'rebel') dmg += 8;
        if (c.legendName) dmg *= 1.65 + (host.state.metaUpgrades.meta_legend || 0) * 0.25;
        if (c.mutation === 'cyborg') dmg += 14;
        if (c.mutation === 'frostborn' && (d.temperature <= 6 || d.season === 'winter')) dmg *= 1.6;
        if (host.hasLaw('crisis_war_conscription')) dmg *= 1.38;

        enemy.hp -= dmg;
        if (isRanged && dist > 13) {
          const fireArrow = bioStats.fusion?.name === '燃沙游骑';
          d.projectiles.push({
            id: host.nextId('prj'),
            fromX: c.x,
            fromY: c.y - 4,
            toX: enemy.x,
            toY: enemy.y - 3,
            progress: 0,
            speed: c.mutation === 'cyborg' ? 4.4 : 2.9,
            kind: c.mutation === 'cyborg' ? 'laser' : d.factionTech[c.faction] >= 2 ? 'cannon' : 'arrow',
            color: c.mutation === 'cyborg' ? '#38bdf8' : fireArrow ? '#f97316' : d.factionTech[c.faction] >= 2 ? '#fb923c' : '#fef08a',
          });
        } else {
          // Crisp visible curved slash arc + steel sparks!
          d.slashes.push({
            id: host.nextId('sl'),
            x: (c.x + enemy.x) / 2,
            y: (c.y + enemy.y) / 2 - 2,
            angle: Math.atan2(enemy.y - c.y, enemy.x - c.x),
            life: 0.28,
            maxLife: 0.28,
            color: c.legendName ? '#fde047' : '#ffffff',
          });
          host.spawnBurstIn(d, enemy.x, enemy.y, '#fb7185', 4, 'spark');
        }

        if (enemy.hp <= 0) {
          c.kills += 1;
          if (d.activeWar) {
            if (c.faction === d.activeWar.attacker) d.activeWar.killsA += 1;
            else d.activeWar.killsB += 1;
          }
          const entGain = host.hasLaw('route_iron_hegemony') || host.hasLaw('crisis_war_conscription') ? 10 : 6;
          host.addEntropyIn(d, entGain, enemy.x, enemy.y);
          // Leave a tomb on heroic or bloody battles!
          if (enemy.legendName || Math.random() < 0.28) {
            const tb = host.spawnBuildingIn(d, 'tomb', enemy.faction, enemy.x, enemy.y);
            if (tb && enemy.legendName) tb.label = enemy.legendName;
          }
          host.killCitizenIn(d, enemy, 'war');
          maybePromoteLegend(host, d, c);
        }
      }
    } else if (c.timer <= 0) {
      // 7. Autonomous AI state selection (Mourning, Celebrating, War March, Riot, Foraging, Building, Trading, Praying)
      pickNextCitizenGoal(host, d, ter, c, frozenSea);
    }

    // 8. Move toward target (scaled cleanly for 320x320 expanded world + biome speed!)
    const dx = c.targetX - c.x;
    const dy = c.targetY - c.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 2.4) {
      let spd = c.speed * 1.48 * bioStats.speedMult;
      if (c.mutation === 'frostborn' && (d.temperature <= 6 || d.season === 'winter')) spd *= 1.65;
      if (c.state === 'fight' || c.state === 'flee' || c.state === 'riot') spd *= 1.28;
      if (c.hunger >= 75) spd *= 0.62;
      if (d.overdriveTimer > 0) spd *= 1.35;

      const nx = c.x + (dx / dist) * spd * simDt;
      const ny = c.y + (dy / dist) * spd * simDt;
      // Ghosts float straight over water & fissures!
      const canStep = c.mutation === 'ghost' ? ter.isInsideDish(nx, ny) : ter.isWalkable(nx, ny, d.bridgeBuilt, frozenSea);
      if (canStep) {
        c.x = nx;
        c.y = ny;
        if (frozenSea && ter.heightAt(nx, ny) < 0.40 && c.mutation !== 'ghost') {
          host.unlockAchievement('frozen_march');
        }
      } else {
        c.timer = 0; // repick walkable destination
      }
    } else if (c.state === 'forage') {
      // Complete harvest trip -> add food + workDone!
      const seasonMult = d.season === 'winter' ? 0.35 : d.season === 'spring' ? 1.35 : d.season === 'autumn' ? 1.2 : 1;
      const metaMult = 1 + (host.state.metaUpgrades.meta_granary || 0) * 0.15;
      const foodGain = farmMultiplier(d, c.faction) * 1.9 * seasonMult * metaMult * bioStats.foodMult;
      d.factionFood[c.faction] = Math.min(180, d.factionFood[c.faction] + foodGain);
      c.workDone += 1;
      d.factionTechXp[c.faction] += 1.2 * bioStats.techMult;
      c.carry = 'grain';
      c.timer = 0;
      maybePromoteLegend(host, d, c);
    } else if (c.state === 'build') {
      // Autonomous building expansion (farm, hut, watchtower, refinery when Iron/Steam!)
      const facBlds = d.buildings.filter((b) => b.faction === c.faction);
      const facFarms = facBlds.filter((b) => b.type === 'farm').length;
      const facHuts = facBlds.filter((b) => b.type === 'hut').length;
      const facTowers = facBlds.filter((b) => b.type === 'watchtower').length;
      const facPop = d.citizens.filter((x) => x.faction === c.faction).length;
      const tooClose = d.buildings.some((b) => Math.hypot(b.x - c.x, b.y - c.y) < 17);
      if (!tooClose && ter.isWalkable(c.x, c.y, false, false)) {
        if (facFarms < Math.max(2, Math.floor(facPop / 3))) {
          host.spawnBuildingIn(d, 'farm', c.faction, c.x, c.y);
        } else if (facHuts < Math.max(2, Math.floor(facPop / 3.5))) {
          host.spawnBuildingIn(d, 'hut', c.faction, c.x, c.y);
        } else if (facTowers < 2 && (d.factionTech[c.faction] >= 1 || d.activeWar || bioStats.biome === 'mountain' || bioStats.biome === 'forest')) {
          host.spawnBuildingIn(d, 'watchtower', c.faction, c.x, c.y);
        }
        c.workDone += 2;
        d.factionTechXp[c.faction] += 3.5 * bioStats.techMult;
        maybePromoteLegend(host, d, c);
      }
      c.carry = 'none';
      c.timer = 0;
    } else if (c.state === 'fight') {
      // Attack hostile buildings if marching in enemy territory!
      const enemyBld = d.buildings.find(
        (b) =>
          b.faction !== c.faction &&
          b.type !== 'tomb' &&
          getRelation(d, c.faction, b.faction) === 'war' &&
          Math.hypot(b.x - c.x, b.y - c.y) < 18,
      );
      if (enemyBld && c.attackCooldown <= 0) {
        c.attackCooldown = 1.2;
        enemyBld.hp -= 20 * bioStats.combatMult;
        host.spawnBurstIn(d, enemyBld.x, enemyBld.y, '#f97316', 5, 'smoke');
        if (enemyBld.hp <= 0) {
          const bIdx = d.buildings.indexOf(enemyBld);
          if (bIdx >= 0) d.buildings.splice(bIdx, 1);
          host.state.stats.buildingsLost += 1;
          spawnFireSpot(host, d, ter, enemyBld.x, enemyBld.y);
          if (isFocused) host.addFloatingTextIn(d, enemyBld.x, enemyBld.y - 8, '🔥城毁!', '#fb7185');
        }
      }
    }
  }
}

function findHostileTarget(d: DishSlotState, c: Citizen, _alive: FactionId[]): Citizen | null {
  let best: Citizen | null = null;
  let bestD = 54;
  for (const o of d.citizens) {
    if (o === c || o.heldByGod) continue;
    const hostile =
      (o.faction !== c.faction && getRelation(d, c.faction, o.faction) === 'war') ||
      (c.role === 'rebel' && o.role !== 'rebel' && o.faction === c.faction) ||
      (o.role === 'rebel' && c.role === 'soldier') ||
      (d.storyFlags.includes('spore_crusade') && c.mutation !== 'mutant' && o.mutation === 'mutant');
    if (!hostile) continue;
    const dist = Math.hypot(o.x - c.x, o.y - c.y);
    if (dist < bestD) {
      bestD = dist;
      best = o;
    }
  }
  return best;
}

function pickNextCitizenGoal(
  host: SimHost,
  d: DishSlotState,
  ter: DishTerrain,
  c: Citizen,
  frozenSea: boolean,
): void {
  // 1. Mourning fallen heroes/allies near tombs!
  if (d.mourningTimer > 0 && c.mutation !== 'ghost') {
    const tomb = d.buildings.find((b) => b.type === 'tomb');
    if (tomb && Math.random() < 0.52) {
      c.state = 'mourn';
      c.carry = 'candle';
      c.targetX = tomb.x + (Math.random() - 0.5) * 12;
      c.targetY = tomb.y + (Math.random() - 0.5) * 10;
      c.timer = 5.5 + Math.random() * 3;
      host.unlockAchievement('mourn_the_fallen');
      return;
    }
  }

  // 2. Victory / peace celebration!
  if (d.celebrationTimer > 0 && Math.random() < 0.55) {
    const center = ter.factionCenters[c.faction];
    c.state = 'celebrate';
    c.carry = 'none';
    c.targetX = center.x + (Math.random() - 0.5) * 20;
    c.targetY = center.y + (Math.random() - 0.5) * 20;
    c.timer = 4.5 + Math.random() * 2.5;
    return;
  }

  // 3. Rebel / Riot mob marching with torches!
  if (c.role === 'rebel' || (d.riotActive && c.faction !== d.unifiedBy && Math.random() < 0.35)) {
    const targetFac = d.unifiedBy && d.unifiedBy !== c.faction ? d.unifiedBy : c.faction;
    const center = ter.factionCenters[targetFac];
    c.state = 'riot';
    c.carry = 'torch';
    c.targetX = center.x + (Math.random() - 0.5) * 18;
    c.targetY = center.y + (Math.random() - 0.5) * 18;
    c.timer = 3.5 + Math.random() * 2;
    return;
  }

  // 4. Active War: soldiers & squad leaders march with war banners toward enemy territory!
  if (d.activeWar && !d.activeWar.scene && (c.faction === d.activeWar.attacker || c.faction === d.activeWar.defender || getAlliesOf(d, d.activeWar.defender, ter.activeFactions).includes(c.faction))) {
    const isSoldier = c.role === 'soldier' || c.mutation === 'zealot' || c.mutation === 'cyborg' || Boolean(c.legendName);
    if (isSoldier || Math.random() < 0.38) {
      const targetFac =
        c.faction === d.activeWar.attacker ? d.activeWar.defender : d.activeWar.attacker;
      const dest = ter.factionCenters[targetFac];
      c.state = 'fight';
      c.role = 'soldier';
      c.carry = c.legendName || Math.random() < 0.25 ? 'banner' : d.factionTech[c.faction] >= 2 ? 'rifle' : 'spear';
      if (ter.isWalkable(dest.x, dest.y, d.bridgeBuilt, frozenSea) || c.mutation === 'ghost') {
        c.targetX = dest.x + (Math.random() - 0.5) * 20;
        c.targetY = dest.y + (Math.random() - 0.5) * 20;
      } else {
        const dock = ter.factionDocks[c.faction];
        c.targetX = dock.x + (Math.random() - 0.5) * 12;
        c.targetY = dock.y + (Math.random() - 0.5) * 12;
      }
      c.timer = 4.2 + Math.random() * 2.5;
      return;
    }
  }

  // 5. Ghost floats near tombs / altars or patrols borders
  if (c.mutation === 'ghost') {
    c.state = 'float';
    c.carry = 'none';
    const tomb = d.buildings.find((b) => b.type === 'tomb' || b.type === 'furnace');
    const pt = tomb && Math.random() < 0.5 ? { x: tomb.x + (Math.random() - 0.5) * 16, y: tomb.y + (Math.random() - 0.5) * 16 } : ter.pickRandomPlayablePoint();
    c.targetX = pt.x;
    c.targetY = pt.y;
    c.timer = 4.0 + Math.random() * 3;
    return;
  }

  // 6. Cold winter warming near bonfires
  if (d.temperature <= 2 && c.mutation !== 'frostborn') {
    const fire = d.buildings.find((b) => b.faction === c.faction && (b.type === 'bonfire' || b.type === 'refinery'));
    if (fire && Math.random() < 0.45) {
      c.state = 'warm';
      c.carry = 'none';
      c.targetX = fire.x + (Math.random() - 0.5) * 9;
      c.targetY = fire.y + (Math.random() - 0.5) * 9;
      c.timer = 3.5;
      return;
    }
  }

  // 7. Peacetime productive loop: Forage farms / Build settlements / Allied Trade / Pray at monuments
  const roll = Math.random();
  const ownFarm = d.buildings.find((b) => b.faction === c.faction && b.type === 'farm');
  const allies = getAlliesOf(d, c.faction, ter.activeFactions);

  if ((d.factionFood[c.faction] < 55 || roll < 0.44) && ownFarm) {
    c.state = 'forage';
    c.role = 'farmer';
    c.carry = 'grain';
    c.targetX = ownFarm.x + (Math.random() - 0.5) * 10;
    c.targetY = ownFarm.y + (Math.random() - 0.5) * 10;
    c.timer = 3.8 + Math.random() * 2;
  } else if (roll < 0.68) {
    c.state = 'build';
    c.role = 'builder';
    c.carry = 'wood';
    const pt = ter.pickPointInFaction(c.faction);
    c.targetX = pt.x;
    c.targetY = pt.y;
    c.timer = 4.4 + Math.random() * 2.5;
  } else if (allies.length > 0 && roll < 0.84) {
    const ally = allies[Math.floor(Math.random() * allies.length)];
    c.state = 'trade';
    c.role = 'trader';
    c.carry = 'crate';
    const pt = ter.factionCenters[ally];
    c.targetX = pt.x + (Math.random() - 0.5) * 14;
    c.targetY = pt.y + (Math.random() - 0.5) * 14;
    c.timer = 5.0;
  } else {
    const monument = d.buildings.find((b) => b.faction === c.faction && (b.type === 'totem' || b.type === 'monolith' || b.type === 'bonfire'));
    c.state = monument ? 'pray' : 'walk';
    c.carry = 'none';
    const pt = monument ? { x: monument.x + (Math.random() - 0.5) * 12, y: monument.y + (Math.random() - 0.5) * 12 } : ter.pickPointInFaction(c.faction);
    c.targetX = pt.x;
    c.targetY = pt.y;
    c.timer = 3.2 + Math.random() * 2.4;
  }
}

function maybePromoteLegend(host: SimHost, d: DishSlotState, c: Citizen): void {
  if (c.legendName) return;
  const legendLv = host.state.metaUpgrades.meta_legend || 0;
  const lawMult = host.hasLaw('route_hero_epic') ? 2.0 : 1;
  const qualified = c.kills >= 2 || c.workDone >= 6 || (c.immune && c.workDone >= 2);
  if (!qualified) return;
  if (Math.random() > (0.28 + legendLv * 0.12) * lawMult) return;

  const existingHeroes = d.citizens.filter((x) => Boolean(x.legendName)).length;
  if (existingHeroes >= 3) return;

  const id = rollLegendIdentity(c.role, c.kills, c.immune);
  c.legendName = id.name;
  c.legendTitle = id.title;
  c.maxHp = 190;
  c.hp = 190;
  c.carry = c.role === 'soldier' ? 'banner' : c.carry;

  host.unlockAchievement('hero_born');
  pushChronicleEntry(d, `👑 传奇诞生：${getFactionName(d.mapId, c.faction)}涌现【${id.title}·${id.name}】！`, 'good');
  host.addFloatingTextIn(d, c.x, c.y - 10, `👑 ${id.title}·${id.name}`, '#fde047');

  if (!host.state.hallOfFame.some((h) => h.name === id.name && h.year === d.year)) {
    host.state.hallOfFame.unshift({
      name: id.name,
      title: id.title,
      factionName: getFactionName(d.mapId, c.faction),
      mapName: MAP_BY_ID[d.mapId].shortName,
      year: d.year,
      deed: id.deed,
    });
    if (host.state.hallOfFame.length > 10) host.state.hallOfFame.pop();
    host.saveMeta();
  }
}

function tickEconomyAndSociety(host: SimHost, d: DishSlotState, ter: DishTerrain, isFocused: boolean): void {
  const granaryLv = host.state.metaUpgrades.meta_granary || 0;
  const fertLv = host.state.labUpgrades.thermostat || 0;
  const hasExpansionLaw = host.hasLaw('crisis_colonial_expansion');

  let anyFamine = false;
  let anyOvercrowded = false;
  let totalEntropyGain = 0;
  let totalFaithGain = 0;

  for (const fac of ter.activeFactions) {
    const members = d.citizens.filter((c) => c.faction === fac);
    if (members.length === 0) {
      d.factionAlive[fac] = false;
      continue;
    }
    d.factionAlive[fac] = true;

    // 1. Carrying capacity & Overpopulation check!
    const cap = getFactionCapacity(d, fac, hasExpansionLaw, fertLv);
    if (members.length > cap) {
      anyOvercrowded = true;
      d.factionFood[fac] = Math.max(0, d.factionFood[fac] - (members.length - cap) * 0.45);
      d.schism = Math.min(100, d.schism + 0.9);
      // Overcrowded tribe starts coveting neighbor land -> border conquest war!
      if (!d.activeWar && Math.random() < 0.045) {
        const rivals = ter.activeFactions.filter((r) => r !== fac && d.factionAlive[r] && getRelation(d, fac, r) !== 'allied');
        if (rivals.length > 0) {
          const target = rivals[Math.floor(Math.random() * rivals.length)];
          host.startWarIn(d, fac, target, '人口爆满抢夺土地');
        }
      }
    }

    // 2. Farm food output (biome-boosted!)
    const bioStats = getFactionBiomeStats(d, fac);
    const facFarms = d.buildings.filter((b) => b.faction === fac && b.type === 'farm' && !d.acts.scars.some((s) => s.building === b.id)).length;
    const seasonFoodMult =
      d.season === 'winter' ? 0.22 : d.season === 'summer' && d.temperature >= 40 ? 0.55 : d.season === 'spring' ? 1.35 : 1.0;
    const floodMult = d.floodTimer > 0 ? 0.25 : 1;
    const lawFoodMult = (host.hasLaw('crisis_open_granaries') ? 1.35 : 1) * (host.hasLaw('route_aurora_festival') && d.weather === 'aurora' ? 1.5 : 1);
    const farmYield = farmMultiplier(d, fac) * facFarms * 0.72 * seasonFoodMult * floodMult * lawFoodMult * bioStats.foodMult * (1 + granaryLv * 0.15);
    const capFood = 115 + granaryLv * 22;
    d.factionFood[fac] = Math.min(capFood, d.factionFood[fac] + farmYield);

    // Allied mutual grain relief!
    if (d.factionFood[fac] < 16) {
      for (const ally of getAlliesOf(d, fac, ter.activeFactions)) {
        if (d.factionFood[ally] >= 42) {
          d.factionFood[ally] -= 10;
          d.factionFood[fac] += 10;
          if (isFocused && Math.random() < 0.25) {
            const pt = ter.factionCenters[fac];
            host.addFloatingTextIn(d, pt.x, pt.y - 8, '🕊 盟邦运粮支援!', '#86efac');
          }
          break;
        }
      }
    }

    if (d.factionFood[fac] <= 4) anyFamine = true;

    // 3. Natural reproduction when food is plentiful & below carrying capacity!
    if (
      d.factionFood[fac] >= 36 &&
      members.length < cap + 3 &&
      d.citizens.length < host.maxCitizensCap() &&
      Math.random() < (d.season === 'spring' ? 0.13 : 0.075)
    ) {
      d.factionFood[fac] -= 9;
      const pt = ter.pickPointInFaction(fac);
      host.spawnCitizenIn(d, ter, 'primitive', fac, pt.x, pt.y, 'villager');
    }

    // 4. Organic Tech Progression (Stone -> Iron -> Steam -> Mech, scaled by Biome!)
    const facRefs = d.buildings.filter((b) => b.faction === fac && (b.type === 'refinery' || b.type === 'cyber_spire')).length;
    const facTechRate =
      (0.55 + members.length * 0.09 + facRefs * 0.65) *
      bioStats.techMult *
      (d.mapId === 'volcanic_rift' ? 1.25 : 1) *
      (host.hasLaw('route_steam_revolution') ? 1.55 : 1) *
      (host.hasLaw('volcanic_obsidian_forge') ? 1.4 : 1);
    host.advanceFactionTech(d, fac, facTechRate);

    // 5. Passive Faith & Civilization Entropy (Prestige)
    const facMonuments = d.buildings.filter((b) => b.faction === fac && (b.type === 'totem' || b.type === 'monolith' || b.type === 'cyber_spire')).length;
    const facTechMult = 1 + d.factionTech[fac] * 0.35;
    totalEntropyGain += (members.length * 0.36 + facRefs * 1.4 + facMonuments * 2.2) * facTechMult;
    totalFaithGain += (0.28 + members.length * 0.055 + facMonuments * 0.55) * (d.season === 'autumn' ? 1.2 : 1);
  }

  // Cyborg social friction if too high without Mech Ascension law
  const cyborgs = d.citizens.filter((c) => c.mutation === 'cyborg').length;
  if (d.citizens.length >= 6 && cyborgs / d.citizens.length >= 0.32 && !host.hasLaw('route_mech_ascension')) {
    d.unrest = Math.min(100, d.unrest + 0.9);
  }

  // Watchtowers & Turrets fire arrows/lasers at nearby enemies!
  for (const b of d.buildings) {
    if (b.type !== 'watchtower' && b.type !== 'turret') continue;
    const enemy = d.citizens.find(
      (c) =>
        c.faction !== b.faction &&
        getRelation(d, b.faction, c.faction) === 'war' &&
        Math.hypot(c.x - b.x, c.y - b.y) < 56,
    );
    if (enemy) {
      enemy.hp -= b.type === 'turret' ? 28 : 18;
      d.projectiles.push({
        id: host.nextId('prj'),
        fromX: b.x,
        fromY: b.y - 6,
        toX: enemy.x,
        toY: enemy.y - 2,
        progress: 0,
        speed: b.type === 'turret' ? 4.8 : 3.1,
        kind: b.type === 'turret' ? 'laser' : 'arrow',
        color: b.type === 'turret' ? '#38bdf8' : '#fde047',
      });
      if (enemy.hp <= 0) host.killCitizenIn(d, enemy, 'war');
    }
  }

  // Law multipliers
  let entMult = 1;
  let faithMult = 1;
  if (host.hasLaw('route_beyond_sky')) entMult *= 1.45;
  if (host.hasLaw('route_golden_trade')) faithMult *= 1.35;
  if (host.hasLaw('crisis_imperial_centralize') && d.unifiedBy) faithMult *= 1.45;
  if (host.hasLaw('fungal_symbiosis_pact') && d.radiation >= 15) entMult *= 1.35;
  if (d.bridgeBuilt) entMult *= 1.24;

  d.entropy += totalEntropyGain * entMult;
  if (isFocused) {
    host.addFaithIn(d, totalFaithGain * faithMult, WORLD_HALF, WORLD_HALF, true);
    if (Math.random() < 0.24 && d.citizens.length > 0) {
      const c = d.citizens[Math.floor(Math.random() * d.citizens.length)];
      host.spawnOrbIn(d, c.x, c.y, Math.max(2, Math.round(2.5 + d.era * 1.4)), Math.random() < 0.3 ? 'insight' : 'faith');
    }
  }

  d.famineActive = anyFamine;
  d.overcrowded = anyOvercrowded;
  d.plagueActive = d.citizens.some((c) => c.infected > 0);
  d.riotActive = d.unrest >= 74 || Boolean(d.rebelFaction);

  // Extinction check (6.5s last-chance rescue countdown!)
  if (d.citizens.length === 0) {
    d.extinctionTimer += 1.0;
  } else {
    d.extinctionTimer = 0;
  }
}

function tickWarAndDiplomacy(host: SimHost, d: DishSlotState, ter: DishTerrain, isFocused: boolean): void {
  if (!isFocused || host.state.tutorialStep > 0 || d.activeWar || d.timeSec < 32 || d.acts.decision) return;
  const living = ter.activeFactions.filter((f) => d.factionAlive[f]);
  if (living.length < 2) return;
  const first = !d.acts.completed.includes('first_border_war') && d.timeSec >= 36 && d.mapId === 'volcanic_rift';
  const hungry = living.find((f) => d.factionFood[f] <= 9);
  if (!first && (!hungry || Math.random() > 0.05 || d.acts.route)) return;
  const a = hungry ?? living[1];
  const b = living.find((f) => f !== a && getRelation(d, a, f) !== 'allied');
  if (!b) return;
  d.acts.completed.push('first_border_war');
  host.startWarIn(d, a, b, '边境断粮 · 抢夺粮仓');
}

function tickNaturalDisasters(host: SimHost, d: DishSlotState, ter: DishTerrain, isFocused: boolean): void {
  if (host.state.tutorialStep > 0) return;

  // Natural wildfire in hot summer or volcanic map
  if (d.temperature >= 36 && d.fires.length === 0 && Math.random() < (d.mapId === 'volcanic_rift' ? 0.24 : 0.14)) {
    const pt = ter.pickRandomPlayablePoint();
    spawnFireSpot(host, d, ter, pt.x, pt.y);
    pushChronicleEntry(d, `🔥 ${BIOMES[ter.biomeAt(pt.x, pt.y)].shortName}酷热干裂，燃起山火！`, 'danger');
  }

  // Natural plague when smog/overcrowding high
  if (!d.plagueActive && (d.smogLevel >= 0.3 || d.overcrowded || d.citizens.length >= 20) && Math.random() < 0.13) {
    const victim = d.citizens.find((c) => !c.immune && c.mutation !== 'ghost' && c.mutation !== 'cyborg');
    if (victim) {
      victim.infected = 14;
      d.plagueActive = true;
      pushChronicleEntry(d, `☣ 瘟疫突袭！${getFactionName(d.mapId, victim.faction)}出现首例绿斑病患！`, 'danger');
      if (isFocused) host.addFloatingTextIn(d, victim.x, victim.y - 8, '☣ 瘟疫初现!', '#84cc16');
    }
  }

  // Natural Earthquake or Tsunami in Era 1+ or Anomaly season!
  if (d.era >= 1 && d.timeSec > 55 && Math.random() < (d.season === 'anomaly' ? 0.14 : 0.055)) {
    if (MAP_BY_ID[d.mapId].hasWater && Math.random() < 0.5) {
      host.triggerTsunamiIn(d, ter);
    } else {
      const pt = ter.pickRandomPlayablePoint();
      host.triggerEarthquakeIn(d, ter, pt.x, pt.y);
    }
  }
}

function tickActProgression(host: SimHost, d: DishSlotState, ter: DishTerrain): void {
  const goals = evaluateEraGoals(d, ter, host.state.stats.combosTriggered + host.state.stats.alliancesFormed);
  for (const g of goals) {
    host.addFaithIn(d, g.rewardFaith, WORLD_HALF, WORLD_HALF, true);
    d.entropy += g.rewardEntropy;
    host.pushInfoToast(`目标达成：${g.label} (+${g.rewardFaith}★)`, 'good');
  }
  if (d.era >= 4 || host.state.tutorialStep > 0) return;
  const stage = getHighestTech(d, ter.activeFactions);
  const next = d.era + 1 as DishSlotState['era'];
  const built = stage >= next && (next === 1 ? d.timeSec >= 22 : next === 2 ? d.timeSec >= 48 : next === 3 ? Boolean(d.acts.route) && d.timeSec >= 68 : Boolean(d.acts.project));
  const canBegin = next <= 2 && d.entropy >= ERAS[d.era].entropyGoal && d.timeSec >= (next === 1 ? 22 : 48);
  if (built || canBegin) {
    d.era = next;
    d.eraTimeSec = 0;
    d.eraGoals = createEraGoals(next);
    if (next < 3 && !built) {
      const leader = d.acts.leader ?? ter.activeFactions[0];
      host.advanceFactionTech(d, leader, 0, next);
    }
    if (next === 2 && d.mapId === 'volcanic_rift') d.bridgeBuilt = true;
    host.sfx.playEraUp();
    pushChronicleEntry(d, `纪元跨越：迈入「${ERAS[d.era].name}」`, 'good');
  }
}
