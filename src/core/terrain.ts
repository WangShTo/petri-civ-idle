import type { FactionId, MapId, TerrainMod } from './types';

// Enlarged logical world: 176x176 (~1.9x playable land area vs old 128x128!)
export const WORLD_SIZE = 176;
export const WORLD_HALF = WORLD_SIZE / 2;
export const WORLD_RADIUS = 84;

export type DecorKind = 'pine' | 'palm' | 'vent' | 'ice_crystal' | 'shroom';

export interface TreeSpot {
  x: number;
  y: number;
  faction: FactionId;
  phase: number;
  tall: boolean;
  kind: DecorKind;
}

export interface WorldPoint {
  x: number;
  y: number;
}

export interface BridgeSpan {
  from: WorldPoint;
  to: WorldPoint;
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

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 0.01) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

export class DishTerrain {
  mapId: MapId = 'pangea_tribes';
  readonly heightMap = new Float32Array(WORLD_SIZE * WORLD_SIZE);
  readonly myceliumMap = new Uint8Array(WORLD_SIZE * WORLD_SIZE);
  readonly scorchMap = new Uint8Array(WORLD_SIZE * WORLD_SIZE);
  readonly fissureMap = new Uint8Array(WORLD_SIZE * WORLD_SIZE);
  readonly factionLand: Record<FactionId, WorldPoint[]> = {
    alpha: [],
    beta: [],
    gamma: [],
    delta: [],
  };
  readonly activeFactions: FactionId[] = ['alpha', 'beta', 'gamma'];
  readonly factionCenters: Record<FactionId, WorldPoint> = {
    alpha: { x: WORLD_HALF, y: WORLD_HALF - 38 },
    beta: { x: WORLD_HALF + 36, y: WORLD_HALF + 28 },
    gamma: { x: WORLD_HALF - 36, y: WORLD_HALF + 28 },
    delta: { x: WORLD_HALF, y: WORLD_HALF },
  };
  readonly factionDocks: Record<FactionId, WorldPoint> = {
    alpha: { x: WORLD_HALF, y: WORLD_HALF - 20 },
    beta: { x: WORLD_HALF + 20, y: WORLD_HALF + 12 },
    gamma: { x: WORLD_HALF - 20, y: WORLD_HALF + 12 },
    delta: { x: WORLD_HALF, y: WORLD_HALF },
  };
  readonly bridges: BridgeSpan[] = [];
  readonly shorePoints: WorldPoint[] = [];
  readonly trees: TreeSpot[] = [];

  readonly canvasNormal: HTMLCanvasElement;
  readonly canvasSmog: HTMLCanvasElement;
  readonly canvasRebel: HTMLCanvasElement;
  readonly canvasIce: HTMLCanvasElement;

