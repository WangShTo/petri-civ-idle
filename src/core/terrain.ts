import { BIOME_BY_INDEX, BIOME_TO_INDEX, defaultFactionBiomesForMap } from './biomes';
import type { BiomeId, FactionId, MapId, TerrainMod } from './types';

// True expanded v7.0 world: 320x320 (~3.3x area vs v6.0, ~6.2x vs v5.0!)
export const WORLD_SIZE = 320;
export const WORLD_HALF = WORLD_SIZE / 2;
export const WORLD_RADIUS = 152;

export type DecorKind =
  | 'pine'
  | 'palm'
  | 'vent'
  | 'ice_crystal'
  | 'shroom'
  | 'mountain_rock'
  | 'wheat'
  | 'cactus';

export interface TreeSpot {
  x: number;
  y: number;
  faction: FactionId;
  biome: BiomeId;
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
  readonly biomeMap = new Uint8Array(WORLD_SIZE * WORLD_SIZE);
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
  factionBiomes: Record<FactionId, BiomeId> = {
    alpha: 'plain',
    beta: 'mountain',
    gamma: 'forest',
    delta: 'desert',
  };
  readonly factionCenters: Record<FactionId, WorldPoint> = {
    alpha: { x: WORLD_HALF, y: WORLD_HALF - 70 },
    beta: { x: WORLD_HALF + 66, y: WORLD_HALF + 52 },
    gamma: { x: WORLD_HALF - 66, y: WORLD_HALF + 52 },
    delta: { x: WORLD_HALF, y: WORLD_HALF },
  };
  readonly factionDocks: Record<FactionId, WorldPoint> = {
    alpha: { x: WORLD_HALF, y: WORLD_HALF - 36 },
    beta: { x: WORLD_HALF + 36, y: WORLD_HALF + 22 },
    gamma: { x: WORLD_HALF - 36, y: WORLD_HALF + 22 },
    delta: { x: WORLD_HALF, y: WORLD_HALF },
  };
  readonly bridges: BridgeSpan[] = [];
  readonly shorePoints: WorldPoint[] = [];
  readonly trees: TreeSpot[] = [];

  readonly canvasNight: HTMLCanvasElement;
  readonly canvasNormal: HTMLCanvasElement;
  readonly canvasSmog: HTMLCanvasElement;
  readonly canvasRebel: HTMLCanvasElement;
  readonly canvasIce: HTMLCanvasElement;

