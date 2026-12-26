import { SfxManager } from '../audio/sfx';
import type { PlatformAdapter } from '../platform/adapter';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_BY_ID,
  DEFAULT_UNLOCKED_DROPPERS,
  DROPPERS,
  DROPPER_BY_ID,
  ERAS,
  LAB_UPGRADES,
  LAB_UPGRADE_BY_ID,
  LAWS,
  LAW_BY_ID,
  MAPS,
  MAP_BY_ID,
  SEASON_BY_ID,
} from './config';
import { ENDINGS, pickCitizenLine, pickContextLine } from './dialogue';
import { EVENTS, EVENT_BY_ID, applyEventChoice } from './events';
import { DishTerrain, WORLD_HALF, WORLD_RADIUS } from './terrain';
import type {
  AchievementBranch,
  AchievementId,
  AnomalyDrop,
  Building,
  BuildingType,
  Citizen,
  DishEventChoice,
  DishEventId,
  DishSlotState,
  DropperId,
  EndingType,
  EraIndex,
  FactionId,
  GameState,
  LabUpgradeId,
  LawId,
  MapId,
  MetaProgress,
  MutationType,
  ParticleKind,
  RebelUfo,
  SeasonType,
  SpeedMultiplier,
  StoryFlag,
  WeatherType,
} from './types';

export interface DishTransform {
  cx: number;
  cy: number;
  radius: number;
  viewWidth: number;
  viewHeight: number;
}

export interface GodPointerState {
  down: boolean;
  screenX: number;
  screenY: number;
  aimWorldX: number;
  aimWorldY: number;
  insideDish: boolean;
  holdingSec: number;
  dragCitizenId: string | null;
}

const META_SAVE_KEY = 'petri_civ_meta_v2';
const BASE_MAX_CITIZENS = 66;
const MAX_BUILDINGS = 34;
const MAX_ORBS = 34;
const MAX_ANOMALIES = 2;
const MAX_PARTICLES = 130;
const WEATHER_CYCLE: WeatherType[] = ['clear', 'acid_rain', 'smog_fog', 'aurora', 'mag_storm', 'blizzard'];

const MUTATION_LABELS: Record<MutationType, string> = {
  primitive: '原住民',
  oil_worker: '黑油工',
  ghost: '夜班幽灵',
  arc: '电弧行者',
  mutant: '荧光孢子',
  frostborn: '极寒雪民',
  cyborg: '赛博义体',
  zealot: '图腾狂热者',
};

export class GameEngine {
  dishTerrains: DishTerrain[] = [];
  terrain: DishTerrain;
  readonly sfx: SfxManager;
  private readonly adapter: PlatformAdapter;

  meta: MetaProgress;
  state: GameState;
  pointer: GodPointerState = {
    down: false,
    screenX: 0,
    screenY: 0,
    aimWorldX: WORLD_HALF,
    aimWorldY: WORLD_HALF,
    insideDish: false,
    holdingSec: 0,
    dragCitizenId: null,
  };

  dish: DishTransform = {
    cx: 180,
    cy: 300,
    radius: 150,
    viewWidth: 360,
    viewHeight: 760,
  };

  private totalDeaths = 0;
  private airDropCount = 0;
  private labPurchasesThisRun = 0;
  private eraserSwipeCooldown = 0;

  constructor(adapter: PlatformAdapter, sfx: SfxManager) {
    this.adapter = adapter;
    this.sfx = sfx;
    this.meta = this.loadMeta();
    const firstMap = this.meta.lastMapId;
    this.terrain = new DishTerrain(firstMap);
    this.dishTerrains = [this.terrain];
    this.state = this.createInitialState(firstMap);
    this.seedDish(this.state.dishes[0], this.dishTerrains[0]);
    this.syncActiveDishToState();
  }

  private loadMeta(): MetaProgress {
    const fallback: MetaProgress = {
      version: 4,
      unlockedAchievements: [],
      unlockedDroppers: [...DEFAULT_UNLOCKED_DROPPERS],
      endingsSeen: [],
      mapsPlayed: ['pangea_tribes'],
      lastMapId: 'pangea_tribes',
      tutorialDone: false,
      totalRuns: 1,
      bestYear: 1,
      totalYearsAllRuns: 0,
    };
    const saved = this.adapter.loadStorage<Partial<MetaProgress> | null>(META_SAVE_KEY, null);
    if (!saved || typeof saved !== 'object') return fallback;

    const mergedDroppers = new Set<DropperId>(DEFAULT_UNLOCKED_DROPPERS);
    if (Array.isArray(saved.unlockedDroppers)) {
      for (const d of saved.unlockedDroppers) {
        if (DROPPER_BY_ID[d]) mergedDroppers.add(d);
      }
    }
    const validAchs = Array.isArray(saved.unlockedAchievements)
      ? saved.unlockedAchievements.filter((a): a is AchievementId => Boolean(ACHIEVEMENT_BY_ID[a]))
      : [];
    for (const a of validAchs) {
      const unlock = ACHIEVEMENT_BY_ID[a].unlockDropperId;
      if (unlock) mergedDroppers.add(unlock);
    }
    const validEndings = Array.isArray(saved.endingsSeen)
      ? saved.endingsSeen.filter((e): e is EndingType => Boolean(ENDINGS[e]))
      : [];
    const validMaps = Array.isArray(saved.mapsPlayed)
      ? saved.mapsPlayed.filter((m): m is MapId => Boolean(MAP_BY_ID[m]))
      : [];
    if (validMaps.length === 0) validMaps.push('pangea_tribes');
    const lastMap: MapId = saved.lastMapId && MAP_BY_ID[saved.lastMapId] ? saved.lastMapId : 'pangea_tribes';

    return {
      version: 4,
      unlockedAchievements: validAchs,
      unlockedDroppers: [...mergedDroppers],
      endingsSeen: validEndings,
      mapsPlayed: validMaps,
      lastMapId: lastMap,
      tutorialDone: Boolean(saved.tutorialDone),
      totalRuns: Math.max(1, Number(saved.totalRuns) || 1),
      bestYear: Math.max(1, Number(saved.bestYear) || 1),
      totalYearsAllRuns: Math.max(0, Number(saved.totalYearsAllRuns) || 0),
    };
  }

  private saveMeta(): void {
    this.meta.unlockedAchievements = [...this.state.unlockedAchievements];
    this.meta.unlockedDroppers = [...this.state.unlockedDroppers];
    this.meta.endingsSeen = [...this.state.endingsSeen];
    this.meta.mapsPlayed = [...this.state.mapsPlayed];
    this.meta.lastMapId = this.activeDish().mapId;
    this.meta.bestYear = Math.max(this.meta.bestYear, this.activeDish().year);
    this.adapter.saveStorage(META_SAVE_KEY, this.meta);
  }

  resetMetaProgress(): void {
    this.meta = {
      version: 4,
      unlockedAchievements: [],
      unlockedDroppers: [...DEFAULT_UNLOCKED_DROPPERS],
      endingsSeen: [],
      mapsPlayed: ['pangea_tribes'],
      lastMapId: 'pangea_tribes',
      tutorialDone: false,
      totalRuns: 1,
      bestYear: 1,
      totalYearsAllRuns: 0,
    };
    this.adapter.saveStorage(META_SAVE_KEY, this.meta);
    this.resetGame(false, 'pangea_tribes');
    this.pushInfoToast('已重置全部永久成就与标本记录', 'warn');
  }

  private nextId(prefix: string): string {
    const id = `${prefix}_${this.state.nextEntityId}`;
    this.state.nextEntityId += 1;
    return id;
  }

  private emptyDropperRecord(): Record<DropperId, number> {
    return {
      spark: 0,
      oil: 0,
      totem: 0,
      bolt: 0,
      chill: 0,
      eraser: 0,
      mutagen: 0,
      bridge: 0,
      pie: 0,
      rumor: 0,
      overdrive: 0,
      ghost_furnace: 0,
      pipette: 0,
      weather_seed: 0,
      cyber_patch: 0,
      meteor: 0,
      plague_phage: 0,
      monolith: 0,
    };
  }

  private emptyLabUpgrades(): Record<LabUpgradeId, number> {
    return {
      thermostat: 0,
      lens: 0,
      injector: 0,
      scanner: 0,
      glass_armor: 0,
      catalyst: 0,
    };
  }

  private emptyAchievementProgress(): Record<AchievementId, number> {
    const rec = {} as Record<AchievementId, number>;
    for (const a of ACHIEVEMENTS) rec[a.id] = 0;
    return rec;
  }

  private rollWeightedSeason(mapId: MapId, excludeCurrent?: SeasonType): SeasonType {
    const weights: Record<SeasonType, number> = {
      spring: 24,
      summer: 24,
      autumn: 24,
      winter: 20,
      anomaly: 8,
    };
    if (mapId === 'volcanic_rift') {
      weights.summer += 22;
      weights.winter = 8;
      weights.anomaly += 6;
    } else if (mapId === 'glacier_shatter') {
      weights.winter += 28;
      weights.summer = 8;
    } else if (mapId === 'fungal_network') {
      weights.anomaly += 14;
      weights.spring += 10;
    } else if (mapId === 'ring_atoll' || mapId === 'four_archipelago') {
      weights.summer += 10;
      weights.autumn += 12;
    }
    if (excludeCurrent) {
      weights[excludeCurrent] = Math.max(3, Math.floor(weights[excludeCurrent] * 0.25));
    }
    const entries = Object.entries(weights) as Array<[SeasonType, number]>;
    const total = entries.reduce((sum, [, w]) => sum + w, 0);
    let r = Math.random() * total;
    for (const [season, w] of entries) {
      r -= w;
      if (r <= 0) return season;
    }
    return 'spring';
  }

  private createDishSlot(slotIndex: number, mapId: MapId): DishSlotState {
    const mapCfg = MAP_BY_ID[mapId];
    const startSeason = this.rollWeightedSeason(mapId);
    const seasonCfg = SEASON_BY_ID[startSeason];
    return {
      slotIndex,
      mapId,
      season: startSeason,
      seasonTimer: 44 + Math.random() * 14,
      seasonsExperienced: [startSeason],
      timeSec: 0,
      year: 1,
      era: 0,
      eraTimeSec: 0,
      filterRemainingSec: ERAS[0].filterDurationSec,
      entropy: 0,
      factionPower: { alpha: 10, beta: 10, gamma: 10, delta: 10 },
      smogLevel: 0,
      bridgeBuilt: false,
      overdriveTimer: 0,
      chillTimer: 0,
      pieTimer: 0,
      temperature: mapCfg.baseTemp + Math.round(seasonCfg.tempOffset * 0.5),
      radiation: mapCfg.baseRadiation,
      unrest: 6,
      schism: mapId === 'ring_atoll' || mapId === 'four_archipelago' ? 16 : 10,
      weather: mapId === 'glacier_shatter' ? 'blizzard' : 'clear',
      weatherTimer: 58,
      activeEvent: null,
      seenEvents: [],
      storyFlags: [],
      queuedEvents: [],
      eventsResolvedCount: 0,
      citizens: [],
      buildings: [],
      boats: [],
      orbs: [],
      anomalies: [],
      particles: [],
      floatingTexts: [],
      speechBubbles: [],
      ufos: [],
      missiles: [],
      glassCracks: 0,
      dishIntegrity: 100,
      rebellion: { active: false, startedAt: null, defeatedUfos: 0, progress: 0 },
      rebellionCoreHp: 3200,
      rebellionCoreMaxHp: 3200,
      chronicle: `${slotIndex + 1}号皿【${mapCfg.name}】开盖 · ${mapCfg.topologyTag}`,
      comboBanner: null,
      lawMilestoneMask: 0,
      extremeTimer: { ice: 0, heat: 0, spore: 0, crusade: 0, bubble: 0 },
      passiveTick: 0,
      boatSpawnTick: 0,
      battleTick: 0,
      ufoSpawnTick: 0,
      chatterTick: 0,
      eventTick: 16, // First event arrives quicker (~30s) so players see chain choices early!
      anomalyTick: 14,
      smogSeconds: 0,
    };
  }

  private createInitialState(mapId: MapId): GameState {
    const firstDish = this.createDishSlot(0, mapId);
    const mapsPlayed = this.meta.mapsPlayed.includes(mapId)
      ? [...this.meta.mapsPlayed]
      : [...this.meta.mapsPlayed, mapId];
    const metaStartFaith = 28 + Math.min(18, this.meta.unlockedAchievements.length);

    return {
      version: 4,
      phase: 'running',
      activeDishIndex: 0,
      unlockedDishSlots: 1,
      dishes: [firstDish],
      pipetteSample: null,

      mapId: firstDish.mapId,
      season: firstDish.season,
      seasonTimer: firstDish.seasonTimer,
      seasonsExperienced: firstDish.seasonsExperienced,
      timeSec: firstDish.timeSec,
      year: firstDish.year,
      era: firstDish.era,
      eraTimeSec: firstDish.eraTimeSec,
      filterRemainingSec: firstDish.filterRemainingSec,
      entropy: firstDish.entropy,
      smogLevel: firstDish.smogLevel,
      bridgeBuilt: firstDish.bridgeBuilt,
      overdriveTimer: firstDish.overdriveTimer,
      chillTimer: firstDish.chillTimer,
      pieTimer: firstDish.pieTimer,
      temperature: firstDish.temperature,
      radiation: firstDish.radiation,
      unrest: firstDish.unrest,
      schism: firstDish.schism,
      weather: firstDish.weather,
      weatherTimer: firstDish.weatherTimer,
      activeEvent: firstDish.activeEvent,
      seenEvents: firstDish.seenEvents,
      storyFlags: firstDish.storyFlags,
      eventsResolvedCount: firstDish.eventsResolvedCount,
      anomaliesOpened: 0,
      glassCracks: firstDish.glassCracks,
      dishIntegrity: firstDish.dishIntegrity,
      rebellion: firstDish.rebellion,
      rebellionCoreHp: firstDish.rebellionCoreHp,
      rebellionCoreMaxHp: firstDish.rebellionCoreMaxHp,
      chronicle: firstDish.chronicle,
      comboBanner: firstDish.comboBanner,

      speedMultiplier: 1,
      speed2xLocked: false,
      tiltedDropperId: null,
      dockPage: 0,
      achBranchTab: 'evolve',
      confirmResetMeta: false,
      faith: metaStartFaith,
      lifetimeFaith: metaStartFaith,
      endingsSeen: [...this.meta.endingsSeen],
      mapsPlayed,
      totalRuns: this.meta.totalRuns,
      selectedDropper: null,
      dropperCooldowns: this.emptyDropperRecord(),
      unlockedDroppers: [...this.meta.unlockedDroppers],
      labUpgrades: this.emptyLabUpgrades(),
      lawRerollCount: 0,
      activeLaws: [],
      pendingLawChoices: [],

      tutorialStep: this.meta.tutorialDone ? 0 : 1,
      guideModalOpen: false,
      achModalOpen: false,
      upgradeModalOpen: false,
      mapModalOpen: false,
      mapModalMode: 'switch',
      envDetailExpanded: false,

      citizens: firstDish.citizens,
      buildings: firstDish.buildings,
      boats: firstDish.boats,
      orbs: firstDish.orbs,
      anomalies: firstDish.anomalies,
      particles: firstDish.particles,
      floatingTexts: firstDish.floatingTexts,
      speechBubbles: firstDish.speechBubbles,
      ufos: firstDish.ufos,
      missiles: firstDish.missiles,
      eraserTrail: [],

      toasts: [],
      unlockedAchievements: [...this.meta.unlockedAchievements],
      achievementProgress: this.emptyAchievementProgress(),
      maxMutationLevel: {
        primitive: 1,
        oil_worker: 0,
        ghost: 0,
        arc: 0,
        mutant: 0,
        frostborn: 0,
        cyborg: 0,
        zealot: 0,
      },
      stats: {
        drops: 0,
        dropsByDropper: this.emptyDropperRecord(),
        thunderStrikes: 0,
        orbsCollected: 0,
        buildingsBuilt: 0,
        buildingsLost: 0,
        boatsArrived: 0,
        mutations: 0,
        ufosDestroyed: 0,
        glassTaps: 0,
        eraCleared: 0,
        combosTriggered: 0,
        crossDishTransfers: 0,
        totalPlaySec: 0,
      },
      shakeTimer: 0,
      shakeMag: 0,
      flashAlpha: 0,
      flashColor: '#fef08a',
      ending: null,
      muted: this.sfx.isMuted(),
      paused: false,
      nextEntityId: 1,
    };
  }

  activeDish(): DishSlotState {
    return this.state.dishes[this.state.activeDishIndex] ?? this.state.dishes[0];
  }

