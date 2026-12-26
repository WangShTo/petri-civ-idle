import { nightAt, pathPoint, portClosed, workStopped } from '../core/acts';
import type { Landmark } from '../core/acts';
import type { BiomeOutfitPalette } from '../core/biomes';
import type { GameEngine } from '../core/engine';
import type { Boat, Building, Citizen } from '../core/types';

type Ctx = CanvasRenderingContext2D;
type Point = { x: number; y: number };

function box(ctx: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function shape(ctx: Ctx, color: string, ...coords: number[]): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 2) ctx.lineTo(coords[i], coords[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function line(ctx: Ctx, color: string, width: number, points: Point[], dash: number[] = []): void {
  if (points.length < 2) return;
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

function glow(ctx: Ctx, color: string, x: number, y: number, rx: number, ry: number): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

const face = ['#ffd096', '#d5a177', '#f6ad78'];
const neon = ['#ff68de', '#60f5ff', '#cbaaFF', '#ffd470'];
const seed = (i: number) => (Math.sin(i * 73.61) * 6421.443 % 1 + 1) % 1;
const point = (x: number, y: number): Point => ({ x, y });
const toScreen = (engine: GameEngine, p: Point): Point => {
  const { sx, sy } = engine.worldToScreen(p.x, p.y);
  return point(sx, sy);
};

function lights(ctx: Ctx, x: number, y: number, radius: number, intensity: number, rgb: string): void {
  for (let i = 3; i >= 1; i--) glow(ctx, `rgba(${rgb},${intensity * (4 - i) * 0.17})`, x, y, radius * i / 3, radius * i / 5);
}

function car(ctx: Ctx, angle: number, color: string, night: number, truck = false, armor = false): void {
  ctx.rotate(angle);
  const w = truck ? 15 : 11;
  if (night > 0.28) {
    shape(ctx, `rgba(255,240,174,${night * 0.29})`, w / 2 - 2, -3, w / 2 + 14, -6, w / 2 + 14, 6, w / 2 - 2, 3);
    box(ctx, `rgba(251,113,133,${night * 0.32})`, -w / 2 - 7, -3, 7, 6);
  }
  box(ctx, '#080c14', -w / 2, -3.8, w, 8.4);
  box(ctx, color, -w / 2, -3, w, 6);
  box(ctx, armor ? '#94a07d' : '#a2e4f0', -1, -2.8, 3, 5.6);
  box(ctx, '#fff2bd', w / 2 - 1, -2.8, 1.5, 1.8);
  box(ctx, '#fff2bd', w / 2 - 1, 1, 1.5, 1.8);
  box(ctx, '#f0446d', -w / 2, -2.8, 1.2, 5.6);
  if (armor) box(ctx, '#a7ad9a', -3, -0.8, 12, 1.6);
}

function helicopter(ctx: Ctx, t: number, accent = '#80e9ff'): void {
  box(ctx, '#152338', -13, -2, 12, 3);
  box(ctx, '#1a314a', -14, -5, 3, 7);
  shape(ctx, '#1d4466', -5, -4, 5, -5, 11, -1, 9, 3, -4, 3, -7, 0);
  box(ctx, accent, 4, -3.6, 4.3, 2.5);
  box(ctx, '#edfaff', -2, -5.5, 1.4, 2);
  glow(ctx, 'rgba(160,231,255,.35)', -1, -6, 14, 2.8);
  box(ctx, '#aad8df', -1 - 11 * Math.abs(Math.cos(t * 22)), -6, 22 * Math.abs(Math.cos(t * 22)), 0.8);
  box(ctx, '#caf6ff', 2, 4, 7, 1);
  box(ctx, '#fb426c', -12, -5, 1.5, 1.2);
}

function windmill(ctx: Ctx, x: number, y: number, t: number, steel: boolean): void {
  box(ctx, steel ? '#76b9b4' : '#c8a986', x - 1.5, y - 13, 3, 13);
  box(ctx, steel ? '#9fdad4' : '#e5c9a7', x - 1, y - 13, 1.5, 12);
  ctx.save();
  ctx.translate(x, y - 13);
  ctx.rotate(Math.round((t * 1.5) * 8) / 8);
  for (let i = 0; i < (steel ? 3 : 4); i++) {
    box(ctx, steel ? '#e7fef6' : '#fff0c9', -0.8, -8, 1.8, 7.5);
    ctx.rotate(Math.PI * 2 / (steel ? 3 : 4));
  }
  ctx.restore();
}

function tower(ctx: Ctx, x: number, y: number, w: number, h: number, i: number, t: number, night: number, green: boolean, power: number): void {
  const tint = green ? '#44a991' : '#386487';
  const accent = green ? '#a6fa9f' : neon[i % 4];
  const roof = y - h;
  shape(ctx, '#132339', x - w / 2 + 2, y + 3, x + w / 2 + 8, y + 3, x + w / 2 + 12, y - 3, x - w / 2 + 6, y - 3);
  box(ctx, night > 0.5 ? '#13243d' : '#27455d', x - w / 2, roof, w, h);
  box(ctx, night > 0.5 ? '#294878' : tint, x - w / 2, roof, w * 0.72, h - 0.9);
  shape(ctx, green ? '#89dbc5' : '#759bba', x - w / 2, roof, x - w / 2 + 4, roof - 4, x + w / 2 + 4, roof - 4, x + w / 2, roof);
  shape(ctx, night > 0.5 ? '#172e52' : '#315878', x + w / 2, roof, x + w / 2 + 4, roof - 4, x + w / 2 + 4, y - 4, x + w / 2, y);
  for (let floor = 0; floor < Math.floor((h - 4) / 4); floor++) {
    for (let cell = 0; cell < Math.floor((w - 2) / 3.1); cell++) {
      const luck = seed(i * 59 + floor * 7 + cell);
      const lit = luck < night * 0.77 * power;
      const color = lit ? (luck < 0.18 ? '#fff4bb' : luck < 0.39 ? '#edb86e' : accent) : night > 0.5 ? '#41669a' : (luck < 0.4 ? '#a8d8e9' : '#6bacd9');
      box(ctx, color, x - w / 2 + 1.4 + cell * 3.1, roof + 3 + floor * 4, 1.72, 2.1);
    }
  }
  if (green) {
    box(ctx, '#335b3f', x - w / 2 - 2, roof + h * 0.55, w + 7, 3);
    for (let j = 0; j < 4; j++) glow(ctx, j % 2 ? '#91df78' : '#4cc173', x - w / 2 + j * (w + 3) / 4, roof + h * 0.55 - 1, 2.3, 2.8);
  }
  if (night * power > 0.24) {
    box(ctx, accent, x - w / 2 + 2, y - 6, Math.max(4, w - 5), 2);
    box(ctx, accent, x - w / 2, roof + 2, 0.8, h - 4);
    lights(ctx, x, y - 4, w * 1.2, night * power * 0.65, green ? '73,255,164' : i % 2 ? '37,214,255' : '243,63,232');
  }
  if (Math.sin(t * 3 + i) > -0.45 && power > 0.1) {
    box(ctx, '#fe5c68', x - 0.8, roof - 5.5, 1.6, 2);
    if (night > 0.5) lights(ctx, x, roof - 4.5, 5, 0.85, '255,48,74');
  }
}

function factory(ctx: Ctx, x: number, y: number, t: number, pumping: boolean): void {
  shape(ctx, '#341f27', x - 17, y, x - 17, y - 10, x - 10, y - 16, x - 2, y - 11, x + 4, y - 16, x + 13, y - 11, x + 13, y);
  box(ctx, '#ad5545', x - 16, y - 10, 29, 10);
  for (let i = 0; i < 5; i++) box(ctx, i % 2 ? '#f5bb7b' : '#552e37', x - 14 + 5 * i, y - 7, 2.7, 4);
  for (let i = 0; i < 2; i++) {
    const chimney = x + 6 + i * 6;
    box(ctx, '#6b3440', chimney, y - 25 - i * 3, 4, 18 + i * 3);
    box(ctx, '#d48264', chimney, y - 25 - i * 3, 5, 2);
    if (pumping) for (let j = 0; j < 6; j++) {
      const progress = (t * 0.37 + j / 6 + i * 0.2) % 1;
      glow(ctx, `rgba(99,85,103,${(1 - progress) * 0.65})`, chimney + progress * 16, y - 26 - i * 3 - progress * 24, 2 + progress * 8, 2 + progress * 4);
    }
  }
}

function fire(ctx: Ctx, x: number, y: number, t: number, size = 1): void {
  lights(ctx, x, y, 10 * size, 0.7, '249,108,32');
  shape(ctx, '#f26532', x - 5 * size, y, x - 2 * size, y - 6 * size, x, y - (9 + Math.sin(t * 9) * 2) * size, x + 3 * size, y - 4 * size, x + 5 * size, y);
  shape(ctx, '#ffd37b', x - 2 * size, y, x + 0.3, y - 5 * size, x + 2.5 * size, y);
}

export function drawNight(ctx: Ctx, engine: GameEngine, terrain: HTMLCanvasElement, x: number, y: number, size: number): void {
  const night = nightAt(engine.activeDish().timeSec);
  if (night < 0.06) return;
  // The terrain canvas is already transparent outside the landmass.
  ctx.save();
  ctx.globalAlpha = night * 0.88;
  ctx.drawImage(terrain, x, y, size, size);
  ctx.restore();
}

export function drawActInfrastructure(ctx: Ctx, engine: GameEngine, scale: number, time: number): void {
  const d = engine.activeDish();
  const t = d.timeSec;
  const night = nightAt(t);
  const modern = Math.max(...engine.terrain.activeFactions.map((f) => d.factionTech[f])) >= 3;
  const industrial = Math.max(...engine.terrain.activeFactions.map((f) => d.factionTech[f])) >= 2;
  const world = (p: Point) => toScreen(engine, p);
  ctx.save();
  ctx.lineJoin = 'round';
  for (const scar of d.acts.scars) {
    const p = world(scar);
    glow(ctx, scar.kind === 'vine' ? '#557039' : '#3d3334', p.x, p.y, 13 * scale, 7 * scale);
    for (let k = 0; k < 10; k++) box(ctx, scar.kind === 'vine' ? '#8fab46' : '#68423a', p.x + Math.cos(k * 2.5) * scale * (k + 2), p.y + Math.sin(k * 2.5) * scale * (k + 2) * 0.55, 2 * scale, scale);
  }
  for (const mod of d.terrainMods) if (mod.kind === 'reclaim' && mod.x2 !== undefined && mod.y2 !== undefined) {
    const deck = [world(mod), world(point(mod.x2, mod.y2))];
    line(ctx, '#384654', 6 * scale, deck);
    line(ctx, '#d2c58e', scale, deck, [4 * scale, 4 * scale]);
    const p = pathPoint(deck, (t * 0.09) % 1);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale * 0.65, scale * 0.65);
    car(ctx, Math.atan2(deck[1].y - deck[0].y, deck[1].x - deck[0].x), '#a3d5a5', night, true);
    ctx.restore();
  }
  if (d.bridgeBuilt) for (const span of engine.terrain.bridges) {
    const a = world(span.from);
    const b = world(span.to);
    const supports: Point[] = [a, b];
    line(ctx, '#171b24', (modern ? 13 : 9) * scale, supports);
    line(ctx, modern ? '#41485d' : industrial ? '#797c83' : '#96654c', (modern ? 9 : 6) * scale, supports);
    line(ctx, modern ? '#ffe295' : '#bdced5', Math.max(1, scale), supports, [4 * scale, 5 * scale]);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    if (industrial) for (let i = 1; i < 9; i++) {
      const p = pathPoint(supports, i / 9);
      const side = point(-Math.sin(angle) * 5 * scale, Math.cos(angle) * 5 * scale);
      line(ctx, '#a4b9be', 1.3 * scale, [point(p.x - side.x, p.y - side.y), point(p.x + side.x, p.y + side.y)]);
      if (modern && night > 0.45) box(ctx, '#fbdfac', p.x + side.x, p.y + side.y, 1.9 * scale, 1.9 * scale);
    }
    if (modern) for (let i = 0; i < 3; i++) {
      const p = pathPoint(supports, (t * 0.055 + i / 3) % 1);
      ctx.save();
      ctx.translate(p.x, p.y + (i % 2 ? 2 : -2) * scale);
      ctx.scale(scale * 0.7, scale * 0.7);
      car(ctx, angle + (i % 2 ? Math.PI : 0), neon[i], night, i === 1);
      ctx.restore();
    }
  }
  for (const f of engine.terrain.activeFactions) {
    if (!d.factionAlive[f]) continue;
    const stage = d.factionTech[f];
    const city = world(engine.terrain.factionCenters[f]);
    if (stage === 1) {
      ctx.save();
      ctx.translate(city.x, city.y);
      ctx.scale(scale, scale);
      for (let i = 0; i < 11; i++) {
        box(ctx, '#574b4d', -27 + i * 5, 16, 5, 6);
        box(ctx, '#ab9d90', -27 + i * 5, 15, 4, 4);
        if (i % 2 === 0) box(ctx, '#b5aa9c', -27 + i * 5, 12, 4, 3);
      }
      ctx.restore();
      continue;
    }
    if (stage < 2) continue;
    const lanes: Point[] = [point(-22, 10), point(20, 10), point(20, 26), point(-22, 26), point(-22, 10)].map((p) =>
      point(city.x + p.x * scale, city.y + p.y * scale));
    line(ctx, '#272736', (stage >= 3 ? 7 : 4) * scale, lanes);
    if (stage < 3) {
      line(ctx, '#cea28b', scale, lanes, [2 * scale, 3 * scale]);
      const p = pathPoint(lanes, (t * 0.075) % 1);
      box(ctx, '#8e473e', p.x - 4 * scale, p.y - 3 * scale, 8 * scale, 5 * scale);
      box(ctx, '#e0b083', p.x - 3 * scale, p.y - 2.3 * scale, 5.6 * scale, 1.6 * scale);
      continue;
    }
    const safePower = d.acts.project?.ending === 'nuclear_winter' && d.acts.project.faction === f ? Math.max(0, 1 - d.acts.project.progress) : 1;
    line(ctx, '#7d7480', scale, lanes, [4 * scale, 5 * scale]);
    for (let i = 0; i < 5; i++) {
      if (safePower < i / 5) continue;
      const u = (t * (0.05 + (i % 2) * 0.003) + i / 5) % 1;
      const p = pathPoint(lanes, u);
      const next = pathPoint(lanes, Math.min(1, u + 0.014));
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(scale * 0.82, scale * 0.82);
      car(ctx, Math.atan2(next.y - p.y, next.x - p.x), neon[i % 4], night, i % 3 === 2);
      ctx.restore();
    }
  }
  if (d.mapId === 'glacier_shatter') {
    const core = world(point(160, 160));
    for (const b of d.acts.buildings.filter((x) => x.kind === 'heater')) {
      line(ctx, '#374d60', 4 * scale, [core, world(b)]);
      line(ctx, '#f4b55d', 1.2 * scale, [core, world(b)], [4 * scale, 4 * scale]);
    }
  }
  if (d.acts.route === 'sea' && d.acts.leader) {
    const f = d.acts.leader;
    const other = engine.terrain.activeFactions.find((x) => x !== f);
    if (other) line(ctx, portClosed(d, f) ? '#e88871' : '#a2f3c9', 1.2, [world(engine.terrain.factionDocks[f]), world(engine.terrain.factionDocks[other])], [3, 5]);
  }
  ctx.restore();
}

export function drawActWar(ctx: Ctx, engine: GameEngine, scale: number, time: number): void {
  const d = engine.activeDish();
  const world = (p: Point) => toScreen(engine, p);
  ctx.save();
  const w = d.activeWar?.scene;
  if (w && w.phase !== 'aftermath') {
    line(ctx, '#fce7a5', 1.7, w.path.map(world), [5, 5]);
    const p = world(w.phase === 'rally' ? w.muster : w.target);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);
    box(ctx, '#d4cfbb', -0.7, -19, 1.4, 20);
    shape(ctx, '#fb564b', 0, -19, 12, -17, 9, -11, 0, -12);
    if (w.phase === 'rally') fire(ctx, -4, 3, time, 0.7);
    if (w.phase === 'battle') {
      fire(ctx, -7, 4, time, 1.4);
      fire(ctx, 10, 2, time + 1, 0.85);
      const shot = time * 2 % 1;
      line(ctx, '#ffd98b', 1, [point(-21 + shot * 28, -5), point(-16 + shot * 28, -3)]);
    }
    ctx.restore();
    if (w.phase === 'march' && w.transport === 'ship') {
      const ship = world(pathPoint(w.path, w.elapsed / 11));
      ctx.save();
      ctx.translate(ship.x, ship.y + 7 * scale);
      ctx.scale(scale * 1.35, scale * 1.35);
      shipSprite(ctx, 2, true, time);
      ctx.restore();
    }
  }
  for (const mark of Object.values(d.acts.occupied)) if (mark) {
    const p = world(mark.point);
    box(ctx, '#e9c59e', p.x, p.y - 24, 2, 22);
    box(ctx, '#ff6d63', p.x + 2, p.y - 24, 14, 8);
  }
  ctx.restore();
}

function shipSprite(ctx: Ctx, stage: number, trade: boolean, t: number): void {
  line(ctx, 'rgba(203,231,243,.55)', 1, [point(-18, 4), point(-10, 2), point(11, 2)]);
  if (stage === 0) {
    shape(ctx, '#7d4a33', -11, -1, 11, -1, 7, 3, -7, 3);
    box(ctx, '#debd92', -1, -4, 2, 3);
  } else if (stage === 1) {
    shape(ctx, '#855336', -13, 0, 13, 0, 8, 4, -8, 4);
    box(ctx, '#674238', -1, -12, 1.4, 13);
    shape(ctx, '#fff1be', 0, -12, 9, -2, 0, -2);
  } else {
    shape(ctx, '#1d323e', -15, -1, 15, -1, 10, 4, -11, 4);
    box(ctx, '#ca7864', -11, 2, 21, 1);
    box(ctx, '#f4e9db', -8, -6, 5, 5);
    if (stage >= 3 && trade) {
      box(ctx, '#ea836a', -1, -5, 7, 4);
      box(ctx, '#56ceb9', 7, -5, 5, 4);
      box(ctx, '#e8af65', 0, -8, 7, 3);
    } else {
      box(ctx, '#ae6f53', 1, -11, 3, 10);
      glow(ctx, 'rgba(159,151,155,.53)', 4 + Math.sin(t * 4), -13, 2.1, 1.7);
    }
  }
}

export function drawActBoat(ctx: Ctx, d: ReturnType<GameEngine['activeDish']>, b: Boat, x: number, y: number, s: number, t: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  shipSprite(ctx, d.factionTech[b.from], b.kind === 'trade', t);
  ctx.restore();
}

export function drawActBuilding(ctx: Ctx, engine: GameEngine, b: Building, x: number, y: number, scale: number, t: number): boolean {
  const d = engine.activeDish();
  const stage = d.factionTech[b.faction];
  const sick = d.acts.houses.find((h) => h.id === b.id);
  if (b.type === 'hut' || b.type === 'bonfire' || b.type === 'farm' || b.type === 'refinery' ||
      (b.type === 'watchtower' && stage === 1)) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    const night = nightAt(d.timeSec);
    if (b.type === 'hut') {
      if (stage >= 3 && !sick) tower(ctx, 0, 4, 12, 24 + seed(b.x) * 11, Math.floor(b.y) % 12, t, night, d.acts.route === 'sea', 1);
      else {
        const dark = night > 0.68;
        box(ctx, stage === 0 ? dark ? '#745747' : '#98633d' : '#9c8b84', -7, -7, 14, 11);
        shape(ctx, stage === 0 ? dark ? '#9d784b' : '#d3a659' : '#9c5243', -10, -6, 0, -17, 10, -6);
        if (stage === 0) for (let i = -3; i < 4; i++) line(ctx, dark ? '#b58c5d' : '#f2c47d', 0.8, [point(i * 0.6, -14), point(i * 2.4, -6)]);
        box(ctx, sick ? '#604447' : '#282233', -2, -3, 4, 7);
        if (sick) {
          box(ctx, '#34482e', -5, -13, 10, 8);
          box(ctx, '#c3f398', -3, -10, 6, 2);
          box(ctx, '#c3f398', -1, -12, 2, 6);
          box(ctx, '#bb8572', -2, -2, 4, 1);
          if (sick.food) {
            box(ctx, '#7e5137', 5, 2, 5, 4);
            box(ctx, '#efcc76', 5, 1, 5, 2);
          }
        } else if (night > 0.5) box(ctx, '#daba75', 3, -3, 2, 2);
      }
    } else if (b.type === 'bonfire') {
      if (stage <= 1) {
        glow(ctx, '#5f514b', 0, 2, 9, 3);
        fire(ctx, 0, 2, t, stage ? 0.8 : 1);
      } else if (stage === 2) factory(ctx, 0, 2, t, true);
      else {
        box(ctx, '#27526d', -9, -5, 18, 10);
        box(ctx, '#70b2ca', -9, -5, 18, 2);
        if (night > 0.42) lights(ctx, 0, 0, 17, night, '71,230,255');
      }
    } else if (b.type === 'farm') {
      const shut = workStopped(d, b.faction) || d.acts.scars.some((s) => s.building === b.id);
      box(ctx, shut ? '#6d5037' : '#634a38', -10, -6, 20, 13);
      for (let i = 0; i < 5; i++) {
        box(ctx, shut ? '#967254' : '#bcc45a', -8 + i * 3.6, -4, 1.5, 9);
        if (!shut) box(ctx, '#decc75', -8 + i * 3.6, -2 + (i % 3), 1.5, 2);
      }
      if ((stage === 1 || stage >= 3 && d.acts.route === 'sea') && engine.terrain.heightAt(b.x + 8, b.y) >= 0.45) {
        windmill(ctx, 6, 3, shut ? 0 : t, stage >= 3);
      }
      if (shut) box(ctx, '#b78868', 4, 3, 7, 2);
    } else if (b.type === 'refinery') factory(ctx, 0, 4, t, b.active);
    else {
      box(ctx, '#74645f', -6, -15, 12, 19);
      box(ctx, '#bcd1ce', -6, -15, 8, 17);
      for (let i = 0; i < 3; i++) box(ctx, '#a6a7a3', -7 + 5 * i, -19, 3, 5);
      box(ctx, '#252a3a', -2, -12, 3, 5);
      box(ctx, '#252a3a', -2, -3, 3, 7);
    }
    ctx.restore();
    return true;
  }
  return false;
}

