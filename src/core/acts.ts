import { getRelation, pushChronicleEntry, setRelation } from './ecosystem';
import { SEA_REGIONS } from './ocean';
import type { SimHost } from './simulation';
import type { DishTerrain } from './terrain';
import type { ActiveWar, Citizen, DishSlotState, DropperId, EndingType, FactionId, MapId } from './types';

type Point = { x: number; y: number };
export type Route = 'oil' | 'sea' | 'faith';
export type Scene = 'fork' | 'oil' | 'sea' | 'faith' | 'reactor' | 'federation' | 'oracle' | 'launch' | 'heat' | 'tree' | 'wreck' | 'atoll' | 'fill';
export type StructureKind = 'pump' | 'port' | 'sanctuary' | 'reactor' | 'elevator' | 'core' | 'heater' | 'tree' | 'wreck' | 'wonder' | 'obelisk' | 'scrubber';
export interface Landmark extends Point { kind: StructureKind; faction: FactionId; built: number }
export interface Decision extends Point { id: Scene; faction: FactionId }
interface StoryBeat { year: number; text: string }
interface Project { faction: FactionId; target: Point; progress: number; ending: EndingType; kind: 'ark' | 'reactor' | 'defense' }
interface SickHouse extends Point { id: string; faction: FactionId; food: number; courier?: string }
interface Scar extends Point { life: number; kind: 'burn' | 'crop' | 'vine'; building?: string }
export interface WarScene {
  phase: 'rally' | 'march' | 'battle' | 'aftermath';
  elapsed: number;
  muster: Point;
  target: Point;
  objective?: string;
  path: Point[];
  soldiers: string[];
  defenders: string[];
  supplies: string[];
  losses: Point[];
  supply: number;
  stopped: boolean;
  result?: 'taken' | 'held' | 'truce';
  impact: number;
  transport: 'land' | 'ship';
}
export interface Acts {
  played: number;
  route: Route | null;
  leader: FactionId | null;
  step: number;
  nextAt: number;
  decision: Decision | null;
  completed: string[];
  buildings: Landmark[];
  houses: SickHouse[];
  recovery: Partial<Record<FactionId, number>>;
  scars: Scar[];
  history: StoryBeat[];
  recap: StoryBeat[];
  cause: StoryBeat | null;
  change: StoryBeat | null;
  project: Project | null;
  seaAccess?: 'trade' | 'overpass';
  oracleOath?: 'crusade' | 'dissent';
  outcome: EndingType | null;
  endless: boolean;
  obelisks: { point: Point; faction: FactionId; elapsed: number }[];
  hazard: { kind: 'acid' | 'blockade' | 'cold' | 'vines' | 'radiation' | 'rebuild'; at: Point; faction: FactionId; until: number } | null;
  special: { faction: FactionId; point: Point; kind: 'ghost' | 'cyborg'; readyAt: number }[];
  occupied: Partial<Record<FactionId, { by: FactionId; point: Point; until: number }>>;
  memory?: { reputation: number; witnesses: Record<string, string[]>; cursorReaction: 'fear' | 'cheer' | 'defend' };
  terrainHistory?: { edits: Point[]; physicalLinks: string[] };
}

export const newActs = (): Acts => ({
  played: 0, route: null, leader: null, step: 0, nextAt: 0, decision: null, completed: [], buildings: [],
  houses: [], recovery: {}, scars: [], history: [], recap: [], cause: null, change: null, project: null,
  outcome: null, endless: false, obelisks: [], hazard: null, special: [], occupied: {},
});

export const ACT_NAMES = ['远古薪火', '城邦冷兵器', '蒸汽工业', '现代摩天不夜城', '星际奇点'] as const;
export const ROUTES = { oil: '黑金都市', sea: '海贸生态', faith: '神权奇迹' };
export const WAR_NAMES = { rally: '集结', march: '出征', battle: '交战', aftermath: '战后重建' };
export const MAP_SCENES: Record<MapId, [Scene, StructureKind, Point]> = {
  volcanic_rift: ['oil', 'pump', { x: 113, y: 158 }],
  four_archipelago: ['fill', 'port', { x: 151, y: 158 }],
  glacier_shatter: ['heat', 'core', { x: 160, y: 160 }],
  fungal_network: ['tree', 'tree', { x: 160, y: 150 }],
  pangea_tribes: ['wreck', 'wreck', { x: 160, y: 160 }],
  ring_atoll: ['atoll', 'wonder', { x: 160, y: 88 }],
};