  private syncActiveDishToState(): void {
    const d = this.activeDish();
    this.terrain = this.dishTerrains[this.state.activeDishIndex] ?? this.dishTerrains[0];
    this.state.mapId = d.mapId;
    this.state.season = d.season;
    this.state.seasonTimer = d.seasonTimer;
    this.state.seasonsExperienced = d.seasonsExperienced;
    this.state.timeSec = d.timeSec;
    this.state.year = d.year;
    this.state.era = d.era;
    this.state.eraTimeSec = d.eraTimeSec;
    this.state.filterRemainingSec = d.filterRemainingSec;
    this.state.entropy = d.entropy;
    this.state.smogLevel = d.smogLevel;
    this.state.bridgeBuilt = d.bridgeBuilt;
    this.state.overdriveTimer = d.overdriveTimer;
    this.state.chillTimer = d.chillTimer;
    this.state.pieTimer = d.pieTimer;
    this.state.temperature = d.temperature;
    this.state.radiation = d.radiation;
    this.state.unrest = d.unrest;
    this.state.schism = d.schism;
    this.state.weather = d.weather;
    this.state.weatherTimer = d.weatherTimer;
    this.state.activeEvent = d.activeEvent;
    this.state.seenEvents = d.seenEvents;
    this.state.storyFlags = d.storyFlags;
    this.state.eventsResolvedCount = d.eventsResolvedCount;
    this.state.glassCracks = d.glassCracks;
    this.state.dishIntegrity = d.dishIntegrity;
    this.state.rebellion = d.rebellion;
    this.state.rebellionCoreHp = d.rebellionCoreHp;
    this.state.rebellionCoreMaxHp = d.rebellionCoreMaxHp;
    this.state.chronicle = d.chronicle;
    this.state.comboBanner = d.comboBanner;
    this.state.citizens = d.citizens;
    this.state.buildings = d.buildings;
    this.state.boats = d.boats;
    this.state.orbs = d.orbs;
    this.state.anomalies = d.anomalies;
    this.state.particles = d.particles;
    this.state.floatingTexts = d.floatingTexts;
    this.state.speechBubbles = d.speechBubbles;
    this.state.ufos = d.ufos;
    this.state.missiles = d.missiles;
  }

  private seedDish(d: DishSlotState, ter: DishTerrain): void {
    const startMut: MutationType =
      d.mapId === 'glacier_shatter'
        ? 'frostborn'
        : d.mapId === 'fungal_network'
          ? 'mutant'
          : 'primitive';

    ter.activeFactions.forEach((fac, idx) => {
      const center = ter.factionCenters[fac];
      if (idx === 0) {
        this.spawnBuildingIn(d, 'bonfire', fac, center.x, center.y);
      } else if (d.mapId === 'fungal_network' && idx === 1) {
        this.spawnBuildingIn(d, 'spore_hive', fac, center.x, center.y);
      } else if (d.mapId === 'ring_atoll' && fac === 'gamma') {
        this.spawnBuildingIn(d, 'totem', fac, center.x, center.y);
      } else {
        this.spawnBuildingIn(d, 'hut', fac, center.x, center.y);
      }
      const count = ter.activeFactions.length >= 4 ? 3 : 4;
      for (let i = 0; i < count; i++) {
        const pt = ter.pickPointInFaction(fac);
        this.spawnCitizenIn(d, ter, i === 0 ? startMut : 'primitive', fac, pt.x, pt.y);
      }
    });

    if (this.state.mapsPlayed.length >= 3) this.unlockAchievement('map_hopper');
    if (d.season === 'anomaly') this.unlockAchievement('season_chaos');
  }

  // ---------- Onboarding Tutorial & Guide ----------
  advanceTutorial(): void {
    if (this.state.tutorialStep === 0) return;
    this.sfx.playTap();
    if (this.state.tutorialStep >= 4) {
      this.skipTutorial();
    } else {
      this.state.tutorialStep += 1;
    }
  }

  skipTutorial(): void {
    this.state.tutorialStep = 0;
    this.meta.tutorialDone = true;
    this.saveMeta();
    this.sfx.playTap();
  }

  restartTutorial(): void {
    this.state.guideModalOpen = false;
    this.state.achModalOpen = false;
    this.state.upgradeModalOpen = false;
    this.state.mapModalOpen = false;
    this.state.tutorialStep = 1;
    this.sfx.playTap();
  }

  toggleGuideModal(open?: boolean): void {
    const next = open ?? !this.state.guideModalOpen;
    this.state.guideModalOpen = next;
    if (next) {
      this.state.achModalOpen = false;
      this.state.upgradeModalOpen = false;
      this.state.mapModalOpen = false;
    }
    this.sfx.playTap();
  }

  // ---------- Multi-Dish Workbench Controls ----------
  getNewDishCost(): number {
    const cur = this.state.dishes.length;
    if (cur === 1) return this.state.dishes.some((d) => d.era >= 1) ? 0 : 40;
    if (cur === 2) return this.state.dishes.some((d) => d.era >= 2) ? 0 : 85;
    return 999;
  }

  switchDish(index: number): void {
    if (index < 0 || index >= this.state.dishes.length) return;
    if (index === this.state.activeDishIndex) return;
    this.state.activeDishIndex = index;
    this.pointer.down = false;
    this.pointer.dragCitizenId = null;
    this.syncActiveDishToState();
    this.sfx.playTap();
  }

  openNewDishModal(): void {
    if (this.state.dishes.length >= 3) {
      this.pushInfoToast('工作台已摆满 3 只培养皿！', 'info');
      return;
    }
    const cost = this.getNewDishCost();
    if (cost > 0 && this.state.faith < cost) {
      this.sfx.playAlarm();
      this.pushInfoToast(`提前开新皿需 ${cost}★（或升至下一时代免费解锁）`, 'warn');
      return;
    }
    this.toggleMapModal(true, 'new_dish');
  }

  createSecondOrThirdDish(mapId: MapId): void {
    if (this.state.dishes.length >= 3) return;
    const cost = this.getNewDishCost();
    if (cost > 0 && !this.spendFaith(cost)) {
      this.sfx.playAlarm();
      this.pushInfoToast(`开新皿需要 ${cost}★`, 'warn');
      return;
    }
    const idx = this.state.dishes.length;
    const ter = new DishTerrain(mapId);
    const slot = this.createDishSlot(idx, mapId);
    this.dishTerrains.push(ter);
    this.state.dishes.push(slot);
    this.state.unlockedDishSlots = this.state.dishes.length;
    if (!this.state.mapsPlayed.includes(mapId)) {
      this.state.mapsPlayed.push(mapId);
    }
    this.seedDish(slot, ter);
    this.state.activeDishIndex = idx;
    this.state.mapModalOpen = false;
    // Unlock pipette dropper automatically when 2nd dish opens!
    if (!this.state.unlockedDroppers.includes('pipette')) {
      this.state.unlockedDroppers.push('pipette');
    }
    this.labPurchasesThisRun += 1;
    if (this.labPurchasesThisRun >= 4) this.unlockAchievement('lab_investor');
    this.syncActiveDishToState();
    this.saveMeta();
    this.sfx.playEraUp();
    this.pushInfoToast(`已开启 ${idx + 1} 号培养皿【${MAP_BY_ID[mapId].name}】！可用[移液]跨皿杂交`, 'good');
  }

  resetGame(incrementRun = true, nextMapId?: MapId): void {
    const targetMap = nextMapId ?? this.activeDish().mapId;
    if (incrementRun) {
      this.meta.totalYearsAllRuns += this.activeDish().year;
      this.meta.totalRuns += 1;
    }
    if (!this.meta.mapsPlayed.includes(targetMap)) {
      this.meta.mapsPlayed.push(targetMap);
    }
    this.meta.lastMapId = targetMap;
    this.saveMeta();

    this.totalDeaths = 0;
    this.airDropCount = 0;
    this.labPurchasesThisRun = 0;

    this.terrain = new DishTerrain(targetMap);
    this.dishTerrains = [this.terrain];
    this.state = this.createInitialState(targetMap);
    this.seedDish(this.state.dishes[0], this.dishTerrains[0]);
    this.syncActiveDishToState();
    this.sfx.playTap();
  }

  selectMap(mapId: MapId): void {
    if (this.state.mapModalMode === 'new_dish') {
      this.createSecondOrThirdDish(mapId);
      return;
    }
    this.state.mapModalOpen = false;
    this.resetGame(true, mapId);
    this.pushInfoToast(`已切换培养皿：【${MAP_BY_ID[mapId].name}】`, 'info');
  }

  selectRandomMap(): void {
    const used = this.state.dishes.map((d) => d.mapId);
    const fresh = MAPS.filter((m) => !used.includes(m.id));
    const pool = fresh.length > 0 ? fresh : MAPS.filter((m) => m.id !== this.activeDish().mapId);
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? MAPS[0];
    this.selectMap(chosen.id);
  }

  hasLaw(lawId: LawId): boolean {
    return this.state.activeLaws.includes(lawId);
  }

  isDropperUnlocked(id: DropperId): boolean {
    return this.state.unlockedDroppers.includes(id);
  }

  isSeaFrozenIn(d: DishSlotState): boolean {
    if (d.mapId === 'volcanic_rift') return false;
    const threshold = d.mapId === 'glacier_shatter' ? -4 : this.hasLaw('frozen_strait') ? 0 : -10;
    return d.temperature <= threshold;
  }

  isSeaFrozen(): boolean {
    return this.isSeaFrozenIn(this.activeDish());
  }

  maxCitizensCap(): number {
    return BASE_MAX_CITIZENS + this.state.labUpgrades.thermostat * 5;
  }

  getDropperCost(id: DropperId): number {
    const cfg = DROPPER_BY_ID[id];
    if (id === 'eraser') return this.activeDish().rebellion.active ? 32 : cfg.costFaith;
    if (id === 'pipette') return this.state.pipetteSample ? 0 : cfg.costFaith; // Free to inject once sucked!
    const used = this.state.stats.dropsByDropper[id] || 0;
    const step = this.hasLaw('star_austerity') ? 0.06 : 0.12;
    const discount = this.hasLaw('star_austerity') ? 0.78 : 1;
    const mult = Math.min(3.0, 1 + used * step);
    return Math.max(4, Math.round(cfg.costFaith * mult * discount));
  }

  getLabUpgradeCost(id: LabUpgradeId): number {
    const cfg = LAB_UPGRADE_BY_ID[id];
    const lv = this.state.labUpgrades[id] || 0;
    const discount = this.hasLaw('puppet_council') ? 0.85 : 1;
    return Math.max(10, Math.round(cfg.baseCost * Math.pow(cfg.costScale, lv) * discount));
  }

  getLawRerollCost(): number {
    return Math.round(25 * Math.pow(1.65, this.state.lawRerollCount));
  }

  hasAffordableLabUpgrade(): boolean {
    return LAB_UPGRADES.some((u) => {
      const lv = this.state.labUpgrades[u.id] || 0;
      return lv < u.maxLevel && this.state.faith >= this.getLabUpgradeCost(u.id);
    });
  }

  getVisibleEventChoices(evId: DishEventId): DishEventChoice[] {
    const ev = EVENT_BY_ID[evId];
    const m = this.activeDish().mapId;
    return ev.choices.filter((ch) => !ch.mapOnly || ch.mapOnly === m);
  }

  getObjectiveText(): string {
    const d = this.activeDish();
    if (d.rebellion.active) {
      return `🚨 破壁终局：点选【橡皮擦】划掉红飞碟与炮台！压制 ${Math.round(d.rebellion.progress * 100)}% · 皿体 ${Math.round(d.dishIntegrity)}%`;
    }
    if (this.state.pipetteSample) {
      return `🧪 移液管含【${this.state.pipetteSample.label}】：切到另一只培养皿点击陆地即可杂交爆熵！`;
    }
    const eraCfg = ERAS[d.era];
    return `🎯 ${eraCfg.objectiveHint}`;
  }

  setSpeed(mult: SpeedMultiplier): void {
    if ((mult === 2 || mult === 3) && this.state.speed2xLocked) {
      this.sfx.playAlarm();
      this.addFloatingText(this.dish.viewWidth - 54, this.dish.cy + this.dish.radius + 18, '加速被红飞碟锁死!用橡皮擦划它', '#fda4af', true);
      return;
    }
    this.state.speedMultiplier = mult;
    this.state.paused = mult === 0;
    if (mult === 3) this.unlockAchievement('speed_demon');
    this.sfx.playTap();
  }

  toggleMute(): void {
    this.state.muted = !this.state.muted;
    this.sfx.setMuted(this.state.muted);
    if (!this.state.muted) this.sfx.playTap();
  }

  toggleAchModal(open?: boolean): void {
    const next = open ?? !this.state.achModalOpen;
    this.state.achModalOpen = next;
    if (next) {
      this.state.upgradeModalOpen = false;
      this.state.mapModalOpen = false;
      this.state.guideModalOpen = false;
    }
    this.state.confirmResetMeta = false;
    this.sfx.playTap();
  }

  toggleUpgradeModal(open?: boolean): void {
    const next = open ?? !this.state.upgradeModalOpen;
    this.state.upgradeModalOpen = next;
    if (next) {
      this.state.achModalOpen = false;
      this.state.mapModalOpen = false;
      this.state.guideModalOpen = false;
    }
    this.sfx.playTap();
  }

  toggleMapModal(open?: boolean, mode: 'switch' | 'new_dish' = 'switch'): void {
    const next = open ?? !this.state.mapModalOpen;
    this.state.mapModalMode = mode;
    this.state.mapModalOpen = next;
    if (next) {
      this.state.achModalOpen = false;
      this.state.upgradeModalOpen = false;
      this.state.guideModalOpen = false;
    }
    this.sfx.playTap();
  }

  setAchBranch(branch: AchievementBranch): void {
    this.state.achBranchTab = branch;
    this.state.confirmResetMeta = false;
    this.sfx.playTap();
  }

  requestResetMeta(): void {
    if (!this.state.confirmResetMeta) {
      this.state.confirmResetMeta = true;
      this.sfx.playTap();
    } else {
      this.resetMetaProgress();
    }
  }

  cycleDockPage(dir: -1 | 1): void {
    const next = ((this.state.dockPage + dir + 3) % 3) as 0 | 1 | 2;
    this.state.dockPage = next;
    this.sfx.playTap();
  }

  selectDropper(id: DropperId): void {
    if (!this.isDropperUnlocked(id)) {
      const cfg = DROPPER_BY_ID[id];
      const ach = cfg.unlockAchId ? ACHIEVEMENT_BY_ID[cfg.unlockAchId] : null;
      this.sfx.playTap();
      const eraTxt = cfg.unlockEra !== undefined ? `升至第 ${cfg.unlockEra + 1} 时代自动解锁` : '';
      const achTxt = ach ? `或达成《${ach.title}》提前解锁` : '';
      this.pushInfoToast(`【${cfg.name}】未解锁：${eraTxt}${eraTxt && achTxt ? '，' : ''}${achTxt}`, 'warn');
      return;
    }
    this.state.selectedDropper = this.state.selectedDropper === id ? null : id;
    this.sfx.playTap();
  }

  private spendFaith(cost: number): boolean {
    if (this.state.faith < cost) return false;
    this.state.faith = Math.max(0, this.state.faith - cost);
    if (this.state.faith <= 4) this.unlockAchievement('star_broke');
    return true;
  }

  buyLabUpgrade(id: LabUpgradeId): void {
    const cfg = LAB_UPGRADE_BY_ID[id];
    const lv = this.state.labUpgrades[id] || 0;
    if (lv >= cfg.maxLevel) return;
    const cost = this.getLabUpgradeCost(id);
    if (!this.spendFaith(cost)) {
      this.sfx.playAlarm();
      this.pushInfoToast(`星数不足：需要 ${cost}★`, 'warn');
      return;
    }

    this.state.labUpgrades[id] = lv + 1;
    this.labPurchasesThisRun += 1;
    this.sfx.playLawPick();
    this.adapter.vibrateLight();
    const d = this.activeDish();

    if (id === 'glass_armor') {
      d.dishIntegrity = Math.min(100, d.dishIntegrity + 20);
      d.chronicle = `强化玻璃壁 Lv.${lv + 1}：皿体完整度修复至 ${Math.round(d.dishIntegrity)}%。`;
    } else if (id === 'catalyst') {
      const eraBonus = [95, 240, 680, 980][d.era];
      this.addEntropyIn(d, eraBonus, WORLD_HALF, WORLD_HALF);
      const pt = this.terrain.pickRandomPlayablePoint();
      this.spawnCitizenIn(d, this.terrain, 'primitive', this.terrain.factionAt(pt.x, pt.y), pt.x, pt.y);
      this.spawnBurstIn(d, WORLD_HALF, WORLD_HALF, '#4ade80', 18, 'spark');
      d.chronicle = `注入纪元催熟液：${cost}★ 转化为 +${eraBonus}◈！`;
    } else {
      d.chronicle = `实验室升级【${cfg.name} Lv.${lv + 1}】：${cfg.desc}`;
    }

    const sample = d.citizens[0];
    if (sample) this.addSpeechBubbleIn(d, sample.x, sample.y - 7, pickContextLine('upgrade'));
    if (this.labPurchasesThisRun >= 4) this.unlockAchievement('lab_investor');
    this.syncActiveDishToState();
  }

