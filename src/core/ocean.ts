import { WORLD_HALF } from './terrain';
import type { ChartedRoute } from './types';

export const OCEAN_MIN = -420;
export const OCEAN_MAX = 740;
export const OCEAN_MIN_ZOOM = 0.65;
export const OCEAN_MAX_ZOOM = 2.6;

export const SEA_REGIONS = [
  { x: 120, y: -156, name: '北辰礁', color: '#9be3de' },
  { x: 402, y: -109, name: '白帆列岛', color: '#add57b' },
  { x: 515, y: 120, name: '金砂湾', color: '#e4ba70' },
  { x: 419, y: 432, name: '暖流珊瑚岛', color: '#e79a91' },
  { x: 184, y: 515, name: '南风谷仓岛', color: '#a2c969' },
  { x: -103, y: 419, name: '黑曜外礁', color: '#9f9bbd' },
  { x: -181, y: 174, name: '西潮绿洲', color: '#77c99b' },
  { x: -86, y: -94, name: '雾杉岛', color: '#7ab993' },
] as const;

export function selectSeaRegion(x: number, y: number): number {
  let best = -1;
  let distance = Infinity;
  for (const [index, region] of SEA_REGIONS.entries()) {
    const dist = Math.hypot(x - region.x, y - region.y);
    if (dist < distance) {
      best = index;
      distance = dist;
    }
  }
  return best;
}

export function expeditionPosition(route: ChartedRoute, progress: number): { x: number; y: number } {
  const region = SEA_REGIONS[route.region];
  return {
    x: route.startX + (region.x - route.startX) * progress,
    y: route.startY + (region.y - route.startY) * progress,
  };
}

export function isOuterOcean(x: number, y: number): boolean {
  return Math.hypot(x - WORLD_HALF, y - WORLD_HALF) > 148;
}
