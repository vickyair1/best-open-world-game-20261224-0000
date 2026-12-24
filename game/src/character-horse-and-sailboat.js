// The character, her horse and her sailboat: three ways to cross one world.
// On foot she can climb and talk; on horseback the roads fly; in the boat the
// flooded map becomes the fast map. Movement has weight — acceleration,
// turning lean, a stamina sprint and a wake that remembers where you've been.

import { tileAt } from "./world-map-of-tidemere.js";
import { seaLevelAt } from "./tide-clock-that-floods-routes.js";

export function newPlayer() {
  return {
    x: 36, y: 101, vx: 0, vy: 0, facing: 1, angle: -Math.PI / 2,
    mode: "foot", // foot | horse | boat
    stamina: 1, health: 5, walkPhase: 0, wake: [], name: "Wren the Bell-Ringer",
  };
}
const SPEEDS = { foot: 5.2, horse: 10.5, boat: 9.0 };

export function movePlayer(player, input, grid, dt, timeSeconds) {
  const sea = seaLevelAt(timeSeconds);
  const here = tileAt(grid, player.x, player.y);
  const inWater = here.elev < sea;
  if (player.mode === "boat" && !inWater && here.elev > sea + 0.1) player.mode = "foot";
  if (player.mode !== "boat" && inWater && here.elev < sea - 0.12) {
    // Deep water pushes a swimmer back toward shore; boats are the answer.
    player.vx *= 0.9; player.vy *= 0.9;
  }
  const sprint = input.sprint && player.stamina > 0.05 && player.mode === "foot";
  player.stamina = Math.max(0, Math.min(1, player.stamina + (sprint ? -dt * 0.35 : dt * 0.22)));
  const top = SPEEDS[player.mode] * (sprint ? 1.55 : 1) * (here.road && player.mode !== "boat" ? 1.18 : 1);
  const accel = player.mode === "boat" ? 2.2 : 14;
  player.vx += (input.x * top - player.vx) * Math.min(1, accel * dt / top * 3);
  player.vy += (input.y * top - player.vy) * Math.min(1, accel * dt / top * 3);
  const nx = player.x + player.vx * dt, ny = player.y + player.vy * dt;
  const dest = tileAt(grid, nx, ny);
  const blocked = player.mode === "boat"
    ? dest.elev > sea + 0.16
    : dest.elev < sea - 0.14;
  if (!blocked) { player.x = nx; player.y = ny; }
  else { player.vx *= 0.4; player.vy *= 0.4; }
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 0.4) {
    player.angle = Math.atan2(player.vy, player.vx);
    player.facing = player.vx < -0.2 ? -1 : player.vx > 0.2 ? 1 : player.facing;
    player.walkPhase += dt * speed * 1.9;
  }
  if (player.mode === "boat" && speed > 1) {
    player.wake.push({ x: player.x, y: player.y, life: 1 });
    if (player.wake.length > 90) player.wake.shift();
  }
  for (const w of player.wake) w.life -= dt * 0.5;
  player.wake = player.wake.filter(w => w.life > 0);
  return { inWater, speed };
}

export function tryMountOrSail(player, grid, timeSeconds) {
  const sea = seaLevelAt(timeSeconds);
  // Near water: board / leave the boat. On land: whistle for the horse.
  let nearWater = false;
  for (const [dx, dy] of [[1.4,0],[-1.4,0],[0,1.4],[0,-1.4],[1,1],[-1,-1]]) {
    if (tileAt(grid, player.x + dx, player.y + dy).elev < sea) nearWater = true;
  }
  if (player.mode === "boat") { player.mode = "foot"; return "You tie up the boat and step ashore."; }
  if (nearWater) {
    player.mode = "boat";
    // Nudge into open water so the hull floats.
    for (const [dx, dy] of [[1.6,0],[-1.6,0],[0,1.6],[0,-1.6]])
      if (tileAt(grid, player.x + dx, player.y + dy).elev < sea) { player.x += dx; player.y += dy; break; }
    return "Sails up! At high tide the whole sea is a road.";
  }
  if (player.mode === "horse") { player.mode = "foot"; return "You dismount. Bramble grazes nearby."; }
  player.mode = "horse";
  return "Bramble the horse trots up. Roads are fastest on horseback.";
}