  rerollLaws(): void {
    if (this.state.pendingLawChoices.length === 0) return;
    const cost = this.getLawRerollCost();
    if (!this.spendFaith(cost)) {
      this.sfx.playAlarm();
      this.pushInfoToast(`重随法则需要 ${cost}★`, 'warn');
      return;
    }
    this.state.lawRerollCount += 1;
    const remaining = LAWS.filter(
      (l) => !this.state.activeLaws.includes(l.id) && !this.state.pendingLawChoices.includes(l.id),
    );
    const pool = remaining.length >= 3 ? remaining : LAWS.filter((l) => !this.state.activeLaws.includes(l.id));
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    this.state.pendingLawChoices = shuffled.slice(0, 3).map((l) => l.id);
    this.sfx.playEraUp();
    this.unlockAchievement('law_reroller');
    this.activeDish().chronicle = `花费 ${cost}★ 重随了一批文明法则选项。`;
    this.syncActiveDishToState();
  }

  pickLaw(lawId: LawId): void {
    if (!this.state.pendingLawChoices.includes(lawId)) return;
    if (!this.state.activeLaws.includes(lawId)) this.state.activeLaws.push(lawId);
    this.state.pendingLawChoices = [];
    this.sfx.playLawPick();
    const cfg = LAW_BY_ID[lawId];
    const d = this.activeDish();
    d.chronicle = `法则生效【${cfg.name}】：${cfg.desc}`;
    this.addFloatingTextIn(d, WORLD_HALF, WORLD_HALF - 16, `法则：${cfg.name}`, cfg.color);
    this.adapter.vibrateLight();

    if (lawId === 'beyond_glass') {
      d.entropy += 90;
    } else if (lawId === 'hollow_landmark') {
      const p = this.terrain.pickRandomPlayablePoint();
      this.spawnBuildingIn(d, 'ppt_tower', this.terrain.factionAt(p.x, p.y), p.x, p.y);
      this.unlockAchievement('draw_first');
    } else if (lawId === 'iron_arms') {
      for (const c of d.citizens) {
        if (c.mutation === 'primitive' && Math.random() < 0.4) this.mutateCitizenIn(d, c, 'oil_worker');
      }
    } else if (lawId === 'frozen_strait') {
      d.temperature = Math.min(d.temperature, -4);
    }
    this.syncActiveDishToState();
  }

  resolveDishEvent(choiceId: string): void {
    const d = this.activeDish();
    const evId = d.activeEvent;
    if (!evId) return;
    const choice = this.getVisibleEventChoices(evId).find((c) => c.id === choiceId);
    if (!choice) return;

    if (choice.costFaith && choice.costFaith > 0) {
      if (!this.spendFaith(choice.costFaith)) {
        this.sfx.playAlarm();
        this.pushInfoToast(`星数不足！该选项需 ${choice.costFaith}★`, 'warn');
        return;
      }
    }

    d.activeEvent = null;
    d.eventsResolvedCount += 1;
    this.sfx.playLawPick();
    this.adapter.vibrateLight();

    const ter = this.terrain;
    const yieldMult = 1 + this.state.labUpgrades.scanner * 0.22;

    const aftermath = applyEventChoice(evId, choiceId, {
      mapId: d.mapId,
      yieldMult,
      addFaith: (n) => this.addFaithIn(d, n, WORLD_HALF, WORLD_HALF),
      addEntropy: (n) => this.addEntropyIn(d, n, WORLD_HALF, WORLD_HALF),
      addFlag: (flag: StoryFlag) => {
        if (!d.storyFlags.includes(flag)) d.storyFlags.push(flag);
      },
      queueFollowup: (nextEv, delaySec, reason) => {
        if (!d.queuedEvents.some((q) => q.eventId === nextEv)) {
          d.queuedEvents.push({ eventId: nextEv, delaySec, reason });
        }
      },
      spawnCitizen: (m, count = 1) => {
        for (let i = 0; i < count; i++) {
          const pt = ter.pickRandomPlayablePoint();
          this.spawnCitizenIn(d, ter, m, ter.factionAt(pt.x, pt.y), pt.x, pt.y);
        }
      },
      mutateAny: (from, to, count) => {
        let done = 0;
        for (const c of d.citizens) {
          if (done >= count) break;
          if ((from === null || c.mutation === from) && c.mutation !== to) {
            this.mutateCitizenIn(d, c, to);
            done += 1;
          }
        }
        if (done === 0) {
          const pt = ter.pickRandomPlayablePoint();
          this.spawnCitizenIn(d, ter, to, ter.factionAt(pt.x, pt.y), pt.x, pt.y);
        }
      },
      spawnBuilding: (b) => {
        const pt = ter.pickRandomPlayablePoint();
        this.spawnBuildingIn(d, b, ter.factionAt(pt.x, pt.y), pt.x, pt.y);
      },
      setWeather: (w) => this.setWeatherIn(d, w),
      shiftTemp: (delta) => {
        d.temperature = Math.max(-30, Math.min(80, d.temperature + delta));
      },
      shiftRad: (delta) => {
        d.radiation = Math.max(0, Math.min(100, d.radiation + delta));
      },
      shiftUnrest: (delta) => {
        d.unrest = Math.max(0, Math.min(100, d.unrest + delta));
      },
      shiftSchism: (delta) => {
        d.schism = Math.max(0, Math.min(100, d.schism + delta));
      },
      shiftSmog: (delta) => {
        d.smogLevel = Math.max(0, Math.min(1, d.smogLevel + delta));
      },
      shiftIntegrity: (delta) => {
        d.dishIntegrity = Math.max(0, Math.min(100, d.dishIntegrity + delta));
      },
      addCracks: (n) => {
        d.glassCracks = Math.min(4, d.glassCracks + n);
      },
      setPieTimer: (sec) => {
        d.pieTimer = Math.max(d.pieTimer, sec);
      },
      launchRaids: () => this.launchCrossFactionMovement(d, ter),
      shiftSeason: () => this.shiftSeasonIn(d, true),
      playThunder: () => {
        this.sfx.playThunder();
        this.triggerShake(0.24, 5, '#fef08a');
      },
      unlockAch: (id) => this.unlockAchievement(id),
    });

    d.chronicle = aftermath;
    const speaker = d.citizens[Math.floor(Math.random() * d.citizens.length)];
    if (speaker) this.addSpeechBubbleIn(d, speaker.x, speaker.y - 7, pickContextLine('event_good'));
    if (d.eventsResolvedCount >= 6) this.unlockAchievement('event_veteran');
    this.checkSpeciesAchievements(d);
    this.syncActiveDishToState();
  }

  // ---------- Coordinates ----------
  updateDishTransform(cx: number, cy: number, radius: number, viewWidth: number, viewHeight: number): void {
    this.dish = { cx, cy, radius, viewWidth, viewHeight };
  }

  screenToWorld(sx: number, sy: number): { wx: number; wy: number } {
    const scale = this.dish.radius / WORLD_RADIUS;
    return {
      wx: WORLD_HALF + (sx - this.dish.cx) / scale,
      wy: WORLD_HALF + (sy - this.dish.cy) / scale,
    };
  }

  worldToScreen(wx: number, wy: number): { sx: number; sy: number } {
    const scale = this.dish.radius / WORLD_RADIUS;
    return {
      sx: this.dish.cx + (wx - WORLD_HALF) * scale,
      sy: this.dish.cy + (wy - WORLD_HALF) * scale,
    };
  }

  // ---------- Pointer / Touch God Actions ----------
  onDishPointerDown(sx: number, sy: number, pointerType?: string): void {
    if (
      this.state.phase === 'ending' ||
      this.state.tutorialStep > 0 ||
      this.state.guideModalOpen ||
      this.state.achModalOpen ||
      this.state.upgradeModalOpen ||
      this.state.mapModalOpen ||
      this.state.pendingLawChoices.length > 0 ||
      this.activeDish().activeEvent !== null
    ) {
      return;
    }

    const d = this.activeDish();
    const isTouch = pointerType === 'touch';
    const aimOffsetY = isTouch ? -38 : 0;

    // Eraser works everywhere on screen (can directly swipe UFOs, missiles, padlocks, or dish hazards!)
    if (this.state.selectedDropper === 'eraser') {
      this.pointer.down = true;
      this.pointer.screenX = sx;
      this.pointer.screenY = sy;
      this.state.eraserTrail.push({ sx, sy: sy + aimOffsetY, life: 0.35 });
      this.useEraserOnScreen(sx, sy + aimOffsetY, false);
      return;
    }

    if (d.rebellion.active) {
      const hitUfo = this.findUfoAtScreen(d, sx, sy, 36);
      if (hitUfo) {
        if (this.state.selectedDropper === 'bolt' && this.canAffordDropper('bolt')) {
          this.damageUfo(d, hitUfo, 115, true);
          this.consumeDropper('bolt');
          this.sfx.playThunder();
          return;
        }
        this.damageUfo(d, hitUfo, 34, false);
        this.sfx.playTap();
        this.adapter.vibrateLight();
        return;
      }
    }

    const { wx, wy } = this.screenToWorld(sx, sy + aimOffsetY);
    const inside = this.terrain.isInsideDish(wx, wy);

    this.pointer = {
      down: true,
      screenX: sx,
      screenY: sy,
      aimWorldX: wx,
      aimWorldY: wy,
      insideDish: inside,
      holdingSec: 0,
      dragCitizenId: null,
    };

    if (!inside) return;

    if (!this.state.selectedDropper) {
      if (this.openAnomalyNear(d, wx, wy, 12)) {
        this.pointer.down = false;
        return;
      }
      const magnetRadius = Math.round(16 * (1 + this.state.labUpgrades.lens * 0.24));
      this.collectOrbsNear(d, wx, wy, magnetRadius);
      const grabbed = this.findNearestCitizen(d, wx, wy, 10);
      if (grabbed) {
        grabbed.heldByGod = true;
        this.pointer.dragCitizenId = grabbed.id;
        this.sfx.playTap();
        this.adapter.vibrateLight();
      }
    }
  }

  onDishPointerMove(sx: number, sy: number, pointerType?: string): void {
    if (!this.pointer.down) return;
    const d = this.activeDish();
    const isTouch = pointerType === 'touch';
    const aimOffsetY = isTouch ? -38 : 0;

    // Eraser swipe trail slices missiles & UFOs smoothly while dragging!
    if (this.state.selectedDropper === 'eraser') {
      this.state.eraserTrail.push({ sx, sy: sy + aimOffsetY, life: 0.35 });
      if (this.state.eraserTrail.length > 26) this.state.eraserTrail.shift();
      // Free missile slice during drag, and periodic UFO hit
      for (let i = d.missiles.length - 1; i >= 0; i--) {
        if (Math.hypot(d.missiles[i].x - sx, d.missiles[i].y - (sy + aimOffsetY)) < 30) {
          d.missiles.splice(i, 1);
          this.addFloatingTextIn(d, sx, sy - 10, '擦除导弹!', '#f9a8d4', true);
        }
      }
      if (this.eraserSwipeCooldown <= 0) {
        const hitUfo = this.findUfoAtScreen(d, sx, sy + aimOffsetY, 36);
        if (hitUfo) {
          this.eraserSwipeCooldown = 0.45;
          this.useEraserOnScreen(sx, sy + aimOffsetY, true);
        }
      }
      return;
    }

    const { wx, wy } = this.screenToWorld(sx, sy + aimOffsetY);
    this.pointer.screenX = sx;
    this.pointer.screenY = sy;
    this.pointer.aimWorldX = wx;
    this.pointer.aimWorldY = wy;
    this.pointer.insideDish = this.terrain.isInsideDish(wx, wy);

    if (!this.state.selectedDropper) {
      const magnetRadius = Math.round(17 * (1 + this.state.labUpgrades.lens * 0.24));
      this.collectOrbsNear(d, wx, wy, magnetRadius);
      if (this.pointer.dragCitizenId) {
        const c = d.citizens.find((it) => it.id === this.pointer.dragCitizenId);
        if (c && this.terrain.isInsideDish(wx, wy)) {
          c.x = wx;
          c.y = wy;
          c.targetX = wx;
          c.targetY = wy;
        }
      }
    }
  }

  onDishPointerUp(sx: number, sy: number, pointerType?: string): void {
    if (!this.pointer.down) return;
    const d = this.activeDish();
    const isTouch = pointerType === 'touch';
    const aimOffsetY = isTouch ? -38 : 0;
    const { wx, wy } = this.screenToWorld(sx, sy + aimOffsetY);
    const heldId = this.pointer.dragCitizenId;

    this.pointer.down = false;
    this.pointer.dragCitizenId = null;

    if (this.state.selectedDropper === 'eraser') return;

    if (heldId) {
      const c = d.citizens.find((it) => it.id === heldId);
      if (c) {
        c.heldByGod = false;
        const oldFac = c.faction;
        const targetFac = this.terrain.factionAt(wx, wy);
        if (!this.terrain.isWalkable(wx, wy, d.bridgeBuilt, this.isSeaFrozenIn(d))) {
          const safe = this.terrain.pickPointInFaction(targetFac);
          c.x = safe.x;
          c.y = safe.y;
        } else {
          c.x = wx;
          c.y = wy;
        }
        c.targetX = c.x;
        c.targetY = c.y;
        c.faction = targetFac;

        if (targetFac !== oldFac) {
          this.airDropCount += 1;
          const entGain = this.hasLaw('air_drop_lore') ? 26 : 12;
          this.addEntropyIn(d, entGain, c.x, c.y);
          d.schism = Math.min(100, d.schism + 7);
          this.addSpeechBubbleIn(d, c.x, c.y - 6, pickContextLine('airdrop'));
          this.state.stats.boatsArrived += 1;
          this.unlockAchievement('cross_island_migration');
          if (this.airDropCount >= 2) this.unlockAchievement('borrow_fire');
          this.sfx.playOrb();
        }
      }
      return;
    }

    if (this.state.selectedDropper) {
      if (this.terrain.isInsideDish(wx, wy)) {
        this.applyDropper(this.state.selectedDropper, wx, wy);
      }
      return;
    }

    if (this.pointer.holdingSec < 0.25 && this.terrain.isInsideDish(wx, wy)) {
      if (this.openAnomalyNear(d, wx, wy, 14)) return;
      const magnetRadius = Math.round(22 * (1 + this.state.labUpgrades.lens * 0.24));
      const collected = this.collectOrbsNear(d, wx, wy, magnetRadius);
      if (!collected) {
        this.addFaithIn(d, 1, wx, wy);
        this.spawnBurstIn(d, wx, wy, '#fef08a', 4, 'spark');
        this.sfx.playTap();
      }
    }
  }

  // ---------- 18 Droppers + 7 Physical/Chemical Combos ----------
  canAffordDropper(id: DropperId): boolean {
    return this.state.dropperCooldowns[id] <= 0 && this.state.faith >= this.getDropperCost(id);
  }

  private consumeDropper(id: DropperId): void {
    const cfg = DROPPER_BY_ID[id];
    const cost = this.getDropperCost(id);
    const penalty = this.state.tiltedDropperId === id ? 1.8 : 1;
    const cdReduce = Math.max(0.45, 1 - this.state.labUpgrades.injector * 0.1);
    if (cost > 0) this.spendFaith(cost);
    this.state.dropperCooldowns[id] = cfg.cooldownSec * penalty * cdReduce;
    this.state.stats.drops += 1;
    this.state.stats.dropsByDropper[id] += 1;
  }

  private triggerCombo(d: DishSlotState, title: string, color: string, entBonus: number, faithBonus: number, wx: number, wy: number): void {
    const boost = 1 + this.state.labUpgrades.injector * 0.15;
    const e = Math.round(entBonus * boost);
    const f = Math.round(faithBonus * boost);
    this.state.stats.combosTriggered += 1;
    if (e > 0) this.addEntropyIn(d, e, wx, wy - 8);
    if (f > 0) this.addFaithIn(d, f, wx, wy + 2);
    d.comboBanner = { text: `${title}  ${e > 0 ? `+${e}◈` : ''} ${f > 0 ? `+${f}★` : ''}`.trim(), color, timer: 3.4 };
    d.chronicle = `⚡ 连锁反应【${title}】触发！`;
    this.triggerShake(0.22, 4.5, color);
    this.spawnBurstIn(d, wx, wy, color, 20, 'spark');
    this.spawnBurstIn(d, wx, wy, color, 1, 'ring');
    const c = this.findNearestCitizen(d, wx, wy, 30);
    if (c) this.addSpeechBubbleIn(d, c.x, c.y - 8, pickContextLine('combo'));
    this.sfx.playEraUp();
  }

