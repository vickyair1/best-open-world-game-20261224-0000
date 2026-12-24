// The world map of Tidemere: one flooding archipelago, seven districts, a road
// network that the tide rewrites. Terrain is a seeded heightfield shaped into
// islands; every landmark, town and causeway is placed by name so the minimap,
// the full map and the ground itself always agree with each other.

export const WORLD_W = 190;
export const WORLD_H = 138;
export const TILE = 46;

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = (h ^ (h >> 13)) >>> 0; h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}
function valueNoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y) {
  return valueNoise(x, y) * 0.55 + valueNoise(x * 2.1, y * 2.1) * 0.28 + valueNoise(x * 4.3, y * 4.3) * 0.17;
}

// Named places. x/y are tile coordinates. The seven bell towers are the quest;
// the towns, harbour and landmarks are where the route between them lives.
export const PLACES = [
  { id: "port",    name: "Port Saffron",        x: 34,  y: 104, kind: "harbour", blurb: "Sailors, saffron stalls and the last dry dock" },
  { id: "market",  name: "Marrowgate Market",   x: 62,  y: 88,  kind: "town",    blurb: "Trade shells for lamp oil, rope and rumours" },
  { id: "mill",    name: "Windmill Hill",       x: 52,  y: 62,  kind: "landmark",blurb: "The miller reads the tide like a clock" },
  { id: "pine",    name: "Pinewood Hollow",     x: 84,  y: 52,  kind: "village", blurb: "Charcoal burners under black pines" },
  { id: "ruins",   name: "The Sunken Cloister", x: 112, y: 78,  kind: "ruins",   blurb: "Arches that only stand clear at low tide" },
  { id: "dunes",   name: "Amber Dunes",         x: 142, y: 96,  kind: "landmark",blurb: "A wrecked galleon, half-buried in gold sand" },
  { id: "frost",   name: "Frostmere Village",   x: 128, y: 30,  kind: "village", blurb: "Ice fishermen and the north light" },
  { id: "peak",    name: "Cinder Peak",         x: 158, y: 44,  kind: "landmark",blurb: "A sleeping volcano with a bell in its throat" },
  { id: "light",   name: "Gullspire Lighthouse",x: 22,  y: 40,  kind: "landmark",blurb: "Its lamp turns even when nobody tends it" },
  { id: "farm",    name: "Barleyford Farms",    x: 74,  y: 108, kind: "village", blurb: "Golden fields, a ford, and very proud geese" },
];

export const BELL_TOWERS = [
  { id: "bell-harbour", name: "Harbour Bell",   x: 38,  y: 98,  note: "Wake the harbour before the fleet sails" },
  { id: "bell-mill",    name: "Windmill Bell",  x: 55,  y: 58,  note: "The mill sails turn toward the storm" },
  { id: "bell-pine",    name: "Pinewood Bell",  x: 88,  y: 47,  note: "Ring it and the charcoal fires answer" },
  { id: "bell-cloister",name: "Cloister Bell",  x: 115, y: 74,  note: "Only reachable while the causeway is dry" },
  { id: "bell-dune",    name: "Dune Bell",      x: 146, y: 91,  note: "Buried to its waist, still louder than thunder" },
  { id: "bell-frost",   name: "Frostmere Bell", x: 131, y: 25,  note: "Its rope is frozen; bring lamp oil" },
  { id: "bell-cinder",  name: "Cinder Bell",    x: 161, y: 39,  note: "The last bell, in the volcano's throat" },
];

// Roads: polylines the route ribbon and the ground share. Causeways cross the
// shallows and drown at high tide — that is the whole game in one sentence.
export const ROADS = [
  [[34,104],[46,96],[62,88],[74,108]],
  [[62,88],[58,74],[52,62],[66,54],[84,52]],
  [[84,52],[98,64],[112,78],[128,88],[142,96]],
  [[84,52],[104,40],[128,30],[146,34],[158,44]],
  [[34,104],[28,78],[22,40]],
  [[62,88],[88,96],[112,78]],
  [[128,30],[140,58],[142,96]],
];
export const CAUSEWAYS = [
  [[104,70],[112,78],[120,84]],
  [[28,78],[24,58],[22,40]],
  [[140,58],[142,78],[142,96]],
];

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  const ex = ax + t * dx - px, ey = ay + t * dy - py;
  return Math.hypot(ex, ey);
}
export function roadDistance(x, y) {
  let best = 1e9;
  for (const line of ROADS.concat(CAUSEWAYS))
    for (let i = 0; i < line.length - 1; i++)
      best = Math.min(best, distToSegment(x, y, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]));
  return best;
}

// Island shaping: raise land around named places, sink the rim into open sea.
export function elevationAt(x, y) {
  let e = fbm(x * 0.045 + 7, y * 0.045 + 3) * 0.95 - 0.39;
  const rim = Math.min(x, y, WORLD_W - x, WORLD_H - y);
  e -= Math.max(0, (16 - rim) * 0.035);
  for (const p of PLACES.concat(BELL_TOWERS)) {
    const d = Math.hypot(x - p.x, y - p.y);
    e += Math.max(0, 0.34 * Math.exp(-(d * d) / 170));
  }
  e += Math.max(0, 0.9 * Math.exp(-((x - 158) ** 2 + (y - 44) ** 2) / 160)); // Cinder Peak
  e += Math.max(0, 0.5 * Math.exp(-((x - 52) ** 2 + (y - 62) ** 2) / 200));  // Windmill Hill
  const rd = roadDistance(x, y);
  if (rd < 2.2) e = Math.max(e, 0.16 - rd * 0.02); // roads ride just above low water
  return e;
}

export function biomeAt(x, y, elev) {
  if (elev < 0.02) return "sea";
  if (y < 26 && elev > 0.28) return "snow";
  if (x > 132 && y > 74) return "dune";
  if (elev > 0.88) return "rock";
  if (x > 70 && x < 104 && y > 34 && y < 70) return "pinewood";
  if (elev < 0.14) return "sand";
  return "grass";
}

// Precompute the tile grid once: elevation, biome, road flag, decoration seed.
export function buildWorldGrid() {
  const grid = new Array(WORLD_W * WORLD_H);
  for (let y = 0; y < WORLD_H; y++) for (let x = 0; x < WORLD_W; x++) {
    const elev = elevationAt(x, y);
    grid[y * WORLD_W + x] = {
      x, y, elev, biome: biomeAt(x, y, elev),
      road: roadDistance(x, y) < 1.15,
      causeway: CAUSEWAYS.some(line => line.some((pt, i) => i && distToSegment(x, y, line[i-1][0], line[i-1][1], pt[0], pt[1]) < 1.3)),
      seed: hash2(x * 3 + 11, y * 5 + 7),
    };
  }
  return grid;
}
export function tileAt(grid, x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return { elev: -1, biome: "sea", road: false, seed: 0 };
  return grid[ty * WORLD_W + tx];
}
