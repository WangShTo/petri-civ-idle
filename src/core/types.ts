export type DropperId =
  | 'spark'
  | 'oil'
  | 'totem'
  | 'bolt'
  | 'bridge'
  | 'ghost_furnace'
  | 'pie'
  | 'overdrive'
  | 'chill'
  | 'eraser'
  | 'mutagen'
  | 'weather_seed'
  | 'cyber_patch'
  | 'meteor'
  | 'rumor';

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
  | 'bonfire'
  | 'refinery'
  | 'totem'
  | 'ppt_tower'
  | 'furnace'
  | 'bridge_post'
  | 'turret'
  | 'crater'
  | 'cyber_spire'
  | 'spore_hive';

export type WeatherType = 'clear' | 'acid_rain' | 'smog_fog' | 'aurora' | 'mag_storm' | 'blizzard';

export type MapId =
  | 'twin_islands'
  | 'ring_atoll'
  | 'volcanic_rift'
  | 'glacier_basin'
  | 'fungal_swamp';

export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter' | 'anomaly';

export type SpeedMultiplier = 0 | 0.5 | 1 | 2 | 3;

export type LabUpgradeId =
  | 'thermostat'
  | 'lens'
  | 'injector'
  | 'scanner'
  | 'glass_armor'
  | 'catalyst';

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

export type DishEventId =
  | 'metal_shard'
  | 'strait_frost'
  | 'worker_petition'
  | 'ghost_inspector'
  | 'dish_resonance_hum'
  | 'meteor_tourist_boom'
  | 'acid_cloud_front'
  | 'neon_leak'
  | 'spore_bloom_hint'
  | 'rumor_mill_surge'
  | 'aurora_omen'
  | 'glass_whisper'
  | 'island_trade_fair'
  | 'prophet_crab'
  | 'midnight_radio'
  | 'double_sun_lamp'
  | 'union_strike'
  | 'spore_cuisine'
  | 'relic_auction'
  | 'cyber_bug'
  | 'cold_snap_tea'
  | 'strait_smuggler'
  | 'clone_mistake'
  | 'glass_condensation'
  | 'algorithm_cult'
  | 'fourth_wall_letter';

export type IslandId = 'left' | 'right';

export type GamePhase = 'menu' | 'running' | 'filter' | 'ending';

export type ToastTone = 'info' | 'good' | 'warn' | 'danger';

export type ParticleKind = 'pixel' | 'smoke' | 'spark' | 'ring' | 'flash' | 'text';

export type CitizenState = 'idle' | 'walk' | 'work' | 'pray' | 'flee' | 'float';

export type BoatState = 'outbound' | 'docked' | 'returning';

export type UfoState = 'emerge' | 'hover' | 'attack' | 'falling' | 'down';

export interface Citizen {
  id: string;
  mutation: MutationType;
  island: IslandId;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  state: CitizenState;
  timer: number;
  cooldown: number;
  bornAt: number;
  hp: number;
  maxHp: number;
  fatigue: number;
  stepPhase: number;
  heldByGod: boolean;
}

export interface Building {
  id: string;
  type: BuildingType;
  island: IslandId;
  x: number;
  y: number;
  level: number;
  hp: number;
  maxHp: number;
  progress: number;
  active: boolean;
}

export interface Boat {
  id: string;
  from: IslandId;
  to: IslandId;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  progress: number;
  speed: number;
  cargo: number;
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

export interface DropperConfig {
  id: DropperId;
  name: string;
  shortName: string;
  costFaith: number;
  cooldownSec: number;
  unlockAchId?: AchievementId;
  desc: string;
  color: string;
}

export interface MapConfig {
  id: MapId;
  name: string;
  shortName: string;
  tagline: string;
  traitDesc: string;
  baseTemp: number;
  baseRadiation: number;
  accentColor: string;
  liquidName: string;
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
}

export interface DishEventChoice {
  id: string;
  label: string;
  hint: string;
  costFaith?: number;
  mapOnly?: MapId;
}

export interface DishEventConfig {
  id: DishEventId;
  title: string;
  desc: string;
  preferredMaps?: MapId[];
  mapTwists?: Partial<Record<MapId, string>>;
  choices: DishEventChoice[];
}

export interface MetaProgress {
  version: number;
  unlockedAchievements: AchievementId[];
  unlockedDroppers: DropperId[];
  endingsSeen: EndingType[];
  mapsPlayed: MapId[];
  lastMapId: MapId;
  totalRuns: number;
  bestYear: number;
  totalYearsAllRuns: number;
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
  totalPlaySec: number;
}

export interface RebellionState {
  active: boolean;
  startedAt: number | null;
  defeatedUfos: number;
  progress: number;
}

export interface GameState {
  version: number;
  phase: GamePhase;
  mapId: MapId;
  season: SeasonType;
  seasonTimer: number;
  seasonsExperienced: SeasonType[];
  timeSec: number;
  year: number;
  speedMultiplier: SpeedMultiplier;
  speed2xLocked: boolean;
  tiltedDropperId: DropperId | null;
  dockPage: 0 | 1 | 2;
  achBranchTab: AchievementBranch;
  confirmResetMeta: boolean;
  era: EraIndex;
  eraTimeSec: number;
  filterRemainingSec: number;
  entropy: number;
  faith: number;
  lifetimeFaith: number;
  growth: number;
  islandFaith: Record<IslandId, number>;
  smogLevel: Record<IslandId, number>;
  bridgeBuilt: boolean;
  overdriveTimer: number;
  chillTimer: number;
  pieTimer: number;
  temperature: number;
  radiation: number;
  unrest: Record<IslandId, number>;
  schism: number;
  weather: WeatherType;
  weatherTimer: number;
  activeEvent: DishEventId | null;
  seenEvents: DishEventId[];
  eventsResolvedCount: number;
  anomaliesOpened: number;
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
  achModalOpen: boolean;
  upgradeModalOpen: boolean;
  mapModalOpen: boolean;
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
  toasts: ToastItem[];
  unlockedAchievements: AchievementId[];
  achievementProgress: Record<AchievementId, number>;
  maxMutationLevel: Record<MutationType, number>;
  stats: GameStats;
  glassCracks: number;
  dishIntegrity: number;
  rebellion: RebellionState;
  rebellionCoreHp: number;
  rebellionCoreMaxHp: number;
  chronicle: string;
  shakeTimer: number;
  shakeMag: number;
  flashAlpha: number;
  flashColor: string;
  ending: EndingType | null;
  muted: boolean;
  paused: boolean;
  nextEntityId: number;
  tutorialSeen: boolean;
}