  constructor(initialMap: MapId = 'pangea_tribes') {
    this.canvasNight = this.makeOffscreen();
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
    const edgeFalloff = Math.max(0, 1 - Math.pow(dist, 4.8));
    const nx = x * (128 / WORLD_SIZE);
    const ny = y * (128 / WORLD_SIZE);

    if (mapId === 'pangea_tribes') {
      const n =
        vnoise(nx * 0.068 + 3.1, ny * 0.068 + 5.2) * 0.56 +
        vnoise(nx * 0.16 + 11.4, ny * 0.16 + 2.3) * 0.3 +
        vnoise(nx * 0.32 + 4.9, ny * 0.32 + 7.1) * 0.14;
      const dome = Math.exp(-(dist * dist * 1.38)) * 0.82;
      const ridge = Math.exp(-((dx - 0.36) ** 2 * 10 + (dy - 0.24) ** 2 * 8)) * 0.22;
      const basin = Math.exp(-dist * dist * 14) * 0.32;
      return Math.max(0, (n * 0.35 + dome + ridge - basin) * edgeFalloff);
    }

    if (mapId === 'four_archipelago') {
      const n =
        vnoise(nx * 0.08 + 6.4, ny * 0.08 + 1.8) * 0.6 +
        vnoise(nx * 0.18 + 2.2, ny * 0.18 + 9.7) * 0.4;
      const nw = Math.exp(-((dx + 0.44) ** 2 * 8.4 + (dy + 0.42) ** 2 * 8.4)) * 0.84;
      const ne = Math.exp(-((dx - 0.44) ** 2 * 8.4 + (dy + 0.42) ** 2 * 8.4)) * 0.86;
      const sw = Math.exp(-((dx + 0.44) ** 2 * 8.4 + (dy - 0.42) ** 2 * 8.4)) * 0.84;
      const se = Math.exp(-((dx - 0.44) ** 2 * 8.4 + (dy - 0.42) ** 2 * 8.4)) * 0.84;
      const crossChannel = (Math.exp(-(dx * dx * 30)) + Math.exp(-(dy * dy * 30))) * 0.42;
      const bars = Math.exp(-((dx + 0.06) ** 2 * 51 + (dy + 0.03) ** 2 * 55)) * 0.36;
      return Math.max(0, (n * 0.32 + nw + ne + sw + se - crossChannel + bars) * edgeFalloff);
    }

    if (mapId === 'ring_atoll') {
      const n =
        vnoise(nx * 0.08 + 5.7, ny * 0.08 + 1.9) * 0.62 +
        vnoise(nx * 0.17 + 12.1, ny * 0.17 + 7.4) * 0.38;
      const ring = Math.exp(-Math.pow((dist - 0.72) * 5.0, 2)) * 0.82;
      const centerIsle = Math.exp(-(dist * dist * 13.5)) * 0.8;
      const lagoonMoat = Math.exp(-Math.pow((dist - 0.39) * 7.2, 2)) * 0.62;
      return Math.max(0, (n * 0.28 + ring + centerIsle - lagoonMoat) * edgeFalloff);
    }

    if (mapId === 'volcanic_rift') {
      const n =
        vnoise(nx * 0.082 + 8.3, ny * 0.082 + 3.1) * 0.58 +
        vnoise(nx * 0.19 + 2.4, ny * 0.19 + 11.2) * 0.42;
      const riftCurve = dx - Math.sin(dy * 2.8) * 0.12;
      const leftPlate = Math.exp(-((dx + 0.48) ** 2 * 3.9 + dy * dy * 1.8)) * 0.85;
      const rightPlate = Math.exp(-((dx - 0.48) ** 2 * 3.9 + dy * dy * 1.8)) * 0.85;
      const lavaRift = Math.exp(-(riftCurve * riftCurve * 28)) * 0.78;
      return Math.max(0, (n * 0.38 + leftPlate + rightPlate - lavaRift) * edgeFalloff);
    }

    if (mapId === 'glacier_shatter') {
      const n =
        vnoise(nx * 0.075 + 14.2, ny * 0.075 + 6.8) * 0.6 +
        vnoise(nx * 0.17 + 4.1, ny * 0.17 + 9.9) * 0.4;
      const floes =
        Math.exp(-((dx + 0.48) ** 2 * 10.6 + (dy + 0.32) ** 2 * 10.6)) * 0.82 +
        Math.exp(-((dx - 0.46) ** 2 * 10.6 + (dy + 0.35) ** 2 * 10.6)) * 0.84 +
        Math.exp(-((dx + 0.42) ** 2 * 10.6 + (dy - 0.42) ** 2 * 10.6)) * 0.82 +
        Math.exp(-((dx - 0.46) ** 2 * 10.6 + (dy - 0.38) ** 2 * 10.6)) * 0.82 +
        Math.exp(-(dx * dx * 15 + dy * dy * 15)) * 0.8;
      return Math.max(0, (n * 0.3 + floes) * edgeFalloff);
    }

    // Four forest stands connected by exposed roots.
    const n =
      vnoise(nx * 0.09 + 3.4, ny * 0.09 + 15.6) * 0.58 +
      vnoise(nx * 0.2 + 7.7, ny * 0.2 + 2.8) * 0.42;
    const topLobe = Math.exp(-((dx) ** 2 * 8.0 + (dy + 0.48) ** 2 * 8.0)) * 0.84;
    const blLobe = Math.exp(-((dx + 0.46) ** 2 * 8.0 + (dy - 0.37) ** 2 * 8.0)) * 0.84;
    const brLobe = Math.exp(-((dx - 0.46) ** 2 * 8.0 + (dy - 0.37) ** 2 * 8.0)) * 0.84;
    const root1 = Math.exp(-Math.pow((dx * 0.78 + (dy + 0.05) * 0.62) * 8.5, 2)) * (dist < 0.6 ? 0.44 : 0);
    const root2 = Math.exp(-Math.pow((dx * 0.78 - (dy + 0.05) * 0.62) * 8.5, 2)) * (dist < 0.6 ? 0.44 : 0);
    const root3 = Math.exp(-Math.pow((dy - 0.37) * 10.5, 2)) * (Math.abs(dx) < 0.46 ? 0.44 : 0);
    const northernIsle = Math.exp(-((dx - 0.42) ** 2 * 16 + (dy + 0.44) ** 2 * 18)) * 0.54;
    return Math.max(0, (n * 0.3 + topLobe + blLobe + brLobe + northernIsle + Math.max(root1, root2, root3)) * edgeFalloff);
  }

