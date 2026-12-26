import type { FactionId, MapId } from './types';

export const WORLD_SIZE = 128;
export const WORLD_HALF = WORLD_SIZE / 2;
export const WORLD_RADIUS = 61;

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

export class DishTerrain {
  mapId: MapId = 'pangea_tribes';
  readonly heightMap = new Float32Array(WORLD_SIZE * WORLD_SIZE);
  readonly factionLand: Record<FactionId, WorldPoint[]> = {
    alpha: [],
    beta: [],
    gamma: [],
    delta: [],
  };
  readonly activeFactions: FactionId[] = ['alpha', 'beta', 'gamma'];
  readonly factionCenters: Record<FactionId, WorldPoint> = {
    alpha: { x: 64, y: 34 },
    beta: { x: 90, y: 84 },
    gamma: { x: 38, y: 84 },
    delta: { x: 64, y: 64 },
  };
  readonly factionDocks: Record<FactionId, WorldPoint> = {
    alpha: { x: 64, y: 48 },
    beta: { x: 78, y: 72 },
    gamma: { x: 50, y: 72 },
    delta: { x: 64, y: 64 },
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
    const edgeFalloff = Math.max(0, 1 - Math.pow(dist, 4.0));

    if (mapId === 'pangea_tribes') {
      // ONE giant continuous super-continent ringed by shallow coastal water, shared by 3 rival tribes!
      const n =
        vnoise(x * 0.07 + 3.1, y * 0.07 + 5.2) * 0.6 +
        vnoise(x * 0.16 + 11.4, y * 0.16 + 2.3) * 0.4;
      const dome = Math.exp(-(dist * dist * 1.65)) * 0.78;
      // Subtle highland ridge in center where the 3 tribes meet
      const centerPeak = Math.exp(-(dist * dist * 24)) * 0.16;
      return Math.max(0, (n * 0.34 + dome + centerPeak) * edgeFalloff);
    }

    if (mapId === 'four_archipelago') {
      // 4 distinct islands (NW / NE / SW / SE) separated by a cross-channel + tiny central reef!
      const n =
        vnoise(x * 0.085 + 6.4, y * 0.085 + 1.8) * 0.62 +
        vnoise(x * 0.18 + 2.2, y * 0.18 + 9.7) * 0.38;
      const nw = Math.exp(-((dx + 0.43) ** 2 * 10.5 + (dy + 0.41) ** 2 * 10.5)) * 0.78;
      const ne = Math.exp(-((dx - 0.43) ** 2 * 10.5 + (dy + 0.41) ** 2 * 10.5)) * 0.78;
      const sw = Math.exp(-((dx + 0.43) ** 2 * 10.5 + (dy - 0.41) ** 2 * 10.5)) * 0.78;
      const se = Math.exp(-((dx - 0.43) ** 2 * 10.5 + (dy - 0.41) ** 2 * 10.5)) * 0.78;
      const crossChannel = (Math.exp(-(dx * dx * 28)) + Math.exp(-(dy * dy * 28))) * 0.42;
      return Math.max(0, (n * 0.32 + nw + ne + sw + se - crossChannel) * edgeFalloff);
    }

    if (mapId === 'ring_atoll') {
      // Outer circular coral ring + 1 distinct central treasure island inside the lagoon!
      const n =
        vnoise(x * 0.08 + 5.7, y * 0.08 + 1.9) * 0.65 +
        vnoise(x * 0.17 + 12.1, y * 0.17 + 7.4) * 0.35;
      const ring = Math.exp(-Math.pow((dist - 0.71) * 5.6, 2)) * 0.78;
      const centerIsle = Math.exp(-(dist * dist * 16.5)) * 0.76;
      const lagoonMoat = Math.exp(-Math.pow((dist - 0.38) * 7.2, 2)) * 0.62;
      return Math.max(0, (n * 0.28 + ring + centerIsle - lagoonMoat) * edgeFalloff);
    }

    if (mapId === 'volcanic_rift') {
      // 2 dark volcanic basalt continents split by a winding molten magma river!
      const n =
        vnoise(x * 0.085 + 8.3, y * 0.085 + 3.1) * 0.6 +
        vnoise(x * 0.19 + 2.4, y * 0.19 + 11.2) * 0.4;
      const riftCurve = dx - Math.sin(dy * 2.8) * 0.13;
      const leftPlate = Math.exp(-((dx + 0.48) ** 2 * 4.6 + dy * dy * 2.0)) * 0.8;
      const rightPlate = Math.exp(-((dx - 0.48) ** 2 * 4.6 + dy * dy * 2.0)) * 0.8;
      const lavaRift = Math.exp(-(riftCurve * riftCurve * 26)) * 0.78;
      return Math.max(0, (n * 0.38 + leftPlate + rightPlate - lavaRift) * edgeFalloff);
    }

    if (mapId === 'glacier_shatter') {
      // 5 scattered glacier ice floes that unite into 1 frozen continent in winter!
      const n =
        vnoise(x * 0.075 + 14.2, y * 0.075 + 6.8) * 0.6 +
        vnoise(x * 0.17 + 4.1, y * 0.17 + 9.9) * 0.4;
      const floes =
        Math.exp(-((dx + 0.48) ** 2 * 13 + (dy + 0.32) ** 2 * 13)) * 0.78 +
        Math.exp(-((dx - 0.46) ** 2 * 13 + (dy + 0.35) ** 2 * 13)) * 0.78 +
        Math.exp(-((dx + 0.42) ** 2 * 13 + (dy - 0.42) ** 2 * 13)) * 0.78 +
        Math.exp(-((dx - 0.46) ** 2 * 13 + (dy - 0.38) ** 2 * 13)) * 0.78 +
        Math.exp(-(dx * dx * 18 + dy * dy * 18)) * 0.76;
      return Math.max(0, (n * 0.3 + floes) * edgeFalloff);
    }

    // fungal_network: 3 vibrant fungal islands in a triangle connected by glowing living mycelium causeways!
    const n =
      vnoise(x * 0.09 + 3.4, y * 0.09 + 15.6) * 0.58 +
      vnoise(x * 0.2 + 7.7, y * 0.2 + 2.8) * 0.42;
    const topLobe = Math.exp(-((dx) ** 2 * 9.5 + (dy + 0.47) ** 2 * 9.5)) * 0.8;
    const blLobe = Math.exp(-((dx + 0.45) ** 2 * 9.5 + (dy - 0.36) ** 2 * 9.5)) * 0.8;
    const brLobe = Math.exp(-((dx - 0.45) ** 2 * 9.5 + (dy - 0.36) ** 2 * 9.5)) * 0.8;
    // Living mycelium natural thin bridges connecting the 3 fungal islands!
    const root1 = Math.exp(-Math.pow((dx * 0.78 + (dy + 0.05) * 0.62) * 8.5, 2)) * (dist < 0.58 ? 0.42 : 0);
    const root2 = Math.exp(-Math.pow((dx * 0.78 - (dy + 0.05) * 0.62) * 8.5, 2)) * (dist < 0.58 ? 0.42 : 0);
    const root3 = Math.exp(-Math.pow((dy - 0.36) * 11, 2)) * (Math.abs(dx) < 0.45 ? 0.42 : 0);
    return Math.max(0, (n * 0.3 + topLobe + blLobe + brLobe + Math.max(root1, root2, root3)) * edgeFalloff);
  }