  constructor(initialMap: MapId = 'pangea_tribes') {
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
    const edgeFalloff = Math.max(0, 1 - Math.pow(dist, 4.4));
    const nx = x * (128 / WORLD_SIZE);
    const ny = y * (128 / WORLD_SIZE);

    if (mapId === 'pangea_tribes') {
      const n =
        vnoise(nx * 0.07 + 3.1, ny * 0.07 + 5.2) * 0.6 +
        vnoise(nx * 0.16 + 11.4, ny * 0.16 + 2.3) * 0.4;
      const dome = Math.exp(-(dist * dist * 1.48)) * 0.8;
      const centerPeak = Math.exp(-(dist * dist * 22)) * 0.16;
      return Math.max(0, (n * 0.34 + dome + centerPeak) * edgeFalloff);
    }

    if (mapId === 'four_archipelago') {
      const n =
        vnoise(nx * 0.085 + 6.4, ny * 0.085 + 1.8) * 0.62 +
        vnoise(nx * 0.18 + 2.2, ny * 0.18 + 9.7) * 0.38;
      const nw = Math.exp(-((dx + 0.43) ** 2 * 9.5 + (dy + 0.41) ** 2 * 9.5)) * 0.8;
      const ne = Math.exp(-((dx - 0.43) ** 2 * 9.5 + (dy + 0.41) ** 2 * 9.5)) * 0.8;
      const sw = Math.exp(-((dx + 0.43) ** 2 * 9.5 + (dy - 0.41) ** 2 * 9.5)) * 0.8;
      const se = Math.exp(-((dx - 0.43) ** 2 * 9.5 + (dy - 0.41) ** 2 * 9.5)) * 0.8;
      const crossChannel = (Math.exp(-(dx * dx * 28)) + Math.exp(-(dy * dy * 28))) * 0.42;
      return Math.max(0, (n * 0.32 + nw + ne + sw + se - crossChannel) * edgeFalloff);
    }

    if (mapId === 'ring_atoll') {
      const n =
        vnoise(nx * 0.08 + 5.7, ny * 0.08 + 1.9) * 0.65 +
        vnoise(nx * 0.17 + 12.1, ny * 0.17 + 7.4) * 0.35;
      const ring = Math.exp(-Math.pow((dist - 0.72) * 5.2, 2)) * 0.8;
      const centerIsle = Math.exp(-(dist * dist * 14.5)) * 0.78;
      const lagoonMoat = Math.exp(-Math.pow((dist - 0.39) * 7.2, 2)) * 0.62;
      return Math.max(0, (n * 0.28 + ring + centerIsle - lagoonMoat) * edgeFalloff);
    }

    if (mapId === 'volcanic_rift') {
      const n =
        vnoise(nx * 0.085 + 8.3, ny * 0.085 + 3.1) * 0.6 +
        vnoise(nx * 0.19 + 2.4, ny * 0.19 + 11.2) * 0.4;
      const riftCurve = dx - Math.sin(dy * 2.8) * 0.13;
      const leftPlate = Math.exp(-((dx + 0.48) ** 2 * 4.2 + dy * dy * 1.9)) * 0.82;
      const rightPlate = Math.exp(-((dx - 0.48) ** 2 * 4.2 + dy * dy * 1.9)) * 0.82;
      const lavaRift = Math.exp(-(riftCurve * riftCurve * 26)) * 0.78;
      return Math.max(0, (n * 0.38 + leftPlate + rightPlate - lavaRift) * edgeFalloff);
    }

    if (mapId === 'glacier_shatter') {
      const n =
        vnoise(nx * 0.075 + 14.2, ny * 0.075 + 6.8) * 0.6 +
        vnoise(nx * 0.17 + 4.1, ny * 0.17 + 9.9) * 0.4;
      const floes =
        Math.exp(-((dx + 0.48) ** 2 * 11.8 + (dy + 0.32) ** 2 * 11.8)) * 0.8 +
        Math.exp(-((dx - 0.46) ** 2 * 11.8 + (dy + 0.35) ** 2 * 11.8)) * 0.8 +
        Math.exp(-((dx + 0.42) ** 2 * 11.8 + (dy - 0.42) ** 2 * 11.8)) * 0.8 +
        Math.exp(-((dx - 0.46) ** 2 * 11.8 + (dy - 0.38) ** 2 * 11.8)) * 0.8 +
        Math.exp(-(dx * dx * 16 + dy * dy * 16)) * 0.78;
      return Math.max(0, (n * 0.3 + floes) * edgeFalloff);
    }

    // fungal_network
    const n =
      vnoise(nx * 0.09 + 3.4, ny * 0.09 + 15.6) * 0.58 +
      vnoise(nx * 0.2 + 7.7, ny * 0.2 + 2.8) * 0.42;
    const topLobe = Math.exp(-((dx) ** 2 * 8.6 + (dy + 0.47) ** 2 * 8.6)) * 0.82;
    const blLobe = Math.exp(-((dx + 0.45) ** 2 * 8.6 + (dy - 0.36) ** 2 * 8.6)) * 0.82;
    const brLobe = Math.exp(-((dx - 0.45) ** 2 * 8.6 + (dy - 0.36) ** 2 * 8.6)) * 0.82;
    const root1 = Math.exp(-Math.pow((dx * 0.78 + (dy + 0.05) * 0.62) * 8.5, 2)) * (dist < 0.58 ? 0.42 : 0);
    const root2 = Math.exp(-Math.pow((dx * 0.78 - (dy + 0.05) * 0.62) * 8.5, 2)) * (dist < 0.58 ? 0.42 : 0);
    const root3 = Math.exp(-Math.pow((dy - 0.36) * 11, 2)) * (Math.abs(dx) < 0.45 ? 0.42 : 0);
    return Math.max(0, (n * 0.3 + topLobe + blLobe + brLobe + Math.max(root1, root2, root3)) * edgeFalloff);
  }

