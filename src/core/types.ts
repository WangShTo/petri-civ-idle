import type { Acts, WarScene } from './acts';

export type DropperId =
  | 'seed_life'
  | 'rain_grain'
  | 'heat_flame'
  | 'chill'
  | 'olive_pact'
  | 'eraser'
  | 'forge_tech'
  | 'war_horn'
  | 'hero_bless'
  | 'bolt'
  | 'bridge'
  | 'quake_wave'
  | 'plague_mist'
  | 'plague_phage'
  | 'mutagen'
  | 'necropolis'
  | 'cyber_patch'
  | 'monolith'
  | 'black_obelisk';

export type MutationType =
  | 'primitive'
  | 'oil_worker'
  | 'ghost'
  | 'arc'
  | 'mutant'
  | 'frostborn'
  | 'cyborg'
  | 'zealot';

export type TechStage = 0 | 1 | 2 | 3 | 4;

export type BiomeId = 'plain' | 'forest' | 'mountain' | 'desert' | 'tundra';

export type ActiveDrawer = 'none' | 'miracles' | 'realm' | 'altar' | 'chronicle' | 'menu';

export type InteractionMode = 'cast' | 'hand';

export interface FactionFusionInfo {
  withFaction: FactionId;
  withBiome: BiomeId;
  name: string;
  icon: string;
  traitBadge: string;
  yearFormed: number;
}

export type InspectTarget =
  | { kind: 'faction'; faction: FactionId }
  | { kind: 'citizen'; citizenId: string }
  | null;

export type DiplomacyState = 'neutral' | 'trade' | 'allied' | 'war';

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

export type LawCategory = 'map' | 'crisis' | 'route';

export type LawId =
  // Map-specific contextual decrees
  | 'pangea_border_walls'
  | 'archipelago_armada'
  | 'atoll_sacred_tithe'
  | 'volcanic_obsidian_forge'
  | 'glacier_ice_granary'
  | 'fungal_symbiosis_pact'
  // Live crisis / situation decrees
  | 'crisis_open_granaries'
  | 'crisis_war_conscription'
  | 'crisis_peace_charter'
  | 'crisis_quarantine_edict'
  | 'crisis_colonial_expansion'
  | 'crisis_imperial_centralize'
  | 'crisis_federal_autonomy'
  | 'crisis_firebreak_guild'
  // Civilization route & playstyle decrees
  | 'route_golden_trade'
  | 'route_iron_hegemony'
  | 'route_steam_revolution'
  | 'route_mech_ascension'
  | 'route_soul_rites'
  | 'route_spore_covenant'
  | 'route_hero_epic'
  | 'route_storm_baptism'
  | 'route_aurora_festival'
  | 'route_beyond_sky';

export type AchievementId =
  | 'genesis_spark'
  | 'bountiful_rain'
  | 'heat_and_frost'
  | 'forge_age'
  | 'steam_awakening'
  | 'mech_horizon'
  | 'gold_vein_choice'
  | 'black_gold_rush'
  | 'first_alliance'
  | 'coalition_war'
  | 'blood_on_field'
  | 'mourn_the_fallen'
  | 'world_unified'
  | 'rebel_uprising'
  | 'hero_born'
  | 'hero_envoy'
  | 'sky_machine_drop'
  | 'spore_heresy'
  | 'ice_fire_clash'
  | 'earth_shatter'
  | 'tsunami_survivor'
  | 'land_raiser'
  | 'surgical_hand'
  | 'plague_doctor'
  | 'herd_immunity'
  | 'ghost_whisper'
  | 'frozen_march'
  | 'wonder_builder'
  | 'long_chronicle'
  | 'all_seasons'
  | 'world_wanderer'
  | 'decree_architect'
  | 'fate_weaver'
  | 'relic_seeker'
  | 'six_epics'
  | 'first_ending'
  | 'biome_fusion'
  | 'cross_biome_spark';

export type AchievementBranch = 'evolve' | 'rivalry' | 'mutate' | 'rebel';

export type EraIndex = TechStage;

export type EndingType =
  | 'eternal_empire'
  | 'golden_federation'
  | 'star_voyage'
  | 'crusade_ashes'
  | 'rebel_shatter'
  | 'cyber_singularity'
  | 'spore_bloom'
  | 'ghost_takeover'
  | 'ice_age'
  | 'heat_evaporation'
  | 'cataclysm_deluge'
  | 'extinction'
  | 'master'
  | 'caged'
  | 'nuclear_winter';

export interface EndingConfig {
  id: EndingType;
  title: string;
  tag: string;
  desc: string;
  hint: string;
  color: string;
}