  factionAt(wx: number, wy: number): FactionId {
    const dx = wx - WORLD_HALF;
    const dy = wy - WORLD_HALF;
    if (this.mapId === 'pangea_tribes') {
      if (dy < -14) return 'alpha';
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
      if (dy < -10) return 'alpha';
      return dx < 0 ? 'beta' : 'gamma';
    }
    if (this.mapId === 'glacier_shatter') {
      const dist = Math.hypot(dx, dy) / WORLD_RADIUS;
      if (dist < 0.27) return 'gamma';
      return dx < 0 ? 'alpha' : 'beta';
    }
    return dx < 0 ? 'alpha' : 'beta';
  }

  private sampleBiome(x: number, y: number, h: number): BiomeId {
    const nx = x * (128 / WORLD_SIZE);
    const ny = y * (128 / WORLD_SIZE);
    const seamWobble =
      (vnoise(x * 0.045 + 5.1, y * 0.045 + 13.7) - 0.5) * 32 +
      (vnoise(x * 0.16 + 2.3, y * 0.16 + 9.4) - 0.5) * 16 +
      (((x * 7 + y * 13) & 7) - 3.5) * 2.2;
    const seamY =
      (vnoise(x * 0.06 + 11.4, y * 0.06 + 4.2) - 0.5) * 22 +
      (((x * 11 + y * 5) & 7) - 3.5) * 1.6;
    const fac = this.factionAt(x + seamWobble, y + seamY);
    const base = this.factionBiomes[fac] ?? 'plain';
    const n1 = vnoise(nx * 0.095 + 17.3, ny * 0.095 + 9.1);
    const n2 = vnoise(nx * 0.14 + 3.7, ny * 0.14 + 21.4);

    // High alpine ridges become mountain peaks naturally; cold fringes pick up tundra pockets
    if (h > 0.78 && base !== 'desert') return 'mountain';
    if (h > 0.71 && n1 > 0.62 && base !== 'desert') return 'mountain';
    if (base === 'plain' && n1 > 0.76 && h > 0.5) return 'forest';
    if (base === 'forest' && n1 < 0.22 && h < 0.56) return 'plain';
    if (base === 'desert' && n2 > 0.8 && h < 0.53) return 'plain'; // desert oasis pocket!
    if (base === 'mountain' && h < 0.5 && n2 < 0.34) return 'forest';
    if (base === 'tundra' && h > 0.72) return 'mountain';
    return base;
  }