export const SCENES: Record<Scene, { title: string; text: string; options: [string, string][] }> = {
  fork: { title: '三条文明道路', text: '选一条来改变城镇的地标和下一场危机。', options: [
    ['开采黑油', '架油桥 · 油井与炼厂带来车流，也把黑烟吹向邻岸'],
    ['建立海贸', '点灯塔 · 集装箱船开航，海怪会追着船队出现'],
    ['回应神谕', '立圣坛 · 居民将聚集朝拜，祭司会要求下一次试炼'],
  ] },
  oil: { title: '酸雨越过国界', text: '炼厂的烟已经吹到对岸农田。守粮队正在盯着输油桥。', options: [
    ['停炉装净化塔', '黑烟消退，派粮车到邻岸，开启方舟共建'],
    ['继续输油并封锁桥头', '邻岸出兵夺油，争夺这座泵站，战后进入反应炉危机'],
  ] },
  sea: { title: '海怪横在商路上', text: '集装箱船压在外锚地。对岸发来求援。', options: [
    ['护送商船并援助', '标记海怪，清障后商船复航并开启跨岛协商'],
    ['封港改走高架', '放弃外港补给，修桥和花园，将走本地能源方案'],
  ] },
  faith: { title: '圣塔的神谕试炼', text: '祭司要求降雷惩罚对岸，朝拜者已在塔前分成两派。', options: [
    ['降雷授权远征', '对岸着火，圣军出征，战后将面对观天反击'],
    ['拒绝惩罚，护送异议者', '教派分裂迁出城区，开辟共同观天的机会'],
  ] },
  reactor: { title: '反应炉超过警戒线', text: '事故区正在撤离。你决定维持电网还是继续强推核心。', options: [
    ['开泄压阀，保住城市', '炉压回落，街区恢复照明，冲刺赛博不夜城'],
    ['让核心继续增载', '开始疏散，熄灯扩散，终局可能进入核冬废土'],
  ] },
  federation: { title: '联港议会', text: '通航恢复。两岸正在同一座港口等待最后谈判。', options: [
    ['开放港口，共建星际方舟', '两岸联合施工，完成后真实发射'],
    ['保留自治，签署永久航约', '保持两岸港区，启用绿色轨道站'],
  ] },
  oracle: { title: '有人在观天雷达上发现了你', text: '被神谕改变命运的两派都在等待你的最后答复。', options: [
    ['公开回应观天信号', '停止对抗，修建太空电梯并启航'],
    ['拒绝回应，让他们自己决定', '观天阵列转为防空戒备，交涉失败时反抗神权'],
  ] },
  launch: { title: '跨海方舟计划', text: '净化塔已截住黑烟。两岸工程师携带物资赶往桥边。', options: [
    ['共享能源，点火启航', '用净化后的能源造太空电梯和方舟'],
    ['保留能源建设不夜城', '接通城市环形电网，逐街恢复车流和灯火'],
  ] },
  heat: { title: '极寒中的地热井', text: '暴雪让农田停工。中央热源是唯一稳定的取暖点。', options: [
    ['铺设供暖管线', '给各社区建热塔，管线附近的田地复工'],
    ['把热量留给中央农田', '集中供暖；边缘居民迁往暖区，边田休耕'],
  ] },
  tree: { title: '世界树的第四条根', text: '根系把四片林地接在一起。木材商正盯上主根。', options: [
    ['保护主根', '修复根路和受损农田，恢复往来'],
    ['砍伐巨树开工业通道', '出现木材堆和炼厂，藤蔓夺回地面并封路'],
  ] },
  wreck: { title: '挖到坠毁的星舰', text: '盆地深处露出旧船身，里面的反应炉还有电。', options: [
    ['拆封抢救黑科技', '领先一幕，反应炉泄漏并清空邻近工作区'],
    ['封存反应炉，回收外壳', '修起隔离工事，清出安全作业区与零件'],
  ] },
  atoll: { title: '迷雾外的奇观残岛', text: '探险船点亮了海图，有东西挡在残岛与港口之间。', options: [
    ['组织讨伐并回收奇观', '船队改成护航，夺回残岛和稳定的航线'],
    ['绕开残岛，设立安全灯标', '放弃奇观回收，重开一条安全补给线'],
  ] },
  fill: { title: '千岛填海工程', text: '沙洲够浅，现代工程队能把它变成新的市区。', options: [
    ['填海建新区', '海面长出陆地和现代城区，可从陆路进出'],
    ['保留潮滩，修跨岛高架', '保有湿地，车辆与物资改走高架'],
  ] },
};

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const nightAt = (time: number) => (1 - Math.cos(time * Math.PI * 2 / 76)) / 2;
const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export function pathPoint(path: Point[], progress: number): Point {
  const length = path.slice(1).reduce((sum, p, i) => sum + dist(p, path[i]), 0);
  let left = length * Math.max(0, Math.min(1, progress));
  for (let i = 1; i < path.length; i++) {
    const leg = dist(path[i - 1], path[i]);
    if (left <= leg && leg > 0) return lerp(path[i - 1], path[i], left / leg);
    left -= leg;
  }
  return path[path.length - 1];
}

const at = (x: number, y: number): Point => ({ x, y });
const chronicle = (d: DishSlotState, text: string): StoryBeat => {
  const beat = { year: d.year, text };
  d.acts.history.push(beat);
  if (d.acts.history.length > 24) d.acts.history.shift();
  pushChronicleEntry(d, text, 'info');
  return beat;
};

export function addLandmark(d: DishSlotState, kind: StructureKind, faction: FactionId, point: Point): Landmark {
  const found = d.acts.buildings.find((b) => b.kind === kind && b.faction === faction);
  if (found && kind !== 'obelisk') return found;
  const item = { kind, faction, x: point.x, y: point.y, built: d.timeSec };
  d.acts.buildings.push(item);
  return item;
}

export function seedActMap(d: DishSlotState, ter: DishTerrain): void {
  const [scene, landmark, point] = MAP_SCENES[d.mapId];
  if (scene !== 'oil' && scene !== 'fill') addLandmark(d, landmark, ter.factionAt(point.x, point.y), point);
}

function openScene(d: DishSlotState, id: Scene, faction: FactionId, point: Point): void {
  d.acts.decision = { id, faction, ...point };
}

function markCrops(d: DishSlotState, faction: FactionId, kind: Scar['kind'], life: number): void {
  for (const b of d.buildings) if (b.faction === faction && b.type === 'farm') {
    b.hp = Math.max(8, Math.min(b.hp, b.maxHp * 0.45));
    d.acts.scars.push({ x: b.x, y: b.y, life, kind, building: b.id });
  }
}

function scheduleProject(d: DishSlotState, target: Point, faction: FactionId, kind: Project['kind'], ending: EndingType): void {
  d.acts.project = { target, faction, kind, ending, progress: 0 };
}

