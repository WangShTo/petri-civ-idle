export type DropperId =
  | 'spark'
  | 'rain_grain'
  | 'oil'
  | 'totem'
  | 'chill'
  | 'eraser'
  | 'bolt'
  | 'mutagen'
  | 'bridge'
  | 'rumor'
  | 'pie'
  | 'overdrive'
  | 'pipette'
  | 'plague_phage'
  | 'ghost_furnace'
  | 'cyber_patch'
  | 'meteor'
  | 'monolith';

export type MutationType =
  | 'primitive'
  | 'oil_worker'
  | 'ghost'
  | 'arc'
  | 'mutant'
  | 'frostborn'
  | 'cyborg'
  | 'zealot';

export type BuildingType =
  | 'hut'
  | 'farm'
  | 'watchtower'
  | 'tomb'
  | 'bonfire'
  | 'refinery'
  | 'totem'
  | 'ppt_tower'
  | 'furnace'
  | 'bridge_post'
  | 'turret'
  | 'crater'
  | 'cyber_spire'
  | 'spore_hive'
  | 'monolith';

export type WeatherType = 'clear' | 'acid_rain' | 'smog_fog' | 'aurora' | 'mag_storm' | 'blizzard';

export type MapId =
  | 'pangea_tribes'
  | 'four_archipelago'
  | 'ring_atoll'
  | 'volcanic_rift'
  | 'glacier_shatter'
  | 'fungal_network';

export type FactionId = 'alpha' | 'beta' | 'gamma' | 'delta';

export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter' | 'anomaly';

export type SpeedMultiplier = 0 | 0.5 | 1 | 2 | 3;

export type LabUpgradeId =
  | 'thermostat'
  | 'lens'
  | 'injector'
  | 'scanner'
  | 'glass_armor'
  | 'catalyst';

export type MetaUpgradeId =
  | 'meta_granary'
  | 'meta_rain'
  | 'meta_immunity'
  | 'meta_eraser'
  | 'meta_legend'
  | 'meta_star_seed';

export type LawId =
  | 'day_night_shift'
  | 'ghost_tenure'
  | 'smog_adapt'
  | 'strait_rivalry'
  | 'arc_baptism'
  | 'hollow_landmark'
  | 'air_drop_lore'
  | 'iron_arms'
  | 'beyond_glass'
  | 'frozen_strait'
  | 'spore_fission'
  | 'acid_tax'
  | 'rumor_economy'
  | 'second_evolution'
  | 'aurora_worship'
  | 'meteor_tourism'
  | 'thermal_power'
  | 'strike_entropy'
  | 'ghost_board'
  | 'dish_resonance'
  | 'star_austerity'
  | 'smuggler_ferry'
  | 'mushroom_soup'
  | 'double_lens'
  | 'overtime_dividend'
  | 'ice_sculpture'
  | 'glass_echo'
  | 'puppet_council';

export type AchievementId =
  | 'first_flame'
  | 'borrow_fire'
  | 'chimney_taller'
  | 'no_vacation_after_death'
  | 'smite_test'
  | 'draw_first'
  | 'lights_still_on'
  | 'decent_cooling'
  | 'left_right_feud'
  | 'cross_island_migration'
  | 'glass_tappable'
  | 'experiment_complete'
  | 'meteor_test'
  | 'weather_officer'
  | 'eco_soup'
  | 'long_observer'
  | 'rumor_faster'
  | 'strait_melee'
  | 'ice_and_fire'
  | 'mushroom_dish'
  | 'cold_adapted'
  | 'flesh_beta'
  | 'full_taxonomy'
  | 'hands_off_2x'
  | 'ghost_majority'
  | 'subzero_party'
  | 'mycelium_label'
  | 'six_specimens'
  | 'map_hopper'
  | 'season_chaos'
  | 'lab_investor'
  | 'star_broke'
  | 'box_opener'
  | 'law_reroller'
  | 'event_veteran'
  | 'speed_demon';

export type AchievementBranch = 'evolve' | 'rivalry' | 'mutate' | 'rebel';

export type EraIndex = 0 | 1 | 2 | 3;

export type EndingType =
  | 'master'
  | 'caged'
  | 'extinction'
  | 'ghost_takeover'
  | 'ice_age'
  | 'spore_bloom'
  | 'cyber_singularity'
  | 'crusade_ashes'
  | 'heat_evaporation'
  | 'bubble_burst'
  | 'quiet_ascension';