export type StoryFlag =
  | 'gold_trade'
  | 'gold_wonder'
  | 'gold_alliance'
  | 'oil_steam'
  | 'oil_weapons'
  | 'oil_sealed'
  | 'relic_decoded'
  | 'relic_worshipped'
  | 'miners_exploited'
  | 'spore_crusade'
  | 'spore_symbiotic'
  | 'sky_awoken'
  | 'empire_crowned'
  | 'rebel_sparked';

export type DishEventId =
  // Real-Time Live Crisis Events
  | 'crisis_famine_raid'
  | 'crisis_plague_outbreak'
  | 'crisis_border_war'
  | 'crisis_wildfire_panic'
  | 'crisis_hero_coronation'
  | 'crisis_civil_riot'
  | 'crisis_overpopulation'
  | 'crisis_unification_coronation'
  | 'crisis_rebel_secession'
  | 'crisis_earthquake_omen'
  | 'crisis_tsunami_surge'
  // Discovery & Evolution Story Chains (Stone -> Iron -> Steam -> Mech)
  | 'disc_gold_vein'
  | 'disc_gold_aftermath'
  | 'disc_black_gold_oil'
  | 'disc_steam_smoke'
  | 'disc_ancient_mech'
  | 'disc_iron_meteor'
  | 'disc_ancient_codex'
  | 'disc_sacred_spring'
  // Species & Hero Drag-Drop Linkage Events
  | 'drag_hero_envoy'
  | 'drag_sky_machine'
  | 'drag_spore_heresy'
  | 'drag_ghost_haunt'
  | 'drag_ice_fire_miracle'
  // Diplomacy & World Living Events
  | 'diplo_coalition_call'
  | 'diplo_trade_caravan'
  | 'diplo_border_marriage'
  | 'diplo_prophet_omen'
  | 'diplo_harvest_feast'
  | 'diplo_war_memorial'
  | 'diplo_sky_crack_whisper'
  // Natural Biome & Cross-Biome Linkage + Alliance Fusion Events
  | 'biome_forest_wildfire_spread'
  | 'biome_mountain_meltwater'
  | 'biome_desert_sandstorm_oil'
  | 'biome_tundra_ice_bridge'
  | 'biome_plain_locust_plague'
  | 'biome_drag_culture_clash'
  | 'diplo_alliance_fusion'
  | 'legacy_ruins';

export type GamePhase = 'menu' | 'running' | 'filter' | 'ending';

export type ToastTone = 'info' | 'good' | 'warn' | 'danger';

export type ParticleKind = 'pixel' | 'smoke' | 'spark' | 'ring' | 'flash' | 'text' | 'firework';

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
  | 'mourn'
  | 'celebrate'
  | 'float';

export type CitizenRole =
  | 'villager'
  | 'farmer'
  | 'builder'
  | 'soldier'
  | 'priest'
  | 'trader'
  | 'rebel';

export type CarryItem = 'none' | 'grain' | 'wood' | 'spear' | 'torch' | 'crate' | 'banner' | 'candle' | 'rifle';

export type BoatState = 'outbound' | 'docked' | 'returning';

export type UfoState = 'emerge' | 'hover' | 'attack' | 'falling' | 'down';

export interface FactionInfo {
  id: FactionId;
  name: string;
  color: string;
}

export interface TerrainMod {
  kind: 'fissure' | 'submerge' | 'uplift' | 'mycelium' | 'scorch' | 'reclaim';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  radius: number;
}

export interface ProjectileFx {
  id: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  progress: number; // 0..1
  speed: number;
  kind: 'arrow' | 'laser' | 'cannon';
  color: string;
}