export function chooseAct(host: SimHost, d: DishSlotState, ter: DishTerrain, index: number): boolean {
  const a = d.acts;
  const choice = a.decision;
  if (!choice || !SCENES[choice.id].options[index]) return false;
  const { id, faction } = choice;
  const home = ter.factionCenters[faction];
  const neighbor = ter.activeFactions.find((f) => f !== faction && d.factionAlive[f]) ?? faction;
  const other = ter.factionCenters[neighbor];
  const selected = chronicle(d, `你选择了「${SCENES[id].options[index][0]}」`);
  a.decision = null;
  a.completed.push(id);
  a.nextAt = d.timeSec + 20;
  if (id === 'fork' || ['oil', 'sea', 'faith', 'reactor', 'federation', 'oracle', 'launch'].includes(id)) a.cause = selected;
  let effect = '';
  switch (id) {
    case 'fork':
      a.route = (['oil', 'sea', 'faith'] as const)[index];
      a.leader = faction;
      a.step = 1;
      host.advanceFactionTech(d, faction, 0, 2);
      if (a.route === 'oil') {
        const pumpPt = lerp(home, ter.factionDocks[faction], 0.42);
        const dryPump = ter.isWalkable(pumpPt.x, pumpPt.y + 8, false)
          ? at(pumpPt.x, pumpPt.y + 8)
          : ter.isWalkable(pumpPt.x, pumpPt.y, false)
            ? pumpPt
            : at(home.x + 10, home.y + 12);
        addLandmark(d, 'pump', faction, dryPump);
        host.spawnBuildingIn(d, 'refinery', faction, home.x - 9, home.y + 23);
        d.bridgeBuilt = true;
        effect = '油泵开机，炼厂投产，输油桥接通两岸';
      } else if (a.route === 'sea') {
        addLandmark(d, 'port', faction, ter.factionDocks[faction]);
        a.seaAccess = 'trade';
        setRelation(d, faction, neighbor, 'trade');
        effect = '灯塔开灯，集装箱商船接通两岸';
      } else {
        addLandmark(d, 'sanctuary', faction, home);
        effect = '圣塔落成，信众开始结队朝拜';
      }
      break;
    case 'oil':
      a.step = 2;
      if (index === 0) {
        a.hazard = null;
        addLandmark(d, 'scrubber', faction, at(home.x - 16, home.y - 12));
        for (const b of d.buildings) if (b.faction === faction && b.type === 'refinery') b.active = false;
        d.acts.scars = d.acts.scars.map((scar) => ({ ...scar, life: Math.min(6, scar.life) }));
        d.smogLevel *= 0.25;
        d.weather = 'clear';
        d.factionFood[neighbor] += 18;
        setRelation(d, faction, neighbor, 'allied');
        effect = '停炉后酸雨减弱，运粮车沿输油桥援助邻岸';
      } else {
        d.factionFood[neighbor] = Math.min(6, d.factionFood[neighbor]);
        host.startWarIn(d, neighbor, faction, '跨桥争夺油站');
        effect = '封锁切断邻岸补给，邻岸军队集结争夺输油站';
      }
      break;
    case 'sea':
      a.step = 2;
      a.hazard = null;
      if (index === 0) {
        setRelation(d, faction, neighbor, 'allied');
        d.factionFood[neighbor] += 20;
        effect = '护航队驱离海怪，让盟船与救援物资通过航道';
      } else {
        d.bridgeBuilt = true;
        a.seaAccess = 'overpass';
        d.boats = d.boats.filter((b) => b.from !== faction && b.to !== faction);
        setRelation(d, faction, neighbor, 'neutral');
        d.factionFood[faction] = Math.max(0, d.factionFood[faction] - 12);
        effect = '外港停泊，跨海高架接替海运，花园城改用本地电源';
      }
      break;
    case 'faith':
      a.step = 2;
      a.oracleOath = index === 0 ? 'crusade' : 'dissent';
      if (index === 0) {
        host.applyTerrainModIn(d, ter, { kind: 'scorch', ...other, radius: 10 });
        a.scars.push({ ...other, life: 45, kind: 'burn' });
        host.spawnBurstIn(d, other.x, other.y, '#facc15', 20, 'spark');
        host.startWarIn(d, faction, neighbor, '神谕授权远征');
        effect = '雷击在对岸烧出焦痕，朝拜者转为圣军出征';
      } else {
        setRelation(d, faction, neighbor, 'trade');
        for (const c of d.citizens.filter((p) => p.faction === faction && p.mutation !== 'zealot').slice(0, 2)) {
          c.faction = neighbor;
          c.x = other.x - 8;
          c.y = other.y + 8;
        }
        effect = '异议者迁入对岸，圣塔所在国分裂成两个聚落';
      }
      break;
    case 'reactor': {
      const reactor = addLandmark(d, 'reactor', faction, at(home.x + 20, home.y + 7));
      if (index === 1) {
        a.hazard = { kind: 'radiation', faction, at: reactor, until: d.timeSec + 170 };
        markCrops(d, faction, 'burn', 100);
      } else a.hazard = null;
      scheduleProject(d, reactor, faction, 'reactor', index === 0 ? 'cyber_singularity' : 'nuclear_winter');
      effect = index === 0 ? '泄压阀开启，抢修队开始逐街恢复电网' : '反应炉超载，农田报废，市民撤往避难所';
      break;
    }
    case 'federation':
      if (index === 0) host.fuseAlliesIn(d, ter, faction, neighbor);
      scheduleProject(d, home, faction, 'ark', index === 0 ? 'star_voyage' : 'golden_federation');
      effect = index === 0 ? '两岸合建星际方舟，码头连夜运送部件' : '各岛保留自治，由联港议会共建轨道站';
      break;
    case 'oracle':
      scheduleProject(d, home, faction, index === 0 ? 'ark' : 'defense', index === 0 ? 'star_voyage' :
        a.oracleOath === 'crusade' ? 'crusade_ashes' : 'rebel_shatter');
      effect = index === 0 ? '观天阵列转为航标，信使运送太空电梯部件' : '两派各自武装，防空阵地开始瞄准观天信号';
      break;
    case 'launch': {
      const site = index === 0 ? home : addLandmark(d, 'reactor', faction, at(home.x + 20, home.y + 7));
      scheduleProject(d, site, faction, index === 0 ? 'ark' : 'reactor', index === 0 ? 'star_voyage' : 'cyber_singularity');
      effect = index === 0 ? '清洁能源接入船坞，方舟进入装配' : '两岸合建大电网，夜间车流和楼窗逐街恢复';
      break;
    }
    case 'heat':
      a.hazard = index === 0 ? null : { kind: 'cold', faction, at: choice, until: d.timeSec + 75 };
      for (const f of index === 0 ? ter.activeFactions : [faction]) {
        const p = ter.factionCenters[f];
        addLandmark(d, 'heater', f, at(p.x + 11, p.y - 3));
      }
      effect = index === 0 ? '地热接通各部落供暖塔，农田重开' : '中央获得热量，边缘村民带粮转往地热井';
      break;
    case 'tree':
      a.hazard = index === 0 ? null : { kind: 'vines', faction, at: choice, until: d.timeSec + 55 };
      d.bridgeBuilt = index === 0;
      if (index === 1) {
        host.spawnBuildingIn(d, 'refinery', faction, home.x + 12, home.y + 18);
        markCrops(d, faction, 'vine', 48);
      }
      effect = index === 0 ? '根桥得到修护，树下驿路重新开放' : '炼厂开始消耗木材，逆生藤封锁根桥并侵入农田';
      break;
    case 'wreck':
      if (index === 0) {
        host.advanceFactionTech(d, faction, 0, 2);
        a.hazard = { kind: 'radiation', faction, at: choice, until: d.timeSec + 40 };
        d.radiation += 20;
        markCrops(d, faction, 'burn', 36);
      } else {
        host.spawnBuildingIn(d, 'watchtower', faction, choice.x + 12, choice.y - 6);
        d.factionFood[faction] += 10;
      }
      effect = index === 0 ? '星舰舱门打开，工业跨代，半片城区撤出辐射圈' : '反应炉封存，警戒塔保护回收队运出零件';
      break;
    case 'atoll':
      a.hazard = null;
      addLandmark(d, 'port', faction, ter.factionDocks[faction]);
      if (index === 0) {
        host.spawnBuildingIn(d, 'monolith', faction, choice.x + 10, choice.y);
        host.advanceFactionTech(d, faction, 40);
      } else setRelation(d, faction, neighbor, 'trade');
      effect = index === 0 ? '船队收回奇观残岛，树起海上航标' : '灯标开辟绕行航道，商船恢复补给';
      break;
    case 'fill':
      if (index === 0) {
        const bank = { ...ter.factionDocks[faction] };
        host.applyTerrainModIn(d, ter, { kind: 'reclaim', x: choice.x, y: choice.y, x2: bank.x, y2: bank.y, radius: 10 });
        host.applyTerrainModIn(d, ter, { kind: 'reclaim', x: choice.x, y: choice.y, radius: 26 });
        host.spawnBuildingIn(d, 'hut', faction, choice.x, choice.y);
        host.spawnBuildingIn(d, 'hut', faction, choice.x - 8, choice.y + 6);
        host.spawnBuildingIn(d, 'hut', faction, choice.x + 8, choice.y + 4);
      } else d.bridgeBuilt = true;
      effect = index === 0 ? '新陆地长出住宅区并与原岛连成一体' : '架起跨岛高架，保留潮滩并开通车辆线路';
      break;
  }
  const change = chronicle(d, effect);
  if (a.cause === selected) a.change = change;
  host.spawnBurstIn(d, choice.x, choice.y, '#fde68a', 18, 'spark');
  host.addFloatingTextIn(d, choice.x, choice.y, effect.split('，')[0], '#fef3c7');
  return true;
}