export interface EndingConfig {
  id: EndingType;
  title: string;
  tag: string;
  desc: string;
  hint: string;
  color: string;
}

export type StoryFlag =
  | 'meteor_cult'
  | 'meteor_lab'
  | 'workers_ignored'
  | 'ghost_union'
  | 'spore_fed'
  | 'spore_networked'
  | 'glass_replied'
  | 'smuggler_pact'
  | 'monolith_contested';

export type DishEventId =
  // 6 Real-Time Dish Crisis Events (triggered directly by live dish conditions!)
  | 'crisis_famine_raid'
  | 'crisis_plague_outbreak'
  | 'crisis_border_war'
  | 'crisis_wildfire_panic'
  | 'crisis_hero_coronation'
  | 'crisis_civil_riot'
  // Chain 1: 陨铁神教线 (3 stages)
  | 'metal_shard'
  | 'chain_relic_schism'
  | 'chain_orbital_signal'
  // Chain 2: 罢工与幽灵工会线 (3 stages)
  | 'worker_petition'
  | 'union_strike'
  | 'chain_ghost_boardroom'
  // Chain 3: 荧光菌丝觉醒线 (3 stages)
  | 'spore_bloom_hint'
  | 'spore_cuisine'
  | 'chain_mycelium_hive'
  // Chain 4: 玻璃外的目光线 (3 stages)
  | 'glass_whisper'
  | 'fourth_wall_letter'
  | 'chain_dish_telescope'
  // Chain 5: 跨族黑市帝国线 (3 stages)
  | 'island_trade_fair'
  | 'strait_smuggler'
  | 'chain_star_bank'
  // Standalone & Map-distinct events
  | 'strait_frost'
  | 'ghost_inspector'
  | 'dish_resonance_hum'
  | 'meteor_tourist_boom'
  | 'acid_cloud_front'
  | 'neon_leak'
  | 'rumor_mill_surge'
  | 'aurora_omen'
  | 'prophet_crab'
  | 'midnight_radio'
  | 'double_sun_lamp'
  | 'relic_auction'
  | 'cyber_bug'
  | 'cold_snap_tea'
  | 'glass_condensation';

export type GamePhase = 'menu' | 'running' | 'filter' | 'ending';

export type ToastTone = 'info' | 'good' | 'warn' | 'danger';

export type ParticleKind = 'pixel' | 'smoke' | 'spark' | 'ring' | 'flash' | 'text';

export type CitizenState =
  | 'idle'
  | 'walk'
  | 'forage'
  | 'build'
  | 'pray'
  | 'warm'
  | 'trade'
  | 'fight'
  | 'flee'
  | 'riot'
  | 'float';

export type CitizenRole =
  | 'villager'
  | 'farmer'
  | 'builder'
  | 'soldier'
  | 'priest'
  | 'trader'
  | 'rebel';

export type CarryItem = 'none' | 'grain' | 'wood' | 'spear' | 'torch' | 'crate' | 'sign';

export type BoatState = 'outbound' | 'docked' | 'returning';

export type UfoState = 'emerge' | 'hover' | 'attack' | 'falling' | 'down';

export interface FactionInfo {
  id: FactionId;
  name: string;
  color: string;
}

export interface Citizen {
  id: string;
  mutation: MutationType;
  faction: FactionId;
  role: CitizenRole;
  carry: CarryItem;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  state: CitizenState;
  timer: number;
  cooldown: number;
  attackCooldown: number;
  bornAt: number;
  hp: number;
  maxHp: number;
  hunger: number; // 0..100 (>=75 starving, >=100 dies)
  fatigue: number;
  infected: number; // 0 = healthy, >0 = contagious plague progress (0..100)
  immune: boolean; // permanent plague immunity after recovery / phage
  kills: number;
  workDone: number;
  legendName?: string;
  legendTitle?: string;
  stepPhase: number;
  heldByGod: boolean;
}

export interface Building {
  id: string;
  type: BuildingType;
  faction: FactionId;
  x: number;
  y: number;
  level: number;
  hp: number;
  maxHp: number;
  progress: number;
  active: boolean;
  label?: string; // e.g., legend name on tomb
}