  factionAt(wx: number, wy: number): FactionId {
    const dx = wx - WORLD_HALF;
    const dy = wy - WORLD_HALF;
    if (this.mapId === 'pangea_tribes') {
      // 3 wedge territories meeting at the center of the single continent!
      if (dy < -6) return 'alpha'; // North Flame Tribe
      return dx >= 0 ? 'beta' : 'gamma'; // SE Oil vs SW Forest
    }
    if (this.mapId === 'four_archipelago') {
      if (dx < 0 && dy < 0) return 'alpha';
      if (dx >= 0 && dy < 0) return 'beta';
      if (dx < 0 && dy >= 0) return 'gamma';
      return 'delta';
    }
    if (this.mapId === 'ring_atoll') {
      const dist = Math.hypot(dx, dy) / WORLD_RADIUS;
      if (dist < 0.32) return 'gamma'; // Center Sanctuary Isle!
      return dx < 0 ? 'alpha' : 'beta'; // West Ring vs East Ring
    }
    if (this.mapId === 'fungal_network') {
      if (dy < -4) return 'alpha';
      return dx < 0 ? 'beta' : 'gamma';
    }
    if (this.mapId === 'glacier_shatter') {
      const dist = Math.hypot(dx, dy) / WORLD_RADIUS;
      if (dist < 0.25) return 'gamma';
      return dx < 0 ? 'alpha' : 'beta';
    }
    // volcanic_rift: 2 plates
    return dx < 0 ? 'alpha' : 'beta';
  }