export function tickActs(host: SimHost, d: DishSlotState, ter: DishTerrain, dt: number, realDt: number): void {
  const a = d.acts;
  a.played += realDt;
  for (const h of a.houses) {
    if (!d.citizens.some((c) => c.illness?.house === h.id && c.infected > 0)) {
      if (!a.recovery[h.faction]) a.recovery[h.faction] = 8;
      h.food = 0;
    }
  }
  a.houses = a.houses.filter((h) => d.citizens.some((c) => c.illness?.house === h.id && c.infected > 0));
  for (const f of ter.activeFactions) {
    const time = a.recovery[f];
    if (time) a.recovery[f] = Math.max(0, time - dt);
  }
  for (const scar of a.scars) {
    scar.life -= dt;
    if (scar.life <= 0 && scar.building) {
      const b = d.buildings.find((building) => building.id === scar.building);
      if (b) b.hp = Math.max(b.hp, b.maxHp * 0.82);
    }
  }
  a.scars = a.scars.filter((s) => s.life > 0);
  for (const f of ter.activeFactions) {
    const hold = a.occupied[f];
    if (hold && hold.until <= d.timeSec) delete a.occupied[f];
  }

  updateWar(host, d, ter, dt);
  for (const o of a.obelisks) {
    o.elapsed += dt;
    if (o.elapsed < 6) continue;
    host.advanceFactionTech(d, o.faction, 0, 3);
    if (d.mapId === 'volcanic_rift') d.bridgeBuilt = true;
    host.spawnBurstIn(d, o.point.x, o.point.y, '#d8b4fe', 26, 'spark');
    chronicle(d, '黑色方尖碑完成共鸣，朝拜者返城启用公路、摩天楼和装甲工坊');
  }
  a.obelisks = a.obelisks.filter((o) => o.elapsed < 6);
  for (const job of a.special) {
    if (job.readyAt > d.timeSec) continue;
    if (job.kind === 'ghost') {
      host.spawnCitizenIn(d, ter, 'ghost', job.faction, job.point.x + 5, job.point.y, 'villager');
      chronicle(d, '守墓人完成引魂仪式，幽灵从墓前现身');
    } else {
      const candidate =
        d.citizens.find((c) => c.faction === job.faction && c.mutation === 'primitive' && c.role !== 'soldier' && c.infected <= 0) ??
        d.citizens.find((c) => c.faction === job.faction && c.mutation !== 'cyborg' && c.mutation !== 'ghost' && c.infected <= 0);
      if (!candidate) continue;
      candidate.x = job.point.x;
      candidate.y = job.point.y + 5;
      host.mutateCitizenIn(d, candidate, 'cyborg');
      chronicle(d, '义体工坊完成首位志愿者的改造');
    }
    host.spawnBurstIn(d, job.point.x, job.point.y, '#67e8f9', 14, 'spark');
  }
  a.special = a.special.filter((j) => j.readyAt > d.timeSec);

  if (a.hazard && a.hazard.until <= d.timeSec) {
    if (a.hazard.kind === 'vines') d.bridgeBuilt = true;
    a.hazard = null;
  }
  if (d.citizens.length === 0 && d.extinctionTimer > 6) recoverWorld(host, d, ter);
  const extreme = d.temperature <= -17 || d.temperature >= 56;
  d.extremeTimer.heat = extreme ? d.extremeTimer.heat + dt : 0;
  if (extreme && d.extremeTimer.heat >= 12 && !a.hazard) {
    const f = ter.activeFactions.find((fac) => d.factionAlive[fac]) ?? ter.activeFactions[0];
    const p = ter.factionCenters[f];
    a.hazard = { kind: 'rebuild', at: p, faction: f, until: d.timeSec + 26 };
    markCrops(d, f, d.temperature > 0 ? 'burn' : 'crop', 26);
    chronicle(d, '极端气候摧毁耕地，幸存者带着工具返回重建');
    d.extremeTimer.heat = 0;
  }
  if (host.state.tutorialStep > 0) return;
  const hostFaction = ter.activeFactions.find((f) => d.factionAlive[f]) ?? ter.activeFactions[0];
  const leader = a.leader ?? (d.followedFaction && d.factionAlive[d.followedFaction] ? d.followedFaction : hostFaction);
  const home = ter.factionCenters[leader];
  const rival = ter.activeFactions.find((f) => f !== leader && d.factionAlive[f]) ?? leader;
  const [mapScene, , mapPoint] = MAP_SCENES[d.mapId];
  if (!a.decision && !a.completed.includes(mapScene) && mapScene !== 'oil') {
    const ready = mapScene === 'fill' ? d.factionTech[leader] >= 3 : mapScene === 'atoll' ? d.chartedRoutes.length > 0 : d.timeSec >= 18;
    if (ready) {
      const mapFaction = mapScene === 'fill' || mapScene === 'atoll' ? leader : ter.factionAt(mapPoint.x, mapPoint.y);
      const discovery = mapScene === 'atoll' ? SEA_REGIONS[d.chartedRoutes[0].region] : null;
      const site = discovery ? at(160 + (discovery.x - 160) * 0.46, 160 + (discovery.y - 160) * 0.46) : mapPoint;
      openScene(d, mapScene, mapFaction, site);
      if (mapScene === 'heat') a.hazard = { kind: 'cold', faction: mapFaction, at: mapPoint, until: d.timeSec + 180 };
      if (mapScene === 'atoll') {
        a.hazard = { kind: 'blockade', faction: mapFaction, at: site, until: d.timeSec + 180 };
        const ruin = a.buildings.find((b) => b.kind === 'wonder');
        if (ruin) Object.assign(ruin, site);
      }
    }
  }
  if (!a.route && !a.decision && !d.activeWar && (d.timeSec >= 55 || d.era >= 2)) openScene(d, 'fork', leader, home);
  if (a.route && a.step === 1 && d.timeSec >= a.nextAt) {
    host.advanceFactionTech(d, leader, 0, 3);
    if (!a.decision) {
      if (a.route === 'oil') {
        const p = ter.factionCenters[rival];
        a.hazard = { kind: 'acid', at: p, faction: rival, until: d.timeSec + 180 };
        markCrops(d, rival, 'crop', 65);
        d.weather = 'acid_rain';
        d.weatherTimer = 180;
        openScene(d, 'oil', leader, p);
      } else if (a.route === 'sea') {
        const p = lerp(ter.factionDocks[leader], ter.factionDocks[rival], 0.47);
        a.hazard = { kind: 'blockade', at: p, faction: leader, until: d.timeSec + 180 };
        openScene(d, 'sea', leader, p);
      } else openScene(d, 'faith', leader, home);
    }
  }
  if (a.step === 2 && !a.decision && (!d.activeWar || d.activeWar.scene?.phase === 'aftermath') && d.timeSec >= a.nextAt) {
    a.step = 3;
    let next: Scene = 'oracle';
    if (a.route === 'oil') next = a.buildings.some((b) => b.kind === 'scrubber') ? 'launch' : 'reactor';
    if (a.route === 'sea') next = getAllianceForScene(d, leader, rival) ? 'federation' : 'reactor';
    openScene(d, next, leader, home);
  }
  const p = a.project;
  if (!p || a.outcome || a.endless) return;
  // Construction can play out during the minimum session, with the final launch/activation held visibly at the pad.
  if (a.played < 180 && p.progress >= 0.78) return;
  const prior = p.progress;
  p.progress = Math.min(1, p.progress + dt / 36);
  if (p.kind === 'ark' && p.progress >= 0.3 && !a.buildings.some((b) => b.kind === 'elevator' && b.faction === p.faction)) {
    host.advanceFactionTech(d, p.faction, 0, 4);
    addLandmark(d, 'elevator', p.faction, p.target);
  }
  if (prior < 0.58 && p.progress >= 0.58) {
    a.change = chronicle(d, p.kind === 'ark' ? '太空电梯接入方舟，首批部件经轨道升降舱交付' :
      p.kind === 'defense' ? '试探性雷达扫描遭到拦截，瞄准灯转向天空' :
      p.ending === 'nuclear_winter' ? '反应炉喷出黑尘，街区停工并切断照明' : '工程队启用备用电网，灯光沿公路恢复');
  }
  if (p.progress >= 1) {
    a.outcome = p.ending;
    const consequence = p.kind === 'ark' ? '方舟点火并成功进入轨道' : p.kind === 'defense' ? '地面的防空阵列开火，教派决裂' :
      p.ending === 'nuclear_winter' ? '核心失控，核尘吞没街区' : '城市电网恢复，霓虹逐街重新亮起';
    const final = chronicle(d, consequence);
    if (a.cause && a.change) a.recap = [a.cause, a.change, final];
    host.finishRun(p.ending);
  }
}

