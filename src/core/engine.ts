import { actFocus, addLandmark, chooseAct, createWar, interveneInFinale, interveneInWar, newActs, seedActMap } from './acts';
import { SfxManager } from '../audio/sfx';
import type { PlatformAdapter } from '../platform/adapter';
import { BIOMES, defaultFactionBiomesForMap, getFusionRecipe } from './biomes';
import {
  ACHIEVEMENT_BY_ID,
  ACHIEVEMENTS,
  DEFAULT_MAP_ID,
  DEFAULT_UNLOCKED_DROPPERS,
  DROPPER_BY_ID,
  DROPPERS,
  ERAS,
  LAB_UPGRADE_BY_ID,
  LAW_BY_ID,
  MAP_BY_ID,
  MAPS,
  META_UPGRADE_BY_ID,
  TECH_STAGE_NAMES,
} from './config';
import { ENDINGS, pickContextLine } from './dialogue';
import {
  calculateRunLabPoints,
  createEraGoals,
  getCivRouteSummary,
  getFactionName,
  getHighestTech,
  getRelation,
  getTotalFood,
  pushChronicleEntry,
  relationKey,
  rollLegendIdentity,
  selectContextualLaws,
  setRelation,
} from './ecosystem';
import { DISH_EVENTS, resolveDishEventOutcome, resolveEventView } from './events';
import { createRunLegacy, findLegacySite, readRunLegacy } from './legacy';
import { answerVillagePrayer, updateVillagePrayer } from './prayers';
import { readRunCheckpoint, RUN_STORAGE_KEY, type RunCheckpoint } from './checkpoint';
import { expeditionPosition, isOuterOcean, OCEAN_MAX, OCEAN_MAX_ZOOM, OCEAN_MIN, OCEAN_MIN_ZOOM, SEA_REGIONS, selectSeaRegion } from './ocean';
import { launchCrossFactionBoat, spawnFireSpot, tickDishSimulation, type SimHost } from './simulation';
import { DishTerrain, WORLD_HALF, WORLD_RADIUS, WORLD_SIZE } from './terrain';
import type {
  AchievementId,
  ActiveDrawer,
  Building,
  BuildingType,
  Citizen,
  CitizenRole,
  DishEventChoice,
  DishEventId,
  DishSlotState,
  DropperId,
  EndingType,
  FactionId,
  FireSpot,
  GameState,
  InspectTarget,
  InteractionMode,
  LabUpgradeId,
  LawId,
  MapId,
  MetaProgress,
  MetaUpgradeId,
  MutationType,
  ParticleKind,
  RebelUfo,
  ResolvedEventView,
  RunLegacy,
  SeasonType,
  SpeedMultiplier,
  TechStage,
  TerrainMod,
  ToastTone,
} from './types';

const META_STORAGE_KEY = 'petri_civ_meta_v2';
const MAX_BUILDINGS = 84;
const MAX_ORBS = 36;
const MAX_PARTICLES = 150;
const LEGACY_DISCOVERY_TIME = 10;
export const TUTORIAL_RESCUE_RADIUS = 24;

export interface DishTransform {
  cx: number;
  cy: number;
  radius: number;
  viewWidth: number;
  viewHeight: number;
  stageTop: number;
  stageBottom: number;
}

export interface GodPointerState {
  down: boolean;
  screenX: number;
  screenY: number;
  startScreenX: number;
  startScreenY: number;
  worldX: number;
  worldY: number;
  movedDist: number;
  isPanning: boolean;
  heldCitizenId: string | null;
  heldOriginFaction: FactionId | null;
  lastEraserX: number;
  lastEraserY: number;
}

export class GameEngine implements SimHost {
  readonly adapter: PlatformAdapter;
  readonly sfx: SfxManager;
  readonly terrain: DishTerrain;
  readonly state: GameState;
  readonly dish: DishTransform = {
    cx: 195,
    cy: 340,
    radius: 165,
    viewWidth: 390,
    viewHeight: 844,
    stageTop: 48,
    stageBottom: 788,
  };
  readonly pointer: GodPointerState = {
    down: false,
    screenX: 0,
    screenY: 0,
    startScreenX: 0,
    startScreenY: 0,
    worldX: WORLD_HALF,
    worldY: WORLD_HALF,
    movedDist: 0,
    isPanning: false,
    heldCitizenId: null,
    heldOriginFaction: null,
    lastEraserX: 0,
    lastEraserY: 0,
  };

  private meta: MetaProgress;
  private usedHeatThisRun = false;
  private usedChillThisRun = false;
  private openingRescue: { farm: Building; fire: FireSpot } | null = null;
  private saveRevision = 0;
  private saveTimer = 0;
  private staleSaveNotified = false;
  private saveFailureNotified = false;
  expeditionTargeting = false;

  constructor(adapter: PlatformAdapter, sfx: SfxManager) {
    this.adapter = adapter;
    this.sfx = sfx;
    this.meta = this.loadMeta();
    const checkpoint = readRunCheckpoint(adapter.loadStorage<RunCheckpoint | null>(RUN_STORAGE_KEY, null));
    this.state = checkpoint?.state ?? this.createInitialState(DEFAULT_MAP_ID);
    const dish = this.activeDish();
    this.terrain = new DishTerrain(dish.mapId);
    if (checkpoint) {
      this.restoreRun(checkpoint);
    } else {
      this.seedDish(dish, this.terrain);
      this.startOpeningRescue();
      this.placeLegacySite();
    }
    this.syncActiveDishToState();
    this.adapter.onSuspend?.(() => this.saveRun());
  }

  private restoreRun(checkpoint: RunCheckpoint): void {
    this.saveRevision = checkpoint.revision;
    this.usedHeatThisRun = checkpoint.usedHeat;
    this.usedChillThisRun = checkpoint.usedChill;
    const dish = this.activeDish();
    this.terrain.generate(dish.mapId, dish.terrainMods, dish.factionBiomes);
    this.state.dropperCooldowns.black_obelisk ??= 0;
    for (const slot of this.state.dishes) {
      if (!slot.acts) {
        slot.acts = newActs();
        if (slot.era === 3) slot.era = 2;
        slot.pendingEventBanner = null;
        slot.activeEvent = null;
        slot.queuedEvents = [];
        seedActMap(slot, this.terrain);
        this.state.pendingLawChoices = [];
      }
      for (const citizen of slot.citizens) {
        if (slot === dish && citizen.heldByGod && !this.terrain.isWalkable(citizen.x, citizen.y, dish.bridgeBuilt, this.isSeaFrozenIn(dish))) {
          const land = this.terrain.pickPointInFaction(citizen.faction);
          citizen.x = citizen.targetX = land.x;
          citizen.y = citizen.targetY = land.y;
        }
        citizen.heldByGod = false;
      }
    }
    this.state.activeDrawer = 'none';
    this.state.guideModalOpen = false;
    this.state.achModalOpen = false;
    this.state.upgradeModalOpen = false;
    this.state.mapModalOpen = false;
    this.state.confirmResetMeta = false;
    this.state.eraserTrail = [];
    this.state.toasts = [];
    this.sfx.setMuted(this.state.muted);
    const rescue = checkpoint.openingRescue;
    if (rescue && this.state.tutorialStep > 0) {
      const farm = dish.buildings.find((building) => building.id === rescue.farmId);
      const fire = dish.fires.find((spot) => spot.id === rescue.fire.id) ?? rescue.fire;
      if (farm) this.openingRescue = { farm, fire };
    }
  }

  saveRun(): void {
    this.saveTimer = 0;
    if (this.isSaveStale()) return;
    const rescue = this.openingRescue;
    const payload: RunCheckpoint = {
      schema: 1,
      revision: this.saveRevision + 1,
      state: this.state,
      openingRescue: rescue ? { farmId: rescue.farm.id, fire: rescue.fire } : null,
      usedHeat: this.usedHeatThisRun,
      usedChill: this.usedChillThisRun,
    };
    if (this.adapter.saveStorage(RUN_STORAGE_KEY, payload)) {
      this.saveRevision = payload.revision;
      this.saveFailureNotified = false;
    } else if (!this.saveFailureNotified) {
      this.pushInfoToast('本机存储不可用，当前进度暂未保存。', 'warn');
      this.saveFailureNotified = true;
    }
  }

  private isSaveStale(): boolean {
    const stored = readRunCheckpoint(this.adapter.loadStorage<RunCheckpoint | null>(RUN_STORAGE_KEY, null));
    if (stored && stored.revision > this.saveRevision) {
      if (!this.staleSaveNotified) this.pushInfoToast('另一窗口已更新存档，刷新可续玩最新进度。', 'warn');
      this.staleSaveNotified = true;
      return true;
    }
    return false;
  }

  private pickRandomMapId(exclude?: MapId): MapId {
    const pool = exclude ? MAPS.filter((m) => m.id !== exclude) : MAPS;
    return pool[Math.floor(Math.random() * pool.length)]?.id ?? 'pangea_tribes';
  }

  private emptyMetaUpgrades(): Record<MetaUpgradeId, number> {
    return {
      meta_granary: 0,
      meta_rain: 0,
      meta_immunity: 0,
      meta_eraser: 0,
      meta_legend: 0,
      meta_star_seed: 0,
    };
  }

  private loadMeta(): MetaProgress {
    const fallback: MetaProgress = {
      version: 6,
      unlockedAchievements: [],
      unlockedDroppers: [...DEFAULT_UNLOCKED_DROPPERS],
      endingsSeen: [],
      mapsPlayed: [],
      lastMapId: 'pangea_tribes',
      tutorialDone: false,
      totalRuns: 0,
      bestYear: 1,
      totalYearsAllRuns: 0,
      labPoints: 0,
      metaUpgrades: this.emptyMetaUpgrades(),
      hallOfFame: [],
      legacy: null,
    };
    try {
      const p = this.adapter.loadStorage<Partial<MetaProgress> | null>(META_STORAGE_KEY, null);
      if (!p) return fallback;
      const validAchs = Array.isArray(p.unlockedAchievements)
        ? p.unlockedAchievements.filter((id): id is AchievementId => Boolean(ACHIEVEMENT_BY_ID[id as AchievementId]))
        : [];
      const validDrops = new Set<DropperId>(DEFAULT_UNLOCKED_DROPPERS);
      if (Array.isArray(p.unlockedDroppers)) {
        for (const id of p.unlockedDroppers) {
          if (DROPPER_BY_ID[id as DropperId]) validDrops.add(id as DropperId);
        }
      }
      const validEndings = Array.isArray(p.endingsSeen)
        ? p.endingsSeen.filter((id): id is EndingType => Boolean(ENDINGS[id as EndingType]))
        : [];
      const validMaps = Array.isArray(p.mapsPlayed)
        ? p.mapsPlayed.filter((id): id is MapId => Boolean(MAP_BY_ID[id as MapId]))
        : [];
      const savedMeta = { ...this.emptyMetaUpgrades(), ...(p.metaUpgrades ?? {}) };
      const isV6 = typeof p.version === 'number' && p.version >= 6;
      return {
        version: 6,
        unlockedAchievements: validAchs,
        unlockedDroppers: Array.from(validDrops),
        endingsSeen: validEndings,
        mapsPlayed: validMaps,
        lastMapId: p.lastMapId && MAP_BY_ID[p.lastMapId] ? p.lastMapId : 'pangea_tribes',
        // Show the new interactive 5-step hands-on tutorial once when upgrading to v6!
        tutorialDone: isV6 ? Boolean(p.tutorialDone) : false,
        totalRuns: typeof p.totalRuns === 'number' ? p.totalRuns : 0,
        bestYear: typeof p.bestYear === 'number' ? p.bestYear : 1,
        totalYearsAllRuns: typeof p.totalYearsAllRuns === 'number' ? p.totalYearsAllRuns : 0,
        labPoints: typeof p.labPoints === 'number' ? p.labPoints : 0,
        metaUpgrades: savedMeta,
        hallOfFame: Array.isArray(p.hallOfFame) ? p.hallOfFame.slice(0, 10) : [],
        legacy: readRunLegacy(p.legacy),
      };
    } catch {
      return fallback;
    }
  }

  saveMeta(): void {
    if (this.isSaveStale()) return;
    const d = this.activeDish();
    this.meta = {
      version: 6,
      unlockedAchievements: [...this.state.unlockedAchievements],
      unlockedDroppers: [...this.state.unlockedDroppers],
      endingsSeen: [...this.state.endingsSeen],
      mapsPlayed: [...this.state.mapsPlayed],
      lastMapId: d.mapId,
      tutorialDone: this.state.tutorialStep === 0,
      totalRuns: this.state.totalRuns,
      bestYear: Math.max(this.meta.bestYear, d.year),
      totalYearsAllRuns: this.meta.totalYearsAllRuns,
      labPoints: this.state.labPoints,
      metaUpgrades: { ...this.state.metaUpgrades },
      hallOfFame: [...this.state.hallOfFame],
      legacy: this.meta.legacy,
    };
    this.adapter.saveStorage(META_STORAGE_KEY, this.meta);
  }

  resetMetaProgress(): void {
    if (this.isSaveStale()) return;
    this.meta = {
      version: 6,
      unlockedAchievements: [],
      unlockedDroppers: [...DEFAULT_UNLOCKED_DROPPERS],
      endingsSeen: [],
      mapsPlayed: [this.activeDish().mapId],
      lastMapId: this.activeDish().mapId,
      tutorialDone: false,
      totalRuns: 0,
      bestYear: 1,
      totalYearsAllRuns: 0,
      labPoints: 0,
      metaUpgrades: this.emptyMetaUpgrades(),
      hallOfFame: [],
      legacy: null,
    };
    for (const dish of this.state.dishes) dish.legacySite = null;
    this.adapter.saveStorage(META_STORAGE_KEY, this.meta);
    this.state.unlockedAchievements = [];
    this.state.unlockedDroppers = [...DEFAULT_UNLOCKED_DROPPERS];
    this.state.endingsSeen = [];
    this.state.labPoints = 0;
    this.state.metaUpgrades = this.emptyMetaUpgrades();
    this.state.hallOfFame = [];
    this.state.confirmResetMeta = false;
    this.pushInfoToast('已清空永久创世进度与遗珍', 'warn');
  }

  nextId(prefix: string): string {
    this.state.nextEntityId += 1;
    return `${prefix}_${this.state.nextEntityId}`;
  }

  private emptyDropperRecord(): Record<DropperId, number> {
    const r = {} as Record<DropperId, number>;
    for (const d of DROPPERS) r[d.id] = 0;
    return r;
  }

  private emptyLabUpgrades(): Record<LabUpgradeId, number> {
    return { thermostat: 0, lens: 0, injector: 0, scanner: 0, glass_armor: 0, catalyst: 0 };
  }

  private emptyAchievementProgress(): Record<AchievementId, number> {
    const r = {} as Record<AchievementId, number>;
    for (const a of ACHIEVEMENTS) r[a.id] = 0;
    return r;
  }

  rollWeightedSeason(mapId: MapId, prev?: SeasonType): SeasonType {
    const weights: { id: SeasonType; w: number }[] = [
      { id: 'spring', w: 28 },
      { id: 'summer', w: mapId === 'volcanic_rift' ? 38 : 24 },
      { id: 'autumn', w: 24 },
      { id: 'winter', w: mapId === 'glacier_shatter' ? 38 : 20 },
      { id: 'anomaly', w: mapId === 'fungal_network' ? 20 : 10 },
    ];
    const filtered = prev ? weights.filter((x) => x.id !== prev) : weights;
    const sum = filtered.reduce((acc, x) => acc + x.w, 0);
    let roll = Math.random() * sum;
    for (const item of filtered) {
      roll -= item.w;
      if (roll <= 0) return item.id;
    }
    return 'spring';
  }

  private createDishSlot(slotIndex: number, mapId: MapId): DishSlotState {
    const cfg = MAP_BY_ID[mapId];
    const startSeason = this.rollWeightedSeason(mapId);
    const granaryBonus = (this.meta.metaUpgrades.meta_granary || 0) * 18;
    const startFood = 30 + granaryBonus;

    return {
      slotIndex,
      mapId,
      acts: newActs(),
      season: startSeason,
      seasonTimer: 0,
      seasonsExperienced: [startSeason],
      timeSec: 0,
      year: 1,
      era: 0,
      eraTimeSec: 0,
      filterRemainingSec: ERAS[0].filterDurationSec,
      entropy: 0,
      factionPower: { alpha: 10, beta: 10, gamma: 10, delta: 10 },
      factionFood: { alpha: startFood, beta: startFood, gamma: startFood, delta: startFood },
      factionAlive: { alpha: true, beta: true, gamma: true, delta: mapId === 'four_archipelago' },
      factionTerritory: { alpha: 'alpha', beta: 'beta', gamma: 'gamma', delta: 'delta' },
      factionTech: { alpha: 0, beta: 0, gamma: 0, delta: 0 },
      factionTechXp: { alpha: 0, beta: 0, gamma: 0, delta: 0 },
      factionMorale: { alpha: 75, beta: 75, gamma: 75, delta: 75 },
      factionBiomes: defaultFactionBiomesForMap(mapId),
      factionFusions: {},
      relations: {},
      allianceTrust: {},
      biomeEventCooldown: 18,
      iceStraitTimer: 0,
      unifiedBy: null,
      unifiedYears: 0,
      rebelFaction: null,
      celebrationTimer: 0,
      mourningTimer: 0,
      terrainMods: [],
      projectiles: [],
      slashes: [],
      tsunamis: [],
      cleanZones: [],
      decreeBeam: null,
      activeWar: null,
      fires: [],
      prayer: null,
      prayerCooldown: 0,
      legacySite: null,
      followedFaction: null,
      milestones: [],
      chartedRoutes: [],
      expedition: null,
      floodTimer: 0,
      famineActive: false,
      plagueActive: false,
      riotActive: false,
      overcrowded: false,
      extinctionTimer: 0,
      disastersSurvived: 0,
      peakPopulation: 0,
      eraGoals: createEraGoals(0),
      chronicleLog: [
        {
          year: 1,
          season: startSeason,
          text: `🌍 世界初开：【${cfg.name}】，诸族于刀耕火种中点亮第一簇薪火！`,
          tone: 'info',
        },
      ],
      liveStatusLine: `${cfg.factions[0]?.name ?? '先民'}等部落刚燃起篝火，静候你的神谕引导。`,
      smogLevel: 0,
      bridgeBuilt: mapId === 'pangea_tribes' || mapId === 'fungal_network',
      overdriveTimer: 0,
      chillTimer: 0,
      pieTimer: 0,
      temperature: cfg.baseTemp,
      radiation: cfg.baseRadiation,
      unrest: 4,
      schism: 12,
      weather: 'clear',
      weatherTimer: 0,
      activeEvent: null,
      pendingEventBanner: null,
      lastRealEventSec: 12,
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
      rebellionCoreHp: 320,
      rebellionCoreMaxHp: 320,
      chronicle: `🌍 【${cfg.name}】开启，静待上帝之手。`,
      comboBanner: null,
      lawMilestoneMask: 0,
      extremeTimer: { ice: 0, heat: 0, spore: 0, crusade: 0, deluge: 0, golden: 0 },
      passiveTick: 0,
      boatSpawnTick: 0,
      battleTick: 0,
      disasterTick: 0,
      ufoSpawnTick: 0,
      chatterTick: 0,
      eventTick: 0,
      anomalyTick: 0,
      smogSeconds: 0,
    };
  }

