import { getFactionName, pushChronicleEntry } from './ecosystem';
import type { DishTerrain } from './terrain';
import type { DishSlotState, FactionId, VillagePrayer } from './types';

const FOOD_REQUEST_LEVEL = 20;
const FOOD_RECOVERY_LEVEL = 28;
const PRAYER_COOLDOWN = 24;

function stillNeedsHelp(dish: DishSlotState, prayer: VillagePrayer): boolean {
  if (!dish.factionAlive[prayer.faction]) return false;
  if (prayer.kind === 'fire') return dish.fires.some((fire) => fire.id === prayer.fireId);
  return dish.factionFood[prayer.faction] < FOOD_RECOVERY_LEVEL;
}

function findPrayer(dish: DishSlotState, terrain: DishTerrain, preferred?: FactionId): VillagePrayer | null {
  for (const fire of dish.fires) {
    if (fire.tutorial) continue;
    const faction = dish.factionTerritory[terrain.factionAt(fire.x, fire.y)];
    if (!dish.factionAlive[faction] || (preferred && faction !== preferred)) continue;
    return { kind: 'fire', fireId: fire.id, faction, x: fire.x, y: fire.y };
  }
  const faction = terrain.activeFactions.find((id) =>
    (!preferred || id === preferred) && dish.factionAlive[id] && dish.factionFood[id] <= FOOD_REQUEST_LEVEL,
  );
  return faction ? { ...terrain.factionCenters[faction], kind: 'grain', faction } : null;
}

export function updateVillagePrayer(dish: DishSlotState, terrain: DishTerrain, dt: number): void {
  if (dish.prayer) {
    if (!stillNeedsHelp(dish, dish.prayer)) {
      dish.prayer = null;
      dish.prayerCooldown = PRAYER_COOLDOWN;
    }
    return;
  }
  dish.prayerCooldown = Math.max(0, dish.prayerCooldown - dt);
  if (dish.prayerCooldown > 0) return;

  const followedPrayer = dish.followedFaction ? findPrayer(dish, terrain, dish.followedFaction) : null;
  dish.prayer = followedPrayer ?? findPrayer(dish, terrain);
}

export function answerVillagePrayer(dish: DishSlotState, prayer: VillagePrayer): void {
  dish.prayer = null;
  dish.prayerCooldown = PRAYER_COOLDOWN;
  dish.factionMorale[prayer.faction] = Math.min(100, dish.factionMorale[prayer.faction] + 12);
  const name = getFactionName(dish.mapId, prayer.faction);
  const result = prayer.kind === 'fire' ? '山火熄灭，村民得以重返聚落。' : '粮仓补上了存粮，村民安下心来。';
  pushChronicleEntry(dish, `你回应了${name}的祈愿。${result}`, 'good', {
    kind: 'prayer',
    factions: [prayer.faction],
    text: prayer.kind === 'fire' ? `你降雨救下${name}的村落` : `你为${name}补足存粮`,
  });
}
