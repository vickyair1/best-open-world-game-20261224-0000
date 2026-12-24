// The tide clock: the one system the whole world answers to. Every few minutes
// the sea rises and drowns the causeways, then falls and gives them back.
// Low tide = walk and ride anywhere. High tide = the sailboat owns the map.
// Choosing WHEN to travel is the route-planning heart of Lowtide.

export const TIDE_PERIOD_SECONDS = 240; // one full rise-and-fall

export function tideHeightAt(timeSeconds) {
  // 0 = dead low, 1 = dead high. Smooth, readable, never a surprise cliff.
  return 0.5 - 0.5 * Math.cos((timeSeconds / TIDE_PERIOD_SECONDS) * Math.PI * 2);
}
export function seaLevelAt(timeSeconds) {
  // Elevation a tile must beat to stay dry right now.
  return -0.04 + tideHeightAt(timeSeconds) * 0.24;
}
export function tidePhaseName(timeSeconds) {
  const h = tideHeightAt(timeSeconds);
  const rising = Math.sin((timeSeconds / TIDE_PERIOD_SECONDS) * Math.PI * 2) > 0;
  if (h < 0.18) return "LOW TIDE — causeways open";
  if (h > 0.82) return "HIGH TIDE — sail, don't walk";
  return rising ? "Tide rising — routes closing" : "Tide falling — routes opening";
}
export function minutesToNextLowTide(timeSeconds) {
  const phase = (timeSeconds % TIDE_PERIOD_SECONDS) / TIDE_PERIOD_SECONDS;
  const toLow = phase < 0.5 ? 0.5 - phase : 1.5 - phase;
  return Math.max(0, Math.round(toLow * TIDE_PERIOD_SECONDS));
}
export function isTileFlooded(tile, timeSeconds) {
  return tile.elev < seaLevelAt(timeSeconds);
}
export function isCausewayOpen(timeSeconds) {
  return tideHeightAt(timeSeconds) < 0.62;
}