  private applyDropper(id: DropperId, wx: number, wy: number): void {
    const d = this.activeDish();
    const cost = this.getDropperCost(id);
    if (this.state.dropperCooldowns[id] > 0) {
      this.addFloatingTextIn(d, wx, wy - 6, '冷却中', '#94a3b8');
      return;
    }
    if (this.state.faith < cost) {
      this.addFloatingTextIn(d, wx, wy - 6, `缺星数(${cost}★)`, '#fda4af');
      this.sfx.playTap();
      return;
    }

    // Special: Cross-Dish Pipette (2-step suck -> inject!)
    if (id === 'pipette') {
      this.applyPipette(d, wx, wy);
      return;
    }

    this.consumeDropper(id);
    this.adapter.vibrateLight();
    const fac = this.terrain.factionAt(wx, wy);
    const landPt = this.terrain.isWalkable(wx, wy, false, false) ? { x: wx, y: wy } : this.terrain.pickPointInFaction(fac);
    const mutBonus = this.state.labUpgrades.injector * 0.12 + (d.season === 'anomaly' ? 0.25 : 0);

    switch (id) {
      case 'spark': {
        this.sfx.playDrop('spark');
        d.temperature = Math.min(80, d.temperature + 1.8);
        this.spawnBurstIn(d, landPt.x, landPt.y, '#fde047', 12, 'spark');
        this.spawnCitizenIn(d, this.terrain, 'primitive', fac, landPt.x + (Math.random() - 0.5) * 6, landPt.y + (Math.random() - 0.5) * 6);
        if (d.citizens.length < this.maxCitizensCap() && Math.random() < (d.season === 'spring' ? 0.65 : 0.45)) {
          this.spawnCitizenIn(d, this.terrain, 'primitive', fac, landPt.x + (Math.random() - 0.5) * 8, landPt.y + (Math.random() - 0.5) * 8);
        }
        const huts = d.buildings.filter((b) => b.faction === fac && b.type === 'hut').length;
        if (huts < 4 && Math.random() < 0.52) this.spawnBuildingIn(d, 'hut', fac, landPt.x, landPt.y);
        this.addEntropyIn(d, 4, landPt.x, landPt.y);
        d.factionPower[fac] += 6;
        this.unlockAchievement('first_flame');
        if (d.buildings.filter((b) => b.type === 'hut').length >= 6) this.unlockAchievement('lights_still_on');

        // COMBO 1: Spark near Refinery -> 💥 油火爆燃!
        const nearOil = d.buildings.find((b) => b.type === 'refinery' && Math.hypot(b.x - landPt.x, b.y - landPt.y) < 22);
        if (nearOil) {
          d.temperature = Math.min(80, d.temperature + 6);
          d.smogLevel = Math.min(1, d.smogLevel + 0.18);
          this.triggerCombo(d, '💥 油火爆燃', '#f97316', 36, 0, landPt.x, landPt.y);
        }
        break;
      }

      case 'oil': {
        this.sfx.playDrop('oil');
        d.temperature = Math.min(80, d.temperature + (d.mapId === 'volcanic_rift' ? 6 : 4));
        this.spawnBurstIn(d, landPt.x, landPt.y, '#64748b', 16, 'smoke');
        this.spawnBuildingIn(d, 'refinery', fac, landPt.x, landPt.y);
        d.smogLevel = Math.min(1, d.smogLevel + 0.24);
        d.unrest = Math.min(100, d.unrest + 6);
        let mutated = 0;
        for (const c of d.citizens) {
          if (Math.hypot(c.x - landPt.x, c.y - landPt.y) < 25 + mutBonus * 14 && c.mutation === 'primitive') {
            this.mutateCitizenIn(d, c, 'oil_worker');
            mutated += 1;
          }
        }
        if (mutated === 0) this.spawnCitizenIn(d, this.terrain, 'oil_worker', fac, landPt.x + 3, landPt.y + 3);
        this.addEntropyIn(d, d.mapId === 'volcanic_rift' ? 14 : 10, landPt.x, landPt.y);
        d.factionPower[fac] += 15;
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 8, pickContextLine('oil'));
        this.unlockAchievement('chimney_taller');

        // COMBO 1b: Oil near Bonfire -> 💥 油火爆燃!
        const nearFire = d.buildings.find((b) => b.type === 'bonfire' && Math.hypot(b.x - landPt.x, b.y - landPt.y) < 24);
        if (nearFire) {
          this.triggerCombo(d, '💥 篝火引燃黑油', '#f97316', 38, 0, landPt.x, landPt.y);
        }
        break;
      }

      case 'totem': {
        this.sfx.playDrop('totem');
        this.spawnBuildingIn(d, 'totem', fac, landPt.x, landPt.y);
        this.spawnBurstIn(d, landPt.x, landPt.y, '#facc15', 16, 'spark');
        d.schism = Math.min(100, d.schism + (d.mapId === 'ring_atoll' ? 18 : 14));
        let z = 0;
        for (const c of d.citizens) {
          if (z < 2 && Math.hypot(c.x - landPt.x, c.y - landPt.y) < 26 && c.mutation === 'primitive') {
            this.mutateCitizenIn(d, c, 'zealot');
            z += 1;
          }
        }
        if (z === 0) this.spawnCitizenIn(d, this.terrain, 'zealot', fac, landPt.x + 3, landPt.y + 2);
        this.launchCrossFactionMovement(d, this.terrain);
        this.addEntropyIn(d, 13, landPt.x, landPt.y);
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 9, pickContextLine('totem'));
        this.unlockAchievement('borrow_fire');
        if (d.buildings.filter((b) => b.type === 'totem').length >= 2) this.unlockAchievement('left_right_feud');

        // COMBO 4b: Totem near Monolith -> ⚔ 圣地共鸣
        const nearMono = d.buildings.find((b) => b.type === 'monolith' && Math.hypot(b.x - landPt.x, b.y - landPt.y) < 28);
        if (nearMono) {
          this.triggerCombo(d, '⚔ 奇观圣地共鸣', '#facc15', 52, 10, landPt.x, landPt.y);
        }
        break;
      }

      case 'bolt': {
        this.sfx.playThunder();
        this.state.stats.thunderStrikes += 1;
        d.temperature = Math.min(80, d.temperature + 3);
        d.radiation = Math.min(100, d.radiation + 6);
        this.triggerShake(0.24, 5.5, '#fef08a');
        this.spawnBurstIn(d, wx, wy, '#38bdf8', 18, 'spark');
        this.spawnBurstIn(d, wx, wy, '#fef08a', 1, 'ring');

        if (d.rebellion.active) {
          this.damageRebellionCore(d, 145, wx, wy);
          const sp = this.worldToScreen(wx, wy);
          const ufo = this.findUfoAtScreen(d, sp.sx, sp.sy, 76);
          if (ufo) this.damageUfo(d, ufo, 95, true);
        }

        let zapped = 0;
        let hitMutant = false;
        for (const c of d.citizens) {
          if (Math.hypot(c.x - wx, c.y - wy) < 24) {
            zapped += 1;
            const survive = Math.min(0.95, (this.hasLaw('arc_baptism') ? 0.88 : 0.68) + mutBonus * 0.25);
            if (Math.random() < survive) {
              if (c.mutation === 'mutant') hitMutant = true;
              const nextMut: MutationType = c.mutation === 'oil_worker' || c.mutation === 'mutant' ? 'cyborg' : 'arc';
              this.mutateCitizenIn(d, c, nextMut);
              if (nextMut === 'cyborg') this.unlockAchievement('flesh_beta');
              this.addSpeechBubbleIn(d, c.x, c.y - 6, pickContextLine('bolt'));
            } else {
              this.killCitizenIn(d, c, true);
            }
          }
        }
        this.addEntropyIn(d, 11 + zapped * 3, wx, wy);
        if (zapped > 0) this.unlockAchievement('smite_test');

        // COMBO 3: Bolt hitting Spore/Mutant -> ⚡ 基因过载!
        const nearSpore = d.buildings.find((b) => b.type === 'spore_hive' && Math.hypot(b.x - wx, b.y - wy) < 26);
        if (hitMutant || nearSpore) {
          this.triggerCombo(d, '⚡ 雷击基因过载', '#38bdf8', 48, 0, wx, wy);
        } else {
          const nearOil = d.buildings.find((b) => b.type === 'refinery' && Math.hypot(b.x - wx, b.y - wy) < 22);
          if (nearOil) this.triggerCombo(d, '💥 雷火油厂爆燃', '#f97316', 42, 0, wx, wy);
        }
        break;
      }

      case 'chill': {
        this.sfx.playDrop('chill');
        const wasHot = d.temperature >= 40;
        d.chillTimer = 16;
        d.temperature = Math.max(-30, d.temperature - 14);
        d.smogLevel = Math.max(0, d.smogLevel - 0.42);
        d.radiation = Math.max(0, d.radiation - 10);
        d.unrest = Math.max(0, d.unrest - 18);
        for (const c of d.citizens) {
          c.fatigue = Math.max(0, c.fatigue - 55);
          if (d.temperature <= -4 && c.mutation === 'primitive' && Math.random() < 0.42 + mutBonus * 0.3) {
            this.mutateCitizenIn(d, c, 'frostborn');
            this.unlockAchievement('cold_adapted');
          }
        }
        const cleared = d.missiles.length;
        d.missiles = [];
        this.spawnBurstIn(d, wx, wy, '#67e8f9', 22, 'pixel');
        this.addFaithIn(d, 6 + cleared * 6, wx, wy);
        this.addSpeechBubbleIn(d, wx, wy - 7, pickContextLine('chill'));
        this.unlockAchievement('decent_cooling');

        // COMBO 2: Chill on Hot dish (>=40°C) or Crater -> ❄ 热冲击凝晶!
        const nearHot = wasHot || d.buildings.some((b) => (b.type === 'crater' || b.type === 'refinery') && Math.hypot(b.x - wx, b.y - wy) < 22);
        if (nearHot) {
          d.unrest = Math.max(0, d.unrest - 14);
          this.triggerCombo(d, '❄ 热冲击凝晶', '#67e8f9', 34, 18, wx, wy);
        }
        break;
      }

      case 'bridge': {
        this.sfx.playDrop('bridge');
        d.bridgeBuilt = true;
        for (const sp of this.terrain.bridges) {
          this.spawnBuildingIn(d, 'bridge_post', this.terrain.factionAt(sp.from.x, sp.from.y), sp.from.x, sp.from.y);
          this.spawnBuildingIn(d, 'bridge_post', this.terrain.factionAt(sp.to.x, sp.to.y), sp.to.x, sp.to.y);
        }
        this.spawnBurstIn(d, WORLD_HALF, WORLD_HALF, '#d97706', 18, 'pixel');
        this.addEntropyIn(d, 26, WORLD_HALF, WORLD_HALF - 4);
        d.chronicle = '跨水木桥落成：各族群正式打通陆路，冲突与产熵 +28%！';
        this.unlockAchievement('left_right_feud');
        break;
      }

      case 'ghost_furnace': {
        this.sfx.playDrop('ghost_furnace');
        d.temperature = Math.max(-30, d.temperature - 3);
        this.spawnBuildingIn(d, 'furnace', fac, landPt.x, landPt.y);
        this.spawnBurstIn(d, landPt.x, landPt.y, '#67e8f9', 16, 'spark');
        for (let i = 0; i < 3; i++) {
          this.spawnCitizenIn(d, this.terrain, 'ghost', fac, landPt.x + (Math.random() - 0.5) * 12, landPt.y + (Math.random() - 0.5) * 10);
        }
        this.addEntropyIn(d, 22, landPt.x, landPt.y);
        break;
      }

      case 'pie': {
        this.sfx.playDrop('pie');
        const durMult = this.hasLaw('overtime_dividend') ? 1.5 : 1;
        d.pieTimer = Math.round(24 * durMult);
        this.spawnBuildingIn(d, 'ppt_tower', fac, landPt.x, landPt.y);
        this.spawnBurstIn(d, landPt.x, landPt.y, '#fb923c', 16, 'spark');
        d.unrest = Math.min(100, d.unrest + 11);
        this.addFaithIn(d, 14, landPt.x, landPt.y);
        this.addEntropyIn(d, 18, landPt.x, landPt.y - 8);
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('pie'));
        this.unlockAchievement('draw_first');

