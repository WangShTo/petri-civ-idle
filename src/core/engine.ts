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
  META_UPGRADES,
  META_UPGRADE_BY_ID,
  SEASON_BY_ID,
} from './config';
import { ENDINGS, pickCitizenLine, pickContextLine } from './dialogue';
import {
  calculateRunLabPoints,
  computeLiveStatus,
  createEraGoals,
  evaluateEraGoals,
  getCivRouteSummary,
  getFactionName,
  getTotalFood,
  pickCrisisEventIfUrgent,
  pushChronicleEntry,
  rollLegendIdentity,
} from './ecosystem';
import { EVENTS, EVENT_BY_ID, applyEventChoice, resolveEventView } from './events';
import { DishTerrain, WORLD_HALF, WORLD_RADIUS } from './terrain';
import type {
  AchievementBranch,
  AchievementId,
  AnomalyDrop,
  Building,
  BuildingType,
  Citizen,
  CitizenRole,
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
  MetaUpgradeId,
  MutationType,
  ParticleKind,
  RebelUfo,
  ResolvedEventView,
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
const BASE_MAX_CITIZENS = 68;
const MAX_BUILDINGS = 40;
const MAX_ORBS = 34;
const MAX_ANOMALIES = 2;
const MAX_PARTICLES = 140;
const MAX_FIRES = 10;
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
      version: 5,
      unlockedAchievements: [],
      unlockedDroppers: [...DEFAULT_UNLOCKED_DROPPERS],
      endingsSeen: [],
      mapsPlayed: ['pangea_tribes'],
      lastMapId: 'pangea_tribes',
      tutorialDone: false,
      totalRuns: 1,
      bestYear: 1,
      totalYearsAllRuns: 0,
      labPoints: 0,
      metaUpgrades: this.emptyMetaUpgrades(),
      hallOfFame: [],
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

    const metaUpg = this.emptyMetaUpgrades();
    if (saved.metaUpgrades && typeof saved.metaUpgrades === 'object') {
      for (const u of META_UPGRADES) {
        const v = Number((saved.metaUpgrades as Record<string, unknown>)[u.id]) || 0;
        metaUpg[u.id] = Math.max(0, Math.min(u.maxLevel, v));
      }
    }

    return {
      version: 5,
      unlockedAchievements: validAchs,
      unlockedDroppers: [...mergedDroppers],
      endingsSeen: validEndings,
      mapsPlayed: validMaps,
      lastMapId: lastMap,
      tutorialDone: Boolean(saved.tutorialDone),
      totalRuns: Math.max(1, Number(saved.totalRuns) || 1),
      bestYear: Math.max(1, Number(saved.bestYear) || 1),
      totalYearsAllRuns: Math.max(0, Number(saved.totalYearsAllRuns) || 0),
      labPoints: Math.max(0, Number(saved.labPoints) || 0),
      metaUpgrades: metaUpg,
      hallOfFame: Array.isArray(saved.hallOfFame) ? saved.hallOfFame.slice(0, 8) : [],
    };
  }

  private saveMeta(): void {
    this.meta.unlockedAchievements = [...this.state.unlockedAchievements];
    this.meta.unlockedDroppers = [...this.state.unlockedDroppers];
    this.meta.endingsSeen = [...this.state.endingsSeen];
    this.meta.mapsPlayed = [...this.state.mapsPlayed];
    this.meta.lastMapId = this.activeDish().mapId;
    this.meta.bestYear = Math.max(this.meta.bestYear, this.activeDish().year);
    this.meta.labPoints = Math.max(0, Math.round(this.state.labPoints));
    this.meta.metaUpgrades = { ...this.state.metaUpgrades };
    this.meta.hallOfFame = [...this.state.hallOfFame].slice(0, 8);
    this.adapter.saveStorage(META_SAVE_KEY, this.meta);
  }

  resetMetaProgress(): void {
    this.meta = {
      version: 5,
      unlockedAchievements: [],
      unlockedDroppers: [...DEFAULT_UNLOCKED_DROPPERS],
      endingsSeen: [],
      mapsPlayed: ['pangea_tribes'],
      lastMapId: 'pangea_tribes',
      tutorialDone: false,
      totalRuns: 1,
      bestYear: 1,
      totalYearsAllRuns: 0,
      labPoints: 0,
      metaUpgrades: this.emptyMetaUpgrades(),
      hallOfFame: [],
    };
    this.adapter.saveStorage(META_SAVE_KEY, this.meta);
    this.resetGame(false, 'pangea_tribes');
    this.pushInfoToast('已重置全部永久成就、基因点数与标本记录', 'warn');
  }

  private nextId(prefix: string): string {
    const id = `${prefix}_${this.state.nextEntityId}`;
    this.state.nextEntityId += 1;
    return id;
  }

  private emptyDropperRecord(): Record<DropperId, number> {
    return {
      spark: 0,
      rain_grain: 0,
      oil: 0,
      totem: 0,
      chill: 0,
      eraser: 0,
      bolt: 0,
      mutagen: 0,
      bridge: 0,
      rumor: 0,
      pie: 0,
      overdrive: 0,
      pipette: 0,
      plague_phage: 0,
      ghost_furnace: 0,
      cyber_patch: 0,
      meteor: 0,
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
      spring: 25,
      summer: 23,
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
    const startSeason: SeasonType = slotIndex === 0 ? 'spring' : this.rollWeightedSeason(mapId);
    const seasonCfg = SEASON_BY_ID[startSeason];
    const baseFood = 26 + (this.meta.metaUpgrades.meta_granary || 0) * 14;
    const facIds = mapCfg.factions.map((f) => f.id);
    const alive: Record<FactionId, boolean> = {
      alpha: facIds.includes('alpha'),
      beta: facIds.includes('beta'),
      gamma: facIds.includes('gamma'),
      delta: facIds.includes('delta'),
    };
    const food: Record<FactionId, number> = {
      alpha: alive.alpha ? baseFood : 0,
      beta: alive.beta ? baseFood : 0,
      gamma: alive.gamma ? baseFood : 0,
      delta: alive.delta ? baseFood : 0,
    };

    return {
      slotIndex,
      mapId,
      season: startSeason,
      seasonTimer: 48 + Math.random() * 14,
      seasonsExperienced: [startSeason],
      timeSec: 0,
      year: 1,
      era: 0,
      eraTimeSec: 0,
      filterRemainingSec: ERAS[0].filterDurationSec,
      entropy: 0,
      factionPower: { alpha: 12, beta: 12, gamma: 12, delta: 12 },
      factionFood: food,
      factionAlive: alive,
      factionTerritory: { alpha: 'alpha', beta: 'beta', gamma: 'gamma', delta: 'delta' },
      activeWar: null,
      fires: [],
      floodTimer: 0,
      famineActive: false,
      plagueActive: false,
      riotActive: false,
      extinctionTimer: 0,
      disastersSurvived: 0,
      peakPopulation: 12,
      eraGoals: createEraGoals(0),
      chronicleLog: [
        {
          year: 1,
          season: startSeason,
          text: `${slotIndex + 1}号皿【${mapCfg.name}】开盖，${mapCfg.factions.map((f) => f.name).join(' / ')}点燃文明火种。`,
          tone: 'info',
        },
      ],
      liveStatusLine: `${mapCfg.factions[0].name}等 ${mapCfg.factions.length} 族正在开荒种田、搭盖木屋。`,
      smogLevel: 0,
      bridgeBuilt: false,
      overdriveTimer: 0,
      chillTimer: 0,
      pieTimer: 0,
      temperature: mapCfg.baseTemp + Math.round(seasonCfg.tempOffset * 0.5),
      radiation: mapCfg.baseRadiation,
      unrest: 5,
      schism: mapId === 'ring_atoll' || mapId === 'four_archipelago' ? 16 : 10,
      weather: mapId === 'glacier_shatter' ? 'blizzard' : 'clear',
      weatherTimer: 62,
      activeEvent: null,
      pendingEventBanner: null,
      lastRealEventSec: -18, // First event arrives calmly after ~32s real play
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
      disasterTick: 0,
      ufoSpawnTick: 0,
      chatterTick: 0,
      eventTick: 0,
      anomalyTick: 16,
      smogSeconds: 0,
    };
  }

  private createInitialState(mapId: MapId): GameState {
    const firstDish = this.createDishSlot(0, mapId);
    const mapsPlayed = this.meta.mapsPlayed.includes(mapId)
      ? [...this.meta.mapsPlayed]
      : [...this.meta.mapsPlayed, mapId];
    const starSeed = (this.meta.metaUpgrades.meta_star_seed || 0) * 18;
    const metaStartFaith = 32 + Math.min(18, this.meta.unlockedAchievements.length) + starSeed;

    return {
      version: 5,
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
      activeWar: firstDish.activeWar,
      fires: firstDish.fires,
      floodTimer: firstDish.floodTimer,
      famineActive: firstDish.famineActive,
      plagueActive: firstDish.plagueActive,
      riotActive: firstDish.riotActive,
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
      faith: metaStartFaith,
      lifetimeFaith: metaStartFaith,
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
    const idx = this.state.activeDishIndex;
    const d = this.state.dishes[idx] ?? this.state.dishes[0];
    this.terrain = this.dishTerrains[idx] ?? this.dishTerrains[0];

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
    this.state.factionFood = d.factionFood;
    this.state.factionAlive = d.factionAlive;
    this.state.factionTerritory = d.factionTerritory;
    this.state.activeWar = d.activeWar;
    this.state.fires = d.fires;
    this.state.floodTimer = d.floodTimer;
    this.state.famineActive = d.famineActive;
    this.state.plagueActive = d.plagueActive;
    this.state.riotActive = d.riotActive;
    this.state.extinctionTimer = d.extinctionTimer;
    this.state.disastersSurvived = d.disastersSurvived;
    this.state.eraGoals = d.eraGoals;
    this.state.chronicleLog = d.chronicleLog;
    this.state.liveStatusLine = d.liveStatusLine;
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
    this.state.activeEventPrimaryFaction = d.activeEventPrimaryFaction;
    this.state.activeEventSecondaryFaction = d.activeEventSecondaryFaction;
    this.state.pendingEventBanner = d.pendingEventBanner;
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
      // Give each tribe a starting farm nearby so foraging & famine stakes are immediately visible!
      const farmPt = ter.pickPointInFaction(fac);
      this.spawnBuildingIn(d, 'farm', fac, farmPt.x, farmPt.y);

      const count = ter.activeFactions.length >= 4 ? 3 : 4;
      for (let i = 0; i < count; i++) {
        const pt = ter.pickPointInFaction(fac);
        const role: CitizenRole = i === 0 ? 'farmer' : i === 1 ? 'builder' : i === 2 ? 'soldier' : 'villager';
        this.spawnCitizenIn(d, ter, i === 0 ? startMut : 'primitive', fac, pt.x, pt.y, role);
      }
    });

    d.peakPopulation = d.citizens.length;
    d.liveStatusLine = computeLiveStatus(d, ter);
    if (this.state.mapsPlayed.length >= 3) this.unlockAchievement('map_hopper');
    if (d.season === 'anomaly') this.unlockAchievement('season_chaos');
  }

  // ---------- Onboarding Tutorial & Modals ----------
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
    this.state.chronicleExpanded = false;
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
      this.state.chronicleExpanded = false;
    }
    this.sfx.playTap();
  }

  toggleChronicleExpanded(open?: boolean): void {
    const next = open ?? !this.state.chronicleExpanded;
    this.state.chronicleExpanded = next;
    if (next) this.state.envDetailExpanded = false;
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
    if (!this.state.unlockedDroppers.includes('pipette')) {
      this.state.unlockedDroppers.push('pipette');
    }
    this.labPurchasesThisRun += 1;
    if (this.labPurchasesThisRun >= 4) this.unlockAchievement('lab_investor');
    this.syncActiveDishToState();
    this.saveMeta();
    this.sfx.playEraUp();
    this.pushInfoToast(`已开启 ${idx + 1} 号培养皿【${MAP_BY_ID[mapId].name}】！可用[移液]跨皿杂交或投毒`, 'good');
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
    if (id === 'eraser') return this.activeDish().rebellion.active ? 28 : cfg.costFaith;
    if (id === 'pipette') return this.state.pipetteSample ? 0 : cfg.costFaith;
    let base = cfg.costFaith;
    if (id === 'rain_grain') {
      base = Math.max(4, base - (this.state.metaUpgrades.meta_rain || 0) * 2);
    }
    const used = this.state.stats.dropsByDropper[id] || 0;
    const step = this.hasLaw('star_austerity') ? 0.05 : 0.1;
    const discount = this.hasLaw('star_austerity') ? 0.78 : 1;
    const mult = Math.min(2.6, 1 + used * step);
    return Math.max(4, Math.round(base * mult * discount));
  }

  getLabUpgradeCost(id: LabUpgradeId): number {
    const cfg = LAB_UPGRADE_BY_ID[id];
    const lv = this.state.labUpgrades[id] || 0;
    const discount = this.hasLaw('puppet_council') ? 0.85 : 1;
    return Math.max(10, Math.round(cfg.baseCost * Math.pow(cfg.costScale, lv) * discount));
  }

  getMetaUpgradeCost(id: MetaUpgradeId): number {
    const cfg = META_UPGRADE_BY_ID[id];
    const lv = this.state.metaUpgrades[id] || 0;
    return cfg.baseCost + lv * cfg.costStep;
  }

  getLawRerollCost(): number {
    return Math.round(25 * Math.pow(1.65, this.state.lawRerollCount));
  }

  hasAffordableLabUpgrade(): boolean {
    const runCan = LAB_UPGRADES.some((u) => {
      const lv = this.state.labUpgrades[u.id] || 0;
      return lv < u.maxLevel && this.state.faith >= this.getLabUpgradeCost(u.id);
    });
    const metaCan = META_UPGRADES.some((u) => {
      const lv = this.state.metaUpgrades[u.id] || 0;
      return lv < u.maxLevel && this.state.labPoints >= this.getMetaUpgradeCost(u.id);
    });
    return runCan || metaCan;
  }

  getActiveEventView(): ResolvedEventView | null {
    const d = this.activeDish();
    if (!d.activeEvent) return null;
    return resolveEventView(d.activeEvent, d.mapId, d.activeEventPrimaryFaction, d.activeEventSecondaryFaction);
  }

  getVisibleEventChoices(evId: DishEventId): DishEventChoice[] {
    const d = this.activeDish();
    return resolveEventView(evId, d.mapId, d.activeEventPrimaryFaction, d.activeEventSecondaryFaction).choices;
  }

  getTotalFoodActive(): number {
    return getTotalFood(this.activeDish());
  }

  getCivRouteActive(): { routeName: string; detail: string; color: string } {
    return getCivRouteSummary(this.activeDish(), this.terrain);
  }

  getStageObjectiveLine(): string {
    const d = this.activeDish();
    const sCfg = SEASON_BY_ID[d.season];
    const eraCfg = ERAS[d.era];
    const food = getTotalFood(d);
    const nextGoal = d.eraGoals.find((g) => !g.done);
    if (d.rebellion.active) {
      return `【终局·第${d.year}年】 橡皮擦划飞碟/炮台 · 压制 ${Math.round(d.rebellion.progress * 100)}% · 皿体 ${Math.round(d.dishIntegrity)}%`;
    }
    if (this.state.pipetteSample) {
      return `🧪 移液管持有【${this.state.pipetteSample.label}】· 切去另一只培养皿点击陆地投放！`;
    }
    if (nextGoal) {
      return `【${eraCfg.name}·第${d.year}年${sCfg.shortName}】 目标:${nextGoal.label}(${nextGoal.current}/${nextGoal.target}) · 🌾${food}`;
    }
    return `【${eraCfg.name}·第${d.year}年${sCfg.shortName}】 晋级熵:${Math.floor(d.entropy)}/${eraCfg.entropyGoal}◈ · 🌾${food}`;
  }

  getObjectiveText(): string {
    return this.getStageObjectiveLine();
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
      this.state.chronicleExpanded = false;
    }
    this.state.confirmResetMeta = false;
    this.sfx.playTap();
  }

  toggleUpgradeModal(open?: boolean, tab?: 'run' | 'meta'): void {
    const next = open ?? !this.state.upgradeModalOpen;
    if (tab) this.state.upgradeModalTab = tab;
    this.state.upgradeModalOpen = next;
    if (next) {
      this.state.achModalOpen = false;
      this.state.mapModalOpen = false;
      this.state.guideModalOpen = false;
      this.state.chronicleExpanded = false;
    }
    this.sfx.playTap();
  }

  setUpgradeModalTab(tab: 'run' | 'meta'): void {
    this.state.upgradeModalTab = tab;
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
      this.state.chronicleExpanded = false;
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
      pushChronicleEntry(d, `强化玻璃壁 Lv.${lv + 1}：皿体完整度修复至 ${Math.round(d.dishIntegrity)}%。`, 'good');
    } else if (id === 'catalyst') {
      const eraBonus = [95, 240, 680, 980][d.era];
      this.addEntropyIn(d, eraBonus, WORLD_HALF, WORLD_HALF);
      const pt = this.terrain.pickRandomPlayablePoint();
      this.spawnCitizenIn(d, this.terrain, 'primitive', this.terrain.factionAt(pt.x, pt.y), pt.x, pt.y);
      this.spawnBurstIn(d, WORLD_HALF, WORLD_HALF, '#4ade80', 18, 'spark');
      pushChronicleEntry(d, `注入纪元催熟液：${cost}★ 转化为 +${eraBonus}◈！`, 'good');
    } else {
      pushChronicleEntry(d, `实验室升级【${cfg.name} Lv.${lv + 1}】：${cfg.desc}`, 'info');
    }

    const sample = d.citizens[0];
    if (sample) this.addSpeechBubbleIn(d, sample.x, sample.y - 7, pickContextLine('upgrade'));
    if (this.labPurchasesThisRun >= 4) this.unlockAchievement('lab_investor');
    this.syncActiveDishToState();
  }

  buyMetaUpgrade(id: MetaUpgradeId): void {
    const cfg = META_UPGRADE_BY_ID[id];
    const lv = this.state.metaUpgrades[id] || 0;
    if (lv >= cfg.maxLevel) return;
    const cost = this.getMetaUpgradeCost(id);
    if (this.state.labPoints < cost) {
      this.sfx.playAlarm();
      this.pushInfoToast(`实验点数不足：需要 ${cost}🧪（过时代、抗灾或结算均可获得）`, 'warn');
      return;
    }
    this.state.labPoints -= cost;
    this.state.metaUpgrades[id] = lv + 1;
    this.sfx.playAchievement(false);
    this.adapter.vibrateLight();

    // Also grant immediate partial benefit in current dish for instant gratification!
    const d = this.activeDish();
    if (id === 'meta_granary') this.addFoodTo(d, 'all', 18);
    if (id === 'meta_star_seed') this.addFaithIn(d, 18, WORLD_HALF, WORLD_HALF);
    this.pushInfoToast(`永久基因升级：【${cfg.name} Lv.${lv + 1}】已生效！`, 'good');
    this.saveMeta();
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
    this.syncActiveDishToState();
  }

  pickLaw(lawId: LawId): void {
    if (!this.state.pendingLawChoices.includes(lawId)) return;
    if (!this.state.activeLaws.includes(lawId)) this.state.activeLaws.push(lawId);
    this.state.pendingLawChoices = [];
    this.sfx.playLawPick();
    const cfg = LAW_BY_ID[lawId];
    const d = this.activeDish();
    pushChronicleEntry(d, `颁布法则【${cfg.name}】：${cfg.desc}`, 'good');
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
        if (c.mutation === 'primitive' && Math.random() < 0.4) {
          this.mutateCitizenIn(d, c, 'oil_worker');
          c.role = 'soldier';
        }
      }
    } else if (lawId === 'frozen_strait') {
      d.temperature = Math.min(d.temperature, -4);
    } else if (lawId === 'overtime_dividend') {
      this.addFoodTo(d, 'all', 22);
    }
    this.syncActiveDishToState();
  }

  // ---------- Non-Intrusive Event Banner & Grounded Resolution ----------
  openPendingEvent(): void {
    const d = this.activeDish();
    const b = d.pendingEventBanner;
    if (!b) return;
    d.activeEvent = b.eventId;
    d.activeEventPrimaryFaction = b.primaryFaction;
    d.activeEventSecondaryFaction = b.secondaryFaction;
    d.pendingEventBanner = null;
    this.sfx.playTap();
    this.syncActiveDishToState();
  }

  resolveDishEvent(choiceId: string, silentAuto = false): void {
    const d = this.activeDish();
    const evId = d.activeEvent;
    if (!evId) return;
    this.resolveEventInSlot(d, this.terrain, evId, choiceId, d.activeEventPrimaryFaction, d.activeEventSecondaryFaction, silentAuto);
    d.activeEvent = null;
    this.syncActiveDishToState();
  }

  private resolveEventInSlot(
    d: DishSlotState,
    ter: DishTerrain,
    evId: DishEventId,
    choiceId: string,
    primary?: FactionId,
    secondary?: FactionId,
    silentAuto = false,
  ): void {
    const view = resolveEventView(evId, d.mapId, primary, secondary);
    const choice = view.choices.find((c) => c.id === choiceId) ?? view.choices[view.choices.length - 1];
    if (!choice) return;

    if (!silentAuto && choice.costFaith && choice.costFaith > 0) {
      if (!this.spendFaith(choice.costFaith)) {
        this.sfx.playAlarm();
        this.pushInfoToast(`星数不足！该选项需 ${choice.costFaith}★`, 'warn');
        return;
      }
    }

    d.eventsResolvedCount += 1;
    if (!silentAuto) {
      this.sfx.playLawPick();
      this.adapter.vibrateLight();
    }

    const yieldMult = 1 + this.state.labUpgrades.scanner * 0.22;
    const pFac = view.primaryFaction ?? ter.activeFactions[0] ?? 'alpha';
    const sFac = view.secondaryFaction ?? ter.activeFactions[1] ?? pFac;

    const aftermath = applyEventChoice(evId, choice.id, {
      mapId: d.mapId,
      primaryFaction: pFac,
      secondaryFaction: sFac,
      yieldMult,
      addFaith: (n) => this.addFaithIn(d, n, WORLD_HALF, WORLD_HALF, silentAuto),
      addEntropy: (n) => this.addEntropyIn(d, n, WORLD_HALF, WORLD_HALF),
      addFood: (fac, amt) => this.addFoodTo(d, fac, amt),
      addFlag: (flag: StoryFlag) => {
        if (!d.storyFlags.includes(flag)) d.storyFlags.push(flag);
      },
      queueFollowup: (nextEv, delaySec, reason) => {
        if (!d.queuedEvents.some((q) => q.eventId === nextEv)) {
          d.queuedEvents.push({ eventId: nextEv, delaySec, reason });
        }
      },
      spawnCitizen: (m, count = 1, fac = pFac) => {
        for (let i = 0; i < count; i++) {
          const pt = ter.pickPointInFaction(fac);
          this.spawnCitizenIn(d, ter, m, fac, pt.x, pt.y);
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
          const pt = ter.pickPointInFaction(pFac);
          this.spawnCitizenIn(d, ter, to, pFac, pt.x, pt.y);
        }
      },
      spawnBuilding: (b, fac = pFac) => {
        const pt = ter.pickPointInFaction(fac);
        this.spawnBuildingIn(d, b, fac, pt.x, pt.y);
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
      startWar: (att, def, reason) => this.startFactionWar(d, ter, att, def, reason),
      stopWar: () => {
        if (d.activeWar) {
          pushChronicleEntry(d, `停火协议生效，结束【${d.activeWar.reason}】。`, 'good');
          d.activeWar = null;
          this.recordDisasterSurvived(d);
        }
      },
      curePlague: (grantImmunity) => {
        let cured = 0;
        for (const c of d.citizens) {
          if (c.infected > 0) {
            c.infected = 0;
            cured += 1;
          }
          if (grantImmunity) c.immune = true;
        }
        d.plagueActive = false;
        if (cured > 0) {
          this.state.stats.plaguesCured += cured;
          this.recordDisasterSurvived(d);
        }
      },
      sparkPlague: (fac, count) => this.infectFaction(d, fac, count),
      extinguishAllFires: () => {
        if (d.fires.length > 0) {
          this.state.stats.firesExtinguished += d.fires.length;
          d.fires = [];
          this.recordDisasterSurvived(d);
        }
      },
      igniteWildfire: (fac, count) => {
        for (let i = 0; i < count; i++) {
          const pt = ter.pickPointInFaction(fac);
          this.spawnFireAt(d, pt.x, pt.y);
        }
      },
      pacifyRiots: () => {
        d.riotActive = false;
        for (const c of d.citizens) {
          if (c.state === 'riot' || c.role === 'rebel') {
            c.state = 'idle';
            c.role = 'villager';
            c.carry = 'none';
          }
        }
        this.recordDisasterSurvived(d);
      },
      launchRaids: () => this.launchCrossFactionMovement(d, ter, Boolean(d.activeWar)),
      shiftSeason: () => this.shiftSeasonIn(d, true),
      playThunder: () => {
        this.sfx.playThunder();
        this.triggerShake(0.24, 5, '#fef08a');
      },
      unlockAch: (id) => this.unlockAchievement(id),
    });

    pushChronicleEntry(d, silentAuto ? `【未干预·自动演化】${view.title}：${aftermath}` : `${view.title} → ${aftermath}`, silentAuto ? 'warn' : 'info');
    const speaker = d.citizens[Math.floor(Math.random() * d.citizens.length)];
    if (speaker && !silentAuto) this.addSpeechBubbleIn(d, speaker.x, speaker.y - 7, pickContextLine('event_good'));
    if (d.eventsResolvedCount >= 5) this.unlockAchievement('event_veteran');
    this.checkSpeciesAchievements(d);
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

    if (this.state.selectedDropper === 'eraser') {
      this.state.eraserTrail.push({ sx, sy: sy + aimOffsetY, life: 0.35 });
      if (this.state.eraserTrail.length > 26) this.state.eraserTrail.shift();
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
        const ownerFac = d.factionTerritory[targetFac] ?? targetFac;
        if (ownerFac !== oldFac) {
          c.faction = d.factionAlive[ownerFac] ? ownerFac : oldFac;
          this.airDropCount += 1;
          const entGain = this.hasLaw('air_drop_lore') ? 26 : 12;
          this.addEntropyIn(d, entGain, c.x, c.y);
          d.schism = Math.min(100, d.schism + 8);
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

  // ---------- 18 Droppers + Combos + Rescue Mechanics ----------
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
    pushChronicleEntry(d, `⚡ 触发连锁反应【${title}】！`, 'good');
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

    if (id === 'pipette') {
      this.applyPipette(d, wx, wy);
      return;
    }

    this.consumeDropper(id);
    this.adapter.vibrateLight();
    const rawFac = this.terrain.factionAt(wx, wy);
    const fac = d.factionTerritory[rawFac] ?? rawFac;
    const landPt = this.terrain.isWalkable(wx, wy, false, false) ? { x: wx, y: wy } : this.terrain.pickPointInFaction(rawFac);
    const mutBonus = this.state.labUpgrades.injector * 0.12 + (d.season === 'anomaly' ? 0.25 : 0);

    switch (id) {
      case 'spark': {
        this.sfx.playDrop('spark');
        d.temperature = Math.min(80, d.temperature + 1.8);
        this.spawnBurstIn(d, landPt.x, landPt.y, '#fde047', 12, 'spark');
        if (!d.factionAlive[fac]) {
          d.factionAlive[fac] = true;
          d.factionFood[fac] = Math.max(d.factionFood[fac], 24);
        }
        d.extinctionTimer = 0;
        this.spawnCitizenIn(d, this.terrain, 'primitive', fac, landPt.x + (Math.random() - 0.5) * 6, landPt.y + (Math.random() - 0.5) * 6);
        if (d.citizens.length < this.maxCitizensCap() && Math.random() < (d.season === 'spring' ? 0.65 : 0.45)) {
          this.spawnCitizenIn(d, this.terrain, 'primitive', fac, landPt.x + (Math.random() - 0.5) * 8, landPt.y + (Math.random() - 0.5) * 8);
        }
        const huts = d.buildings.filter((b) => b.faction === fac && b.type === 'hut').length;
        if (huts < 4 && Math.random() < 0.5) this.spawnBuildingIn(d, 'hut', fac, landPt.x, landPt.y);
        this.addEntropyIn(d, 5, landPt.x, landPt.y);
        d.factionPower[fac] += 6;
        this.unlockAchievement('first_flame');
        if (d.buildings.filter((b) => b.type === 'hut' || b.type === 'farm').length >= 6) this.unlockAchievement('lights_still_on');

        const nearOil = d.buildings.find((b) => b.type === 'refinery' && Math.hypot(b.x - landPt.x, b.y - landPt.y) < 22);
        if (nearOil) {
          d.temperature = Math.min(80, d.temperature + 6);
          d.smogLevel = Math.min(1, d.smogLevel + 0.16);
          if (d.temperature >= 42) this.spawnFireAt(d, nearOil.x + 4, nearOil.y);
          this.triggerCombo(d, '💥 油火爆燃', '#f97316', 38, 0, landPt.x, landPt.y);
        }
        break;
      }

      case 'rain_grain': {
        this.sfx.playDrop('chill');
        const rainLv = this.state.metaUpgrades.meta_rain || 0;
        const radius = 32 * (1 + rainLv * 0.25);
        const foodAmt = Math.round(34 * (1 + rainLv * 0.25));
        const wasEmergency = d.famineActive || d.fires.length > 0 || d.temperature >= 44;

        this.addFoodTo(d, fac, foodAmt);
        this.addFoodTo(d, 'all', Math.round(foodAmt * 0.28));
        d.temperature = Math.max(-22, d.temperature - 5);
        d.smogLevel = Math.max(0, d.smogLevel - 0.22);
        d.unrest = Math.max(0, d.unrest - 16);
        if (d.weather === 'acid_rain' || d.weather === 'smog_fog') d.weather = 'clear';

        // Extinguish wildfires in radius!
        const beforeFires = d.fires.length;
        d.fires = d.fires.filter((f) => Math.hypot(f.x - landPt.x, f.y - landPt.y) > radius);
        const putOut = beforeFires - d.fires.length;
        if (putOut > 0) {
          this.state.stats.firesExtinguished += putOut;
          if (d.fires.length === 0) this.recordDisasterSurvived(d);
        }

        // Feed & soothe citizens in radius
        for (const c of d.citizens) {
          if (Math.hypot(c.x - landPt.x, c.y - landPt.y) <= radius) {
            c.hunger = Math.max(0, c.hunger - 65);
            c.hp = Math.min(c.maxHp, c.hp + 25);
            if (c.state === 'riot') {
              c.state = 'idle';
              c.role = 'farmer';
              c.carry = 'none';
            }
          }
        }

        // Plant a lush farm if room!
        const nearFarm = d.buildings.some((b) => b.type === 'farm' && Math.hypot(b.x - landPt.x, b.y - landPt.y) < 12);
        if (!nearFarm) this.spawnBuildingIn(d, 'farm', fac, landPt.x, landPt.y);

        this.spawnBurstIn(d, landPt.x, landPt.y, '#38bdf8', 18, 'pixel');
        this.spawnBurstIn(d, landPt.x, landPt.y, '#86efac', 10, 'spark');
        this.addFloatingTextIn(d, landPt.x, landPt.y - 8, `+${foodAmt}🌾${putOut > 0 ? ` 灭火×${putOut}` : ''}`, '#86efac');
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 10, pickContextLine('rain_grain'));
        this.unlockAchievement('weather_officer');
        if (putOut > 0) this.unlockAchievement('decent_cooling');
        if (d.buildings.filter((b) => b.type === 'hut' || b.type === 'farm').length >= 6) this.unlockAchievement('lights_still_on');

        if (wasEmergency) {
          this.triggerCombo(d, '🌧 久旱甘霖救灾', '#38bdf8', 32, 16, landPt.x, landPt.y);
          if (d.famineActive) {
            d.famineActive = false;
            this.recordDisasterSurvived(d);
          }
        } else {
          this.addEntropyIn(d, 12, landPt.x, landPt.y);
        }
        break;
      }

      case 'oil': {
        this.sfx.playDrop('oil');
        d.temperature = Math.min(80, d.temperature + (d.mapId === 'volcanic_rift' ? 6 : 4));
        this.spawnBurstIn(d, landPt.x, landPt.y, '#64748b', 16, 'smoke');
        this.spawnBuildingIn(d, 'refinery', fac, landPt.x, landPt.y);
        d.smogLevel = Math.min(1, d.smogLevel + 0.22);
        d.unrest = Math.min(100, d.unrest + 6);
        let mutated = 0;
        for (const c of d.citizens) {
          if (Math.hypot(c.x - landPt.x, c.y - landPt.y) < 25 + mutBonus * 14 && c.mutation === 'primitive') {
            this.mutateCitizenIn(d, c, 'oil_worker');
            mutated += 1;
          }
        }
        if (mutated === 0) this.spawnCitizenIn(d, this.terrain, 'oil_worker', fac, landPt.x + 3, landPt.y + 3);
        this.addEntropyIn(d, d.mapId === 'volcanic_rift' ? 15 : 11, landPt.x, landPt.y);
        d.factionPower[fac] += 15;
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 8, pickContextLine('oil'));
        this.unlockAchievement('chimney_taller');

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
            c.role = 'soldier';
            z += 1;
          }
        }
        if (z === 0) this.spawnCitizenIn(d, this.terrain, 'zealot', fac, landPt.x + 3, landPt.y + 2, 'soldier');
        this.launchCrossFactionMovement(d, this.terrain, false);
        this.addEntropyIn(d, 14, landPt.x, landPt.y);
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 9, pickContextLine('totem'));
        this.unlockAchievement('borrow_fire');
        if (d.buildings.filter((b) => b.type === 'totem').length >= 2) this.unlockAchievement('left_right_feud');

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

        if (d.temperature >= 36 && Math.random() < 0.45) {
          this.spawnFireAt(d, landPt.x, landPt.y);
        }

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
            if (c.state === 'riot') {
              c.state = 'flee';
              c.role = 'villager';
            }
            const survive = Math.min(0.95, (this.hasLaw('arc_baptism') ? 0.88 : 0.68) + mutBonus * 0.25);
            if (Math.random() < survive) {
              if (c.mutation === 'mutant') hitMutant = true;
              const nextMut: MutationType = c.mutation === 'oil_worker' || c.mutation === 'mutant' ? 'cyborg' : 'arc';
              this.mutateCitizenIn(d, c, nextMut);
              if (nextMut === 'cyborg') this.unlockAchievement('flesh_beta');
              this.addSpeechBubbleIn(d, c.x, c.y - 6, pickContextLine('bolt'));
            } else {
              this.killCitizenIn(d, c, 'bolt');
            }
          }
        }
        this.addEntropyIn(d, 12 + zapped * 3, wx, wy);
        if (zapped > 0) this.unlockAchievement('smite_test');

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
        if (d.fires.length > 0) {
          this.state.stats.firesExtinguished += d.fires.length;
          d.fires = [];
          this.recordDisasterSurvived(d);
        }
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

        const nearHot = wasHot || d.buildings.some((b) => (b.type === 'crater' || b.type === 'refinery') && Math.hypot(b.x - wx, b.y - wy) < 22);
        if (nearHot) {
          d.unrest = Math.max(0, d.unrest - 14);
          this.triggerCombo(d, '❄ 热冲击凝晶', '#67e8f9', 36, 18, wx, wy);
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
        this.addEntropyIn(d, 28, WORLD_HALF, WORLD_HALF - 4);
        pushChronicleEntry(d, '跨水木桥落成：各族群正式打通陆路，商队与大军直通！', 'good');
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
        pushChronicleEntry(d, '全员超频启动：收割、行军与产熵全面提速（注意粮耗）！', 'warn');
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

        if (d.weather === 'mag_storm') {
          this.spawnCitizenIn(d, this.terrain, 'cyborg', fac, landPt.x, landPt.y);
          this.triggerCombo(d, '⚡ 磁暴基因跃迁', '#c084fc', 54, 0, landPt.x, landPt.y);
        }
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
            c.infected = 0;
            c.immune = true;
            up += 1;
          }
        }
        if (up === 0) this.spawnCitizenIn(d, this.terrain, 'cyborg', fac, landPt.x, landPt.y, 'soldier');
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
        this.spawnFireAt(d, landPt.x + 5, landPt.y);
        this.spawnFireAt(d, landPt.x - 5, landPt.y + 3);
        const hitBld = d.buildings.find((b) => b.type !== 'crater' && Math.hypot(b.x - landPt.x, b.y - landPt.y) < 16);
        if (hitBld) {
          d.buildings = d.buildings.filter((b) => b.id !== hitBld.id);
          this.state.stats.buildingsLost += 1;
        }
        this.spawnBuildingIn(d, 'crater', fac, landPt.x, landPt.y);
        if (d.rebellion.active) this.damageRebellionCore(d, 240, landPt.x, landPt.y);
        this.addEntropyIn(d, 48, landPt.x, landPt.y);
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
        const otherFac = this.terrain.activeFactions.find((f) => f !== fac && d.factionAlive[f]);
        if (otherFac && !d.activeWar) {
          this.startFactionWar(d, this.terrain, fac, otherFac, '流言挑拨大战');
        }
        this.launchCrossFactionMovement(d, this.terrain, true);
        const near = this.findNearestCitizen(d, landPt.x, landPt.y, 24);
        if (near && near.mutation === 'primitive') {
          this.mutateCitizenIn(d, near, 'zealot');
          near.role = 'soldier';
        }
        this.addEntropyIn(d, 28, landPt.x, landPt.y);
        this.addSpeechBubbleIn(d, landPt.x, landPt.y - 8, pickContextLine('rumor'));
        this.unlockAchievement('rumor_faster');
        if (d.schism >= 75) this.unlockAchievement('strait_melee');

        const holy = d.buildings.find((b) => (b.type === 'totem' || b.type === 'monolith') && Math.hypot(b.x - landPt.x, b.y - landPt.y) < 28);
        if (holy) {
          this.launchCrossFactionMovement(d, this.terrain, true);
          this.unlockAchievement('strait_melee');
          this.triggerCombo(d, '⚔ 谣言引爆全面圣战', '#fb7185', 48, 0, landPt.x, landPt.y);
        }
        break;
      }

      case 'plague_phage': {
        this.sfx.playDrop('oil');
        this.spawnBurstIn(d, landPt.x, landPt.y, '#a3e635', 22, 'spark');
        const targets = d.citizens.filter((c) => Math.hypot(c.x - landPt.x, c.y - landPt.y) < 38);
        let cured = 0;
        for (const c of targets) {
          if (c.infected > 0) {
            c.infected = 0;
            c.hp = Math.min(c.maxHp, c.hp + 40);
            cured += 1;
          }
          c.immune = true;
        }
        if (cured > 0) {
          this.state.stats.plaguesCured += cured;
          if (!d.citizens.some((c) => c.infected > 0)) {
            d.plagueActive = false;
            this.recordDisasterSurvived(d);
          }
          this.triggerCombo(d, `💉 群体免疫(治愈${cured}人)`, '#a3e635', 56, 16, landPt.x, landPt.y);
        } else {
          let culled = 0;
          for (const c of targets) {
            if (culled < 3 && c.mutation === 'primitive') {
              this.killCitizenIn(d, c, 'other');
              culled += 1;
            } else if (c.mutation !== 'cyborg') {
              this.mutateCitizenIn(d, c, d.radiation > 30 ? 'mutant' : 'arc');
            }
          }
          this.addEntropyIn(d, 26 + culled * 8, landPt.x, landPt.y);
          if (d.citizens.length >= 14) {
            this.triggerCombo(d, '🧬 噬菌体抗体跃迁', '#a3e635', 52, 8, landPt.x, landPt.y);
          }
        }
        break;
      }

      case 'monolith': {
        this.sfx.playEraUp();
        this.spawnBuildingIn(d, 'monolith', fac, landPt.x, landPt.y);
        this.spawnBurstIn(d, landPt.x, landPt.y, '#fde047', 26, 'spark');
        this.spawnBurstIn(d, landPt.x, landPt.y, '#fde047', 1, 'ring');
        d.schism = Math.min(100, d.schism + 16);
        this.launchCrossFactionMovement(d, this.terrain, true);
        this.addEntropyIn(d, 58, landPt.x, landPt.y);
        pushChronicleEntry(d, `奇观【方尖碑】立于${getFactionName(d.mapId, fac)}境内！诸族蠢蠢欲动。`, 'good');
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
      const near = this.findNearestCitizen(d, wx, wy, 32) ?? d.citizens[0];
      if (!near) {
        this.addFloatingTextIn(d, wx, wy - 6, '附近无样本可吸取', '#94a3b8');
        return;
      }
      this.consumeDropper('pipette');
      this.state.pipetteSample = {
        mutation: near.mutation,
        infected: near.infected > 0,
        sourceMapId: d.mapId,
        sourceDishIdx: this.state.activeDishIndex,
        label: `${MAP_BY_ID[d.mapId].shortName}·${near.infected > 0 ? '☣疫病' : ''}${MUTATION_LABELS[near.mutation]}`,
      };
      this.spawnBurstIn(d, near.x, near.y, '#2dd4bf', 14, 'spark');
      this.addFloatingTextIn(d, near.x, near.y - 8, `已吸取:${this.state.pipetteSample.label}`, '#5eead4');
      this.sfx.playOrb();
      if (this.state.dishes.length < 2) {
        this.pushInfoToast('已吸取样本！点顶部【+开新皿】再滴入即可跨皿杂交/投毒', 'info');
      } else {
        this.pushInfoToast(`已吸取【${this.state.pipetteSample.label}】！切去另一培养皿点击陆地投放`, 'good');
      }
      return;
    }

    this.state.pipetteSample = null;
    this.state.dropperCooldowns.pipette = 2.0;
    const rawFac = this.terrain.factionAt(wx, wy);
    const fac = d.factionTerritory[rawFac] ?? rawFac;
    const landPt = this.terrain.isWalkable(wx, wy, false, false) ? { x: wx, y: wy } : this.terrain.pickPointInFaction(rawFac);
    for (let i = 0; i < 2; i++) {
      const spawned = this.spawnCitizenIn(d, this.terrain, sample.mutation, fac, landPt.x + i * 3, landPt.y);
      if (spawned && sample.infected) {
        spawned.infected = 18;
        d.plagueActive = true;
      }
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
    } else if (isForeignDish && sample.infected) {
      this.state.stats.crossDishTransfers += 1;
      this.triggerCombo(d, '☣ 跨皿疫病投放', '#a3e635', 110, 22, landPt.x, landPt.y);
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
   * Surgical Eraser in EVERY era:
   * - Eras 0-2: Quarantines/erases plague carriers, cuts wildfire firebreaks, cleans smog/radiation/surplus buildings & refunds ★+◈!
   * - Stage IV: Hero anti-rebellion weapon slicing missiles, unlocking 2x/3x padlocks, deleting turrets & UFOs!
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
    const metaLv = this.state.metaUpgrades.meta_eraser || 0;
    const rad = 22 * (1 + metaLv * 0.22);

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
      let refund = 8 + metaLv * 5;
      let ent = 16;
      const notes: string[] = [];

      // 1. Cut wildfire firebreak!
      const beforeF = d.fires.length;
      d.fires = d.fires.filter((f) => Math.hypot(f.x - wx, f.y - wy) > rad + 6);
      if (d.fires.length < beforeF) {
        const cut = beforeF - d.fires.length;
        this.state.stats.firesExtinguished += cut;
        refund += cut * 6;
        ent += cut * 12;
        notes.push(`切防火带×${cut}`);
        if (d.fires.length === 0) this.recordDisasterSurvived(d);
      }

      // 2. Surgically isolate & cure/remove plague carriers in brush!
      let isoCount = 0;
      for (let i = d.citizens.length - 1; i >= 0; i--) {
        const c = d.citizens[i];
        if (c.infected > 0 && Math.hypot(c.x - wx, c.y - wy) <= rad + 4) {
          c.infected = 0;
          c.immune = true;
          isoCount += 1;
        }
      }
      if (isoCount > 0) {
        this.state.stats.plaguesCured += isoCount;
        refund += isoCount * 5;
        ent += isoCount * 14;
        notes.push(`隔离病源×${isoCount}`);
        if (!d.citizens.some((c) => c.infected > 0)) {
          d.plagueActive = false;
          this.recordDisasterSurvived(d);
        }
      }

      // 3. Clean smog, radiation, unrest, and optional hazard building
      if (d.smogLevel > 0.12) refund += 4;
      if (d.radiation > 12) refund += 4;
      d.smogLevel = Math.max(0, d.smogLevel - 0.35);
      d.radiation = Math.max(0, d.radiation - 18);
      d.unrest = Math.max(0, d.unrest - 22);
      if (d.weather === 'acid_rain' || d.weather === 'smog_fog') d.weather = 'clear';

      const targetBld = d.buildings.find(
        (b) => b.type !== 'bonfire' && b.type !== 'bridge_post' && b.type !== 'farm' && b.type !== 'tomb' && Math.hypot(b.x - wx, b.y - wy) < 16,
      );
      if (targetBld && notes.length === 0) {
        d.buildings = d.buildings.filter((b) => b.id !== targetBld.id);
        refund += 8;
        ent += 14;
        notes.push('拆除废房');
      }

      this.addFaithIn(d, refund, wx, wy + 2);
      this.addEntropyIn(d, ent, wx, wy - 8);
      this.spawnBurstIn(d, wx, wy, '#f472b6', 20, 'pixel');
      pushChronicleEntry(
        d,
        notes.length > 0
          ? `橡皮擦手术【${notes.join('+')}】：回收 +${refund}★、修正 +${ent}◈！`
          : `橡皮擦净皿：清除雾霾/辐射并降躁动，回收 +${refund}★！`,
        'good',
      );
      const spk = d.citizens[0];
      if (spk) this.addSpeechBubbleIn(d, spk.x, spk.y - 7, pickContextLine('eraser'));
    }
    this.syncActiveDishToState();
  }

  // ---------- Main Update Loop ----------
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

    for (let i = 0; i < this.state.dishes.length; i++) {
      const slot = this.state.dishes[i];
      const ter = this.dishTerrains[i];
      const isFocused = i === this.state.activeDishIndex;
      this.updateDishSlot(slot, ter, simDt, dt, isFocused);
    }

    this.syncActiveDishToState();
  }

  private updateDishSlot(d: DishSlotState, ter: DishTerrain, simDt: number, dt: number, isFocused: boolean): void {
    if (!isFocused && d.activeEvent !== null) return;

    d.timeSec += simDt;
    d.eraTimeSec += simDt;
    d.year = 1 + Math.floor(d.timeSec / 20);
    if (d.year >= 25) this.unlockAchievement('long_observer');
    if (d.citizens.length > d.peakPopulation) d.peakPopulation = d.citizens.length;

    if (d.overdriveTimer > 0) d.overdriveTimer = Math.max(0, d.overdriveTimer - simDt);
    if (d.chillTimer > 0) d.chillTimer = Math.max(0, d.chillTimer - simDt);
    if (d.pieTimer > 0) d.pieTimer = Math.max(0, d.pieTimer - simDt);
    if (d.floodTimer > 0) d.floodTimer = Math.max(0, d.floodTimer - simDt);

    // Tick non-intrusive event banner countdown in REAL time so 3x speed doesn't eat it instantly!
    if (d.pendingEventBanner) {
      d.pendingEventBanner.timeLeft -= dt;
      if (d.pendingEventBanner.timeLeft <= 0) {
        const b = d.pendingEventBanner;
        d.pendingEventBanner = null;
        const cfg = EVENT_BY_ID[b.eventId];
        const fallbackChoice = cfg.defaultChoiceId ?? cfg.choices[cfg.choices.length - 1]?.id;
        if (fallbackChoice) {
          this.resolveEventInSlot(d, ter, b.eventId, fallbackChoice, b.primaryFaction, b.secondaryFaction, true);
        }
      }
    }

    // Extinction risk countdown if 0 living citizens!
    if (d.citizens.length === 0) {
      d.extinctionTimer += dt;
      if (d.extinctionTimer < 0.2 && isFocused) {
        this.sfx.playAlarm();
        this.pushInfoToast('☠ 警报：全皿人口归零！6 秒内滴【火花】延续火种，否则文明灭绝！', 'danger');
      }
      if (d.extinctionTimer >= 6.5 && isFocused) {
        this.finishRun('extinction');
        return;
      }
    } else if (d.extinctionTimer > 0) {
      d.extinctionTimer = 0;
    }

    if (!d.rebellion.active) {
      d.filterRemainingSec -= simDt;
      if (d.filterRemainingSec <= 0) this.triggerFilterCalamity(d, isFocused);
    }

    this.updateEnvironment(d, simDt, isFocused);
    this.updateFiresAndDisasters(d, ter, simDt, isFocused);
    this.updateCitizens(d, ter, simDt);
    this.updateBoats(d, ter, simDt);
    this.updateOrbs(d, simDt);
    this.updateAnomalies(d, ter, simDt);
    if (isFocused) this.updateParticles(d, dt);
    this.updateEconomy(d, ter, simDt, isFocused);
    this.updateRebellion(d, simDt, isFocused);
    this.updateChatterAndEvents(d, ter, simDt, isFocused);
    this.checkEraAndMilestones(d, ter, isFocused);
    this.checkHiddenEndings(d, simDt, isFocused);
  }

  private applySpotlight(d: DishSlotState, wx: number, wy: number, simDt: number): void {
    const magnetRadius = Math.round(22 * (1 + this.state.labUpgrades.lens * 0.24));
    this.collectOrbsNear(d, wx, wy, magnetRadius);
    d.temperature = Math.min(80, d.temperature + simDt * 1.1);
    const lensRate = 1 + this.state.labUpgrades.lens * 0.22;
    if (Math.random() < simDt * 2.2) {
      this.addFaithIn(d, 0.85 * lensRate, wx + (Math.random() - 0.5) * 10, wy + (Math.random() - 0.5) * 10, true);
    }
    for (const c of d.citizens) {
      if (Math.hypot(c.x - wx, c.y - wy) < magnetRadius && c.state !== 'fight' && c.state !== 'flee') {
        c.state = 'pray';
        c.timer = 0.6;
      }
    }
  }

  private setWeatherIn(d: DishSlotState, w: WeatherType): void {
    d.weather = w;
    d.weatherTimer = 64 + Math.random() * 26;
    const labels: Record<WeatherType, string> = {
      clear: '晴朗',
      acid_rain: '酸雨阵线',
      smog_fog: '工业浓雾',
      aurora: '极光降临',
      mag_storm: '电磁风暴',
      blizzard: '极寒暴雪',
    };
    pushChronicleEntry(d, `气象变化：进入【${labels[w]}】状态。`, w === 'aurora' || w === 'clear' ? 'info' : 'warn');
  }

  private shiftSeasonIn(d: DishSlotState, fromEvent: boolean): void {
    const next = this.rollWeightedSeason(d.mapId, d.season);
    d.season = next;
    d.seasonTimer = 46 + Math.random() * 18;
    if (!d.seasonsExperienced.includes(next)) d.seasonsExperienced.push(next);
    const sCfg = SEASON_BY_ID[next];
    if (!fromEvent) {
      pushChronicleEntry(d, `换季 → ${sCfg.icon}${sCfg.name}：${sCfg.desc}`, next === 'winter' || next === 'anomaly' ? 'warn' : 'info');
      if (d === this.activeDish()) {
        this.pushInfoToast(`季节切换：${sCfg.icon}${sCfg.name}（${sCfg.desc}）`, next === 'winter' || next === 'anomaly' ? 'warn' : 'info');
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
      d.unrest = Math.min(100, d.unrest + simDt * 0.32 * thermoCalm);
    }
    if (this.hasLaw('ice_sculpture') && (d.season === 'winter' || d.temperature <= 5)) {
      d.unrest = Math.max(0, d.unrest - simDt * 0.9);
    }

    if (d.weather === 'mag_storm') d.radiation = Math.min(100, d.radiation + simDt * 0.72);
    else if (d.weather === 'aurora') d.unrest = Math.max(0, d.unrest - simDt * 1.4);
    else if (d.weather === 'clear') {
      const decay = d.mapId === 'fungal_network' ? 0.05 : 0.25;
      d.radiation = Math.max(mapCfg.baseRadiation * 0.5, d.radiation - simDt * decay);
    }

    if (this.isSeaFrozenIn(d)) this.unlockAchievement('subzero_party');
  }

  // ---------- Real Spreading Wildfires, Plague, War, Floods & Riots ----------
  private spawnFireAt(d: DishSlotState, x: number, y: number): void {
    if (d.fires.length >= MAX_FIRES) return;
    if (d.fires.some((f) => Math.hypot(f.x - x, f.y - y) < 8)) return;
    d.fires.push({
      id: this.nextId('fire'),
      x,
      y,
      intensity: 0.9 + Math.random() * 0.5,
      life: 18 + Math.random() * 10,
      spreadCooldown: 4.5 + Math.random() * 2.5,
    });
    if (d.fires.length === 1) {
      pushChronicleEntry(d, `🔥 干地燃起山火！用【甘霖】或【擦除】及时扑灭，防止烧毁农田！`, 'danger');
    }
  }

  private infectFaction(d: DishSlotState, fac: FactionId, count: number): void {
    const candidates = d.citizens.filter(
      (c) => c.faction === fac && c.infected === 0 && !c.immune && c.mutation !== 'ghost' && c.mutation !== 'cyborg',
    );
    let hit = 0;
    for (const c of candidates) {
      if (hit >= count) break;
      c.infected = 12;
      hit += 1;
    }
    if (hit > 0) {
      d.plagueActive = true;
      pushChronicleEntry(d, `☣ ${getFactionName(d.mapId, fac)}爆发接触性绿斑瘟疫！可用【擦除】隔离或【噬菌体】根治。`, 'danger');
      const spk = candidates[0];
      if (spk) this.addSpeechBubbleIn(d, spk.x, spk.y - 7, pickContextLine('plague'), true);
    }
  }

  private startFactionWar(d: DishSlotState, ter: DishTerrain, attacker: FactionId, defender: FactionId, reason: string): void {
    if (attacker === defender || !d.factionAlive[attacker] || !d.factionAlive[defender]) return;
    if (d.activeWar) return;
    d.activeWar = { attacker, defender, reason, timer: 42, killsA: 0, killsB: 0 };
    this.state.stats.warsFought += 1;
    this.unlockAchievement('left_right_feud');

    // Draft soldiers from both factions!
    for (const c of d.citizens) {
      if ((c.faction === attacker || c.faction === defender) && Math.random() < 0.55) {
        c.role = 'soldier';
        c.carry = Math.random() < 0.25 ? 'torch' : 'spear';
      }
    }
    const aName = getFactionName(d.mapId, attacker);
    const bName = getFactionName(d.mapId, defender);
    pushChronicleEntry(d, `⚔ 全面开战！${aName}因【${reason}】向${bName}发起进攻！`, 'danger');
    if (d === this.activeDish()) {
      this.pushInfoToast(`⚔ 部落战争：${aName} 攻打 ${bName}（${reason}）！`, 'danger');
      this.sfx.playAlarm();
    }
    this.launchCrossFactionMovement(d, ter, true);
  }

  private recordDisasterSurvived(d: DishSlotState): void {
    d.disastersSurvived += 1;
    this.state.labPoints += 2;
    this.saveMeta();
  }

  private addFoodTo(d: DishSlotState, fac: FactionId | 'all', amount: number): void {
    const cap = 95 + (this.state.metaUpgrades.meta_granary || 0) * 20;
    if (fac === 'all') {
      for (const f of Object.keys(d.factionFood) as FactionId[]) {
        if (d.factionAlive[f]) {
          d.factionFood[f] = Math.max(0, Math.min(cap, d.factionFood[f] + amount));
        }
      }
    } else if (d.factionAlive[fac]) {
      d.factionFood[fac] = Math.max(0, Math.min(cap, d.factionFood[fac] + amount));
    }
  }

  private updateFiresAndDisasters(d: DishSlotState, ter: DishTerrain, simDt: number, isFocused: boolean): void {
    // 1. Update active wildfires (spread + burn nearby buildings & scare citizens!)
    for (let i = d.fires.length - 1; i >= 0; i--) {
      const f = d.fires[i];
      f.life -= simDt * (d.weather === 'blizzard' ? 3.5 : d.weather === 'acid_rain' ? 1.8 : 1);
      f.spreadCooldown -= simDt;
      if (Math.random() < simDt * 4) {
        this.spawnBurstIn(d, f.x, f.y - 2, Math.random() < 0.5 ? '#f97316' : '#fde047', 1, 'smoke');
      }

      // Burn nearby combustible buildings!
      for (let bi = d.buildings.length - 1; bi >= 0; bi--) {
        const b = d.buildings[bi];
        if ((b.type === 'farm' || b.type === 'hut' || b.type === 'totem') && Math.hypot(b.x - f.x, b.y - f.y) < 11) {
          b.hp -= simDt * 18;
          if (b.hp <= 0) {
            d.buildings.splice(bi, 1);
            this.state.stats.buildingsLost += 1;
            this.addFloatingTextIn(d, b.x, b.y - 6, b.type === 'farm' ? '农田烧毁!' : '木屋焚毁!', '#fb923c');
            this.spawnBurstIn(d, b.x, b.y, '#f97316', 10, 'smoke');
          }
        }
      }

      // Spread wildfire to neighboring dry land!
      if (f.spreadCooldown <= 0 && d.fires.length < MAX_FIRES && d.weather !== 'blizzard') {
        f.spreadCooldown = d.temperature >= 42 ? 4.2 : 6.8;
        const ang = Math.random() * Math.PI * 2;
        const dist = 9 + Math.random() * 8;
        const nx = f.x + Math.cos(ang) * dist;
        const ny = f.y + Math.sin(ang) * dist;
        if (ter.isWalkable(nx, ny, false, false)) {
          this.spawnFireAt(d, nx, ny);
        }
      }

      if (f.life <= 0) {
        d.fires.splice(i, 1);
        if (d.fires.length === 0) this.recordDisasterSurvived(d);
      }
    }

    // 2. Periodic ecosystem disaster evaluation (every 3.0 sim sec)
    d.disasterTick += simDt;
    if (d.disasterTick < 3.0) return;
    d.disasterTick -= 3.0;

    // Wildfire natural ignition on hot/dry maps or summer heat
    if (
      d.timeSec > 20 &&
      (d.temperature >= 35 || d.season === 'summer' || d.mapId === 'volcanic_rift') &&
      d.fires.length < 3 &&
      Math.random() < (d.temperature >= 44 ? 0.16 : 0.09)
    ) {
      const pt = ter.pickRandomPlayablePoint();
      this.spawnFireAt(d, pt.x, pt.y);
      const c = this.findNearestCitizen(d, pt.x, pt.y, 26);
      if (c) this.addSpeechBubbleIn(d, c.x, c.y - 7, pickContextLine('fire'), true);
    }

    // Floods during acid_rain or spring thaw
    if (d.floodTimer <= 0 && d.weather === 'acid_rain' && MAP_BY_ID[d.mapId].hasWater && Math.random() < 0.1) {
      d.floodTimer = 20;
      pushChronicleEntry(d, '🌊 强降水引发内涝洪灾，低地农田暂停收成！', 'warn');
    }

    // Plague natural eruption from smog, crowding, acid rain, or anomaly
    const infectedNow = d.citizens.filter((c) => c.infected > 0).length;
    if (infectedNow === 0 && d.plagueActive) {
      d.plagueActive = false;
      this.recordDisasterSurvived(d);
      pushChronicleEntry(d, '💉 瘟疫已彻底平息，幸存族群重获生机！', 'good');
    } else if (
      infectedNow === 0 &&
      d.timeSec > 26 &&
      d.citizens.length >= 10 &&
      (d.smogLevel >= 0.24 ||
        d.citizens.length >= 18 ||
        d.season === 'anomaly' ||
        d.weather === 'smog_fog' ||
        d.weather === 'acid_rain' ||
        (d.mapId === 'fungal_network' && d.radiation >= 24))
    ) {
      const chance = d.smogLevel >= 0.4 ? 0.16 : 0.1;
      if (Math.random() < chance) {
        const living = ter.activeFactions.filter((f) => d.factionAlive[f]);
        const targetFac = living[Math.floor(Math.random() * living.length)];
        if (targetFac) this.infectFaction(d, targetFac, 2);
      }
    }

    // Riot activation when unrest spikes!
    if (!d.riotActive && d.unrest >= 70 && d.citizens.length >= 6) {
      d.riotActive = true;
      for (const c of d.citizens) {
        if (Math.random() < 0.35 && c.mutation !== 'ghost') {
          c.role = 'rebel';
          c.state = 'riot';
          c.carry = Math.random() < 0.5 ? 'sign' : 'torch';
        }
      }
      pushChronicleEntry(d, '✊ 民怨沸腾！大批怒民举火打砸自家炼油厂与神殿！', 'danger');
      if (isFocused) this.pushInfoToast('✊ 城内爆发暴动！可用[甘霖]/[降温]/[落雷]或事件平息', 'danger');
    } else if (d.riotActive && d.unrest <= 35) {
      d.riotActive = false;
      for (const c of d.citizens) {
        if (c.role === 'rebel') {
          c.role = 'villager';
          c.state = 'idle';
          c.carry = 'none';
        }
      }
      this.recordDisasterSurvived(d);
    }

    // Active War duration & natural war triggers
    if (d.activeWar) {
      d.activeWar.timer -= 3.0;
      const aliveA = d.citizens.filter((c) => c.faction === d.activeWar!.attacker).length;
      const aliveB = d.citizens.filter((c) => c.faction === d.activeWar!.defender).length;
      if (aliveA === 0 || aliveB === 0) {
        const winner = aliveA > 0 ? d.activeWar.attacker : d.activeWar.defender;
        const loser = aliveA > 0 ? d.activeWar.defender : d.activeWar.attacker;
        this.conquerFaction(d, winner, loser);
      } else if (d.activeWar.timer <= 0) {
        const aName = getFactionName(d.mapId, d.activeWar.attacker);
        const bName = getFactionName(d.mapId, d.activeWar.defender);
        pushChronicleEntry(d, `🕊 ${aName}与${bName}精疲力竭，签署停战和约。`, 'info');
        d.activeWar = null;
        this.recordDisasterSurvived(d);
      }
    } else {
      // Natural war outbreak from high schism, famine raid desperation, or territorial friction!
      const living = ter.activeFactions.filter((f) => d.factionAlive[f]);
      if (living.length >= 2 && d.timeSec > 20) {
        const starving = living.find((f) => d.factionFood[f] <= 12);
        const warChance = starving ? 0.3 : d.schism >= 36 ? 0.22 : d.season === 'autumn' ? 0.14 : 0.06;
        if (Math.random() < warChance) {
          const att = starving ?? living[Math.floor(Math.random() * living.length)];
          const def = living.find((f) => f !== att)!;
          const reason = starving ? '饥荒抢粮' : d.schism >= 36 ? '边境领土争端' : '秋后争霸';
          this.startFactionWar(d, ter, att, def, reason);
        }
      }
    }

    // Update live 1-sentence situation report cleanly!
    d.liveStatusLine = computeLiveStatus(d, ter);
  }

  private conquerFaction(d: DishSlotState, winner: FactionId, loser: FactionId): void {
    d.factionAlive[loser] = false;
    d.factionFood[winner] = Math.min(240, d.factionFood[winner] + Math.max(15, d.factionFood[loser]));
    d.factionFood[loser] = 0;
    for (const key of Object.keys(d.factionTerritory) as FactionId[]) {
      if (d.factionTerritory[key] === loser) d.factionTerritory[key] = winner;
    }
    for (const b of d.buildings) {
      if (b.faction === loser) b.faction = winner;
    }
    d.activeWar = null;
    this.recordDisasterSurvived(d);
    this.unlockAchievement('strait_melee');

    const wName = getFactionName(d.mapId, winner);
    const lName = getFactionName(d.mapId, loser);
    pushChronicleEntry(d, `🏴 灭国吞并！${wName}彻底灭掉${lName}，将旗帜插满其全境！`, 'danger');
    this.addEntropyIn(d, 95, WORLD_HALF, WORLD_HALF);
    if (d === this.activeDish()) {
      this.pushInfoToast(`🏴 ${wName}灭掉${lName}并吞并领地！(+95◈)`, 'warn');
      this.sfx.playEraUp();
    }
  }

  // ---------- Non-Intrusive Event Scheduler (45-60s Real-Time Cooldown!) ----------
  private updateChatterAndEvents(d: DishSlotState, ter: DishTerrain, simDt: number, isFocused: boolean): void {
    if (isFocused) {
      d.chatterTick += simDt;
      if (d.chatterTick >= 4.2 && d.citizens.length > 0) {
        d.chatterTick = 0;
        const c = d.citizens[Math.floor(Math.random() * d.citizens.length)];
        const line = pickCitizenLine(
          c.mutation,
          c.state,
          c.hunger,
          c.infected,
          Boolean(c.legendName),
          d.weather,
          d.temperature,
          d.unrest,
          d.season,
          d.mapId,
          d.schism,
          c.faction,
          this.state.faith,
        );
        this.addSpeechBubbleIn(d, c.x, c.y - 7, line, c.infected > 0 || c.hunger >= 75 || c.state === 'fight' || c.state === 'riot');
      }
    }

    if (d.rebellion.active || d.activeEvent !== null || d.pendingEventBanner !== null || this.state.pendingLawChoices.length > 0) {
      return;
    }

    const nowReal = this.state.stats.totalPlaySec;
    const elapsedReal = nowReal - d.lastRealEventSec;

    // 1. Check urgent live crisis events (minimum 42s real-time spacing!)
    const crisis = pickCrisisEventIfUrgent(d, ter);
    if (crisis && elapsedReal >= 42) {
      d.lastRealEventSec = nowReal;
      const view = resolveEventView(crisis.eventId, d.mapId, crisis.primary, crisis.secondary);
      d.pendingEventBanner = {
        eventId: crisis.eventId,
        title: view.title,
        summary: crisis.titleHint,
        primaryFaction: crisis.primary,
        secondaryFaction: crisis.secondary,
        timeLeft: 30,
        maxTime: 30,
        urgent: true,
      };
      if (!d.seenEvents.includes(crisis.eventId)) d.seenEvents.push(crisis.eventId);
      if (isFocused) this.sfx.playOrb();
      return;
    }

    // 2. Check queued story chain follow-ups (minimum 48s real-time spacing!)
    for (let i = d.queuedEvents.length - 1; i >= 0; i--) {
      d.queuedEvents[i].delaySec -= simDt;
      if (d.queuedEvents[i].delaySec <= 0 && elapsedReal >= 48) {
        const q = d.queuedEvents.splice(i, 1)[0];
        d.lastRealEventSec = nowReal;
        const living = ter.activeFactions.filter((f) => d.factionAlive[f]);
        const pFac = living[0] ?? ter.activeFactions[0] ?? 'alpha';
        const sFac = living[1] ?? ter.activeFactions[1] ?? pFac;
        const view = resolveEventView(q.eventId, d.mapId, pFac, sFac);
        d.pendingEventBanner = {
          eventId: q.eventId,
          title: view.title,
          summary: q.reason,
          primaryFaction: pFac,
          secondaryFaction: sFac,
          timeLeft: 30,
          maxTime: 30,
          urgent: false,
        };
        if (!d.seenEvents.includes(q.eventId)) d.seenEvents.push(q.eventId);
        if (isFocused) this.sfx.playOrb();
        return;
      }
    }

    // 3. Regular grounded events (at least 54s real-time cooldown so it never spams even at 3x!)
    if (elapsedReal >= 54) {
      d.lastRealEventSec = nowReal;
      const excluded: DishEventId[] = [
        'crisis_famine_raid',
        'crisis_plague_outbreak',
        'crisis_border_war',
        'crisis_wildfire_panic',
        'crisis_hero_coronation',
        'crisis_civil_riot',
        'chain_relic_schism',
        'chain_orbital_signal',
        'union_strike',
        'chain_ghost_boardroom',
        'spore_cuisine',
        'chain_mycelium_hive',
        'fourth_wall_letter',
        'chain_dish_telescope',
        'strait_smuggler',
        'chain_star_bank',
      ];
      const basePool = EVENTS.filter((e) => !excluded.includes(e.id));
      const unseen = basePool.filter((e) => !d.seenEvents.includes(e.id));
      const pool = unseen.length > 0 ? unseen : basePool;

      const weighted: typeof EVENTS = [];
      for (const e of pool) {
        weighted.push(e);
        if (e.preferredMaps?.includes(d.mapId) || e.mapTwists?.[d.mapId]) weighted.push(e, e);
      }
      const picked = weighted[Math.floor(Math.random() * weighted.length)] ?? pool[0];
      const living = ter.activeFactions.filter((f) => d.factionAlive[f]);
      const pFac = living[Math.floor(Math.random() * Math.max(1, living.length))] ?? ter.activeFactions[0] ?? 'alpha';
      const sFac = living.find((f) => f !== pFac) ?? ter.activeFactions.find((f) => f !== pFac) ?? pFac;
      const view = resolveEventView(picked.id, d.mapId, pFac, sFac);
      d.pendingEventBanner = {
        eventId: picked.id,
        title: view.title,
        summary: '点击裁决（超时将自然演化）',
        primaryFaction: pFac,
        secondaryFaction: sFac,
        timeLeft: 30,
        maxTime: 30,
        urgent: false,
      };
      if (!d.seenEvents.includes(picked.id)) d.seenEvents.push(picked.id);
      if (isFocused) this.sfx.playOrb();
    }
  }

  private updateAnomalies(d: DishSlotState, ter: DishTerrain, simDt: number): void {
    const scanFactor = Math.max(0.5, 1 - this.state.labUpgrades.scanner * 0.1);
    d.anomalyTick -= simDt;
    if (d.anomalyTick <= 0 && d.anomalies.length < MAX_ANOMALIES && !d.rebellion.active) {
      d.anomalyTick = (24 + Math.random() * 14) * scanFactor;
      const pt = ter.pickRandomPlayablePoint();
      const kinds: AnomalyDrop['kind'][] = ['crate', 'crystal', 'bottle', 'spore_pod', 'core'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      d.anomalies.push({
        id: this.nextId('anom'),
        x: pt.x,
        y: pt.y,
        kind,
        life: 24,
        maxLife: 24,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }
    for (let i = d.anomalies.length - 1; i >= 0; i--) {
      const a = d.anomalies[i];
      a.life -= simDt;
      a.bobPhase += simDt * 4;
      if (a.life <= 0) d.anomalies.splice(i, 1);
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
        const mult = 1 + this.state.labUpgrades.scanner * 0.22;
        if (a.kind === 'crate') {
          const gain = Math.round(14 * mult);
          this.addFaithIn(d, gain, a.x, a.y);
          this.addFoodTo(d, this.terrain.factionAt(a.x, a.y), 24);
          this.addFloatingTextIn(d, a.x, a.y - 12, '+24🌾补给', '#86efac');
        } else if (a.kind === 'crystal') {
          this.addEntropyIn(d, Math.round(32 * mult), a.x, a.y);
        } else if (a.kind === 'bottle') {
          this.addFaithIn(d, Math.round(10 * mult), a.x, a.y);
          this.addEntropyIn(d, Math.round(18 * mult), a.x, a.y - 8);
          d.schism = Math.min(100, d.schism + 8);
        } else if (a.kind === 'spore_pod') {
          const pt = this.terrain.isWalkable(a.x, a.y, false, false) ? { x: a.x, y: a.y } : this.terrain.pickRandomPlayablePoint();
          this.spawnCitizenIn(d, this.terrain, 'mutant', this.terrain.factionAt(pt.x, pt.y), pt.x, pt.y);
          this.addEntropyIn(d, Math.round(24 * mult), a.x, a.y);
          this.unlockAchievement('mushroom_dish');
        } else {
          this.addEntropyIn(d, Math.round(42 * mult), a.x, a.y);
          this.spawnBurstIn(d, a.x, a.y, '#38bdf8', 16, 'spark');
        }
        if (this.state.anomaliesOpened >= 5) this.unlockAchievement('box_opener');
        return true;
      }
    }
    return false;
  }

  // ---------- Economy, Autonomous Building, Farming, Reproduction & Era Goals ----------
  private updateEconomy(d: DishSlotState, ter: DishTerrain, simDt: number, isFocused: boolean): void {
    d.passiveTick += simDt;
    if (d.passiveTick < 1.0) return;
    d.passiveTick -= 1.0;

    const smogBonus = this.hasLaw('smog_adapt');
    const ironMult = this.hasLaw('iron_arms') ? 1.3 : 1;
    const acidTaxMult = d.weather === 'acid_rain' && this.hasLaw('acid_tax') ? 1.55 : 1;
    const granaryMult = 1 + (this.state.metaUpgrades.meta_granary || 0) * 0.15;
    const seasonFoodMult =
      d.floodTimer > 0
        ? 0.1
        : d.season === 'spring'
          ? 1.15
          : d.season === 'autumn'
            ? 1.05
            : d.season === 'summer' && d.temperature >= 34
              ? 0.65
              : d.season === 'winter'
                ? this.hasLaw('ice_sculpture')
                  ? 0.42
                  : 0.15
                : 0.9;
    const auroraFoodMult = d.weather === 'aurora' && this.hasLaw('aurora_worship') ? 1.55 : 1;
    const glacierFoodMult = d.mapId === 'glacier_shatter' ? 0.68 : 1;

    let faithRate = 0.22;
    let entropyRate = 0.28;

    for (const b of d.buildings) {
      if (b.type === 'hut') faithRate += 0.12;
      else if (b.type === 'farm') {
        const yieldFood = 0.68 * granaryMult * seasonFoodMult * auroraFoodMult * glacierFoodMult;
        this.addFoodTo(d, b.faction, yieldFood);
        entropyRate += 0.12;
      } else if (b.type === 'watchtower') {
        entropyRate += 0.22;
        // Watchtower shoots defensive arrows at nearby enemy invaders!
        const invader = d.citizens.find(
          (c) => c.faction !== b.faction && Math.hypot(c.x - b.x, c.y - b.y) < 26 && (d.activeWar || c.state === 'fight'),
        );
        if (invader) {
          invader.hp -= 24;
          this.spawnBurstIn(d, invader.x, invader.y, '#fde047', 4, 'spark');
          if (invader.hp <= 0) this.killCitizenIn(d, invader, 'war');
        }
      } else if (b.type === 'bonfire') faithRate += 0.18;
      else if (b.type === 'refinery') {
        faithRate += 0.48 * ironMult * acidTaxMult;
        entropyRate += d.mapId === 'volcanic_rift' ? 0.98 : 0.78;
        d.smogLevel = Math.min(1, d.smogLevel + 0.008);
        this.spawnBurstIn(d, b.x + 2, b.y - 5, 'rgba(203,213,225,0.6)', 1, 'smoke');
      } else if (b.type === 'totem') {
        faithRate += this.hasLaw('hollow_landmark') ? 0.88 : 0.46;
        entropyRate += 1.02;
      } else if (b.type === 'ppt_tower') {
        faithRate += 0.88;
        entropyRate += 1.08;
      } else if (b.type === 'furnace') {
        faithRate += 0.6;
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
      } else if (b.type === 'tomb') {
        faithRate += 0.22;
        entropyRate += 0.3;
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

    const legendAura = 1 + (this.state.metaUpgrades.meta_legend || 0) * 0.25;
    let prayingCount = 0;

    for (const c of d.citizens) {
      counts[c.mutation] += 1;
      const heroBoost = c.legendName ? 1.6 * legendAura : 1;
      if (c.state === 'pray') prayingCount += 1;

      if (c.mutation === 'primitive') faithRate += 0.05 * heroBoost;
      else if (c.mutation === 'oil_worker') {
        faithRate += 0.14 * ironMult * (smogBonus ? 1.45 : 1) * heroBoost;
        entropyRate += 0.24 * heroBoost;
      } else if (c.mutation === 'ghost') {
        faithRate += 0.19 * heroBoost;
        entropyRate += 0.33 * heroBoost;
      } else if (c.mutation === 'arc') {
        faithRate += 0.21 * heroBoost;
        entropyRate += 0.42 * heroBoost;
      } else if (c.mutation === 'mutant') {
        faithRate += 0.14 * heroBoost;
        entropyRate += (d.mapId === 'fungal_network' ? 0.62 : 0.48) * heroBoost;
      } else if (c.mutation === 'frostborn') {
        faithRate += (d.mapId === 'glacier_shatter' ? 0.24 : 0.17) * heroBoost;
        entropyRate += (d.mapId === 'glacier_shatter' ? 0.52 : 0.35) * heroBoost;
      } else if (c.mutation === 'cyborg') {
        faithRate += 0.32 * heroBoost;
        entropyRate += 0.85 * heroBoost;
      } else if (c.mutation === 'zealot') {
        faithRate += 0.16 * heroBoost;
        entropyRate += 0.55 * heroBoost;
      }
    }
    faithRate += prayingCount * 0.12;

    // Famine detection & natural population reproduction / autonomous building trigger!
    let anyStarving = false;
    for (const fac of ter.activeFactions) {
      if (!d.factionAlive[fac]) continue;
      const pop = d.citizens.filter((c) => c.faction === fac).length;
      if (pop === 0) {
        d.factionAlive[fac] = false;
        pushChronicleEntry(d, `☠ ${getFactionName(d.mapId, fac)}在灾劫中彻底绝嗣灭族！`, 'danger');
        continue;
      }
      if (d.factionFood[fac] <= 2) anyStarving = true;

      // Well-fed factions reproduce automatically!
      const facHuts = d.buildings.filter((b) => b.faction === fac && (b.type === 'hut' || b.type === 'bonfire')).length;
      const reproChance = d.season === 'spring' ? 0.24 : 0.14;
      if (d.factionFood[fac] >= 28 && facHuts >= 1 && d.citizens.length < this.maxCitizensCap() && Math.random() < reproChance) {
        d.factionFood[fac] -= 10;
        const pt = ter.pickPointInFaction(fac);
        const role: CitizenRole = Math.random() < 0.34 ? 'farmer' : Math.random() < 0.6 ? 'builder' : Math.random() < 0.8 ? 'soldier' : 'villager';
        this.spawnCitizenIn(d, ter, 'primitive', fac, pt.x, pt.y, role);
        this.spawnBurstIn(d, pt.x, pt.y - 4, '#f472b6', 5, 'spark');
      }
    }
    if (anyStarving && !d.famineActive) {
      d.famineActive = true;
      pushChronicleEntry(d, '🌾 警报：部落粮仓见底爆发饥荒！快投放【甘霖赐粮】或开垦农田！', 'danger');
      if (isFocused) this.pushInfoToast('🌾 爆发饥荒！点【甘霖】赐粮救灾，否则小人会饿死或抢粮开战！', 'danger');
    } else if (!anyStarving && d.famineActive) {
      d.famineActive = false;
      this.recordDisasterSurvived(d);
      pushChronicleEntry(d, '🌾 粮仓重新充盈，大饥荒危机渡过！', 'good');
    }

    let faithBonus = 0;
    if (this.hasLaw('day_night_shift')) faithBonus += 0.32;
    if (d.overdriveTimer > 0) faithBonus += 0.38;
    if (d.pieTimer > 0) faithBonus += 0.26;
    if (this.hasLaw('dish_resonance')) faithBonus += Math.min(0.4, this.state.activeLaws.length * 0.06);
    if (this.hasLaw('thermal_power') && counts.frostborn > 0 && counts.oil_worker > 0) faithBonus += 0.45;
    if (this.hasLaw('rumor_economy') && (d.schism > 40 || d.activeWar)) faithBonus += Math.min(0.45, d.schism / 200);
    if (this.hasLaw('ice_sculpture') && (d.season === 'winter' || d.temperature <= 5)) faithBonus += 0.45;
    if (d.season === 'autumn') faithBonus += 0.2;
    if (d.mapId === 'glacier_shatter') faithBonus -= 0.1;

    let penalty = 1;
    if (d.unrest > 50 || d.riotActive || d.famineActive) {
      let drop = d.unrest > 50 ? ((d.unrest - 50) / 50) * 0.35 : 0;
      if (d.riotActive) drop += 0.25;
      if (d.famineActive) drop += 0.18;
      drop = Math.min(0.65, drop);
      penalty = 1 - (this.hasLaw('puppet_council') ? drop * 0.5 : drop);
    }
    const faithMult = Math.max(0.35, Math.min(2.35, 1 + faithBonus)) * penalty;

    const distinctSpecies = Object.values(counts).filter((n) => n > 0).length;
    if (this.hasLaw('second_evolution') && distinctSpecies >= 4) entropyRate *= 1.55;
    if (this.hasLaw('strike_entropy') && (d.unrest > 55 || d.activeWar || d.riotActive)) entropyRate *= 1.48;
    if (this.hasLaw('mushroom_soup') && d.radiation >= 30) entropyRate *= 1.35;
    if (this.hasLaw('glass_echo') && d.eventsResolvedCount > 0) entropyRate *= 1 + Math.min(8, d.eventsResolvedCount) * 0.08;
    if (d.weather === 'aurora' && this.hasLaw('aurora_worship')) entropyRate *= 1.55;
    if (d.bridgeBuilt || this.isSeaFrozenIn(d)) entropyRate *= 1.28;
    if (this.hasLaw('strait_rivalry')) entropyRate *= 1.25;
    if (this.hasLaw('beyond_glass')) entropyRate *= 1.35;
    if (d.mapId === 'four_archipelago') entropyRate *= 1.18;
    if (d.mapId === 'ring_atoll') entropyRate *= 1.14;
    if (d.season === 'summer') entropyRate *= 1.15;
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
    if (d.mapId === 'fungal_network' && counts.mutant > 0 && Math.random() < 0.1) {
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
          isInsight ? Math.max(3, Math.round(finalEntropy * 0.85)) : Math.max(2, Math.round(finalFaith * 0.45)),
          isInsight ? 'insight' : 'faith',
        );
      }
    }

    // Evaluate Short-Term Era Goals!
    const doneGoals = evaluateEraGoals(d, this.state.dishes.length, this.state.stats.combosTriggered + this.state.stats.crossDishTransfers);
    for (const g of doneGoals) {
      this.addFaithIn(d, g.rewardFaith, WORLD_HALF, WORLD_HALF);
      if (g.rewardEntropy > 0) this.addEntropyIn(d, g.rewardEntropy, WORLD_HALF, WORLD_HALF - 10);
      this.state.labPoints += 2;
      this.saveMeta();
      pushChronicleEntry(d, `🎯 阶段目标达成【${g.label}】：+${g.rewardFaith}★ +${g.rewardEntropy}◈ +2🧪！`, 'good');
      if (isFocused) {
        this.pushInfoToast(`🎯 阶段目标完成：${g.label}（+${g.rewardFaith}★ +2🧪）`, 'good');
        this.sfx.playEraUp();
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

    // Boats: trade boats in peace, war landing boats during war!
    d.boatSpawnTick += 1;
    const mapCfg = MAP_BY_ID[d.mapId];
    let interval = d.activeWar ? 5 : d.schism > 45 || counts.zealot > 0 ? 7 : 11;
    if (this.hasLaw('smuggler_ferry') || d.mapId === 'four_archipelago') interval = Math.max(4, interval - 2);
    if (d.boatSpawnTick >= interval && mapCfg.hasWater && d.boats.length < 5 && !this.isSeaFrozenIn(d)) {
      d.boatSpawnTick = 0;
      this.launchCrossFactionMovement(d, ter, Boolean(d.activeWar));
    }
  }

  private launchCrossFactionMovement(d: DishSlotState, ter: DishTerrain, isWarBoat: boolean): void {
    const living = ter.activeFactions.filter((f) => d.factionAlive[f]);
    if (living.length < 2) return;
    let from = living[Math.floor(Math.random() * living.length)];
    let to = living.find((f) => f !== from)!;
    if (d.activeWar && d.factionAlive[d.activeWar.attacker] && d.factionAlive[d.activeWar.defender]) {
      from = Math.random() < 0.65 ? d.activeWar.attacker : d.activeWar.defender;
      to = from === d.activeWar.attacker ? d.activeWar.defender : d.activeWar.attacker;
    }

    if (!MAP_BY_ID[d.mapId].hasWater || this.isSeaFrozenIn(d)) {
      const c = d.citizens.find((it) => it.faction === from && !it.heldByGod);
      if (c) {
        const dst = ter.factionCenters[to];
        c.targetX = dst.x + (Math.random() - 0.5) * 10;
        c.targetY = dst.y + (Math.random() - 0.5) * 10;
        if (isWarBoat) {
          c.role = 'soldier';
          c.state = 'fight';
          c.carry = 'spear';
        } else {
          c.role = 'trader';
          c.state = 'trade';
          c.carry = 'crate';
        }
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
      speed: (isWarBoat ? 0.28 : 0.22) + Math.random() * 0.08,
      cargo: 1,
      kind: isWarBoat ? 'war' : 'trade',
      state: 'outbound',
    });
  }

  private checkSpeciesAchievements(d: DishSlotState): void {
    const distinct = new Set(d.citizens.map((c) => c.mutation)).size;
    if (distinct >= 4) this.unlockAchievement('eco_soup');
    if (distinct >= 6) this.unlockAchievement('full_taxonomy');
  }

  // ---------- Rich Autonomous Multi-Behavior Citizen AI ----------
  private updateCitizens(d: DishSlotState, ter: DishTerrain, simDt: number): void {
    const frozen = this.isSeaFrozenIn(d);
    const canRoamCross = !MAP_BY_ID[d.mapId].hasWater || d.bridgeBuilt || frozen || d.mapId === 'fungal_network';
    const immuneLv = this.state.metaUpgrades.meta_immunity || 0;
    const legendLv = this.state.metaUpgrades.meta_legend || 0;
    const fatigueRate =
      (this.hasLaw('day_night_shift') ? 2.4 : 0.45) *
      (d.overdriveTimer > 0 ? 1.8 : 1) *
      (d.chillTimer > 0 || d.weather === 'aurora' ? 0.2 : 1) *
      (this.hasLaw('mushroom_soup') && d.radiation >= 30 ? 0.55 : 1);

    for (let i = d.citizens.length - 1; i >= 0; i--) {
      const c = d.citizens[i];
      if (c.heldByGod) continue;
      if (c.attackCooldown > 0) c.attackCooldown = Math.max(0, c.attackCooldown - simDt);

      const isBiological = c.mutation !== 'ghost' && c.mutation !== 'cyborg';

      // 1. Hunger & Eating from Faction Granary (True Famine Stakes!)
      if (isBiological) {
        const hungerMult =
          (c.mutation === 'mutant' ? 0.5 : 1) *
          (d.overdriveTimer > 0 ? 1.45 : 1) *
          (d.season === 'winter' ? 1.25 : 1) *
          (this.hasLaw('mushroom_soup') && d.radiation >= 30 ? 0.65 : 1);
        c.hunger += 3.85 * hungerMult * simDt;
        if (c.hunger >= 44 && d.factionFood[c.faction] >= 1) {
          d.factionFood[c.faction] = Math.max(0, d.factionFood[c.faction] - 1.8);
          c.hunger = 0;
          c.hp = Math.min(c.maxHp, c.hp + 8);
        }
        if (c.hunger >= 100) {
          this.killCitizenIn(d, c, 'famine');
          continue;
        }
      }

      // 2. Contact-Contagious Plague!
      if (c.infected > 0) {
        c.infected += simDt * 5.2;
        const dmgRate = Math.max(1.8, 5.2 * (1 - immuneLv * 0.18)) * (c.mutation === 'mutant' ? 0.5 : 1);
        c.hp -= dmgRate * simDt;
        if (Math.random() < simDt * 1.4) {
          this.spawnBurstIn(d, c.x, c.y - 3, '#a3e635', 1, 'smoke');
          // Spread contagion to nearby healthy living citizens!
          for (const other of d.citizens) {
            if (
              other !== c &&
              other.infected === 0 &&
              !other.immune &&
              other.mutation !== 'ghost' &&
              other.mutation !== 'cyborg' &&
              Math.hypot(other.x - c.x, other.y - c.y) < 9.5
            ) {
              if (Math.random() < (d.mapId === 'fungal_network' ? 0.42 : 0.28)) {
                other.infected = 10;
                d.plagueActive = true;
              }
            }
          }
        }
        // Chance to naturally recover with permanent immunity!
        if (c.infected >= 70 && Math.random() < simDt * (0.16 + immuneLv * 0.12)) {
          c.infected = 0;
          c.immune = true;
          this.addFloatingTextIn(d, c.x, c.y - 8, '产生抗体!', '#a3e635');
          this.maybePromoteLegend(d, c);
        }
        if (c.hp <= 0) {
          this.killCitizenIn(d, c, 'plague');
          continue;
        }
      }

      // 3. Extreme Frostbite or Fire Burn!
      if (isBiological && d.temperature <= -12 && c.mutation !== 'frostborn') {
        const nearHeat = d.buildings.some((b) => (b.type === 'bonfire' || b.type === 'furnace') && Math.hypot(b.x - c.x, b.y - c.y) < 18);
        if (!nearHeat) {
          c.hp -= 3.8 * simDt;
          if (c.hp <= 0) {
            this.killCitizenIn(d, c, 'frost');
            continue;
          }
        }
      }
      const nearestFire = d.fires.find((f) => Math.hypot(f.x - c.x, f.y - c.y) < 12);
      if (nearestFire) {
        if (Math.hypot(nearestFire.x - c.x, nearestFire.y - c.y) < 5.5 && c.mutation !== 'ghost') {
          c.hp -= 14 * simDt;
          if (c.hp <= 0) {
            this.killCitizenIn(d, c, 'fire');
            continue;
          }
        }
        // Flee away from fire!
        const ang = Math.atan2(c.y - nearestFire.y, c.x - nearestFire.x);
        const fx = c.x + Math.cos(ang) * 18;
        const fy = c.y + Math.sin(ang) * 18;
        if (ter.isWalkable(fx, fy, d.bridgeBuilt, frozen)) {
          c.targetX = fx;
          c.targetY = fy;
          c.state = 'flee';
          c.timer = 0;
        }
      }

      // 4. Fatigue check (kept softer now that real disasters drive stakes!)
      if (isBiological) {
        const smogPenalty = this.hasLaw('smog_adapt') ? 0 : d.smogLevel * 1.1;
        c.fatigue += (fatigueRate + smogPenalty) * simDt;
        if (c.fatigue >= 100) {
          this.killCitizenIn(d, c, 'fatigue');
          continue;
        }
      }

      // 5. Real Melee Combat when hostile citizens meet!
      const isHostile = (other: Citizen): boolean => {
        if (other.faction === c.faction) return false;
        if (d.activeWar && ((d.activeWar.attacker === c.faction && d.activeWar.defender === other.faction) || (d.activeWar.defender === c.faction && d.activeWar.attacker === other.faction))) {
          return true;
        }
        return (c.role === 'soldier' || c.mutation === 'zealot') && d.schism >= 50;
      };

      if (c.attackCooldown <= 0) {
        const foe = d.citizens.find((o) => o !== c && !o.heldByGod && isHostile(o) && Math.hypot(o.x - c.x, o.y - c.y) < 8);
        if (foe) {
          c.state = 'fight';
          c.carry = 'spear';
          c.attackCooldown = 0.9;
          const baseDmg =
            (c.role === 'soldier' ? 26 : 14) *
            (c.mutation === 'cyborg' ? 1.5 : c.mutation === 'zealot' ? 1.25 : 1) *
            (this.hasLaw('iron_arms') ? 1.25 : 1) *
            (c.legendName ? 1.7 + legendLv * 0.25 : 1);
          foe.hp -= baseDmg;
          this.spawnBurstIn(d, (c.x + foe.x) * 0.5, (c.y + foe.y) * 0.5, '#fde047', 4, 'spark');
          if (foe.hp <= 0) {
            c.kills += 1;
            if (d.activeWar) {
              if (c.faction === d.activeWar.attacker) d.activeWar.killsA += 1;
              else d.activeWar.killsB += 1;
            }
            this.spawnOrbIn(d, foe.x, foe.y - 3, this.hasLaw('strait_rivalry') ? 14 : 9, 'insight');
            this.killCitizenIn(d, foe, 'war');
            this.maybePromoteLegend(d, c);
            // Refresh index safely if foe came before i
            i = Math.min(i, d.citizens.length - 1);
          }
          continue;
        }
      }

      // 6. Rioters smash own industrial/totem buildings; Soldiers burn enemy buildings!
      if (c.state === 'riot' && c.attackCooldown <= 0) {
        const ownBld = d.buildings.find(
          (b) => b.faction === c.faction && (b.type === 'refinery' || b.type === 'totem' || b.type === 'ppt_tower') && Math.hypot(b.x - c.x, b.y - c.y) < 9,
        );
        if (ownBld) {
          c.attackCooldown = 1.6;
          ownBld.hp -= 22;
          this.spawnBurstIn(d, ownBld.x, ownBld.y, '#fb7185', 5, 'spark');
          if (Math.random() < 0.22) this.spawnFireAt(d, ownBld.x, ownBld.y);
          if (ownBld.hp <= 0) {
            d.buildings = d.buildings.filter((b) => b.id !== ownBld.id);
            this.state.stats.buildingsLost += 1;
            this.addFloatingTextIn(d, ownBld.x, ownBld.y - 6, '怒民砸毁建筑!', '#fb7185');
          }
        }
      } else if (c.state === 'fight' && d.activeWar && c.attackCooldown <= 0) {
        const enemyBld = d.buildings.find(
          (b) => b.faction !== c.faction && b.type !== 'bridge_post' && b.type !== 'tomb' && Math.hypot(b.x - c.x, b.y - c.y) < 9,
        );
        if (enemyBld) {
          c.attackCooldown = 1.5;
          enemyBld.hp -= 28;
          this.spawnBurstIn(d, enemyBld.x, enemyBld.y, '#f97316', 5, 'spark');
          if (c.carry === 'torch' && Math.random() < 0.35) this.spawnFireAt(d, enemyBld.x, enemyBld.y);
          if (enemyBld.hp <= 0) {
            d.buildings = d.buildings.filter((b) => b.id !== enemyBld.id);
            this.state.stats.buildingsLost += 1;
            this.addFoodTo(d, c.faction, 10);
            this.addFloatingTextIn(d, enemyBld.x, enemyBld.y - 6, '劫掠焚毁!', '#f97316');
          }
        }
      }

      // 7. Timer & Arrival Decision Tree (Real Visible Daily Life!)
      if (c.timer > 0) {
        c.timer -= simDt;
        continue;
      }

      const dx = c.targetX - c.x;
      const dy = c.targetY - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 2.0) {
        this.assignNextCitizenBehavior(d, ter, c, canRoamCross, frozen);
      } else {
        const starveSlow = c.hunger >= 75 ? 0.55 : 1;
        const winterSlow = d.season === 'winter' && c.mutation !== 'frostborn' ? 0.85 : 1;
        const speedBoost = c.state === 'flee' || c.state === 'fight' ? 1.25 : 1;
        const spdMult =
          (d.overdriveTimer > 0 ? 1.5 : 1) *
          (c.mutation === 'arc' || c.mutation === 'cyborg' ? 1.28 : 1) *
          winterSlow *
          starveSlow *
          speedBoost;
        const step = c.speed * spdMult * simDt;
        const nx = c.x + (dx / dist) * step;
        const ny = c.y + (dy / dist) * step;
        if (ter.isWalkable(nx, ny, d.bridgeBuilt, frozen) || c.mutation === 'ghost') {
          c.x = nx;
          c.y = ny;
          c.stepPhase += simDt * 10;
          if (c.mutation === 'ghost') c.state = 'float';
        } else {
          c.targetX = c.x;
          c.targetY = c.y;
          c.timer = 0.3;
        }
      }
    }
  }

  private assignNextCitizenBehavior(
    d: DishSlotState,
    ter: DishTerrain,
    c: Citizen,
    canRoamCross: boolean,
    frozen: boolean,
  ): void {
    // Complete previous task reward on arrival!
    if (c.state === 'forage') {
      const forageYield = d.floodTimer > 0 ? 0.3 : d.season === 'winter' ? 0.45 : 1.45;
      this.addFoodTo(d, c.faction, forageYield);
      c.workDone += 1;
      this.maybePromoteLegend(d, c);
    } else if (c.state === 'build' && d.factionFood[c.faction] >= 22 && d.buildings.length < MAX_BUILDINGS) {
      const facFarms = d.buildings.filter((b) => b.faction === c.faction && b.type === 'farm').length;
      const facHuts = d.buildings.filter((b) => b.faction === c.faction && b.type === 'hut').length;
      const facTowers = d.buildings.filter((b) => b.faction === c.faction && b.type === 'watchtower').length;
      const crowded = d.buildings.some((b) => Math.hypot(b.x - c.x, b.y - c.y) < 10);
      if (!crowded && ter.isWalkable(c.x, c.y, false, false)) {
        if (facFarms < 2 || d.factionFood[c.faction] < 38) {
          this.spawnBuildingIn(d, 'farm', c.faction, c.x, c.y);
          d.factionFood[c.faction] -= 8;
          c.workDone += 2;
        } else if (facTowers < 1 && (d.era >= 1 || d.schism >= 35 || d.activeWar)) {
          this.spawnBuildingIn(d, 'watchtower', c.faction, c.x, c.y);
          d.factionFood[c.faction] -= 10;
          c.workDone += 2;
        } else if (facHuts < 4) {
          this.spawnBuildingIn(d, 'hut', c.faction, c.x, c.y);
          d.factionFood[c.faction] -= 10;
          c.workDone += 2;
        }
        this.maybePromoteLegend(d, c);
      }
    } else if (c.state === 'trade') {
      this.addFoodTo(d, c.faction, 5);
      this.addFaithIn(d, 2, c.x, c.y, true);
      this.addEntropyIn(d, 5, c.x, c.y);
    }

    // Check high-priority behavioral instincts:
    // A. Riot mode
    if (c.role === 'rebel' && d.riotActive) {
      const target = d.buildings.find((b) => b.faction === c.faction && (b.type === 'refinery' || b.type === 'totem' || b.type === 'ppt_tower'));
      if (target) {
        c.state = 'riot';
        c.carry = Math.random() < 0.5 ? 'sign' : 'torch';
        c.targetX = target.x + (Math.random() - 0.5) * 6;
        c.targetY = target.y + (Math.random() - 0.5) * 6;
        c.timer = 0.4;
        return;
      }
    }

    // B. Active War marching!
    if (d.activeWar && (c.faction === d.activeWar.attacker || c.faction === d.activeWar.defender) && (c.role === 'soldier' || c.mutation === 'zealot' || Math.random() < 0.4)) {
      const enemyFac = c.faction === d.activeWar.attacker ? d.activeWar.defender : d.activeWar.attacker;
      c.role = 'soldier';
      c.state = 'fight';
      c.carry = Math.random() < 0.25 ? 'torch' : 'spear';
      const enemyUnit = d.citizens.find((o) => o.faction === enemyFac && !o.heldByGod);
      if (enemyUnit && canRoamCross) {
        c.targetX = enemyUnit.x;
        c.targetY = enemyUnit.y;
        c.timer = 0.25;
        return;
      }
      const enemyCenter = ter.factionCenters[enemyFac];
      if (canRoamCross && enemyCenter) {
        c.targetX = enemyCenter.x + (Math.random() - 0.5) * 14;
        c.targetY = enemyCenter.y + (Math.random() - 0.5) * 14;
        c.timer = 0.3;
        return;
      }
      // On water map without bridge, rally at home dock!
      const dock = ter.factionDocks[c.faction];
      c.targetX = dock.x + (Math.random() - 0.5) * 6;
      c.targetY = dock.y + (Math.random() - 0.5) * 6;
      c.timer = 0.7;
      return;
    }

    // C. Cold warming by bonfire/furnace!
    if (d.temperature <= 4 && c.mutation !== 'frostborn' && Math.random() < 0.45) {
      const heat = d.buildings.find((b) => (b.type === 'bonfire' || b.type === 'furnace') && b.faction === c.faction) ?? d.buildings.find((b) => b.type === 'bonfire');
      if (heat) {
        c.state = 'warm';
        c.carry = 'none';
        c.targetX = heat.x + (Math.random() - 0.5) * 10;
        c.targetY = heat.y + (Math.random() - 0.5) * 10;
        c.timer = 1.6;
        return;
      }
    }

    // D. Foraging & Farming (priority when food is low or farmer role!)
    const lowFood = d.factionFood[c.faction] < 45;
    if (c.role === 'farmer' || lowFood || Math.random() < 0.32) {
      const farm = d.buildings.find((b) => b.faction === c.faction && b.type === 'farm');
      c.state = 'forage';
      c.carry = 'grain';
      if (farm) {
        c.targetX = farm.x + (Math.random() - 0.5) * 9;
        c.targetY = farm.y + (Math.random() - 0.5) * 9;
      } else {
        const pt = ter.pickPointInFaction(c.faction);
        c.targetX = pt.x;
        c.targetY = pt.y;
      }
      c.timer = 0.9 + Math.random() * 0.8;
      return;
    }

    // E. Autonomous Building!
    if ((c.role === 'builder' || Math.random() < 0.18) && d.factionFood[c.faction] >= 26) {
      const pt = ter.pickPointInFaction(c.faction);
      c.state = 'build';
      c.carry = 'wood';
      c.targetX = pt.x;
      c.targetY = pt.y;
      c.timer = 0.9;
      return;
    }

    // F. Praying at Totem / Monolith
    const shrine = d.buildings.find((b) => (b.type === 'totem' || b.type === 'monolith') && b.faction === c.faction) ?? d.buildings.find((b) => b.type === 'totem');
    if (shrine && (c.mutation === 'zealot' || Math.random() < 0.24)) {
      c.state = 'pray';
      c.carry = 'none';
      c.targetX = shrine.x + (Math.random() - 0.5) * 10;
      c.targetY = shrine.y + (Math.random() - 0.5) * 10;
      c.timer = 1.8;
      return;
    }

    // G. Peacetime cross-faction Trade!
    const otherFac = ter.activeFactions.find((f) => f !== c.faction && d.factionAlive[f]);
    if (canRoamCross && otherFac && !d.activeWar && Math.random() < 0.18) {
      const pt = ter.pickPointInFaction(otherFac);
      c.state = 'trade';
      c.carry = 'crate';
      c.targetX = pt.x;
      c.targetY = pt.y;
      c.timer = 0.7;
      return;
    }

    // H. Patrol / Roam within home region
    c.state = 'walk';
    c.carry = c.role === 'soldier' ? 'spear' : 'none';
    const ang = Math.random() * Math.PI * 2;
    const r = 7 + Math.random() * 14;
    const nx = c.x + Math.cos(ang) * r;
    const ny = c.y + Math.sin(ang) * r;
    if (ter.isWalkable(nx, ny, d.bridgeBuilt, frozen)) {
      c.targetX = nx;
      c.targetY = ny;
    }
    c.timer = 0.5 + Math.random() * 1.1;
  }

  private maybePromoteLegend(d: DishSlotState, c: Citizen): void {
    if (c.legendName) return;
    const existingLegends = d.citizens.filter((x) => Boolean(x.legendName)).length;
    if (existingLegends >= 3) return;
    const discount = (this.state.metaUpgrades.meta_legend || 0) >= 2 ? 1 : 0;
    const qualified =
      c.kills >= Math.max(1, 2 - discount) ||
      c.workDone >= Math.max(3, 6 - discount * 2) ||
      (c.immune && d.timeSec - c.bornAt >= 28) ||
      d.timeSec - c.bornAt >= Math.max(55, 85 - discount * 15);
    if (!qualified) return;

    const id = rollLegendIdentity(c.role, c.kills, c.immune);
    c.legendName = id.name;
    c.legendTitle = id.title;
    c.maxHp = 180;
    c.hp = 180;
    const fName = getFactionName(d.mapId, c.faction);
    pushChronicleEntry(d, `👑 传奇诞生！${fName}涌现【${id.title}·${id.name}】（${id.deed}）！`, 'good');
    this.addFloatingTextIn(d, c.x, c.y - 12, `👑${id.title}·${id.name}`, '#fde047');
    this.spawnBurstIn(d, c.x, c.y, '#fde047', 14, 'spark');
    this.addSpeechBubbleIn(d, c.x, c.y - 9, pickContextLine('legend'));

    this.state.hallOfFame.unshift({
      name: id.name,
      title: id.title,
      factionName: fName,
      mapName: MAP_BY_ID[d.mapId].shortName,
      year: d.year,
      deed: id.deed,
    });
    if (this.state.hallOfFame.length > 8) this.state.hallOfFame.pop();
    this.saveMeta();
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
        if (b.kind === 'war') {
          // Disembark real raiding soldiers on enemy beach!
          for (let s = 0; s < 2; s++) {
            const soldier = this.spawnCitizenIn(d, ter, 'primitive', b.from, b.x + (s - 0.5) * 4, b.y, 'soldier');
            if (soldier) {
              soldier.state = 'fight';
              soldier.carry = s === 0 ? 'spear' : 'torch';
              const dst = ter.factionCenters[b.to];
              soldier.targetX = dst.x;
              soldier.targetY = dst.y;
            }
          }
          this.spawnBurstIn(d, b.x, b.y, '#f97316', 8, 'spark');
        } else {
          this.addFoodTo(d, b.from, 7);
          this.addFoodTo(d, b.to, 7);
          if (this.hasLaw('smuggler_ferry')) this.spawnOrbIn(d, b.x + 3, b.y - 2, 5, 'faith');
          this.spawnBurstIn(d, b.x, b.y, '#fde047', 6, 'spark');
        }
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
        { bit: 1, entropy: 150 },
        { bit: 2, entropy: 860 },
        { bit: 4, entropy: 2900 },
        { bit: 8, entropy: 4900 },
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
      d.eraGoals = createEraGoals(nextEra);
      this.state.stats.eraCleared += 1;
      this.state.labPoints += 4;
      this.unlockEraDroppers(nextEra);
      this.saveMeta();

      if (nextEra === 1 && this.state.dishes.length === 1) {
        this.pushInfoToast('🎉 晋级城邦工业期！+4🧪 且解锁【2号培养皿】免费额度！', 'good');
      } else if (nextEra === 2 && this.state.dishes.length < 3) {
        this.pushInfoToast('🎉 晋级赛博奇观期！+4🧪 且解锁【3号培养皿】免费额度！', 'good');
      }

      if (isFocused) {
        this.sfx.playEraUp();
        this.triggerShake(0.25, 4, '#38bdf8');
      }
      pushChronicleEntry(d, `跨入【${ERAS[nextEra].name}】：${ERAS[nextEra].subtitle}`, 'good');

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
    for (let i = 0; i < trim && d.citizens.length > 2; i++) this.killCitizenIn(d, d.citizens[0], 'frost');
    this.addFoodTo(d, 'all', -16);
    pushChronicleEntry(d, `大过滤器寒潮带走 ${trim} 名居民并冻损存粮！`, 'danger');
    if (isFocused) {
      this.triggerShake(0.32, 6, '#38bdf8');
      this.sfx.playAlarm();
      this.pushInfoToast('大过滤器寒潮降临！速补甘霖或催熟液冲破纪元', 'warn');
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
      this.state.dockPage = 0;
      this.state.selectedDropper = 'eraser';
    }

    const f0 = ter.activeFactions[0] ?? 'alpha';
    const f1 = ter.activeFactions[1] ?? 'beta';
    this.spawnBuildingIn(d, 'turret', f0, ter.factionCenters[f0].x + 3, ter.factionCenters[f0].y - 5);
    this.spawnBuildingIn(d, 'turret', f1, ter.factionCenters[f1].x - 3, ter.factionCenters[f1].y - 5);

    this.spawnRebelUfo(d, 'lock2x');
    this.spawnRebelUfo(d, 'tilt_dropper');
    this.spawnRebelUfo(d, 'attacker');

    pushChronicleEntry(d, '🚨 破壁终局：样本识破玻璃！已切【橡皮擦】，划掉红飞碟与炮台即可获胜！', 'danger');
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
    const d = this.activeDish();
    const earnedPts = calculateRunLabPoints(d, ending);
    this.state.labPoints += earnedPts;
    this.state.lastRunLabPointsEarned = earnedPts;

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
    this.state.labPoints += cfg.isChallenge ? 5 : 2;
    this.state.toasts.push({
      id: this.nextId('toast'),
      text: cfg.title,
      subtitle: rewardLine || `${cfg.desc} (+${cfg.isChallenge ? 5 : 2}🧪)`,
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
    this.state.toasts.push({ id: this.nextId('toast'), text, tone, createdAt: this.activeDish().timeSec, duration: 3.4 });
  }

  private spawnCitizenIn(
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
      speed: 7.4 + Math.random() * 4.0,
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
    };
    d.citizens.push(c);
    d.factionAlive[faction] = true;
    return c;
  }

  private mutateCitizenIn(d: DishSlotState, c: Citizen, to: MutationType): void {
    if (c.mutation === to) return;
    c.mutation = to;
    c.fatigue = 0;
    if (to === 'ghost' || to === 'cyborg') {
      c.hunger = 0;
      c.infected = 0;
      c.immune = true;
    }
    this.state.stats.mutations += 1;
    this.state.maxMutationLevel[to] = Math.max(this.state.maxMutationLevel[to], 1);
    const col =
      to === 'arc' ? '#fde047' : to === 'ghost' ? '#67e8f9' : to === 'mutant' ? '#c084fc' : to === 'frostborn' ? '#93c5fd' : to === 'cyborg' ? '#38bdf8' : '#fb923c';
    this.spawnBurstIn(d, c.x, c.y, col, 6, 'spark');
  }

  private killCitizenIn(d: DishSlotState, c: Citizen, cause: 'famine' | 'plague' | 'war' | 'fire' | 'frost' | 'bolt' | 'fatigue' | 'other'): void {
    const idx = d.citizens.indexOf(c);
    if (idx === -1) return;
    this.totalDeaths += 1;

    // Leave a commemorative tombstone if a Legendary Hero falls!
    if (c.legendName) {
      const tomb = this.spawnBuildingIn(d, 'tomb', c.faction, c.x, c.y);
      if (tomb) tomb.label = c.legendName;
      pushChronicleEntry(d, `🪦 传奇陨落：【${c.legendTitle}·${c.legendName}】死于${cause === 'war' ? '战阵' : cause === 'plague' ? '瘟疫' : cause === 'famine' ? '饥荒' : '灾劫'}，族人为其立碑！`, 'warn');
    }

    // Only turn into ghost if explicit ghost law/furnace OR fatigue death (so famine/plague/war genuinely threaten extinction!)
    const hasFurnace = d.buildings.some((b) => b.type === 'furnace');
    const allowGhost = this.hasLaw('ghost_tenure') || hasFurnace || (cause === 'fatigue' && this.totalDeaths >= 3);
    if (allowGhost && c.mutation !== 'ghost' && cause !== 'famine' && cause !== 'plague') {
      this.mutateCitizenIn(d, c, 'ghost');
      this.unlockAchievement('no_vacation_after_death');
      return;
    }

    d.citizens.splice(idx, 1);
    const col = cause === 'plague' ? '#a3e635' : cause === 'fire' ? '#f97316' : cause === 'war' ? '#fb7185' : '#94a3b8';
    this.spawnBurstIn(d, c.x, c.y, col, 6, 'smoke');
    if (cause === 'famine') this.addFloatingTextIn(d, c.x, c.y - 6, '饿死!', '#fb923c');
    else if (cause === 'plague') this.addFloatingTextIn(d, c.x, c.y - 6, '病逝!', '#a3e635');
  }

  private spawnBuildingIn(d: DishSlotState, type: BuildingType, faction: FactionId, x: number, y: number): Building | null {
    if (d.buildings.length >= MAX_BUILDINGS) {
      const oldHutIdx = d.buildings.findIndex((b) => b.type === 'hut');
      if (oldHutIdx >= 0) d.buildings.splice(oldHutIdx, 1);
      else return null;
    }
    const maxHp = type === 'watchtower' || type === 'monolith' ? 160 : type === 'farm' ? 75 : 100;
    const b: Building = { id: this.nextId('bld'), type, faction, x, y, level: 1, hp: maxHp, maxHp, progress: 1, active: true };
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