function landmark(ctx: Ctx, b: Landmark, t: number, night: number, active: boolean): void {
  switch (b.kind) {
    case 'pump': {
      box(ctx, '#1e202c', -10, 0, 20, 4);
      box(ctx, '#474252', -9, 0, 18, 2);
      box(ctx, '#a04a3b', -4, -10, 3, 10);
      box(ctx, '#823b31', -1, -7, 2, 7);
      const nod = active ? Math.round(Math.cos(t * 3) * 3) : 1;
      box(ctx, '#ec9462', -9, -11 - nod * 0.4, 18, 3);
      box(ctx, '#bc5f4b', 6, -12 + nod * 0.5, 4, 5);
      box(ctx, '#d5aaaa', 8, -8 + nod * 0.6, 1.4, 9 - nod * 0.6);
      break;
    }
    case 'port':
      box(ctx, '#5f5260', -16, 1, 30, 7);
      box(ctx, '#388086', -14, -3, 11, 5);
      box(ctx, '#dc9b54', -12, -7, 11, 4);
      box(ctx, '#c85f5c', -2, -3, 12, 5);
      shape(ctx, '#e8c7b4', 6, 4, 8, -21, 12, -21, 15, 4);
      box(ctx, '#d56c62', 7, -16, 6, 4);
      box(ctx, '#ffc56f', 7, -24, 7, 4);
      if (active) shape(ctx, 'rgba(255,222,149,.32)', 10, -22, 10 + Math.sin(t * 2) * 53, -32, 10 + Math.sin(t * 2) * 53, -14);
      break;
    case 'sanctuary':
      lights(ctx, 0, 0, 35, 0.8, '255,172,44');
      shape(ctx, '#9c6744', -24, 4, 24, 4, 16, -2, -16, -2);
      shape(ctx, '#d8b763', -17, -2, 17, -2, 10, -19, -10, -19);
      shape(ctx, '#fff0a0', -8, -19, -6, -34, 0, -47, 6, -34, 8, -19);
      line(ctx, '#ffdb7b', 1.6, [point(0, -50), point(0, -85)]);
      glow(ctx, '#fff1ac', 0, -38, 2, 5.5);
      break;
    case 'core':
    case 'heater': {
      const core = b.kind === 'core';
      const size = core ? 1.5 : 0.62;
      ctx.scale(size, size);
      lights(ctx, 0, 0, 22, 0.95, '255,147,51');
      shape(ctx, '#a8d7df', -19, 3, -9, -14, 9, -14, 19, 3);
      shape(ctx, '#39485c', -11, 3, -9, -16, 9, -16, 11, 3);
      box(ctx, '#f3a451', -5, -14, 10, 13);
      box(ctx, '#fff1a9', -2, -14, 4, 11);
      for (let i = 0; i < 6; i++) {
        const u = (t * 0.43 + i / 6) % 1;
        glow(ctx, `rgba(205,225,228,${(1 - u) * 0.55})`, Math.sin(u * 4) * 6, -16 - u * 22, 2 + u * 4, 1 + u * 3);
      }
      break;
    }
    case 'tree':
      for (let i = 0; i < 4; i++) {
        const sign = i % 2 ? -1 : 1;
        const root = [point(0, -1), point(sign * 22, 4), point(sign * (35 + i * 3), i * 8 - 4)];
        line(ctx, '#43372f', 5, root);
        line(ctx, '#876044', 2, root);
      }
      shape(ctx, '#674633', -13, 3, -6, -33, 0, -50, 6, -41, 11, 4);
      for (let i = 0; i < 17; i++) {
        const x = Math.sin(i * 2.399) * (7 + i * 1.35);
        const y = -43 + Math.cos(i * 2.399) * (4 + i * 0.65);
        glow(ctx, ['#29554b', '#3d7a58', '#72a968'][i % 3], x, y, 12, 7 + i % 5);
      }
      lights(ctx, 0, -30, 30, night * 0.9, '128,255,137');
      break;
    case 'wreck':
      shape(ctx, '#4d5760', -32, 4, -25, -7, 2, -15, 28, -8, 37, -1, 8, 6);
      shape(ctx, '#9ca8a6', -20, -4, -6, -14, 14, -12, 26, -5, 1, 0);
      shape(ctx, '#4bb6a0', -7, -9, 5, -11, 11, -8, -2, -5);
      line(ctx, '#5f555a', 2, [point(10, -12), point(5, -5), point(12, 1), point(7, 5)]);
      if (active) lights(ctx, 1, -5, 35, 0.6 + Math.sin(t * 3) * 0.22, '162,244,88');
      break;
    case 'wonder':
      for (let i = 0; i < 3; i++) box(ctx, i % 2 ? '#877d9d' : '#c6c4ad', -13 + i * 10, -12 - i * 4, 6, 16 + i * 4);
      if (active) glow(ctx, '#dbf8bc', 0, -27 + Math.cos(t * 3) * 3, 4, 4);
      break;
    case 'obelisk':
      lights(ctx, 0, 2, 22, 0.96, '174,86,255');
      shape(ctx, '#201b32', -7, 3, -6, -23, 0, -33, 7, -22, 7, 3);
      shape(ctx, '#594674', 0, -33, 7, -22, 7, 3, 2, 3, 2, -22);
      line(ctx, active ? '#f0baff' : '#ad74ec', 1.6, [point(-2, -20), point(2, -13), point(-1, -7), point(2, 1)]);
      if (active) line(ctx, 'rgba(196,126,255,.5)', 2.3, [point(0, -33), point(0, -72)]);
      break;
    case 'elevator':
      lights(ctx, 0, 1, 22, 0.55, '80,245,255');
      box(ctx, '#1d2d44', -14, -1, 28, 5);
      box(ctx, '#386485', -12, -4, 24, 4);
      box(ctx, '#68d5eb', -10, -4, 20, 1.5);
      box(ctx, '#97ebff', -4, -76, 2, 72);
      box(ctx, '#b6a5ff', 2, -76, 2, 72);
      box(ctx, '#c8ffff', -3, -12 - (t * 3.3 % 58), 6, 6);
      box(ctx, '#507bad', -11, -78, 22, 3);
      box(ctx, '#effffd', -7, -81, 14, 3);
      box(ctx, '#447991', -18, 0, 7, 4);
      box(ctx, '#82d4e4', -15, -7, 1.5, 7);
      box(ctx, '#abdeed', -17 + Math.round(Math.sin(t * 2.1) * 2), -9, 6, 2);
      break;
    case 'reactor':
    case 'scrubber': {
      box(ctx, '#162033', -9, 1, 18, 3);
      box(ctx, '#3b536b', -8, -12, 16, 13);
      box(ctx, '#587691', -6, -15, 12, 4);
      box(ctx, '#9ca9bb', -5, -10, 10, 7);
      box(ctx, active ? '#ffaa6b' : '#6cf5df', -4, -11, 8, 2);
      lights(ctx, 0, -4, 12, 0.52, active ? '255,113,65' : '74,237,205');
      break;
    }
  }
}