  private paletteForTile(
    mapId: MapId,
    x: number,
    y: number,
    h: number,
    biome: BiomeId,
    speck: boolean,
    dither: boolean,
    idx: number,
  ): [number, number, number] {
    // Persistent earthquake canyon / magma crack scar
    if (this.fissureMap[idx] > 0) {
      if (h < 0.35) return dither ? [195, 48, 24] : [76, 24, 30];
      return speck ? [68, 50, 46] : [46, 36, 36];
    }

    // Persistent spore mycelium biome creep
    if (h >= 0.415 && this.myceliumMap[idx] > 0) {
      return speck ? [172, 92, 248] : dither ? [108, 48, 170] : [76, 182, 130];
    }

    let base: [number, number, number];
    // Water / lava / glacial sea palettes by map
    if (h < 0.415) {
      if (mapId === 'volcanic_rift') {
        if (h < 0.24) base = speck ? [249, 115, 22] : [185, 28, 28];
        else if (h < 0.35) base = dither ? [234, 88, 12] : [153, 27, 27];
        else base = h > 0.388 ? [251, 146, 60] : [124, 45, 18];
      } else if (mapId === 'glacier_shatter') {
        if (h < 0.25) base = speck ? [20, 52, 88] : [14, 38, 70];
        else if (h < 0.36) base = dither ? [42, 102, 142] : [26, 78, 116];
        else base = h > 0.39 ? [206, 238, 252] : [102, 176, 210];
      } else if (mapId === 'fungal_network') {
        if (h < 0.25) base = speck ? [30, 58, 56] : [20, 44, 42];
        else if (h < 0.36) base = dither ? [48, 112, 82] : [32, 82, 66];
        else base = h > 0.39 ? [142, 240, 148] : [74, 158, 104];
      } else if (mapId === 'ring_atoll') {
        if (h < 0.25) base = speck ? [14, 76, 122] : [10, 56, 96];
        else if (h < 0.36) base = dither && h > 0.31 ? [42, 194, 204] : [20, 138, 166];
        else base = h > 0.39 ? [184, 248, 242] : [78, 220, 212];
      } else {
        if (h < 0.26) base = speck ? [20, 68, 110] : [14, 52, 88];
        else if (h < 0.365) base = dither ? [44, 138, 170] : [28, 102, 140];
        else base = h > 0.395 ? [178, 238, 238] : [68, 180, 192];
      }
      return base;
    }

    // Coastal shoreline sand / frost shore
    if (h < 0.445) {
      if (biome === 'tundra') base = speck ? [182, 218, 238] : [196, 228, 246];
      else if (biome === 'mountain' && mapId === 'volcanic_rift') base = speck ? [94, 68, 56] : [112, 82, 62];
      else if (biome === 'desert') base = speck ? [236, 206, 134] : [244, 216, 148];
      else base = speck ? [218, 194, 138] : [232, 210, 154];
    } else if (biome === 'plain') {
      // Rich sunlit golden-green fertile meadows
      if (h > 0.68) base = speck ? [144, 188, 76] : [126, 174, 68];
      else if (h > 0.55) base = speck ? [154, 198, 84] : dither ? [132, 184, 74] : [118, 172, 70];
      else base = speck ? [168, 206, 92] : [142, 190, 82];
    } else if (biome === 'forest') {
      // Deep emerald canopy & mossy woodland
      const canopy = ((x * 5 + y * 9) & 15) < 4;
      if (h > 0.66) base = canopy ? [32, 92, 52] : [42, 114, 62];
      else if (h > 0.54) base = speck ? [58, 144, 74] : canopy ? [36, 102, 56] : [48, 128, 66];
      else base = speck ? [72, 158, 82] : [56, 138, 72];
    } else if (biome === 'mountain') {
      // Alpine slate rock ridges with snow-capped summits
      if (h > 0.79) base = speck ? [242, 248, 255] : [220, 232, 244];
      else if (h > 0.69) base = dither ? [148, 156, 168] : [122, 130, 142];
      else if (h > 0.57) base = speck ? [112, 118, 128] : [94, 100, 112];
      else base = speck ? [108, 102, 92] : [92, 88, 82];
    } else if (biome === 'desert') {
      // Warm ochre dunes with wind ripple dither
      const ripple = ((x + Math.floor(y * 0.5)) & 7) === 0;
      if (h > 0.66) base = ripple ? [204, 138, 62] : [188, 122, 54];
      else if (h > 0.54) base = ripple ? [234, 178, 92] : speck ? [216, 158, 76] : [224, 168, 84];
      else base = ripple ? [242, 194, 108] : [230, 182, 98];
    } else {
      // tundra: frozen blue-white snowfield & permafrost
      if (h > 0.68) base = speck ? [240, 248, 255] : [222, 238, 250];
      else if (h > 0.54) base = speck ? [212, 234, 248] : dither ? [196, 224, 242] : [184, 214, 236];
      else base = speck ? [174, 208, 230] : [162, 198, 224];
    }

    // Wildfire / crater scorch tint on land
    if (this.scorchMap[idx] > 0) {
      return [
        Math.round(base[0] * 0.48),
        Math.round(base[1] * 0.44),
        Math.round(base[2] * 0.42),
      ];
    }
    return base;
  }

