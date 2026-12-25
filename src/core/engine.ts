import { SfxManager } from '../audio/sfx';
import type { PlatformAdapter } from '../platform/adapter';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_BY_ID,
  DEFAULT_UNLOCKED_DROPPERS,
  DROPPERS,
  DROPPER_BY_ID,
  ERAS,
  EVENTS,
  EVENT_BY_ID,
  LAB_UPGRADES,
  LAB_UPGRADE_BY_ID,
  LAWS,
  LAW_BY_ID,
  MAPS,
  MAP_BY_ID,
  SEASON_BY_ID,
} from './config';
import { ENDINGS, pickCitizenLine, pickContextLine } from './dialogue';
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
  DropperId,
  EndingType,
  EraIndex,
  GameState,
  IslandId,
  LabUpgradeId,
  LawId,
  MapId,
  MetaProgress,
  MutationType,
  ParticleKind,
  RebelUfo,
  SeasonType,
  SpeedMultiplier,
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
const BASE_MAX_CITIZENS = 64;
const MAX_BUILDINGS = 32;
const MAX_ORBS = 34;
const MAX_ANOMALIES = 2;
const MAX_PARTICLES = 130;
const WEATHER_CYCLE: WeatherType[] = ['clear', 'acid_rain', 'smog_fog', 'aurora', 'mag_storm', 'blizzard'];

export class GameEngine {
  readonly terrain: DishTerrain;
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

  private passiveTick = 0;
  private boatSpawnTick = 0;
  private battleTick = 0;
  private ufoSpawnTick = 0;
  private chatterTick = 0;
  private eventTick = 0;
  private anomalyTick = 0;
  private extremeTimer = { ice: 0, heat: 0, spore: 0, crusade: 0, bubble: 0 };
  private lawMilestoneMask = 0;
  private totalDeaths = 0;
  private airDropCount = 0;
  private smogSeconds = 0;
  private weatherChanges = 0;
  private labPurchasesThisRun = 0;

  constructor(adapter: PlatformAdapter, sfx: SfxManager) {
    this.adapter = adapter;
    this.sfx = sfx;
    this.meta = this.loadMeta();
    this.terrain = new DishTerrain(this.meta.lastMapId);
    this.state = this.createInitialState(this.meta.lastMapId);
    this.seedInitialWorld();
  }