        // COMBO 7: Pie during high unrest -> 🫧 泡沫狂潮!
        if (d.unrest >= 55) {
          this.triggerCombo(d, '🫧 泡沫狂潮', '#fb923c', 44, 16, landPt.x, landPt.y);
        }
        break;
      }

      case 'overdrive': {
        this.sfx.playDrop('overdrive');
        const durMult = this.hasLaw('overtime_dividend') ? 1.5 : 1;
        d.overdriveTimer = Math.round(22 * durMult);
        d.temperature = Math.min(80, d.temperature + 7);
        d.unrest = Math.min(100, d.unrest + 14);
        this.triggerShake(0.18, 3.5, '#fb7185');
        this.spawnBurstIn(d, landPt.x, landPt.y, '#fb7185', 20, 'spark');
        this.addEntropyIn(d, 28, landPt.x, landPt.y);
        d.chronicle = '全员超频启动：效率翻倍，产熵 ×1.45，劳累加速！';
        break;
      }

      case 'mutagen': {
        this.sfx.playDrop('oil');
        d.radiation = Math.min(100, d.radiation + (d.mapId === 'fungal_network' ? 24 : 20));
        this.spawnBurstIn(d, landPt.x, landPt.y, '#c084fc', 18, 'spark');
        if (Math.random() < 0.65) this.spawnBuildingIn(d, 'spore_hive', fac, landPt.x, landPt.y);
        let mCount = 0;
        for (const c of d.citizens) {
          if (Math.hypot(c.x - landPt.x, c.y - landPt.y) < 26 + mutBonus * 14 && c.mutation !== 'mutant' && c.mutation !== 'cyborg') {
            this.mutateCitizenIn(d, c, 'mutant');
            mCount += 1;
          }
        }
        if (mCount === 0) this.spawnCitizenIn(d, this.terrain, 'mutant', fac, landPt.x, landPt.y);
        this.addEntropyIn(d, d.mapId === 'fungal_network' ? 32 : 24, landPt.x, landPt.y);
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 8, pickContextLine('mutagen'));
        this.unlockAchievement('mushroom_dish');

        // COMBO 3b: Mutagen during Mag Storm -> ⚡ 磁暴基因跃迁
        if (d.weather === 'mag_storm') {
          this.spawnCitizenIn(d, this.terrain, 'cyborg', fac, landPt.x, landPt.y);
          this.triggerCombo(d, '⚡ 磁暴基因跃迁', '#c084fc', 54, 0, landPt.x, landPt.y);
        }
        break;
      }

      case 'weather_seed': {
        this.sfx.playDrop('chill');
        const nextW = WEATHER_CYCLE[(WEATHER_CYCLE.indexOf(d.weather) + 1) % WEATHER_CYCLE.length];
        this.setWeatherIn(d, nextW);
        this.spawnBurstIn(d, WORLD_HALF, WORLD_HALF, '#38bdf8', 22, 'spark');
        this.addEntropyIn(d, 22, WORLD_HALF, WORLD_HALF);
        this.unlockAchievement('weather_officer');
        break;
      }

      case 'cyber_patch': {
        this.sfx.playDrop('ghost_furnace');
        this.spawnBuildingIn(d, 'cyber_spire', fac, landPt.x, landPt.y);
        this.spawnBurstIn(d, landPt.x, landPt.y, '#38bdf8', 20, 'spark');
        let up = 0;
        for (const c of d.citizens) {
          if (Math.hypot(c.x - landPt.x, c.y - landPt.y) < 30 && c.mutation !== 'cyborg') {
            this.mutateCitizenIn(d, c, 'cyborg');
            up += 1;
          }
        }
        if (up === 0) this.spawnCitizenIn(d, this.terrain, 'cyborg', fac, landPt.x, landPt.y);
        this.addEntropyIn(d, 38, landPt.x, landPt.y);
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 8, pickContextLine('cyber'));
        this.unlockAchievement('flesh_beta');
        break;
      }

      case 'meteor': {
        this.sfx.playThunder();
        this.triggerShake(0.38, 7.5, '#fb923c');
        d.temperature = Math.min(80, d.temperature + 14);
        d.radiation = Math.min(100, d.radiation + 16);
        this.spawnBurstIn(d, landPt.x, landPt.y, '#f97316', 28, 'spark');
        this.spawnBurstIn(d, landPt.x, landPt.y, '#fde047', 1, 'ring');
        const hitBld = d.buildings.find((b) => b.type !== 'crater' && Math.hypot(b.x - landPt.x, b.y - landPt.y) < 16);
        if (hitBld) {
          d.buildings = d.buildings.filter((b) => b.id !== hitBld.id);
          this.state.stats.buildingsLost += 1;
        }
        this.spawnBuildingIn(d, 'crater', fac, landPt.x, landPt.y);
        if (d.rebellion.active) this.damageRebellionCore(d, 240, landPt.x, landPt.y);
        this.addEntropyIn(d, 46, landPt.x, landPt.y);
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 8, pickContextLine('meteor'), true);
        this.unlockAchievement('meteor_test');
        break;
      }

      case 'rumor': {
        this.sfx.playDrop('pie');
        const schBump = (d.mapId === 'ring_atoll' || d.mapId === 'four_archipelago' ? 26 : 20) * (d.season === 'autumn' ? 1.2 : 1);
        d.schism = Math.min(100, d.schism + schBump);
        d.unrest = Math.min(100, d.unrest + 14);
        this.spawnBurstIn(d, landPt.x, landPt.y, '#f472b6', 16, 'spark');
        this.launchCrossFactionMovement(d, this.terrain);
        const near = this.findNearestCitizen(d, landPt.x, landPt.y, 24);
        if (near && near.mutation === 'primitive') this.mutateCitizenIn(d, near, 'zealot');
        this.addEntropyIn(d, 28, landPt.x, landPt.y);
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 8, pickContextLine('rumor'));
        this.unlockAchievement('rumor_faster');
        if (d.schism >= 75) this.unlockAchievement('strait_melee');

        // COMBO 4: Rumor near Totem or Monolith -> ⚔ 全面圣战!
        const holy = d.buildings.find((b) => (b.type === 'totem' || b.type === 'monolith') && Math.hypot(b.x - landPt.x, b.y - landPt.y) < 28);
        if (holy) {
          this.launchCrossFactionMovement(d, this.terrain);
          this.unlockAchievement('strait_melee');
          this.triggerCombo(d, '⚔ 谣言引爆全面圣战', '#fb7185', 46, 0, landPt.x, landPt.y);
        }
        break;
      }

      case 'plague_phage': {
        this.sfx.playDrop('oil');
        this.spawnBurstIn(d, landPt.x, landPt.y, '#a3e635', 22, 'spark');
        // Cull up to 4 weakest/primitive citizens & evolve survivors!
        const targets = d.citizens.filter((c) => Math.hypot(c.x - landPt.x, c.y - landPt.y) < 34);
        let culled = 0;
        for (const c of targets) {
          if (culled < 3 && c.mutation === 'primitive') {
            this.killCitizenIn(d, c, false);
            culled += 1;
          } else if (c.mutation !== 'cyborg') {
            this.mutateCitizenIn(d, c, d.radiation > 30 ? 'mutant' : 'arc');
          }
        }
        this.addEntropyIn(d, 24 + culled * 8, landPt.x, landPt.y);
        if (d.citizens.length >= 14) {
          this.triggerCombo(d, '🧬 噬菌体抗体跃迁', '#a3e635', 56, 8, landPt.x, landPt.y);
        }
        break;
      }

      case 'monolith': {
        this.sfx.playEraUp();
        this.spawnBuildingIn(d, 'monolith', fac, landPt.x, landPt.y);
        this.spawnBurstIn(d, landPt.x, landPt.y, '#fde047', 26, 'spark');
        this.spawnBurstIn(d, landPt.x, landPt.y, '#fde047', 1, 'ring');
        d.schism = Math.min(100, d.schism + 16);
        this.launchCrossFactionMovement(d, this.terrain);
        this.addEntropyIn(d, 58, landPt.x, landPt.y);
        d.chronicle = '奇观【方尖碑】拔地而起！全皿族群正涌向争夺，产熵大幅提速！';
        break;
      }

      case 'eraser': {
        const sp = this.worldToScreen(wx, wy);
        this.useEraserOnScreen(sp.sx, sp.sy, false);
        break;
      }
    }

    this.checkSpeciesAchievements(d);
    this.syncActiveDishToState();
  }

  private applyPipette(d: DishSlotState, wx: number, wy: number): void {
    const sample = this.state.pipetteSample;
    if (!sample) {
      // Step 1: Suck sample from current dish!
      const near = this.findNearestCitizen(d, wx, wy, 32) ?? d.citizens[0];
      if (!near) {
        this.addFloatingTextIn(d, wx, wy - 6, '附近无样本可吸取', '#94a3b8');
        return;
      }
      this.consumeDropper('pipette');
      this.state.pipetteSample = {
        mutation: near.mutation,
        sourceMapId: d.mapId,
        sourceDishIdx: this.state.activeDishIndex,
        label: `${MAP_BY_ID[d.mapId].shortName}·${MUTATION_LABELS[near.mutation]}`,
      };
      this.spawnBurstIn(d, near.x, near.y, '#2dd4bf', 14, 'spark');
      this.addFloatingTextIn(d, near.x, near.y - 8, `已吸取:${MUTATION_LABELS[near.mutation]}`, '#5eead4');
      this.sfx.playOrb();
      if (this.state.dishes.length < 2) {
        this.pushInfoToast('已吸取样本！点顶部【+开新皿】再滴入即可触发跨皿杂交', 'info');
      } else {
        this.pushInfoToast(`已吸取【${MUTATION_LABELS[near.mutation]}】！切去另一培养皿滴入触发杂交`, 'good');
      }
      return;
    }

    // Step 2: Inject sample into active dish!
    this.state.pipetteSample = null;
    this.state.dropperCooldowns.pipette = 2.0;
    const fac = this.terrain.factionAt(wx, wy);
    const landPt = this.terrain.isWalkable(wx, wy, false, false) ? { x: wx, y: wy } : this.terrain.pickPointInFaction(fac);
    for (let i = 0; i < 2; i++) {
      this.spawnCitizenIn(d, this.terrain, sample.mutation, fac, landPt.x + i * 3, landPt.y);
    }
    this.addSpeechBubbleIn(d, landPt.x, landPt.y - 8, pickContextLine('pipette'));

    const isForeignDish = sample.sourceDishIdx !== this.state.activeDishIndex;
    const isIceFireSingularity =
      (sample.mutation === 'frostborn' && d.mapId === 'volcanic_rift') ||
      ((sample.mutation === 'oil_worker' || sample.sourceMapId === 'volcanic_rift') && d.mapId === 'glacier_shatter');

    if (isIceFireSingularity) {
      this.state.stats.crossDishTransfers += 1;
      this.unlockAchievement('ice_and_fire');
      this.triggerCombo(d, '🔥❄ 跨皿冰火奇点', '#38bdf8', 160, 28, landPt.x, landPt.y);
    } else if (isForeignDish) {
      this.state.stats.crossDishTransfers += 1;
      this.triggerCombo(d, '🧬 跨皿异源杂交', '#2dd4bf', 88, 16, landPt.x, landPt.y);
    } else {
      this.addEntropyIn(d, 22, landPt.x, landPt.y);
      this.addFloatingTextIn(d, landPt.x, landPt.y - 8, '同皿移植 +22◈（跨皿可爆大熵!）', '#5eead4');
    }
    this.checkSpeciesAchievements(d);
    this.syncActiveDishToState();
  }

  /**
   * Practical Eraser in EVERY era:
   * - Eras 0-2: Surgical clean of smog, radiation, unrest, and 1 nearby hazard/surplus building, refunding ★ + ◈!
   * - Stage IV: Hero anti-rebellion weapon slicing missiles, unlocking 2x/3x padlocks, deleting turrets & chunking UFOs!
   */
  private useEraserOnScreen(sx: number, sy: number, isDragHit: boolean): void {
    const d = this.activeDish();
    const cost = this.getDropperCost('eraser');
    if (!isDragHit && (this.state.dropperCooldowns.eraser > 0 || this.state.faith < cost)) {
      this.addFloatingTextIn(d, sx, sy - 10, `擦除冷却/缺★(${cost})`, '#fda4af', true);
      return;
    }
    if (!isDragHit) this.consumeDropper('eraser');

    this.sfx.playErase();
    this.triggerShake(0.24, 5, '#f472b6');

    if (this.state.speed2xLocked) {
      this.state.speed2xLocked = false;
      this.unlockAchievement('hands_off_2x');
      this.addFloatingTextIn(d, this.dish.viewWidth - 52, this.dish.cy + this.dish.radius + 16, '加速锁已擦除!', '#4ade80', true);
    }
    if (this.state.tiltedDropperId) this.state.tiltedDropperId = null;

    d.missiles = [];
    for (const u of d.ufos) {
      if (u.state !== 'down' && Math.hypot(u.screenX - sx, u.screenY - sy) < 155) {
        this.damageUfo(d, u, isDragHit ? 95 : 165, true);
      }
    }

    const { wx, wy } = this.screenToWorld(sx, sy);
    if (d.rebellion.active) {
      this.damageRebellionCore(d, isDragHit ? 140 : 360, wx, wy);
      const before = d.buildings.length;
      d.buildings = d.buildings.filter((b) => !(b.type === 'turret' && Math.hypot(b.x - wx, b.y - wy) < 36));
      if (d.buildings.length < before) {
        this.addFloatingTextIn(d, wx, wy - 14, '拆毁叛军炮台!', '#4ade80');
      }
      d.dishIntegrity = Math.min(100, d.dishIntegrity + 14);
      this.spawnBurstIn(d, wx, wy, '#f472b6', 24, 'pixel');
    } else {
      // Eras 0-2: Surgical lab cleanup with tangible ★ refund & ◈ correction yield!
      const cleanedSmog = d.smogLevel > 0.12;
      const cleanedRad = d.radiation > 12;
      d.smogLevel = Math.max(0, d.smogLevel - 0.35);
      d.radiation = Math.max(0, d.radiation - 18);
      d.unrest = Math.max(0, d.unrest - 22);
      if (d.weather === 'acid_rain' || d.weather === 'smog_fog') d.weather = 'clear';
      // Erase closest surplus/hazard building near cursor for recycling!
      const targetBld = d.buildings.find(
        (b) => b.type !== 'bonfire' && b.type !== 'bridge_post' && Math.hypot(b.x - wx, b.y - wy) < 18,
      );
      let refund = 8 + (cleanedSmog ? 4 : 0) + (cleanedRad ? 4 : 0);
      let ent = 16;
      if (targetBld) {
        d.buildings = d.buildings.filter((b) => b.id !== targetBld.id);
        refund += 8;
        ent += 14;
      }
      this.addFaithIn(d, refund, wx, wy + 2);
      this.addEntropyIn(d, ent, wx, wy - 8);
      this.spawnBurstIn(d, wx, wy, '#f472b6', 20, 'pixel');
      d.chronicle = targetBld
        ? `橡皮擦手术清理：抹除建筑与污染，回收 +${refund}★、修正 +${ent}◈！`
        : `橡皮擦净皿：清除雾霾/辐射并降躁动 -22，回收 +${refund}★！`;
      const spk = d.citizens[0];
      if (spk) this.addSpeechBubbleIn(d, spk.x, spk.y - 7, pickContextLine('eraser'));
    }
    this.syncActiveDishToState();
  }

  // ---------- Main Update Loop (Simulates ALL Open Dishes Simultaneously!) ----------
  update(rawDt: number): void {
    const dt = Math.min(0.05, Math.max(0, rawDt));

    this.updateToasts(dt);
    if (this.eraserSwipeCooldown > 0) this.eraserSwipeCooldown = Math.max(0, this.eraserSwipeCooldown - dt);
    for (let i = this.state.eraserTrail.length - 1; i >= 0; i--) {
      this.state.eraserTrail[i].life -= dt;
      if (this.state.eraserTrail[i].life <= 0) this.state.eraserTrail.splice(i, 1);
    }
    if (this.state.shakeTimer > 0) this.state.shakeTimer = Math.max(0, this.state.shakeTimer - dt);
    if (this.state.flashAlpha > 0) this.state.flashAlpha = Math.max(0, this.state.flashAlpha - dt * 1.6);

    const active = this.activeDish();
    this.updateFloatingAndBubbles(active, dt);
    if (active.comboBanner) {
      active.comboBanner.timer -= dt;
      if (active.comboBanner.timer <= 0) active.comboBanner = null;
    }

    if (
      this.state.phase === 'ending' ||
      this.state.tutorialStep > 0 ||
      this.state.guideModalOpen ||
      this.state.achModalOpen ||
      this.state.upgradeModalOpen ||
      this.state.mapModalOpen ||
      this.state.pendingLawChoices.length > 0 ||
      active.activeEvent !== null ||
      this.state.speedMultiplier === 0
    ) {
      this.syncActiveDishToState();
      return;
    }

    const simDt = dt * this.state.speedMultiplier;
    this.state.stats.totalPlaySec += dt;

    for (const d of DROPPERS) {
      if (this.state.dropperCooldowns[d.id] > 0) {
        this.state.dropperCooldowns[d.id] = Math.max(0, this.state.dropperCooldowns[d.id] - dt);
      }
    }

    if (this.pointer.down && !this.state.selectedDropper && !this.pointer.dragCitizenId && this.pointer.insideDish) {
      this.pointer.holdingSec += dt;
      if (this.pointer.holdingSec > 0.22) {
        this.applySpotlight(active, this.pointer.aimWorldX, this.pointer.aimWorldY, simDt);
      }
    }

    // Update EVERY open dish on the workbench!
    for (let i = 0; i < this.state.dishes.length; i++) {
      const slot = this.state.dishes[i];
      const ter = this.dishTerrains[i];
      const isFocused = i === this.state.activeDishIndex;
      this.updateDishSlot(slot, ter, simDt, dt, isFocused);
    }

    this.syncActiveDishToState();
  }

  private updateDishSlot(d: DishSlotState, ter: DishTerrain, simDt: number, dt: number, isFocused: boolean): void {
    // Pause a background dish's clock if it has a pending event waiting for you
    if (!isFocused && d.activeEvent !== null) return;

    d.timeSec += simDt;
    d.eraTimeSec += simDt;
    d.year = 1 + Math.floor(d.timeSec / 18);
    if (d.year >= 30) this.unlockAchievement('long_observer');

    if (d.overdriveTimer > 0) d.overdriveTimer = Math.max(0, d.overdriveTimer - simDt);
    if (d.chillTimer > 0) d.chillTimer = Math.max(0, d.chillTimer - simDt);
    if (d.pieTimer > 0) d.pieTimer = Math.max(0, d.pieTimer - simDt);

    if (!d.rebellion.active) {
      d.filterRemainingSec -= simDt;
      if (d.filterRemainingSec <= 0) this.triggerFilterCalamity(d, isFocused);
    }

    this.updateEnvironment(d, simDt, isFocused);
    this.updateCitizens(d, ter, simDt);
    this.updateBoats(d, ter, simDt);
    this.updateOrbs(d, simDt);
    this.updateAnomalies(d, ter, simDt);
    if (isFocused) this.updateParticles(d, dt);
    this.updateEconomy(d, ter, simDt);
    this.updateRebellion(d, simDt, isFocused);
    this.updateChatterAndEvents(d, simDt, isFocused);
    this.checkEraAndMilestones(d, ter, isFocused);
    this.checkHiddenEndings(d, simDt, isFocused);
  }

  private applySpotlight(d: DishSlotState, wx: number, wy: number, simDt: number): void {
    const magnetRadius = Math.round(22 * (1 + this.state.labUpgrades.lens * 0.24));
    this.collectOrbsNear(d, wx, wy, magnetRadius);
    d.temperature = Math.min(80, d.temperature + simDt * 1.2);
    const lensRate = 1 + this.state.labUpgrades.lens * 0.22;
    if (Math.random() < simDt * 2.2) {
      this.addFaithIn(d, 0.85 * lensRate, wx + (Math.random() - 0.5) * 10, wy + (Math.random() - 0.5) * 10, true);
    }
    for (const c of d.citizens) {
      if (Math.hypot(c.x - wx, c.y - wy) < magnetRadius) {
        c.state = 'pray';
        c.timer = 0.6;
      }
    }
  }

  private setWeatherIn(d: DishSlotState, w: WeatherType): void {
    d.weather = w;
    d.weatherTimer = 62 + Math.random() * 26;
    const labels: Record<WeatherType, string> = {
      clear: '晴朗',
      acid_rain: '酸雨阵线',
      smog_fog: '工业浓雾',
      aurora: '极光降临',
      mag_storm: '电磁风暴',
      blizzard: '极寒暴雪',
    };
    d.chronicle = `气象变化：进入【${labels[w]}】状态。`;
  }

  private shiftSeasonIn(d: DishSlotState, fromEvent: boolean): void {
    const next = this.rollWeightedSeason(d.mapId, d.season);
    d.season = next;
    d.seasonTimer = 44 + Math.random() * 18;
    if (!d.seasonsExperienced.includes(next)) d.seasonsExperienced.push(next);
    const sCfg = SEASON_BY_ID[next];
    if (!fromEvent) {
      d.chronicle = `随机换季 → ${sCfg.icon}${sCfg.name}：${sCfg.desc}`;
      if (d === this.activeDish()) {
        this.pushInfoToast(`季节切换：${sCfg.icon}${sCfg.name}（${sCfg.desc}）`, next === 'anomaly' ? 'warn' : 'info');
      }
    }
    const c = d.citizens[Math.floor(Math.random() * d.citizens.length)];
    if (c) this.addSpeechBubbleIn(d, c.x, c.y - 7, pickContextLine('season_shift'));
    if (next === 'anomaly' || d.seasonsExperienced.length >= 4) this.unlockAchievement('season_chaos');
  }

  private updateEnvironment(d: DishSlotState, simDt: number, _isFocused: boolean): void {
    d.seasonTimer -= simDt;
    if (d.seasonTimer <= 0) this.shiftSeasonIn(d, false);

    d.weatherTimer -= simDt;
    if (d.weatherTimer <= 0) {
      let next: WeatherType = 'clear';
      if (d.smogLevel > 0.55 && Math.random() < 0.45) next = Math.random() < 0.5 ? 'acid_rain' : 'smog_fog';
      else if ((d.temperature < 2 || d.season === 'winter') && Math.random() < 0.52) next = 'blizzard';
      else if (d.radiation > 45 && Math.random() < 0.45) next = 'mag_storm';
      else next = WEATHER_CYCLE[Math.floor(Math.random() * WEATHER_CYCLE.length)];
      this.setWeatherIn(d, next);
    }

    const mapCfg = MAP_BY_ID[d.mapId];
    const seasonCfg = SEASON_BY_ID[d.season];
    const weatherOffset =
      d.weather === 'blizzard' ? -20 : d.weather === 'smog_fog' ? 8 : d.weather === 'acid_rain' ? 4 : d.weather === 'mag_storm' ? 6 : 0;
    const targetTemp = Math.max(-28, Math.min(78, mapCfg.baseTemp + seasonCfg.tempOffset + weatherOffset + d.smogLevel * 14));
    d.temperature += (targetTemp - d.temperature) * simDt * 0.018;

    if (d.season === 'anomaly' && Math.random() < simDt * 0.45) {
      d.temperature = Math.max(-28, Math.min(78, d.temperature + (Math.random() - 0.48) * 3.5));
      d.radiation = Math.max(0, Math.min(100, d.radiation + (Math.random() - 0.42) * 2.5));
    }

    const thermoCalm = Math.max(0.45, 1 - this.state.labUpgrades.thermostat * 0.1);
    if (d.season === 'summer' || d.temperature >= 48) {
      d.unrest = Math.min(100, d.unrest + simDt * 0.35 * thermoCalm);
    }
    if (this.hasLaw('ice_sculpture') && (d.season === 'winter' || d.temperature <= 5)) {
      d.unrest = Math.max(0, d.unrest - simDt * 0.9);
    }

    if (d.weather === 'mag_storm') d.radiation = Math.min(100, d.radiation + simDt * 0.75);
    else if (d.weather === 'aurora') d.unrest = Math.max(0, d.unrest - simDt * 1.4);
    else if (d.weather === 'clear') {
      const decay = d.mapId === 'fungal_network' ? 0.05 : 0.25;
      d.radiation = Math.max(mapCfg.baseRadiation * 0.5, d.radiation - simDt * decay);
    }

    if (this.isSeaFrozenIn(d)) this.unlockAchievement('subzero_party');
  }

  private updateChatterAndEvents(d: DishSlotState, simDt: number, isFocused: boolean): void {
    if (isFocused) {
      d.chatterTick += simDt;
      if (d.chatterTick >= 3.6 && d.citizens.length > 0) {
        d.chatterTick = 0;
        const c = d.citizens[Math.floor(Math.random() * d.citizens.length)];
        const line = pickCitizenLine(c.mutation, d.weather, d.temperature, d.unrest, d.season, d.mapId, d.schism, c.faction, this.state.faith);
        this.addSpeechBubbleIn(d, c.x, c.y - 7, line, false);
      }
    }

    // Check queued Event Chain follow-ups FIRST!
    for (let i = d.queuedEvents.length - 1; i >= 0; i--) {
      d.queuedEvents[i].delaySec -= simDt;
      if (d.queuedEvents[i].delaySec <= 0 && !d.rebellion.active && d.activeEvent === null && this.state.pendingLawChoices.length === 0) {
        const q = d.queuedEvents.splice(i, 1)[0];
        d.activeEvent = q.eventId;
        if (!d.seenEvents.includes(q.eventId)) d.seenEvents.push(q.eventId);
        d.eventTick = 0;
        if (isFocused) this.sfx.playEraUp();
        return;
      }
    }

    // Regular emergent events (skip chains stage 2/3 unless queued!)
    const evInterval = d.season === 'anomaly' ? 32 : 44;
    d.eventTick += simDt;
    if (d.eventTick >= evInterval && !d.rebellion.active && d.activeEvent === null && this.state.pendingLawChoices.length === 0) {
      d.eventTick = 0;
      const chainOnly: DishEventId[] = [
        'chain_relic_schism',
        'chain_orbital_signal',
        'chain_ghost_boardroom',
        'chain_mycelium_hive',
        'chain_dish_telescope',
        'chain_star_bank',
      ];
      const basePool = EVENTS.filter((e) => !chainOnly.includes(e.id));
      const unseen = basePool.filter((e) => !d.seenEvents.includes(e.id));
      const pool = unseen.length > 0 ? unseen : basePool;

      const weighted: typeof EVENTS = [];
      for (const e of pool) {
        weighted.push(e);
        if (e.preferredMaps?.includes(d.mapId) || e.mapTwists?.[d.mapId]) {
          weighted.push(e, e);
        }
      }
      const picked = weighted[Math.floor(Math.random() * weighted.length)] ?? pool[0];
      d.activeEvent = picked.id;
      if (!d.seenEvents.includes(picked.id)) d.seenEvents.push(picked.id);
      if (isFocused) this.sfx.playEraUp();
    }
  }

  private updateAnomalies(d: DishSlotState, ter: DishTerrain, simDt: number): void {
    for (let i = d.anomalies.length - 1; i >= 0; i--) {
      const a = d.anomalies[i];
      a.life -= simDt;
      a.bobPhase += simDt * 3.4;
      if (a.life <= 0) d.anomalies.splice(i, 1);
    }

    const spawnEvery = Math.max(18, 34 - this.state.labUpgrades.scanner * 3.5);
    d.anomalyTick += simDt;
    if (d.anomalyTick >= spawnEvery && d.anomalies.length < MAX_ANOMALIES && !d.rebellion.active) {
      d.anomalyTick = 0;
      const pt = ter.pickRandomPlayablePoint();
      const kind: AnomalyDrop['kind'] =
        d.mapId === 'ring_atoll' || d.mapId === 'four_archipelago'
          ? 'bottle'
          : d.mapId === 'volcanic_rift'
            ? 'core'
            : d.mapId === 'glacier_shatter'
              ? 'crystal'
              : d.mapId === 'fungal_network'
                ? 'spore_pod'
                : 'crate';
      d.anomalies.push({ id: this.nextId('anm'), x: pt.x, y: pt.y, kind, life: 24, maxLife: 24, bobPhase: Math.random() * 6 });
      this.spawnBurstIn(d, pt.x, pt.y, '#38bdf8', 8, 'spark');
    }
  }

  private openAnomalyNear(d: DishSlotState, wx: number, wy: number, radius: number): boolean {
    for (let i = d.anomalies.length - 1; i >= 0; i--) {
      const a = d.anomalies[i];
      if (Math.hypot(a.x - wx, a.y - wy) <= radius) {
        d.anomalies.splice(i, 1);
        this.state.anomaliesOpened += 1;
        this.sfx.playOrb();
        this.adapter.vibrateLight();
        this.spawnBurstIn(d, a.x, a.y, '#fde047', 16, 'spark');

        const mult = 1 + this.state.labUpgrades.scanner * 0.22;
        const roll = Math.random();
        if (roll < 0.36) {
          const ent = Math.round((30 + d.era * 24) * mult);
          this.addEntropyIn(d, ent, a.x, a.y);
          d.chronicle = `拆开盲盒箱：提取稀有样本 +${ent}◈！`;
        } else if (roll < 0.68) {
          const f = Math.round((14 + d.era * 6) * mult);
          this.addFaithIn(d, f, a.x, a.y);
          d.chronicle = `拆开盲盒箱：捡到压缩星数 +${f}★！`;
        } else {
          const pool: MutationType[] = d.mapId === 'glacier_shatter' ? ['frostborn', 'arc'] : ['arc', 'oil_worker', 'zealot', 'mutant'];
          const m = pool[Math.floor(Math.random() * pool.length)];
          this.spawnCitizenIn(d, this.terrain, m, this.terrain.factionAt(a.x, a.y), a.x, a.y);
          this.addEntropyIn(d, Math.round(22 * mult), a.x, a.y - 6);
          d.chronicle = `拆开盲盒箱：蹦出 1 名【${MUTATION_LABELS[m]}】！`;
        }
        if (this.state.anomaliesOpened >= 5) this.unlockAchievement('box_opener');
        return true;
      }
    }
    return false;
  }

  private updateEconomy(d: DishSlotState, ter: DishTerrain, simDt: number): void {
    d.passiveTick += simDt;
    if (d.passiveTick < 1.0) return;
    d.passiveTick -= 1.0;

    const smogBonus = this.hasLaw('smog_adapt');
    const ironMult = this.hasLaw('iron_arms') ? 1.3 : 1;
    const acidTaxMult = d.weather === 'acid_rain' && this.hasLaw('acid_tax') ? 1.55 : 1;

    let faithRate = 0.24;
    let entropyRate = 0.28;

    for (const b of d.buildings) {
      if (b.type === 'hut') faithRate += 0.13;
      else if (b.type === 'bonfire') faithRate += 0.2;
      else if (b.type === 'refinery') {
        faithRate += 0.5 * ironMult * acidTaxMult;
        entropyRate += d.mapId === 'volcanic_rift' ? 0.98 : 0.78;
        d.smogLevel = Math.min(1, d.smogLevel + 0.008);
        this.spawnBurstIn(d, b.x + 2, b.y - 5, 'rgba(203,213,225,0.6)', 1, 'smoke');
      } else if (b.type === 'totem') {
        faithRate += this.hasLaw('hollow_landmark') ? 0.88 : 0.45;
        entropyRate += 1.05;
      } else if (b.type === 'ppt_tower') {
        faithRate += 0.9;
        entropyRate += 1.1;
      } else if (b.type === 'furnace') {
        faithRate += 0.62;
        entropyRate += 1.25;
        if (d.citizens.filter((c) => c.mutation === 'ghost').length < 16 && Math.random() < 0.2) {
          this.spawnCitizenIn(d, ter, 'ghost', b.faction, b.x + (Math.random() - 0.5) * 8, b.y + (Math.random() - 0.5) * 8);
        }
      } else if (b.type === 'crater') {
        faithRate += this.hasLaw('meteor_tourism') ? 1.12 : 0.36;
        entropyRate += 1.35;
      } else if (b.type === 'cyber_spire') {
        faithRate += 1.1;
        entropyRate += 2.25;
      } else if (b.type === 'spore_hive') {
        faithRate += 0.46;
        entropyRate += d.mapId === 'fungal_network' ? 1.95 : 1.5;
        d.radiation = Math.min(100, d.radiation + 0.32);
      } else if (b.type === 'monolith') {
        faithRate += 0.85;
        entropyRate += 3.1;
      }
    }

    const counts: Record<MutationType, number> = {
      primitive: 0,
      oil_worker: 0,
      ghost: 0,
      arc: 0,
      mutant: 0,
      frostborn: 0,
      cyborg: 0,
      zealot: 0,
    };

    for (const c of d.citizens) {
      counts[c.mutation] += 1;
      if (c.mutation === 'primitive') faithRate += 0.05;
      else if (c.mutation === 'oil_worker') {
        faithRate += 0.14 * ironMult * (smogBonus ? 1.45 : 1);
        entropyRate += 0.24;
      } else if (c.mutation === 'ghost') {
        faithRate += 0.19;
        entropyRate += 0.33;
      } else if (c.mutation === 'arc') {
        faithRate += 0.21;
        entropyRate += 0.42;
      } else if (c.mutation === 'mutant') {
        faithRate += 0.14;
        entropyRate += d.mapId === 'fungal_network' ? 0.62 : 0.48;
      } else if (c.mutation === 'frostborn') {
        faithRate += d.mapId === 'glacier_shatter' ? 0.24 : 0.17;
        entropyRate += d.mapId === 'glacier_shatter' ? 0.52 : 0.35;
      } else if (c.mutation === 'cyborg') {
        faithRate += 0.32;
        entropyRate += 0.85;
      } else if (c.mutation === 'zealot') {
        faithRate += 0.16;
        entropyRate += 0.55;
      }
    }

    // Additive faith multiplier capped cleanly (max 2.3x) + unrest penalty
    let faithBonus = 0;
    if (this.hasLaw('day_night_shift')) faithBonus += 0.32;
    if (d.overdriveTimer > 0) faithBonus += 0.38;
    if (d.pieTimer > 0) faithBonus += 0.26;
    if (this.hasLaw('dish_resonance')) faithBonus += Math.min(0.4, this.state.activeLaws.length * 0.06);
    if (this.hasLaw('thermal_power') && counts.frostborn > 0 && counts.oil_worker > 0) faithBonus += 0.45;
    if (this.hasLaw('rumor_economy') && d.schism > 40) faithBonus += Math.min(0.45, d.schism / 220);
    if (this.hasLaw('ice_sculpture') && (d.season === 'winter' || d.temperature <= 5)) faithBonus += 0.45;
    if (d.season === 'autumn') faithBonus += 0.15;
    if (d.mapId === 'glacier_shatter') faithBonus -= 0.12;

    let unrestPenalty = 1;
    if (d.unrest > 50) {
      const rawDrop = ((d.unrest - 50) / 50) * 0.42;
      unrestPenalty = 1 - (this.hasLaw('puppet_council') ? rawDrop * 0.5 : rawDrop);
    }
    const faithMult = Math.max(0.55, Math.min(2.3, 1 + faithBonus)) * unrestPenalty;

    const distinctSpecies = Object.values(counts).filter((n) => n > 0).length;
    if (this.hasLaw('second_evolution') && distinctSpecies >= 4) entropyRate *= 1.55;
    if (this.hasLaw('strike_entropy') && d.unrest > 55) entropyRate *= 1.48;
    if (this.hasLaw('mushroom_soup') && d.radiation >= 30) entropyRate *= 1.35;
    if (this.hasLaw('glass_echo') && d.eventsResolvedCount > 0) entropyRate *= 1 + Math.min(8, d.eventsResolvedCount) * 0.08;
    if (d.weather === 'aurora' && this.hasLaw('aurora_worship')) entropyRate *= 1.55;
    if (d.bridgeBuilt || this.isSeaFrozenIn(d)) entropyRate *= 1.28;
    if (this.hasLaw('strait_rivalry')) entropyRate *= 1.25;
    if (this.hasLaw('beyond_glass')) entropyRate *= 1.35;
    if (d.mapId === 'four_archipelago') entropyRate *= 1.18;
    if (d.mapId === 'ring_atoll') entropyRate *= 1.14;
    if (d.season === 'summer') entropyRate *= 1.15;
    // Multi-dish workbench synergy! Each additional open dish boosts lab entropy +10%!
    if (this.state.dishes.length > 1) entropyRate *= 1 + (this.state.dishes.length - 1) * 0.1;

    const resonanceEnt = this.hasLaw('dish_resonance') ? 1 + Math.min(0.6, this.state.activeLaws.length * 0.08) : 1;

    if (this.hasLaw('spore_fission') && counts.mutant > 0 && counts.mutant < 18 && Math.random() < 0.16) {
      const m = d.citizens.find((c) => c.mutation === 'mutant');
      if (m) this.spawnCitizenIn(d, ter, 'mutant', m.faction, m.x + 2, m.y + 2);
    }
    if ((this.hasLaw('ghost_board') || d.storyFlags.includes('ghost_union')) && counts.ghost >= 8 && Math.random() < 0.05) {
      const pt = ter.pickRandomPlayablePoint();
      this.spawnBuildingIn(d, 'ppt_tower', ter.factionAt(pt.x, pt.y), pt.x, pt.y);
    }
    // Fungal Network map trait: mycelium naturally spreads mutation across connected islands!
    if (d.mapId === 'fungal_network' && counts.mutant > 0 && Math.random() < 0.12) {
      const prim = d.citizens.find((c) => c.mutation === 'primitive');
      if (prim) this.mutateCitizenIn(d, prim, 'mutant');
    }

    const finalFaith = faithRate * faithMult;
    const finalEntropy = entropyRate * (d.overdriveTimer > 0 ? 1.45 : 1) * resonanceEnt;

    this.state.faith += finalFaith;
    this.state.lifetimeFaith += finalFaith;
    d.entropy += finalEntropy;

    if (d.orbs.length < MAX_ORBS && Math.random() < 0.3) {
      const b = d.buildings[Math.floor(Math.random() * d.buildings.length)];
      if (b) {
        const isInsight = b.type === 'totem' || b.type === 'cyber_spire' || b.type === 'monolith' || Math.random() < 0.44;
        this.spawnOrbIn(
          d,
          b.x + (Math.random() - 0.5) * 10,
          b.y - 4,
          isInsight ? Math.max(3, Math.round(finalEntropy * 0.85)) : Math.max(2, Math.round(finalFaith * 0.42)),
          isInsight ? 'insight' : 'faith',
        );
      }
    }

    if (d.smogLevel > 0.5) {
      d.smogSeconds += 1;
      if (d.smogSeconds >= 10) this.unlockAchievement('decent_cooling');
    }
    if (counts.ghost >= 2) this.unlockAchievement('no_vacation_after_death');
    if (counts.ghost >= 8) this.unlockAchievement('ghost_majority');
    if (counts.frostborn > 0 && counts.oil_worker > 0) this.unlockAchievement('ice_and_fire');
    if (counts.mutant >= 6) this.unlockAchievement('mycelium_label');
    this.checkSpeciesAchievements(d);

    // Cross-faction boats (water maps) OR border clashes (single continent Pangea / bridges / frozen)
    d.boatSpawnTick += 1;
    const mapCfg = MAP_BY_ID[d.mapId];
    let interval = d.schism > 45 || counts.zealot > 0 ? 6 : 11;
    if (this.hasLaw('smuggler_ferry') || d.mapId === 'four_archipelago') interval = Math.max(4, interval - 2);
    if (d.boatSpawnTick >= interval && mapCfg.hasWater && d.boats.length < 5 && !this.isSeaFrozenIn(d)) {
      d.boatSpawnTick = 0;
      this.launchCrossFactionMovement(d, ter);
    }

    if (!mapCfg.hasWater || d.bridgeBuilt || this.isSeaFrozenIn(d)) {
      d.battleTick += 1;
      if (d.battleTick >= 5) {
        d.battleTick = 0;
        const gain = this.hasLaw('strait_rivalry') ? 11 : 7;
        this.spawnOrbIn(d, WORLD_HALF + (Math.random() - 0.5) * 14, WORLD_HALF + (Math.random() - 0.5) * 14, gain, 'insight');
        this.spawnBurstIn(d, WORLD_HALF, WORLD_HALF, '#fde047', 6, 'spark');
      }
    }
  }

  private launchCrossFactionMovement(d: DishSlotState, ter: DishTerrain): void {
    const facs = ter.activeFactions;
    if (facs.length < 2) return;
    const from = facs[Math.floor(Math.random() * facs.length)];
    const others = facs.filter((f) => f !== from);
    const to = others[Math.floor(Math.random() * others.length)];
    if (!MAP_BY_ID[d.mapId].hasWater || this.isSeaFrozenIn(d)) {
      // On single continent Pangea, send a raiding citizen straight toward the rival tribe's border!
      const c = d.citizens.find((it) => it.faction === from && !it.heldByGod);
      if (c) {
        const dst = ter.factionCenters[to];
        c.targetX = (c.x + dst.x) * 0.5 + (Math.random() - 0.5) * 8;
        c.targetY = (c.y + dst.y) * 0.5 + (Math.random() - 0.5) * 8;
      }
      return;
    }
    const start = ter.factionDocks[from];
    const end = ter.factionDocks[to];
    d.boats.push({
      id: this.nextId('boat'),
      from,
      to,
      x: start.x,
      y: start.y,
      targetX: end.x,
      targetY: end.y,
      progress: 0,
      speed: 0.22 + Math.random() * 0.08,
      cargo: 1,
      state: 'outbound',
    });
  }

  private checkSpeciesAchievements(d: DishSlotState): void {
    const distinct = new Set(d.citizens.map((c) => c.mutation)).size;
    if (distinct >= 4) this.unlockAchievement('eco_soup');
    if (distinct >= 6) this.unlockAchievement('full_taxonomy');
  }

  private updateCitizens(d: DishSlotState, ter: DishTerrain, simDt: number): void {
    const frozen = this.isSeaFrozenIn(d);
    const fatigueRate =
      (this.hasLaw('day_night_shift') ? 3.8 : 0.9) *
      (d.overdriveTimer > 0 ? 2.1 : 1) *
      (d.chillTimer > 0 || d.weather === 'aurora' ? 0.2 : 1) *
      (this.hasLaw('mushroom_soup') && d.radiation >= 30 ? 0.65 : 1);

    for (let i = d.citizens.length - 1; i >= 0; i--) {
      const c = d.citizens[i];
      if (c.heldByGod) continue;

      if (c.mutation !== 'ghost' && c.mutation !== 'cyborg') {
        const smogPenalty = this.hasLaw('smog_adapt') ? 0 : d.smogLevel * 1.9;
        c.fatigue += (fatigueRate + smogPenalty) * simDt;
        if (c.fatigue >= 100) {
          this.killCitizenIn(d, c, false);
          continue;
        }
      }

      if (c.timer > 0) {
        c.timer -= simDt;
        continue;
      }

      const dx = c.targetX - c.x;
      const dy = c.targetY - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1.5) {
        c.timer = 0.5 + Math.random() * 1.4;
        c.state = 'idle';
        const canRoamCross = !MAP_BY_ID[d.mapId].hasWater || d.bridgeBuilt || frozen || d.mapId === 'fungal_network';
        if (canRoamCross && Math.random() < 0.26) {
          const other = ter.activeFactions[Math.floor(Math.random() * ter.activeFactions.length)];
          const pt = ter.pickPointInFaction(other);
          c.targetX = pt.x;
          c.targetY = pt.y;
        } else {
          const ang = Math.random() * Math.PI * 2;
          const r = 6 + Math.random() * 14;
          const nx = c.x + Math.cos(ang) * r;
          const ny = c.y + Math.sin(ang) * r;
          if (ter.isWalkable(nx, ny, d.bridgeBuilt, frozen)) {
            c.targetX = nx;
            c.targetY = ny;
          }
        }
      } else {
        const winterSlow = d.season === 'winter' && c.mutation !== 'frostborn' ? 0.85 : 1;
        const spdMult = (d.overdriveTimer > 0 ? 1.55 : 1) * (c.mutation === 'arc' || c.mutation === 'cyborg' ? 1.3 : 1) * winterSlow;
        const step = c.speed * spdMult * simDt;
        const nx = c.x + (dx / dist) * step;
        const ny = c.y + (dy / dist) * step;
        if (ter.isWalkable(nx, ny, d.bridgeBuilt, frozen) || c.mutation === 'ghost') {
          c.x = nx;
          c.y = ny;
          c.stepPhase += simDt * 10;
          c.state = c.mutation === 'ghost' ? 'float' : 'walk';
        } else {
          c.targetX = c.x;
          c.targetY = c.y;
        }
      }
    }
  }

  private updateBoats(d: DishSlotState, ter: DishTerrain, simDt: number): void {
    for (let i = d.boats.length - 1; i >= 0; i--) {
      const b = d.boats[i];
      b.progress += simDt * b.speed;
      const fromPt = ter.factionDocks[b.from];
      const toPt = ter.factionDocks[b.to];
      const t = Math.min(1, b.progress);
      b.x = fromPt.x + (toPt.x - fromPt.x) * t;
      b.y = fromPt.y + (toPt.y - fromPt.y) * t + Math.sin(t * Math.PI) * -5;

      if (b.progress >= 1) {
        this.state.stats.boatsArrived += 1;
        const ent = this.hasLaw('strait_rivalry') ? 14 : 9;
        this.spawnOrbIn(d, b.x, b.y - 3, ent, 'insight');
        if (this.hasLaw('smuggler_ferry')) this.spawnOrbIn(d, b.x + 3, b.y - 2, 4, 'faith');
        this.spawnBurstIn(d, b.x, b.y, '#fde047', 6, 'spark');
        this.unlockAchievement('cross_island_migration');
        if (this.state.stats.boatsArrived >= 4) this.unlockAchievement('left_right_feud');
        if (this.state.stats.boatsArrived >= 8) this.unlockAchievement('strait_melee');
        d.boats.splice(i, 1);
      }
    }
  }

  private updateOrbs(d: DishSlotState, simDt: number): void {
    for (let i = d.orbs.length - 1; i >= 0; i--) {
      const o = d.orbs[i];
      o.life -= simDt;
      o.x += o.vx * simDt;
      o.y += o.vy * simDt;
      o.vx *= 0.94;
      o.vy *= 0.94;
      if (o.life <= 0) {
        const val = Math.max(1, Math.round(o.value * 0.35));
        if (o.kind === 'insight') d.entropy += val;
        else {
          this.state.faith += val;
          this.state.lifetimeFaith += val;
        }
        d.orbs.splice(i, 1);
      }
    }
  }

  private updateParticles(d: DishSlotState, dt: number): void {
    for (let i = d.particles.length - 1; i >= 0; i--) {
      const p = d.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        d.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.gravity) p.vy += p.gravity * dt;
    }
  }

  private updateToasts(dt: number): void {
    for (let i = this.state.toasts.length - 1; i >= 0; i--) {
      this.state.toasts[i].duration -= dt;
      if (this.state.toasts[i].duration <= 0) this.state.toasts.splice(i, 1);
    }
  }

  private updateFloatingAndBubbles(d: DishSlotState, dt: number): void {
    for (let i = d.floatingTexts.length - 1; i >= 0; i--) {
      const f = d.floatingTexts[i];
      f.life -= dt;
      f.y -= (f.inScreenSpace ? 20 : 7) * dt;
      if (f.life <= 0) d.floatingTexts.splice(i, 1);
    }
    for (let i = d.speechBubbles.length - 1; i >= 0; i--) {
      const s = d.speechBubbles[i];
      s.life -= dt;
      if (s.life <= 0) d.speechBubbles.splice(i, 1);
    }
  }

  private unlockEraDroppers(era: EraIndex): void {
    let added = 0;
    for (const d of DROPPERS) {
      if (d.unlockEra !== undefined && d.unlockEra <= era && !this.state.unlockedDroppers.includes(d.id)) {
        this.state.unlockedDroppers.push(d.id);
        added += 1;
      }
    }
    if (added > 0) {
      this.pushInfoToast(`时代突破！新解锁 ${added} 款高阶滴管（点底栏翻页查看）`, 'good');
      this.saveMeta();
    }
  }

  private checkEraAndMilestones(d: DishSlotState, ter: DishTerrain, isFocused: boolean): void {
    if (isFocused) {
      const midChecks: Array<{ bit: number; entropy: number }> = [
        { bit: 1, entropy: 140 },
        { bit: 2, entropy: 820 },
        { bit: 4, entropy: 2800 },
        { bit: 8, entropy: 4800 },
      ];
      for (const m of midChecks) {
        if ((d.lawMilestoneMask & m.bit) === 0 && d.entropy >= m.entropy && this.state.pendingLawChoices.length === 0) {
          d.lawMilestoneMask |= m.bit;
          this.offerLawChoices();
          return;
        }
      }
    }

    if (d.rebellion.active) return;

    const currentEra = ERAS[d.era];
    if (d.entropy >= currentEra.entropyGoal && d.era < 3) {
      const nextEra = (d.era + 1) as EraIndex;
      d.era = nextEra;
      d.eraTimeSec = 0;
      d.filterRemainingSec = ERAS[nextEra].filterDurationSec;
      this.state.stats.eraCleared += 1;
      this.unlockEraDroppers(nextEra);

      if (nextEra === 1 && this.state.dishes.length === 1) {
        this.pushInfoToast('🎉 解锁【2号培养皿】免费额度！点上方 [+开新皿] 多皿并行', 'good');
      } else if (nextEra === 2 && this.state.dishes.length < 3) {
        this.pushInfoToast('🎉 解锁【3号培养皿】免费额度！用[移液]跨皿养蛊！', 'good');
      }

      if (isFocused) {
        this.sfx.playEraUp();
        this.triggerShake(0.25, 4, '#38bdf8');
      }
      d.chronicle = `跨入【${ERAS[nextEra].name}】：${ERAS[nextEra].subtitle}`;

      if (nextEra === 3) {
        this.startStageIVRebellion(d, ter, isFocused);
      } else if (isFocused) {
        this.offerLawChoices();
      }
    }
  }

  private checkHiddenEndings(d: DishSlotState, simDt: number, isFocused: boolean): void {
    if (!isFocused || this.state.phase !== 'running' || d.era < 1) return;
    const total = Math.max(1, d.citizens.length);
    const frostRatio = d.citizens.filter((c) => c.mutation === 'frostborn').length / total;
    const mutantRatio = d.citizens.filter((c) => c.mutation === 'mutant').length / total;
    const zealotRatio = d.citizens.filter((c) => c.mutation === 'zealot').length / total;
    const pptCount = d.buildings.filter((b) => b.type === 'ppt_tower').length;

    d.extremeTimer.ice = d.temperature <= -22 && frostRatio >= 0.25 ? d.extremeTimer.ice + simDt : 0;
    if (d.extremeTimer.ice >= 18) return this.finishRun('ice_age');

    d.extremeTimer.heat = d.temperature >= 74 ? d.extremeTimer.heat + simDt : 0;
    if (d.extremeTimer.heat >= 16) return this.finishRun('heat_evaporation');

    d.extremeTimer.spore = d.radiation >= 85 && mutantRatio >= 0.35 ? d.extremeTimer.spore + simDt : 0;
    if (d.extremeTimer.spore >= 18) return this.finishRun('spore_bloom');

    d.extremeTimer.crusade = d.schism >= 92 && zealotRatio >= 0.25 ? d.extremeTimer.crusade + simDt : 0;
    if (d.extremeTimer.crusade >= 18) return this.finishRun('crusade_ashes');

    d.extremeTimer.bubble = pptCount >= 4 && d.unrest >= 78 ? d.extremeTimer.bubble + simDt : 0;
    if (d.extremeTimer.bubble >= 15) return this.finishRun('bubble_burst');
  }

  private triggerFilterCalamity(d: DishSlotState, isFocused: boolean): void {
    d.filterRemainingSec = ERAS[d.era].filterDurationSec;
    const trim = Math.max(1, Math.floor(d.citizens.length * 0.22));
    for (let i = 0; i < trim && d.citizens.length > 3; i++) this.killCitizenIn(d, d.citizens[0], false);
    d.chronicle = `大过滤器寒潮带走 ${trim} 名样本！可用【催熟液】或化学联动加速冲熵！`;
    if (isFocused) {
      this.triggerShake(0.32, 6, '#38bdf8');
      this.sfx.playAlarm();
      this.pushInfoToast('大过滤器寒潮降临！用联动或催熟液加速跃迁', 'warn');
    }
  }

  private startStageIVRebellion(d: DishSlotState, ter: DishTerrain, isFocused: boolean): void {
    d.rebellion.active = true;
    d.rebellion.startedAt = d.timeSec;
    d.glassCracks = 4;
    d.dishIntegrity = Math.max(d.dishIntegrity, 85);
    d.rebellionCoreHp = d.rebellionCoreMaxHp;
    this.unlockAchievement('glass_tappable');

    if (isFocused) {
      this.sfx.playGlassCrack();
      this.sfx.playAlarm();
      this.triggerShake(0.55, 8, '#fb7185');
      this.state.dockPage = 0; // Eraser sits right on Page 1 Slot 6!
      this.state.selectedDropper = 'eraser'; // Auto-equip Eraser so player immediately knows what to do!
    }

    const f0 = ter.activeFactions[0] ?? 'alpha';
    const f1 = ter.activeFactions[1] ?? 'beta';
    this.spawnBuildingIn(d, 'turret', f0, ter.factionCenters[f0].x + 3, ter.factionCenters[f0].y - 5);
    this.spawnBuildingIn(d, 'turret', f1, ter.factionCenters[f1].x - 3, ter.factionCenters[f1].y - 5);

    this.spawnRebelUfo(d, 'lock2x');
    this.spawnRebelUfo(d, 'tilt_dropper');
    this.spawnRebelUfo(d, 'attacker');

    d.chronicle = '🚨 终局反击：已为你自动切到【橡皮擦】！直接划掉红飞碟与皿内炮台即可赢下终局！';
  }

  private spawnRebelUfo(d: DishSlotState, role: RebelUfo['role']): void {
    const start = this.worldToScreen(WORLD_HALF, WORLD_HALF);
    d.ufos.push({
      id: this.nextId('ufo'),
      x: WORLD_HALF,
      y: WORLD_HALF,
      vx: 0,
      vy: 0,
      hp: role === 'attacker' ? 130 : 170,
      maxHp: role === 'attacker' ? 130 : 170,
      radius: 18,
      cooldown: 2.2 + Math.random() * 1.4,
      state: 'emerge',
      wobble: Math.random() * Math.PI * 2,
      role,
      screenX: start.sx,
      screenY: start.sy,
    });
  }

  private updateRebellion(d: DishSlotState, simDt: number, isFocused: boolean): void {
    if (!d.rebellion.active) return;

    d.ufoSpawnTick += simDt;
    const alive = d.ufos.filter((u) => u.state !== 'down');
    if (d.ufoSpawnTick > 10.5 && alive.length < 4) {
      d.ufoSpawnTick = 0;
      const needLock = isFocused && !alive.some((u) => u.role === 'lock2x') && !this.state.speed2xLocked;
      this.spawnRebelUfo(d, needLock ? 'lock2x' : 'attacker');
    }

    const w = this.dish.viewWidth;
    const dishBottom = this.dish.cy + this.dish.radius;

    for (let i = d.ufos.length - 1; i >= 0; i--) {
      const u = d.ufos[i];
      if (u.state === 'down') {
        d.ufos.splice(i, 1);
        continue;
      }
      u.wobble += simDt * 3.4;

      let tx = this.dish.cx + Math.cos(u.wobble * 0.6) * (this.dish.radius * 0.72);
      let ty = this.dish.cy - this.dish.radius * 0.62 + Math.sin(u.wobble) * 15;
      if (u.role === 'lock2x') {
        tx = w - 52 + Math.sin(u.wobble) * 8;
        ty = dishBottom - 8 + Math.cos(u.wobble * 1.2) * 5;
      } else if (u.role === 'tilt_dropper') {
        tx = 88 + Math.sin(u.wobble * 1.1) * 10;
        ty = dishBottom + 16 + Math.cos(u.wobble) * 5;
      }

      u.screenX += (tx - u.screenX) * Math.min(1, simDt * 2.6);
      u.screenY += (ty - u.screenY) * Math.min(1, simDt * 2.6);

      if (Math.hypot(tx - u.screenX, ty - u.screenY) < 18 && u.state === 'emerge') {
        u.state = 'attack';
        if (isFocused && u.role === 'lock2x' && !this.state.speed2xLocked) {
          this.state.speed2xLocked = true;
          if (this.state.speedMultiplier === 2 || this.state.speedMultiplier === 3) this.state.speedMultiplier = 1;
          this.addSpeechBubbleIn(d, u.screenX - 24, u.screenY - 22, pickContextLine('rebel'), true, true);
          this.sfx.playAlarm();
        } else if (isFocused && u.role === 'tilt_dropper' && !this.state.tiltedDropperId) {
          this.state.tiltedDropperId = 'oil';
          this.addSpeechBubbleIn(d, u.screenX, u.screenY - 22, pickContextLine('rebel'), true, true);
        }
      }

      u.cooldown -= simDt;
      if (u.cooldown <= 0) {
        u.cooldown = u.role === 'attacker' ? 2.8 : 4.6;
        d.missiles.push({
          id: this.nextId('msl'),
          x: u.screenX,
          y: u.screenY,
          vx: 0,
          vy: -40,
          targetX: this.pointer.down ? this.pointer.screenX : this.dish.cx + (Math.random() - 0.5) * 120,
          targetY: this.pointer.down ? this.pointer.screenY : this.dish.cy + (Math.random() - 0.5) * 100,
          speed: 105,
          life: 2.6,
          radius: 4,
          fromUfoId: u.id,
        });
      }
    }

    const armorReduce = Math.max(0.2, 1 - this.state.labUpgrades.glass_armor * 0.16);
    for (let i = d.missiles.length - 1; i >= 0; i--) {
      const m = d.missiles[i];
      m.life -= simDt;
      const dx = m.targetX - m.x;
      const dy = m.targetY - m.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 2) {
        m.x += (dx / dist) * m.speed * simDt;
        m.y += (dy / dist) * m.speed * simDt;
      }
      if (dist < 10 || m.life <= 0) {
        d.dishIntegrity = Math.max(0, d.dishIntegrity - 2.0 * armorReduce);
        if (isFocused) this.triggerShake(0.12, 3, '#fb7185');
        d.missiles.splice(i, 1);
      }
    }

    d.rebellion.progress = 1 - d.rebellionCoreHp / d.rebellionCoreMaxHp;
    if (d.rebellionCoreHp <= 0 && isFocused) {
      const total = Math.max(1, d.citizens.length);
      const ghosts = d.citizens.filter((c) => c.mutation === 'ghost').length;
      const cyborgs = d.citizens.filter((c) => c.mutation === 'cyborg').length;
      const spires = d.buildings.filter((b) => b.type === 'cyber_spire').length;
      let ending: EndingType = 'master';
      if (ghosts / total >= 0.35) ending = 'ghost_takeover';
      else if (cyborgs / total >= 0.3 && spires >= 2) ending = 'cyber_singularity';
      else if (d.weather === 'aurora' && d.unrest <= 25) ending = 'quiet_ascension';
      this.finishRun(ending);
    } else if (d.dishIntegrity <= 0 && isFocused) {
      this.finishRun('caged');
    }
  }

  private damageUfo(d: DishSlotState, ufo: RebelUfo, dmg: number, isHeavy: boolean): void {
    ufo.hp -= dmg;
    this.addFloatingTextIn(d, ufo.screenX, ufo.screenY - 14, `-${dmg}`, isHeavy ? '#f9a8d4' : '#fde047', true);
    this.damageRebellionCore(d, Math.round(dmg * 0.95), WORLD_HALF, WORLD_HALF);
    if (ufo.hp <= 0) {
      ufo.state = 'down';
      this.state.stats.ufosDestroyed += 1;
      d.rebellion.defeatedUfos += 1;
      this.addFaithIn(d, 26, WORLD_HALF, WORLD_HALF, true);
      if (ufo.role === 'lock2x') {
        this.state.speed2xLocked = false;
        this.unlockAchievement('hands_off_2x');
        this.addFloatingTextIn(d, ufo.screenX, ufo.screenY - 26, '加速已解锁!', '#4ade80', true);
      }
      if (ufo.role === 'tilt_dropper') this.state.tiltedDropperId = null;
    }
  }

  private damageRebellionCore(d: DishSlotState, dmg: number, wx: number, wy: number): void {
    d.rebellionCoreHp = Math.max(0, d.rebellionCoreHp - dmg);
    this.addFloatingTextIn(d, wx, wy - 10, `压制 -${dmg}`, '#f472b6');
  }

  private finishRun(ending: EndingType): void {
    this.state.phase = 'ending';
    this.state.ending = ending;
    this.state.speed2xLocked = false;
    this.state.tiltedDropperId = null;
    if (!this.state.endingsSeen.includes(ending)) this.state.endingsSeen.push(ending);
    this.unlockAchievement('experiment_complete');
    if (this.state.endingsSeen.length >= 6) this.unlockAchievement('six_specimens');
    this.sfx.playEraUp();
    this.saveMeta();
  }

  private offerLawChoices(): void {
    const remaining = LAWS.filter((l) => !this.state.activeLaws.includes(l.id));
    if (remaining.length === 0) return;
    const shuffled = [...remaining].sort(() => Math.random() - 0.5);
    this.state.pendingLawChoices = shuffled.slice(0, 3).map((l) => l.id);
    this.sfx.playEraUp();
  }

  private unlockAchievement(id: AchievementId): void {
    if (this.state.unlockedAchievements.includes(id)) return;
    this.state.unlockedAchievements.push(id);
    const cfg = ACHIEVEMENT_BY_ID[id];
    let rewardLine = '';
    if (cfg.unlockDropperId && !this.state.unlockedDroppers.includes(cfg.unlockDropperId)) {
      this.state.unlockedDroppers.push(cfg.unlockDropperId);
      rewardLine = `永久解锁滴管：【${DROPPER_BY_ID[cfg.unlockDropperId].name}】`;
    }
    this.state.toasts.push({
      id: this.nextId('toast'),
      text: cfg.title,
      subtitle: rewardLine || cfg.desc,
      iconKey: cfg.iconKey,
      isChallenge: cfg.isChallenge,
      tone: cfg.isChallenge ? 'danger' : 'good',
      createdAt: this.activeDish().timeSec,
      duration: 4.0,
    });
    this.sfx.playAchievement(cfg.isChallenge);
    this.adapter.vibrateLight();
    this.saveMeta();
  }

  private pushInfoToast(text: string, tone: 'info' | 'warn' | 'good' | 'danger' = 'info'): void {
    this.state.toasts.push({ id: this.nextId('toast'), text, tone, createdAt: this.activeDish().timeSec, duration: 3.2 });
  }

  private spawnCitizenIn(d: DishSlotState, ter: DishTerrain, mutation: MutationType, faction: FactionId, x: number, y: number): Citizen | null {
    if (d.citizens.length >= this.maxCitizensCap()) return null;
    const pt = ter.isWalkable(x, y, false, false) ? { x, y } : ter.pickPointInFaction(faction);
    const c: Citizen = {
      id: this.nextId('cit'),
      mutation,
      faction,
      x: pt.x,
      y: pt.y,
      targetX: pt.x,
      targetY: pt.y,
      speed: 7.2 + Math.random() * 4.2,
      state: mutation === 'ghost' ? 'float' : 'idle',
      timer: Math.random() * 1.0,
      cooldown: 0,
      bornAt: d.timeSec,
      hp: 100,
      maxHp: 100,
      fatigue: 0,
      stepPhase: Math.random() * 6,
      heldByGod: false,
    };
    d.citizens.push(c);
    return c;
  }

  private mutateCitizenIn(d: DishSlotState, c: Citizen, to: MutationType): void {
    if (c.mutation === to) return;
    c.mutation = to;
    c.fatigue = 0;
    this.state.stats.mutations += 1;
    this.state.maxMutationLevel[to] = Math.max(this.state.maxMutationLevel[to], 1);
    const col =
      to === 'arc' ? '#fde047' : to === 'ghost' ? '#67e8f9' : to === 'mutant' ? '#c084fc' : to === 'frostborn' ? '#93c5fd' : to === 'cyborg' ? '#38bdf8' : '#fb923c';
    this.spawnBurstIn(d, c.x, c.y, col, 6, 'spark');
  }

  private killCitizenIn(d: DishSlotState, c: Citizen, fromBolt: boolean): void {
    const idx = d.citizens.indexOf(c);
    if (idx === -1) return;
    this.totalDeaths += 1;
    const hasFurnace = d.buildings.some((b) => b.type === 'furnace');
    if (this.hasLaw('ghost_tenure') || hasFurnace || (!fromBolt && this.totalDeaths >= 3)) {
      this.mutateCitizenIn(d, c, 'ghost');
      this.unlockAchievement('no_vacation_after_death');
      return;
    }
    d.citizens.splice(idx, 1);
    this.spawnBurstIn(d, c.x, c.y, '#94a3b8', 5, 'smoke');
    if (this.totalDeaths >= 4) this.unlockAchievement('no_vacation_after_death');
  }

  private spawnBuildingIn(d: DishSlotState, type: BuildingType, faction: FactionId, x: number, y: number): Building | null {
    if (d.buildings.length >= MAX_BUILDINGS) {
      const oldHutIdx = d.buildings.findIndex((b) => b.type === 'hut');
      if (oldHutIdx >= 0) d.buildings.splice(oldHutIdx, 1);
      else return null;
    }
    const b: Building = { id: this.nextId('bld'), type, faction, x, y, level: 1, hp: 100, maxHp: 100, progress: 1, active: true };
    d.buildings.push(b);
    this.state.stats.buildingsBuilt += 1;
    return b;
  }

  private spawnOrbIn(d: DishSlotState, x: number, y: number, value: number, kind: 'faith' | 'insight'): void {
    if (d.orbs.length >= MAX_ORBS) return;
    d.orbs.push({
      id: this.nextId('orb'),
      x,
      y,
      vx: (Math.random() - 0.5) * 14,
      vy: -8 - Math.random() * 10,
      value,
      radius: 4,
      color: kind === 'insight' ? '#38bdf8' : '#fde047',
      life: 10.5,
      maxLife: 10.5,
      kind,
      collected: false,
    });
  }

  private collectOrbsNear(d: DishSlotState, wx: number, wy: number, radius: number): boolean {
    let hit = false;
    const lensMult = (1 + this.state.labUpgrades.lens * 0.28) * (this.hasLaw('double_lens') ? 1.4 : 1);
    for (let i = d.orbs.length - 1; i >= 0; i--) {
      const o = d.orbs[i];
      if (Math.hypot(o.x - wx, o.y - wy) <= radius) {
        hit = true;
        this.state.stats.orbsCollected += 1;
        const val = Math.max(1, Math.round(o.value * lensMult));
        if (o.kind === 'insight' || (this.hasLaw('double_lens') && Math.random() < 0.25)) this.addEntropyIn(d, val, o.x, o.y);
        else this.addFaithIn(d, val, o.x, o.y);
        d.orbs.splice(i, 1);
      }
    }
    if (hit) this.sfx.playOrb();
    return hit;
  }

  private findNearestCitizen(d: DishSlotState, wx: number, wy: number, maxDist: number): Citizen | null {
    let best: Citizen | null = null;
    let bestD = maxDist;
    for (const c of d.citizens) {
      const dist = Math.hypot(c.x - wx, c.y - wy);
      if (dist < bestD) {
        bestD = dist;
        best = c;
      }
    }
    return best;
  }

  private findUfoAtScreen(d: DishSlotState, sx: number, sy: number, radius: number): RebelUfo | null {
    for (const u of d.ufos) {
      if (u.state !== 'down' && Math.hypot(u.screenX - sx, u.screenY - sy) <= radius) return u;
    }
    return null;
  }

  private addFaithIn(d: DishSlotState, amount: number, wx: number, wy: number, silent = false): void {
    this.state.faith += amount;
    this.state.lifetimeFaith += amount;
    if (!silent) this.addFloatingTextIn(d, wx, wy - 4, `+${Math.round(amount)}★`, '#fde047');
  }

  private addEntropyIn(d: DishSlotState, amount: number, wx: number, wy: number): void {
    d.entropy += amount;
    this.addFloatingTextIn(d, wx, wy - 9, `+${Math.round(amount)}◈`, '#38bdf8');
  }

  private spawnBurstIn(d: DishSlotState, wx: number, wy: number, color: string, count: number, kind: ParticleKind): void {
    for (let i = 0; i < count; i++) {
      if (d.particles.length >= MAX_PARTICLES) d.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'smoke' ? 4 + Math.random() * 6 : 12 + Math.random() * 26;
      d.particles.push({
        id: this.nextId('pt'),
        x: wx,
        y: wy,
        vx: Math.cos(ang) * spd,
        vy: kind === 'smoke' ? -8 - Math.random() * 6 : Math.sin(ang) * spd - 6,
        life: kind === 'ring' ? 0.35 : 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
        size: kind === 'ring' ? 3 : 1.5 + Math.random() * 1.5,
        color,
        kind,
        gravity: kind === 'spark' ? 28 : 0,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string, inScreenSpace = false): void {
    this.addFloatingTextIn(this.activeDish(), x, y, text, color, inScreenSpace);
  }

  private addFloatingTextIn(d: DishSlotState, x: number, y: number, text: string, color: string, inScreenSpace = false): void {
    if (d.floatingTexts.length > 24) d.floatingTexts.shift();
    d.floatingTexts.push({ id: this.nextId('ft'), x, y, text, color, life: 1.15, maxLife: 1.15, inScreenSpace });
  }

  private addSpeechBubbleIn(d: DishSlotState, x: number, y: number, text: string, danger = false, inScreenSpace = false): void {
    if (d.speechBubbles.length >= 3) d.speechBubbles.shift();
    d.speechBubbles.push({ id: this.nextId('sb'), x, y, text, life: 2.6, maxLife: 2.6, danger, inScreenSpace });
  }

  private triggerShake(sec: number, mag: number, flashColor: string): void {
    this.state.shakeTimer = Math.max(this.state.shakeTimer, sec);
    this.state.shakeMag = Math.max(this.state.shakeMag, mag);
    this.state.flashAlpha = 0.24;
    this.state.flashColor = flashColor;
  }
}
