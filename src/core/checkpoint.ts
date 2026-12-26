import { MAPS } from './config';
import { SEA_REGIONS } from './ocean';
import type { FireSpot, GameState } from './types';

export const RUN_STORAGE_KEY = 'petri_civ_run_v1';

export interface RunCheckpoint {
  schema: 1;
  revision: number;
  state: GameState;
  openingRescue: { farmId: string; fire: FireSpot } | null;
  usedHeat: boolean;
  usedChill: boolean;
}

export function readRunCheckpoint(checkpoint: RunCheckpoint | null): RunCheckpoint | null {
  if (checkpoint?.schema !== 1 || !Number.isSafeInteger(checkpoint.revision)) return null;
  const state = checkpoint.state;
  if (!state || !Array.isArray(state.dishes) || !Number.isInteger(state.activeDishIndex) ||
      !state.dishes[state.activeDishIndex] || !Number.isFinite(state.faith) ||
      !Number.isFinite(state.camX) || !Number.isFinite(state.camY) || !Number.isFinite(state.camZoom) ||
      !state.stats || !state.dropperCooldowns || !Array.isArray(state.pendingLawChoices)) return null;
  for (const dish of state.dishes) {
    if (!dish || !MAPS.some((map) => map.id === dish.mapId) ||
        !Array.isArray(dish.citizens) || !Array.isArray(dish.buildings) ||
        !Array.isArray(dish.fires) || !Array.isArray(dish.terrainMods) ||
        !Array.isArray(dish.chartedRoutes) || !Number.isFinite(dish.timeSec)) return null;
    if (dish.chartedRoutes.some((route) => !SEA_REGIONS[route?.region]) ||
        (dish.expedition && !SEA_REGIONS[dish.expedition.region])) return null;
  }
  return checkpoint;
}
