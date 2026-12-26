import { MAP_BY_ID, MAPS } from './config';
import { ENDINGS } from './dialogue';
import { getFactionName } from './ecosystem';
import { WORLD_HALF, type DishTerrain, type WorldPoint } from './terrain';
import type { DishSlotState, EndingType, RunLegacy } from './types';

export function readRunLegacy(value: RunLegacy | null | undefined): RunLegacy | null {
  if (!value || typeof value.name !== 'string' || !value.name.trim()) return null;
  if (!MAPS.some((map) => map.id === value.mapId)) return null;
  if (typeof value.ending !== 'string' || ENDINGS[value.ending]?.id !== value.ending) return null;
  return { name: value.name.slice(0, 30), mapId: value.mapId, ending: value.ending };
}

export function createRunLegacy(dish: DishSlotState, ending: EndingType): RunLegacy {
  const fusion = Object.values(dish.factionFusions).sort((a, b) => b.yearFormed - a.yearFormed)[0];
  const wonder = dish.buildings.find((building) => building.type === 'monolith' || building.type === 'cyber_spire');
  const name = fusion
    ? `${fusion.name}遗址`
    : wonder
      ? `${getFactionName(dish.mapId, wonder.faction)}奇观遗址`
      : `${MAP_BY_ID[dish.mapId].shortName}·${ENDINGS[ending].title.replace('结局：', '')}遗址`;
  return { name, mapId: dish.mapId, ending };
}

export function findLegacySite(dish: DishSlotState, terrain: DishTerrain): WorldPoint | null {
  let best: WorldPoint | null = null;
  let bestDistance = Infinity;
  for (const territory of terrain.activeFactions) {
    if (!dish.factionAlive[dish.factionTerritory[territory]]) continue;
    for (const point of terrain.factionLand[territory]) {
      const squaredDistance = (point.x - WORLD_HALF) ** 2 + (point.y - WORLD_HALF - 42) ** 2;
      if (squaredDistance >= bestDistance || !terrain.isWalkable(point.x, point.y, false)) continue;
      if (dish.buildings.some((building) => Math.hypot(building.x - point.x, building.y - point.y) < 20)) continue;
      best = point;
      bestDistance = squaredDistance;
    }
  }
  return best ? { ...best } : null;
}