export interface FireSpot {
  id: string;
  x: number;
  y: number;
  intensity: number; // 0.5 .. 1.6
  life: number;
  spreadCooldown: number;
}

export interface ActiveWar {
  attacker: FactionId;
  defender: FactionId;
  reason: string;
  timer: number;
  killsA: number;
  killsB: number;
}

export interface ChronicleEntry {
  year: number;
  season: SeasonType;
  text: string;
  tone: ToastTone;
}

export interface EraGoal {
  id: string;
  label: string;
  current: number;
  target: number;
  done: boolean;
  rewardFaith: number;
  rewardEntropy: number;
}

export interface PendingEventBanner {
  eventId: DishEventId;
  title: string;
  summary: string;
  primaryFaction?: FactionId;
  secondaryFaction?: FactionId;
  timeLeft: number;
  maxTime: number;
  urgent: boolean;
}

export interface LegendRecord {
  name: string;
  title: string;
  factionName: string;
  mapName: string;
  year: number;
  deed: string;
}

export interface Boat {
  id: string;
  from: FactionId;
  to: FactionId;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  progress: number;
  speed: number;
  cargo: number;
  kind: 'trade' | 'war';
  state: BoatState;
}

export interface Orb {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'faith' | 'insight' | 'ghost';
  collected: boolean;
}

export interface AnomalyDrop {
  id: string;
  x: number;
  y: number;
  kind: 'crate' | 'crystal' | 'bottle' | 'spore_pod' | 'core';
  life: number;
  maxLife: number;
  bobPhase: number;
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: ParticleKind;
  gravity?: number;
}

export interface RebelUfo {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  cooldown: number;
  state: UfoState;
  wobble: number;
  role: 'lock2x' | 'tilt_dropper' | 'attacker';
  screenX: number;
  screenY: number;
}

export interface Missile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  speed: number;
  life: number;
  radius: number;
  fromUfoId?: string;
}

export interface EraserStrokePoint {
  sx: number;
  sy: number;
  life: number;
}

export interface ToastItem {
  id: string;
  text: string;
  subtitle?: string;
  iconKey?: string;
  isChallenge?: boolean;
  tone: ToastTone;
  createdAt: number;
  duration: number;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  inScreenSpace?: boolean;
}

export interface SpeechBubble {
  id: string;
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  danger?: boolean;
  inScreenSpace?: boolean;
}

export interface PipetteSample {
  mutation: MutationType;
  infected: boolean;
  sourceMapId: MapId;
  sourceDishIdx: number;
  label: string;
}

export interface QueuedDishEvent {
  eventId: DishEventId;
  delaySec: number;
  reason: string;
}

export interface DropperConfig {
  id: DropperId;
  name: string;
  shortName: string;
  costFaith: number;
  cooldownSec: number;
  unlockAchId?: AchievementId;
  unlockEra?: EraIndex;
  desc: string;
  comboHint: string;
  color: string;
}

export interface MapConfig {
  id: MapId;
  name: string;
  shortName: string;
  topologyTag: string;
  tagline: string;
  traitDesc: string;
  factions: FactionInfo[];
  baseTemp: number;
  baseRadiation: number;
  accentColor: string;
  liquidName: string;
  hasWater: boolean;
}

export interface SeasonConfig {
  id: SeasonType;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  tempOffset: number;
  desc: string;
}

export interface LabUpgradeConfig {
  id: LabUpgradeId;
  name: string;
  shortName: string;
  desc: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
  color: string;
  isConsumable?: boolean;
}

export interface MetaUpgradeConfig {
  id: MetaUpgradeId;
  name: string;
  shortName: string;
  desc: string;
  baseCost: number;
  costStep: number;
  maxLevel: number;
  color: string;
}

export interface LawConfig {
  id: LawId;
  name: string;
  desc: string;
  flavor: string;
  color: string;
  iconKey: string;
}

export interface AchievementConfig {
  id: AchievementId;
  branch: AchievementBranch;
  title: string;
  desc: string;
  isChallenge: boolean;
  unlockDropperId?: DropperId;
  parentId?: AchievementId;
  iconKey: string;
}

export interface EraConfig {
  index: EraIndex;
  name: string;
  entropyGoal: number;
  filterDurationSec: number;
  subtitle: string;
  objectiveHint: string;
}