export function interveneInFinale(host: SimHost, d: DishSlotState, kind: DropperId, point: Point): void {
  const a = d.acts;
  const p = a.project;
  if (!p || a.endless || p.progress >= 0.83 || dist(p.target, point) > 38) return;
  if (p.kind === 'reactor' && kind === 'chill' && p.ending === 'nuclear_winter') {
    p.ending = 'cyber_singularity';
    a.hazard = null;
    for (const s of a.scars) if (dist(s, p.target) < 60) s.life = Math.min(s.life, 16);
    a.cause = chronicle(d, '你在反应炉超载时施放寒霜');
    a.change = chronicle(d, '炉压回落，撤离队转为抢修队');
  } else if (p.kind === 'defense' && kind === 'olive_pact') {
    p.kind = 'ark';
    p.ending = 'star_voyage';
    p.progress = Math.min(0.5, p.progress);
    a.cause = chronicle(d, '你向已启动的防空阵列施放盟约');
    a.change = chronicle(d, '炮口解除锁定，阵列转为太空导航');
  } else if (p.kind === 'ark' && kind === 'rain_grain' && p.progress < 0.78) {
    d.factionFood[p.faction] += 13;
    p.progress = Math.min(0.78, p.progress + 0.08);
    a.cause = chronicle(d, '你给方舟工地降下甘霖');
    a.change = chronicle(d, '饥饿的工人返岗把补给送上升降舱');
  } else return;
  host.spawnBurstIn(d, p.target.x, p.target.y, '#8ef6e5', 19, 'ring');
}

function getAllianceForScene(d: DishSlotState, a: FactionId, b: FactionId): boolean {
  return getRelation(d, a, b) === 'allied' || d.acts.history.some((x) => x.text.includes('护航队驱离'));
}

export function recoverWorld(host: SimHost, d: DishSlotState, ter: DishTerrain): void {
  const f = ter.activeFactions[0];
  const site = ter.factionCenters[f];
  d.acts.hazard = { kind: 'rebuild', at: site, faction: f, until: d.timeSec + 22 };
  d.factionAlive[f] = true;
  d.factionTerritory[f] = f;
  if (!d.buildings.some((b) => b.faction === f && b.type === 'farm')) host.spawnBuildingIn(d, 'farm', f, site.x + 8, site.y);
  host.spawnBuildingIn(d, 'bonfire', f, site.x, site.y);
  d.factionFood[f] = Math.max(d.factionFood[f], 36);
  for (let i = 0; i < 4; i++) host.spawnCitizenIn(d, ter, 'primitive', f, site.x + i * 2, site.y + 7, 'villager');
  d.extinctionTimer = 0;
  chronicle(d, '绝境求生：避难者返回旧营，重燃篝火并修复农田');
}