  private paletteForMap(
    mapId: MapId,
    x: number,
    y: number,
    h: number,
    speck: boolean,
    dither: boolean,
  ): [number, number, number] {
    if (mapId === 'pangea_tribes') {
      if (h < 0.28) return speck ? [24, 74, 112] : [18, 58, 92];
      if (h < 0.38) return dither ? [52, 152, 174] : [32, 112, 146];
      if (h < 0.42) return [226, 202, 146]; // coast sand
      // Subtle visual biome tint per tribe territory on the ONE continent!
      const fac = this.factionAt(x, y);
      if (fac === 'alpha') {
        // Warm golden-steppe North
        return h > 0.66 ? [168, 128, 72] : speck ? [184, 156, 82] : [156, 134, 72];
      }
      if (fac === 'beta') {
        // Rocky terracotta / iron-rich SE
        return h > 0.66 ? [122, 92, 82] : speck ? [142, 112, 88] : [118, 96, 78];
      }
      // Lush emerald forest SW
      return h > 0.66 ? [52, 126, 68] : speck ? [88, 178, 86] : [68, 154, 74];
    }

    if (mapId === 'four_archipelago') {
      if (h < 0.25) return speck ? [18, 66, 108] : [14, 52, 88];
      if (h < 0.35) return dither ? [42, 136, 168] : [26, 100, 138];
      if (h < 0.40) return h > 0.382 ? [178, 240, 238] : [70, 184, 192];
      if (h < 0.45) return speck ? [220, 192, 132] : [234, 208, 148];
      if (h < 0.62) return speck ? [94, 184, 92] : [72, 160, 78];
      return dither ? [58, 136, 68] : [48, 122, 60];
    }

    if (mapId === 'ring_atoll') {
      if (h < 0.25) return speck ? [14, 78, 124] : [10, 58, 98];
      if (h < 0.35) return dither && h > 0.31 ? [45, 198, 206] : [20, 142, 168];
      if (h < 0.40) return h > 0.382 ? [186, 250, 244] : [82, 224, 214];
      if (h < 0.455) return speck ? [242, 222, 168] : [250, 234, 186];
      const dist = Math.hypot((x - WORLD_HALF) / WORLD_RADIUS, (y - WORLD_HALF) / WORLD_RADIUS);
      if (dist < 0.28) {
        // Golden sacred center island!
        return speck ? [245, 196, 78] : [218, 165, 58];
      }
      if (h < 0.62) return speck ? [102, 204, 108] : [76, 178, 94];
      return dither ? [56, 148, 80] : [48, 132, 72];
    }

    if (mapId === 'volcanic_rift') {
      if (h < 0.24) return speck ? [249, 115, 22] : [185, 28, 28];
      if (h < 0.35) return dither ? [234, 88, 12] : [153, 27, 27];
      if (h < 0.40) return h > 0.382 ? [251, 146, 60] : [124, 45, 18];
      if (h < 0.45) return speck ? [92, 64, 51] : [115, 78, 56];
      if (h < 0.62) return speck ? [68, 64, 72] : [54, 52, 60];
      return dither ? [86, 78, 88] : [72, 65, 74];
    }

    if (mapId === 'glacier_shatter') {
      if (h < 0.25) return speck ? [22, 54, 88] : [16, 40, 72];
      if (h < 0.35) return dither ? [46, 106, 144] : [30, 82, 118];
      if (h < 0.40) return h > 0.382 ? [210, 240, 252] : [116, 184, 214];
      if (h < 0.45) return speck ? [180, 218, 236] : [196, 230, 246];
      if (h < 0.62) return speck ? [216, 238, 250] : [196, 224, 242];
      return dither ? [234, 246, 255] : [218, 236, 248];
    }

    // fungal_network
    if (h < 0.25) return speck ? [34, 62, 58] : [22, 46, 44];
    if (h < 0.35) return dither ? [52, 116, 84] : [36, 86, 68];
    if (h < 0.40) return h > 0.382 ? [146, 244, 148] : [78, 164, 106];
    if (h < 0.46) return speck ? [88, 206, 134] : [72, 168, 118]; // glowing mycelium causeways!
    if (h < 0.62) return speck ? [116, 78, 148] : [94, 64, 126];
    return dither ? [144, 96, 178] : [124, 82, 158];
  }

