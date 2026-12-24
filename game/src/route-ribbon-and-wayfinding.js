// Route ribbon and wayfinding: a golden dotted path is laid over the ground
// from the player to the current bell, recomputed as the tide moves. At low
// tide it follows roads and causeways; at high tide it bends to the nearest
// dock and across open water, teaching the player the tide system by sight.

import { WORLD_W, WORLD_H, tileAt } from "./world-map-of-tidemere.js";
import { seaLevelAt } from "./tide-clock-that-floods-routes.js";

export function passableForWalking(grid, x, y, timeSeconds) {
  const t = tileAt(grid, x, y);
  return t.elev >= seaLevelAt(timeSeconds) - 0.02;
}

// A* over the tile grid, coarse-stepped so it stays cheap at 60fps budgets.
export function findRoute(grid, from, to, timeSeconds, byBoat) {
  const step = 2;
  const key = (x, y) => x + "," + y;
  const start = [Math.round(from.x / step) * step, Math.round(from.y / step) * step];
  const goal = [Math.round(to.x / step) * step, Math.round(to.y / step) * step];
  const open = [{ x: start[0], y: start[1], g: 0, f: 0, parent: null }];
  const seen = new Map([[key(start[0], start[1]), open[0]]]);
  const cost = (x, y) => {
    const t = tileAt(grid, x, y);
    const flooded = t.elev < seaLevelAt(timeSeconds);
    if (byBoat) return flooded ? 1 : 6;               // boats hug the water
    if (flooded) return 40;                            // wading is slow misery
    return t.road ? 0.55 : 1.4;                        // roads are the fast line
  };
  let guard = 0;
  while (open.length && guard++ < 9000) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (Math.abs(cur.x - goal[0]) <= step && Math.abs(cur.y - goal[1]) <= step) {
      const path = [];
      for (let n = cur; n; n = n.parent) path.push({ x: n.x, y: n.y });
      return path.reverse();
    }
    for (const [dx, dy] of [[step,0],[-step,0],[0,step],[0,-step],[step,step],[step,-step],[-step,step],[-step,-step]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= WORLD_W || ny >= WORLD_H) continue;
      const g = cur.g + cost(nx, ny) * Math.hypot(dx, dy);
      const k = key(nx, ny);
      const old = seen.get(k);
      if (old && old.g <= g) continue;
      const node = { x: nx, y: ny, g, f: g + Math.hypot(goal[0] - nx, goal[1] - ny), parent: cur };
      seen.set(k, node); open.push(node);
    }
  }
  return [{ x: from.x, y: from.y }, { x: to.x, y: to.y }];
}

export function compassBearing(from, to) {
  const deg = Math.atan2(to.x - from.x, -(to.y - from.y)) * 180 / Math.PI;
  const names = ["N","NE","E","SE","S","SW","W","NW"];
  return names[Math.round(((deg + 360) % 360) / 45) % 8];
}
export function distanceInPaces(from, to) {
  return Math.round(Math.hypot(to.x - from.x, to.y - from.y) * 10);
}