export function createWar(d: DishSlotState, ter: DishTerrain, w: ActiveWar): WarScene {
  const source = ter.factionCenters[w.attacker];
  const oil = w.reason.includes('油') ? d.acts.buildings.find((b) => b.kind === 'pump' && b.faction === w.defender) : undefined;
  const objective = d.buildings.find((b) => b.faction === w.defender && b.type === (oil ? 'refinery' : 'farm'));
  const target = oil ?? objective ?? ter.factionCenters[w.defender];
  const muster = at(source.x, source.y + 10);
  const from = ter.factionDocks[w.attacker];
  const to = ter.factionDocks[w.defender];
  const land = Array.from({ length: 20 }, (_, i) => lerp(muster, target, i / 20)).every((p) => ter.isWalkable(p.x, p.y, false));
  const transport = land || d.bridgeBuilt ? 'land' : 'ship';
  const path = land ? [muster, target] : [muster, from, to, target];
  const a = d.citizens.filter((c) => c.faction === w.attacker && c.infected <= 0);
  const b = d.citizens.filter((c) => c.faction === w.defender && c.infected <= 0);
  return {
    phase: 'rally', elapsed: 0, muster, target: at(target.x, target.y), objective: objective?.id, path, supply: 0, impact: 0,
    soldiers: a.slice(0, Math.min(12, Math.max(2, Math.ceil(a.length * 0.55)))).map((c) => c.id),
    defenders: b.slice(0, Math.min(9, Math.max(2, Math.ceil(b.length * 0.45)))).map((c) => c.id),
    supplies: a.slice(-2).filter((c) => a.indexOf(c) >= Math.max(2, Math.ceil(a.length * 0.55))).map((c) => c.id),
    losses: [], stopped: false, transport,
  };
}

function beginAftermath(host: SimHost, d: DishSlotState, w: ActiveWar, s: WarScene, result: NonNullable<WarScene['result']>): void {
  s.phase = 'aftermath';
  s.elapsed = 0;
  s.result = result;
  setRelation(d, w.attacker, w.defender, result === 'truce' ? 'allied' : 'neutral');
  if (result === 'taken') {
    const loot = Math.min(d.factionFood[w.defender], 22);
    d.factionFood[w.defender] -= loot;
    d.factionFood[w.attacker] += loot;
    d.acts.occupied[w.defender] = { by: w.attacker, point: s.target, until: d.timeSec + 64 };
    markCrops(d, w.defender, 'crop', 42);
  }
  if (s.losses.length) d.mourningTimer = 10;
  if (s.losses.length) host.unlockAchievement('mourn_the_fallen');
  const text = result === 'taken' ? '战后：目标被占领，失地一方缺粮，村民开始修房' :
    result === 'held' ? '战后：守军保住目标，伤员撤回，村民修复受损房屋' : '双方接受停战，物资分给双方平民，军队撤回';
  chronicle(d, text);
  host.recordDisasterSurvived(d);
}

export function interveneInWar(host: SimHost, d: DishSlotState, kind: DropperId, point: Point): void {
  const war = d.activeWar;
  const s = war?.scene;
  if (!war || !s || s.phase === 'aftermath') return;
  const near = dist(point, s.muster) < 37 || dist(point, s.target) < 37 || (s.phase === 'march' && dist(point, pathPoint(s.path, s.elapsed / 11)) < 30);
  if (!near) return;
  if (kind === 'olive_pact' || (kind === 'rain_grain' && s.phase === 'rally' && !war.reason.includes('油'))) {
    if (s.phase === 'rally') {
      d.factionFood[war.attacker] += 9;
      d.factionFood[war.defender] += 9;
      beginAftermath(host, d, war, s, 'truce');
    } else {
      s.stopped = true;
      chronicle(d, '盟约送抵前线：撤兵开始，已经烧毁的建筑仍待修复');
    }
  } else if (kind === 'bolt' || kind === 'heat_flame') {
    s.impact += s.phase === 'rally' ? -6 : -15;
    chronicle(d, s.phase === 'rally' ? '营地受惊，进攻方带着短缺的军粮出发' : '前线受到神迹打击，进攻方推进受阻');
  } else if (kind === 'plague_phage' && s.phase === 'battle') {
    for (const c of d.citizens) if (s.soldiers.includes(c.id) || s.defenders.includes(c.id)) {
      if (dist(point, c) < 38) c.hp = Math.min(c.maxHp, c.hp + 18);
    }
    chronicle(d, '战场神愈救回部分伤员，撤退队继续护送他们');
  }
}

function updateWar(host: SimHost, d: DishSlotState, ter: DishTerrain, dt: number): void {
  const w = d.activeWar;
  if (!w) return;
  const s = w.scene ??= createWar(d, ter, w);
  s.elapsed += dt;
  w.timer += dt;
  const target = d.buildings.find((b) => b.id === s.objective);
  if (s.phase === 'rally' && s.elapsed >= 8) {
    s.phase = 'march';
    s.elapsed = 0;
    chronicle(d, s.transport === 'ship' ? '出征：军队已登船，航向对岸目标' : '出征：队伍沿道路开拔，直扑目标建筑');
  } else if (s.phase === 'march' && s.elapsed >= (s.stopped ? 4 : 11)) {
    if (s.stopped) beginAftermath(host, d, w, s, 'held');
    else {
      s.phase = 'battle';
      s.elapsed = 0;
      d.acts.scars.push({ ...s.target, life: 54, kind: 'burn', building: target?.id });
      chronicle(d, '交战：双方在目标建筑前接触，伤员开始撤离');
    }
  } else if (s.phase === 'battle') {
    if (target) target.hp = Math.max(10, target.hp - dt * 4.4);
    if (Math.floor(s.elapsed * 2.5) !== Math.floor((s.elapsed - dt) * 2.5)) {
      const hit = at(s.target.x + Math.sin(s.elapsed * 3) * 11, s.target.y + Math.cos(s.elapsed * 2) * 9);
      host.spawnBurstIn(d, hit.x, hit.y, '#fb923c', 7, 'spark');
    }
    if (s.elapsed >= 5 && s.losses.length === 0 && !s.stopped) {
      const fallen = d.citizens.find((c) => s.defenders.includes(c.id) && c.infected <= 0);
      if (fallen && d.citizens.filter((c) => c.faction === fallen.faction).length > 2) {
        const grave = at(s.target.x + 5, s.target.y + 4);
        s.losses.push(grave);
        host.killCitizenIn(d, fallen, 'war');
        host.spawnBuildingIn(d, 'tomb', fallen.faction, grave.x, grave.y);
        w.killsA++;
      }
    }
    if (s.elapsed >= (s.stopped ? 4 : 12)) {
      const attacking = s.soldiers.length * (4 + d.factionTech[w.attacker] * 2) + s.supply + s.impact;
      const defending = s.defenders.length * (4 + d.factionTech[w.defender] * 2) + 2;
      beginAftermath(host, d, w, s, s.stopped || attacking < defending ? 'held' : 'taken');
    }
  } else if (s.phase === 'aftermath' && s.elapsed >= 13) {
    for (const c of d.citizens) if (s.soldiers.includes(c.id) || s.defenders.includes(c.id) || s.supplies.includes(c.id)) {
      c.carry = 'none';
      c.timer = 0;
    }
    d.activeWar = null;
  }
}

