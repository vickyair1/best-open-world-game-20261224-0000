// Towns, landmarks and the people who live in them. Buildings cluster around
// named places with roofs coloured by district, so a screenshot reads as
// "harbour / market / pine village / frost village" at a glance. NPCs wander
// the roads, tend stalls and drop tide-wise hints when you walk up to them.

import { PLACES, seededRandom, tileAt } from "./world-map-of-tidemere.js";

const ROOFS = {
  harbour: ["#c8553d", "#e07a4f", "#a63d2a"], town: ["#7a4a8c", "#c8553d", "#d9a441"],
  village: ["#5d7a3a", "#8a5a33", "#b5762f"], landmark: ["#4a6a8c"], ruins: ["#8c8578"],
};
export function buildBuildings(grid) {
  const rand = seededRandom(4242);
  const buildings = [];
  for (const p of PLACES) {
    const count = p.kind === "harbour" ? 26 : p.kind === "town" ? 22 : p.kind === "village" ? 13 : 3;
    for (let i = 0; i < count; i++) {
      const ang = rand() * Math.PI * 2, dist = 1.6 + rand() * (p.kind === "town" || p.kind === "harbour" ? 6.5 : 4.5);
      const x = p.x + Math.cos(ang) * dist, y = p.y + Math.sin(ang) * dist * 0.8;
      const t = tileAt(grid, x, y);
      if (t.elev < 0.12 || t.road) continue;
      buildings.push({
        x, y, w: 0.9 + rand() * 0.9, h: 0.8 + rand() * 1.5,
        roof: ROOFS[p.kind][Math.floor(rand() * ROOFS[p.kind].length)],
        wall: ["#f2e3c6", "#e8d5b0", "#dcc7a0", "#f6ecd8"][Math.floor(rand() * 4)],
        lit: rand() > 0.45, district: p.id,
      });
    }
  }
  return buildings.sort((a, b) => a.y - b.y);
}

export function scatterNature(grid) {
  const rand = seededRandom(777);
  const items = [];
  for (let i = 0; i < 4600; i++) {
    const x = rand() * 190, y = rand() * 138;
    const t = tileAt(grid, x, y);
    if (t.elev < 0.1 || t.road) continue;
    const kind = t.biome === "pinewood" ? "pine" : t.biome === "snow" ? "snowpine"
      : t.biome === "dune" ? "palm" : t.biome === "rock" ? "rock"
      : rand() > 0.82 ? "flower" : rand() > 0.6 ? "oak" : "bush";
    items.push({ x, y, kind, s: 0.7 + rand() * 0.8, seed: rand() });
  }
  return items.sort((a, b) => a.y - b.y);
}

const VILLAGERS = [
  ["Mabel the ferryman", "Causeways drown at high tide, love. Sail or wait — those are the choices Tidemere gives."],
  ["Old Tam", "Seven bells, rung in any order, and the storm forgets our names."],
  ["Pru the shell-seller", "Twelve tide shells buys my whole purse. Beaches after low tide, mind."],
  ["Brother Anselm", "The Cloister bell only answers when its causeway is dry."],
  ["Ska the ice-fisher", "Frostmere's rope froze again. Lamp oil from Marrowgate, that's the trick."],
  ["Captain Yara", "My boat's yours at any dock. Press E by the water and mind the shallows."],
  ["Geese-keeper Nan", "Five of my geese are loose again. Herd them home and I'll pay in coin."],
  ["The miller", "Windmill Hill sees every district. Climb it when you're lost."],
];
export function spawnVillagers() {
  const rand = seededRandom(99);
  return VILLAGERS.map(([name, line], i) => {
    const home = PLACES[i % PLACES.length];
    return {
      name, line, home, x: home.x + (rand() - 0.5) * 5, y: home.y + (rand() - 0.5) * 4,
      tx: home.x, ty: home.y, wait: rand() * 4, hue: [8, 35, 140, 200, 265, 320][i % 6], phase: rand() * 9,
    };
  });
}
export function wanderVillagers(villagers, dt, time) {
  for (const v of villagers) {
    v.wait -= dt;
    const dx = v.tx - v.x, dy = v.ty - v.y, d = Math.hypot(dx, dy);
    if (d < 0.3 || v.wait < -6) {
      v.tx = v.home.x + Math.sin(time * 0.13 + v.phase) * 4.5;
      v.ty = v.home.y + Math.cos(time * 0.11 + v.phase * 2) * 3.2;
      v.wait = 2 + (v.phase % 3);
    } else if (v.wait <= 0) {
      v.x += (dx / d) * dt * 0.55; v.y += (dy / d) * dt * 0.55;
    }
  }
}
export function scatterShells(grid) {
  const rand = seededRandom(31337);
  const shells = [];
  let guard = 0;
  while (shells.length < 60 && guard++ < 4000) {
    const x = rand() * 190, y = rand() * 138, t = tileAt(grid, x, y);
    if (t.elev > 0.03 && t.elev < 0.2) shells.push({ x, y, taken: false, seed: rand() });
  }
  return shells;
}
export function spawnGeese() {
  const rand = seededRandom(5150);
  return Array.from({ length: 5 }, (_, i) => ({
    x: 66 + rand() * 16, y: 100 + rand() * 14, home: false, phase: i * 1.7,
  }));
}