export function drawActSkyline(ctx: Ctx, engine: GameEngine, s: number, time: number): void {
  const d = engine.activeDish();
  const t = d.timeSec;
  const night = nightAt(t);
  for (const f of engine.terrain.activeFactions) {
    if (d.factionTech[f] < 3 || !d.factionAlive[f]) continue;
    const p = toScreen(engine, engine.terrain.factionCenters[f]);
    const green = d.acts.route === 'sea' && d.acts.leader === f;
    const faith = d.acts.route === 'faith' && d.acts.leader === f;
    const power = d.acts.project?.ending === 'nuclear_winter' && d.acts.project.faction === f ? Math.max(0, 1 - d.acts.project.progress) : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(s, s);
    lights(ctx, 0, -2, 47, night * power * 0.52, green ? '71,236,150' : '112,72,255');
    const buildings = [[-23, -11, 13, 33], [-5, -13, 16, 54], [16, -10, 15, 38], [-18, 2, 14, 28], [3, 3, 13, 42], [23, 4, 10, 24]];
    buildings.forEach(([x, y, w, h], i) => tower(ctx, x, y, w, faith ? h * 0.67 : h, i, time, night, green, power));
    if (green) {
      windmill(ctx, 36, 12, time, true);
      windmill(ctx, -36, 9, time + 1, true);
    }
    const liftoff = d.acts.project?.kind === 'ark' && d.acts.project.faction === f && d.acts.project.progress > 0.72;
    if (power > 0.35 && !liftoff) {
      ctx.save();
      ctx.translate(24 + Math.sin(t * 0.41) * 15, -34 + Math.cos(t * 0.41) * 5);
      if (Math.cos(t * 0.41) < 0) ctx.scale(-1, 1);
      helicopter(ctx, time);
      ctx.restore();
    }
    ctx.restore();
  }
  for (const b of d.acts.buildings) {
    const p = toScreen(engine, b);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(s, s);
    const active = b.kind === 'obelisk' ? d.acts.obelisks.some((o) => o.point.x === b.x && o.point.y === b.y) :
      b.kind === 'port' ? !portClosed(d, b.faction) : b.kind === 'pump' ? !d.acts.buildings.some((item) => item.kind === 'scrubber' && item.faction === b.faction) :
      b.kind === 'reactor' ? d.acts.project?.ending === 'nuclear_winter' : b.kind === 'wreck' ? d.acts.hazard?.kind === 'radiation' : true;
    landmark(ctx, b, time, night, active);
    ctx.restore();
  }
  if (d.acts.hazard) drawHazard(ctx, engine, s, time);
  const project = d.acts.project;
  if (!project) return;
  const p = toScreen(engine, project.target);
  ctx.save();
  ctx.translate(p.x + 25 * s, p.y + 10 * s);
  ctx.scale(s, s);
  const u = project.progress;
  if (project.kind === 'ark') {
    box(ctx, '#2b3e54', -9, 1, 18, 4);
    box(ctx, '#6887a3', -7, 0, 14, 2);
    const flight = Math.max(0, (u - 0.82) / 0.18);
    const y = -flight * flight * 114;
    if (u > 0.18) {
      const h = Math.min(1, u * 1.8);
      box(ctx, '#e4fdff', -3, y - 20 * h, 6, 20 * h);
      box(ctx, '#c8f1ff', -2, y - 24 * h, 4, 4 * h);
      box(ctx, '#ffffff', -1, y - 26 * h, 2, 2 * h);
      box(ctx, '#4bb8f0', -1.5, y - 16 * h, 3, 3);
      box(ctx, '#fd836f', -5, y - 4, 2, 5);
      box(ctx, '#fd836f', 3, y - 4, 2, 5);
    }
    if (flight) {
      const flick = Math.floor(time * 16) % 2;
      box(ctx, '#f97316', -3, y + 1, 6, 6 + flick * 3);
      box(ctx, '#fde047', -2, y + 1, 4, 4 + flick * 2);
      box(ctx, '#fef9c3', -1, y + 1, 2, 3);
    }
  } else if (project.kind === 'defense') {
    box(ctx, '#2c465b', -8, -9, 16, 12);
    const target = point(Math.cos(time * 1.4) * 24, -28 - Math.sin(time * 2) * 10);
    line(ctx, '#cfb4ee', 3, [point(0, -10), point(target.x * 0.3, -19)]);
    if (u > 0.45) line(ctx, 'rgba(255,153,113,.76)', 1.6, [point(0, -12), target, point(target.x * 2, target.y * 2)]);
  } else {
    const danger = project.ending === 'nuclear_winter';
    for (let i = 0; i < 8; i++) {
      const progress = (time * 0.28 + i / 8) % 1;
      if (danger) glow(ctx, `rgba(150,112,106,${(1 - progress) * u})`, -16 + progress * 33, -18 - progress * 37, 4 + 14 * progress, 4 + 7 * progress);
      else box(ctx, '#6ffde4', -18 + i * 5, 8, u * 4, 1.8);
    }
  }
  if (!d.acts.outcome && !d.acts.endless && u < 1) {
    box(ctx, '#0b1220', -19, 8, 38, 5);
    box(ctx, '#1e293b', -18, 9, 36, 3);
    box(ctx, '#6ee7b7', -18, 9, Math.max(2, 36 * u), 3);
  }
  ctx.restore();
}