function move(c: Citizen, p: Point, dt: number, speed: number): boolean {
  const distance = dist(c, p);
  const step = Math.min(1, (dt * speed) / Math.max(0.01, distance));
  c.x += (p.x - c.x) * step;
  c.y += (p.y - c.y) * step;
  c.targetX = p.x;
  c.targetY = p.y;
  c.state = distance < 1.5 ? 'idle' : 'walk';
  return distance < 1.5;
}

export function workStopped(d: DishSlotState, fac: FactionId): boolean {
  const citizens = d.citizens.filter((c) => c.faction === fac);
  return citizens.filter((c) => c.infected > 0).length >= Math.max(2, Math.ceil(citizens.length * 0.34)) ||
    (d.acts.recovery[fac] ?? 0) > 3;
}

export function portClosed(d: DishSlotState, fac: FactionId): boolean {
  return workStopped(d, fac) || d.acts.seaAccess === 'overpass' && d.acts.leader === fac ||
    (d.acts.hazard?.kind === 'blockade' && d.acts.hazard.faction === fac);
}

export function farmMultiplier(d: DishSlotState, fac: FactionId): number {
  if (workStopped(d, fac)) return 0;
  if (d.acts.occupied[fac]) return 0.23;
  const h = d.acts.hazard;
  if (!h) return 1;
  if (h.kind === 'cold' && !d.acts.buildings.some((b) => b.kind === 'heater' && b.faction === fac)) return 0.15;
  return h.faction === fac && ['acid', 'vines', 'radiation'].includes(h.kind) ? 0.3 : 1;
}

export function actCitizen(host: SimHost, d: DishSlotState, ter: DishTerrain, c: Citizen, dt: number): boolean {
  const a = d.acts;
  const base = ter.factionCenters[c.faction];
  if (c.infected > 0) {
    let h = a.houses.find((house) => house.id === c.illness?.house);
    if (!h) {
      const homes = d.buildings.filter((b) => b.faction === c.faction && b.type === 'hut');
      const b = homes.find((home) => home.id === c.homeId) ?? homes.sort((p, q) => dist(c, p) - dist(c, q))[0] ??
        host.spawnBuildingIn(d, 'hut', c.faction, base.x - 12, base.y + 8);
      const fallback = { ...base, id: 'camp-' + c.faction };
      const home = b ?? fallback;
      c.homeId = home.id;
      h = a.houses.find((house) => house.id === home.id);
      if (!h) {
        h = { id: home.id, x: home.x, y: home.y, faction: c.faction, food: 0 };
        a.houses.push(h);
      }
      c.illness = { house: h.id, mode: 'homebound' };
      c.carry = 'none';
      host.addSpeechBubbleIn(d, c.x, c.y - 5, '染病，先回家', true);
    }
    if (move(c, h, dt, 17)) {
      c.illness = { house: h.id, mode: 'indoors' };
      if (h.food > 0) c.hp = Math.min(c.maxHp, c.hp + dt * 1.5);
    }
    return true;
  }
  if (c.illness) {
    const h = c.illness;
    c.illness = undefined;
    c.timer = 0;
    if (h.mode === 'indoors') host.addSpeechBubbleIn(d, c.x, c.y, '开门，回去上工');
  }
  const house = a.houses.find((h) => h.faction === c.faction && h.food === 0 && (!h.courier || h.courier === c.id ||
    !d.citizens.some((p) => p.id === h.courier && p.infected === 0)));
  if (house && !['soldier', 'rebel'].includes(c.role) && d.factionFood[c.faction] >= 1) {
    house.courier = c.id;
    c.carry = 'grain';
    if (move(c, at(house.x + 5, house.y + 5), dt, 24)) {
      d.factionFood[c.faction] -= 1;
      house.food = 1;
      c.carry = 'none';
      c.avoidHouseUntil = d.timeSec + 2;
      host.addSpeechBubbleIn(d, c.x, c.y, '粮放门口，先退开');
    }
    c.sceneAction = 'deliver';
    return true;
  }
  const sickNear = a.houses.find((h) => dist(h, c) < 15 || (dist(h, { x: c.targetX, y: c.targetY }) < 8 && dist(h, c) < 27));
  if (sickNear || ((c.avoidHouseUntil ?? 0) > d.timeSec && a.houses.length)) {
    const h = sickNear ?? a.houses[0];
    if (c.sceneAction !== 'avoid') {
      host.addSpeechBubbleIn(d, c.x, c.y, '绕开病屋');
      c.avoidHouseUntil = d.timeSec + 1.05;
    }
    c.sceneAction = 'avoid';
    const dx = c.x - h.x || 1;
    const dy = c.y - h.y || 1;
    const scale = 27 / Math.hypot(dx, dy);
    move(c, at(h.x + dx * scale, h.y + dy * scale), dt, 20);
    c.carry = 'none';
    c.timer = 0;
    return true;
  }
  const w = d.activeWar;
  const s = w?.scene;
  if (w && s) {
    const unit = s.soldiers.indexOf(c.id);
    const defender = s.defenders.indexOf(c.id);
    const carrier = s.supplies.indexOf(c.id);
    if (unit >= 0 || defender >= 0 || carrier >= 0) {
      const rank = Math.max(unit, defender, carrier);
      const offX = ((rank % 4) - 1.5) * 5;
      const offY = Math.floor(rank / 4) * 6 + (defender >= 0 ? 5 : -3);
      let p = base;
      let action: NonNullable<Citizen['sceneAction']> = 'rally';
      if (s.phase === 'rally') {
        p = unit >= 0 ? s.muster : defender >= 0 ? s.target : at(base.x - 10, base.y + 7);
        if (carrier >= 0) {
          action = 'supply';
          c.carry = 'crate';
          if (dist(c, p) < 11 && d.factionFood[c.faction] > 7 && s.supply < 8) {
            s.supply++;
            d.factionFood[c.faction] -= 1;
          }
        } else c.carry = rank === 0 ? 'banner' : d.factionTech[c.faction] >= 2 ? 'rifle' : 'spear';
      } else if (s.phase === 'march') {
        action = 'march';
        p = unit >= 0 ? pathPoint(s.path, Math.max(0, s.elapsed / 11 - rank * 0.026)) : defender >= 0 ? s.target : base;
      } else if (s.phase === 'battle') {
        action = c.hp < c.maxHp * 0.45 || rank === 1 && s.elapsed > 3 ? 'wounded' : 'battle';
        if (action === 'wounded' && c.sceneAction !== 'wounded') c.hp = Math.min(c.hp, c.maxHp * 0.43);
        p = carrier >= 0 || action === 'wounded' ? base : at(s.target.x + (unit >= 0 ? -5 : 7), s.target.y);
      } else {
        action = unit >= 0 ? 'retreat' : rank === 0 && s.losses.length && s.elapsed < 7 ? 'mourn' : 'repair';
        p = action === 'mourn' ? s.losses[0] : action === 'repair' ? s.target : base;
        if (action === 'repair') {
          c.carry = 'wood';
          const b = d.buildings.find((building) => building.id === s.objective);
          if (b && dist(b, c) < 15) b.hp = Math.min(b.maxHp, b.hp + dt * 4);
        } else c.carry = action === 'mourn' ? 'candle' : 'none';
      }
      c.sceneAction = action;
      move(c, at(p.x + offX, p.y + offY), dt, action === 'wounded' ? 15 : 28);
      return true;
    }
  }
  const job = a.special.find((j) => j.faction === c.faction && (j.kind === 'ghost' ? c.role === 'villager' : c.mutation === 'primitive'));
  if (job) {
    const workers = d.citizens.filter((p) => p.faction === c.faction && p.role === 'villager');
    const rank = workers.indexOf(c);
    if (rank >= 0 && rank < (job.kind === 'ghost' ? 3 : 2)) {
      c.sceneAction = job.kind === 'ghost' ? 'worship' : 'repair';
      c.carry = job.kind === 'ghost' ? 'candle' : 'crate';
      move(c, at(job.point.x + (rank - 1) * 9, job.point.y + 8), dt, 24);
      return true;
    }
  }
  const p = a.project;
  if (p && p.progress < 1 && c.faction === p.faction && c.role === 'villager' && c.bornAt % 3 < 1.3) {
    const angle = c.stepPhase * 0.15;
    const material = d.buildings.find((b) => b.type === 'bonfire' && b.faction === c.faction) ?? base;
    const site = d.timeSec % 6 < 3 ? p.target : material;
    c.sceneAction = 'supply';
    c.carry = 'crate';
    move(c, at(site.x + Math.sin(angle) * 6 + 11, site.y + Math.cos(angle) * 4 + 8), dt, 25);
    return true;
  }
  const obelisk = a.obelisks.find((o) => o.faction === c.faction);
  const sanctuary = a.route === 'faith' && (c.role === 'villager' || c.mutation === 'zealot') &&
    Math.sin(d.timeSec * 0.12 + c.bornAt * 0.02) > (a.decision?.id === 'faith' ? -0.9 : 0.6)
    ? a.buildings.find((b) => b.kind === 'sanctuary' && b.faction === c.faction) : undefined;
  const worship = obelisk?.point ?? sanctuary;
  if (worship && c.role !== 'soldier') {
    const citizens = d.citizens.filter((p) => p.faction === c.faction);
    const angle = citizens.indexOf(c) * 2.399;
    c.sceneAction = 'worship';
    c.carry = 'candle';
    move(c, at(worship.x + Math.cos(angle) * 13, worship.y + Math.sin(angle) * 13), dt, obelisk ? 42 : 22);
    return true;
  }
  const h = a.hazard;
  const needsShelter = h?.kind === 'radiation' && dist(h.at, c) < 31 ||
    h?.kind === 'cold' && !a.buildings.some((b) => b.kind === 'heater' && b.faction === c.faction) && d.timeSec % 27 < 14;
  if (h && needsShelter) {
    c.sceneAction = 'evacuate';
    const p = h.kind === 'cold' ? lerp(base, h.at, 0.76) : at(base.x - 22, base.y + 21);
    move(c, p, dt, 21);
    return true;
  }
  if (c.sceneAction) {
    c.sceneAction = undefined;
    c.carry = 'none';
    c.timer = 0;
  }
  return false;
}

