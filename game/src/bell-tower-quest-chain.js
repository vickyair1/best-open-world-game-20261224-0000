// The bell-tower quest chain: ring all seven bells before the storm makes
// landfall. Each bell is a small story beat with its own gate — a flooded
// causeway, a frozen rope, a harbour that must be woken first — so the route
// across the map is also the plot. Side tasks (shells, lamp oil, lost geese)
// feed the same journey instead of sitting beside it.

import { BELL_TOWERS, PLACES } from "./world-map-of-tidemere.js";

export const STORM_DEADLINE_SECONDS = 60 * 18; // generous, but the sky darkens

export function newQuestState() {
  return {
    rung: new Set(), shells: 0, lampOil: 1, geese: 0, coins: 12,
    startedAt: 0, finished: false, log: [],
  };
}
export function currentObjective(quest) {
  const next = BELL_TOWERS.find(b => !quest.rung.has(b.id));
  if (!next) return { title: "The storm turns away", detail: "Seven bells, one clear sky. Tidemere is safe — keep exploring.", target: null };
  return {
    title: `Ring the ${next.name}  (${quest.rung.size}/7)`,
    detail: next.note,
    target: next,
  };
}
export function canRingBell(quest, bell, tideHeight) {
  if (bell.id === "bell-cloister" && tideHeight > 0.62)
    return { ok: false, why: "The causeway is under water. Wait for low tide — or sail in." };
  if (bell.id === "bell-frost" && quest.lampOil < 1)
    return { ok: false, why: "The bell rope is frozen solid. Buy lamp oil at Marrowgate Market." };
  return { ok: true, why: "" };
}
export function ringBell(quest, bell) {
  quest.rung.add(bell.id);
  if (bell.id === "bell-frost") quest.lampOil = Math.max(0, quest.lampOil - 1);
  quest.coins += 15;
  quest.log.push(bell.name);
  if (quest.rung.size === BELL_TOWERS.length) quest.finished = true;
  return quest.finished
    ? "SEVEN BELLS! The storm breaks on the sound and turns out to sea."
    : `${bell.name} rings across Tidemere!  ${quest.rung.size} of 7 bells.  +15 coins`;
}
export const SIDE_TASKS = [
  { id: "shells", name: "Shell-collector's purse", detail: "Gather 12 tide shells from the beaches", goal: 12, key: "shells" },
  { id: "geese",  name: "Barleyford's lost geese", detail: "Herd 5 runaway geese back to the farm", goal: 5, key: "geese" },
  { id: "places", name: "Name every shore", detail: "Discover all 10 named places", goal: 10, key: "discovered" },
];
export function discoveredPlace(player, known) {
  for (const p of PLACES) {
    if (!known.has(p.id) && Math.hypot(player.x - p.x, player.y - p.y) < 7) {
      known.add(p.id);
      return p;
    }
  }
  return null;
}