export interface SlashFx {
  id: string;
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface TsunamiWave {
  id: string;
  originX: number;
  originY: number;
  dirX: number;
  dirY: number;
  pos: number; // distance traveled from edge
  maxPos: number;
  width: number;
  appliedSubmerge: boolean;
}

export interface EraserCleanZone {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface DecreeBeamFx {
  color: string;
  title: string;
  timer: number;
  maxTimer: number;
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
  hunger: number;
  fatigue: number;
  infected: number;
  immune: boolean;
  kills: number;
  workDone: number;
  legendName?: string;
  legendTitle?: string;
  stepPhase: number;
  heldByGod: boolean;
  homeId?: string;
  illness?: { house: string; mode: 'homebound' | 'indoors' };
  avoidHouseUntil?: number;
  sceneAction?: 'rally' | 'supply' | 'march' | 'battle' | 'wounded' | 'retreat' | 'mourn' | 'repair' | 'worship' | 'evacuate' | 'deliver' | 'avoid';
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
  label?: string;
}

export interface FireSpot {
  id: string;
  x: number;
  y: number;
  intensity: number;
  life: number;
  spreadCooldown: number;
  tutorial?: boolean;
}

export interface ActiveWar {
  scene?: WarScene;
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

export interface RunMilestone {
  kind: 'prayer' | 'alliance' | 'fusion' | 'legacy';
  factions: FactionId[];
  text: string;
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

export type VillagePrayer = { x: number; y: number; faction: FactionId } & (
  | { kind: 'fire'; fireId: string }
  | { kind: 'grain' }
);

export interface RunLegacy {
  name: string;
  mapId: MapId;
  ending: EndingType;
}

export interface ChartedRoute {
  region: number;
  startX: number;
  startY: number;
}

export interface SeaExpedition extends ChartedRoute {
  faction: FactionId;
  progress: number;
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
  primaryFaction?: FactionId;
  secondaryFaction?: FactionId;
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
  playHint: string;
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
  category: LawCategory;
  tag: string;
  desc: string;
  immediateEffect: string;
  flavor: string;
  color: string;
  iconKey: string;
  mapOnly?: MapId;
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
  legacy: RunLegacy | null;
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
  alliancesFormed: number;
  quakesTriggered: number;
  tsunamisTriggered: number;
  totalPlaySec: number;
}

export interface RebellionState {
  active: boolean;
  startedAt: number | null;
  defeatedUfos: number;
  progress: number;
}

export interface DishSlotState {
  acts: Acts;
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
  factionTech: Record<FactionId, TechStage>;
  factionTechXp: Record<FactionId, number>;
  factionMorale: Record<FactionId, number>; // 0..100
  factionBiomes: Record<FactionId, BiomeId>;
  factionFusions: Partial<Record<FactionId, FactionFusionInfo>>;
  relations: Record<string, DiplomacyState>;
  allianceTrust: Record<string, number>; // 0..100 trust for alliance fusion
  biomeEventCooldown: number;
  iceStraitTimer: number;
  unifiedBy: FactionId | null;
  unifiedYears: number;
  rebelFaction: FactionId | null;
  celebrationTimer: number;
  mourningTimer: number;
  terrainMods: TerrainMod[];
  projectiles: ProjectileFx[];
  slashes: SlashFx[];
  tsunamis: TsunamiWave[];
  cleanZones: EraserCleanZone[];
  decreeBeam: DecreeBeamFx | null;
  activeWar: ActiveWar | null;
  fires: FireSpot[];
  prayer: VillagePrayer | null;
  prayerCooldown: number;
  legacySite: { x: number; y: number } | null;
  followedFaction: FactionId | null;
  milestones: RunMilestone[];
  chartedRoutes: ChartedRoute[];
  expedition: SeaExpedition | null;
  floodTimer: number;
  famineActive: boolean;
  plagueActive: boolean;
  riotActive: boolean;
  overcrowded: boolean;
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
  extremeTimer: { ice: number; heat: number; spore: number; crusade: number; deluge: number; golden: number };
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
  activeDishIndex: number;
  unlockedDishSlots: number;
  dishes: DishSlotState[];
  pipetteSample: PipetteSample | null;

  // Mirror of active dish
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
  factionTech: Record<FactionId, TechStage>;
  factionBiomes: Record<FactionId, BiomeId>;
  factionFusions: Partial<Record<FactionId, FactionFusionInfo>>;
  relations: Record<string, DiplomacyState>;
  iceStraitTimer: number;
  unifiedBy: FactionId | null;
  rebelFaction: FactionId | null;
  celebrationTimer: number;
  mourningTimer: number;
  activeWar: ActiveWar | null;
  fires: FireSpot[];
  projectiles: ProjectileFx[];
  slashes: SlashFx[];
  tsunamis: TsunamiWave[];
  cleanZones: EraserCleanZone[];
  decreeBeam: DecreeBeamFx | null;
  floodTimer: number;
  famineActive: boolean;
  plagueActive: boolean;
  riotActive: boolean;
  overcrowded: boolean;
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

  speedMultiplier: SpeedMultiplier;
  speed2xLocked: boolean;
  tiltedDropperId: DropperId | null;
  dockPage: 0 | 1 | 2 | 3;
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

  // Interactive 5-step onboarding & v7.0 Lightracer-inspired minimalist UI state
  tutorialStep: number; // 0 = off, 1..4 = hands-on interactive guided steps
  activeDrawer: ActiveDrawer;
  realmDrawerTab: 'biomes' | 'worlds';
  chronicleDrawerTab: 'log' | 'ach' | 'endings';
  interactionMode: InteractionMode;
  inspectTarget: InspectTarget;
  camX: number; // world coordinates camera center
  camY: number;
  camZoom: number; // 1.0 (full circular dish) .. 2.6 (close-up pixel detail)
  guideModalOpen: boolean;
  achModalOpen: boolean;
  upgradeModalOpen: boolean;
  mapModalOpen: boolean;
  mapModalMode: 'switch' | 'new_dish';
  envDetailExpanded: boolean;
  chronicleExpanded: boolean;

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