export function drawActSickOverlays(ctx: Ctx, engine: GameEngine, scale: number): void {
  const d = engine.activeDish();
  if (!d.acts.houses.length) return;
  for (const h of d.acts.houses) {
    const p = toScreen(engine, h);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);
    // Boarded plague warning badge above roof so skyscrapers never bury it
    box(ctx, '#1c2b1a', -6, -15, 12, 9);
    box(ctx, '#385231', -5, -14, 10, 7);
    box(ctx, '#c3f398', -3, -11.5, 6, 2);
    box(ctx, '#c3f398', -1, -13.5, 2, 6);
    // Door plank seal
    box(ctx, '#604447', -2.5, -3, 5, 6);
    box(ctx, '#d4a373', -3, -1, 6, 1.4);
    box(ctx, '#d4a373', -3, 1, 6, 1.4);
    if (h.food > 0) {
      box(ctx, '#5c3b24', 5, 1, 6, 5);
      box(ctx, '#f2ce7a', 6, 0, 4, 2.5);
    }
    ctx.restore();
  }
}

function drawHazard(ctx: Ctx, engine: GameEngine, s: number, t: number): void {
  const h = engine.activeDish().acts.hazard;
  if (!h) return;
  const p = toScreen(engine, h.at);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(s, s);
  if (h.kind === 'blockade') {
    glow(ctx, '#324f60', 0, 1, 24, 8);
    for (let i = -2; i <= 2; i++) {
      const y = Math.sin(t * 3 + i) * 3;
      shape(ctx, '#57898b', i * 7 - 4, 5, i * 7 - 4, -4 + y, i * 7 + 5, -11 + y, i * 7 + 2, 2);
    }
    box(ctx, '#ffdc7d', -3, -5, 2, 2);
    box(ctx, '#ffdc7d', 2, -5, 2, 2);
  } else if (h.kind === 'acid' || h.kind === 'cold') {
    for (let i = 0; i < 27; i++) {
      const x = seed(i + 16) * 72 - 36;
      const y = (seed(i + 2) * 55 + t * (h.kind === 'acid' ? 42 : 15)) % 55 - 39;
      box(ctx, h.kind === 'acid' ? '#bbda8a' : 'rgba(239,250,255,.72)', x, y, 1, h.kind === 'acid' ? 4 : 1.8);
    }
  } else if (h.kind === 'vines') {
    for (let i = 0; i < 7; i++) line(ctx, '#83a744', 2.4, [point(0, 0), point(Math.sin(i) * 22, i * 5 - 12), point(Math.sin(i * 1.21 + t * 0.3) * 44, i * 7 - 20)]);
  } else if (h.kind === 'radiation') {
    lights(ctx, 0, 0, 41, 0.8, '187,199,88');
    for (let i = 0; i < 7; i++) glow(ctx, 'rgba(160,190,71,.35)', Math.sin(i * 7 + t * 0.5) * 24, -10 - (i + t * 0.6) % 7 * 4, 5, 2);
  }
  ctx.restore();
}