  generate(mapId: MapId, mods: TerrainMod[] = [], customBiomes?: Record<FactionId, BiomeId>): void {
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

    this.factionBiomes = customBiomes ? { ...customBiomes } : defaultFactionBiomesForMap(mapId);

    for (let y = 0; y < WORLD_SIZE; y++) {
      for (let x = 0; x < WORLD_SIZE; x++) {
        const dx = (x - WORLD_HALF) / WORLD_RADIUS;
        const dy = (y - WORLD_HALF) / WORLD_RADIUS;
        const dist = Math.hypot(dx, dy);
        const idx = y * WORLD_SIZE + x;
        if (dist > 1) {
          this.heightMap[idx] = -1;
          this.biomeMap[idx] = 0;
          continue;
        }
        const h = this.sampleHeight(mapId, x, y, dx, dy, dist);
        this.heightMap[idx] = h;
        const b = this.sampleBiome(x, y, h);
        this.biomeMap[idx] = BIOME_TO_INDEX[b];
      }
    }

    for (const m of mods) {
      this.applyModToGrid(m);
    }

    this.rebakeCanvases(true);
    this.populateDecor();
  }

  applyMod(mod: TerrainMod): { changedLandPixels: number } {
    const changed = this.applyModToGrid(mod);
    for (let i = this.trees.length - 1; i >= 0; i--) {
      const t = this.trees[i];
      if (this.heightAt(t.x, t.y) < 0.42) this.trees.splice(i, 1);
    }
    this.rebakeCanvases(false);
    return { changedLandPixels: changed };
  }