  factionAt(wx: number, wy: number): FactionId {
    const dx = wx - WORLD_HALF;
    const dy = wy - WORLD_HALF;
    if (this.mapId === 'pangea_tribes') {
      if (dy < -8) return 'alpha';
      return dx >= 0 ? 'beta' : 'gamma';
    }
    if (this.mapId === 'four_archipelago') {
      if (dx < 0 && dy < 0) return 'alpha';
      if (dx >= 0 && dy < 0) return 'beta';
      if (dx < 0 && dy >= 0) return 'gamma';
      return 'delta';
    }
    if (this.mapId === 'ring_atoll') {
      const dist = Math.hypot(dx, dy) / WORLD_RADIUS;
      if (dist < 0.33) return 'gamma';
      return dx < 0 ? 'alpha' : 'beta';
    }
    if (this.mapId === 'fungal_network') {
      if (dy < -6) return 'alpha';
      return dx < 0 ? 'beta' : 'gamma';
    }
    if (this.mapId === 'glacier_shatter') {
      const dist = Math.hypot(dx, dy) / WORLD_RADIUS;
      if (dist < 0.26) return 'gamma';
      return dx < 0 ? 'alpha' : 'beta';
    }
    return dx < 0 ? 'alpha' : 'beta';
  }

  private paletteForMap(
    mapId: MapId,
    x: number,
    y: number,
    h: number,
    speck: boolean,
    dither: boolean,
    idx: number,
  ): [number, number, number] {
    // Persistent earthquake canyon / magma crack scar
    if (this.fissureMap[idx] > 0) {
      if (h < 0.34) {
        return dither ? [185, 42, 22] : [72, 22, 28];
      }
      return speck ? [64, 48, 44] : [44, 34, 34];
    }

    // Persistent spore mycelium biome creep
    if (h >= 0.41 && this.myceliumMap[idx] > 0) {
      return speck ? [168, 85, 247] : dither ? [107, 46, 168] : [74, 178, 128];
    }

    let base: [number, number, number];
    if (mapId === 'pangea_tribes') {
      if (h < 0.28) base = speck ? [24, 74, 112] : [18, 58, 92];
      else if (h < 0.38) base = dither ? [52, 152, 174] : [32, 112, 146];
      else if (h < 0.42) base = [226, 202, 146];
      else {
        const fac = this.factionAt(x, y);
        if (fac === 'alpha') {
          base = h > 0.66 ? [168, 128, 72] : speck ? [184, 156, 82] : [156, 134, 72];
        } else if (fac === 'beta') {
          base = h > 0.66 ? [122, 92, 82] : speck ? [142, 112, 88] : [118, 96, 78];
        } else {
          base = h > 0.66 ? [52, 126, 68] : speck ? [88, 178, 86] : [68, 154, 74];
        }
      }
    } else if (mapId === 'four_archipelago') {
      if (h < 0.25) base = speck ? [18, 66, 108] : [14, 52, 88];
      else if (h < 0.35) base = dither ? [42, 136, 168] : [26, 100, 138];
      else if (h < 0.40) base = h > 0.382 ? [178, 240, 238] : [70, 184, 192];
      else if (h < 0.45) base = speck ? [220, 192, 132] : [234, 208, 148];
      else if (h < 0.62) base = speck ? [94, 184, 92] : [72, 160, 78];
      else base = dither ? [58, 136, 68] : [48, 122, 60];
    } else if (mapId === 'ring_atoll') {
      if (h < 0.25) base = speck ? [14, 78, 124] : [10, 58, 98];
      else if (h < 0.35) base = dither && h > 0.31 ? [45, 198, 206] : [20, 142, 168];
      else if (h < 0.40) base = h > 0.382 ? [186, 250, 244] : [82, 224, 214];
      else if (h < 0.455) base = speck ? [242, 222, 168] : [250, 234, 186];
      else {
        const dist = Math.hypot((x - WORLD_HALF) / WORLD_RADIUS, (y - WORLD_HALF) / WORLD_RADIUS);
        if (dist < 0.29) base = speck ? [245, 196, 78] : [218, 165, 58];
        else if (h < 0.62) base = speck ? [102, 204, 108] : [76, 178, 94];
        else base = dither ? [56, 148, 80] : [48, 132, 72];
      }
    } else if (mapId === 'volcanic_rift') {
      if (h < 0.24) base = speck ? [249, 115, 22] : [185, 28, 28];
      else if (h < 0.35) base = dither ? [234, 88, 12] : [153, 27, 27];
      else if (h < 0.40) base = h > 0.382 ? [251, 146, 60] : [124, 45, 18];
      else if (h < 0.45) base = speck ? [92, 64, 51] : [115, 78, 56];
      else if (h < 0.62) base = speck ? [68, 64, 72] : [54, 52, 60];
      else base = dither ? [86, 78, 88] : [72, 65, 74];
    } else if (mapId === 'glacier_shatter') {
      if (h < 0.25) base = speck ? [22, 54, 88] : [16, 40, 72];
      else if (h < 0.35) base = dither ? [46, 106, 144] : [30, 82, 118];
      else if (h < 0.40) base = h > 0.382 ? [210, 240, 252] : [116, 184, 214];
      else if (h < 0.45) base = speck ? [180, 218, 236] : [196, 230, 246];
      else if (h < 0.62) base = speck ? [216, 238, 250] : [196, 224, 242];
      else base = dither ? [234, 246, 255] : [218, 236, 248];
    } else {
      // fungal_network
      if (h < 0.25) base = speck ? [34, 62, 58] : [22, 46, 44];
      else if (h < 0.35) base = dither ? [52, 116, 84] : [36, 86, 68];
      else if (h < 0.40) base = h > 0.382 ? [146, 244, 148] : [78, 164, 106];
      else if (h < 0.46) base = speck ? [88, 206, 134] : [72, 168, 118];
      else if (h < 0.62) base = speck ? [116, 78, 148] : [94, 64, 126];
      else base = dither ? [144, 96, 178] : [124, 82, 158];
    }

    // Wildfire / crater scorch tint on land
    if (h >= 0.41 && this.scorchMap[idx] > 0) {
      return [
        Math.round(base[0] * 0.48),
        Math.round(base[1] * 0.44),
        Math.round(base[2] * 0.42),
      ];
    }
    return base;
  }