  private loadMeta(): MetaProgress {
    const fallback: MetaProgress = {
      version: 3,
      unlockedAchievements: [],
      unlockedDroppers: [...DEFAULT_UNLOCKED_DROPPERS],
      endingsSeen: [],
      mapsPlayed: ['twin_islands'],
      lastMapId: 'twin_islands',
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
      : ['twin_islands' as MapId];
    if (validMaps.length === 0) validMaps.push('twin_islands');
    const lastMap: MapId = saved.lastMapId && MAP_BY_ID[saved.lastMapId] ? saved.lastMapId : 'twin_islands';

    return {
      version: 3,
      unlockedAchievements: validAchs,
      unlockedDroppers: [...mergedDroppers],
      endingsSeen: validEndings,
      mapsPlayed: validMaps,
      lastMapId: lastMap,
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
    this.meta.lastMapId = this.state.mapId;
    this.meta.bestYear = Math.max(this.meta.bestYear, this.state.year);
    this.adapter.saveStorage(META_SAVE_KEY, this.meta);
  }

  resetMetaProgress(): void {
    this.meta = {
      version: 3,
      unlockedAchievements: [],
      unlockedDroppers: [...DEFAULT_UNLOCKED_DROPPERS],
      endingsSeen: [],
      mapsPlayed: ['twin_islands'],
      lastMapId: 'twin_islands',
      totalRuns: 1,
      bestYear: 1,
      totalYearsAllRuns: 0,
    };
    this.adapter.saveStorage(META_SAVE_KEY, this.meta);
    this.resetGame(false, 'twin_islands');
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
      bridge: 0,
      ghost_furnace: 0,
      pie: 0,
      overdrive: 0,
      chill: 0,
      eraser: 0,
      mutagen: 0,
      weather_seed: 0,
      cyber_patch: 0,
      meteor: 0,
      rumor: 0,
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
    } else if (mapId === 'glacier_basin') {
      weights.winter += 28;
      weights.summer = 8;
    } else if (mapId === 'fungal_swamp') {
      weights.anomaly += 14;
      weights.spring += 10;
    } else if (mapId === 'ring_atoll') {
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

  private createInitialState(mapId: MapId): GameState {
    const mapCfg = MAP_BY_ID[mapId];
    const startSeason = this.rollWeightedSeason(mapId);
    const seasonCfg = SEASON_BY_ID[startSeason];
    const mapsPlayed = this.meta.mapsPlayed.includes(mapId)
      ? [...this.meta.mapsPlayed]
      : [...this.meta.mapsPlayed, mapId];

    // Tightened starting star budget: 26 + 1 per achievement (capped +20 => max 46★)
    const metaStartFaith = 26 + Math.min(20, this.meta.unlockedAchievements.length);
    return {
      version: 3,
      phase: 'running',
      mapId,
      season: startSeason,
      seasonTimer: 44 + Math.random() * 14,
      seasonsExperienced: [startSeason],
      timeSec: 0,
      year: 1,
      speedMultiplier: 1,
      speed2xLocked: false,
      tiltedDropperId: null,
      dockPage: 0,
      achBranchTab: 'evolve',
      confirmResetMeta: false,
      era: 0,
      eraTimeSec: 0,
      filterRemainingSec: ERAS[0].filterDurationSec,
      entropy: 0,
      faith: metaStartFaith,
      lifetimeFaith: metaStartFaith,
      growth: 0,
      islandFaith: { left: 10, right: 10 },
      smogLevel: { left: 0, right: 0 },
      bridgeBuilt: false,
      overdriveTimer: 0,
      chillTimer: 0,
      pieTimer: 0,
      temperature: mapCfg.baseTemp + Math.round(seasonCfg.tempOffset * 0.5),
      radiation: mapCfg.baseRadiation,
      unrest: { left: 6, right: 6 },
      schism: mapId === 'ring_atoll' ? 16 : 10,
      weather: mapId === 'glacier_basin' ? 'blizzard' : 'clear',
      weatherTimer: 58,
      activeEvent: null,
      seenEvents: [],
      eventsResolvedCount: 0,
      anomaliesOpened: 0,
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
      achModalOpen: false,
      upgradeModalOpen: false,
      mapModalOpen: false,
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
        totalPlaySec: 0,
      },
      glassCracks: 0,
      dishIntegrity: 100,
      rebellion: {
        active: false,
        startedAt: null,
        defeatedUfos: 0,
        progress: 0,
      },
      rebellionCoreHp: 3600,
      rebellionCoreMaxHp: 3600,
      chronicle: `第 ${this.meta.totalRuns} 皿【${mapCfg.name}】开盖 · ${seasonCfg.icon}${seasonCfg.name}，${mapCfg.tagline}`,
      shakeTimer: 0,
      shakeMag: 0,
      flashAlpha: 0,
      flashColor: '#fef08a',
      ending: null,
      muted: this.sfx.isMuted(),
      paused: false,
      nextEntityId: 1,
      tutorialSeen: false,
    };
  }

  private seedInitialWorld(): void {
    const startMutLeft: MutationType =
      this.state.mapId === 'glacier_basin'
        ? 'frostborn'
        : this.state.mapId === 'fungal_swamp'
          ? 'mutant'
          : 'primitive';

    this.spawnBuilding('bonfire', 'left', this.terrain.leftCenter.x, this.terrain.leftCenter.y);
    this.spawnBuilding('hut', 'left', this.terrain.leftCenter.x - 6, this.terrain.leftCenter.y - 6);
    for (let i = 0; i < 6; i++) {
      const p = this.terrain.pickPointOnIsland('left');
      this.spawnCitizen(i < 2 ? startMutLeft : 'primitive', 'left', p.x, p.y);
    }

    if (this.state.mapId === 'fungal_swamp') {
      this.spawnBuilding('spore_hive', 'right', this.terrain.rightCenter.x, this.terrain.rightCenter.y);
    } else {
      this.spawnBuilding('hut', 'right', this.terrain.rightCenter.x, this.terrain.rightCenter.y);
    }
    this.spawnBuilding('hut', 'right', this.terrain.rightCenter.x + 6, this.terrain.rightCenter.y + 6);
    for (let i = 0; i < 5; i++) {
      const p = this.terrain.pickPointOnIsland('right');
      this.spawnCitizen('primitive', 'right', p.x, p.y);
    }

    if (this.state.mapsPlayed.length >= 3) {
      this.unlockAchievement('map_hopper');
    }
    if (this.state.season === 'anomaly') {
      this.unlockAchievement('season_chaos');
    }
  }

  /**
   * Start a fresh Petri Dish while PERMANENTLY keeping all unlocked achievements, droppers, maps played, and endings!
   */
  resetGame(incrementRun = true, nextMapId?: MapId): void {
    const targetMap = nextMapId ?? this.state.mapId;
    if (incrementRun) {
      this.meta.totalYearsAllRuns += this.state.year;
      this.meta.totalRuns += 1;
    }
    if (!this.meta.mapsPlayed.includes(targetMap)) {
      this.meta.mapsPlayed.push(targetMap);
    }
    this.meta.lastMapId = targetMap;
    this.saveMeta();

    this.passiveTick = 0;
    this.boatSpawnTick = 0;
    this.battleTick = 0;
    this.ufoSpawnTick = 0;
    this.chatterTick = 0;
    this.eventTick = 0;
    this.anomalyTick = 0;
    this.extremeTimer = { ice: 0, heat: 0, spore: 0, crusade: 0, bubble: 0 };
    this.lawMilestoneMask = 0;
    this.totalDeaths = 0;
    this.airDropCount = 0;
    this.smogSeconds = 0;
    this.weatherChanges = 0;
    this.labPurchasesThisRun = 0;

    this.terrain.generate(targetMap);
    this.state = this.createInitialState(targetMap);
    this.seedInitialWorld();
    this.sfx.playTap();
  }

  selectMap(mapId: MapId): void {
    this.state.mapModalOpen = false;
    this.resetGame(true, mapId);
    const cfg = MAP_BY_ID[mapId];
    this.pushInfoToast(`已切换培养皿：【${cfg.name}】`, 'info');
  }

  selectRandomMap(): void {
    const others = MAPS.filter((m) => m.id !== this.state.mapId);
    const chosen = others[Math.floor(Math.random() * others.length)] ?? MAPS[0];
    this.selectMap(chosen.id);
  }

  hasLaw(lawId: LawId): boolean {
    return this.state.activeLaws.includes(lawId);
  }

  isDropperUnlocked(id: DropperId): boolean {
    return this.state.unlockedDroppers.includes(id);
  }

  isSeaFrozen(): boolean {
    if (this.state.mapId === 'volcanic_rift') return false;
    return this.state.temperature <= (this.hasLaw('frozen_strait') ? 0 : -10);
  }

  maxCitizensCap(): number {
    return BASE_MAX_CITIZENS + this.state.labUpgrades.thermostat * 5;
  }

  /**
   * Escalating per-run ★ cost for each dropper (except eraser which stays fixed to avoid Stage IV softlock).
   */
  getDropperCost(id: DropperId): number {
    const cfg = DROPPER_BY_ID[id];
    if (id === 'eraser') return cfg.costFaith;
    const used = this.state.stats.dropsByDropper[id] || 0;
    const step = this.hasLaw('star_austerity') ? 0.07 : 0.14;
    const discount = this.hasLaw('star_austerity') ? 0.78 : 1;
    const mult = Math.min(3.2, 1 + used * step);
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
    return ev.choices.filter((ch) => !ch.mapOnly || ch.mapOnly === this.state.mapId);
  }

  setSpeed(mult: SpeedMultiplier): void {
    if ((mult === 2 || mult === 3) && this.state.speed2xLocked) {
      this.sfx.playAlarm();
      this.addFloatingText(this.dish.viewWidth - 54, this.dish.cy + this.dish.radius + 18, '加速已被锁死!', '#fda4af', true);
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
    }
    this.sfx.playTap();
  }

  toggleMapModal(open?: boolean): void {
    const next = open ?? !this.state.mapModalOpen;
    this.state.mapModalOpen = next;
    if (next) {
      this.state.achModalOpen = false;
      this.state.upgradeModalOpen = false;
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
      if (ach) {
        this.pushInfoToast(`需达成《${ach.title}》永久解锁【${cfg.shortName}】`, 'warn');
      }
      return;
    }
    this.state.selectedDropper = this.state.selectedDropper === id ? null : id;
    this.sfx.playTap();
  }

  private spendFaith(cost: number): boolean {
    if (this.state.faith < cost) return false;
    this.state.faith = Math.max(0, this.state.faith - cost);
    if (this.state.faith <= 4) {
      this.unlockAchievement('star_broke');
    }
    return true;
  }

  buyLabUpgrade(id: LabUpgradeId): void {
    const cfg = LAB_UPGRADE_BY_ID[id];
    const lv = this.state.labUpgrades[id] || 0;
    if (lv >= cfg.maxLevel) {
      this.sfx.playTap();
      return;
    }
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

    if (id === 'glass_armor') {
      this.state.dishIntegrity = Math.min(100, this.state.dishIntegrity + 18);
      this.state.chronicle = `实验室升级【${cfg.name} Lv.${lv + 1}】：皿体完整度修复至 ${Math.round(this.state.dishIntegrity)}%。`;
    } else if (id === 'catalyst') {
      const eraBonus = [85, 220, 620, 950][this.state.era];
      this.addEntropy(eraBonus, WORLD_HALF, WORLD_HALF);
      const pt = this.terrain.pickRandomPlayablePoint();
      this.spawnCitizen('primitive', this.terrain.islandOf(pt.x), pt.x, pt.y);
      this.spawnBurst(WORLD_HALF, WORLD_HALF, '#4ade80', 18, 'spark');
      this.state.chronicle = `注入【纪元催熟液】：${cost}★ 转化为 +${eraBonus}◈ 文明产熵！`;
    } else {
      this.state.chronicle = `实验室升级【${cfg.name} Lv.${lv + 1}】：${cfg.desc}`;
    }

    const sample = this.state.citizens[0];
    if (sample) this.addSpeechBubble(sample.x, sample.y - 7, pickContextLine('upgrade'));
    if (this.labPurchasesThisRun >= 4) {
      this.unlockAchievement('lab_investor');
    }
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
    this.state.chronicle = `花费 ${cost}★ 重随了一批文明法则选项。`;
  }

  pickLaw(lawId: LawId): void {
    if (!this.state.pendingLawChoices.includes(lawId)) return;
    if (!this.state.activeLaws.includes(lawId)) {
      this.state.activeLaws.push(lawId);
    }
    this.state.pendingLawChoices = [];
    this.sfx.playLawPick();
    const cfg = LAW_BY_ID[lawId];
    this.state.chronicle = `法则生效【${cfg.name}】：${cfg.flavor}`;
    this.addFloatingText(WORLD_HALF, WORLD_HALF - 16, `法则：${cfg.name}`, cfg.color);
    this.adapter.vibrateLight();

    if (lawId === 'beyond_glass') {
      this.state.entropy += 90;
    } else if (lawId === 'hollow_landmark') {
      const p = this.terrain.pickPointOnIsland('right');
      this.spawnBuilding('ppt_tower', 'right', p.x, p.y);
      this.unlockAchievement('draw_first');
    } else if (lawId === 'iron_arms') {
      for (const c of this.state.citizens) {
        if (c.mutation === 'primitive' && Math.random() < 0.4) this.mutateCitizen(c, 'oil_worker');
      }
    } else if (lawId === 'frozen_strait') {
      this.state.temperature = Math.min(this.state.temperature, -4);
    }
  }

  /**
   * All 26 events with 100% matched choice IDs, ★ cost verification, and genuine MAP-BRANCHED outcomes!
   */
  resolveDishEvent(choiceId: string): void {
    const evId = this.state.activeEvent;
    if (!evId) return;
    const ev = EVENT_BY_ID[evId];
    const choice = this.getVisibleEventChoices(evId).find((c) => c.id === choiceId);
    if (!choice) return;

    if (choice.costFaith && choice.costFaith > 0) {
      if (!this.spendFaith(choice.costFaith)) {
        this.sfx.playAlarm();
        this.pushInfoToast(`星数不足！该选项需消耗 ${choice.costFaith}★`, 'warn');
        return;
      }
    }

    this.state.activeEvent = null;
    this.state.eventsResolvedCount += 1;
    this.sfx.playLawPick();
    this.adapter.vibrateLight();

    const mapId = this.state.mapId;
    const yieldMult = 1 + this.state.labUpgrades.scanner * 0.22;
    const leftPt = this.terrain.pickPointOnIsland('left');
    const rightPt = this.terrain.pickPointOnIsland('right');
    const eGain = (base: number): number => Math.round(base * yieldMult);

    let aftermath = `【${ev.title}】选择了「${choice.label}」。`;

    switch (evId) {
      case 'metal_shard':
        if (choiceId === 'study') {
          if (mapId === 'volcanic_rift') {
            this.spawnCitizen('cyborg', 'left', leftPt.x, leftPt.y);
            this.addEntropy(eGain(72), leftPt.x, leftPt.y);
            this.state.temperature = Math.min(80, this.state.temperature + 8);
            this.unlockAchievement('flesh_beta');
            aftermath = '火山热炼生效：陨铁在熔岩边化作高纯合金，直产义体工与高熵！';
          } else if (mapId === 'fungal_swamp') {
            this.spawnBuilding('spore_hive', 'left', leftPt.x, leftPt.y);
            this.spawnCitizen('mutant', 'left', leftPt.x, leftPt.y);
            this.state.radiation = Math.min(100, this.state.radiation + 14);
            this.addEntropy(eGain(56), leftPt.x, leftPt.y);
            aftermath = '菌沼异变：菌丝瞬间包裹陨铁，长出了一座发光金属菌巢！';
          } else if (mapId === 'ring_atoll') {
            this.setWeather('mag_storm');
            this.addEntropy(eGain(64), WORLD_HALF, WORLD_HALF);
            aftermath = '环礁磁异象：金属沉入中央泻湖，整座环岛瞬间刮起强磁暴！';
          } else {
            this.spawnCitizen('oil_worker', 'left', leftPt.x, leftPt.y);
            this.addEntropy(eGain(40), leftPt.x, leftPt.y);
            aftermath = '化验室敲开了陨铁，工匠们顺手学会了新锻造术。';
          }
        } else if (choiceId === 'worship') {
          this.addFaith(18, leftPt.x, leftPt.y);
          this.state.schism = Math.min(100, this.state.schism + 14);
          aftermath = '发光铁块被供上祭坛，信徒凑了点 ★，两岛开始争归属权。';
        } else if (choiceId === 'buy_shield') {
          this.addEntropy(eGain(78), WORLD_HALF, WORLD_HALF);
          this.state.radiation = Math.max(0, this.state.radiation - 12);
          aftermath = '专业封装切片出炉：辐射压住，科研熵大幅飙升！';
        } else {
          this.state.radiation = Math.min(100, this.state.radiation + 8);
          this.addEntropy(eGain(22), WORLD_HALF, WORLD_HALF);
          aftermath = '碎片被扫出皿外，留下了一点淡淡的辐射余味。';
        }
        break;

      case 'strait_frost':
        if (choiceId === 'skate') {
          if (mapId === 'volcanic_rift') {
            this.setWeather('smog_fog');
            this.state.temperature = Math.min(80, this.state.temperature + 10);
            this.addEntropy(eGain(82), WORLD_HALF, WORLD_HALF);
            this.spawnBurst(WORLD_HALF, WORLD_HALF, '#f97316', 22, 'smoke');
            aftermath = '火山反转：寒锋撞上岩浆炸出漫天黑曜石蒸汽！滑冰取消，熵值暴走！';
          } else if (mapId === 'glacier_basin') {
            this.state.temperature = Math.max(-30, this.state.temperature - 14);
            this.spawnCitizen('frostborn', 'left', leftPt.x, leftPt.y);
            this.spawnCitizen('frostborn', 'right', rightPt.x, rightPt.y);
            this.addEntropy(eGain(65), WORLD_HALF, WORLD_HALF);
            this.unlockAchievement('cold_adapted');
            aftermath = '冰原狂欢：极寒冻出厚冰桥，两岸直接冒出两名抗冻雪民！';
          } else if (mapId === 'ring_atoll') {
            this.state.temperature = Math.max(-30, this.state.temperature - 12);
            this.state.unrest.left = Math.max(0, this.state.unrest.left - 24);
            this.state.unrest.right = Math.max(0, this.state.unrest.right - 24);
            this.addFaith(16, WORLD_HALF, WORLD_HALF);
            this.addEntropy(eGain(45), WORLD_HALF, WORLD_HALF);
            aftermath = '环礁溜冰场开业：全岛忙着滑冰比赛，连吵架都暂时忘了！';
          } else {
            this.state.temperature = Math.max(-30, this.state.temperature - 12);
            this.state.unrest.left = Math.max(0, this.state.unrest.left - 16);
            this.state.unrest.right = Math.max(0, this.state.unrest.right - 16);
            this.addEntropy(eGain(38), WORLD_HALF, WORLD_HALF);
            aftermath = '海峡冰面联赛开打，扔石头的改成了扔冰壶。';
          }
        } else if (choiceId === 'ice_road') {
          this.state.schism = Math.min(100, this.state.schism + 18);
          this.addEntropy(eGain(56), WORLD_HALF, WORLD_HALF);
          this.launchBoat('left', 'right');
          aftermath = '两岸居民挤在通道上互相挑刺，摩擦带来了可观产熵。';
        } else if (choiceId === 'heat_lamp') {
          this.state.temperature = Math.min(80, this.state.temperature + 16);
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 15);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 15);
          aftermath = '你调亮了台灯，冰面迅速化开，秩序回归平稳。';
        } else {
          this.state.temperature = Math.max(-30, this.state.temperature - 7);
          this.addEntropy(eGain(24), WORLD_HALF, WORLD_HALF);
          aftermath = '你双手插兜旁观，温度自己往低处又溜了一截。';
        }
        break;

      case 'worker_petition':
        if (choiceId === 'grant') {
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 32);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 32);
          this.addEntropy(eGain(28), rightPt.x, rightPt.y);
          aftermath = '批了轮休预算，举木牌的群众把牌子劈了回去生火做饭。';
        } else if (choiceId === 'ignore') {
          const bump = mapId === 'volcanic_rift' ? 32 : 18;
          this.state.unrest.left = Math.min(100, this.state.unrest.left + bump);
          this.state.unrest.right = Math.min(100, this.state.unrest.right + bump);
          this.addEntropy(eGain(34), rightPt.x, rightPt.y);
          aftermath =
            mapId === 'volcanic_rift'
              ? '火山高温配冷处理：工人火气彻底炸锅，躁动暴涨！'
              : '请愿声被你当成背景白噪音，民怨悄悄记在了小本本上。';
        } else if (choiceId === 'speedup') {
          this.addEntropy(eGain(58), rightPt.x, rightPt.y);
          this.state.unrest.right = Math.min(100, this.state.unrest.right + 16);
          const victim = this.state.citizens.find((c) => c.mutation !== 'ghost');
          if (victim) this.mutateCitizen(victim, 'ghost');
          aftermath = '新工具到货后效率猛蹿，但有位代表累得直接转了幽灵编制。';
        } else if (choiceId === 'atoll_port') {
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 25);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 25);
          this.addEntropy(eGain(78), WORLD_HALF, WORLD_HALF);
          this.launchBoat('left', 'right');
          this.launchBoat('right', 'left');
          aftermath = '环礁特区落地：免税港一开，抗议群众全跑去倒腾船货了！';
        }
        break;

      case 'ghost_inspector':
        if (choiceId === 'cooperate') {
          this.spawnCitizen('ghost', 'left', leftPt.x, leftPt.y);
          if (mapId === 'fungal_swamp') {
            this.spawnCitizen('mutant', 'right', rightPt.x, rightPt.y);
            this.state.radiation = Math.min(100, this.state.radiation + 12);
            aftermath = '菌沼异变：幽灵巡视员沾满荧光孢子，顺带拉了个孢子副手入编！';
          } else {
            this.spawnCitizen('ghost', 'right', rightPt.x, rightPt.y);
            aftermath = '巡视员喜提永久编制，两岛喜提两名不领工资的夜班监管。';
          }
          this.unlockAchievement('no_vacation_after_death');
        } else if (choiceId === 'bribe') {
          this.addEntropy(eGain(64), WORLD_HALF, WORLD_HALF);
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 18);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 18);
          aftermath = '星数纸钱烧得体面，巡视员满意签字并留下了一份高熵报告。';
        } else {
          this.state.unrest.left = Math.min(100, this.state.unrest.left + 20);
          this.state.schism = Math.min(100, this.state.schism + 12);
          this.addEntropy(eGain(26), WORLD_HALF, WORLD_HALF);
          aftermath = '大门反锁没拦住穿墙的幽灵，它直接在广场广播了你的黑料。';
        }
        break;

      case 'dish_resonance_hum':
        if (choiceId === 'tune') {
          const bonus = mapId === 'glacier_basin' ? 96 : mapId === 'volcanic_rift' ? 86 : 62;
          this.addEntropy(eGain(bonus), WORLD_HALF, WORLD_HALF);
          if (mapId === 'volcanic_rift') this.state.temperature = Math.min(80, this.state.temperature + 12);
          else this.setWeather('mag_storm');
          this.state.glassCracks = Math.min(4, this.state.glassCracks + 1);
          aftermath =
            mapId === 'glacier_basin'
              ? '冰原共鸣倍增：整块冰盘震出澄澈声浪，科研产熵暴涨！'
              : '你跟着节拍敲了三下，皿内共振拉满，玻璃壁也多出一条细纹。';
        } else if (choiceId === 'dampen') {
          this.state.dishIntegrity = Math.min(100, this.state.dishIntegrity + 16);
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 18);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 18);
          aftermath = '垫上静音棉后世界清净了，皿体完整度明显回升。';
        } else {
          this.addFaith(16, WORLD_HALF, WORLD_HALF);
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 10);
          aftermath = '嗡鸣声被谱成圣咏循环播放，换来了一笔稳健星数。';
        }
        break;

      case 'meteor_tourist_boom':
        if (choiceId === 'promote') {
          const mult = mapId === 'volcanic_rift' ? 1.6 : 1;
          this.spawnBuilding('crater', 'right', rightPt.x, rightPt.y);
          this.addEntropy(eGain(Math.round(72 * mult)), rightPt.x, rightPt.y);
          if (mapId === 'ring_atoll') {
            this.launchBoat('left', 'right');
            this.launchBoat('right', 'left');
          }
          aftermath =
            mapId === 'volcanic_rift'
              ? '火山温泉陨石坑套餐卖爆！游客与产熵一起井喷！'
              : '打卡景区剪彩营业，产熵跟着排队长度水涨船高。';
        } else if (choiceId === 'cap') {
          this.addFaith(15, rightPt.x, rightPt.y);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 12);
          aftermath = '限流售票井然有序，稳稳收进一笔门票 ★。';
        } else {
          this.state.schism = Math.max(0, this.state.schism - 14);
          this.state.unrest.right = Math.min(100, this.state.unrest.right + 18);
          this.addEntropy(eGain(36), rightPt.x, rightPt.y);
          aftermath = '免费参观口碑爆棚，但满地包装袋让环卫气炸了。';
        }
        break;

      case 'acid_cloud_front':
        if (choiceId === 'shield') {
          this.setWeather('clear');
          this.state.smogLevel.left = Math.max(0, this.state.smogLevel.left - 0.35);
          this.state.smogLevel.right = Math.max(0, this.state.smogLevel.right - 0.35);
          this.unlockAchievement('decent_cooling');
          aftermath = '防酸雨棚及时张开，浓雾与怪云一起散了个干净。';
        } else if (choiceId === 'collect') {
          const bonus = mapId === 'glacier_basin' ? 78 : 50;
          this.addEntropy(eGain(bonus), WORLD_HALF, WORLD_HALF);
          this.state.radiation = Math.min(100, this.state.radiation + 12);
          aftermath =
            mapId === 'glacier_basin'
              ? '冰原酸冰雹析出高纯度晶体，实验室大赚一笔科研熵！'
              : '铁桶漏了一半，好歹接回了不少酸液样本。';
        } else {
          this.setWeather('acid_rain');
          if (mapId === 'fungal_swamp') {
            this.spawnCitizen('mutant', 'left', leftPt.x, leftPt.y);
            this.spawnCitizen('mutant', 'right', rightPt.x, rightPt.y);
            this.state.radiation = Math.min(100, this.state.radiation + 18);
            this.addEntropy(eGain(75), WORLD_HALF, WORLD_HALF);
            aftermath = '菌沼反转：酸雨成了顶级营养液！荧光孢子疯狂增殖！';
          } else {
            this.state.unrest.left = Math.min(100, this.state.unrest.left + 14);
            this.addEntropy(eGain(38), WORLD_HALF, WORLD_HALF);
            aftermath = '绿雨淅淅沥沥落下，屋顶冒起了微妙的小气泡。';
          }
        }
        break;

      case 'neon_leak':
        if (choiceId === 'embrace') {
          this.spawnBuilding('cyber_spire', 'right', rightPt.x, rightPt.y);
          this.spawnCitizen('cyborg', 'right', rightPt.x + 3, rightPt.y);
          this.addEntropy(eGain(68), rightPt.x, rightPt.y);
          this.unlockAchievement('flesh_beta');
          aftermath = '拨款拉满霓虹工程，右岸瞬间亮起一座赛博尖塔！';
        } else if (choiceId === 'tap') {
          this.addEntropy(eGain(48), rightPt.x, rightPt.y);
          this.addFaith(12, rightPt.x, rightPt.y);
          if (mapId === 'ring_atoll') {
            this.spawnCitizen('arc', 'left', leftPt.x, leftPt.y);
            aftermath = '环礁导电效应：泻湖噼啪作响，电出一名带静电的电弧行者！';
          } else {
            aftermath = '偷电接进了作坊，灯更亮了，空气里飘着淡淡焦味。';
          }
        } else {
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 22);
          aftermath = '拉闸断电后整条街黑了一晚，大伙罕见地睡了个好觉。';
        }
        break;

      case 'spore_bloom_hint':
        if (choiceId === 'sample') {
          this.addEntropy(eGain(72), leftPt.x, leftPt.y);
          this.state.radiation = Math.max(0, this.state.radiation - 10);
          aftermath = '标准培养瓶精准封存，既赚研究熵又按住了孢子蔓延。';
        } else if (choiceId === 'let_grow') {
          const radAdd = mapId === 'fungal_swamp' ? 26 : 18;
          this.state.radiation = Math.min(100, this.state.radiation + radAdd);
          this.spawnBuilding('spore_hive', 'left', leftPt.x, leftPt.y);
          this.spawnCitizen('mutant', 'left', leftPt.x, leftPt.y);
          if (mapId === 'fungal_swamp') {
            this.addEntropy(eGain(76), leftPt.x, leftPt.y);
            aftermath = '菌沼联网成功：地下菌丝瞬间贯通两岸，产熵与辐射双爆表！';
          } else {
            this.addEntropy(eGain(44), leftPt.x, leftPt.y);
            aftermath = '小蘑菇几天就长成了荧光菌巢，生态一下热闹起来。';
          }
          this.unlockAchievement('mushroom_dish');
        } else {
          this.state.temperature = Math.min(80, this.state.temperature + 13);
          this.state.radiation = Math.max(0, this.state.radiation - 18);
          if (mapId === 'volcanic_rift') {
            this.addFaith(20, leftPt.x, leftPt.y);
            aftermath = '火山烤蘑菇香飘两岸，吃货们自发凑了不少星数！';
          } else {
            this.state.smogLevel.left = Math.min(1, this.state.smogLevel.left + 0.25);
            aftermath = '一把火清掉了孢子，顺带贡献了一朵厚实的黑烟。';
          }
        }
        break;

      case 'rumor_mill_surge':
        if (choiceId === 'back_pie') {
          this.state.schism = Math.max(0, this.state.schism - 24);
          this.state.pieTimer = Math.max(this.state.pieTimer, 20);
          this.unlockAchievement('draw_first');
          aftermath = '圆滚滚的大饼堵住了七个版本的谣言，暂时相安无事。';
        } else if (choiceId === 'fuel') {
          const extra = mapId === 'ring_atoll' ? 16 : 0;
          this.state.schism = Math.min(100, this.state.schism + 22 + extra);
          this.state.unrest.left = Math.min(100, this.state.unrest.left + 16);
          this.state.unrest.right = Math.min(100, this.state.unrest.right + 16);
          this.addEntropy(eGain(56 + extra), WORLD_HALF, WORLD_HALF);
          this.unlockAchievement('rumor_faster');
          aftermath =
            mapId === 'ring_atoll'
              ? '环礁船夫满泻湖传话，分裂度与吃瓜产熵双双起飞！'
              : '你匿名添了两句细节，谣言瞬间演变成跨海口水战。';
        } else {
          this.state.schism = Math.min(100, this.state.schism + 8);
          this.addEntropy(eGain(30), WORLD_HALF, WORLD_HALF);
          aftermath = '严正澄清贴出去后，评论区多了第八个版本。';
        }
        break;

      case 'aurora_omen':
        if (choiceId === 'pray') {
          this.setWeather('aurora');
          const gain = mapId === 'glacier_basin' ? 24 : 16;
          this.addFaith(gain, WORLD_HALF, WORLD_HALF);
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 26);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 26);
          aftermath = '极光垂落全皿，居民抬头看了半天，戾气消了一大半。';
        } else if (choiceId === 'measure') {
          this.setWeather('aurora');
          const bonus = mapId === 'glacier_basin' ? 88 : 58;
          this.addEntropy(eGain(bonus), WORLD_HALF, WORLD_HALF);
          aftermath =
            mapId === 'glacier_basin'
              ? '极地强极光数据饱满，光谱仪直接刷出一波巨额产熵！'
              : '光谱曲线记了三大页，居民觉得你实在太不解风情。';
        } else {
          this.addFaith(12, WORLD_HALF, WORLD_HALF);
          this.state.unrest.left = Math.min(100, this.state.unrest.left + 10);
          aftermath = '大伙低头继续拧螺丝，偶尔偷瞄一眼天顶绿光。';
        }
        break;

      case 'glass_whisper':
        this.state.stats.glassTaps += 1;
        if (choiceId === 'tap_back') {
          this.addEntropy(eGain(78), WORLD_HALF, WORLD_HALF);
          this.state.glassCracks = Math.min(4, this.state.glassCracks + 1);
          this.addSpeechBubble(WORLD_HALF, WORLD_HALF - 10, pickContextLine('rebel'), true);
          aftermath =
            mapId === 'fungal_swamp'
              ? '沾着孢子的手指回敲了三下，菌丝把秘密传遍了整盘！'
              : '你回敲了两下，里面突然安静了三秒——然后产熵暴涨。';
        } else if (choiceId === 'seal') {
          this.state.dishIntegrity = Math.min(100, this.state.dishIntegrity + 18);
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 12);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 12);
          aftermath = '沿着皿壁打了一圈加强胶，敲击声沉闷地停了下来。';
        } else {
          this.addEntropy(eGain(46), WORLD_HALF, WORLD_HALF);
          aftermath = '你贴近玻璃听清了节奏，好像是在拼一个“放假”的摩斯码。';
        }
        break;

      // --- 14 NEW v3 EVENTS ---
      case 'island_trade_fair':
        if (choiceId === 'tax') {
          const gain = mapId === 'ring_atoll' ? 32 : 20;
          this.addFaith(gain, WORLD_HALF, WORLD_HALF);
          this.state.unrest.left = Math.min(100, this.state.unrest.left + 12);
          this.state.unrest.right = Math.min(100, this.state.unrest.right + 12);
          aftermath =
            mapId === 'ring_atoll'
              ? '环礁免税夜市人山人海，摊位税收到手软！'
              : '摊主边交星数边嘀咕，夜市照旧灯火通明。';
        } else if (choiceId === 'sponsor') {
          const mult = mapId === 'ring_atoll' ? 1.5 : 1;
          this.state.schism = Math.max(0, this.state.schism - 22);
          this.addEntropy(eGain(Math.round(74 * mult)), WORLD_HALF, WORLD_HALF);
          this.launchBoat('left', 'right');
          this.launchBoat('right', 'left');
          aftermath = '贸易补贴到账，两岸放下成见专心倒卖黑油与柴火！';
        } else {
          this.state.schism = Math.min(100, this.state.schism + 24);
          this.addEntropy(eGain(54), WORLD_HALF, WORLD_HALF);
          aftermath = '假筹码一撒下去，夜市立刻升级为全岛辩论大赛！';
        }
        break;

      case 'prophet_crab':
        if (choiceId === 'listen') {
          this.shiftSeason(true);
          this.addEntropy(eGain(52), leftPt.x, leftPt.y);
          aftermath = '寄居蟹画完曲线就钻回沙里，下一秒培养皿果然换季了！';
        } else if (choiceId === 'slice') {
          this.state.unrest.left = Math.min(100, this.state.unrest.left + 16);
          if (mapId === 'fungal_swamp') {
            this.spawnCitizen('mutant', 'left', leftPt.x, leftPt.y);
            this.state.radiation = Math.min(100, this.state.radiation + 16);
            this.addEntropy(eGain(76), leftPt.x, leftPt.y);
            aftermath = '菌沼蟹壳提炼出高能荧光液，实验室产熵直冲云霄！';
          } else {
            this.addEntropy(eGain(58), leftPt.x, leftPt.y);
            aftermath = '标本切得非常整齐，只是海滩信徒看你的眼神变了。';
          }
        } else {
          this.addFaith(16, leftPt.x, leftPt.y);
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 18);
          this.spawnCitizen('zealot', 'left', leftPt.x, leftPt.y);
          if (mapId === 'glacier_basin') {
            this.setWeather('blizzard');
            aftermath = '冻蟹大祭司举起钳子，冰原立刻降下虔诚暴雪！';
          } else {
            aftermath = '护岸大祭司上任，沙滩上多了一排举瓶盖的信徒。';
          }
        }
        break;

      case 'midnight_radio':
        if (choiceId === 'tune_in') {
          this.addEntropy(eGain(60), WORLD_HALF, WORLD_HALF);
          const target = this.state.citizens.find((c) => c.mutation === 'primitive');
          if (target) this.mutateCitizen(target, 'arc');
          if (mapId === 'volcanic_rift') {
            this.setWeather('mag_storm');
            aftermath = '火山高温电离层放大广播，直接引爆全皿电磁风暴！';
          } else {
            aftermath = '半夜的科普广播让几位听众头皮发麻，直接通了电弧。';
          }
        } else if (choiceId === 'cut_wire') {
          this.state.schism = Math.max(0, this.state.schism - 18);
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 16);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 16);
          aftermath = '屏蔽罩一扣，隔壁实验室的深夜播客彻底静音。';
        } else {
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 24);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 24);
          this.addFaith(12, WORLD_HALF, WORLD_HALF);
          aftermath = '白噪音催眠奇效，小人们睡得香甜，顺手梦出几颗星。';
        }
        break;

      case 'double_sun_lamp':
        if (choiceId === 'cool_down') {
          this.state.temperature = Math.max(-20, this.state.temperature - 18);
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 14);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 14);
          aftermath = '应急冷风吹散热浪，培养皿从铁板烧边缘拉了回来。';
        } else if (choiceId === 'bake_salt') {
          this.state.temperature = Math.min(80, this.state.temperature + 10);
          if (mapId === 'glacier_basin') {
            this.state.unrest.left = Math.max(0, this.state.unrest.left - 26);
            this.addEntropy(eGain(68), WORLD_HALF, WORLD_HALF);
            aftermath = '冰原奇遇：台灯融出天然温泉池，全岛泡汤顺便刷爆熵值！';
          } else {
            this.addEntropy(eGain(54), WORLD_HALF, WORLD_HALF);
            aftermath = '岸边晒出厚厚盐霜，工业作坊趁热多干了两轮活。';
          }
        } else {
          this.state.temperature = Math.min(80, this.state.temperature + 18);
          this.addEntropy(eGain(68), WORLD_HALF, WORLD_HALF);
          this.state.unrest.left = Math.min(100, this.state.unrest.left + 15);
          aftermath = '放大镜聚光一烤，水温滚烫，离热力学奇迹又近了一步！';
        }
        break;

      case 'union_strike':
        if (choiceId === 'pay_bonus') {
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 40);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 40);
          this.state.pieTimer = Math.max(this.state.pieTimer, 24);
          aftermath = '真金白银的星数发下去，罢工旗立刻改成了劳动模范横幅。';
        } else if (choiceId === 'ghost_scab') {
          this.spawnCitizen('ghost', 'left', leftPt.x, leftPt.y);
          this.spawnCitizen('ghost', 'right', rightPt.x, rightPt.y);
          this.state.unrest.left = Math.min(100, this.state.unrest.left + 26);
          this.state.unrest.right = Math.min(100, this.state.unrest.right + 26);
          this.addEntropy(eGain(48), WORLD_HALF, WORLD_HALF);
          this.unlockAchievement('no_vacation_after_death');
          aftermath = '幽灵顶班后产线没停，活人在厂门口骂得更响亮了。';
        } else if (choiceId === 'bolt_scare') {
          this.sfx.playThunder();
          this.triggerShake(0.24, 5, '#fef08a');
          this.addEntropy(eGain(56), WORLD_HALF, WORLD_HALF);
          this.state.schism = Math.min(100, this.state.schism + 18);
          this.state.glassCracks = Math.min(4, this.state.glassCracks + 1);
          aftermath = '一道空地响雷把众人震回工位，只是眼神里多了点叛逆火苗。';
        } else if (choiceId === 'lava_bonus') {
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 28);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 28);
          this.addEntropy(eGain(74), WORLD_HALF, WORLD_HALF);
          aftermath = '火山特供：地热取暖券成本为零，工人们居然感动得主动复工了！';
        }
        break;

      case 'spore_cuisine':
        if (choiceId === 'national_dish') {
          const mult = mapId === 'fungal_swamp' ? 1.55 : 1;
          this.state.radiation = Math.min(100, this.state.radiation + 20);
          this.addEntropy(eGain(Math.round(58 * mult)), leftPt.x, leftPt.y);
          let converted = 0;
          for (const c of this.state.citizens) {
            if (converted < 3 && c.mutation === 'primitive') {
              this.mutateCitizen(c, 'mutant');
              converted += 1;
            }
          }
          aftermath =
            mapId === 'fungal_swamp'
              ? '菌沼国菜封神！人人喝完自带夜光，产熵暴涨！'
              : '荧光菌汤端上桌后，三位食客当场长出了实用小触手。';
        } else if (choiceId === 'ban_food') {
          this.state.radiation = Math.max(0, this.state.radiation - 18);
          this.state.unrest.left = Math.min(100, this.state.unrest.left + 14);
          aftermath = '封条贴满厨房，辐射回落，厨师转行去了地下黑市。';
        } else {
          this.addFaith(18, rightPt.x, rightPt.y);
          this.state.schism = Math.min(100, this.state.schism + 18);
          aftermath = '贴牌卖去对岸小赚了一笔 ★，对岸吃完后骂声震天。';
        }
        break;

      case 'relic_auction':
        if (choiceId === 'buy_back') {
          const bonus = mapId === 'ring_atoll' ? 88 : 66;
          this.state.dishIntegrity = Math.min(100, this.state.dishIntegrity + 12);
          this.addEntropy(eGain(bonus), WORLD_HALF, WORLD_HALF);
          aftermath = '匿名回购成功！碎片回收补墙，顺手拿到一批珍贵数据。';
        } else if (choiceId === 'counterfeit') {
          this.addFaith(28, WORLD_HALF, WORLD_HALF);
          this.state.schism = Math.min(100, this.state.schism + 15);
          this.state.unrest.right = Math.min(100, this.state.unrest.right + 14);
          aftermath = '你又抖进去三粒玻璃渣，拍卖行彻底沸腾，星数滚滚而来！';
        } else {
          this.state.schism = Math.max(0, this.state.schism - 22);
          this.addEntropy(eGain(32), WORLD_HALF, WORLD_HALF);
          aftermath = '托梦辟谣后古董贬值成渣，两岛难得一起陷入了沉默。';
        }
        break;

      case 'cyber_bug':
        if (choiceId === 'hotfix') {
          const mult = mapId === 'glacier_basin' ? 1.45 : 1;
          this.addEntropy(eGain(Math.round(78 * mult)), rightPt.x, rightPt.y);
          this.spawnCitizen('cyborg', 'right', rightPt.x, rightPt.y);
          this.unlockAchievement('flesh_beta');
          aftermath =
            mapId === 'glacier_basin'
              ? '冰原自带液氮散热！热更新后义体直接超频狂飙！'
              : '热更新推送完毕，义体们丝滑恢复工作并献上高额产熵。';
        } else if (choiceId === 'reboot') {
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 24);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 24);
          this.addEntropy(eGain(22), rightPt.x, rightPt.y);
          aftermath = '拉闸十秒再合闸，世界重归安详，只丢了几行未保存日志。';
        } else {
          this.addEntropy(eGain(42), rightPt.x, rightPt.y);
          this.state.unrest.right = Math.min(100, this.state.unrest.right + 12);
          aftermath = '“这不是蓝屏，是礼貌待机模式。”——居民翻着白眼接受了。';
        }
        break;

      case 'cold_snap_tea':
        if (choiceId === 'share_fire') {
          this.state.schism = Math.max(0, this.state.schism - 22);
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 18);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 18);
          if (mapId === 'glacier_basin') {
            this.spawnCitizen('frostborn', 'left', leftPt.x, leftPt.y);
            this.addEntropy(eGain(56), WORLD_HALF, WORLD_HALF);
            aftermath = '冰原茶话会大获成功，还凑出一位耐寒专家！';
          } else {
            this.addEntropy(eGain(38), WORLD_HALF, WORLD_HALF);
            aftermath = '两岛挤着喝完一壶热水，至少今晚不想互相拆房了。';
          }
        } else if (choiceId === 'frost_tax') {
          this.addFaith(22, WORLD_HALF, WORLD_HALF);
          this.state.unrest.left = Math.min(100, this.state.unrest.left + 16);
          this.state.unrest.right = Math.min(100, this.state.unrest.right + 16);
          aftermath = '取暖星税精准落袋，小人们哆嗦着记下了这笔账。';
        } else if (choiceId === 'pour_oil') {
          this.state.temperature = Math.min(80, this.state.temperature + 12);
          this.state.smogLevel.left = Math.min(1, this.state.smogLevel.left + 0.25);
          this.addEntropy(eGain(46), leftPt.x, leftPt.y);
          aftermath = '一滴黑油让岩洞瞬间变桑拿，顺便把工业化往前推了一把。';
        } else if (choiceId === 'glacier_feast') {
          this.addFaith(20, WORLD_HALF, WORLD_HALF);
          this.addEntropy(eGain(64), WORLD_HALF, WORLD_HALF);
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 20);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 20);
          aftermath = '冰原特供：冰雕茶宴惊艳四座，星数、产熵与口碑三丰收！';
        }
        break;

      case 'strait_smuggler':
        if (choiceId === 'blind_eye') {
          const bonusF = mapId === 'ring_atoll' ? 28 : 16;
          this.addFaith(bonusF, WORLD_HALF, WORLD_HALF);
          this.addEntropy(eGain(mapId === 'ring_atoll' ? 60 : 34), WORLD_HALF, WORLD_HALF);
          this.state.schism = Math.min(100, this.state.schism + 10);
          aftermath =
            mapId === 'ring_atoll'
              ? '环礁黑市航线大通，过路星数与商贸产熵一起暴涨！'
              : '你装作没看见小艇，岸边悄悄多了一袋买路星数。';
        } else if (choiceId === 'seize') {
          this.addEntropy(eGain(80), WORLD_HALF, WORLD_HALF);
          if (mapId === 'fungal_swamp') {
            this.state.radiation = Math.min(100, this.state.radiation + 15);
            this.spawnCitizen('mutant', 'left', leftPt.x, leftPt.y);
            aftermath = '扣船时货箱摔破，菌沼里多出一名亮闪闪的新孢子样本！';
          } else {
            aftermath = '禁运样本全部充公，实验室一口气推进了大段科研熵！';
          }
        } else {
          this.sfx.playThunder();
          this.state.schism = Math.max(0, this.state.schism - 16);
          this.spawnCitizen('arc', 'right', rightPt.x, rightPt.y);
          this.addEntropy(eGain(40), WORLD_HALF, WORLD_HALF);
          aftermath = '精准小雷端了走私船，船长游上岸后居然变成了电弧行者。';
        }
        break;

      case 'clone_mistake':
        if (choiceId === 'register_both') {
          const count = mapId === 'fungal_swamp' ? 3 : 2;
          for (let i = 0; i < count; i++) {
            this.spawnCitizen(mapId === 'fungal_swamp' ? 'mutant' : 'primitive', i % 2 === 0 ? 'left' : 'right', leftPt.x, leftPt.y);
          }
          this.addEntropy(eGain(38), leftPt.x, leftPt.y);
          aftermath =
            mapId === 'fungal_swamp'
              ? '菌沼递归分裂！发工牌时两人又冒出了第三个自己！'
              : '全员喜提双份工牌，人力一下宽裕了不少。';
        } else if (choiceId === 'merge_desk') {
          this.addFaith(18, leftPt.x, leftPt.y);
          this.state.unrest.left = Math.min(100, this.state.unrest.left + 22);
          aftermath = '两人挤半张桌子轮流呼吸，省下了一笔星数但怨气冲天。';
        } else {
          this.addEntropy(eGain(70), WORLD_HALF, WORLD_HALF);
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 12);
          aftermath = '“我是原版”主题辩论赛场场爆满，哲学产熵飙升！';
        }
        break;

      case 'glass_condensation':
        if (choiceId === 'shake_drop') {
          if (mapId === 'volcanic_rift') {
            this.state.temperature = Math.max(10, this.state.temperature - 16);
            this.addEntropy(eGain(78), WORLD_HALF, WORLD_HALF);
            this.spawnBurst(WORLD_HALF, WORLD_HALF, '#e2e8f0', 22, 'smoke');
            aftermath = '火山蒸汽奇观：大水珠砸进岩浆炸起白雾，爽快降温又暴产熵！';
          } else if (mapId === 'glacier_basin') {
            this.addEntropy(eGain(72), WORLD_HALF, WORLD_HALF);
            this.addFaith(14, WORLD_HALF, WORLD_HALF);
            aftermath = '冰原异象：水珠半空冻成巨型冰晶砸下，矿工捡了个大便宜！';
          } else {
            this.setWeather('acid_rain');
            this.addEntropy(eGain(46), WORLD_HALF, WORLD_HALF);
            aftermath = '手指一弹水珠轰然砸落，小人们把这天记作了“大洪水元年”。';
          }
        } else if (choiceId === 'wipe') {
          this.state.dishIntegrity = Math.min(100, this.state.dishIntegrity + 10);
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 12);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 12);
          aftermath = '棉签轻轻一擦，危机消弭于无形，体面又干净。';
        } else {
          this.addFaith(20, WORLD_HALF, WORLD_HALF);
          this.state.unrest.right = Math.min(100, this.state.unrest.right + 14);
          aftermath = '屋顶虽然湿透了，但“天降圣水”的香火星数立刻到账。';
        }
        break;

      case 'algorithm_cult':
        if (choiceId === 'embrace_algo') {
          const mult = mapId === 'ring_atoll' ? 1.45 : 1;
          this.addEntropy(eGain(Math.round(92 * mult)), WORLD_HALF, WORLD_HALF);
          this.spawnCitizen('cyborg', 'right', rightPt.x, rightPt.y);
          this.unlockAchievement('flesh_beta');
          aftermath =
            mapId === 'ring_atoll'
              ? '环礁潮汐算力并网成功！商贸与科研产熵齐齐暴涨！'
              : '算法网接入培养皿，大伙开始用折线图预测你下一次手滑。';
        } else if (choiceId === 'unplug') {
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 16);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 16);
          this.state.dishIntegrity = Math.min(100, this.state.dishIntegrity + 8);
          aftermath = '网线一拔清净三天，神教成员只好回去玩石子。';
        } else {
          this.addFaith(26, WORLD_HALF, WORLD_HALF);
          this.state.schism = Math.min(100, this.state.schism + 16);
          aftermath = '神教年费收得顺理成章，就是教派争论也跟着翻倍了。';
        }
        break;

      case 'fourth_wall_letter':
        if (choiceId === 'reply_note') {
          this.addEntropy(eGain(88), WORLD_HALF, WORLD_HALF);
          this.state.glassCracks = Math.min(4, this.state.glassCracks + 1);
          this.addSpeechBubble(WORLD_HALF, WORLD_HALF - 10, pickContextLine('rebel'), true);
          aftermath = '你在玻璃外回写了“不行”，培养皿瞬间炸出一片惊叹与高熵！';
        } else if (choiceId === 'pretend_blind') {
          this.state.unrest.left = Math.min(100, this.state.unrest.left + 12);
          this.state.unrest.right = Math.min(100, this.state.unrest.right + 12);
          this.addEntropy(eGain(34), WORLD_HALF, WORLD_HALF);
          aftermath = '你装作高度近视，纸条下面第二天多了一行：“已读不回是吧”。';
        } else {
          this.state.dishIntegrity = Math.min(100, this.state.dishIntegrity + 16);
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 16);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 16);
          aftermath =
            mapId === 'fungal_swamp'
              ? '清洁液擦完玻璃亮晶晶，只是夜里菌丝印子还会微弱发光。'
              : '清洁液抹净纸条，皿壁恢复透亮，小人们一时安静了许多。';
        }
        break;
    }

    this.state.chronicle = aftermath;
    const speaker = this.state.citizens[Math.floor(Math.random() * this.state.citizens.length)];
    if (speaker) {
      this.addSpeechBubble(speaker.x, speaker.y - 7, pickContextLine('event_good'));
    }
    if (this.state.eventsResolvedCount >= 6) {
      this.unlockAchievement('event_veteran');
    }
    this.checkSpeciesAchievements();
  }

  // ---------- Coordinate Helpers ----------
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
      this.state.achModalOpen ||
      this.state.upgradeModalOpen ||
      this.state.mapModalOpen ||
      this.state.pendingLawChoices.length > 0 ||
      this.state.activeEvent !== null
    ) {
      return;
    }

    if (this.state.rebellion.active) {
      const hitUfo = this.findUfoAtScreen(sx, sy, 34);
      if (hitUfo) {
        if (this.state.selectedDropper === 'eraser' && this.canAffordDropper('eraser')) {
          this.useEraserOnScreen(sx, sy);
          return;
        }
        if (this.state.selectedDropper === 'bolt' && this.canAffordDropper('bolt')) {
          this.damageUfo(hitUfo, 105, true);
          this.consumeDropper('bolt');
          this.sfx.playThunder();
          return;
        }
        this.damageUfo(hitUfo, 28, false);
        this.sfx.playTap();
        this.adapter.vibrateLight();
        return;
      }
    }

    const isTouch = pointerType === 'touch';
    const aimOffsetY = isTouch ? -38 : 0;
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

    // Clicking an Anomaly Crate always opens it cleanly even in bare-hand mode!
    if (!this.state.selectedDropper) {
      if (this.openAnomalyNear(wx, wy, 12)) {
        this.pointer.down = false;
        return;
      }
      const magnetRadius = Math.round(16 * (1 + this.state.labUpgrades.lens * 0.24));
      this.collectOrbsNear(wx, wy, magnetRadius);
      const grabbed = this.findNearestCitizen(wx, wy, 10);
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
    const isTouch = pointerType === 'touch';
    const aimOffsetY = isTouch ? -38 : 0;
    const { wx, wy } = this.screenToWorld(sx, sy + aimOffsetY);
    this.pointer.screenX = sx;
    this.pointer.screenY = sy;
    this.pointer.aimWorldX = wx;
    this.pointer.aimWorldY = wy;
    this.pointer.insideDish = this.terrain.isInsideDish(wx, wy);

    if (!this.state.selectedDropper) {
      const magnetRadius = Math.round(17 * (1 + this.state.labUpgrades.lens * 0.24));
      this.collectOrbsNear(wx, wy, magnetRadius);
      if (this.pointer.dragCitizenId) {
        const c = this.state.citizens.find((it) => it.id === this.pointer.dragCitizenId);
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
    const isTouch = pointerType === 'touch';
    const aimOffsetY = isTouch ? -38 : 0;
    const { wx, wy } = this.screenToWorld(sx, sy + aimOffsetY);
    const heldId = this.pointer.dragCitizenId;

    this.pointer.down = false;
    this.pointer.dragCitizenId = null;

    if (heldId) {
      const c = this.state.citizens.find((it) => it.id === heldId);
      if (c) {
        c.heldByGod = false;
        const oldIsland = c.island;
        const targetIsland = this.terrain.islandOf(wx);
        if (!this.terrain.isWalkable(wx, wy, this.state.bridgeBuilt, this.isSeaFrozen())) {
          const safe = this.terrain.pickPointOnIsland(targetIsland);
          c.x = safe.x;
          c.y = safe.y;
        } else {
          c.x = wx;
          c.y = wy;
        }
        c.targetX = c.x;
        c.targetY = c.y;
        c.island = targetIsland;

        if (targetIsland !== oldIsland) {
          this.airDropCount += 1;
          const entGain = this.hasLaw('air_drop_lore') ? 22 : 10;
          this.addEntropy(entGain, c.x, c.y);
          this.state.schism = Math.min(100, this.state.schism + 6);
          this.addSpeechBubble(c.x, c.y - 6, pickContextLine('airdrop'));
          this.state.stats.boatsArrived += 1;
          this.unlockAchievement('cross_island_migration');
          if (this.airDropCount >= 2) this.unlockAchievement('borrow_fire');
          this.sfx.playOrb();
        }
      }
      return;
    }

    if (this.state.selectedDropper) {
      if (this.state.selectedDropper === 'eraser') {
        this.useEraserOnScreen(sx, sy + aimOffsetY);
        return;
      }
      if (this.terrain.isInsideDish(wx, wy)) {
        this.applyDropper(this.state.selectedDropper, wx, wy);
      }
      return;
    }

    if (this.pointer.holdingSec < 0.25 && this.terrain.isInsideDish(wx, wy)) {
      if (this.openAnomalyNear(wx, wy, 14)) return;
      const magnetRadius = Math.round(22 * (1 + this.state.labUpgrades.lens * 0.24));
      const collected = this.collectOrbsNear(wx, wy, magnetRadius);
      if (!collected) {
        this.addFaith(1, wx, wy);
        this.spawnBurst(wx, wy, '#fef08a', 4, 'spark');
        this.sfx.playTap();
      }
    }
  }

  // ---------- All 15 Droppers ----------
  canAffordDropper(id: DropperId): boolean {
    return this.state.dropperCooldowns[id] <= 0 && this.state.faith >= this.getDropperCost(id);
  }

  private consumeDropper(id: DropperId): void {
    const cfg = DROPPER_BY_ID[id];
    const cost = this.getDropperCost(id);
    const penalty = this.state.tiltedDropperId === id ? 1.8 : 1;
    const cdReduce = Math.max(0.45, 1 - this.state.labUpgrades.injector * 0.1);
    this.spendFaith(cost);
    this.state.dropperCooldowns[id] = cfg.cooldownSec * penalty * cdReduce;
    this.state.stats.drops += 1;
    this.state.stats.dropsByDropper[id] += 1;
  }

  private applyDropper(id: DropperId, wx: number, wy: number): void {
    const cost = this.getDropperCost(id);
    if (this.state.dropperCooldowns[id] > 0) {
      this.addFloatingText(wx, wy - 6, '冷却中', '#94a3b8');
      return;
    }
    if (this.state.faith < cost) {
      this.addFloatingText(wx, wy - 6, `缺星数(${cost}★)`, '#fda4af');
      this.sfx.playTap();
      return;
    }

    this.consumeDropper(id);
    this.adapter.vibrateLight();
    const island = this.terrain.islandOf(wx);
    const landPt = this.terrain.isWalkable(wx, wy, false, false) ? { x: wx, y: wy } : this.terrain.pickPointOnIsland(island);
    const mutBonus = this.state.labUpgrades.injector * 0.12 + (this.state.season === 'anomaly' ? 0.25 : 0);

    switch (id) {
      case 'spark': {
        this.sfx.playDrop('spark');
        this.state.temperature = Math.min(80, this.state.temperature + 1.5);
        this.spawnBurst(landPt.x, landPt.y, '#fde047', 12, 'spark');
        this.spawnCitizen('primitive', island, landPt.x + (Math.random() - 0.5) * 6, landPt.y + (Math.random() - 0.5) * 6);
        if (this.state.citizens.length < this.maxCitizensCap() && Math.random() < (this.state.season === 'spring' ? 0.65 : 0.45)) {
          this.spawnCitizen('primitive', island, landPt.x + (Math.random() - 0.5) * 8, landPt.y + (Math.random() - 0.5) * 8);
        }
        const huts = this.state.buildings.filter((b) => b.island === island && b.type === 'hut').length;
        if (huts < 5 && Math.random() < 0.5) {
          this.spawnBuilding('hut', island, landPt.x, landPt.y);
        }
        this.addEntropy(3.5, landPt.x, landPt.y);
        this.state.islandFaith[island] += 6;
        this.unlockAchievement('first_flame');
        if (this.state.buildings.filter((b) => b.type === 'hut').length >= 6) {
          this.unlockAchievement('lights_still_on');
        }
        break;
      }

      case 'oil': {
        this.sfx.playDrop('oil');
        this.state.temperature = Math.min(80, this.state.temperature + (this.state.mapId === 'volcanic_rift' ? 6 : 4));
        this.spawnBurst(landPt.x, landPt.y, '#64748b', 16, 'smoke');
        this.spawnBuilding('refinery', island, landPt.x, landPt.y);
        this.state.smogLevel[island] = Math.min(1, this.state.smogLevel[island] + 0.34);
        this.state.unrest[island] = Math.min(100, this.state.unrest[island] + 8);
        let mutated = 0;
        for (const c of this.state.citizens) {
          if (Math.hypot(c.x - landPt.x, c.y - landPt.y) < 25 + mutBonus * 14 && c.mutation === 'primitive') {
            this.mutateCitizen(c, 'oil_worker');
            mutated += 1;
          }
        }
        if (mutated === 0) this.spawnCitizen('oil_worker', island, landPt.x + 3, landPt.y + 3);
        this.addEntropy(this.state.mapId === 'volcanic_rift' ? 12 : 9, landPt.x, landPt.y);
        this.state.islandFaith[island] += 16;
        this.addSpeechBubble(landPt.x, landPt.y - 8, pickContextLine('oil'));
        this.unlockAchievement('chimney_taller');
        this.checkRivalryGap();
        break;
      }

      case 'totem': {
        this.sfx.playDrop('totem');
        const nearStrait = Math.abs(wx - WORLD_HALF) < 16;
        const tx = landPt.x;
        const ty = landPt.y;
        this.spawnBuilding('totem', island, tx, ty);
        this.spawnBurst(tx, ty, '#facc15', 16, 'spark');
        this.state.schism = Math.min(100, this.state.schism + (this.state.mapId === 'ring_atoll' ? 18 : 14));
        let zealotsMade = 0;
        for (const c of this.state.citizens) {
          if (zealotsMade < 2 && Math.hypot(c.x - tx, c.y - ty) < 26 && c.mutation === 'primitive') {
            this.mutateCitizen(c, 'zealot');
            zealotsMade += 1;
          }
        }
        if (zealotsMade === 0) this.spawnCitizen('zealot', island, tx + 3, ty + 2);
        this.launchBoat('left', 'right');
        this.launchBoat('right', 'left');
        this.addEntropy(nearStrait ? 15 : 11, tx, ty);
        this.addSpeechBubble(tx, ty - 9, pickContextLine('totem'));
        this.unlockAchievement('borrow_fire');
        if (this.state.buildings.filter((b) => b.type === 'totem').length >= 2) {
          this.unlockAchievement('left_right_feud');
        }
        break;
      }

      case 'bolt': {
        this.sfx.playThunder();
        this.state.stats.thunderStrikes += 1;
        this.state.temperature = Math.min(80, this.state.temperature + 3);
        this.state.radiation = Math.min(100, this.state.radiation + 6);
        this.triggerShake(0.24, 5.5, '#fef08a');
        this.spawnBurst(wx, wy, '#38bdf8', 18, 'spark');
        this.spawnBurst(wx, wy, '#fef08a', 1, 'ring');

        if (this.state.rebellion.active) {
          this.damageRebellionCore(130, wx, wy);
          const sp = this.worldToScreen(wx, wy);
          const ufo = this.findUfoAtScreen(sp.sx, sp.sy, 72);
          if (ufo) this.damageUfo(ufo, 80, true);
        }

        let zapped = 0;
        for (const c of this.state.citizens) {
          if (Math.hypot(c.x - wx, c.y - wy) < 22) {
            zapped += 1;
            const surviveChance = Math.min(0.95, (this.hasLaw('arc_baptism') ? 0.85 : 0.65) + mutBonus * 0.25);
            if (Math.random() < surviveChance) {
              const nextMut: MutationType = c.mutation === 'oil_worker' ? 'cyborg' : 'arc';
              this.mutateCitizen(c, nextMut);
              if (nextMut === 'cyborg') this.unlockAchievement('flesh_beta');
              this.addSpeechBubble(c.x, c.y - 6, pickContextLine('bolt'));
            } else {
              this.killCitizen(c, true);
            }
          }
        }
        this.addEntropy(10 + zapped * 3, wx, wy);
        if (zapped > 0) this.unlockAchievement('smite_test');
        break;
      }

      case 'bridge': {
        this.sfx.playDrop('bridge');
        this.state.bridgeBuilt = true;
        this.spawnBuilding('bridge_post', 'left', this.terrain.leftDock.x, this.terrain.leftDock.y);
        this.spawnBuilding('bridge_post', 'right', this.terrain.rightDock.x, this.terrain.rightDock.y);
        const midX = (this.terrain.leftDock.x + this.terrain.rightDock.x) * 0.5;
        const midY = (this.terrain.leftDock.y + this.terrain.rightDock.y) * 0.5;
        this.spawnBurst(midX, midY, '#d97706', 18, 'pixel');
        this.addEntropy(22, midX, midY - 4);
        this.state.chronicle = `跨${MAP_BY_ID[this.state.mapId].liquidName}木桥落成：两岸居民终于可以面对面拌嘴了。`;
        this.unlockAchievement('left_right_feud');
        break;
      }

      case 'ghost_furnace': {
        this.sfx.playDrop('ghost_furnace');
        this.state.temperature = Math.max(-30, this.state.temperature - 3);
        this.spawnBuilding('furnace', island, landPt.x, landPt.y);
        this.spawnBurst(landPt.x, landPt.y, '#67e8f9', 16, 'spark');
        for (let i = 0; i < 3; i++) {
          this.spawnCitizen('ghost', island, landPt.x + (Math.random() - 0.5) * 12, landPt.y + (Math.random() - 0.5) * 10);
        }
        this.addEntropy(20, landPt.x, landPt.y);
        this.addSpeechBubble(landPt.x, landPt.y - 8, pickContextLine('upgrade'));
        break;
      }

      case 'pie': {
        this.sfx.playDrop('pie');
        const durMult = this.hasLaw('overtime_dividend') ? 1.5 : 1;
        this.state.pieTimer = Math.round(24 * durMult);
        this.spawnBuilding('ppt_tower', island, landPt.x, landPt.y);
        this.spawnBurst(landPt.x, landPt.y, '#fb923c', 16, 'spark');
        this.state.unrest[island] = Math.min(100, this.state.unrest[island] + 10);
        this.addFaith(16, landPt.x, landPt.y);
        this.addEntropy(18, landPt.x, landPt.y - 8);
        if (this.hasLaw('overtime_dividend')) {
          this.spawnOrb(landPt.x + 4, landPt.y - 5, 10, 'faith');
        }
        this.addSpeechBubble(landPt.x, landPt.y - 10, pickContextLine('pie'));
        this.unlockAchievement('draw_first');
        break;
      }

      case 'overdrive': {
        this.sfx.playDrop('overdrive');
        const durMult = this.hasLaw('overtime_dividend') ? 1.5 : 1;
        this.state.overdriveTimer = Math.round(22 * durMult);
        this.state.temperature = Math.min(80, this.state.temperature + 7);
        this.state.unrest.left = Math.min(100, this.state.unrest.left + 12);
        this.state.unrest.right = Math.min(100, this.state.unrest.right + 12);
        this.triggerShake(0.18, 3.5, '#fb7185');
        this.spawnBurst(landPt.x, landPt.y, '#fb7185', 20, 'spark');
        this.addEntropy(26, landPt.x, landPt.y);
        if (this.hasLaw('overtime_dividend')) {
          this.spawnOrb(landPt.x - 4, landPt.y - 4, 14, 'insight');
        }
        this.state.chronicle = '全员超频启动：效率翻倍，温度与躁动一并爬升。';
        break;
      }

      case 'chill': {
        this.sfx.playDrop('chill');
        this.state.chillTimer = 16;
        this.state.temperature = Math.max(-30, this.state.temperature - 14);
        this.state.smogLevel.left = Math.max(0, this.state.smogLevel.left - 0.42);
        this.state.smogLevel.right = Math.max(0, this.state.smogLevel.right - 0.42);
        this.state.radiation = Math.max(0, this.state.radiation - 10);
        this.state.unrest.left = Math.max(0, this.state.unrest.left - 18);
        this.state.unrest.right = Math.max(0, this.state.unrest.right - 18);
        let cooled = 0;
        for (const c of this.state.citizens) {
          c.fatigue = Math.max(0, c.fatigue - 55);
          cooled += 1;
          if (this.state.temperature <= -5 && c.mutation === 'primitive' && Math.random() < 0.4 + mutBonus * 0.3) {
            this.mutateCitizen(c, 'frostborn');
            this.unlockAchievement('cold_adapted');
          }
        }
        const cleared = this.state.missiles.length;
        this.state.missiles = [];
        this.spawnBurst(wx, wy, '#67e8f9', 22, 'pixel');
        this.addFaith(8 + Math.round(cooled * 0.4) + cleared * 6, wx, wy);
        this.addSpeechBubble(wx, wy - 7, pickContextLine('chill'));
        this.unlockAchievement('decent_cooling');
        break;
      }

      case 'mutagen': {
        this.sfx.playDrop('oil');
        this.state.radiation = Math.min(100, this.state.radiation + (this.state.mapId === 'fungal_swamp' ? 24 : 20));
        this.spawnBurst(landPt.x, landPt.y, '#c084fc', 18, 'spark');
        if (Math.random() < 0.65) {
          this.spawnBuilding('spore_hive', island, landPt.x, landPt.y);
        }
        let mCount = 0;
        for (const c of this.state.citizens) {
          if (Math.hypot(c.x - landPt.x, c.y - landPt.y) < 26 + mutBonus * 14 && c.mutation !== 'mutant' && c.mutation !== 'cyborg') {
            this.mutateCitizen(c, 'mutant');
            mCount += 1;
          }
        }
        if (mCount === 0) this.spawnCitizen('mutant', island, landPt.x, landPt.y);
        this.addEntropy(this.state.mapId === 'fungal_swamp' ? 30 : 22, landPt.x, landPt.y);
        this.addSpeechBubble(landPt.x, landPt.y - 8, pickContextLine('mutagen'));
        this.unlockAchievement('mushroom_dish');
        break;
      }

      case 'weather_seed': {
        this.sfx.playDrop('chill');
        const curIdx = WEATHER_CYCLE.indexOf(this.state.weather);
        const nextW = WEATHER_CYCLE[(curIdx + 1) % WEATHER_CYCLE.length];
        this.setWeather(nextW);
        this.weatherChanges += 1;
        this.spawnBurst(WORLD_HALF, WORLD_HALF, '#38bdf8', 22, 'spark');
        this.addEntropy(22, WORLD_HALF, WORLD_HALF);
        this.unlockAchievement('weather_officer');
        break;
      }

      case 'cyber_patch': {
        this.sfx.playDrop('ghost_furnace');
        this.spawnBuilding('cyber_spire', island, landPt.x, landPt.y);
        this.spawnBurst(landPt.x, landPt.y, '#38bdf8', 20, 'spark');
        let upgraded = 0;
        for (const c of this.state.citizens) {
          if (Math.hypot(c.x - landPt.x, c.y - landPt.y) < 30 && c.mutation !== 'cyborg') {
            this.mutateCitizen(c, 'cyborg');
            upgraded += 1;
          }
        }
        if (upgraded === 0) this.spawnCitizen('cyborg', island, landPt.x, landPt.y);
        this.addEntropy(34, landPt.x, landPt.y);
        this.addSpeechBubble(landPt.x, landPt.y - 8, pickContextLine('cyber'));
        this.unlockAchievement('flesh_beta');
        break;
      }

      case 'meteor': {
        this.sfx.playThunder();
        this.triggerShake(0.38, 7.5, '#fb923c');
        this.state.temperature = Math.min(80, this.state.temperature + 14);
        this.state.radiation = Math.min(100, this.state.radiation + 16);
        this.spawnBurst(landPt.x, landPt.y, '#f97316', 28, 'spark');
        this.spawnBurst(landPt.x, landPt.y, '#fde047', 1, 'ring');
        const hitBld = this.state.buildings.find(
          (b) => b.type !== 'crater' && Math.hypot(b.x - landPt.x, b.y - landPt.y) < 16,
        );
        if (hitBld) {
          this.state.buildings = this.state.buildings.filter((b) => b.id !== hitBld.id);
          this.state.stats.buildingsLost += 1;
        }
        this.spawnBuilding('crater', island, landPt.x, landPt.y);
        if (this.state.rebellion.active) {
          this.damageRebellionCore(220, landPt.x, landPt.y);
        }
        this.addEntropy(42, landPt.x, landPt.y);
        this.addSpeechBubble(landPt.x, landPt.y - 8, pickContextLine('meteor'), true);
        this.unlockAchievement('meteor_test');
        break;
      }

      case 'rumor': {
        this.sfx.playDrop('pie');
        const schBump = (this.state.mapId === 'ring_atoll' ? 28 : 22) * (this.state.season === 'autumn' ? 1.2 : 1);
        this.state.schism = Math.min(100, this.state.schism + schBump);
        this.state.unrest.left = Math.min(100, this.state.unrest.left + 15);
        this.state.unrest.right = Math.min(100, this.state.unrest.right + 15);
        this.spawnBurst(landPt.x, landPt.y, '#f472b6', 16, 'spark');
        this.launchBoat('left', 'right');
        this.launchBoat('right', 'left');
        const near = this.findNearestCitizen(landPt.x, landPt.y, 24);
        if (near && near.mutation === 'primitive') this.mutateCitizen(near, 'zealot');
        this.addEntropy(28, landPt.x, landPt.y);
        this.addSpeechBubble(landPt.x, landPt.y - 8, pickContextLine('rumor'));
        this.unlockAchievement('rumor_faster');
        if (this.state.schism >= 75) this.unlockAchievement('strait_melee');
        break;
      }

      case 'eraser': {
        const sp = this.worldToScreen(wx, wy);
        this.useEraserOnScreen(sp.sx, sp.sy);
        break;
      }
    }

    this.checkSpeciesAchievements();
  }

  private useEraserOnScreen(sx: number, sy: number): void {
    const cost = this.getDropperCost('eraser');
    if (this.state.dropperCooldowns.eraser > 0 || this.state.faith < cost) {
      this.addFloatingText(sx, sy - 10, `橡皮擦冷却/缺★(${cost})`, '#fda4af', true);
      return;
    }
    this.consumeDropper('eraser');
    this.sfx.playErase();
    this.triggerShake(0.28, 6, '#f472b6');

    if (this.state.speed2xLocked) {
      this.state.speed2xLocked = false;
      this.unlockAchievement('hands_off_2x');
      this.addFloatingText(this.dish.viewWidth - 52, this.dish.cy + this.dish.radius + 16, '加速锁已擦除!', '#f9a8d4', true);
    }
    if (this.state.tiltedDropperId) {
      this.state.tiltedDropperId = null;
    }

    this.state.missiles = [];
    for (const u of this.state.ufos) {
      if (u.state !== 'down' && Math.hypot(u.screenX - sx, u.screenY - sy) < 170) {
        this.damageUfo(u, 150, true);
      }
    }

    const { wx, wy } = this.screenToWorld(sx, sy);
    if (this.state.rebellion.active) {
      this.damageRebellionCore(340, wx, wy);
      this.state.buildings = this.state.buildings.filter(
        (b) => !(b.type === 'turret' && Math.hypot(b.x - wx, b.y - wy) < 34),
      );
    }
    this.state.smogLevel.left = Math.max(0, this.state.smogLevel.left - 0.3);
    this.state.smogLevel.right = Math.max(0, this.state.smogLevel.right - 0.3);
    this.state.radiation = Math.max(0, this.state.radiation - 15);
    this.spawnBurst(wx, wy, '#f472b6', 24, 'pixel');
    this.state.dishIntegrity = Math.min(100, this.state.dishIntegrity + 12);
    this.addFloatingText(wx, wy - 8, '已擦除异常记录', '#f9a8d4');
  }

  // ---------- Main Update Loop ----------
  update(rawDt: number): void {
    const dt = Math.min(0.05, Math.max(0, rawDt));

    this.updateToasts(dt);
    this.updateFloatingAndBubbles(dt);
    if (this.state.shakeTimer > 0) this.state.shakeTimer = Math.max(0, this.state.shakeTimer - dt);
    if (this.state.flashAlpha > 0) this.state.flashAlpha = Math.max(0, this.state.flashAlpha - dt * 1.6);

    if (
      this.state.phase === 'ending' ||
      this.state.achModalOpen ||
      this.state.upgradeModalOpen ||
      this.state.mapModalOpen ||
      this.state.pendingLawChoices.length > 0 ||
      this.state.activeEvent !== null ||
      this.state.speedMultiplier === 0
    ) {
      return;
    }

    const simDt = dt * this.state.speedMultiplier;
    this.state.timeSec += simDt;
    this.state.stats.totalPlaySec += dt;
    this.state.eraTimeSec += simDt;

    // 18 real seconds = 1 game year at 1x
    this.state.year = 1 + Math.floor(this.state.timeSec / 18);
    if (this.state.year >= 30) this.unlockAchievement('long_observer');

    for (const d of DROPPERS) {
      if (this.state.dropperCooldowns[d.id] > 0) {
        this.state.dropperCooldowns[d.id] = Math.max(0, this.state.dropperCooldowns[d.id] - dt);
      }
    }
    if (this.state.overdriveTimer > 0) this.state.overdriveTimer = Math.max(0, this.state.overdriveTimer - simDt);
    if (this.state.chillTimer > 0) this.state.chillTimer = Math.max(0, this.state.chillTimer - simDt);
    if (this.state.pieTimer > 0) this.state.pieTimer = Math.max(0, this.state.pieTimer - simDt);

    if (this.pointer.down && !this.state.selectedDropper && !this.pointer.dragCitizenId && this.pointer.insideDish) {
      this.pointer.holdingSec += dt;
      if (this.pointer.holdingSec > 0.22) {
        this.applySpotlight(this.pointer.aimWorldX, this.pointer.aimWorldY, simDt);
      }
    }

    if (!this.state.rebellion.active) {
      this.state.filterRemainingSec -= simDt;
      if (this.state.filterRemainingSec <= 0) {
        this.triggerFilterCalamity();
      }
    }

    this.updateEnvironment(simDt);
    this.updateCitizens(simDt);
    this.updateBoats(simDt);
    this.updateOrbs(simDt);
    this.updateAnomalies(simDt);
    this.updateParticles(dt);
    this.updateEconomy(simDt);
    this.updateRebellion(simDt);
    this.updateChatterAndEvents(simDt);
    this.checkEraAndMilestones();
    this.checkHiddenEndings(simDt);
  }

  private applySpotlight(wx: number, wy: number, simDt: number): void {
    const magnetRadius = Math.round(22 * (1 + this.state.labUpgrades.lens * 0.24));
    this.collectOrbsNear(wx, wy, magnetRadius);
    this.state.temperature = Math.min(80, this.state.temperature + simDt * 1.25);
    const lensRate = 1 + this.state.labUpgrades.lens * 0.22;
    if (Math.random() < simDt * 2.2) {
      this.addFaith(0.85 * lensRate, wx + (Math.random() - 0.5) * 10, wy + (Math.random() - 0.5) * 10, true);
    }
    for (const c of this.state.citizens) {
      if (Math.hypot(c.x - wx, c.y - wy) < magnetRadius) {
        c.state = 'pray';
        c.timer = 0.6;
      }
    }
  }

  private setWeather(w: WeatherType): void {
    this.state.weather = w;
    this.state.weatherTimer = 62 + Math.random() * 26;
    const labels: Record<WeatherType, string> = {
      clear: '晴朗',
      acid_rain: '酸雨阵线',
      smog_fog: '工业浓雾',
      aurora: '极光降临',
      mag_storm: '电磁风暴',
      blizzard: '极寒暴雪',
    };
    this.state.chronicle = `气象变化：培养皿进入【${labels[w]}】状态。`;
  }

  private shiftSeason(fromEvent = false): void {
    const next = this.rollWeightedSeason(this.state.mapId, this.state.season);
    this.state.season = next;
    this.state.seasonTimer = 42 + Math.random() * 18;
    if (!this.state.seasonsExperienced.includes(next)) {
      this.state.seasonsExperienced.push(next);
    }
    const sCfg = SEASON_BY_ID[next];
    if (!fromEvent) {
      this.state.chronicle = `随机换季 → ${sCfg.icon}${sCfg.name}：${sCfg.desc}`;
      this.pushInfoToast(`季节切换：${sCfg.icon}${sCfg.name}`, next === 'anomaly' ? 'warn' : 'info');
    }
    const c = this.state.citizens[Math.floor(Math.random() * this.state.citizens.length)];
    if (c) this.addSpeechBubble(c.x, c.y - 7, pickContextLine('season_shift'));

    if (next === 'anomaly' || this.state.seasonsExperienced.length >= 4) {
      this.unlockAchievement('season_chaos');
    }
  }

  private updateEnvironment(simDt: number): void {
    // Random weighted season cycling
    this.state.seasonTimer -= simDt;
    if (this.state.seasonTimer <= 0) {
      this.shiftSeason(false);
    }

    // Dynamic weather cycling
    this.state.weatherTimer -= simDt;
    if (this.state.weatherTimer <= 0) {
      let next: WeatherType = 'clear';
      if (this.state.smogLevel.left + this.state.smogLevel.right > 0.9 && Math.random() < 0.45) {
        next = Math.random() < 0.5 ? 'acid_rain' : 'smog_fog';
      } else if ((this.state.temperature < 2 || this.state.season === 'winter') && Math.random() < 0.55) {
        next = 'blizzard';
      } else if (this.state.radiation > 45 && Math.random() < 0.45) {
        next = 'mag_storm';
      } else {
        next = WEATHER_CYCLE[Math.floor(Math.random() * WEATHER_CYCLE.length)];
      }
      this.setWeather(next);
    }

    const mapCfg = MAP_BY_ID[this.state.mapId];
    const seasonCfg = SEASON_BY_ID[this.state.season];
    const weatherTempOffset =
      this.state.weather === 'blizzard'
        ? -20
        : this.state.weather === 'smog_fog'
          ? 8
          : this.state.weather === 'acid_rain'
            ? 4
            : this.state.weather === 'mag_storm'
              ? 6
              : 0;
    const smogHeat = (this.state.smogLevel.left + this.state.smogLevel.right) * 9;
    const targetTemp = Math.max(-28, Math.min(78, mapCfg.baseTemp + seasonCfg.tempOffset + weatherTempOffset + smogHeat));
    this.state.temperature += (targetTemp - this.state.temperature) * simDt * 0.018;

    // Anomaly season random micro-jitter!
    if (this.state.season === 'anomaly' && Math.random() < simDt * 0.45) {
      this.state.temperature = Math.max(-28, Math.min(78, this.state.temperature + (Math.random() - 0.48) * 3.5));
      this.state.radiation = Math.max(0, Math.min(100, this.state.radiation + (Math.random() - 0.42) * 2.5));
    }

    // Summer / Volcanic heat unrest drift (softened by Thermostat lab upgrade)
    const thermoCalm = Math.max(0.45, 1 - this.state.labUpgrades.thermostat * 0.1);
    if (this.state.season === 'summer' || this.state.temperature >= 48) {
      this.state.unrest.left = Math.min(100, this.state.unrest.left + simDt * 0.35 * thermoCalm);
      this.state.unrest.right = Math.min(100, this.state.unrest.right + simDt * 0.35 * thermoCalm);
    }
    if (this.hasLaw('ice_sculpture') && (this.state.season === 'winter' || this.state.temperature <= 5)) {
      this.state.unrest.left = Math.max(0, this.state.unrest.left - simDt * 0.9);
      this.state.unrest.right = Math.max(0, this.state.unrest.right - simDt * 0.9);
    }

    if (this.state.weather === 'mag_storm') {
      this.state.radiation = Math.min(100, this.state.radiation + simDt * 0.75);
    } else if (this.state.weather === 'aurora') {
      this.state.unrest.left = Math.max(0, this.state.unrest.left - simDt * 1.4);
      this.state.unrest.right = Math.max(0, this.state.unrest.right - simDt * 1.4);
    } else if (this.state.weather === 'clear') {
      const decay = this.state.mapId === 'fungal_swamp' ? 0.05 : 0.25;
      this.state.radiation = Math.max(mapCfg.baseRadiation * 0.5, this.state.radiation - simDt * decay);
    }

    if (this.isSeaFrozen()) {
      this.unlockAchievement('subzero_party');
    }
  }

  private updateChatterAndEvents(simDt: number): void {
    // Lively non-repeating citizen chatter every ~3.4s
    this.chatterTick += simDt;
    if (this.chatterTick >= 3.4 && this.state.citizens.length > 0) {
      this.chatterTick = 0;
      const c = this.state.citizens[Math.floor(Math.random() * this.state.citizens.length)];
      const line = pickCitizenLine(
        c.mutation,
        this.state.weather,
        this.state.temperature,
        this.state.unrest[c.island],
        this.state.season,
        this.state.mapId,
        this.state.schism,
        c.island,
        this.state.faith,
      );
      this.addSpeechBubble(c.x, c.y - 7, line, false);
    }

    // Emergent Dish Event every ~46s (~32s in anomaly season!)
    const evInterval = this.state.season === 'anomaly' ? 32 : 46;
    this.eventTick += simDt;
    if (this.eventTick >= evInterval && !this.state.rebellion.active && this.state.pendingLawChoices.length === 0) {
      this.eventTick = 0;
      const unseen = EVENTS.filter((e) => !this.state.seenEvents.includes(e.id));
      const pool = unseen.length > 0 ? unseen : EVENTS;

      // Map-weighted + contextual selection
      const mapWeighted: typeof EVENTS = [];
      for (const e of pool) {
        mapWeighted.push(e);
        if (e.preferredMaps?.includes(this.state.mapId) || e.mapTwists?.[this.state.mapId]) {
          mapWeighted.push(e);
          mapWeighted.push(e);
        }
      }
      let picked = mapWeighted[Math.floor(Math.random() * mapWeighted.length)];
      if (this.state.temperature <= 4 && unseen.some((e) => e.id === 'strait_frost') && Math.random() < 0.5) {
        picked = EVENT_BY_ID.strait_frost;
      } else if (this.state.radiation >= 35 && unseen.some((e) => e.id === 'spore_bloom_hint') && Math.random() < 0.5) {
        picked = EVENT_BY_ID.spore_bloom_hint;
      } else if (this.state.schism >= 45 && unseen.some((e) => e.id === 'rumor_mill_surge') && Math.random() < 0.45) {
        picked = EVENT_BY_ID.rumor_mill_surge;
      } else if (this.state.era >= 2 && unseen.some((e) => e.id === 'fourth_wall_letter') && Math.random() < 0.5) {
        picked = EVENT_BY_ID.fourth_wall_letter;
      }

      this.state.activeEvent = picked.id;
      if (!this.state.seenEvents.includes(picked.id)) this.state.seenEvents.push(picked.id);
      this.sfx.playEraUp();
    }
  }

  private updateAnomalies(simDt: number): void {
    for (let i = this.state.anomalies.length - 1; i >= 0; i--) {
      const a = this.state.anomalies[i];
      a.life -= simDt;
      a.bobPhase += simDt * 3.4;
      if (a.life <= 0) this.state.anomalies.splice(i, 1);
    }

    const spawnEvery = Math.max(18, 36 - this.state.labUpgrades.scanner * 3.5);
    this.anomalyTick += simDt;
    if (this.anomalyTick >= spawnEvery && this.state.anomalies.length < MAX_ANOMALIES && !this.state.rebellion.active) {
      this.anomalyTick = 0;
      const pt = this.terrain.pickRandomPlayablePoint();
      const kind: AnomalyDrop['kind'] =
        this.state.mapId === 'ring_atoll'
          ? 'bottle'
          : this.state.mapId === 'volcanic_rift'
            ? 'core'
            : this.state.mapId === 'glacier_basin'
              ? 'crystal'
              : this.state.mapId === 'fungal_swamp'
                ? 'spore_pod'
                : 'crate';
      this.state.anomalies.push({
        id: this.nextId('anm'),
        x: pt.x,
        y: pt.y,
        kind,
        life: 24,
        maxLife: 24,
        bobPhase: Math.random() * Math.PI * 2,
      });
      this.spawnBurst(pt.x, pt.y, '#38bdf8', 8, 'spark');
      const near = this.findNearestCitizen(pt.x, pt.y, 28);
      if (near) this.addSpeechBubble(near.x, near.y - 7, pickContextLine('anomaly'));
    }
  }

  private openAnomalyNear(wx: number, wy: number, radius: number): boolean {
    for (let i = this.state.anomalies.length - 1; i >= 0; i--) {
      const a = this.state.anomalies[i];
      if (Math.hypot(a.x - wx, a.y - wy) <= radius) {
        this.state.anomalies.splice(i, 1);
        this.state.anomaliesOpened += 1;
        this.sfx.playOrb();
        this.adapter.vibrateLight();
        this.spawnBurst(a.x, a.y, '#fde047', 16, 'spark');

        const mult = 1 + this.state.labUpgrades.scanner * 0.22;
        const roll = Math.random();
        if (roll < 0.36) {
          const ent = Math.round((28 + this.state.era * 24) * mult);
          this.addEntropy(ent, a.x, a.y);
          this.state.chronicle = `拆开实验漂流箱：提取到稀有样本，产熵 +${ent}◈！`;
        } else if (roll < 0.68) {
          const f = Math.round((14 + this.state.era * 6) * mult);
          this.addFaith(f, a.x, a.y);
          this.state.chronicle = `拆开实验漂流箱：捡到一批压缩星数 +${f}★！`;
        } else if (roll < 0.88) {
          const pool: MutationType[] =
            this.state.mapId === 'glacier_basin'
              ? ['frostborn', 'arc']
              : this.state.mapId === 'fungal_swamp'
                ? ['mutant', 'ghost']
                : ['arc', 'oil_worker', 'zealot', 'mutant'];
          const m = pool[Math.floor(Math.random() * pool.length)];
          this.spawnCitizen(m, this.terrain.islandOf(a.x), a.x, a.y);
          this.addEntropy(Math.round(20 * mult), a.x, a.y - 6);
          this.state.chronicle = '拆开实验漂流箱：蹦出一位自带编制的异变居民！';
        } else {
          this.state.unrest.left = Math.max(0, this.state.unrest.left - 18);
          this.state.unrest.right = Math.max(0, this.state.unrest.right - 18);
          this.addFaith(Math.round(12 * mult), a.x, a.y);
          this.addEntropy(Math.round(24 * mult), a.x, a.y - 8);
          this.state.chronicle = '拆开实验漂流箱：竟是前辈遗留的稳态补给包，星熵双收！';
        }

        if (this.state.anomaliesOpened >= 5) {
          this.unlockAchievement('box_opener');
        }
        return true;
      }
    }
    return false;
  }

  /**
   * Rebalanced Economy (~75% ★ nerf + additive caps + unrest tax + map/season modifiers!)
   */
  private updateEconomy(simDt: number): void {
    this.passiveTick += simDt;
    if (this.passiveTick < 1.0) return;
    this.passiveTick -= 1.0;

    const smogBonus = this.hasLaw('smog_adapt');
    const ironMult = this.hasLaw('iron_arms') ? 1.3 : 1;
    const acidTaxMult = this.state.weather === 'acid_rain' && this.hasLaw('acid_tax') ? 1.55 : 1;

    // Nerfed ★ baseline so stars stay scarce, meaningful, and strategic!
    let faithRate = 0.26;
    let entropyRate = 0.26;

    for (const b of this.state.buildings) {
      if (b.type === 'hut') faithRate += 0.14;
      else if (b.type === 'bonfire') faithRate += 0.22;
      else if (b.type === 'refinery') {
        faithRate += 0.52 * ironMult * acidTaxMult;
        entropyRate += this.state.mapId === 'volcanic_rift' ? 0.94 : 0.76;
        this.state.smogLevel[b.island] = Math.min(1, this.state.smogLevel[b.island] + 0.011);
        this.spawnBurst(b.x + 2, b.y - 5, 'rgba(203,213,225,0.6)', 1, 'smoke');
      } else if (b.type === 'totem') {
        faithRate += this.hasLaw('hollow_landmark') ? 0.88 : 0.45;
        entropyRate += 1.05;
      } else if (b.type === 'ppt_tower') {
        faithRate += 0.92;
        entropyRate += 1.1;
      } else if (b.type === 'furnace') {
        faithRate += 0.65;
        entropyRate += 1.25;
        if (this.state.citizens.filter((c) => c.mutation === 'ghost').length < 16 && Math.random() < 0.2) {
          this.spawnCitizen('ghost', b.island, b.x + (Math.random() - 0.5) * 8, b.y + (Math.random() - 0.5) * 8);
        }
      } else if (b.type === 'crater') {
        faithRate += this.hasLaw('meteor_tourism') ? 1.15 : 0.38;
        entropyRate += 1.35;
      } else if (b.type === 'cyber_spire') {
        faithRate += 1.12;
        entropyRate += 2.2;
      } else if (b.type === 'spore_hive') {
        faithRate += 0.48;
        entropyRate += this.state.mapId === 'fungal_swamp' ? 1.9 : 1.5;
        this.state.radiation = Math.min(100, this.state.radiation + 0.35);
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

    for (const c of this.state.citizens) {
      counts[c.mutation] += 1;
      if (c.mutation === 'primitive') faithRate += 0.05;
      else if (c.mutation === 'oil_worker') {
        faithRate += 0.15 * ironMult * (smogBonus ? 1.45 : 1);
        entropyRate += 0.23;
      } else if (c.mutation === 'ghost') {
        faithRate += 0.2;
        entropyRate += 0.32;
      } else if (c.mutation === 'arc') {
        faithRate += 0.22;
        entropyRate += 0.42;
      } else if (c.mutation === 'mutant') {
        faithRate += 0.14;
        entropyRate += this.state.mapId === 'fungal_swamp' ? 0.6 : 0.48;
      } else if (c.mutation === 'frostborn') {
        faithRate += this.state.mapId === 'glacier_basin' ? 0.24 : 0.17;
        entropyRate += this.state.mapId === 'glacier_basin' ? 0.5 : 0.35;
      } else if (c.mutation === 'cyborg') {
        faithRate += 0.34;
        entropyRate += 0.82;
      } else if (c.mutation === 'zealot') {
        faithRate += 0.17;
        entropyRate += 0.55;
      }
    }

    // Additive faith multiplier (capped at 2.4x to prevent runaway infinite stars!)
    let faithBonus = 0;
    if (this.hasLaw('day_night_shift')) faithBonus += 0.32;
    if (this.state.overdriveTimer > 0) faithBonus += 0.4;
    if (this.state.pieTimer > 0) faithBonus += 0.28;
    if (this.hasLaw('dish_resonance')) faithBonus += Math.min(0.42, this.state.activeLaws.length * 0.06);
    if (this.hasLaw('thermal_power') && counts.frostborn > 0 && counts.oil_worker > 0) faithBonus += 0.45;
    if (this.hasLaw('rumor_economy') && this.state.schism > 40) faithBonus += Math.min(0.45, this.state.schism / 220);
    if (this.hasLaw('ice_sculpture') && (this.state.season === 'winter' || this.state.temperature <= 5)) faithBonus += 0.45;
    if (this.state.season === 'autumn') faithBonus += 0.15;
    if (this.state.mapId === 'glacier_basin') faithBonus -= 0.12;

    // Unrest penalty on ★ (citizens stop worshipping when furious!)
    const avgUnrest = (this.state.unrest.left + this.state.unrest.right) * 0.5;
    let unrestPenalty = 1;
    if (avgUnrest > 50) {
      const rawDrop = ((avgUnrest - 50) / 50) * 0.42;
      unrestPenalty = 1 - (this.hasLaw('puppet_council') ? rawDrop * 0.5 : rawDrop);
    }

    const faithMult = Math.max(0.55, Math.min(2.4, 1 + faithBonus)) * unrestPenalty;

    // Entropy synergies (keep progression lively and rewarding!)
    const distinctSpecies = Object.values(counts).filter((n) => n > 0).length;
    if (this.hasLaw('second_evolution') && distinctSpecies >= 4) entropyRate *= 1.55;
    if (this.hasLaw('strike_entropy') && (this.state.unrest.left > 60 || this.state.unrest.right > 60)) entropyRate *= 1.48;
    if (this.hasLaw('mushroom_soup') && this.state.radiation >= 30) entropyRate *= 1.35;
    if (this.hasLaw('glass_echo') && this.state.eventsResolvedCount > 0) {
      entropyRate *= 1 + Math.min(8, this.state.eventsResolvedCount) * 0.08;
    }
    if (this.state.weather === 'aurora' && this.hasLaw('aurora_worship')) entropyRate *= 1.55;
    if (this.state.bridgeBuilt || this.isSeaFrozen()) entropyRate *= 1.28;
    if (this.hasLaw('strait_rivalry')) entropyRate *= 1.25;
    if (this.hasLaw('beyond_glass')) entropyRate *= 1.35;
    if (this.state.mapId === 'ring_atoll') entropyRate *= 1.14;
    if (this.state.season === 'summer') entropyRate *= 1.15;

    const resonanceEnt = this.hasLaw('dish_resonance') ? 1 + Math.min(0.6, this.state.activeLaws.length * 0.08) : 1;

    if (this.hasLaw('spore_fission') && counts.mutant > 0 && counts.mutant < 18 && Math.random() < 0.16) {
      const m = this.state.citizens.find((c) => c.mutation === 'mutant');
      if (m) this.spawnCitizen('mutant', m.island, m.x + 2, m.y + 2);
    }

    if (this.hasLaw('ghost_board') && counts.ghost >= 8 && Math.random() < 0.06) {
      const pt = this.terrain.pickPointOnIsland(Math.random() < 0.5 ? 'left' : 'right');
      this.spawnBuilding('ppt_tower', this.terrain.islandOf(pt.x), pt.x, pt.y);
    }

    const finalFaith = faithRate * faithMult;
    const finalEntropy = entropyRate * (this.state.overdriveTimer > 0 ? 1.45 : 1) * resonanceEnt;

    this.state.faith += finalFaith;
    this.state.lifetimeFaith += finalFaith;
    this.state.entropy += finalEntropy;

    // Collectible orbs: lower spawn rate so manual magnet collection feels worthwhile
    if (this.state.orbs.length < MAX_ORBS && Math.random() < 0.3) {
      const b = this.state.buildings[Math.floor(Math.random() * this.state.buildings.length)];
      if (b) {
        const isInsight = b.type === 'totem' || b.type === 'cyber_spire' || b.type === 'crater' || Math.random() < 0.42;
        this.spawnOrb(
          b.x + (Math.random() - 0.5) * 10,
          b.y - 4,
          isInsight ? Math.max(3, Math.round(finalEntropy * 0.85)) : Math.max(2, Math.round(finalFaith * 0.45)),
          isInsight ? 'insight' : 'faith',
        );
      }
    }

    if (this.state.smogLevel.left + this.state.smogLevel.right > 0.7) {
      this.smogSeconds += 1;
      if (this.smogSeconds >= 10) this.unlockAchievement('decent_cooling');
    }
    if (counts.ghost >= 2) this.unlockAchievement('no_vacation_after_death');
    if (counts.ghost >= 8) this.unlockAchievement('ghost_majority');
    if (counts.frostborn > 0 && counts.oil_worker > 0) this.unlockAchievement('ice_and_fire');
    if (counts.mutant >= 6) this.unlockAchievement('mycelium_label');
    this.checkSpeciesAchievements();

    // Boats & strait clashes
    this.boatSpawnTick += 1;
    const hasTotem = this.state.buildings.some((b) => b.type === 'totem');
    let boatInterval = hasTotem || this.state.schism > 50 || counts.zealot > 0 ? 6 : 12;
    if (this.hasLaw('smuggler_ferry') || this.state.mapId === 'ring_atoll') {
      boatInterval = Math.max(4, boatInterval - 2);
    }
    if (this.boatSpawnTick >= boatInterval && this.state.boats.length < 4 && !this.isSeaFrozen()) {
      this.boatSpawnTick = 0;
      const from: IslandId = Math.random() < 0.5 ? 'left' : 'right';
      this.launchBoat(from, from === 'left' ? 'right' : 'left');
    }

    if (this.state.bridgeBuilt || this.isSeaFrozen()) {
      this.battleTick += 1;
      if (this.battleTick >= 5) {
        this.battleTick = 0;
        const gain = this.hasLaw('strait_rivalry') ? 10 : 6;
        const midX = (this.terrain.leftDock.x + this.terrain.rightDock.x) * 0.5;
        const midY = (this.terrain.leftDock.y + this.terrain.rightDock.y) * 0.5;
        this.spawnOrb(midX + (Math.random() - 0.5) * 10, midY, gain, 'insight');
        this.spawnBurst(midX, midY, '#fde047', 6, 'spark');
      }
    }
  }

  private checkSpeciesAchievements(): void {
    const distinct = new Set(this.state.citizens.map((c) => c.mutation)).size;
    if (distinct >= 4) this.unlockAchievement('eco_soup');
    if (distinct >= 6) this.unlockAchievement('full_taxonomy');
  }

  private updateCitizens(simDt: number): void {
    const frozen = this.isSeaFrozen();
    const fatigueRate =
      (this.hasLaw('day_night_shift') ? 3.8 : 0.9) *
      (this.state.overdriveTimer > 0 ? 2.1 : 1) *
      (this.state.chillTimer > 0 || this.state.weather === 'aurora' ? 0.2 : 1) *
      (this.hasLaw('mushroom_soup') && this.state.radiation >= 30 ? 0.65 : 1);

    for (let i = this.state.citizens.length - 1; i >= 0; i--) {
      const c = this.state.citizens[i];
      if (c.heldByGod) continue;

      if (c.mutation !== 'ghost' && c.mutation !== 'cyborg') {
        const smogPenalty = this.hasLaw('smog_adapt') ? 0 : this.state.smogLevel[c.island] * 2.0;
        c.fatigue += (fatigueRate + smogPenalty) * simDt;
        if (c.fatigue >= 100) {
          this.killCitizen(c, false);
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
        if ((this.state.bridgeBuilt || frozen) && Math.random() < 0.25) {
          const other: IslandId = c.island === 'left' ? 'right' : 'left';
          const pt = this.terrain.pickPointOnIsland(other);
          c.targetX = pt.x;
          c.targetY = pt.y;
        } else {
          const ang = Math.random() * Math.PI * 2;
          const r = 6 + Math.random() * 14;
          const nx = c.x + Math.cos(ang) * r;
          const ny = c.y + Math.sin(ang) * r;
          if (this.terrain.isWalkable(nx, ny, this.state.bridgeBuilt, frozen)) {
            c.targetX = nx;
            c.targetY = ny;
          }
        }
      } else {
        const winterSlow = this.state.season === 'winter' && c.mutation !== 'frostborn' ? 0.85 : 1;
        const spdMult =
          (this.state.overdriveTimer > 0 ? 1.55 : 1) *
          (c.mutation === 'arc' || c.mutation === 'cyborg' ? 1.3 : 1) *
          winterSlow;
        const step = c.speed * spdMult * simDt;
        const nx = c.x + (dx / dist) * step;
        const ny = c.y + (dy / dist) * step;
        if (this.terrain.isWalkable(nx, ny, this.state.bridgeBuilt, frozen) || c.mutation === 'ghost') {
          c.x = nx;
          c.y = ny;
          c.island = this.terrain.islandOf(c.x);
          c.stepPhase += simDt * 10;
          c.state = c.mutation === 'ghost' ? 'float' : 'walk';
        } else {
          c.targetX = c.x;
          c.targetY = c.y;
        }
      }
    }
  }

  private updateBoats(simDt: number): void {
    for (let i = this.state.boats.length - 1; i >= 0; i--) {
      const b = this.state.boats[i];
      b.progress += simDt * b.speed;
      const fromPt = b.from === 'left' ? this.terrain.leftDock : this.terrain.rightDock;
      const toPt = b.to === 'left' ? this.terrain.leftDock : this.terrain.rightDock;
      const t = Math.min(1, b.progress);
      b.x = fromPt.x + (toPt.x - fromPt.x) * t;
      b.y = fromPt.y + (toPt.y - fromPt.y) * t + Math.sin(t * Math.PI) * (b.from === 'left' ? -5 : 5);

      if (b.progress >= 1) {
        this.state.stats.boatsArrived += 1;
        const ent = this.hasLaw('strait_rivalry') ? 14 : 8;
        this.spawnOrb(b.x, b.y - 3, ent, 'insight');
        if (this.hasLaw('smuggler_ferry')) {
          this.spawnOrb(b.x + 3, b.y - 2, 4, 'faith');
        }
        this.spawnBurst(b.x, b.y, '#fde047', 6, 'spark');
        this.unlockAchievement('cross_island_migration');
        if (this.state.stats.boatsArrived >= 4) this.unlockAchievement('left_right_feud');
        if (this.state.stats.boatsArrived >= 8) this.unlockAchievement('strait_melee');
        this.state.boats.splice(i, 1);
      }
    }
  }

  private updateOrbs(simDt: number): void {
    for (let i = this.state.orbs.length - 1; i >= 0; i--) {
      const o = this.state.orbs[i];
      o.life -= simDt;
      o.x += o.vx * simDt;
      o.y += o.vy * simDt;
      o.vx *= 0.94;
      o.vy *= 0.94;
      if (o.life <= 0) {
        // Uncollected orbs only yield 35% so actively magnetizing matters!
        const val = Math.max(1, Math.round(o.value * 0.35));
        if (o.kind === 'insight') this.state.entropy += val;
        else {
          this.state.faith += val;
          this.state.lifetimeFaith += val;
        }
        this.state.orbs.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.state.particles.length - 1; i >= 0; i--) {
      const p = this.state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.state.particles.splice(i, 1);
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

  private updateFloatingAndBubbles(dt: number): void {
    for (let i = this.state.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.state.floatingTexts[i];
      f.life -= dt;
      f.y -= (f.inScreenSpace ? 20 : 7) * dt;
      if (f.life <= 0) this.state.floatingTexts.splice(i, 1);
    }
    for (let i = this.state.speechBubbles.length - 1; i >= 0; i--) {
      const s = this.state.speechBubbles[i];
      s.life -= dt;
      if (s.life <= 0) this.state.speechBubbles.splice(i, 1);
    }
  }

  // ---------- Era Progression & Hidden Ecological Endings (10 Endings Total!) ----------
  private checkEraAndMilestones(): void {
    // 5 mid-era Law picks + 2 era-transition picks = 7 rich build-crafting decisions!
    const midChecks: Array<{ bit: number; entropy: number }> = [
      { bit: 1, entropy: 140 },
      { bit: 2, entropy: 820 },
      { bit: 4, entropy: 2800 },
      { bit: 8, entropy: 4800 },
    ];
    for (const m of midChecks) {
      if ((this.lawMilestoneMask & m.bit) === 0 && this.state.entropy >= m.entropy && this.state.pendingLawChoices.length === 0) {
        this.lawMilestoneMask |= m.bit;
        this.offerLawChoices();
        return;
      }
    }

    if (this.state.rebellion.active) return;

    const currentEra = ERAS[this.state.era];
    if (this.state.entropy >= currentEra.entropyGoal && this.state.era < 3) {
      const nextEra = (this.state.era + 1) as EraIndex;
      this.state.era = nextEra;
      this.state.eraTimeSec = 0;
      this.state.filterRemainingSec = ERAS[nextEra].filterDurationSec;
      this.state.stats.eraCleared += 1;
      this.sfx.playEraUp();
      this.triggerShake(0.25, 4, '#38bdf8');
      this.state.chronicle = `跨入【${ERAS[nextEra].name}】：${ERAS[nextEra].subtitle}`;

      if (nextEra === 3) {
        this.startStageIVRebellion();
      } else {
        this.offerLawChoices();
      }
    }
  }

  private checkHiddenEndings(simDt: number): void {
    if (this.state.phase !== 'running' || this.state.era < 1) return;

    const total = Math.max(1, this.state.citizens.length);
    const frostRatio = this.state.citizens.filter((c) => c.mutation === 'frostborn').length / total;
    const mutantRatio = this.state.citizens.filter((c) => c.mutation === 'mutant').length / total;
    const zealotRatio = this.state.citizens.filter((c) => c.mutation === 'zealot').length / total;
    const pptCount = this.state.buildings.filter((b) => b.type === 'ppt_tower').length;

    this.extremeTimer.ice = this.state.temperature <= -22 && frostRatio >= 0.25 ? this.extremeTimer.ice + simDt : 0;
    if (this.extremeTimer.ice >= 18) {
      this.finishRun('ice_age');
      return;
    }

    this.extremeTimer.heat = this.state.temperature >= 74 ? this.extremeTimer.heat + simDt : 0;
    if (this.extremeTimer.heat >= 16) {
      this.finishRun('heat_evaporation');
      return;
    }

    this.extremeTimer.spore = this.state.radiation >= 85 && mutantRatio >= 0.35 ? this.extremeTimer.spore + simDt : 0;
    if (this.extremeTimer.spore >= 18) {
      this.finishRun('spore_bloom');
      return;
    }

    this.extremeTimer.crusade = this.state.schism >= 92 && zealotRatio >= 0.25 ? this.extremeTimer.crusade + simDt : 0;
    if (this.extremeTimer.crusade >= 18) {
      this.finishRun('crusade_ashes');
      return;
    }

    const maxUnrest = Math.max(this.state.unrest.left, this.state.unrest.right);
    this.extremeTimer.bubble = pptCount >= 4 && maxUnrest >= 78 ? this.extremeTimer.bubble + simDt : 0;
    if (this.extremeTimer.bubble >= 15) {
      this.finishRun('bubble_burst');
    }
  }

  private triggerFilterCalamity(): void {
    const cfg = ERAS[this.state.era];
    this.state.filterRemainingSec = cfg.filterDurationSec;
    this.triggerShake(0.32, 6, '#38bdf8');
    this.sfx.playAlarm();
    const trim = Math.max(1, Math.floor(this.state.citizens.length * 0.22));
    for (let i = 0; i < trim && this.state.citizens.length > 3; i++) {
      this.killCitizen(this.state.citizens[0], false);
    }
    this.state.chronicle = `大过滤器窗口结算：寒潮带走了 ${trim} 名样本，可用【实验室催熟】或新变局提速！`;
    this.pushInfoToast('大过滤器寒潮降临！挑起变局加速跃迁', 'warn');
  }

  private startStageIVRebellion(): void {
    this.state.rebellion.active = true;
    this.state.rebellion.startedAt = this.state.timeSec;
    this.state.glassCracks = 4;
    this.state.dishIntegrity = Math.max(this.state.dishIntegrity, 85);
    this.state.rebellionCoreHp = this.state.rebellionCoreMaxHp;
    this.sfx.playGlassCrack();
    this.sfx.playAlarm();
    this.triggerShake(0.55, 8, '#fb7185');

    this.unlockAchievement('glass_tappable');
    this.state.dockPage = 2;

    this.spawnBuilding('turret', 'left', this.terrain.leftCenter.x + 4, this.terrain.leftCenter.y - 6);
    this.spawnBuilding('turret', 'right', this.terrain.rightCenter.x - 4, this.terrain.rightCenter.y - 6);

    this.spawnRebelUfo('lock2x');
    this.spawnRebelUfo('tilt_dropper');
    this.spawnRebelUfo('attacker');

    this.state.chronicle = '🚨 玻璃崩裂！飞碟冲出培养皿锁死加速键——用落雷或【橡皮擦】压制！';
  }

  private spawnRebelUfo(role: RebelUfo['role']): void {
    const start = this.worldToScreen(WORLD_HALF, WORLD_HALF);
    this.state.ufos.push({
      id: this.nextId('ufo'),
      x: WORLD_HALF,
      y: WORLD_HALF,
      vx: 0,
      vy: 0,
      hp: role === 'attacker' ? 140 : 185,
      maxHp: role === 'attacker' ? 140 : 185,
      radius: 18,
      cooldown: 2.0 + Math.random() * 1.4,
      state: 'emerge',
      wobble: Math.random() * Math.PI * 2,
      role,
      screenX: start.sx,
      screenY: start.sy,
    });
  }

  private updateRebellion(simDt: number): void {
    if (!this.state.rebellion.active) return;

    this.ufoSpawnTick += simDt;
    const aliveUfos = this.state.ufos.filter((u) => u.state !== 'down');
    if (this.ufoSpawnTick > 10.5 && aliveUfos.length < 4) {
      this.ufoSpawnTick = 0;
      const needLock = !aliveUfos.some((u) => u.role === 'lock2x') && !this.state.speed2xLocked;
      this.spawnRebelUfo(needLock ? 'lock2x' : 'attacker');
    }

    const w = this.dish.viewWidth;
    const dishBottom = this.dish.cy + this.dish.radius;

    for (let i = this.state.ufos.length - 1; i >= 0; i--) {
      const u = this.state.ufos[i];
      if (u.state === 'down') {
        this.state.ufos.splice(i, 1);
        continue;
      }
      u.wobble += simDt * 3.6;

      let tx = this.dish.cx + Math.cos(u.wobble * 0.6) * (this.dish.radius * 0.72);
      let ty = this.dish.cy - this.dish.radius * 0.65 + Math.sin(u.wobble) * 16;

      if (u.role === 'lock2x') {
        tx = w - 48 + Math.sin(u.wobble) * 8;
        ty = dishBottom - 8 + Math.cos(u.wobble * 1.2) * 5;
      } else if (u.role === 'tilt_dropper') {
        tx = 88 + Math.sin(u.wobble * 1.1) * 10;
        ty = dishBottom + 16 + Math.cos(u.wobble) * 5;
      }

      u.screenX += (tx - u.screenX) * Math.min(1, simDt * 2.6);
      u.screenY += (ty - u.screenY) * Math.min(1, simDt * 2.6);

      if (Math.hypot(tx - u.screenX, ty - u.screenY) < 18 && u.state === 'emerge') {
        u.state = 'attack';
        if (u.role === 'lock2x' && !this.state.speed2xLocked) {
          this.state.speed2xLocked = true;
          if (this.state.speedMultiplier === 2 || this.state.speedMultiplier === 3) {
            this.state.speedMultiplier = 1;
          }
          this.addSpeechBubble(u.screenX - 24, u.screenY - 22, pickContextLine('rebel'), true, true);
          this.sfx.playAlarm();
        } else if (u.role === 'tilt_dropper' && !this.state.tiltedDropperId) {
          this.state.tiltedDropperId = 'oil';
          this.addSpeechBubble(u.screenX, u.screenY - 22, pickContextLine('rebel'), true, true);
        }
      }

      u.cooldown -= simDt;
      if (u.cooldown <= 0) {
        u.cooldown = u.role === 'attacker' ? 2.6 : 4.5;
        this.state.missiles.push({
          id: this.nextId('msl'),
          x: u.screenX,
          y: u.screenY,
          vx: 0,
          vy: -40,
          targetX: this.pointer.down ? this.pointer.screenX : this.dish.cx + (Math.random() - 0.5) * 120,
          targetY: this.pointer.down ? this.pointer.screenY : this.dish.cy + (Math.random() - 0.5) * 100,
          speed: 112,
          life: 2.6,
          radius: 4,
          fromUfoId: u.id,
        });
      }
    }

    const armorReduce = Math.max(0.2, 1 - this.state.labUpgrades.glass_armor * 0.16);
    for (let i = this.state.missiles.length - 1; i >= 0; i--) {
      const m = this.state.missiles[i];
      m.life -= simDt;
      const dx = m.targetX - m.x;
      const dy = m.targetY - m.y;
      const d = Math.hypot(dx, dy);
      if (d > 2) {
        m.x += (dx / d) * m.speed * simDt;
        m.y += (dy / d) * m.speed * simDt;
      }
      if (d < 10 || m.life <= 0) {
        this.state.dishIntegrity = Math.max(0, this.state.dishIntegrity - 2.2 * armorReduce);
        this.triggerShake(0.12, 3, '#fb7185');
        this.state.missiles.splice(i, 1);
      }
    }

    this.state.rebellion.progress = 1 - this.state.rebellionCoreHp / this.state.rebellionCoreMaxHp;
    if (this.state.rebellionCoreHp <= 0) {
      const total = Math.max(1, this.state.citizens.length);
      const ghosts = this.state.citizens.filter((c) => c.mutation === 'ghost').length;
      const cyborgs = this.state.citizens.filter((c) => c.mutation === 'cyborg').length;
      const spires = this.state.buildings.filter((b) => b.type === 'cyber_spire').length;
      const lowUnrest = Math.max(this.state.unrest.left, this.state.unrest.right) <= 25;

      let ending: EndingType = 'master';
      if (ghosts / total >= 0.35) ending = 'ghost_takeover';
      else if (cyborgs / total >= 0.3 && spires >= 2) ending = 'cyber_singularity';
      else if (this.state.weather === 'aurora' && lowUnrest) ending = 'quiet_ascension';

      this.finishRun(ending);
    } else if (this.state.dishIntegrity <= 0) {
      this.finishRun('caged');
    }
  }

  private damageUfo(ufo: RebelUfo, dmg: number, isHeavy: boolean): void {
    ufo.hp -= dmg;
    this.addFloatingText(ufo.screenX, ufo.screenY - 14, `-${dmg}`, isHeavy ? '#f9a8d4' : '#fde047', true);
    this.damageRebellionCore(Math.round(dmg * 0.9), WORLD_HALF, WORLD_HALF);
    if (ufo.hp <= 0) {
      ufo.state = 'down';
      this.state.stats.ufosDestroyed += 1;
      this.state.rebellion.defeatedUfos += 1;
      this.addFaith(28, WORLD_HALF, WORLD_HALF, true);
      if (ufo.role === 'lock2x') {
        this.state.speed2xLocked = false;
        this.unlockAchievement('hands_off_2x');
        this.addFloatingText(ufo.screenX, ufo.screenY - 26, '加速已解锁!', '#4ade80', true);
      }
      if (ufo.role === 'tilt_dropper') this.state.tiltedDropperId = null;
    }
  }

  private damageRebellionCore(dmg: number, wx: number, wy: number): void {
    this.state.rebellionCoreHp = Math.max(0, this.state.rebellionCoreHp - dmg);
    this.addFloatingText(wx, wy - 10, `压制 -${dmg}`, '#f472b6');
  }

  private finishRun(ending: EndingType): void {
    this.state.phase = 'ending';
    this.state.ending = ending;
    this.state.speed2xLocked = false;
    this.state.tiltedDropperId = null;
    if (!this.state.endingsSeen.includes(ending)) {
      this.state.endingsSeen.push(ending);
    }
    this.unlockAchievement('experiment_complete');
    if (this.state.endingsSeen.length >= 6) {
      this.unlockAchievement('six_specimens');
    }
    this.sfx.playEraUp();
    this.saveMeta();
  }

  // ---------- Helpers ----------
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
      const d = DROPPER_BY_ID[cfg.unlockDropperId];
      rewardLine = `永久解锁滴管：【${d.name}】`;
    }
    this.state.toasts.push({
      id: this.nextId('toast'),
      text: cfg.title,
      subtitle: rewardLine || cfg.desc,
      iconKey: cfg.iconKey,
      isChallenge: cfg.isChallenge,
      tone: cfg.isChallenge ? 'danger' : 'good',
      createdAt: this.state.timeSec,
      duration: 4.2,
    });
    this.sfx.playAchievement(cfg.isChallenge);
    this.adapter.vibrateLight();
    this.saveMeta();
  }

  private pushInfoToast(text: string, tone: 'info' | 'warn' | 'good' | 'danger' = 'info'): void {
    this.state.toasts.push({
      id: this.nextId('toast'),
      text,
      tone,
      createdAt: this.state.timeSec,
      duration: 3.0,
    });
  }

  private spawnCitizen(mutation: MutationType, island: IslandId, x: number, y: number): Citizen | null {
    if (this.state.citizens.length >= this.maxCitizensCap()) return null;
    const pt = this.terrain.isWalkable(x, y, false, false) ? { x, y } : this.terrain.pickPointOnIsland(island);
    const c: Citizen = {
      id: this.nextId('cit'),
      mutation,
      island,
      x: pt.x,
      y: pt.y,
      targetX: pt.x,
      targetY: pt.y,
      speed: 7.2 + Math.random() * 4.2,
      state: mutation === 'ghost' ? 'float' : 'idle',
      timer: Math.random() * 1.0,
      cooldown: 0,
      bornAt: this.state.timeSec,
      hp: 100,
      maxHp: 100,
      fatigue: 0,
      stepPhase: Math.random() * 6,
      heldByGod: false,
    };
    this.state.citizens.push(c);
    return c;
  }

  private mutateCitizen(c: Citizen, to: MutationType): void {
    if (c.mutation === to) return;
    c.mutation = to;
    c.fatigue = 0;
    this.state.stats.mutations += 1;
    this.state.maxMutationLevel[to] = Math.max(this.state.maxMutationLevel[to], 1);
    const col =
      to === 'arc'
        ? '#fde047'
        : to === 'ghost'
          ? '#67e8f9'
          : to === 'mutant'
            ? '#c084fc'
            : to === 'frostborn'
              ? '#93c5fd'
              : to === 'cyborg'
                ? '#38bdf8'
                : '#fb923c';
    this.spawnBurst(c.x, c.y, col, 6, 'spark');
  }

  private killCitizen(c: Citizen, fromBolt: boolean): void {
    const idx = this.state.citizens.indexOf(c);
    if (idx === -1) return;
    this.totalDeaths += 1;

    const hasFurnace = this.state.buildings.some((b) => b.type === 'furnace');
    if (this.hasLaw('ghost_tenure') || hasFurnace || (!fromBolt && this.totalDeaths >= 3)) {
      this.mutateCitizen(c, 'ghost');
      this.addSpeechBubble(
        c.x,
        c.y - 6,
        pickCitizenLine('ghost', this.state.weather, this.state.temperature, 0, this.state.season, this.state.mapId, 0, c.island, this.state.faith),
      );
      this.unlockAchievement('no_vacation_after_death');
      return;
    }

    this.state.citizens.splice(idx, 1);
    this.spawnBurst(c.x, c.y, '#94a3b8', 5, 'smoke');
    if (this.totalDeaths >= 4) this.unlockAchievement('no_vacation_after_death');
  }

  private spawnBuilding(type: BuildingType, island: IslandId, x: number, y: number): Building | null {
    if (this.state.buildings.length >= MAX_BUILDINGS) {
      const oldHutIdx = this.state.buildings.findIndex((b) => b.type === 'hut');
      if (oldHutIdx >= 0) this.state.buildings.splice(oldHutIdx, 1);
      else return null;
    }
    const b: Building = {
      id: this.nextId('bld'),
      type,
      island,
      x,
      y,
      level: 1,
      hp: 100,
      maxHp: 100,
      progress: 1,
      active: true,
    };
    this.state.buildings.push(b);
    this.state.stats.buildingsBuilt += 1;
    return b;
  }

  private launchBoat(from: IslandId, to: IslandId): void {
    const start = from === 'left' ? this.terrain.leftDock : this.terrain.rightDock;
    const end = to === 'left' ? this.terrain.leftDock : this.terrain.rightDock;
    this.state.boats.push({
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

  private spawnOrb(x: number, y: number, value: number, kind: 'faith' | 'insight'): void {
    if (this.state.orbs.length >= MAX_ORBS) return;
    this.state.orbs.push({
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

  private collectOrbsNear(wx: number, wy: number, radius: number): boolean {
    let hit = false;
    const lensMult = (1 + this.state.labUpgrades.lens * 0.28) * (this.hasLaw('double_lens') ? 1.4 : 1);
    for (let i = this.state.orbs.length - 1; i >= 0; i--) {
      const o = this.state.orbs[i];
      if (Math.hypot(o.x - wx, o.y - wy) <= radius) {
        hit = true;
        this.state.stats.orbsCollected += 1;
        const val = Math.max(1, Math.round(o.value * lensMult));
        if (o.kind === 'insight' || (this.hasLaw('double_lens') && Math.random() < 0.25)) {
          this.addEntropy(val, o.x, o.y);
        } else {
          this.addFaith(val, o.x, o.y);
        }
        this.state.orbs.splice(i, 1);
      }
    }
    if (hit) this.sfx.playOrb();
    return hit;
  }

  private findNearestCitizen(wx: number, wy: number, maxDist: number): Citizen | null {
    let best: Citizen | null = null;
    let bestD = maxDist;
    for (const c of this.state.citizens) {
      const d = Math.hypot(c.x - wx, c.y - wy);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  private findUfoAtScreen(sx: number, sy: number, radius: number): RebelUfo | null {
    for (const u of this.state.ufos) {
      if (u.state !== 'down' && Math.hypot(u.screenX - sx, u.screenY - sy) <= radius) return u;
    }
    return null;
  }

  private addFaith(amount: number, wx: number, wy: number, silent = false): void {
    this.state.faith += amount;
    this.state.lifetimeFaith += amount;
    if (!silent) this.addFloatingText(wx, wy - 4, `+${Math.round(amount)}★`, '#fde047');
  }

  private addEntropy(amount: number, wx: number, wy: number): void {
    this.state.entropy += amount;
    this.addFloatingText(wx, wy - 9, `+${Math.round(amount)}◈`, '#38bdf8');
  }

  private checkRivalryGap(): void {
    if (Math.abs(this.state.islandFaith.left - this.state.islandFaith.right) >= 28) {
      this.launchBoat('left', 'right');
      this.launchBoat('right', 'left');
      this.unlockAchievement('left_right_feud');
    }
  }

  private spawnBurst(wx: number, wy: number, color: string, count: number, kind: ParticleKind): void {
    for (let i = 0; i < count; i++) {
      if (this.state.particles.length >= MAX_PARTICLES) this.state.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'smoke' ? 4 + Math.random() * 6 : 12 + Math.random() * 26;
      this.state.particles.push({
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
    if (this.state.floatingTexts.length > 24) this.state.floatingTexts.shift();
    this.state.floatingTexts.push({
      id: this.nextId('ft'),
      x,
      y,
      text,
      color,
      life: 1.15,
      maxLife: 1.15,
      inScreenSpace,
    });
  }

  private addSpeechBubble(x: number, y: number, text: string, danger = false, inScreenSpace = false): void {
    if (this.state.speechBubbles.length >= 3) this.state.speechBubbles.shift();
    this.state.speechBubbles.push({
      id: this.nextId('sb'),
      x,
      y,
      text,
      life: 2.6,
      maxLife: 2.6,
      danger,
      inScreenSpace,
    });
  }

  private triggerShake(sec: number, mag: number, flashColor: string): void {
    this.state.shakeTimer = Math.max(this.state.shakeTimer, sec);
    this.state.shakeMag = Math.max(this.state.shakeMag, mag);
    this.state.flashAlpha = 0.24;
    this.state.flashColor = flashColor;
  }
}