export function drawActCitizen(ctx: Ctx, engine: GameEngine, c: Citizen, x: number, y: number, scale: number, t: number, outfit: BiomeOutfitPalette): void {
  const d = engine.activeDish();
  const stage = d.factionTech[c.faction];
  const action = c.sceneAction;
  ctx.save();
  ctx.translate(x, y);
  const special = Boolean(c.legendName) || c.mutation !== 'primitive';
  ctx.scale(scale * (special ? 0.92 : 0.56), scale * (special ? 0.92 : 0.56));
  if (c.mutation === 'ghost') {
    lights(ctx, 0, -1, 10, 0.8, '128,222,250');
    shape(ctx, '#a2ebeb', -4, 3, -5, -3, -3, -9, 2, -9, 5, -4, 4, 4, 1, 2, -1, 5, -3, 2);
    box(ctx, '#274860', -2, -6, 1, 2);
    box(ctx, '#274860', 1, -6, 1, 2);
    box(ctx, '#e6ffff', -1, 0, 2, 1);
  } else if (c.mutation === 'cyborg') {
    shape(ctx, '#658ea3', -6, 1, -5, -6, -3, -6, -3, -10, 4, -10, 4, -6, 6, -5, 6, 1, 4, 2, 3, 6, 0, 6, 0, 2, -3, 2, -3, 6, -5, 6, -5, 1);
    box(ctx, '#b2d5e9', -5, -5, 10, 4);
    box(ctx, '#214b68', -2, -9, 5, 3);
    box(ctx, '#71ffff', -1, -8, 3.5, 1);
    box(ctx, '#65ffff', -1, -3.5, 2, 2);
  } else if (['march', 'battle'].includes(action ?? '') && stage >= 3 && !special) {
    if (c.carry === 'banner') helicopter(ctx, t);
    else car(ctx, Math.atan2(c.targetY - c.y, c.targetX - c.x), '#779576', nightAt(d.timeSec), true, true);
  } else {
    const zealot = action === 'worship' || c.mutation === 'zealot';
    const armor = c.legendName || c.mutation === 'arc' || c.mutation === 'frostborn';
    const palette: Record<string, string> = { mutant: '#913fc0', arc: '#e2a43f', frostborn: '#73cfe9', oil_worker: '#b5764b', zealot: '#eace87' };
    const garment = c.legendName ? '#db644d' : zealot ? '#f3d08a' : palette[c.mutation] ?? (stage >= 3 ? '#3f6d9c' : outfit.robeHi);
    const striding = (c.state === 'walk' || c.state === 'flee') && Math.sin(t * 11 + c.stepPhase) > 0;
    box(ctx, '#252d3d', -2.6, 1, 2, striding ? 4 : 2.5);
    box(ctx, '#252d3d', 0.6, 1, 2, striding ? 2.5 : 4);
    shape(ctx, garment, -4, -5, 4, -5, zealot || armor ? 5 : 3, 2, zealot || armor ? -5 : -3, 2);
    box(ctx, c.mutation === 'mutant' ? '#d09ef3' : face[c.faction === 'beta' ? 1 : 0], -2.3, -9, 4.6, 4);
    if (c.mutation === 'primitive') box(ctx, zealot ? '#f9ecc9' : outfit.hatHi, -2.8, -9.6, 5.6, 1.5);
    if (armor || stage === 1 && action) {
      box(ctx, '#ede4c4', -3.4, -10, 6.8, 2.2);
      box(ctx, '#fff1a6', -4.5, -5, 2.1, 2);
      box(ctx, '#fff1a6', 2.4, -5, 2.1, 2);
    }
    if ((['rally', 'march', 'battle'].includes(action ?? '') || stage === 0 && c.role === 'soldier') && c.carry !== 'banner') {
      line(ctx, '#e4c693', 1.15, [point(4, 3), point(7, -9)]);
      if (stage >= 1) {
        shape(ctx, '#debb79', -6, -4, -2, -4, -1, 0, -4, 3, -7, 0);
        box(ctx, '#f8e1a2', 6, -10, 1.3, 3);
      }
    }
    if (action === 'wounded') {
      box(ctx, '#f7e6ce', -2, -8, 4, 1.4);
      box(ctx, '#fc776e', -4, -2, 2.5, 1.5);
    }
  }
  ctx.restore();
}