export interface Focus extends Point { title: string; detail: string; progress?: number; tools: DropperId[]; decision?: Scene }
export function actFocus(d: DishSlotState, center: Point): Focus {
  const a = d.acts;
  const w = d.activeWar?.scene;
  if (a.decision) {
    return { ...a.decision, title: SCENES[a.decision.id].title, detail: '定位现场 · 展开抉择', tools: [], decision: a.decision.id };
  }
  if (a.project && !a.endless) {
    const p = a.project;
    const waiting = a.played < 180 && p.progress >= 0.78;
    const title = p.kind === 'ark' ? '星际方舟与太空电梯' : p.kind === 'defense' ? '观天阵列转入防空' : '都市反应炉危机';
    const tool = p.kind === 'ark' ? 'rain_grain' : p.kind === 'defense' ? 'olive_pact' : 'chill';
    return { ...p.target, title, detail: waiting ? `装配完毕 · ${Math.ceil(180 - a.played)}秒后可启动` : `现场进度 ${Math.floor(p.progress * 100)}%`,
      progress: p.progress, tools: p.progress < 0.78 && (p.kind !== 'reactor' || p.ending === 'nuclear_winter') ? [tool] : [] };
  }
  if (w && d.activeWar) {
    const point = w.phase === 'rally' ? w.muster : w.phase === 'march' ? pathPoint(w.path, w.elapsed / 11) : w.target;
    return { ...point, title: `${WAR_NAMES[w.phase]} · ${d.activeWar.reason}`,
      detail: w.phase === 'rally' ? '甘霖补粮可劝退抢粮队，盟约可停战' : w.phase === 'aftermath' ? '撤军、悼念、修复建筑与补粮' : '盟约令撤退，战损会留下',
      tools: w.phase === 'aftermath' ? ['rain_grain'] : w.phase === 'rally' ? ['olive_pact', 'rain_grain'] : ['olive_pact', 'plague_phage'],
    };
  }
  if (a.houses.length) return { ...a.houses[0], title: '疫区 · 病屋隔离', detail: '村民绕行送粮，神愈后分批复工', tools: ['plague_phage'] };
  if (a.obelisks.length) return { ...a.obelisks[0].point, title: '村民围观黑色方尖碑', detail: '共鸣后该部落将发生局部科技跃迁', tools: [], progress: a.obelisks[0].elapsed / 6 };
  if (a.hazard?.kind === 'rebuild') return { ...a.hazard.at, title: '绝境求生 · 重建营地', detail: '支援农田，帮助幸存者重新开荒', tools: ['rain_grain', 'seed_life'] };
  return { ...center, title: a.endless ? '无尽沙盒 · 继续书写这个世界' : `第 ${d.era + 1} 幕 · ${ACT_NAMES[d.era]}`,
    detail: a.endless
      ? '自由干预世界 · 成就与跨世界探索仍可继续'
      : a.route ? `${ROUTES[a.route]} · 留意地图上的下一步变化` : '发展聚落，等候三条文明道路出现', tools: [] };
}