  generate(mapId: MapId): void {
    this.mapId = mapId;
    this.factionLand.alpha.length = 0;
    this.factionLand.beta.length = 0;
    this.factionLand.gamma.length = 0;
    this.factionLand.delta.length = 0;
    this.shorePoints.length = 0;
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

        if (h >= 0.435 && dist < 0.89) {
          const fac = this.factionAt(x, y);
          this.factionLand[fac].push({ x, y });
        } else if (h >= 0.382 && h < 0.402 && ((x + y) % 3 === 0)) {
          this.shorePoints.push({ x, y });
        }

        const [nr, ng, nb] = this.paletteForMap(mapId, x, y, h, speck, dither);
        dN[p] = nr;
        dN[p + 1] = ng;
        dN[p + 2] = nb;
        dN[p + 3] = 255;

        // Smog palette
        let sr = nr;
        let sg = ng;
        let sb = nb;
        if (h >= 0.40) {
          sr = speck ? 90 : 76;
          sg = speck ? 88 : 74;
          sb = speck ? 98 : 84;
        } else if (h >= 0.25) {
          sr = Math.round(nr * 0.78);
          sg = Math.round(ng * 0.85);
          sb = Math.round(nb * 0.85);
        }
        dS[p] = sr;
        dS[p + 1] = sg;
        dS[p + 2] = sb;
        dS[p + 3] = 255;

        // Rebellion cyber alert palette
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

    // Derive centers & docks per active faction
    const defaults: Record<FactionId, WorldPoint> = {
      alpha: { x: 42, y: 42 },
      beta: { x: 86, y: 46 },
      gamma: { x: 46, y: 84 },
      delta: { x: 86, y: 84 },
    };
    for (const fac of this.activeFactions) {
      const pool = this.factionLand[fac];
      this.factionCenters[fac] = this.centroidOf(pool, defaults[fac]);
      this.factionDocks[fac] = this.closestTo(pool, { x: WORLD_HALF, y: WORLD_HALF }, this.factionCenters[fac]);
    }

    // Build topology-specific bridge spans
    if (mapId === 'four_archipelago') {
      this.bridges.push(
        { from: this.factionDocks.alpha, to: this.factionDocks.beta },
        { from: this.factionDocks.gamma, to: this.factionDocks.delta },
        { from: this.factionDocks.alpha, to: this.factionDocks.gamma },
      );
    } else if (mapId === 'ring_atoll') {
      this.bridges.push(
        { from: this.factionDocks.alpha, to: this.factionCenters.gamma },
        { from: this.factionDocks.beta, to: this.factionCenters.gamma },
      );
    } else if (mapId === 'glacier_shatter') {
      this.bridges.push(
        { from: this.factionDocks.alpha, to: this.factionCenters.gamma },
        { from: this.factionDocks.beta, to: this.factionCenters.gamma },
      );
    } else if (mapId !== 'pangea_tribes' && mapId !== 'fungal_network') {
      this.bridges.push({ from: this.factionDocks.alpha, to: this.factionDocks.beta });
    }

    // Map-specific natural decorations
    const decorKind: DecorKind =
      mapId === 'ring_atoll'
        ? 'palm'
        : mapId === 'volcanic_rift'
          ? 'vent'
          : mapId === 'glacier_shatter'
            ? 'ice_crystal'
            : mapId === 'fungal_network'
              ? 'shroom'
              : 'pine';

    let seed = mapId.length * 1997 + mapId.charCodeAt(0) * 131;
    const rnd = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const perFaction = Math.max(6, Math.floor(24 / this.activeFactions.length));
    for (const fac of this.activeFactions) {
      const pool = this.factionLand[fac];
      for (let i = 0; i < perFaction && pool.length > 0; i++) {
        const pt = pool[Math.floor(rnd() * pool.length)];
        const tooClose = this.trees.some((t) => Math.hypot(t.x - pt.x, t.y - pt.y) < 7);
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

  isInsideDish(wx: number, wy: number): boolean {
    return Math.hypot(wx - WORLD_HALF, wy - WORLD_HALF) <= WORLD_RADIUS - 1.5;
  }

  private pointNearSegment(px: number, py: number, a: WorldPoint, b: WorldPoint, radius: number): boolean {
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const lenSq = vx * vx + vy * vy;
    if (lenSq < 0.01) return Math.hypot(px - a.x, py - a.y) <= radius;
    const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / lenSq));
    const cx = a.x + vx * t;
    const cy = a.y + vy * t;
    return Math.hypot(px - cx, py - cy) <= radius;
  }

  isWalkable(wx: number, wy: number, bridgeBuilt: boolean, frozenSea = false): boolean {
    if (!this.isInsideDish(wx, wy)) return false;
    if (frozenSea && this.mapId !== 'volcanic_rift') return true;
    const h = this.heightAt(wx, wy);
    if (h >= 0.415) return true;
    if (bridgeBuilt) {
      for (const sp of this.bridges) {
        if (this.pointNearSegment(wx, wy, sp.from, sp.to, 4.8)) return true;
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