  generate(mapId: MapId, mods: TerrainMod[] = []): void {
    this.mapId = mapId;
    this.myceliumMap.fill(0);
    this.scorchMap.fill(0);
    this.fissureMap.fill(0);
    this.trees.length = 0;
    this.bridges.length = 0;

    this.activeFactions.length = 0;
    if (mapId === 'four_archipelago') {
      this.activeFactions.push('alpha', 'beta', 'gamma', 'delta');
    } else if (mapId === 'volcanic_rift') {
      this.activeFactions.push('alpha', 'beta');
    } else {
      this.activeFactions.push('alpha', 'beta', 'gamma');
    }

    for (let y = 0; y < WORLD_SIZE; y++) {
      for (let x = 0; x < WORLD_SIZE; x++) {
        const dx = (x - WORLD_HALF) / WORLD_RADIUS;
        const dy = (y - WORLD_HALF) / WORLD_RADIUS;
        const dist = Math.hypot(dx, dy);
        const idx = y * WORLD_SIZE + x;
        if (dist > 1) {
          this.heightMap[idx] = -1;
          continue;
        }
        this.heightMap[idx] = this.sampleHeight(mapId, x, y, dx, dy, dist);
      }
    }

    for (const m of mods) {
      this.applyModToGrid(m);
    }

    this.rebakeCanvases(true);
    this.populateDecor();
  }