export interface DishEventChoice {
  id: string;
  label: string;
  effectSummary: string;
  costFaith?: number;
  mapOnly?: MapId;
  chainNextTag?: string;
}

export interface DishEventConfig {
  id: DishEventId;
  title: string;
  desc: string;
  chainLabel?: string;
  isCrisis?: boolean;
  defaultChoiceId?: string;
  preferredMaps?: MapId[];
  mapTwists?: Partial<Record<MapId, string>>;
  choices: DishEventChoice[];
}

export interface ResolvedEventView {
  id: DishEventId;
  title: string;
  desc: string;
  chainLabel?: string;
  mapTwist?: string;
  primaryFaction?: FactionId;
  secondaryFaction?: FactionId;
  choices: DishEventChoice[];
}

export interface MetaProgress {
  version: number;
  unlockedAchievements: AchievementId[];
  unlockedDroppers: DropperId[];
  endingsSeen: EndingType[];
  mapsPlayed: MapId[];
  lastMapId: MapId;
  tutorialDone: boolean;
  totalRuns: number;
  bestYear: number;
  totalYearsAllRuns: number;
  labPoints: number;
  metaUpgrades: Record<MetaUpgradeId, number>;
  hallOfFame: LegendRecord[];
}

export interface GameStats {
  drops: number;
  dropsByDropper: Record<DropperId, number>;
  thunderStrikes: number;
  orbsCollected: number;
  buildingsBuilt: number;
  buildingsLost: number;
  boatsArrived: number;
  mutations: number;
  ufosDestroyed: number;
  glassTaps: number;
  eraCleared: number;
  combosTriggered: number;
  crossDishTransfers: number;
  warsFought: number;
  plaguesCured: number;
  firesExtinguished: number;
  totalPlaySec: number;
}

export interface RebellionState {
  active: boolean;
  startedAt: number | null;
  defeatedUfos: number;
  progress: number;
}

/**
 * Snapshot of one live Petri Dish on the multi-dish workbench (up to 3 running simultaneously!).
 */
export interface DishSlotState {
  slotIndex: number;
  mapId: MapId;
  season: SeasonType;
  seasonTimer: number;
  seasonsExperienced: SeasonType[];
  timeSec: number;
  year: number;
  era: EraIndex;
  eraTimeSec: number;
  filterRemainingSec: number;
  entropy: number;
  factionPower: Record<FactionId, number>;
  factionFood: Record<FactionId, number>;
  factionAlive: Record<FactionId, boolean>;
  factionTerritory: Record<FactionId, FactionId>;
  activeWar: ActiveWar | null;
  fires: FireSpot[];
  floodTimer: number;
  famineActive: boolean;
  plagueActive: boolean;
  riotActive: boolean;
  extinctionTimer: number;
  disastersSurvived: number;
  peakPopulation: number;
  eraGoals: EraGoal[];
  chronicleLog: ChronicleEntry[];
  liveStatusLine: string;
  smogLevel: number;
  bridgeBuilt: boolean;
  overdriveTimer: number;
  chillTimer: number;
  pieTimer: number;
  temperature: number;
  radiation: number;
  unrest: number;
  schism: number;
  weather: WeatherType;
  weatherTimer: number;
  activeEvent: DishEventId | null;
  activeEventPrimaryFaction?: FactionId;
  activeEventSecondaryFaction?: FactionId;
  pendingEventBanner: PendingEventBanner | null;
  lastRealEventSec: number;
  seenEvents: DishEventId[];
  storyFlags: StoryFlag[];
  queuedEvents: QueuedDishEvent[];
  eventsResolvedCount: number;
  citizens: Citizen[];
  buildings: Building[];
  boats: Boat[];
  orbs: Orb[];
  anomalies: AnomalyDrop[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  speechBubbles: SpeechBubble[];
  ufos: RebelUfo[];
  missiles: Missile[];
  glassCracks: number;
  dishIntegrity: number;
  rebellion: RebellionState;
  rebellionCoreHp: number;
  rebellionCoreMaxHp: number;
  chronicle: string;
  comboBanner: { text: string; color: string; timer: number } | null;
  lawMilestoneMask: number;
  extremeTimer: { ice: number; heat: number; spore: number; crusade: number; bubble: number };
  passiveTick: number;
  boatSpawnTick: number;
  battleTick: number;
  disasterTick: number;
  ufoSpawnTick: number;
  chatterTick: number;
  eventTick: number;
  anomalyTick: number;
  smogSeconds: number;
}

export interface GameState {
  version: number;
  phase: GamePhase;
  // Multi-Dish Workbench (up to 3 live dishes!)
  activeDishIndex: number;
  unlockedDishSlots: number;
  dishes: DishSlotState[];
  pipetteSample: PipetteSample | null;