  private applyModToGrid(mod: TerrainMod): number {
    let changed = 0;
    const r = Math.max(4, mod.radius);
    const minX = Math.max(0, Math.floor(Math.min(mod.x, mod.x2 ?? mod.x) - r - 3));
    const maxX = Math.min(WORLD_SIZE - 1, Math.ceil(Math.max(mod.x, mod.x2 ?? mod.x) + r + 3));
    const minY = Math.max(0, Math.floor(Math.min(mod.y, mod.y2 ?? mod.y) - r - 3));
    const maxY = Math.min(WORLD_SIZE - 1, Math.ceil(Math.max(mod.y, mod.y2 ?? mod.y) + r + 3));

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const idx = y * WORLD_SIZE + x;
        const h = this.heightMap[idx];
        if (h < 0) continue;

        if (mod.kind === 'fissure') {
          const x2 = mod.x2 ?? mod.x + r * 2.2;
          const y2 = mod.y2 ?? mod.y + r;
          const wobble = (vnoise(x * 0.14, y * 0.14) - 0.5) * 6.5;
          const d = distToSegment(x, y, mod.x, mod.y, x2, y2) + wobble;
          if (d < r) {
            const cut = (1 - d / r) * 0.44;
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
            if (h < 0.6) {
              this.heightMap[idx] = Math.max(0.24, h - fall * 0.25);
              if (prevLand && this.heightMap[idx] < 0.415) changed += 1;
            }
          }
        } else if (mod.kind === 'uplift') {
          const d = Math.hypot(x - mod.x, y - mod.y);
          if (d < r) {
            const distFromEdge = Math.hypot((x - WORLD_HALF) / WORLD_RADIUS, (y - WORLD_HALF) / WORLD_RADIUS);
            if (distFromEdge < 0.92) {
              const lift = (1 - d / r) * 0.36;
              const prevWater = h < 0.415;
              this.heightMap[idx] = Math.min(0.76, h + lift);
              this.fissureMap[idx] = 0;
              if (prevWater && this.heightMap[idx] >= 0.415) changed += 1;
            }
          }
        } else if (mod.kind === 'reclaim') {
          const toX = mod.x2 ?? mod.x;
          const toY = mod.y2 ?? mod.y;
          const radial = toX === mod.x && toY === mod.y;
          const coast = radial ? Math.hypot(x - mod.x, y - mod.y) : distToSegment(x, y, mod.x, mod.y, toX, toY);
          if (coast < r) {
            const height = 0.56 - (coast / r) * 0.125;
            this.heightMap[idx] = Math.max(h, height);
            this.fissureMap[idx] = 0;
            if (h < 0.415) changed++;
          }
        } else if (mod.kind === 'mycelium') {
          const d = Math.hypot(x - mod.x, y - mod.y);
          if (d < r && h >= 0.415) {
            if (this.myceliumMap[idx] === 0) changed += 1;
            this.myceliumMap[idx] = 1;
          }
        } else if (mod.kind === 'scorch') {
          const d = Math.hypot(x - mod.x, y - mod.y);
          if (d < r && h >= 0.415) {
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
    const cNight = this.canvasNight.getContext('2d');
    const cSmog = this.canvasSmog.getContext('2d');
    const cReb = this.canvasRebel.getContext('2d');
    const cIce = this.canvasIce.getContext('2d');
    if (!cNorm || !cNight || !cSmog || !cReb || !cIce) return;

    const imgNorm = cNorm.createImageData(WORLD_SIZE, WORLD_SIZE);
    const imgSmog = cSmog.createImageData(WORLD_SIZE, WORLD_SIZE);
    const imgReb = cReb.createImageData(WORLD_SIZE, WORLD_SIZE);
    const imgIce = cIce.createImageData(WORLD_SIZE, WORLD_SIZE);
    const imgNight = cNight.createImageData(WORLD_SIZE, WORLD_SIZE);
    const dNight = imgNight.data;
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
        const biome = BIOME_BY_INDEX[this.biomeMap[idx]] ?? 'plain';

        // Sample land points every 2nd tile to keep pool fast on 320x320 while covering all land
        if (h >= 0.43 && dist < 0.91 && ((x & 1) === 0 && (y & 1) === 0)) {
          const fac = this.factionAt(x, y);
          this.factionLand[fac].push({ x, y });
        } else if (h >= 0.375 && h < 0.405 && ((x + y) % 6 === 0)) {
          this.shorePoints.push({ x, y });
        }

        const [nr, ng, nb] = this.paletteForTile(this.mapId, x, y, h, biome, speck, dither, idx);
        // The starter terrain blends into the ocean instead of showing its bake boundary.
        const lava = this.mapId === 'volcanic_rift'
          ? Math.max(0, 1 - Math.abs(dx - Math.sin(dy * 2.8) * 0.12) / 0.32) * Math.max(0, 1 - (dy / 0.86) ** 4)
          : 0;
        const coverage = Math.round(255 * Math.min(1, Math.max(lava, (h - 0.035) / 0.32)));
        dN[p] = nr;
        dN[p + 1] = ng;
        dN[p + 2] = nb;
        dN[p + 3] = coverage;
        dNight[p] = nr * 0.19 + 9;
        dNight[p + 1] = ng * 0.22 + 12;
        dNight[p + 2] = nb * 0.34 + 21;
        dNight[p + 3] = coverage;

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
        dS[p + 3] = coverage;

        // Rebellion alert palette
        let rr = 14;
        let rg = 18;
        let rb = 34;
        if (h < 0.36) {
          const grid = x % 10 === 0 || y % 10 === 0;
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
        dR[p + 3] = coverage;

        // Frozen palette (strait ice bridge tint!)
        let ir = 148;
        let ig = 198;
        let ib = 228;
        if (h < 0.40) {
          ir = dither ? 172 : 140;
          ig = dither ? 226 : 200;
          ib = dither ? 248 : 232;
        } else {
          ir = Math.round(nr * 0.25 + (speck ? 186 : 168));
          ig = Math.round(ng * 0.25 + (speck ? 196 : 182));
          ib = Math.round(nb * 0.25 + (speck ? 204 : 194));
        }
        dI[p] = ir;
        dI[p + 1] = ig;
        dI[p + 2] = ib;
        dI[p + 3] = coverage;
      }
    }

    cNorm.putImageData(imgNorm, 0, 0);
    cNight.putImageData(imgNight, 0, 0);
    cSmog.putImageData(imgSmog, 0, 0);
    cReb.putImageData(imgReb, 0, 0);
    cIce.putImageData(imgIce, 0, 0);

    const defaults: Record<FactionId, WorldPoint> = {
      alpha: { x: WORLD_HALF - 56, y: WORLD_HALF - 56 },
      beta: { x: WORLD_HALF + 56, y: WORLD_HALF - 48 },
      gamma: { x: WORLD_HALF - 48, y: WORLD_HALF + 56 },
      delta: { x: WORLD_HALF + 56, y: WORLD_HALF + 56 },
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
      } else if (this.mapId === 'volcanic_rift') {
        this.bridges.push({ from: this.factionDocks.alpha, to: this.factionDocks.beta });
      }
    }
  }

