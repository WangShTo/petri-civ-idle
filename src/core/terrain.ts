import type { IslandId, MapId } from './types';

export const WORLD_SIZE = 128;
export const WORLD_HALF = WORLD_SIZE / 2;
export const WORLD_RADIUS = 61;

export type DecorKind = 'pine' | 'palm' | 'vent' | 'ice_crystal' | 'shroom';

export interface TreeSpot {
  x: number;
  y: number;
  island: IslandId;
  phase: number;
  tall: boolean;
  kind: DecorKind;
}

export interface WorldPoint {
  x: number;
  y: number;
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function vnoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export class DishTerrain {
  mapId: MapId = 'twin_islands';
  readonly heightMap = new Float32Array(WORLD_SIZE * WORLD_SIZE);
  readonly leftLand: WorldPoint[] = [];
  readonly rightLand: WorldPoint[] = [];
  readonly reefLand: WorldPoint[] = [];
  readonly shorePoints: WorldPoint[] = [];
  readonly trees: TreeSpot[] = [];

  leftCenter: WorldPoint = { x: 37, y: 66 };
  rightCenter: WorldPoint = { x: 91, y: 62 };
  reefCenter: WorldPoint = { x: 64, y: 64 };
  leftDock: WorldPoint = { x: 52, y: 66 };
  rightDock: WorldPoint = { x: 76, y: 64 };

  readonly canvasNormal: HTMLCanvasElement;
  readonly canvasSmog: HTMLCanvasElement;
  readonly canvasRebel: HTMLCanvasElement;
  readonly canvasIce: HTMLCanvasElement;

  constructor(initialMap: MapId = 'twin_islands') {
    this.canvasNormal = this.makeOffscreen();
    this.canvasSmog = this.makeOffscreen();
    this.canvasRebel = this.makeOffscreen();
    this.canvasIce = this.makeOffscreen();
    this.generate(initialMap);
  }

  private makeOffscreen(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = WORLD_SIZE;
    c.height = WORLD_SIZE;
    return c;
  }

  private sampleHeight(mapId: MapId, x: number, y: number, dx: number, dy: number, dist: number): number {
    const edgeFalloff = Math.max(0, 1 - Math.pow(dist, 3.8));
    if (mapId === 'ring_atoll') {
      const n =
        vnoise(x * 0.08 + 5.7, y * 0.08 + 1.9) * 0.65 +
        vnoise(x * 0.17 + 12.1, y * 0.17 + 7.4) * 0.35;
      const ring = Math.exp(-Math.pow((dist - 0.64) * 4.4, 2)) * 0.78;
      const eastWestBreak = Math.exp(-(dx * dx * 32)) * (Math.abs(dy) > 0.42 ? 0.56 : 0.18);
      const lagoonCarve = Math.exp(-(dist * dist * 6.8)) * 0.55;
      return Math.max(0, (n * 0.34 + ring - eastWestBreak - lagoonCarve) * edgeFalloff);
    }

    if (mapId === 'volcanic_rift') {
      const n =
        vnoise(x * 0.085 + 8.3, y * 0.085 + 3.1) * 0.6 +
        vnoise(x * 0.19 + 2.4, y * 0.19 + 11.2) * 0.4;
      const riftCurve = dx - Math.sin(dy * 2.6) * 0.11;
      const leftPlate = Math.exp(-((dx + 0.48) ** 2 * 4.5 + dy * dy * 2.1)) * 0.78;
      const rightPlate = Math.exp(-((dx - 0.48) ** 2 * 4.5 + dy * dy * 2.1)) * 0.78;
      const lavaRift = Math.exp(-(riftCurve * riftCurve * 26)) * 0.72;
      return Math.max(0, (n * 0.42 + leftPlate + rightPlate - lavaRift) * edgeFalloff);
    }

    if (mapId === 'glacier_basin') {
      const n =
        vnoise(x * 0.07 + 14.2, y * 0.07 + 6.8) * 0.62 +
        vnoise(x * 0.16 + 4.1, y * 0.16 + 9.9) * 0.38;
      const nwFloe = Math.exp(-((dx + 0.44) ** 2 * 5.8 + (dy + 0.25) ** 2 * 4.8)) * 0.72;
      const swFloe = Math.exp(-((dx + 0.42) ** 2 * 6.5 + (dy - 0.34) ** 2 * 5.2)) * 0.64;
      const neFloe = Math.exp(-((dx - 0.44) ** 2 * 5.6 + (dy + 0.22) ** 2 * 4.6)) * 0.72;
      const seFloe = Math.exp(-((dx - 0.40) ** 2 * 6.2 + (dy - 0.34) ** 2 * 5.2)) * 0.66;
      const centerTrench = Math.exp(-(dx * dx * 22)) * 0.58;
      return Math.max(0, (n * 0.4 + nwFloe + swFloe + neFloe + seFloe - centerTrench) * edgeFalloff);
    }

    if (mapId === 'fungal_swamp') {
      const n =
        vnoise(x * 0.095 + 3.4, y * 0.095 + 15.6) * 0.58 +
        vnoise(x * 0.21 + 7.7, y * 0.21 + 2.8) * 0.42;
      const bogL = Math.exp(-((dx + 0.45) ** 2 * 4.8 + (dy - 0.08) ** 2 * 2.8)) * 0.68;
      const bogR = Math.exp(-((dx - 0.45) ** 2 * 4.8 + (dy + 0.08) ** 2 * 2.8)) * 0.68;
      const centerMire = Math.exp(-(dx * dx * 18)) * 0.52;
      const patches = Math.sin(x * 0.28) * Math.cos(y * 0.28) * 0.07;
      return Math.max(0, (n * 0.46 + bogL + bogR + patches - centerMire) * edgeFalloff);
    }

    // Default: twin_islands
    const n =
      vnoise(x * 0.075 + 2.1, y * 0.075 + 4.3) * 0.65 +
      vnoise(x * 0.16 + 9.2, y * 0.16 + 1.4) * 0.35;
    const leftLobe = Math.exp(-((dx + 0.5) ** 2 * 6.0 + (dy - 0.03) ** 2 * 3.2)) * 0.72;
    const rightLobe = Math.exp(-((dx - 0.5) ** 2 * 6.0 + (dy + 0.03) ** 2 * 3.2)) * 0.72;
    const straitChannel = Math.exp(-(dx * dx * 20)) * 0.62;
    return Math.max(0, (n * 0.42 + leftLobe + rightLobe - straitChannel) * edgeFalloff);
  }

  private paletteForMap(
    mapId: MapId,
    h: number,
    speck: boolean,
    dither: boolean,
  ): [number, number, number] {
    if (mapId === 'volcanic_rift') {
      if (h < 0.24) return speck ? [249, 115, 22] : [185, 28, 28]; // molten lava core
      if (h < 0.35) return dither ? [234, 88, 12] : [153, 27, 27]; // bright magma
      if (h < 0.40) return h > 0.382 ? [251, 146, 60] : [124, 45, 18]; // scorched crust
      if (h < 0.45) return speck ? [92, 64, 51] : [115, 78, 56]; // warm ash shore
      if (h < 0.62) return speck ? [68, 64, 72] : [54, 52, 60]; // basalt rock
      return dither ? [86, 78, 88] : [72, 65, 74]; // highland obsidian
    }

    if (mapId === 'ring_atoll') {
      if (h < 0.25) return speck ? [14, 78, 124] : [10, 58, 98]; // deep lagoon
      if (h < 0.35) return dither && h > 0.31 ? [45, 198, 206] : [20, 142, 168]; // turquoise coral water
      if (h < 0.40) return h > 0.382 ? [186, 250, 244] : [82, 224, 214]; // foam & reef
      if (h < 0.455) return speck ? [242, 222, 168] : [250, 234, 186]; // bright coral sand
      if (h < 0.62) return speck ? [102, 204, 108] : [76, 178, 94]; // tropical palm green
      return dither ? [56, 148, 80] : [48, 132, 72];
    }

    if (mapId === 'glacier_basin') {
      if (h < 0.25) return speck ? [22, 54, 88] : [16, 40, 72]; // arctic trench
      if (h < 0.35) return dither ? [46, 106, 144] : [30, 82, 118]; // frigid sea
      if (h < 0.40) return h > 0.382 ? [210, 240, 252] : [116, 184, 214]; // pack ice rim
      if (h < 0.45) return speck ? [180, 218, 236] : [196, 230, 246]; // frost shore
      if (h < 0.62) return speck ? [216, 238, 250] : [196, 224, 242]; // snowfields
      return dither ? [234, 246, 255] : [218, 236, 248]; // glacier ridge
    }

    if (mapId === 'fungal_swamp') {
      if (h < 0.25) return speck ? [34, 62, 58] : [22, 46, 44]; // dark bog
      if (h < 0.35) return dither ? [52, 116, 84] : [36, 86, 68]; // fluorescent mire
      if (h < 0.40) return h > 0.382 ? [146, 244, 148] : [78, 164, 106]; // glowing algae shore
      if (h < 0.45) return speck ? [108, 92, 128] : [92, 78, 112]; // spore mud
      if (h < 0.62) return speck ? [116, 78, 148] : [94, 64, 126]; // violet mycelium moss
      return dither ? [144, 96, 178] : [124, 82, 158]; // fungal cap plateau
    }

    // Default: twin_islands
    if (h < 0.25) return speck ? [24, 74, 112] : [18, 58, 92];
    if (h < 0.35) return dither && h > 0.32 ? [46, 134, 160] : [28, 96, 132];
    if (h < 0.40) return h > 0.382 ? [172, 236, 234] : [72, 178, 186];
    if (h < 0.445) return speck ? [212, 184, 126] : [228, 200, 142];
    if (h < 0.62) return speck ? [94, 182, 88] : [74, 158, 76];
    return dither ? [58, 132, 68] : [48, 118, 60];
  }

  generate(mapId: MapId): void {
    this.mapId = mapId;
    this.leftLand.length = 0;
    this.rightLand.length = 0;
    this.reefLand.length = 0;
    this.shorePoints.length = 0;
    this.trees.length = 0;

    const cNorm = this.canvasNormal.getContext('2d');
    const cSmog = this.canvasSmog.getContext('2d');
    const cReb = this.canvasRebel.getContext('2d');
    const cIce = this.canvasIce.getContext('2d');
    if (!cNorm || !cSmog || !cReb || !cIce) return;

    const imgNorm = cNorm.createImageData(WORLD_SIZE, WORLD_SIZE);
    const imgSmog = cSmog.createImageData(WORLD_SIZE, WORLD_SIZE);
    const imgReb = cReb.createImageData(WORLD_SIZE, WORLD_SIZE);
    const imgIce = cIce.createImageData(WORLD_SIZE, WORLD_SIZE);
    const dN = imgNorm.data;
    const dS = imgSmog.data;
    const dR = imgReb.data;
    const dI = imgIce.data;

    for (let y = 0; y < WORLD_SIZE; y++) {
      for (let x = 0; x < WORLD_SIZE; x++) {
        const dx = (x - WORLD_HALF) / WORLD_RADIUS;
        const dy = (y - WORLD_HALF) / WORLD_RADIUS;
        const dist = Math.hypot(dx, dy);
        const idx = y * WORLD_SIZE + x;
        const p = idx * 4;

        if (dist > 1) {
          this.heightMap[idx] = -1;
          continue;
        }

        const h = this.sampleHeight(mapId, x, y, dx, dy, dist);
        this.heightMap[idx] = h;

        const speck = ((x * 11 + y * 23) & 7) === 0;
        const dither = ((x + y) & 1) === 0;

        // Classify playable land points
        if (h >= 0.435 && h < 0.85 && dist < 0.89) {
          if (dx < -0.10) this.leftLand.push({ x, y });
          else if (dx > 0.10) this.rightLand.push({ x, y });
          else this.reefLand.push({ x, y });
        } else if (h >= 0.382 && h < 0.402 && ((x + y) % 3 === 0)) {
          this.shorePoints.push({ x, y });
        }

        const [nr, ng, nb] = this.paletteForMap(mapId, h, speck, dither);
        dN[p] = nr;
        dN[p + 1] = ng;
        dN[p + 2] = nb;
        dN[p + 3] = 255;

        // Industrial smogged palette
        let sr = nr;
        let sg = ng;
        let sb = nb;
        if (h >= 0.40) {
          if (h < 0.445) {
            sr = 136;
            sg = 126;
            sb = 114;
          } else if (h < 0.62) {
            sr = speck ? 90 : 76;
            sg = speck ? 88 : 74;
            sb = speck ? 98 : 84;
          } else {
            sr = 58;
            sg = 58;
            sb = 68;
          }
        } else if (h >= 0.25) {
          sr = Math.round(nr * 0.78);
          sg = Math.round(ng * 0.85);
          sb = Math.round(nb * 0.85);
        }
        dS[p] = sr;
        dS[p + 1] = sg;
        dS[p + 2] = sb;
        dS[p + 3] = 255;

        // Stage IV Cyber-Rebel Alert palette
        let rr = 14;
        let rg = 18;
        let rb = 34;
        if (h < 0.36) {
          const grid = x % 6 === 0 || y % 6 === 0;
          rr = grid ? 34 : 14;
          rg = 18;
          rb = grid ? 54 : 34;
        } else if (h < 0.42) {
          rr = 244;
          rg = 63;
          rb = 94;
        } else if (h < 0.58) {
          rr = speck ? 52 : 34;
          rg = speck ? 60 : 40;
          rb = speck ? 88 : 62;
        } else {
          rr = dither ? 80 : 58;
          rg = 50;
          rb = dither ? 104 : 82;
        }
        dR[p] = rr;
        dR[p + 1] = rg;
        dR[p + 2] = rb;
        dR[p + 3] = 255;

        // Frozen Ice-Age palette
        let ir = 148;
        let ig = 198;
        let ib = 228;
        if (h < 0.40) {
          ir = dither ? 168 : 138;
          ig = dither ? 222 : 196;
          ib = dither ? 244 : 228;
        } else if (h < 0.58) {
          ir = speck ? 226 : 204;
          ig = speck ? 240 : 224;
          ib = speck ? 250 : 238;
        } else {
          ir = 238;
          ig = 246;
          ib = 255;
        }
        dI[p] = ir;
        dI[p + 1] = ig;
        dI[p + 2] = ib;
        dI[p + 3] = 255;
      }
    }

    cNorm.putImageData(imgNorm, 0, 0);
    cSmog.putImageData(imgSmog, 0, 0);
    cReb.putImageData(imgReb, 0, 0);
    cIce.putImageData(imgIce, 0, 0);

    // Derive reliable island centers & docks for boats/bridges
    this.leftCenter = this.centroidOf(this.leftLand, { x: 36, y: 64 });
    this.rightCenter = this.centroidOf(this.rightLand, { x: 92, y: 64 });
    this.leftDock = this.closestTo(this.leftLand, { x: WORLD_HALF - 10, y: WORLD_HALF }, { x: 50, y: 64 });
    this.rightDock = this.closestTo(this.rightLand, { x: WORLD_HALF + 10, y: WORLD_HALF }, { x: 78, y: 64 });

    // Map-specific natural decorations
    const decorKind: DecorKind =
      mapId === 'ring_atoll'
        ? 'palm'
        : mapId === 'volcanic_rift'
          ? 'vent'
          : mapId === 'glacier_basin'
            ? 'ice_crystal'
            : mapId === 'fungal_swamp'
              ? 'shroom'
              : 'pine';

    let seed =
      mapId === 'twin_islands'
        ? 1337
        : mapId === 'ring_atoll'
          ? 2468
          : mapId === 'volcanic_rift'
            ? 3579
            : mapId === 'glacier_basin'
              ? 4680
              : 5791;
    const rnd = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const scatterDecor = (pool: WorldPoint[], island: IslandId, count: number): void => {
      for (let i = 0; i < count && pool.length > 0; i++) {
        const pt = pool[Math.floor(rnd() * pool.length)];
        const tooClose = this.trees.some((t) => Math.hypot(t.x - pt.x, t.y - pt.y) < 7);
        if (!tooClose) {
          this.trees.push({
            x: pt.x,
            y: pt.y,
            island,
            phase: rnd() * Math.PI * 2,
            tall: rnd() > 0.45,
            kind: decorKind,
          });
        }
      }
    };

    scatterDecor(this.leftLand, 'left', 13);
    scatterDecor(this.rightLand, 'right', 13);
  }

  private centroidOf(pool: WorldPoint[], fallback: WorldPoint): WorldPoint {
    if (pool.length === 0) return fallback;
    let sx = 0;
    let sy = 0;
    for (const pt of pool) {
      sx += pt.x;
      sy += pt.y;
    }
    const cx = sx / pool.length;
    const cy = sy / pool.length;
    return this.closestTo(pool, { x: cx, y: cy }, fallback);
  }

  private closestTo(pool: WorldPoint[], target: WorldPoint, fallback: WorldPoint): WorldPoint {
    if (pool.length === 0) return fallback;
    let best = pool[0];
    let bestD = Infinity;
    for (const pt of pool) {
      const d = Math.hypot(pt.x - target.x, pt.y - target.y);
      if (d < bestD) {
        bestD = d;
        best = pt;
      }
    }
    return { x: best.x, y: best.y };
  }

  heightAt(wx: number, wy: number): number {
    const ix = Math.round(wx);
    const iy = Math.round(wy);
    if (ix < 0 || ix >= WORLD_SIZE || iy < 0 || iy >= WORLD_SIZE) return -1;
    return this.heightMap[iy * WORLD_SIZE + ix];
  }

  isInsideDish(wx: number, wy: number): boolean {
    return Math.hypot(wx - WORLD_HALF, wy - WORLD_HALF) <= WORLD_RADIUS - 1.5;
  }

  isWalkable(wx: number, wy: number, bridgeBuilt: boolean, frozenSea = false): boolean {
    if (!this.isInsideDish(wx, wy)) return false;
    if (frozenSea && this.mapId !== 'volcanic_rift') return true;
    const h = this.heightAt(wx, wy);
    if (h >= 0.42) return true;
    if (bridgeBuilt) {
      const minX = Math.min(this.leftDock.x, this.rightDock.x) - 4;
      const maxX = Math.max(this.leftDock.x, this.rightDock.x) + 4;
      const midY = (this.leftDock.y + this.rightDock.y) * 0.5;
      if (wx >= minX && wx <= maxX && Math.abs(wy - midY) <= 5.5) {
        return true;
      }
    }
    return false;
  }

  islandOf(wx: number): IslandId {
    return wx < WORLD_HALF ? 'left' : 'right';
  }

  pickPointOnIsland(island: IslandId): WorldPoint {
    const pool = island === 'left' ? this.leftLand : this.rightLand;
    if (pool.length === 0) return island === 'left' ? { ...this.leftCenter } : { ...this.rightCenter };
    const pt = pool[Math.floor(Math.random() * pool.length)];
    return { x: pt.x, y: pt.y };
  }

  pickRandomPlayablePoint(): WorldPoint {
    const all = [...this.leftLand, ...this.rightLand];
    if (all.length === 0) return { ...this.leftCenter };
    const pt = all[Math.floor(Math.random() * all.length)];
    return { x: pt.x, y: pt.y };
  }
}