  // Mirror of active dish fields for seamless rendering & inspection
  mapId: MapId;
  season: SeasonType;
  seasonTimer: number;
  seasonsExperienced: SeasonType[];
  timeSec: number;
  year: number;
  era: EraIndex;
  eraTimeSec: number;
  filterRemainingSec: number;
  entropy: number;
  factionFood: Record<FactionId, number>;
  factionAlive: Record<FactionId, boolean>;
  factionTerritory: Record<FactionId, FactionId>;
  activeWar: ActiveWar | null;
  fires: FireSpot[];
  floodTimer: number;
  famineActive: boolean;
  plagueActive: boolean;
  riotActive: boolean;
  extinctionTimer: number;
  disastersSurvived: number;
  eraGoals: EraGoal[];
  chronicleLog: ChronicleEntry[];
  liveStatusLine: string;
  smogLevel: number;
  bridgeBuilt: boolean;
  overdriveTimer: number;
  chillTimer: number;
  pieTimer: number;
  temperature: number;
  radiation: number;
  unrest: number;
  schism: number;
  weather: WeatherType;
  weatherTimer: number;
  activeEvent: DishEventId | null;
  activeEventPrimaryFaction?: FactionId;
  activeEventSecondaryFaction?: FactionId;
  pendingEventBanner: PendingEventBanner | null;
  seenEvents: DishEventId[];
  storyFlags: StoryFlag[];
  eventsResolvedCount: number;
  anomaliesOpened: number;
  glassCracks: number;
  dishIntegrity: number;
  rebellion: RebellionState;
  rebellionCoreHp: number;
  rebellionCoreMaxHp: number;
  chronicle: string;
  comboBanner: { text: string; color: string; timer: number } | null;

  // Shared Lab State
  speedMultiplier: SpeedMultiplier;
  speed2xLocked: boolean;
  tiltedDropperId: DropperId | null;
  dockPage: 0 | 1 | 2;
  achBranchTab: AchievementBranch;
  upgradeModalTab: 'run' | 'meta';
  confirmResetMeta: boolean;
  faith: number;
  lifetimeFaith: number;
  labPoints: number;
  lastRunLabPointsEarned: number;
  metaUpgrades: Record<MetaUpgradeId, number>;
  hallOfFame: LegendRecord[];
  endingsSeen: EndingType[];
  mapsPlayed: MapId[];
  totalRuns: number;
  selectedDropper: DropperId | null;
  dropperCooldowns: Record<DropperId, number>;
  unlockedDroppers: DropperId[];
  labUpgrades: Record<LabUpgradeId, number>;
  lawRerollCount: number;
  activeLaws: LawId[];
  pendingLawChoices: LawId[];

  // Modals & Onboarding
  tutorialStep: number; // 0 = off, 1..4 = interactive guided steps
  guideModalOpen: boolean;
  achModalOpen: boolean;
  upgradeModalOpen: boolean;
  mapModalOpen: boolean;
  mapModalMode: 'switch' | 'new_dish';
  envDetailExpanded: boolean;
  chronicleExpanded: boolean;

  // Entities of active dish (direct references to active DishSlotState arrays)
  citizens: Citizen[];
  buildings: Building[];
  boats: Boat[];
  orbs: Orb[];
  anomalies: AnomalyDrop[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  speechBubbles: SpeechBubble[];
  ufos: RebelUfo[];
  missiles: Missile[];
  eraserTrail: EraserStrokePoint[];

  toasts: ToastItem[];
  unlockedAchievements: AchievementId[];
  achievementProgress: Record<AchievementId, number>;
  maxMutationLevel: Record<MutationType, number>;
  stats: GameStats;
  shakeTimer: number;
  shakeMag: number;
  flashAlpha: number;
  flashColor: string;
  ending: EndingType | null;
  muted: boolean;
  paused: boolean;
  nextEntityId: number;
}