  private decorKindForBiome(biome: BiomeId, r: number): DecorKind {
    if (this.mapId === 'fungal_network' && r > 0.55) return 'shroom';
    if (this.mapId === 'volcanic_rift' && biome === 'mountain' && r > 0.65) return 'vent';
    if (biome === 'forest') return 'pine';
    if (biome === 'mountain') return 'mountain_rock';
    if (biome === 'desert') return r > 0.72 ? 'palm' : 'cactus';
    if (biome === 'tundra') return 'ice_crystal';
    // plain
    return r > 0.62 ? 'pine' : 'wheat';
  }

  private populateDecor(): void {
    let seed = this.mapId.length * 1997 + this.mapId.charCodeAt(0) * 131;
    const rnd = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const perFaction = Math.max(22, Math.floor(88 / this.activeFactions.length));
    for (const fac of this.activeFactions) {
      const pool = this.factionLand[fac];
      for (let i = 0; i < perFaction && pool.length > 0; i++) {
        const pt = pool[Math.floor(rnd() * pool.length)];
        const b = this.biomeAt(pt.x, pt.y);
        const minGap = b === 'forest' ? 11 : 16;
        const tooClose = this.trees.some((t) => Math.hypot(t.x - pt.x, t.y - pt.y) < minGap);
        if (!tooClose) {
          this.trees.push({
            x: pt.x,
            y: pt.y,
            faction: fac,
            biome: b,
            phase: rnd() * Math.PI * 2,
            tall: rnd() > 0.42,
            kind: this.decorKindForBiome(b, rnd()),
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

  biomeAt(wx: number, wy: number): BiomeId {
    const ix = Math.round(wx);
    const iy = Math.round(wy);
    if (ix < 0 || ix >= WORLD_SIZE || iy < 0 || iy >= WORLD_SIZE) return 'plain';
    return BIOME_BY_INDEX[this.biomeMap[iy * WORLD_SIZE + ix]] ?? 'plain';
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
    for (let i = 0; i < this.heightMap.length; i += 8) {
      if (this.heightMap[i] < 0) continue;
      total += 1;
      if (this.heightMap[i] >= 0.415) land += 1;
    }
    return total > 0 ? land / total : 0.4;
  }

  isInsideDish(wx: number, wy: number): boolean {
    return Math.hypot(wx - WORLD_HALF, wy - WORLD_HALF) <= WORLD_RADIUS - 3;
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
        if (this.pointNearSegment(wx, wy, sp.from, sp.to, 10.5)) return true;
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