  /**
   * Apply a dynamic terrain mutation (earthquake fissure, tsunami submerge, uplift bridge, spore mycelium, scorch)
   * and immediately re-bake offscreen terrain canvases + walkable pools!
   */
  applyMod(mod: TerrainMod): { changedLandPixels: number } {
    const changed = this.applyModToGrid(mod);
    // Remove trees sunk into water or blasted by fissures
    for (let i = this.trees.length - 1; i >= 0; i--) {
      const t = this.trees[i];
      if (this.heightAt(t.x, t.y) < 0.42) this.trees.splice(i, 1);
    }
    this.rebakeCanvases(false);
    return { changedLandPixels: changed };
  }

  private applyModToGrid(mod: TerrainMod): number {
    let changed = 0;
    const r = Math.max(3, mod.radius);
    const minX = Math.max(0, Math.floor(Math.min(mod.x, mod.x2 ?? mod.x) - r - 2));
    const maxX = Math.min(WORLD_SIZE - 1, Math.ceil(Math.max(mod.x, mod.x2 ?? mod.x) + r + 2));
    const minY = Math.max(0, Math.floor(Math.min(mod.y, mod.y2 ?? mod.y) - r - 2));
    const maxY = Math.min(WORLD_SIZE - 1, Math.ceil(Math.max(mod.y, mod.y2 ?? mod.y) + r + 2));

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const idx = y * WORLD_SIZE + x;
        const h = this.heightMap[idx];
        if (h < 0) continue;

        if (mod.kind === 'fissure') {
          const x2 = mod.x2 ?? mod.x + r * 2;
          const y2 = mod.y2 ?? mod.y + r;
          const wobble = (vnoise(x * 0.18, y * 0.18) - 0.5) * 4.2;
          const d = distToSegment(x, y, mod.x, mod.y, x2, y2) + wobble;
          if (d < r) {
            const cut = (1 - d / r) * 0.42;
            const prevLand = h >= 0.415;
            this.heightMap[idx] = Math.max(0.14, h - cut);
            this.fissureMap[idx] = 1;
            if (prevLand && this.heightMap[idx] < 0.415) changed += 1;
          }
        } else if (mod.kind === 'submerge') {
          const d = Math.hypot(x - mod.x, y - mod.y);
          if (d < r) {
            const fall = 1 - d / r;
            const prevLand = h >= 0.415;
            // Submerge coastal lowlands into shallow water permanently
            if (h < 0.58) {
              this.heightMap[idx] = Math.max(0.24, h - fall * 0.24);
              if (prevLand && this.heightMap[idx] < 0.415) changed += 1;
            }
          }
        } else if (mod.kind === 'uplift') {
          const d = Math.hypot(x - mod.x, y - mod.y);
          if (d < r) {
            const distFromEdge = Math.hypot((x - WORLD_HALF) / WORLD_RADIUS, (y - WORLD_HALF) / WORLD_RADIUS);
            if (distFromEdge < 0.91) {
              const lift = (1 - d / r) * 0.34;
              const prevWater = h < 0.415;
              this.heightMap[idx] = Math.min(0.76, h + lift);
              this.fissureMap[idx] = 0;
              if (prevWater && this.heightMap[idx] >= 0.415) changed += 1;
            }
          }
        } else if (mod.kind === 'mycelium') {
          const d = Math.hypot(x - mod.x, y - mod.y);
          if (d < r && h >= 0.41) {
            if (this.myceliumMap[idx] === 0) changed += 1;
            this.myceliumMap[idx] = 1;
          }
        } else if (mod.kind === 'scorch') {
          const d = Math.hypot(x - mod.x, y - mod.y);
          if (d < r && h >= 0.41) {
            this.scorchMap[idx] = 1;
          }
        }
      }
    }
    return changed;
  }

  private rebakeCanvases(resetSpans: boolean): void {
    this.factionLand.alpha.length = 0;
    this.factionLand.beta.length = 0;
    this.factionLand.gamma.length = 0;
    this.factionLand.delta.length = 0;
    this.shorePoints.length = 0;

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
        const idx = y * WORLD_SIZE + x;
        const h = this.heightMap[idx];
        if (h < 0) continue;

        const p = idx * 4;
        const dx = (x - WORLD_HALF) / WORLD_RADIUS;
        const dy = (y - WORLD_HALF) / WORLD_RADIUS;
        const dist = Math.hypot(dx, dy);

        const speck = ((x * 11 + y * 23) & 7) === 0;
        const dither = ((x + y) & 1) === 0;

        if (h >= 0.43 && dist < 0.90) {
          const fac = this.factionAt(x, y);
          this.factionLand[fac].push({ x, y });
        } else if (h >= 0.375 && h < 0.405 && ((x + y) % 4 === 0)) {
          this.shorePoints.push({ x, y });
        }

        const [nr, ng, nb] = this.paletteForMap(this.mapId, x, y, h, speck, dither, idx);
        dN[p] = nr;
        dN[p + 1] = ng;
        dN[p + 2] = nb;
        dN[p + 3] = 255;

        // Smog palette
        let sr = nr;
        let sg = ng;
        let sb = nb;
        if (h >= 0.40) {
          sr = Math.round(nr * 0.58 + (speck ? 46 : 36));
          sg = Math.round(ng * 0.58 + (speck ? 44 : 34));
          sb = Math.round(nb * 0.58 + (speck ? 48 : 38));
        } else if (h >= 0.25) {
          sr = Math.round(nr * 0.78);
          sg = Math.round(ng * 0.85);
          sb = Math.round(nb * 0.85);
        }
        dS[p] = sr;
        dS[p + 1] = sg;
        dS[p + 2] = sb;
        dS[p + 3] = 255;

        // Rebellion alert palette
        let rr = 14;
        let rg = 18;
        let rb = 34;
        if (h < 0.36) {
          const grid = x % 7 === 0 || y % 7 === 0;
          rr = grid ? 34 : 14;
          rg = 18;
          rb = grid ? 54 : 34;
        } else if (h < 0.42) {
          rr = 244;
          rg = 63;
          rb = 94;
        } else {
          rr = speck ? 52 : 34;
          rg = speck ? 60 : 40;
          rb = speck ? 88 : 62;
        }
        dR[p] = rr;
        dR[p + 1] = rg;
        dR[p + 2] = rb;
        dR[p + 3] = 255;

        // Frozen palette
        let ir = 148;
        let ig = 198;
        let ib = 228;
        if (h < 0.40) {
          ir = dither ? 168 : 138;
          ig = dither ? 222 : 196;
          ib = dither ? 244 : 228;
        } else {
          ir = speck ? 228 : 206;
          ig = speck ? 242 : 226;
          ib = speck ? 252 : 240;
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

    const defaults: Record<FactionId, WorldPoint> = {
      alpha: { x: WORLD_HALF - 30, y: WORLD_HALF - 30 },
      beta: { x: WORLD_HALF + 30, y: WORLD_HALF - 26 },
      gamma: { x: WORLD_HALF - 26, y: WORLD_HALF + 30 },
      delta: { x: WORLD_HALF + 30, y: WORLD_HALF + 30 },
    };
    for (const fac of this.activeFactions) {
      const pool = this.factionLand[fac];
      if (pool.length > 0 || resetSpans) {
        this.factionCenters[fac] = this.centroidOf(pool, defaults[fac]);
        this.factionDocks[fac] = this.closestTo(pool, { x: WORLD_HALF, y: WORLD_HALF }, this.factionCenters[fac]);
      }
    }

    if (resetSpans) {
      this.bridges.length = 0;
      if (this.mapId === 'four_archipelago') {
        this.bridges.push(
          { from: this.factionDocks.alpha, to: this.factionDocks.beta },
          { from: this.factionDocks.gamma, to: this.factionDocks.delta },
          { from: this.factionDocks.alpha, to: this.factionDocks.gamma },
        );
      } else if (this.mapId === 'ring_atoll' || this.mapId === 'glacier_shatter') {
        this.bridges.push(
          { from: this.factionDocks.alpha, to: this.factionCenters.gamma },
          { from: this.factionDocks.beta, to: this.factionCenters.gamma },
        );
      } else if (this.mapId !== 'pangea_tribes' && this.mapId !== 'fungal_network') {
        this.bridges.push({ from: this.factionDocks.alpha, to: this.factionDocks.beta });
      }
    }
  }

  private populateDecor(): void {
    const decorKind: DecorKind =
      this.mapId === 'ring_atoll'
        ? 'palm'
        : this.mapId === 'volcanic_rift'
          ? 'vent'
          : this.mapId === 'glacier_shatter'
            ? 'ice_crystal'
            : this.mapId === 'fungal_network'
              ? 'shroom'
              : 'pine';

    let seed = this.mapId.length * 1997 + this.mapId.charCodeAt(0) * 131;
    const rnd = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const perFaction = Math.max(8, Math.floor(34 / this.activeFactions.length));
    for (const fac of this.activeFactions) {
      const pool = this.factionLand[fac];
      for (let i = 0; i < perFaction && pool.length > 0; i++) {
        const pt = pool[Math.floor(rnd() * pool.length)];
        const tooClose = this.trees.some((t) => Math.hypot(t.x - pt.x, t.y - pt.y) < 10);
        if (!tooClose) {
          this.trees.push({
            x: pt.x,
            y: pt.y,
            faction: fac,
            phase: rnd() * Math.PI * 2,
            tall: rnd() > 0.45,
            kind: decorKind,
          });
        }
      }
    }
  }

  private centroidOf(pool: WorldPoint[], fallback: WorldPoint): WorldPoint {
    if (pool.length === 0) return fallback;
    let sx = 0;
    let sy = 0;
    for (const pt of pool) {
      sx += pt.x;
      sy += pt.y;
    }
    return this.closestTo(pool, { x: sx / pool.length, y: sy / pool.length }, fallback);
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

  isMyceliumAt(wx: number, wy: number): boolean {
    const ix = Math.round(wx);
    const iy = Math.round(wy);
    if (ix < 0 || ix >= WORLD_SIZE || iy < 0 || iy >= WORLD_SIZE) return false;
    return this.myceliumMap[iy * WORLD_SIZE + ix] > 0;
  }

  landCoverageRatio(): number {
    let land = 0;
    let total = 0;
    for (let i = 0; i < this.heightMap.length; i += 4) {
      if (this.heightMap[i] < 0) continue;
      total += 1;
      if (this.heightMap[i] >= 0.415) land += 1;
    }
    return total > 0 ? land / total : 0.4;
  }

  isInsideDish(wx: number, wy: number): boolean {
    return Math.hypot(wx - WORLD_HALF, wy - WORLD_HALF) <= WORLD_RADIUS - 2;
  }

  private pointNearSegment(px: number, py: number, a: WorldPoint, b: WorldPoint, radius: number): boolean {
    return distToSegment(px, py, a.x, a.y, b.x, b.y) <= radius;
  }

  isWalkable(wx: number, wy: number, bridgeBuilt: boolean, frozenSea = false): boolean {
    if (!this.isInsideDish(wx, wy)) return false;
    if (frozenSea && this.mapId !== 'volcanic_rift') return true;
    const h = this.heightAt(wx, wy);
    if (h >= 0.415) return true;
    if (bridgeBuilt) {
      for (const sp of this.bridges) {
        if (this.pointNearSegment(wx, wy, sp.from, sp.to, 6.2)) return true;
      }
    }
    return false;
  }

  pickPointInFaction(faction: FactionId): WorldPoint {
    const pool = this.factionLand[faction];
    if (pool && pool.length > 0) {
      const pt = pool[Math.floor(Math.random() * pool.length)];
      return { x: pt.x, y: pt.y };
    }
    return { ...this.factionCenters[faction] };
  }

  pickRandomPlayablePoint(): WorldPoint {
    const fac = this.activeFactions[Math.floor(Math.random() * this.activeFactions.length)] ?? 'alpha';
    return this.pickPointInFaction(fac);
  }
}