  private createInitialState(mapId: MapId): GameState {
    const firstDish = this.createDishSlot(0, mapId);
    const mapsPlayed = this.meta.mapsPlayed.includes(mapId) ? [...this.meta.mapsPlayed] : [...this.meta.mapsPlayed, mapId];
    const starSeed = (this.meta.metaUpgrades.meta_star_seed || 0) * 18;
    const startFaith = 38 + Math.min(18, this.meta.unlockedAchievements.length) + starSeed;

    return {
      version: 6,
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
      factionFood: firstDish.factionFood,
      factionAlive: firstDish.factionAlive,
      factionTerritory: firstDish.factionTerritory,
      factionTech: firstDish.factionTech,
      factionBiomes: firstDish.factionBiomes,
      factionFusions: firstDish.factionFusions,
      relations: firstDish.relations,
      iceStraitTimer: firstDish.iceStraitTimer,
      unifiedBy: firstDish.unifiedBy,
      rebelFaction: firstDish.rebelFaction,
      celebrationTimer: firstDish.celebrationTimer,
      mourningTimer: firstDish.mourningTimer,
      activeWar: firstDish.activeWar,
      fires: firstDish.fires,
      projectiles: firstDish.projectiles,
      slashes: firstDish.slashes,
      tsunamis: firstDish.tsunamis,
      cleanZones: firstDish.cleanZones,
      decreeBeam: firstDish.decreeBeam,
      floodTimer: firstDish.floodTimer,
      famineActive: firstDish.famineActive,
      plagueActive: firstDish.plagueActive,
      riotActive: firstDish.riotActive,
      overcrowded: firstDish.overcrowded,
      extinctionTimer: firstDish.extinctionTimer,
      disastersSurvived: firstDish.disastersSurvived,
      eraGoals: firstDish.eraGoals,
      chronicleLog: firstDish.chronicleLog,
      liveStatusLine: firstDish.liveStatusLine,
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
      activeEventPrimaryFaction: firstDish.activeEventPrimaryFaction,
      activeEventSecondaryFaction: firstDish.activeEventSecondaryFaction,
      pendingEventBanner: firstDish.pendingEventBanner,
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
      upgradeModalTab: 'run',
      confirmResetMeta: false,
      faith: startFaith,
      lifetimeFaith: startFaith,
      labPoints: this.meta.labPoints,
      lastRunLabPointsEarned: 0,
      metaUpgrades: { ...this.meta.metaUpgrades },
      hallOfFame: [...this.meta.hallOfFame],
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
      activeDrawer: 'none',
      realmDrawerTab: 'biomes',
      chronicleDrawerTab: 'log',
      interactionMode: 'hand',
      inspectTarget: null,
      camX: WORLD_HALF,
      camY: WORLD_HALF,
      camZoom: 1.0,
      guideModalOpen: false,
      achModalOpen: false,
      upgradeModalOpen: false,
      mapModalOpen: false,
      mapModalMode: 'switch',
      envDetailExpanded: false,
      chronicleExpanded: false,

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
        warsFought: 0,
        plaguesCured: 0,
        firesExtinguished: 0,
        alliancesFormed: 0,
        quakesTriggered: 0,
        tsunamisTriggered: 0,
        totalPlaySec: 0,
      },
      shakeTimer: 0,
      shakeMag: 0,
      flashAlpha: 0,
      flashColor: '#ffffff',
      ending: null,
      muted: false,
      paused: false,
      nextEntityId: 1,
    };
  }

  activeDish(): DishSlotState {
    return this.state.dishes[this.state.activeDishIndex] ?? this.state.dishes[0];
  }

  private syncActiveDishToState(): void {
    const d = this.activeDish();
    const s = this.state;
    s.mapId = d.mapId;
    s.season = d.season;
    s.seasonTimer = d.seasonTimer;
    s.seasonsExperienced = d.seasonsExperienced;
    s.timeSec = d.timeSec;
    s.year = d.year;
    s.era = d.era;
    s.eraTimeSec = d.eraTimeSec;
    s.filterRemainingSec = d.filterRemainingSec;
    s.entropy = d.entropy;
    s.factionFood = d.factionFood;
    s.factionAlive = d.factionAlive;
    s.factionTerritory = d.factionTerritory;
    s.factionTech = d.factionTech;
    s.factionBiomes = d.factionBiomes;
    s.factionFusions = d.factionFusions;
    s.relations = d.relations;
    s.iceStraitTimer = d.iceStraitTimer;
    s.unifiedBy = d.unifiedBy;
    s.rebelFaction = d.rebelFaction;
    s.celebrationTimer = d.celebrationTimer;
    s.mourningTimer = d.mourningTimer;
    s.activeWar = d.activeWar;
    s.fires = d.fires;
    s.projectiles = d.projectiles;
    s.slashes = d.slashes;
    s.tsunamis = d.tsunamis;
    s.cleanZones = d.cleanZones;
    s.decreeBeam = d.decreeBeam;
    s.floodTimer = d.floodTimer;
    s.famineActive = d.famineActive;
    s.plagueActive = d.plagueActive;
    s.riotActive = d.riotActive;
    s.overcrowded = d.overcrowded;
    s.extinctionTimer = d.extinctionTimer;
    s.disastersSurvived = d.disastersSurvived;
    s.eraGoals = d.eraGoals;
    s.chronicleLog = d.chronicleLog;
    s.liveStatusLine = d.liveStatusLine;
    s.smogLevel = d.smogLevel;
    s.bridgeBuilt = d.bridgeBuilt;
    s.overdriveTimer = d.overdriveTimer;
    s.chillTimer = d.chillTimer;
    s.pieTimer = d.pieTimer;
    s.temperature = d.temperature;
    s.radiation = d.radiation;
    s.unrest = d.unrest;
    s.schism = d.schism;
    s.weather = d.weather;
    s.weatherTimer = d.weatherTimer;
    s.activeEvent = d.activeEvent;
    s.activeEventPrimaryFaction = d.activeEventPrimaryFaction;
    s.activeEventSecondaryFaction = d.activeEventSecondaryFaction;
    s.pendingEventBanner = d.pendingEventBanner;
    s.seenEvents = d.seenEvents;
    s.storyFlags = d.storyFlags;
    s.eventsResolvedCount = d.eventsResolvedCount;
    s.glassCracks = d.glassCracks;
    s.dishIntegrity = d.dishIntegrity;
    s.rebellion = d.rebellion;
    s.rebellionCoreHp = d.rebellionCoreHp;
    s.rebellionCoreMaxHp = d.rebellionCoreMaxHp;
    s.chronicle = d.chronicle;
    s.comboBanner = d.comboBanner;
    s.citizens = d.citizens;
    s.buildings = d.buildings;
    s.boats = d.boats;
    s.orbs = d.orbs;
    s.anomalies = d.anomalies;
    s.particles = d.particles;
    s.floatingTexts = d.floatingTexts;
    s.speechBubbles = d.speechBubbles;
    s.ufos = d.ufos;
    s.missiles = d.missiles;
  }

  private seedDish(d: DishSlotState, ter: DishTerrain): void {
    const startPerFaction = ter.activeFactions.length >= 4 ? 3 : 4;
    for (const fac of ter.activeFactions) {
      const c = ter.factionCenters[fac];
      this.spawnBuildingIn(d, 'bonfire', fac, c.x, c.y);
      this.spawnBuildingIn(d, 'farm', fac, c.x + 14, c.y + 7);
      this.spawnBuildingIn(d, 'hut', fac, c.x - 14, c.y + 6);
      for (let i = 0; i < startPerFaction; i++) {
        const pt = ter.pickPointInFaction(fac);
        this.spawnCitizenIn(d, ter, 'primitive', fac, pt.x, pt.y, i === 0 ? 'farmer' : 'villager');
      }
      this.spawnOrbIn(d, c.x + 8, c.y - 10, 4, 'faith');
    }
    d.peakPopulation = d.citizens.length;
    seedActMap(d, ter);
  }

  // ---- v7.0 Minimalist Drawer, Inspector & Camera Controls ----
  setActiveDrawer(drawer: ActiveDrawer): void {
    this.sfx.playTap();
    this.state.activeDrawer = this.state.activeDrawer === drawer ? 'none' : drawer;
    if (this.state.activeDrawer !== 'none') {
      this.state.inspectTarget = null;
      this.state.envDetailExpanded = false;
      this.state.chronicleExpanded = false;
      this.state.guideModalOpen = false;
      this.state.achModalOpen = false;
      this.state.upgradeModalOpen = false;
      this.state.mapModalOpen = false;
    }
  }

  setRealmDrawerTab(tab: 'biomes' | 'worlds'): void {
    this.sfx.playTap();
    this.state.realmDrawerTab = tab;
  }

  setChronicleDrawerTab(tab: 'log' | 'ach' | 'endings'): void {
    this.sfx.playTap();
    this.state.chronicleDrawerTab = tab;
    this.state.confirmResetMeta = false;
  }

  setInteractionMode(mode: InteractionMode): void {
    this.sfx.playTap();
    this.state.interactionMode = mode;
    if (mode === 'hand') {
      this.state.selectedDropper = null;
    } else if (!this.state.selectedDropper) {
      this.state.activeDrawer = 'miracles';
    }
  }

  setInspectTarget(target: InspectTarget): void {
    this.state.inspectTarget = target;
  }

  toggleFollowFaction(faction: FactionId): void {
    const dish = this.activeDish();
    if (!dish.factionAlive[faction]) return;
    dish.followedFaction = dish.followedFaction === faction ? null : faction;
    this.sfx.playTap();
  }

  private clampCamera(): void {
    this.state.camZoom = Math.max(OCEAN_MIN_ZOOM, Math.min(OCEAN_MAX_ZOOM, this.state.camZoom));
    const scale = this.dish.radius * this.state.camZoom / WORLD_RADIUS;
    const halfWidth = Math.min((OCEAN_MAX - OCEAN_MIN) / 2, this.dish.viewWidth / (2 * scale));
    const halfHeight = Math.min((OCEAN_MAX - OCEAN_MIN) / 2, (this.dish.stageBottom - this.dish.stageTop) / (2 * scale));
    this.state.camX = Math.max(OCEAN_MIN + halfWidth, Math.min(OCEAN_MAX - halfWidth, this.state.camX));
    this.state.camY = Math.max(OCEAN_MIN + halfHeight, Math.min(OCEAN_MAX - halfHeight, this.state.camY));
  }

  zoomCameraBy(factor: number, focusSx?: number, focusSy?: number): void {
    const prevZoom = this.state.camZoom;
    const nextZoom = Math.max(OCEAN_MIN_ZOOM, Math.min(OCEAN_MAX_ZOOM, prevZoom * factor));
    if (Math.abs(nextZoom - prevZoom) < 0.001) return;
    if (focusSx !== undefined && focusSy !== undefined) {
      const before = this.screenToWorld(focusSx, focusSy);
      this.state.camZoom = nextZoom;
      const after = this.screenToWorld(focusSx, focusSy);
      this.state.camX += before.wx - after.wx;
      this.state.camY += before.wy - after.wy;
    } else {
      this.state.camZoom = nextZoom;
    }
    this.clampCamera();
  }

  panCameraBy(dxScreen: number, dyScreen: number): void {
    const scale = WORLD_RADIUS / Math.max(1, this.dish.radius * this.state.camZoom);
    this.state.camX -= dxScreen * scale;
    this.state.camY -= dyScreen * scale;
    this.clampCamera();
  }

  focusCameraOn(wx: number, wy: number, targetZoom = 1.85): void {
    this.state.camZoom = Math.max(OCEAN_MIN_ZOOM, Math.min(OCEAN_MAX_ZOOM, targetZoom));
    this.state.camX = wx;
    this.state.camY = wy;
    this.clampCamera();
  }

  resetCamera(): void {
    this.sfx.playTap();
    this.state.camZoom = 1.0;
    this.state.camX = WORLD_HALF;
    this.state.camY = WORLD_HALF;
    this.expeditionTargeting = false;
  }

  // ---- Interactive 4-Step Onboarding Tutorial ----
  get openingRescueSite(): Readonly<{ x: number; y: number }> | null {
    return this.openingRescue?.fire ?? null;
  }

  get tutorialDropper(): DropperId | null {
    if (this.state.tutorialStep === 1) return this.openingRescue ? 'rain_grain' : 'seed_life';
    if (this.state.tutorialStep === 2) return this.openingRescue ? 'seed_life' : 'rain_grain';
    return null;
  }

  private startOpeningRescue(): void {
    const d = this.activeDish();
    if (this.state.tutorialStep !== 1 || d.mapId !== DEFAULT_MAP_ID) return;
    const farm = d.buildings.find((b) => b.faction === 'beta' && b.type === 'farm');
    if (!farm) return;
    const fire = spawnFireSpot(this, d, this.terrain, farm.x, farm.y);
    if (!fire) return;

    fire.tutorial = true;
    farm.hp = Math.round(farm.maxHp * 0.45);
    this.openingRescue = { farm, fire };
  }

  private clearOpeningRescue(): void {
    if (!this.openingRescue) return;
    const { farm, fire } = this.openingRescue;
    const d = this.activeDish();
    const fireIndex = d.fires.indexOf(fire);
    if (fireIndex >= 0) {
      d.fires.splice(fireIndex, 1);
      farm.hp = farm.maxHp;
    }
    this.openingRescue = null;
  }

  advanceTutorial(): void {
    if (this.state.tutorialStep === 0) return;
    if (this.state.tutorialStep === 1 && this.openingRescue?.fire.tutorial) return;
    this.sfx.playTap();
    if (this.state.tutorialStep < 4) {
      this.state.tutorialStep += 1;
      if (this.state.tutorialStep === 1 || this.state.tutorialStep === 2) this.state.dockPage = 0;
      if (this.state.tutorialStep === 3 || (this.state.tutorialStep === 2 && this.openingRescue)) {
        this.state.selectedDropper = null;
        this.state.interactionMode = 'hand';
        this.state.activeDrawer = 'none';
      }
    } else {
      // Step 4 finish -> grant creator gift!
      this.clearOpeningRescue();
      this.state.tutorialStep = 0;
      this.state.faith += 30;
      this.state.lifetimeFaith += 30;
      this.pushInfoToast('🎁 创世启程礼：+30★ 神恩已到账！', 'good');
      this.saveMeta();
    }
  }

  skipTutorial(): void {
    this.sfx.playTap();
    this.clearOpeningRescue();
    this.state.tutorialStep = 0;
    this.saveMeta();
  }

  restartTutorial(): void {
    this.sfx.playTap();
    this.clearOpeningRescue();
    this.state.activeDrawer = 'none';
    this.state.guideModalOpen = false;
    this.state.dockPage = 0;
    this.state.selectedDropper = null;
    this.state.interactionMode = 'hand';
    this.state.tutorialStep = 1;
  }

  toggleGuideModal(open?: boolean): void {
    this.sfx.playTap();
    this.state.guideModalOpen = open ?? !this.state.guideModalOpen;
    if (this.state.guideModalOpen) {
      this.state.achModalOpen = false;
      this.state.upgradeModalOpen = false;
      this.state.mapModalOpen = false;
      this.state.chronicleExpanded = false;
    }
  }

  toggleChronicleExpanded(): void {
    this.sfx.playTap();
    this.state.chronicleExpanded = !this.state.chronicleExpanded;
    if (this.state.chronicleExpanded) this.state.envDetailExpanded = false;
  }

  // ---- Multi-World Slots ----
  getNewDishCost(): number {
    return this.state.dishes.length === 1 ? 45 : 85;
  }

  switchDish(index: number): void {
    if (index < 0 || index >= this.state.dishes.length) return;
    if (index === this.state.activeDishIndex) return;
    this.sfx.playTap();
    this.clearOpeningRescue();
    this.state.tutorialStep = 0;
    this.state.activeDishIndex = index;
    this.state.ending = null;
    this.state.phase = 'running';
    const d = this.activeDish();
    this.terrain.generate(d.mapId, d.terrainMods, d.factionBiomes);
    this.resetCamera();
    this.state.inspectTarget = null;
    this.syncActiveDishToState();
    if (d.acts.outcome && !d.acts.endless) {
      this.state.phase = 'ending';
      this.state.ending = d.acts.outcome;
    }
  }

  openNewDishModal(): void {
    if (this.state.dishes.length >= 3) return;
    const cost = this.getNewDishCost();
    if (this.state.faith < cost) {
      this.pushInfoToast(`开辟新世界需 ${cost}★ 神恩`, 'warn');
      return;
    }
    this.toggleMapModal(true, 'new_dish');
  }

  createSecondOrThirdDish(mapId: MapId): void {
    if (this.state.dishes.length >= 3) return;
    const cost = this.getNewDishCost();
    if (!this.spendFaith(cost)) return;
    this.clearOpeningRescue();
    const newIdx = this.state.dishes.length;
    const slot = this.createDishSlot(newIdx, mapId);
    this.terrain.generate(mapId, slot.terrainMods, slot.factionBiomes);
    this.seedDish(slot, this.terrain);
    this.state.dishes.push(slot);
    this.state.unlockedDishSlots = this.state.dishes.length;
    this.state.activeDishIndex = newIdx;
    this.state.mapModalOpen = false;
    this.state.activeDrawer = 'none';
    this.resetCamera();
    if (!this.state.mapsPlayed.includes(mapId)) this.state.mapsPlayed.push(mapId);
    if (this.state.mapsPlayed.length >= 3) this.unlockAchievement('world_wanderer');
    this.syncActiveDishToState();
    this.pushInfoToast(`🌍 已开辟 #${newIdx + 1} 世界【${MAP_BY_ID[mapId].shortName}】`, 'good');
    this.saveMeta();
  }

  resetGame(incrementRuns = false, mapOverride?: MapId): void {
    this.sfx.playTap();
    this.usedHeatThisRun = false;
    this.usedChillThisRun = false;
    this.expeditionTargeting = false;
    const targetMap = mapOverride ?? DEFAULT_MAP_ID;
    if (incrementRuns) this.state.totalRuns += 1;
    const keepTut = this.state.tutorialStep;
    const fresh = this.createInitialState(targetMap);
    fresh.tutorialStep = keepTut > 0 ? 1 : 0;
    fresh.totalRuns = this.state.totalRuns;
    fresh.muted = this.state.muted;
    this.openingRescue = null;
    Object.assign(this.state, fresh);
    this.terrain.generate(targetMap, [], this.activeDish().factionBiomes);
    this.seedDish(this.activeDish(), this.terrain);
    this.startOpeningRescue();
    this.placeLegacySite();
    this.syncActiveDishToState();
    if (!this.state.mapsPlayed.includes(targetMap)) this.state.mapsPlayed.push(targetMap);
    if (this.state.mapsPlayed.length >= 3) this.unlockAchievement('world_wanderer');
    this.saveMeta();
  }

  selectMap(mapId: MapId): void {
    if (this.state.mapModalMode === 'new_dish') {
      this.createSecondOrThirdDish(mapId);
      return;
    }
    this.state.mapModalOpen = false;
    this.state.activeDrawer = 'none';
    const existing = this.state.dishes.findIndex((dish) => dish.mapId === mapId);
    if (existing >= 0) {
      this.switchDish(existing);
    } else {
      const index = this.state.dishes.length;
      const slot = this.createDishSlot(index, mapId);
      this.state.dishes.push(slot);
      this.switchDish(index);
      this.seedDish(slot, this.terrain);
      this.syncActiveDishToState();
      if (!this.state.mapsPlayed.includes(mapId)) this.state.mapsPlayed.push(mapId);
      if (this.state.mapsPlayed.length >= 3) this.unlockAchievement('world_wanderer');
    }
    this.saveRun();
    this.pushInfoToast(`已切换世界：【${MAP_BY_ID[mapId].name}】`, 'info');
  }

  selectRandomMap(): void {
    const pick = this.pickRandomMapId(this.activeDish().mapId);
    this.selectMap(pick);
  }

  hasLaw(id: LawId): boolean {
    return this.state.activeLaws.includes(id);
  }

  isDropperUnlocked(id: DropperId): boolean {
    const cfg = DROPPER_BY_ID[id];
    if (this.state.unlockedDroppers.includes(id)) return true;
    if ((!cfg.unlockAchId || id === 'plague_phage' || id === 'plague_mist') && (cfg.unlockEra ?? 0) <= this.activeDish().era) return true;
    return false;
  }

  isSeaFrozenIn(d: DishSlotState): boolean {
    return d.mapId !== 'volcanic_rift' && (d.temperature <= 0 || d.weather === 'blizzard' || d.iceStraitTimer > 0);
  }

  isSeaFrozen(): boolean {
    return this.isSeaFrozenIn(this.activeDish());
  }

  maxCitizensCap(): number {
    return 62 + this.state.labUpgrades.thermostat * 8;
  }

  getDropperCost(id: DropperId): number {
    const cfg = DROPPER_BY_ID[id];
    let cost = cfg.costFaith;
    if (id === 'rain_grain') {
      cost = Math.max(4, cost - (this.state.metaUpgrades.meta_rain || 0) * 2);
    }
    const used = this.state.stats.dropsByDropper[id] || 0;
    const scale = 1 + Math.min(0.65, used * 0.04);
    return Math.max(4, Math.round(cost * scale));
  }

  getLabUpgradeCost(id: LabUpgradeId): number {
    const cfg = LAB_UPGRADE_BY_ID[id];
    const lv = this.state.labUpgrades[id] || 0;
    return Math.round(cfg.baseCost * Math.pow(cfg.costScale, lv));
  }

  getMetaUpgradeCost(id: MetaUpgradeId): number {
    const cfg = META_UPGRADE_BY_ID[id];
    const lv = this.state.metaUpgrades[id] || 0;
    return cfg.baseCost + lv * cfg.costStep;
  }

  getLawRerollCost(): number {
    return 14 + this.state.lawRerollCount * 10;
  }

  hasAffordableLabUpgrade(): boolean {
    for (const id of Object.keys(LAB_UPGRADE_BY_ID) as LabUpgradeId[]) {
      const cfg = LAB_UPGRADE_BY_ID[id];
      const lv = this.state.labUpgrades[id] || 0;
      if (lv < cfg.maxLevel && this.state.faith >= this.getLabUpgradeCost(id)) return true;
    }
    return false;
  }

  getActiveEventView(): ResolvedEventView | null {
    const d = this.activeDish();
    if (!d.activeEvent) return null;
    const view = resolveEventView(d.activeEvent, d.mapId, d.activeEventPrimaryFaction, d.activeEventSecondaryFaction, d.factionBiomes);
    if (d.activeEvent === 'legacy_ruins' && this.meta.legacy) view.title = this.meta.legacy.name;
    return view;
  }

  getVisibleEventChoices(): DishEventChoice[] {
    return this.getActiveEventView()?.choices ?? [];
  }

  getTotalFoodActive(): number {
    return getTotalFood(this.activeDish());
  }

  getCivRouteActive(): { routeName: string; detail: string; color: string } {
    return getCivRouteSummary(this.activeDish(), this.terrain);
  }

  getStageObjectiveLine(): string {
    const d = this.activeDish();
    const eraCfg = ERAS[d.era];
    const food = getTotalFood(d);
    const bestTech = TECH_STAGE_NAMES[getHighestTech(d, this.terrain.activeFactions)];
    const undone = d.eraGoals.find((g) => !g.done);
    const goalStr = undone ? `目标:${undone.label}(${undone.current}/${undone.target})` : `${eraCfg.name}目标达成`;
    return `【${eraCfg.name}·${bestTech}·第${d.year}年】 ${goalStr} · 🌾${food}`;
  }

  getObjectiveText(): string {
    return this.activeDish().liveStatusLine;
  }

  setSpeed(mult: SpeedMultiplier): void {
    if (this.state.speed2xLocked && mult > 1) {
      this.pushInfoToast('加速键被叛乱飞碟锁死！快用[擦除]划掉它！', 'danger');
      this.sfx.playAlarm();
      return;
    }
    this.sfx.playTap();
    this.state.speedMultiplier = mult;
  }

  toggleMute(): void {
    this.state.muted = !this.state.muted;
    this.sfx.setMuted(this.state.muted);
  }

  toggleAchModal(open?: boolean): void {
    this.sfx.playTap();
    this.state.achModalOpen = open ?? !this.state.achModalOpen;
    this.state.confirmResetMeta = false;
    if (this.state.achModalOpen) {
      this.state.upgradeModalOpen = false;
      this.state.mapModalOpen = false;
      this.state.guideModalOpen = false;
    }
  }

  toggleUpgradeModal(open?: boolean, tab?: 'run' | 'meta'): void {
    this.sfx.playTap();
    this.state.upgradeModalOpen = open ?? !this.state.upgradeModalOpen;
    if (tab) this.state.upgradeModalTab = tab;
    if (this.state.upgradeModalOpen) {
      this.state.achModalOpen = false;
      this.state.mapModalOpen = false;
      this.state.guideModalOpen = false;
    }
  }

  setUpgradeModalTab(tab: 'run' | 'meta'): void {
    this.sfx.playTap();
    this.state.upgradeModalTab = tab;
  }

  toggleMapModal(open?: boolean, mode: 'switch' | 'new_dish' = 'switch'): void {
    this.sfx.playTap();
    this.state.mapModalMode = mode;
    this.state.mapModalOpen = open ?? !this.state.mapModalOpen;
    if (this.state.mapModalOpen) {
      this.state.achModalOpen = false;
      this.state.upgradeModalOpen = false;
      this.state.guideModalOpen = false;
    }
  }

  setAchBranch(branch: GameState['achBranchTab']): void {
    this.sfx.playTap();
    this.state.achBranchTab = branch;
  }

  requestResetMeta(): void {
    if (!this.state.confirmResetMeta) {
      this.state.confirmResetMeta = true;
      this.pushInfoToast('再点一次确认清空所有永久遗珍与成就', 'danger');
      return;
    }
    this.resetMetaProgress();
  }

  cycleDockPage(delta: 1 | -1 = 1): void {
    this.sfx.playTap();
    this.state.dockPage = (((this.state.dockPage + delta) % 4 + 4) % 4) as 0 | 1 | 2 | 3;
  }

  selectDropper(id: DropperId | null, closeDrawer = true): void {
    if (id && this.openingRescue && this.state.tutorialStep === 1 && id !== 'rain_grain') return;
    if (id !== null && !this.isDropperUnlocked(id)) {
      const cfg = DROPPER_BY_ID[id];
      const achTitle = cfg.unlockAchId ? ACHIEVEMENT_BY_ID[cfg.unlockAchId]?.title : `第 ${(cfg.unlockEra ?? 1) + 1} 时代`;
      this.pushInfoToast(`需达成【${achTitle}】解锁`, 'warn');
      this.sfx.playTap();
      return;
    }
    if (id) this.expeditionTargeting = false;
    this.sfx.playTap();
    const next = this.state.selectedDropper === id ? null : id;
    this.state.selectedDropper = next;
    this.state.interactionMode = next ? 'cast' : 'hand';
    if (next && closeDrawer && this.state.activeDrawer === 'miracles') {
      this.state.activeDrawer = 'none';
    }
    if (next) this.state.inspectTarget = null;
  }

  spendFaith(amount: number): boolean {
    if (this.state.faith < amount) return false;
    this.state.faith -= amount;
    return true;
  }

  buyLabUpgrade(id: LabUpgradeId): void {
    const cfg = LAB_UPGRADE_BY_ID[id];
    const lv = this.state.labUpgrades[id] || 0;
    if (lv >= cfg.maxLevel) return;
    const cost = this.getLabUpgradeCost(id);
    if (!this.spendFaith(cost)) {
      this.pushInfoToast(`需要 ${cost}★ 神恩`, 'warn');
      return;
    }
    this.state.labUpgrades[id] = lv + 1;
    const d = this.activeDish();
    if (id === 'glass_armor') d.dishIntegrity = Math.min(100, d.dishIntegrity + 20);
    if (id === 'catalyst') {
      const gain = Math.round(130 + d.era * 240);
      d.entropy += gain;
      for (const f of this.terrain.activeFactions) {
        if (d.factionAlive[f]) this.advanceFactionTech(d, f, 30);
      }
      this.pushInfoToast(`✨ 启蒙圣光降世：+${gain}◈ 声望与全族科技跃进！`, 'good');
    } else {
      this.pushInfoToast(`✨ 圣坛加护【${cfg.name}】升至 Lv.${lv + 1}`, 'good');
    }
    this.sfx.playEraUp();
    this.syncActiveDishToState();
  }

  buyMetaUpgrade(id: MetaUpgradeId): void {
    const cfg = META_UPGRADE_BY_ID[id];
    const lv = this.state.metaUpgrades[id] || 0;
    if (lv >= cfg.maxLevel) return;
    const cost = this.getMetaUpgradeCost(id);
    if (this.state.labPoints < cost) {
      this.pushInfoToast(`需要 ${cost}✨ 创世遗珍点`, 'warn');
      return;
    }
    this.state.labPoints -= cost;
    this.state.metaUpgrades[id] = lv + 1;
    this.sfx.playEraUp();
    this.pushInfoToast(`✨ 永久遗珍【${cfg.name}】升至 Lv.${lv + 1}`, 'good');
    this.saveMeta();
  }

  // ---- Contextual Law Selection & Immediate Visible Dish Feedback ----
  offerLawChoicesFor(d: DishSlotState, ter: DishTerrain): void {
    const picks = selectContextualLaws(d, ter, this.state.activeLaws);
    if (picks.length === 0) return;
    this.state.pendingLawChoices = picks;
    this.sfx.playEraUp();
  }

  rerollLaws(): void {
    const cost = this.getLawRerollCost();
    if (!this.spendFaith(cost)) {
      this.pushInfoToast(`重拟诏令需 ${cost}★ 神恩`, 'warn');
      return;
    }
    this.state.lawRerollCount += 1;
    this.offerLawChoicesFor(this.activeDish(), this.terrain);
  }

  pickLaw(id: LawId): void {
    if (!this.state.pendingLawChoices.includes(id)) return;
    this.state.activeLaws.push(id);
    this.state.pendingLawChoices = [];
    const cfg = LAW_BY_ID[id];
    const d = this.activeDish();
    const living = this.terrain.activeFactions.filter((f) => d.factionAlive[f]);
    const mainFac = living[0] ?? 'alpha';

    // Immediate dramatic visual god-beam sweeping across the dish!
    d.decreeBeam = { color: cfg.color, title: `📜 颁布诏令：${cfg.name}`, timer: 2.2, maxTimer: 2.2 };
    this.triggerShake(0.22, 3.2, cfg.color);
    this.sfx.playCombo();

    // Execute tangible, unmistakable immediate world effects for every single law!
    switch (id) {
      case 'pangea_border_walls':
        for (const fac of living) {
          const pt = this.terrain.factionDocks[fac];
          this.spawnBuildingIn(d, 'watchtower', fac, pt.x, pt.y);
          this.spawnBurstIn(d, pt.x, pt.y, '#4ade80', 8, 'spark');
        }
        break;
      case 'archipelago_armada':
        launchCrossFactionBoat(this, d, this.terrain, true);
        launchCrossFactionBoat(this, d, this.terrain, true);
        for (const fac of living) d.factionFood[fac] += 20;
        break;
      case 'atoll_sacred_tithe':
        this.spawnBuildingIn(d, 'totem', 'gamma', WORLD_HALF, WORLD_HALF);
        d.factionFood.gamma += 45;
        this.spawnBurstIn(d, WORLD_HALF, WORLD_HALF, '#fde047', 16, 'firework');
        break;
      case 'volcanic_obsidian_forge':
        for (const fac of living) {
          const c = this.terrain.factionCenters[fac];
          this.spawnBuildingIn(d, 'refinery', fac, c.x + 8, c.y);
          this.advanceFactionTech(d, fac, 55, 1);
        }
        break;
      case 'glacier_ice_granary':
        for (const fac of living) d.factionFood[fac] += 40;
        d.unrest = Math.max(0, d.unrest - 16);
        break;
      case 'fungal_symbiosis_pact':
        for (const c of d.citizens) {
          if (c.infected > 0 && Math.random() < 0.6) {
            c.infected = 0;
            c.immune = true;
          }
        }
        this.spawnOrbIn(d, WORLD_HALF, WORLD_HALF, 18, 'insight');
        break;
      case 'crisis_open_granaries':
        for (const fac of living) {
          d.factionFood[fac] += 45;
          const pt = this.terrain.pickPointInFaction(fac);
          this.spawnBuildingIn(d, 'farm', fac, pt.x, pt.y);
        }
        d.famineActive = false;
        d.unrest = Math.max(0, d.unrest - 18);
        break;
      case 'crisis_war_conscription':
        for (const c of d.citizens.slice(0, 6)) {
          c.role = 'soldier';
          c.carry = 'banner';
          c.hp = c.maxHp;
        }
        break;
      case 'crisis_peace_charter':
        d.activeWar = null;
        if (living.length >= 2) this.formAllianceIn(d, this.terrain, living[0], living[1]);
        d.celebrationTimer = 8;
        break;
      case 'crisis_quarantine_edict':
        for (const c of d.citizens) {
          if (c.infected > 0 && Math.random() < 0.65) {
            c.infected = 0;
            c.immune = true;
          }
        }
        d.plagueActive = d.citizens.some((c) => c.infected > 0);
        break;
      case 'crisis_colonial_expansion':
        d.unrest = Math.max(0, d.unrest - 24);
        for (const fac of living.slice(0, 2)) {
          const pt = this.terrain.pickPointInFaction(fac);
          this.spawnBuildingIn(d, 'hut', fac, pt.x, pt.y);
        }
        break;
      case 'crisis_imperial_centralize':
        d.riotActive = false;
        d.entropy += 90;
        if (d.unifiedBy) {
          const pt = this.terrain.factionCenters[d.unifiedBy];
          this.spawnBuildingIn(d, 'watchtower', d.unifiedBy, pt.x + 8, pt.y);
        }
        break;
      case 'crisis_federal_autonomy':
        d.unrest = Math.max(0, d.unrest - 30);
        d.celebrationTimer = 9;
        d.rebelFaction = null;
        break;
      case 'crisis_firebreak_guild':
        d.fires.length = 0;
        d.temperature = Math.max(-18, d.temperature - 8);
        break;
      case 'route_golden_trade':
        for (let i = 0; i < 4; i++) {
          const pt = this.terrain.pickRandomPlayablePoint();
          this.spawnOrbIn(d, pt.x, pt.y, 12, i % 2 === 0 ? 'faith' : 'insight');
        }
        launchCrossFactionBoat(this, d, this.terrain, true);
        break;
      case 'route_iron_hegemony':
        this.spawnHeroIn(d, mainFac);
        break;
      case 'route_steam_revolution':
        this.advanceFactionTech(d, mainFac, 75, 2);
        this.spawnBuildingIn(d, 'refinery', mainFac, this.terrain.factionCenters[mainFac].x + 10, this.terrain.factionCenters[mainFac].y);
        break;
      case 'route_mech_ascension': {
        const pt = this.terrain.factionCenters[mainFac];
        this.spawnBuildingIn(d, 'cyber_spire', mainFac, pt.x - 10, pt.y);
        this.advanceFactionTech(d, mainFac, 95, 3);
        let cnt = 0;
        for (const c of d.citizens) {
          if (cnt < 2 && c.faction === mainFac) {
            this.mutateCitizenIn(d, c, 'cyborg');
            cnt += 1;
          }
        }
        break;
      }
      case 'route_soul_rites': {
        const pt = this.terrain.pickPointInFaction(mainFac);
        this.spawnBuildingIn(d, 'furnace', mainFac, pt.x, pt.y);
        this.spawnCitizenIn(d, this.terrain, 'ghost', mainFac, pt.x + 4, pt.y);
        this.spawnCitizenIn(d, this.terrain, 'ghost', mainFac, pt.x - 4, pt.y);
        break;
      }
      case 'route_spore_covenant': {
        const pt = this.terrain.pickPointInFaction(mainFac);
        this.spawnBuildingIn(d, 'spore_hive', mainFac, pt.x, pt.y);
        d.radiation = Math.min(100, d.radiation + 18);
        break;
      }
      case 'route_hero_epic':
        this.spawnHeroIn(d, mainFac);
        break;
      case 'route_storm_baptism': {
        const c = d.citizens[0];
        if (c) this.mutateCitizenIn(d, c, 'arc');
        this.spawnOrbIn(d, WORLD_HALF, WORLD_HALF, 20, 'insight');
        break;
      }
      case 'route_aurora_festival':
        d.weather = 'aurora';
        d.weatherTimer = 36;
        d.unrest = Math.max(0, d.unrest - 22);
        d.celebrationTimer = 8;
        break;
      case 'route_beyond_sky':
        d.entropy += 120;
        d.glassCracks = Math.min(5, d.glassCracks + 2);
        d.storyFlags.push('sky_awoken');
        break;
    }

    pushChronicleEntry(d, `📜 颁布诏令【${cfg.name}】：${cfg.immediateEffect}`, 'good');
    if (this.state.activeLaws.length >= 3) this.unlockAchievement('decree_architect');
    this.syncActiveDishToState();
  }

  // ---- Event Handling ----
  get nextRunLegacy(): Readonly<RunLegacy> | null {
    return this.meta.legacy;
  }

  get visibleLegacySite(): DishSlotState['legacySite'] {
    const dish = this.activeDish();
    return this.state.tutorialStep === 0 && dish.timeSec >= LEGACY_DISCOVERY_TIME ? dish.legacySite : null;
  }

  private placeLegacySite(): void {
    const dish = this.activeDish();
    if (dish.slotIndex === 0 && this.meta.legacy) dish.legacySite = findLegacySite(dish, this.terrain);
  }

  openLegacySite(): boolean {
    const site = this.visibleLegacySite;
    const dish = this.activeDish();
    if (!site || !this.meta.legacy || dish.activeEvent) return false;
    const faction = dish.factionTerritory[this.terrain.factionAt(site.x, site.y)];
    const recipient = dish.factionAlive[faction] ? faction : this.terrain.activeFactions.find((id) => dish.factionAlive[id]);
    if (!recipient) return false;
    dish.activeEvent = 'legacy_ruins';
    dish.activeEventPrimaryFaction = recipient;
    dish.activeEventSecondaryFaction = undefined;
    this.state.inspectTarget = null;
    this.sfx.playTap();
    this.syncActiveDishToState();
    return true;
  }

  equipPrayerMiracle(): boolean {
    const prayer = this.activeDish().prayer;
    if (!prayer || this.state.tutorialStep !== 0) return false;
    if (this.state.selectedDropper !== 'rain_grain') this.selectDropper('rain_grain');
    return true;
  }

  get quietPactFaction(): FactionId | null {
    const dish = this.activeDish();
    if (this.state.tutorialStep > 0 || dish.timeSec < 12 || dish.prayer || dish.famineActive ||
        dish.activeWar || dish.pendingEventBanner || this.state.faith < this.getDropperCost('olive_pact')) return null;
    const living = this.terrain.activeFactions.filter((id) => dish.factionAlive[id]);
    const eligible = living.filter((id) => {
      const p = this.terrain.factionCenters[id];
      return this.terrain.isWalkable(p.x, p.y, false) &&
        dish.factionTerritory[this.terrain.factionAt(p.x, p.y)] === id &&
        living.some((other) => other !== id && getRelation(dish, id, other) !== 'allied');
    });
    return dish.followedFaction && eligible.includes(dish.followedFaction)
      ? dish.followedFaction
      : eligible[0] ?? null;
  }

  equipPactOpportunity(): boolean {
    if (!this.quietPactFaction) return false;
    if (this.state.selectedDropper !== 'olive_pact') this.selectDropper('olive_pact');
    return true;
  }

  openPendingEvent(): void {
    const d = this.activeDish();
    if (!d.pendingEventBanner) return;
    this.sfx.playTap();
    d.activeEvent = d.pendingEventBanner.eventId;
    d.activeEventPrimaryFaction = d.pendingEventBanner.primaryFaction;
    d.activeEventSecondaryFaction = d.pendingEventBanner.secondaryFaction;
    d.pendingEventBanner = null;
    this.syncActiveDishToState();
  }

  resolveDishEvent(choiceId: string): void {
    const d = this.activeDish();
    if (!d.activeEvent) return;
    const evId = d.activeEvent;
    const cfg = DISH_EVENTS[evId];
    const ch = cfg.choices.find((c) => c.id === choiceId);
    if (!ch) return;
    if (ch.costFaith && this.state.faith < ch.costFaith) {
      this.pushInfoToast(`需要 ${ch.costFaith}★ 神恩`, 'warn');
      return;
    }
    this.resolveEventInSlot(d, this.terrain, evId, choiceId);
  }

  resolveEventInSlot(d: DishSlotState, ter: DishTerrain, eventId: DishEventId, choiceId: string): void {
    const p1 = d.activeEventPrimaryFaction ?? 'alpha';
    const p2 = d.activeEventSecondaryFaction ?? 'beta';
    const outcome = resolveDishEventOutcome(eventId, choiceId, d.mapId, p1, p2);
    const scannerBonus = 1 + this.state.labUpgrades.scanner * 0.22;

    if (outcome.faithDelta < 0) this.spendFaith(-outcome.faithDelta);
    else if (outcome.faithDelta > 0) this.addFaithIn(d, Math.round(outcome.faithDelta * scannerBonus), WORLD_HALF, WORLD_HALF, true);

    d.entropy += Math.round(outcome.entropyDelta * scannerBonus);
    d.temperature = Math.max(-24, Math.min(82, d.temperature + outcome.tempDelta));
    d.radiation = Math.max(0, Math.min(100, d.radiation + outcome.radDelta));
    d.unrest = Math.max(0, Math.min(100, d.unrest + outcome.unrestDelta));
    d.schism = Math.max(0, Math.min(100, d.schism + outcome.schismDelta));

    if (outcome.setWeather) {
      d.weather = outcome.setWeather;
      d.weatherTimer = 28;
    }
    if (outcome.addStoryFlag && !d.storyFlags.includes(outcome.addStoryFlag)) d.storyFlags.push(outcome.addStoryFlag);
    if (outcome.queueEvent) d.queuedEvents.push({ ...outcome.queueEvent, primaryFaction: p1, secondaryFaction: p2 });

    if (outcome.addFood) {
      if (outcome.addFood.faction === 'all') {
        for (const f of ter.activeFactions) if (d.factionAlive[f]) d.factionFood[f] = Math.min(180, d.factionFood[f] + outcome.addFood.amount);
      } else {
        d.factionFood[outcome.addFood.faction] = Math.min(180, d.factionFood[outcome.addFood.faction] + outcome.addFood.amount);
      }
      d.famineActive = false;
    }
    if (outcome.stopWar && d.activeWar) {
      setRelation(d, d.activeWar.attacker, d.activeWar.defender, 'neutral');
      d.activeWar = null;
      d.mourningTimer = 8;
    }
    if (outcome.formAlliance) this.formAllianceIn(d, ter, outcome.formAlliance.a, outcome.formAlliance.b);
    if (outcome.fuseAllies) this.fuseAlliesIn(d, ter, outcome.fuseAllies.a, outcome.fuseAllies.b);
    if (outcome.freezeStraitSec) {
      d.iceStraitTimer = Math.max(d.iceStraitTimer, outcome.freezeStraitSec);
    }
    if (outcome.startWar) this.startWarIn(d, outcome.startWar.attacker, outcome.startWar.defender, outcome.startWar.reason);
    if (outcome.advanceTech) {
      if (outcome.advanceTech.faction === 'all') {
        for (const f of ter.activeFactions) if (d.factionAlive[f]) this.advanceFactionTech(d, f, outcome.advanceTech.xp, outcome.advanceTech.forceMinStage);
      } else {
        this.advanceFactionTech(d, outcome.advanceTech.faction, outcome.advanceTech.xp, outcome.advanceTech.forceMinStage);
      }
    }
    if (outcome.spawnHero) this.spawnHeroIn(d, outcome.spawnHero.faction);
    if (outcome.triggerQuake) {
      const pt = ter.factionCenters[outcome.triggerQuake.faction ?? p1];
      this.triggerEarthquakeIn(d, ter, pt.x, pt.y);
    }
    if (outcome.triggerTsunami) this.triggerTsunamiIn(d, ter);
    if (outcome.sparkRebels) this.sparkRebellionUprising(d, ter, outcome.sparkRebels.faction ?? p1);
    if (outcome.curePlague) {
      for (const c of d.citizens) {
        if (c.infected > 0) {
          c.infected = 0;
          c.immune = true;
        }
      }
      d.plagueActive = false;
      this.unlockAchievement('plague_doctor');
      this.recordDisasterSurvived(d);
    }
    if (outcome.sparkPlague) {
      const target = d.citizens.find((c) => c.faction === (outcome.sparkPlague?.faction ?? p1) && !c.immune);
      if (target) {
        target.infected = 18;
        d.plagueActive = true;
      }
    }
    if (outcome.extinguishAllFires) {
      d.fires.length = 0;
      this.recordDisasterSurvived(d);
    }
    if (outcome.igniteWildfire) {
      const pt = ter.pickPointInFaction(outcome.igniteWildfire.faction ?? p1);
      spawnFireSpot(this, d, ter, pt.x, pt.y);
    }
    if (outcome.pacifyRiots) {
      d.riotActive = false;
      for (const c of d.citizens) if (c.state === 'riot') c.state = 'idle';
    }
    if (outcome.mutateArea) {
      let n = 0;
      for (const c of d.citizens) {
        if (n < outcome.mutateArea.count && c.faction === outcome.mutateArea.faction) {
          this.mutateCitizenIn(d, c, outcome.mutateArea.to);
          n += 1;
        }
      }
      if (n === 0) {
        const pt = ter.pickPointInFaction(outcome.mutateArea.faction);
        this.spawnCitizenIn(d, ter, outcome.mutateArea.to, outcome.mutateArea.faction, pt.x, pt.y);
      }
    }
    if (outcome.buildStructure) {
      const pt = (eventId === 'legacy_ruins' && d.legacySite) || ter.pickPointInFaction(outcome.buildStructure.faction);
      this.spawnBuildingIn(d, outcome.buildStructure.type, outcome.buildStructure.faction, pt.x, pt.y);
    }
    if (outcome.unlockAchievement) this.unlockAchievement(outcome.unlockAchievement);
    if (outcome.triggerComboName) {
      this.triggerCombo(d, outcome.triggerComboName, outcome.triggerComboColor ?? '#fde047', 25, 0, WORLD_HALF, WORLD_HALF);
    }

    if (!d.seenEvents.includes(eventId)) d.seenEvents.push(eventId);
    d.eventsResolvedCount += 1;
    if (d.eventsResolvedCount >= 5) this.unlockAchievement('fate_weaver');
    d.activeEvent = null;
    pushChronicleEntry(d, outcome.logLine, 'info', eventId === 'legacy_ruins' ? {
      kind: 'legacy',
      factions: [p1],
      text: choiceId === 'restore_granary' ? '你让前代遗址重新长出农田' : '你从前代遗址找回了失传的技艺',
    } : undefined);
    if (eventId === 'legacy_ruins') {
      d.legacySite = null;
      this.meta.legacy = null;
      this.saveMeta();
    }
    this.sfx.playTap();
    this.syncActiveDishToState();
  }

  // ---- Coordinate Conversion & Pointer Handling ----
  updateDishTransform(
    cx: number, cy: number, radius: number, viewWidth: number, viewHeight: number, stageTop: number, stageBottom: number,
  ): void {
    const resized = this.dish.viewWidth !== viewWidth || this.dish.viewHeight !== viewHeight ||
      this.dish.stageTop !== stageTop || this.dish.stageBottom !== stageBottom;
    this.dish.cx = cx;
    this.dish.cy = cy;
    this.dish.radius = radius;
    this.dish.viewWidth = viewWidth;
    this.dish.viewHeight = viewHeight;
    this.dish.stageTop = stageTop;
    this.dish.stageBottom = stageBottom;
    if (resized) this.clampCamera();
  }

  private isOnWorldStage(sx: number, sy: number): boolean {
    return sx >= 0 && sx <= this.dish.viewWidth && sy >= this.dish.stageTop && sy <= this.dish.stageBottom;
  }

  handleExpeditionControl(): void {
    const dish = this.activeDish();
    if (dish.expedition) {
      const point = expeditionPosition(dish.expedition, dish.expedition.progress);
      this.focusCameraOn(point.x, point.y, 1.0);
      this.sfx.playTap();
      return;
    }
    if (dish.chartedRoutes.length >= SEA_REGIONS.length) return;
    this.expeditionTargeting = !this.expeditionTargeting;
    if (this.expeditionTargeting) {
      this.state.selectedDropper = null;
      this.state.interactionMode = 'hand';
      this.state.inspectTarget = null;
    }
    this.sfx.playTap();
  }

  private launchExpedition(wx: number, wy: number): void {
    if (!isOuterOcean(wx, wy)) {
      this.addFloatingTextIn(this.activeDish(), wx, wy, '点外围云层确定远征方向', '#bae6fd');
      return;
    }
    const dish = this.activeDish();
    const region = selectSeaRegion(wx, wy);
    if (dish.chartedRoutes.some((route) => route.region === region)) {
      this.addFloatingTextIn(dish, wx, wy, '这里已有航线，换个方向试试', '#bae6fd');
      return;
    }
    const faction = dish.followedFaction && dish.factionAlive[dish.followedFaction]
      ? dish.followedFaction
      : this.terrain.activeFactions.find((id) => dish.factionAlive[id]);
    if (region < 0 || !faction) return;
    const target = SEA_REGIONS[region];
    let coast = this.terrain.factionDocks[faction];
    let bestDistance = Infinity;
    for (const point of this.terrain.shorePoints) {
      const owner = dish.factionTerritory[this.terrain.factionAt(point.x, point.y)];
      if (owner !== faction) continue;
      const distance = Math.hypot(target.x - point.x, target.y - point.y);
      if (distance < bestDistance) {
        coast = point;
        bestDistance = distance;
      }
    }
    dish.expedition = { faction, region, startX: coast.x, startY: coast.y, progress: 0 };
    this.expeditionTargeting = false;
    this.sfx.playTap();
    pushChronicleEntry(dish, `⛵ ${getFactionName(dish.mapId, faction)}的远征船驶向未知海域。`);
    this.saveRun();
  }

  private advanceExpedition(dish: DishSlotState, dt: number): void {
    const expedition = dish.expedition;
    if (!expedition) return;
    const region = SEA_REGIONS[expedition.region];
    const distance = Math.hypot(region.x - expedition.startX, region.y - expedition.startY);
    expedition.progress = Math.min(1, expedition.progress + dt * 25 / Math.max(1, distance));
    if (expedition.progress < 1) return;
    dish.chartedRoutes.push({ region: expedition.region, startX: expedition.startX, startY: expedition.startY });
    dish.expedition = null;
    this.addFaithIn(dish, 18, region.x, region.y, true);
    const faction = expedition.faction;
    if (dish.factionAlive[faction]) dish.factionFood[faction] = Math.min(180, dish.factionFood[faction] + 24);
    pushChronicleEntry(dish, `⛵ 远征发现【${region.name}】，航线绘入海图，带回补给。`, 'good');
    this.pushInfoToast(`发现${region.name} · 神恩 +18`, 'good');
    this.sfx.playCombo();
    this.saveRun();
  }

  screenToWorld(sx: number, sy: number): { wx: number; wy: number } {
    const scale = WORLD_RADIUS / Math.max(1, this.dish.radius * this.state.camZoom);
    return {
      wx: this.state.camX + (sx - this.dish.cx) * scale,
      wy: this.state.camY + (sy - this.dish.cy) * scale,
    };
  }

  worldToScreen(wx: number, wy: number): { sx: number; sy: number } {
    const scale = (this.dish.radius * this.state.camZoom) / WORLD_RADIUS;
    return {
      sx: this.dish.cx + (wx - this.state.camX) * scale,
      sy: this.dish.cy + (wy - this.state.camY) * scale,
    };
  }

  onDishPointerDown(sx: number, sy: number, _pointerType?: string): void {
    if (this.state.phase !== 'running' || !this.isOnWorldStage(sx, sy)) return;
    const d = this.activeDish();
    const { wx, wy } = this.screenToWorld(sx, sy);
    this.pointer.down = true;
    this.pointer.screenX = sx;
    this.pointer.screenY = sy;
    this.pointer.startScreenX = sx;
    this.pointer.startScreenY = sy;
    this.pointer.worldX = wx;
    this.pointer.worldY = wy;
    this.pointer.movedDist = 0;
    this.pointer.isPanning = false;
    this.pointer.lastEraserX = sx;
    this.pointer.lastEraserY = sy;

    if (this.expeditionTargeting) return;

    // 1. Check UFO tap during Awakening Rebellion
    if (d.rebellion.active) {
      const hitUfo = this.findUfoAtScreen(d, sx, sy, 28);
      if (hitUfo) {
        const heavy = this.state.selectedDropper === 'eraser' || this.state.selectedDropper === 'bolt';
        this.damageUfo(d, hitUfo, heavy ? 42 : 18, heavy);
        return;
      }
    }

    // 3. Collect orbs / open relics on tap
    const orbRad = (28 / this.state.camZoom) * (1 + this.state.labUpgrades.lens * 0.24);
    const hitOrb = this.collectOrbsNear(d, wx, wy, orbRad);
    if (hitOrb && this.state.tutorialStep === 3) {
      this.advanceTutorial();
    }

    for (let i = d.anomalies.length - 1; i >= 0; i--) {
      const a = d.anomalies[i];
      if (Math.hypot(a.x - wx, a.y - wy) <= 24 / Math.sqrt(this.state.camZoom)) {
        d.anomalies.splice(i, 1);
        this.state.anomaliesOpened += 1;
        const mult = 1 + this.state.labUpgrades.scanner * 0.22;
        this.addFaithIn(d, Math.round(18 * mult), a.x, a.y);
        this.addEntropyIn(d, Math.round(35 * mult), a.x, a.y - 8);
        this.spawnBurstIn(d, a.x, a.y, '#fde047', 12, 'spark');
        this.sfx.playOrb();
        if (this.state.anomaliesOpened >= 5) this.unlockAchievement('relic_seeker');
        return;
      }
    }

    // 4. Surgical Eraser starts wiping immediately
    if (this.state.selectedDropper === 'eraser') {
      this.applySurgicalEraserAt(d, sx, sy, wx, wy, true);
      return;
    }

    // 5. Regular dropper: wait until pointerUp (<11px = cast, >=11px = smooth camera pan!)
    if (this.state.selectedDropper) {
      return;
    }

    // 6. Empty-hand mode: grab citizen if directly tapped, else prepare for pan/inspect
    const pickRad = 20 / Math.sqrt(this.state.camZoom);
    const picked = this.findNearestCitizen(d, wx, wy, pickRad);
    if (picked) {
      picked.heldByGod = true;
      this.pointer.heldCitizenId = picked.id;
      this.pointer.heldOriginFaction = picked.faction;
      this.sfx.playTap();
      this.adapter.vibrateLight();
    }
  }

  onDishPointerMove(sx: number, sy: number, _pointerType?: string): void {
    if (!this.pointer.down || this.state.phase !== 'running') return;
    const d = this.activeDish();
    const dx = sx - this.pointer.screenX;
    const dy = sy - this.pointer.screenY;
    this.pointer.movedDist += Math.hypot(dx, dy);
    const { wx, wy } = this.screenToWorld(sx, sy);
    this.pointer.screenX = sx;
    this.pointer.screenY = sy;
    this.pointer.worldX = wx;
    this.pointer.worldY = wy;

    // Continuous orb sweep when empty-handed
    if (!this.state.selectedDropper) {
      this.collectOrbsNear(d, wx, wy, (24 / this.state.camZoom) * (1 + this.state.labUpgrades.lens * 0.24));
    }

    // Dragging a held citizen
    if (this.pointer.heldCitizenId) {
      const c = d.citizens.find((x) => x.id === this.pointer.heldCitizenId);
      if (c && this.terrain.isInsideDish(wx, wy) && this.pointer.movedDist > 6) {
        c.x = wx;
        c.y = wy;
      }
      return;
    }

    // Dragging Surgical Eraser continuously!
    if (this.state.selectedDropper === 'eraser') {
      if (Math.hypot(sx - this.pointer.lastEraserX, sy - this.pointer.lastEraserY) >= 8) {
        this.pointer.lastEraserX = sx;
        this.pointer.lastEraserY = sy;
        this.applySurgicalEraserAt(d, sx, sy, wx, wy, false);
      }
      return;
    }

    // Drag anywhere on the stage to pan, even at overview zoom.
    if (this.pointer.movedDist > 7) {
      this.pointer.isPanning = true;
      this.panCameraBy(dx, dy);
    }
  }

  onDishPointerUp(sx: number, sy: number, _pointerType?: string): void {
    const wasDown = this.pointer.down;
    const moved = this.pointer.movedDist;
    const wasPanning = this.pointer.isPanning;
    this.pointer.down = false;
    this.pointer.isPanning = false;
    if (!wasDown) return;

    const d = this.activeDish();
    const { wx, wy } = this.screenToWorld(sx, sy);

    if (this.expeditionTargeting) {
      if (!wasPanning && moved <= 12 && this.isOnWorldStage(sx, sy)) this.launchExpedition(wx, wy);
      return;
    }

    // Case A: Held citizen -> tap opens Inspector; drag (>12px) drops & triggers biome/species linkage!
    if (this.pointer.heldCitizenId) {
      const c = d.citizens.find((x) => x.id === this.pointer.heldCitizenId);
      const originFac = this.pointer.heldOriginFaction;
      this.pointer.heldCitizenId = null;
      this.pointer.heldOriginFaction = null;
      if (!c) return;
      c.heldByGod = false;

      if (moved <= 11) {
        this.state.inspectTarget = { kind: 'citizen', citizenId: c.id };
        return;
      }

      const dropPt = this.terrain.isWalkable(wx, wy, d.bridgeBuilt, this.isSeaFrozenIn(d))
        ? { x: wx, y: wy }
        : this.terrain.pickPointInFaction(this.terrain.factionAt(wx, wy));
      c.x = dropPt.x;
      c.y = dropPt.y;
      c.targetX = dropPt.x;
      c.targetY = dropPt.y;

      const rawDest = this.terrain.factionAt(dropPt.x, dropPt.y);
      const destFac = d.factionTerritory[rawDest] ?? rawDest;
      if (this.state.tutorialStep === 3) this.advanceTutorial();
      this.triggerSpeciesDragLinkage(d, c, originFac ?? c.faction, destFac, dropPt.x, dropPt.y);
      return;
    }

    // Case B: Cast selected non-eraser dropper on tap (not pan)
    if (this.state.selectedDropper && this.state.selectedDropper !== 'eraser') {
      if (!wasPanning && moved <= 12 && this.isOnWorldStage(sx, sy) && this.terrain.isInsideDish(wx, wy)) {
        this.applyDropper(this.state.selectedDropper, wx, wy);
      }
      return;
    }

    // Case C: Empty-hand tap on territory/tribe -> open lightweight Inspector Card!
    if (!wasPanning && moved <= 10 && this.isOnWorldStage(sx, sy)) {
      if (this.terrain.heightAt(wx, wy) >= 0.415) {
        const rawFac = this.terrain.factionAt(wx, wy);
        const owner = d.factionTerritory[rawFac] ?? rawFac;
        if (d.factionAlive[owner]) {
          this.state.inspectTarget = { kind: 'faction', faction: owner };
          this.sfx.playTap();
          return;
        }
      }
      this.state.inspectTarget = null;
    }
  }

  private triggerSpeciesDragLinkage(
    d: DishSlotState,
    c: Citizen,
    originFac: FactionId,
    destFac: FactionId,
    wx: number,
    wy: number,
  ): void {
    const crossTerritory = destFac !== originFac && d.factionAlive[destFac];
    const pushDragBanner = (evId: DishEventId, summary: string, p1: FactionId, p2: FactionId): void => {
      const view = resolveEventView(evId, d.mapId, p1, p2, d.factionBiomes);
      d.pendingEventBanner = {
        eventId: evId,
        title: view.title,
        summary,
        primaryFaction: p1,
        secondaryFaction: p2,
        timeLeft: 32,
        maxTime: 32,
        urgent: true,
      };
    };

    // 1. Frostborn dropped into Hot / Volcanic Zone!
    if (c.mutation === 'frostborn' && (d.temperature >= 32 || d.mapId === 'volcanic_rift')) {
      d.temperature = Math.max(-18, d.temperature - 8);
      this.triggerCombo(d, '❄🔥 冰火蒸汽激荡', '#38bdf8', 58, 16, wx, wy);
      this.unlockAchievement('ice_fire_clash');
      if (!d.activeEvent && !d.pendingEventBanner) {
        pushDragBanner('drag_ice_fire_miracle', '雪民闯入高温地引发冰火奇观！', destFac, originFac);
      }
      return;
    }

    // 2. Legendary Hero dragged across territories or into crisis zone!
    if (c.legendName) {
      if (crossTerritory) {
        this.triggerCombo(d, `👑 英雄【${c.legendName}】孤胆空降`, '#fde047', 55, 14, wx, wy);
        this.unlockAchievement('hero_envoy');
        if (!d.activeEvent && !d.pendingEventBanner) {
          pushDragBanner('drag_hero_envoy', '传奇英雄孤身空降敌境！', destFac, originFac);
        }
      } else {
        d.unrest = Math.max(0, d.unrest - 16);
        d.riotActive = false;
        this.addFloatingTextIn(d, wx, wy - 10, `👑 ${c.legendName}稳住军心!`, '#fde047');
        this.spawnBurstIn(d, wx, wy, '#fde047', 12, 'ring');
      }
      return;
    }

    // 3. Mechanical Cyborg dragged into a primitive Stone/Iron tribe!
    if (c.mutation === 'cyborg' && crossTerritory && d.factionTech[destFac] < 2) {
      this.triggerCombo(d, '🤖 天降神机震撼原始部落', '#38bdf8', 68, 15, wx, wy);
      this.unlockAchievement('sky_machine_drop');
      if (!d.activeEvent && !d.pendingEventBanner) {
        pushDragBanner('drag_sky_machine', '机械义体降临原始部落！', destFac, originFac);
      }
      return;
    }

    // 4. Spore Mutant dragged onto mortal fertile farmland!
    if (c.mutation === 'mutant' && crossTerritory) {
      this.applyTerrainModIn(d, this.terrain, { kind: 'mycelium', x: wx, y: wy, radius: 9 });
      this.triggerCombo(d, '🍄 孢子异端入侵良田', '#c084fc', 50, 10, wx, wy);
      this.unlockAchievement('spore_heresy');
      if (!d.activeEvent && !d.pendingEventBanner) {
        pushDragBanner('drag_spore_heresy', '孢子异种落入凡人麦田！', destFac, originFac);
      }
      return;
    }

    // 5. Ghost dragged into rival camp or army!
    if (c.mutation === 'ghost' && crossTerritory) {
      for (const other of d.citizens) {
        if (other.faction === destFac && Math.hypot(other.x - wx, other.y - wy) < 28) {
          other.state = 'flee';
        }
      }
      this.triggerCombo(d, '👻 幽冥夜袭吓溃营地', '#67e8f9', 48, 12, wx, wy);
      this.unlockAchievement('ghost_whisper');
      if (!d.activeEvent && !d.pendingEventBanner) {
        pushDragBanner('drag_ghost_haunt', '亡灵突降营地引发惊魂！', destFac, originFac);
      }
      return;
    }

    // 6. Craftsman/Higher-tech citizen dragged to Stone-Age tribe -> Tech Diffusion!
    if (crossTerritory && (c.mutation === 'oil_worker' || d.factionTech[originFac] > d.factionTech[destFac])) {
      this.advanceFactionTech(d, destFac, 42);
      this.triggerCombo(d, '🔥 跨邦技术传火', '#fb923c', 38, 10, wx, wy);
      return;
    }

    // 7. Cross-Biome Culture Clash / Exchange!
    const originBiome = d.factionBiomes[originFac] ?? 'plain';
    const destBiome = d.factionBiomes[destFac] ?? 'plain';
    if (crossTerritory && originBiome !== destBiome) {
      this.unlockAchievement('cross_biome_spark');
      this.triggerCombo(
        d,
        `${BIOMES[originBiome].icon}→${BIOMES[destBiome].icon} 异域群系碰撞`,
        BIOMES[destBiome].color,
        42,
        10,
        wx,
        wy,
      );
      if (!d.activeEvent && !d.pendingEventBanner) {
        pushDragBanner('biome_drag_culture_clash', '异域族人空降触发文化碰撞', destFac, originFac);
      }
      return;
    }

    // Generic cross-territory drop
    if (crossTerritory) {
      this.addEntropyIn(d, 18, wx, wy);
      this.addFloatingTextIn(d, wx, wy - 8, '跨境交流 +18◈', '#38bdf8');
    }
  }

  // ---- Surgical God Eraser ----
  private applySurgicalEraserAt(
    d: DishSlotState,
    sx: number,
    sy: number,
    wx: number,
    wy: number,
    chargeCost: boolean,
  ): void {
    if (chargeCost) {
      const cost = this.getDropperCost('eraser');
      if (this.state.faith < cost) {
        this.addFloatingTextIn(d, wx, wy - 6, `缺神恩(${cost}★)`, '#fda4af');
        return;
      }
      this.consumeDropper('eraser');
    }

    this.state.eraserTrail.push({ sx, sy, life: 0.45 });
    if (this.state.eraserTrail.length > 36) this.state.eraserTrail.shift();

    const eraserLv = this.state.metaUpgrades.meta_eraser || 0;
    const rad = 26 * (1 + eraserLv * 0.22);
    const refundBonus = eraserLv * 5;

    // Leave a glowing quarantine / firebreak clean zone!
    if (!d.cleanZones.some((z) => Math.hypot(z.x - wx, z.y - wy) < 16)) {
      d.cleanZones.push({ x: wx, y: wy, radius: rad, life: 12, maxLife: 12 });
    }

    let hitCount = 0;

    // 1. Extinguish wildfires immediately
    const beforeFire = d.fires.length;
    d.fires = d.fires.filter((f) => Math.hypot(f.x - wx, f.y - wy) > rad + 4);
    const extFires = beforeFire - d.fires.length;
    if (extFires > 0) {
      hitCount += extFires;
      this.state.stats.firesExtinguished += extFires;
      this.addFaithIn(d, extFires * (7 + refundBonus), wx, wy);
      this.addFloatingTextIn(d, wx, wy - 10, `🔥 切断火线×${extFires}`, '#f472b6');
    }

    // 2. Surgically isolate plague carriers, invading war soldiers, or rebels!
    for (let i = d.citizens.length - 1; i >= 0; i--) {
      const c = d.citizens[i];
      if (Math.hypot(c.x - wx, c.y - wy) > rad) continue;
      if (c.infected > 0) {
        c.infected = 0;
        c.immune = true;
        hitCount += 1;
        this.state.stats.plaguesCured += 1;
        this.addFaithIn(d, 6 + refundBonus, c.x, c.y);
        this.spawnBurstIn(d, c.x, c.y, '#f472b6', 6, 'ring');
      } else if (c.role === 'rebel' || c.state === 'riot' || (d.activeWar && c.faction === d.activeWar.attacker && c.state === 'fight')) {
        // Erase / obliterate invading army or rebel horde!
        d.citizens.splice(i, 1);
        hitCount += 1;
        this.addFaithIn(d, 5 + Math.floor(refundBonus * 0.6), c.x, c.y, true);
        this.spawnBurstIn(d, c.x, c.y, '#f472b6', 8, 'pixel');
        this.addFloatingTextIn(d, c.x, c.y - 6, '抹除入侵!', '#f472b6');
      }
    }

    // 3. Dismantle damaged / corrupt structures (spore hive / rebel watchtower / ruined building)
    for (let i = d.buildings.length - 1; i >= 0; i--) {
      const b = d.buildings[i];
      if (Math.hypot(b.x - wx, b.y - wy) > rad * 0.85) continue;
      if (b.type === 'spore_hive' || b.type === 'crater' || b.hp < b.maxHp * 0.55) {
        d.buildings.splice(i, 1);
        hitCount += 1;
        this.addFaithIn(d, 10 + refundBonus, b.x, b.y);
        this.addFloatingTextIn(d, b.x, b.y - 6, '拆违回收!', '#f472b6');
      }
    }

    // 4. Hit UFOs during Awakening Rebellion!
    if (d.rebellion.active) {
      const ufo = this.findUfoAtScreen(d, sx, sy, 34);
      if (ufo) {
        this.damageUfo(d, ufo, 44, true);
        hitCount += 1;
      }
    }

    if (hitCount > 0) {
      this.unlockAchievement('surgical_hand');
      this.sfx.playDrop('eraser');
    }
  }

  // ---- 18 Core Creation, Climate, Diplomacy & Disaster Droppers ----
  private consumeDropper(id: DropperId): void {
    const cost = this.getDropperCost(id);
    this.state.faith = Math.max(0, this.state.faith - cost);
    const cdMult = Math.max(0.45, 1 - this.state.labUpgrades.injector * 0.1);
    this.state.dropperCooldowns[id] = DROPPER_BY_ID[id].cooldownSec * cdMult;
    this.state.stats.drops += 1;
    this.state.stats.dropsByDropper[id] = (this.state.stats.dropsByDropper[id] || 0) + 1;
  }

  triggerCombo(d: DishSlotState, title: string, color: string, entropy: number, faith: number, wx: number, wy: number): void {
    const bonus = 1 + this.state.labUpgrades.injector * 0.15;
    const e = Math.round(entropy * bonus);
    const f = Math.round(faith * bonus);
    if (e > 0) this.addEntropyIn(d, e, wx, wy);
    if (f > 0) this.addFaithIn(d, f, wx, wy, true);
    d.comboBanner = { text: `${title}${e > 0 ? ` +${e}◈` : ''}${f > 0 ? ` +${f}★` : ''}`, color, timer: 2.8 };
    this.state.stats.combosTriggered += 1;
    this.sfx.playCombo();
  }

  get focusCard() {
    const d = this.activeDish();
    return actFocus(d, this.terrain.factionCenters[d.acts.leader ?? this.terrain.activeFactions[0]]);
  }

  selectActChoice(index: number): boolean {
    const accepted = chooseAct(this, this.activeDish(), this.terrain, index);
    if (accepted) {
      this.sfx.playTap();
      this.syncActiveDishToState();
      this.saveRun();
    }
    return accepted;
  }

  continueEndless(): void {
    if (this.state.phase !== 'ending') return;
    this.activeDish().acts.endless = true;
    this.state.phase = 'running';
    this.state.ending = null;
    this.state.paused = false;
    this.saveRun();
  }

  private applyDropper(id: DropperId, wx: number, wy: number): void {
    const d = this.activeDish();
    const rescue = this.state.tutorialStep === 1 ? this.openingRescue : null;
    if (rescue && id === 'rain_grain') {
      const { fire } = rescue;
      if (Math.hypot(wx - fire.x, wy - fire.y) > TUTORIAL_RESCUE_RADIUS) {
        this.addFloatingTextIn(d, wx, wy - 6, '点蓝圈内的农田', '#7dd3fc');
        return;
      }
      wx = fire.x;
      wy = fire.y;
    }
    const cost = this.getDropperCost(id);
    if (this.state.dropperCooldowns[id] > 0) {
      this.addFloatingTextIn(d, wx, wy - 6, '冷却中', '#94a3b8');
      return;
    }
    if (this.state.faith < cost) {
      this.addFloatingTextIn(d, wx, wy - 6, `缺神恩(${cost}★)`, '#fda4af');
      this.sfx.playTap();
      return;
    }

    const rawFac = this.terrain.factionAt(wx, wy);
    const fac = d.factionTerritory[rawFac] ?? rawFac;
    const isWaterDrop = this.terrain.heightAt(wx, wy) < 0.415;
    const landPt = !isWaterDrop && this.terrain.isInsideDish(wx, wy) ? { x: wx, y: wy } : this.terrain.pickPointInFaction(rawFac);

    if (id === 'black_obelisk' && (isWaterDrop || !d.citizens.some((c) => c.faction === fac && Math.hypot(c.x - wx, c.y - wy) < 45))) {
      this.addFloatingTextIn(d, wx, wy, '请投放在有居民的陆地上', '#d8b4fe');
      return;
    }
    if (id === 'necropolis' && !d.buildings.some((b) => b.type === 'tomb' && b.faction === fac && Math.hypot(b.x - wx, b.y - wy) < 25 && b.active)) {
      this.addFloatingTextIn(d, wx, wy, '需要一座尚未举行引魂仪式的墓碑', '#a5f3fc');
      return;
    }
    if (id === 'cyber_patch' && (d.factionTech[fac] < 3 || !d.acts.route || !d.citizens.some((c) => c.faction === fac && c.mutation === 'primitive' && c.infected <= 0))) {
      this.addFloatingTextIn(d, wx, wy, '需要已分岔的现代文明与健康志愿者', '#a5f3fc');
      return;
    }
    this.consumeDropper(id);
    this.adapter.vibrateLight();
    interveneInWar(this, d, id, landPt);
    interveneInFinale(this, d, id, landPt);
    switch (id) {
      case 'black_obelisk':
        this.sfx.playDrop('totem');
        addLandmark(d, 'obelisk', fac, landPt);
        d.acts.obelisks.push({ point: landPt, faction: fac, elapsed: 0 });
        this.spawnBurstIn(d, landPt.x, landPt.y, '#c084fc', 22, 'spark');
        this.addSpeechBubbleIn(d, landPt.x, landPt.y, '那座碑在呼唤我们');
        break;
      case 'seed_life': {
        this.sfx.playDrop('spark');
        this.spawnBurstIn(d, landPt.x, landPt.y, '#86efac', 14, 'spark');
        if (!d.factionAlive[fac]) {
          d.factionAlive[fac] = true;
          d.factionFood[fac] = Math.max(d.factionFood[fac], 28);
        }
        d.extinctionTimer = 0;
        this.spawnCitizenIn(d, this.terrain, 'primitive', fac, landPt.x + (Math.random() - 0.5) * 8, landPt.y + (Math.random() - 0.5) * 8);
        this.spawnCitizenIn(d, this.terrain, 'primitive', fac, landPt.x + (Math.random() - 0.5) * 10, landPt.y + (Math.random() - 0.5) * 10);
        if (Math.random() < 0.55) {
          this.spawnBuildingIn(d, 'hut', fac, landPt.x, landPt.y);
        }
        this.addEntropyIn(d, 8, landPt.x, landPt.y);
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 8, pickContextLine('seed_life'));
        this.unlockAchievement('genesis_spark');
        if (this.tutorialDropper === id) {
          this.addFaithIn(d, 8, landPt.x, landPt.y - 10, true);
          this.advanceTutorial();
        }
        break;
      }

      case 'rain_grain': {
        this.sfx.playDrop('chill');
        const rainLv = this.state.metaUpgrades.meta_rain || 0;
        const radius = 38 * (1 + rainLv * 0.25);
        const foodAmt = Math.round(36 * (1 + rainLv * 0.25));
        const wasEmergency = d.famineActive || d.fires.length > 0 || d.temperature >= 42;
        const prayer = d.prayer;
        const answersPrayer = prayer && (prayer.kind === 'fire'
          ? d.fires.some((fire) => fire.id === prayer.fireId && Math.hypot(fire.x - landPt.x, fire.y - landPt.y) <= radius)
          : prayer.faction === fac);

        d.factionFood[fac] = Math.min(180, d.factionFood[fac] + foodAmt);
        for (const f of this.terrain.activeFactions) {
          if (d.factionAlive[f] && f !== fac) d.factionFood[f] = Math.min(180, d.factionFood[f] + Math.round(foodAmt * 0.25));
        }
        d.temperature = Math.max(-22, d.temperature - 4);
        d.unrest = Math.max(0, d.unrest - 14);
        const beforeF = d.fires.length;
        d.fires = d.fires.filter((f) => Math.hypot(f.x - landPt.x, f.y - landPt.y) > radius);
        const putOut = beforeF - d.fires.length;
        if (putOut > 0) this.state.stats.firesExtinguished += putOut;

        if (answersPrayer) {
          answerVillagePrayer(d, prayer);
          this.addFaithIn(d, 6, prayer.x, prayer.y, true);
          this.spawnBurstIn(d, prayer.x, prayer.y, '#fde68a', 7, 'spark');
          this.addFloatingTextIn(d, prayer.x, prayer.y + 10, '祈愿已应 · 士气提升', '#fef08a');
        }

        for (const c of d.citizens) {
          if (Math.hypot(c.x - landPt.x, c.y - landPt.y) <= radius) {
            c.hunger = Math.max(0, c.hunger - 70);
            c.hp = Math.min(c.maxHp, c.hp + 25);
            if (c.state === 'riot') c.state = 'idle';
          }
        }
        if (!d.buildings.some((b) => b.type === 'farm' && Math.hypot(b.x - landPt.x, b.y - landPt.y) < 14)) {
          this.spawnBuildingIn(d, 'farm', fac, landPt.x, landPt.y);
        }
        this.spawnBurstIn(d, landPt.x, landPt.y, '#38bdf8', 18, 'pixel');
        this.addFloatingTextIn(d, landPt.x, landPt.y - 8, `+${foodAmt}🌾${putOut > 0 ? ` 灭火×${putOut}` : ''}`, '#86efac');
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('rain_grain'));
        this.unlockAchievement('bountiful_rain');
        if (wasEmergency) {
          this.triggerCombo(d, '🌧 久旱甘霖救灾', '#38bdf8', 36, 14, landPt.x, landPt.y);
          if (d.famineActive) {
            d.famineActive = false;
            this.recordDisasterSurvived(d);
          }
        } else {
          this.addEntropyIn(d, 14, landPt.x, landPt.y);
        }
        if (rescue) {
          rescue.fire.tutorial = false;
          rescue.farm.hp = rescue.farm.maxHp;
          pushChronicleEntry(d, '你降下甘霖，熔炉右岸的山火熄灭，农田重获生机。', 'good');
        }
        if (this.tutorialDropper === id) {
          this.addFaithIn(d, 10, landPt.x, landPt.y - 12, true);
          this.advanceTutorial();
        }
        break;
      }

      case 'heat_flame': {
        this.sfx.playDrop('spark');
        this.usedHeatThisRun = true;
        const wasFrozen = this.isSeaFrozenIn(d);
        d.temperature = Math.min(82, d.temperature + 14);
        d.chillTimer = 0;
        this.spawnBurstIn(d, landPt.x, landPt.y, '#f97316', 18, 'spark');
        this.addFloatingTextIn(d, landPt.x, landPt.y - 8, '🔥 升温 +14°C', '#fb923c');
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('heat_flame'));

        // Thaw frozen sea! Any enemy marching over deep sea drops back!
        if (wasFrozen && !this.isSeaFrozenIn(d)) {
          this.triggerCombo(d, '🔥 融冰破冻', '#f97316', 38, 10, landPt.x, landPt.y);
          for (const c of d.citizens) {
            if (c.mutation !== 'ghost' && this.terrain.heightAt(c.x, c.y) < 0.39) {
              const safe = this.terrain.factionCenters[c.faction];
              c.x = safe.x;
              c.y = safe.y;
              c.hp -= 22;
            }
          }
        }

        // Near a forge/refinery -> boost smelting tech!
        const nearForge = d.buildings.find((b) => (b.type === 'refinery' || b.type === 'bonfire') && Math.hypot(b.x - landPt.x, b.y - landPt.y) < 28);
        if (nearForge) {
          this.advanceFactionTech(d, nearForge.faction, 34);
          this.triggerCombo(d, '⚒ 烈焰助锻跃迁', '#fb923c', 44, 0, landPt.x, landPt.y);
        } else if (d.temperature >= 36) {
          // High heat ignites wildfire!
          spawnFireSpot(this, d, this.terrain, landPt.x, landPt.y);
        } else {
          this.spawnBuildingIn(d, 'bonfire', fac, landPt.x, landPt.y);
          this.addEntropyIn(d, 14, landPt.x, landPt.y);
        }
        if (this.usedChillThisRun) this.unlockAchievement('heat_and_frost');
        break;
      }

      case 'chill': {
        this.sfx.playDrop('chill');
        this.usedChillThisRun = true;
        const wasHot = d.temperature >= 40;
        d.temperature = Math.max(-24, d.temperature - 14);
        d.chillTimer = 16;
        d.smogLevel = Math.max(0, d.smogLevel - 0.3);
        const beforeF = d.fires.length;
        d.fires = d.fires.filter((f) => Math.hypot(f.x - landPt.x, f.y - landPt.y) > 46);
        if (beforeF > d.fires.length) this.state.stats.firesExtinguished += beforeF - d.fires.length;
        this.spawnBurstIn(d, landPt.x, landPt.y, '#68c3ff', 18, 'pixel');
        this.addFloatingTextIn(d, landPt.x, landPt.y - 8, '❄ 寒霜 -14°C', '#93c5fd');
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('chill'));

        if (wasHot) {
          this.triggerCombo(d, '❄🔥 热冲击凝晶', '#38bdf8', 48, 16, landPt.x, landPt.y);
        } else {
          this.addEntropyIn(d, 14, landPt.x, landPt.y);
        }
        // Only birth rare Frostborn in genuine deep freeze!
        if (d.temperature <= -4) {
          const target = d.citizens.find((c) => c.mutation === 'primitive' && Math.hypot(c.x - landPt.x, c.y - landPt.y) < 28);
          if (target) this.mutateCitizenIn(d, target, 'frostborn');
        }
        if (this.usedHeatThisRun) this.unlockAchievement('heat_and_frost');
        break;
      }

      case 'olive_pact': {
        this.sfx.playDrop('totem');
        const others = this.terrain.activeFactions.filter((f) => f !== fac && d.factionAlive[f]);
        const target = others.find((f) => getRelation(d, fac, f) !== 'allied') ?? others[0];
        d.unrest = Math.max(0, d.unrest - 16);
        d.schism = Math.max(0, d.schism - 18);
        d.riotActive = false;
        if (target) {
          const alreadyAllied = getRelation(d, fac, target) === 'allied';
          this.formAllianceIn(d, this.terrain, fac, target);
          const k = relationKey(fac, target);
          d.allianceTrust[k] = Math.min(100, (d.allianceTrust[k] ?? 0) + (alreadyAllied ? 52 : 24));
          if (
            alreadyAllied &&
            !d.factionFusions[fac] &&
            !d.factionFusions[target] &&
            !d.activeEvent &&
            !d.pendingEventBanner
          ) {
            const view = resolveEventView('diplo_alliance_fusion', d.mapId, fac, target, d.factionBiomes);
            d.pendingEventBanner = {
              eventId: 'diplo_alliance_fusion',
              title: view.title,
              summary: '盟约催化·开启文明融合',
              primaryFaction: fac,
              secondaryFaction: target,
              timeLeft: 34,
              maxTime: 34,
              urgent: true,
            };
          }
          this.triggerCombo(
            d,
            alreadyAllied
              ? `👑 催化同盟合流`
              : `🕊 ${getFactionName(d.mapId, fac)}×${getFactionName(d.mapId, target)}缔盟`,
            '#a3e635',
            36,
            10,
            landPt.x,
            landPt.y,
          );
        } else {
          d.celebrationTimer = 7;
          this.addEntropyIn(d, 24, landPt.x, landPt.y);
        }
        this.spawnBurstIn(d, landPt.x, landPt.y, '#a3e635', 16, 'spark');
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('olive_pact'));
        break;
      }

      case 'forge_tech': {
        this.sfx.playDrop('oil');
        this.spawnBuildingIn(d, 'refinery', fac, landPt.x, landPt.y);
        this.advanceFactionTech(d, fac, 52);
        const nearP = d.citizens.find((c) => c.faction === fac && c.mutation === 'primitive' && Math.hypot(c.x - landPt.x, c.y - landPt.y) < 28);
        if (nearP) this.mutateCitizenIn(d, nearP, 'oil_worker');
        this.spawnBurstIn(d, landPt.x, landPt.y, '#cbd5e1', 14, 'spark');
        this.addEntropyIn(d, 22, landPt.x, landPt.y);
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('forge_tech'));
        break;
      }

      case 'war_horn': {
        this.sfx.playAlarm();
        const rivals = this.terrain.activeFactions.filter((f) => f !== fac && d.factionAlive[f]);
        if (rivals.length > 0) {
          const foe = rivals[Math.floor(Math.random() * rivals.length)];
          this.startWarIn(d, fac, foe, '神明吹响战争号角');
          this.spawnBurstIn(d, landPt.x, landPt.y, '#ef4444', 18, 'ring');
          this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('war_horn'), true);
        } else {
          this.addFloatingTextIn(d, landPt.x, landPt.y - 8, '全图已归一统！', '#fde047');
        }
        break;
      }

      case 'hero_bless': {
        this.sfx.playEraUp();
        this.spawnHeroIn(d, fac, landPt.x, landPt.y);
        this.spawnBurstIn(d, landPt.x, landPt.y, '#fde047', 20, 'firework');
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('hero_bless'));
        break;
      }

      case 'bolt': {
        this.sfx.playThunder();
        this.state.stats.thunderStrikes += 1;
        this.triggerShake(0.2, 4, '#9be7ff');
        this.spawnBurstIn(d, landPt.x, landPt.y, '#9be7ff', 18, 'spark');
        const surviveRate = this.hasLaw('route_storm_baptism') ? 0.88 : 0.45;
        for (let i = d.citizens.length - 1; i >= 0; i--) {
          const c = d.citizens[i];
          if (Math.hypot(c.x - landPt.x, c.y - landPt.y) <= 36) {
            if (Math.random() < surviveRate) {
              this.mutateCitizenIn(d, c, 'arc');
            } else {
              this.killCitizenIn(d, c, 'bolt');
            }
          }
        }
        if (d.temperature >= 32) spawnFireSpot(this, d, this.terrain, landPt.x, landPt.y);
        this.addEntropyIn(d, 26, landPt.x, landPt.y);
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('bolt'));
        break;
      }

      case 'bridge': {
        this.sfx.playDrop('totem');
        // Real terrain uplift scaled for 320x320 world!
        const raised = this.applyTerrainModIn(d, this.terrain, { kind: 'uplift', x: wx, y: wy, radius: 24 });
        d.bridgeBuilt = true;
        this.unlockAchievement('land_raiser');
        this.spawnBurstIn(d, wx, wy, '#d97706', 18, 'pixel');
        this.triggerShake(0.18, 3, '#fde047');
        this.addFloatingTextIn(d, wx, wy - 8, raised > 12 ? '⛰ 造陆成功!' : '🌉 天堑通途!', '#fde047');
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('bridge'));
        this.addEntropyIn(d, 34, wx, wy);
        break;
      }

      case 'quake_wave': {
        if (isWaterDrop) {
          this.triggerTsunamiIn(d, this.terrain, wx, wy);
        } else {
          this.triggerEarthquakeIn(d, this.terrain, landPt.x, landPt.y);
        }
        break;
      }

      case 'plague_mist': {
        this.sfx.playDrop('oil');
        let infected = 0;
        for (const c of d.citizens) {
          if (!c.immune && Math.hypot(c.x - landPt.x, c.y - landPt.y) <= 29) {
            c.infected = Math.max(c.infected, 18);
            infected += 1;
          }
        }
        if (infected > 0) d.plagueActive = true;
        this.spawnBurstIn(d, landPt.x, landPt.y, '#84cc16', 18, 'smoke');
        this.addFloatingTextIn(d, landPt.x, landPt.y - 8, `☣ 感染${infected}人`, '#a3e635');
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('plague'), true);
        break;
      }

      case 'plague_phage': {
        this.sfx.playDrop('chill');
        let cured = 0;
        for (const c of d.citizens) {
          if (Math.hypot(c.x - landPt.x, c.y - landPt.y) <= 68) {
            if (c.infected > 0) cured += 1;
            c.infected = 0;
            c.immune = true;
            c.hp = Math.min(c.maxHp, c.hp + 20);
          }
        }
        d.plagueActive = d.citizens.some((c) => c.infected > 0);
        this.spawnBurstIn(d, landPt.x, landPt.y, '#2dd4bf', 18, 'ring');
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('phage'));
        if (cured > 0) {
          this.state.stats.plaguesCured += cured;
          this.unlockAchievement('plague_doctor');
          if (cured >= 2) this.unlockAchievement('herd_immunity');
          this.triggerCombo(d, `💉 群体免疫(${cured}人)`, '#2dd4bf', 42, 16, landPt.x, landPt.y);
          if (!d.plagueActive) this.recordDisasterSurvived(d);
        } else {
          this.addFloatingTextIn(d, landPt.x, landPt.y - 8, '获免疫抗体', '#2dd4bf');
          this.addEntropyIn(d, 16, landPt.x, landPt.y);
        }
        break;
      }

      case 'mutagen': {
        this.sfx.playDrop('oil');
        d.radiation = Math.min(100, d.radiation + 12);
        this.applyTerrainModIn(d, this.terrain, { kind: 'mycelium', x: landPt.x, y: landPt.y, radius: 18 });
        this.spawnBuildingIn(d, 'spore_hive', fac, landPt.x, landPt.y);
        const victim = d.citizens.find((c) => c.mutation === 'primitive' && Math.hypot(c.x - landPt.x, c.y - landPt.y) < 42);
        if (victim) this.mutateCitizenIn(d, victim, 'mutant');
        else this.spawnCitizenIn(d, this.terrain, 'mutant', fac, landPt.x + 6, landPt.y);
        this.spawnBurstIn(d, landPt.x, landPt.y, '#c084fc', 16, 'spark');
        this.addEntropyIn(d, 26, landPt.x, landPt.y);
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('mutagen'));
        break;
      }

      case 'necropolis': {
        this.sfx.playDrop('totem');
        this.spawnBuildingIn(d, 'furnace', fac, landPt.x, landPt.y);
        const grave = d.buildings.find((b) => b.type === 'tomb' && b.faction === fac && b.active && Math.hypot(b.x - wx, b.y - wy) < 25)!;
        grave.active = false;
        d.acts.special.push({ kind: 'ghost', faction: fac, point: { x: grave.x, y: grave.y }, readyAt: d.timeSec + 11 });
        this.spawnBurstIn(d, landPt.x, landPt.y, '#67e8f9', 16, 'smoke');
        this.addEntropyIn(d, 30, landPt.x, landPt.y);
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('necropolis'));
        break;
      }

      case 'cyber_patch': {
        this.sfx.playEraUp();
        this.spawnBuildingIn(d, 'cyber_spire', fac, landPt.x, landPt.y);
        if (!d.acts.special.some((job) => job.kind === 'cyborg' && job.faction === fac)) {
          d.acts.special.push({ kind: 'cyborg', faction: fac, point: landPt, readyAt: d.timeSec + 17 });
        }
        this.spawnBurstIn(d, landPt.x, landPt.y, '#38bdf8', 18, 'spark');
        this.addEntropyIn(d, 48, landPt.x, landPt.y);
        this.unlockAchievement('wonder_builder');
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('cyber'));
        break;
      }

      case 'monolith': {
        this.sfx.playEraUp();
        this.spawnBuildingIn(d, 'monolith', fac, landPt.x, landPt.y);
        d.celebrationTimer = 8;
        this.spawnBurstIn(d, landPt.x, landPt.y, '#facc15', 22, 'firework');
        this.addEntropyIn(d, 72, landPt.x, landPt.y);
        this.unlockAchievement('wonder_builder');
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('monolith'));
        pushChronicleEntry(d, `🏛 万世奇观落成！${getFactionName(d.mapId, fac)}竖起金色巨碑，光芒直冲苍穹！`, 'good');
        break;
      }
    }
    this.syncActiveDishToState();
  }

  // ---- Terraforming, Diplomacy, Tech & Hero Core Helpers ----
  applyTerrainModIn(d: DishSlotState, ter: DishTerrain, mod: TerrainMod): number {
    d.terrainMods.push(mod);
    if (d.terrainMods.length > 54) d.terrainMods.shift();
    return ter.applyMod(mod).changedLandPixels;
  }

  triggerEarthquakeIn(d: DishSlotState, ter: DishTerrain, wx: number, wy: number): void {
    this.state.stats.quakesTriggered += 1;
    const ang = Math.random() * Math.PI;
    const len = 44 + Math.random() * 24;
    const x1 = Math.max(18, Math.min(WORLD_SIZE - 18, wx - Math.cos(ang) * len * 0.5));
    const y1 = Math.max(18, Math.min(WORLD_SIZE - 18, wy - Math.sin(ang) * len * 0.5));
    const x2 = Math.max(18, Math.min(WORLD_SIZE - 18, wx + Math.cos(ang) * len * 0.5));
    const y2 = Math.max(18, Math.min(WORLD_SIZE - 18, wy + Math.sin(ang) * len * 0.5));
    this.applyTerrainModIn(d, ter, { kind: 'fissure', x: x1, y: y1, x2, y2, radius: 11 });

    this.triggerShake(0.55, 6.5, '#f97316');
    this.sfx.playThunder();
    this.spawnBurstIn(d, wx, wy, '#ef4444', 22, 'smoke');
    this.spawnBurstIn(d, wx, wy, '#fde047', 12, 'spark');

    // Damage structures near fissure
    for (let i = d.buildings.length - 1; i >= 0; i--) {
      const b = d.buildings[i];
      if (Math.hypot(b.x - wx, b.y - wy) < 34 && b.type !== 'monolith') {
        b.hp -= 55 * (1 - this.state.labUpgrades.glass_armor * 0.14);
        if (b.hp <= 0) {
          d.buildings.splice(i, 1);
          this.state.stats.buildingsLost += 1;
        }
      }
    }

    // Relocate citizens stranded inside newly opened chasm
    for (const c of d.citizens) {
      if (c.mutation !== 'ghost' && !ter.isWalkable(c.x, c.y, d.bridgeBuilt, this.isSeaFrozenIn(d))) {
        const safe = ter.pickPointInFaction(c.faction);
        c.x = safe.x;
        c.y = safe.y;
        c.hp -= 18;
      }
    }

    this.unlockAchievement('earth_shatter');
    this.recordDisasterSurvived(d);
    this.addFloatingTextIn(d, wx, wy - 10, '🌋 大地震撕裂峡谷!', '#fb7185');
    this.addSpeechBubbleIn(d, wx, wy - 12, pickContextLine('quake'), true);
    pushChronicleEntry(d, '🌋 大地震撕裂大地，永久改写山川地形！', 'danger');

    // Earthquake can expose gold or oil veins!
    const fac = ter.factionAt(wx, wy);
    if (!d.seenEvents.includes('disc_gold_vein') && Math.random() < 0.6) {
      d.queuedEvents.push({ eventId: 'disc_gold_vein', delaySec: 8, reason: '大地震裂地层露出黄金矿脉！', primaryFaction: fac });
    } else if (!d.seenEvents.includes('disc_black_gold_oil') && Math.random() < 0.6) {
      d.queuedEvents.push({ eventId: 'disc_black_gold_oil', delaySec: 8, reason: '大地震破开地下黑金油层！', primaryFaction: fac });
    }
  }

  triggerTsunamiIn(d: DishSlotState, _ter: DishTerrain, originX?: number, originY?: number): void {
    this.state.stats.tsunamisTriggered += 1;
    const ang =
      originX !== undefined && originY !== undefined
        ? Math.atan2(originY - WORLD_HALF, originX - WORLD_HALF)
        : Math.random() * Math.PI * 2;
    const ox = WORLD_HALF + Math.cos(ang) * (WORLD_RADIUS - 2);
    const oy = WORLD_HALF + Math.sin(ang) * (WORLD_RADIUS - 2);
    d.tsunamis.push({
      id: this.nextId('tsu'),
      originX: ox,
      originY: oy,
      dirX: -Math.cos(ang),
      dirY: -Math.sin(ang),
      pos: 0,
      maxPos: WORLD_RADIUS * 1.48,
      width: 118,
      appliedSubmerge: false,
    });
    this.triggerShake(0.35, 5, '#38bdf8');
    this.sfx.playAlarm();
    this.unlockAchievement('tsunami_survivor');
    this.addSpeechBubbleIn(d, WORLD_HALF, WORLD_HALF - 16, pickContextLine('tsunami'), true);
    pushChronicleEntry(d, '🌊 灭世海啸扑向海岸，巨浪将永久淹没低洼滩涂！', 'danger');
  }

  advanceFactionTech(d: DishSlotState, fac: FactionId, xp: number, forceMinStage?: TechStage): void {
    d.factionTechXp[fac] = (d.factionTechXp[fac] || 0) + xp;
    const cur = d.factionTech[fac];
    let next: TechStage = cur;
    const xpNow = d.factionTechXp[fac];
    const leading = fac === (d.acts.leader ?? this.terrain.activeFactions[0]);
    if (xpNow >= 420 && d.acts.route && fac === d.acts.leader && d.acts.step >= 3) next = 4;
    else if (xpNow >= 220 && d.acts.route && fac === d.acts.leader) next = 3;
    else if (leading ? xpNow >= 128 && d.timeSec >= 48 : xpNow >= 255 && d.timeSec >= 110) next = 2;
    else if (leading ? xpNow >= 45 && d.timeSec >= 22 : xpNow >= 82 && d.timeSec >= 46) next = 1;
    next = Math.max(cur, next) as TechStage;
    if (forceMinStage !== undefined && forceMinStage > next) next = forceMinStage;

    if (next > cur) {
      d.factionTech[fac] = next;
      const pt = this.terrain.factionCenters[fac];
      this.spawnBurstIn(d, pt.x, pt.y, '#38bdf8', 14, 'spark');
      this.addFloatingTextIn(d, pt.x, pt.y - 10, `⚙ 跨入【${TECH_STAGE_NAMES[next]}】!`, '#38bdf8');
      pushChronicleEntry(d, `⚙ 文明跃迁：${getFactionName(d.mapId, fac)}迈入【${TECH_STAGE_NAMES[next]}】时代！`, 'good');
      if (next >= 1) this.unlockAchievement('forge_age');
      if (next >= 2) this.unlockAchievement('steam_awakening');
      if (next >= 3) this.unlockAchievement('mech_horizon');
      if (next === 4) {
        this.addSpeechBubbleIn(d, pt.x, pt.y - 38, '雷达发现异常回波，天空之外有人！');
        pushChronicleEntry(d, '观天雷达首次检测到神迹的来源，进入星际奇点。', 'good');
      }
    }
  }

  formAllianceIn(d: DishSlotState, _ter: DishTerrain, a: FactionId, b: FactionId): boolean {
    if (a === b || getRelation(d, a, b) === 'allied') return false;
    setRelation(d, a, b, 'allied');
    this.state.stats.alliancesFormed += 1;
    this.unlockAchievement('first_alliance');
    if (d.activeWar && !d.activeWar.scene && ((d.activeWar.attacker === a && d.activeWar.defender === b) || (d.activeWar.attacker === b && d.activeWar.defender === a))) {
      d.activeWar = null;
    }
    const alliance = `${getFactionName(d.mapId, a)}与${getFactionName(d.mapId, b)}立下盟约`;
    pushChronicleEntry(d, `🕊 缔结同盟：${alliance}！`, 'good', { kind: 'alliance', factions: [a, b], text: alliance });
    if (d.followedFaction === a || d.followedFaction === b) this.pushInfoToast(alliance, 'good');
    return true;
  }

  fuseAlliesIn(d: DishSlotState, ter: DishTerrain, a: FactionId, b: FactionId): boolean {
    if (a === b) return false;
    setRelation(d, a, b, 'allied');
    const bioA = d.factionBiomes[a] ?? 'plain';
    const bioB = d.factionBiomes[b] ?? 'mountain';
    const recipe = getFusionRecipe(bioA, bioB);

    d.factionFusions[a] = {
      withFaction: b,
      withBiome: bioB,
      name: recipe.name,
      icon: recipe.icon,
      traitBadge: recipe.traitBadge,
      yearFormed: d.year,
    };
    d.factionFusions[b] = {
      withFaction: a,
      withBiome: bioA,
      name: recipe.name,
      icon: recipe.icon,
      traitBadge: recipe.traitBadge,
      yearFormed: d.year,
    };

    // Upgrade HP of fused alliance citizens + celebration VFX!
    for (const c of d.citizens) {
      if (c.faction === a || c.faction === b) {
        c.maxHp = Math.round(c.maxHp * 1.2);
        c.hp = c.maxHp;
      }
    }
    d.celebrationTimer = Math.max(d.celebrationTimer, 10);
    const pA = ter.factionCenters[a];
    const pB = ter.factionCenters[b];
    this.spawnBurstIn(d, pA.x, pA.y, '#fde047', 18, 'firework');
    this.spawnBurstIn(d, pB.x, pB.y, '#38bdf8', 18, 'firework');
    this.addFloatingTextIn(d, pA.x, pA.y - 12, `👑 ${recipe.name}!`, '#fde047');
    this.addFloatingTextIn(d, pB.x, pB.y - 12, `👑 ${recipe.name}!`, '#fde047');
    this.unlockAchievement('biome_fusion');
    const fusion = `两族合流，建立${recipe.name}`;
    pushChronicleEntry(d, `👑 文明合流：【${recipe.name}】融合双群系优点（${recipe.traitBadge}）！`, 'good', {
      kind: 'fusion', factions: [a, b], text: fusion,
    });
    if (d.followedFaction === a || d.followedFaction === b) this.pushInfoToast(fusion, 'good');
    this.syncActiveDishToState();
    return true;
  }

  startWarIn(d: DishSlotState, a: FactionId, b: FactionId, reason: string): void {
    if (a === b || !d.factionAlive[a] || !d.factionAlive[b] || d.activeWar) return;
    setRelation(d, a, b, 'war');
    d.activeWar = { attacker: a, defender: b, reason, timer: 0, killsA: 0, killsB: 0 };
    d.activeWar.scene = createWar(d, this.terrain, d.activeWar);
    this.state.stats.warsFought += 1;
    this.unlockAchievement('blood_on_field');
    const flags = d.activeWar.scene.muster;
    this.addSpeechBubbleIn(d, flags.x, flags.y, '举旗！集结！', true);
    pushChronicleEntry(d, `⚔ 战火燃起：${getFactionName(d.mapId, a)}因【${reason}】向${getFactionName(d.mapId, b)}宣战！`, 'danger');
  }

  sparkRebellionUprising(d: DishSlotState, ter: DishTerrain, imperialFac: FactionId): void {
    const candidate = ter.activeFactions.find((f) => f !== imperialFac) ?? 'beta';
    d.rebelFaction = candidate;
    d.factionAlive[candidate] = true;
    d.factionTerritory[candidate] = candidate;
    d.factionFood[candidate] = 35;
    d.factionTech[candidate] = d.factionTech[imperialFac];
    const center = ter.factionCenters[candidate];

    // Spawn 5 black-red banner rebels in the revolting province!
    for (let i = 0; i < 5; i++) {
      const r = this.spawnCitizenIn(
        d,
        ter,
        'primitive',
        candidate,
        center.x + (Math.random() - 0.5) * 16,
        center.y + (Math.random() - 0.5) * 16,
        'rebel',
      );
      if (r) {
        r.carry = i === 0 ? 'banner' : 'torch';
        r.state = 'riot';
      }
    }
    this.startWarIn(d, candidate, imperialFac, '裂土起义反抗皇朝');
    this.unlockAchievement('rebel_uprising');
    this.triggerShake(0.3, 4.5, '#ef4444');
    this.addFloatingTextIn(d, center.x, center.y - 10, '🏴 黑红叛军揭竿起义!', '#fb7185');
    pushChronicleEntry(d, `🏴 盛世生变！${getFactionName(d.mapId, candidate)}举起黑红叛旗裂土独立，向帝国宣战！`, 'danger');
  }

  private spawnHeroIn(d: DishSlotState, fac: FactionId, x?: number, y?: number): void {
    let target = d.citizens.find((c) => c.faction === fac && !c.legendName);
    if (!target) {
      const pt = x !== undefined && y !== undefined ? { x, y } : this.terrain.pickPointInFaction(fac);
      target = this.spawnCitizenIn(d, this.terrain, 'primitive', fac, pt.x, pt.y, 'soldier') ?? undefined;
    }
    if (!target) return;
    const id = rollLegendIdentity('soldier', 3, false);
    target.legendName = id.name;
    target.legendTitle = id.title;
    target.role = 'soldier';
    target.carry = 'banner';
    target.maxHp = 210;
    target.hp = 210;
    this.unlockAchievement('hero_born');
    this.addFloatingTextIn(d, target.x, target.y - 10, `👑 ${id.title}·${id.name}`, '#fde047');
    pushChronicleEntry(d, `👑 圣辉点化：${getFactionName(d.mapId, fac)}诞生传奇英雄【${id.title}·${id.name}】！`, 'good');
    this.state.hallOfFame.unshift({
      name: id.name,
      title: id.title,
      factionName: getFactionName(d.mapId, fac),
      mapName: MAP_BY_ID[d.mapId].shortName,
      year: d.year,
      deed: '受造物主圣辉点化，率领部落谱写史诗',
    });
    if (this.state.hallOfFame.length > 10) this.state.hallOfFame.pop();
    this.saveMeta();
  }

  recordDisasterSurvived(d: DishSlotState): void {
    d.disastersSurvived += 1;
    this.state.labPoints += 2;
  }

  // ---- Main Frame Loop ----
  update(dt: number): void {
    this.saveTimer += dt;
    if (this.saveTimer >= 3) this.saveRun();
    if (this.state.phase !== 'running') return;
    const realDt = dt;
    this.state.stats.totalPlaySec += realDt;

    // Cooldowns & screen shake / toasts tick in real time
    for (const id of Object.keys(this.state.dropperCooldowns) as DropperId[]) {
      if (this.state.dropperCooldowns[id] > 0) {
        this.state.dropperCooldowns[id] = Math.max(0, this.state.dropperCooldowns[id] - realDt);
      }
    }
    if (this.state.shakeTimer > 0) this.state.shakeTimer = Math.max(0, this.state.shakeTimer - realDt);
    if (this.state.flashAlpha > 0) this.state.flashAlpha = Math.max(0, this.state.flashAlpha - realDt * 0.9);
    for (let i = this.state.eraserTrail.length - 1; i >= 0; i--) {
      this.state.eraserTrail[i].life -= realDt;
      if (this.state.eraserTrail[i].life <= 0) this.state.eraserTrail.splice(i, 1);
    }
    for (let i = this.state.toasts.length - 1; i >= 0; i--) {
      this.state.toasts[i].duration -= realDt;
      if (this.state.toasts[i].duration <= 0) this.state.toasts.splice(i, 1);
    }

    const modalPaused =
      this.state.paused ||
      this.state.speedMultiplier === 0 ||
      this.state.activeEvent !== null ||
      this.state.pendingLawChoices.length > 0 ||
      this.state.achModalOpen ||
      this.state.upgradeModalOpen ||
      this.state.mapModalOpen ||
      this.state.guideModalOpen;
    if (modalPaused) return;

    const simDt = realDt * this.state.speedMultiplier;
    const activeD = this.activeDish();
    tickDishSimulation(this, activeD, this.terrain, simDt, realDt, true);
    if (this.state.phase === 'running') this.advanceExpedition(activeD, simDt);
    if (this.state.tutorialStep === 0 && this.state.phase === 'running') {
      updateVillagePrayer(activeD, this.terrain, realDt);
      const site = activeD.legacySite;
      if (site && !this.terrain.isWalkable(site.x, site.y, false)) this.placeLegacySite();
    }

    this.syncActiveDishToState();
  }

  // ---- Optional Awakening Rebellion (ONLY when player provokes high unrest / sky awakening!) ----
  startAwakeningRebellion(d: DishSlotState): void {
    d.rebellion.active = true;
    d.rebellion.startedAt = d.timeSec;
    d.rebellionCoreHp = 300;
    d.rebellionCoreMaxHp = 300;
    this.spawnRebelUfo(d, 'lock2x');
    this.spawnRebelUfo(d, 'attacker');
    this.triggerShake(0.45, 6, '#f43f5e');
    this.sfx.playAlarm();
    pushChronicleEntry(d, '🚨 苍穹震裂！觉醒的文明向造物主发起破壁反噬！用[擦除]镇压！', 'danger');
  }

  private spawnRebelUfo(d: DishSlotState, role: RebelUfo['role']): void {
    const start = this.worldToScreen(WORLD_HALF, WORLD_HALF);
    d.ufos.push({
      id: this.nextId('ufo'),
      x: WORLD_HALF,
      y: WORLD_HALF,
      vx: 0,
      vy: 0,
      hp: role === 'attacker' ? 88 : 74,
      maxHp: role === 'attacker' ? 88 : 74,
      radius: 16,
      cooldown: 2.2,
      state: 'emerge',
      wobble: Math.random() * Math.PI * 2,
      role,
      screenX: start.sx,
      screenY: start.sy,
    });
  }

  updateRebellion(d: DishSlotState, simDt: number, isFocused: boolean): void {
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
      }
      u.screenX += (tx - u.screenX) * Math.min(1, simDt * 2.6);
      u.screenY += (ty - u.screenY) * Math.min(1, simDt * 2.6);

      if (Math.hypot(tx - u.screenX, ty - u.screenY) < 18 && u.state === 'emerge') {
        u.state = 'attack';
        if (isFocused && u.role === 'lock2x' && !this.state.speed2xLocked) {
          this.state.speed2xLocked = true;
          if (this.state.speedMultiplier > 1) this.state.speedMultiplier = 1;
          this.addSpeechBubbleIn(d, u.screenX - 24, u.screenY - 22, pickContextLine('rebel'), true, true);
          this.sfx.playAlarm();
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
          targetX: this.dish.cx + (Math.random() - 0.5) * 120,
          targetY: this.dish.cy + (Math.random() - 0.5) * 100,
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
    if (d.rebellionCoreHp <= 0 && isFocused) this.finishRun('master');
    else if (d.dishIntegrity <= 0 && isFocused) this.finishRun('caged');
  }

  private damageUfo(d: DishSlotState, ufo: RebelUfo, dmg: number, isHeavy: boolean): void {
    ufo.hp -= dmg;
    this.addFloatingTextIn(d, ufo.screenX, ufo.screenY - 14, `-${dmg}`, isHeavy ? '#f9a8d4' : '#fde047', true);
    d.rebellionCoreHp = Math.max(0, d.rebellionCoreHp - Math.round(dmg * 0.95));
    if (ufo.hp <= 0) {
      ufo.state = 'down';
      this.state.stats.ufosDestroyed += 1;
      d.rebellion.defeatedUfos += 1;
      this.addFaithIn(d, 26, WORLD_HALF, WORLD_HALF, true);
      if (ufo.role === 'lock2x') {
        this.state.speed2xLocked = false;
        this.addFloatingTextIn(d, ufo.screenX, ufo.screenY - 26, '加速已解锁!', '#4ade80', true);
      }
    }
  }

  finishRun(ending: EndingType): void {
    const d = this.activeDish();
    const a = d.acts;
    if (this.state.ending || a.endless || a.played < 180 || !a.route || a.step < 3 || a.outcome !== ending || a.project?.progress !== 1) return;
    const earnedPts = calculateRunLabPoints(d, ending);
    this.state.labPoints += earnedPts;
    this.state.lastRunLabPointsEarned = earnedPts;

    this.state.phase = 'ending';
    this.state.ending = ending;
    this.state.speed2xLocked = false;
    this.state.tiltedDropperId = null;
    this.meta.legacy = createRunLegacy(d, ending);
    if (!this.state.endingsSeen.includes(ending)) this.state.endingsSeen.push(ending);
    this.unlockAchievement('first_ending');
    if (this.state.endingsSeen.length >= 6) this.unlockAchievement('six_epics');
    this.sfx.playEraUp();
    this.saveMeta();
    this.saveRun();
  }

  // ---- Entities, Achievements & FX Primitives ----
  unlockAchievement(id: AchievementId): void {
    if (this.state.unlockedAchievements.includes(id)) return;
    this.state.unlockedAchievements.push(id);
    const cfg = ACHIEVEMENT_BY_ID[id];
    let rewardLine = '';
    if (cfg.unlockDropperId && !this.state.unlockedDroppers.includes(cfg.unlockDropperId)) {
      this.state.unlockedDroppers.push(cfg.unlockDropperId);
      rewardLine = `永久解锁神力：【${DROPPER_BY_ID[cfg.unlockDropperId].name}】`;
    }
    this.state.labPoints += cfg.isChallenge ? 5 : 2;
    this.state.toasts.push({
      id: this.nextId('toast'),
      text: cfg.title,
      subtitle: rewardLine || `${cfg.desc} (+${cfg.isChallenge ? 5 : 2}✨)`,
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

  pushInfoToast(text: string, tone: ToastTone = 'info'): void {
    this.state.toasts.push({ id: this.nextId('toast'), text, tone, createdAt: this.activeDish().timeSec, duration: 3.4 });
  }

  spawnCitizenIn(
    d: DishSlotState,
    ter: DishTerrain,
    mutation: MutationType,
    faction: FactionId,
    x: number,
    y: number,
    role: CitizenRole = 'villager',
  ): Citizen | null {
    if (d.citizens.length >= this.maxCitizensCap()) return null;
    const pt = ter.isWalkable(x, y, false, false) ? { x, y } : ter.pickPointInFaction(faction);
    const c: Citizen = {
      id: this.nextId('cit'),
      mutation,
      faction,
      role,
      carry: role === 'soldier' ? 'spear' : 'none',
      x: pt.x,
      y: pt.y,
      targetX: pt.x,
      targetY: pt.y,
      speed: 9.8 + Math.random() * 4.5,
      state: mutation === 'ghost' ? 'float' : 'idle',
      timer: Math.random() * 0.9,
      cooldown: 0,
      attackCooldown: 0,
      bornAt: d.timeSec,
      hp: 100,
      maxHp: 100,
      hunger: 0,
      fatigue: 0,
      infected: 0,
      immune: mutation === 'ghost' || mutation === 'cyborg',
      kills: 0,
      workDone: 0,
      stepPhase: Math.random() * 6,
      heldByGod: false,
      homeId: d.buildings.filter((b) => b.type === 'hut' && b.faction === faction)
        .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]?.id,
    };
    d.citizens.push(c);
    d.factionAlive[faction] = true;
    return c;
  }

  mutateCitizenIn(d: DishSlotState, c: Citizen, to: MutationType): void {
    if (c.mutation === to) return;
    c.mutation = to;
    if (to === 'ghost' || to === 'cyborg') {
      c.hunger = 0;
      c.infected = 0;
      c.immune = true;
    }
    this.state.stats.mutations += 1;
    this.state.maxMutationLevel[to] = Math.max(this.state.maxMutationLevel[to], 1);
    const col =
      to === 'arc' ? '#fde047' : to === 'ghost' ? '#67e8f9' : to === 'mutant' ? '#c084fc' : to === 'frostborn' ? '#93c5fd' : to === 'cyborg' ? '#38bdf8' : '#fb923c';
    this.spawnBurstIn(d, c.x, c.y, col, 7, 'spark');
  }

  killCitizenIn(
    d: DishSlotState,
    c: Citizen,
    cause: 'famine' | 'plague' | 'war' | 'fire' | 'frost' | 'bolt' | 'fatigue' | 'other',
  ): void {
    const idx = d.citizens.indexOf(c);
    if (idx === -1) return;

    if (c.legendName) {
      const tomb = this.spawnBuildingIn(d, 'tomb', c.faction, c.x, c.y);
      if (tomb) tomb.label = c.legendName;
      d.mourningTimer = Math.max(d.mourningTimer, 10);
      pushChronicleEntry(
        d,
        `🪦 英杰陨落：【${c.legendTitle}·${c.legendName}】死于${cause === 'war' ? '战阵' : cause === 'plague' ? '瘟疫' : cause === 'famine' ? '饥荒' : '灾劫'}，族人为其立碑点烛哀悼！`,
        'warn',
      );
    }

    d.citizens.splice(idx, 1);
    const col = cause === 'plague' ? '#a3e635' : cause === 'fire' ? '#f97316' : cause === 'war' ? '#fb7185' : '#94a3b8';
    this.spawnBurstIn(d, c.x, c.y, col, 6, 'smoke');
    if (cause === 'famine') this.addFloatingTextIn(d, c.x, c.y - 6, '饿死!', '#fb923c');
    else if (cause === 'plague') this.addFloatingTextIn(d, c.x, c.y - 6, '病逝!', '#a3e635');
  }

  spawnBuildingIn(d: DishSlotState, type: BuildingType, faction: FactionId, x: number, y: number): Building | null {
    if (d.buildings.length >= MAX_BUILDINGS) {
      const oldHutIdx = d.buildings.findIndex((b) => b.type === 'hut');
      if (oldHutIdx >= 0) d.buildings.splice(oldHutIdx, 1);
      else return null;
    }
    let bx = x;
    let by = y;
    if (this.terrain && this.terrain.mapId === d.mapId) {
      const halfW = type === 'farm' ? 10 : 7;
      const halfH = 6;
      const fitsLand = (px: number, py: number): boolean =>
        this.terrain.heightAt(px, py) >= 0.44 &&
        this.terrain.heightAt(px - halfW, py) >= 0.425 &&
        this.terrain.heightAt(px + halfW, py) >= 0.425 &&
        this.terrain.heightAt(px, py - halfH) >= 0.425 &&
        this.terrain.heightAt(px, py + halfH) >= 0.425;
      if (!fitsLand(bx, by)) {
        const center = this.terrain.factionCenters[faction];
        let placed = false;
        for (let step = 1; step <= 6; step++) {
          const tx = bx + (center.x - bx) * (step / 6);
          const ty = by + (center.y - by) * (step / 6);
          if (fitsLand(tx, ty)) {
            bx = tx;
            by = ty;
            placed = true;
            break;
          }
        }
        if (!placed) {
          const alts = [
            [center.x - 9, center.y + 8],
            [center.x + 9, center.y + 8],
            [center.x - 9, center.y - 8],
            [center.x + 9, center.y - 8],
            [center.x, center.y + 6],
          ];
          for (const [ax, ay] of alts) {
            if (fitsLand(ax, ay)) {
              bx = ax;
              by = ay;
              break;
            }
          }
        }
      }
    }
    const maxHp = type === 'watchtower' || type === 'monolith' ? 180 : type === 'farm' ? 85 : 110;
    const b: Building = { id: this.nextId('bld'), type, faction, x: bx, y: by, level: 1, hp: maxHp, maxHp, progress: 1, active: true };
    d.buildings.push(b);
    this.state.stats.buildingsBuilt += 1;
    return b;
  }

  spawnOrbIn(d: DishSlotState, x: number, y: number, value: number, kind: 'faith' | 'insight'): void {
    if (d.orbs.length >= MAX_ORBS) return;
    d.orbs.push({
      id: this.nextId('orb'),
      x,
      y,
      vx: (Math.random() - 0.5) * 16,
      vy: -8 - Math.random() * 10,
      value,
      radius: 4,
      color: kind === 'insight' ? '#38bdf8' : '#fde047',
      life: 11,
      maxLife: 11,
      kind,
      collected: false,
    });
  }

  private collectOrbsNear(d: DishSlotState, wx: number, wy: number, radius: number): boolean {
    let hit = false;
    const lensMult = 1 + this.state.labUpgrades.lens * 0.28;
    for (let i = d.orbs.length - 1; i >= 0; i--) {
      const o = d.orbs[i];
      if (Math.hypot(o.x - wx, o.y - wy) <= radius) {
        hit = true;
        this.state.stats.orbsCollected += 1;
        const val = Math.max(1, Math.round(o.value * lensMult));
        if (o.kind === 'insight') this.addEntropyIn(d, val, o.x, o.y);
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

  addFaithIn(d: DishSlotState, amount: number, wx: number, wy: number, silent = false): void {
    this.state.faith += amount;
    this.state.lifetimeFaith += amount;
    if (!silent) this.addFloatingTextIn(d, wx, wy - 4, `+${Math.round(amount)}★`, '#fde047');
  }

  addEntropyIn(d: DishSlotState, amount: number, wx: number, wy: number): void {
    d.entropy += amount;
    this.addFloatingTextIn(d, wx, wy - 9, `+${Math.round(amount)}◈`, '#38bdf8');
  }

  spawnBurstIn(d: DishSlotState, wx: number, wy: number, color: string, count: number, kind: ParticleKind): void {
    for (let i = 0; i < count; i++) {
      if (d.particles.length >= MAX_PARTICLES) d.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'smoke' ? 5 + Math.random() * 8 : kind === 'firework' ? 18 + Math.random() * 24 : 12 + Math.random() * 24;
      d.particles.push({
        id: this.nextId('pt'),
        x: wx,
        y: wy,
        vx: Math.cos(ang) * spd,
        vy: kind === 'smoke' ? -8 - Math.random() * 6 : Math.sin(ang) * spd - 6,
        life: kind === 'ring' ? 0.42 : kind === 'firework' ? 0.85 : 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
        size: kind === 'ring' ? 3.5 : 1.7 + Math.random() * 1.6,
        color,
        kind,
        gravity: kind === 'spark' || kind === 'firework' ? 28 : 0,
      });
    }
  }

  addFloatingTextIn(d: DishSlotState, x: number, y: number, text: string, color: string, inScreenSpace = false): void {
    if (d.floatingTexts.length > 24) d.floatingTexts.shift();
    d.floatingTexts.push({ id: this.nextId('ft'), x, y, text, color, life: 1.25, maxLife: 1.25, inScreenSpace });
  }

  addSpeechBubbleIn(d: DishSlotState, x: number, y: number, text: string, danger = false, inScreenSpace = false): void {
    if (d.speechBubbles.length >= 3) d.speechBubbles.shift();
    d.speechBubbles.push({ id: this.nextId('sb'), x, y, text, life: 2.8, maxLife: 2.8, danger, inScreenSpace });
  }

  triggerShake(sec: number, mag: number, flashColor: string): void {
    this.state.shakeTimer = Math.max(this.state.shakeTimer, sec);
    this.state.shakeMag = Math.max(this.state.shakeMag, mag);
    this.state.flashAlpha = 0.24;
    this.state.flashColor = flashColor;
  }
}
