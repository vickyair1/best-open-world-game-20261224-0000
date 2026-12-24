// Lowtide — The Bell Route. Boot, input, the game loop and the four staged
// screenshot scenes. One flooding archipelago, seven bell towers, three ways
// to travel (foot, horse, sailboat) and a tide that rewrites every route:
// that single system is the game, and every module serves it.

import { buildWorldGrid, tileAt, PLACES, BELL_TOWERS } from "./world-map-of-tidemere.js";
import { tideHeightAt } from "./tide-clock-that-floods-routes.js";
import { newQuestState, currentObjective, canRingBell, ringBell, discoveredPlace, STORM_DEADLINE_SECONDS } from "./bell-tower-quest-chain.js";
import { findRoute } from "./route-ribbon-and-wayfinding.js";
import { buildBuildings, scatterNature, spawnVillagers, wanderVillagers, scatterShells, spawnGeese } from "./towns-landmarks-and-npcs.js";
import { newPlayer, movePlayer, tryMountOrSail } from "./character-horse-and-sailboat.js";
import { sunHeightAt, skyPalette, makeWeather, updateWeather, drawWeather } from "./day-night-weather-and-light.js";
import { drawWorld, drawPlaceBanners, makeCamera } from "./rendering-the-flooding-vale.js";
import { drawMinimap, drawFullMap, drawHud } from "./minimap-full-map-and-hud.js";
import { initAudio, ringBellSound, pickupSound, coinSound, gullCry, hoofbeat, splashSound } from "./sound-of-bells-and-sea.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
let W = 1280, H = 720;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize); resize();

const grid = buildWorldGrid();
const state = {
  grid, cam: makeCamera(), player: newPlayer(), quest: newQuestState(),
  buildings: buildBuildings(grid), nature: scatterNature(grid),
  villagers: spawnVillagers(), shells: scatterShells(grid), geese: spawnGeese(),
  discovered: new Set(["port"]), time: 26, elapsed: 0, sun: 0.8, sunOffset: 0.32,
  route: [], objective: null, toast: "", toastUntil: 0, mapOpen: false,
  weather: makeWeather(), stormDeadline: STORM_DEADLINE_SECONDS, routeTimer: 0,
  clickTarget: null, particles: [],
};
state.objective = currentObjective(state.quest);

function toast(message, seconds = 4.5) {
  state.toast = message; state.toastUntil = state.time + seconds;
  statusEl.textContent = message;
}
function burst(x, y, colour, count = 26) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 3.4;
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.6, life: 1, colour });
  }
}
function refreshRoute() {
  const target = state.objective && state.objective.target;
  state.route = target
    ? findRoute(grid, state.player, target, state.time, state.player.mode === "boat")
    : [];
}

// --- Input: keyboard + mouse, as the brief asks. Click sets a course. ---
const keys = new Set();
window.addEventListener("keydown", (e) => {
  initAudio();
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === "m") state.mapOpen = !state.mapOpen;
  if (k === "escape") state.mapOpen = false;
  if (k === "e") interact();
  if (k === "r" && state.quest.finished) location.reload();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener("pointerdown", (e) => {
  initAudio();
  const wx = state.cam.x + (e.clientX - W / 2) / (46 * state.cam.zoom);
  const wy = state.cam.y + (e.clientY - H / 2) / (46 * state.cam.zoom);
  state.clickTarget = { x: wx, y: wy };
});
canvas.addEventListener("wheel", (e) => {
  state.cam.zoom = Math.max(0.55, Math.min(1.7, state.cam.zoom * (e.deltaY < 0 ? 1.1 : 0.9)));
}, { passive: true });

function readInput() {
  let x = 0, y = 0;
  if (keys.has("a") || keys.has("arrowleft")) x -= 1;
  if (keys.has("d") || keys.has("arrowright")) x += 1;
  if (keys.has("w") || keys.has("arrowup")) y -= 1;
  if (keys.has("s") || keys.has("arrowdown")) y += 1;
  if (!x && !y && state.clickTarget) {
    const dx = state.clickTarget.x - state.player.x, dy = state.clickTarget.y - state.player.y;
    if (Math.hypot(dx, dy) < 0.7) state.clickTarget = null;
    else { x = dx; y = dy; }
  }
  const len = Math.hypot(x, y) || 1;
  return { x: x / len, y: y / len, sprint: keys.has("shift") };
}

function interact() {
  const p = state.player;
  // Ring a bell if one is in reach.
  for (const bell of BELL_TOWERS) {
    if (Math.hypot(p.x - bell.x, p.y - bell.y) < 2.6 && !state.quest.rung.has(bell.id)) {
      const gate = canRingBell(state.quest, bell, tideHeightAt(state.time));
      if (!gate.ok) { toast(gate.why, 5); return; }
      const message = ringBell(state.quest, bell);
      ringBellSound(330 + state.quest.rung.size * 55);
      burst(bell.x, bell.y - 2, "#ffd166", 46);
      toast(message, 6);
      state.objective = currentObjective(state.quest);
      refreshRoute();
      return;
    }
  }
  // Talk to a villager / buy lamp oil at the market.
  for (const v of state.villagers) {
    if (Math.hypot(p.x - v.x, p.y - v.y) < 2.2) { toast(`${v.name}: “${v.line}”`, 6); return; }
  }
  const market = PLACES.find(pl => pl.id === "market");
  if (Math.hypot(p.x - market.x, p.y - market.y) < 4 && state.quest.coins >= 8) {
    state.quest.coins -= 8; state.quest.lampOil += 1; coinSound();
    toast("Bought lamp oil for 8 coins. Frostmere's frozen rope fears you now.");
    return;
  }
  const before = p.mode;
  toast(tryMountOrSail(p, grid, state.time));
  if (p.mode === "boat" && before !== "boat") splashSound();
  refreshRoute();
}

function update(dt) {
  state.time += dt; state.elapsed += dt;
  state.sun = sunHeightAt(state.time, state.sunOffset);
  const input = readInput();
  const { speed } = movePlayer(state.player, input, grid, dt, state.time);
  if (state.player.mode === "horse" && speed > 3 && Math.random() < dt * 3.2) hoofbeat();
  if (Math.random() < dt * 0.02) gullCry();
  wanderVillagers(state.villagers, dt, state.time);
  // Geese flee the player toward Barleyford; reaching the farm pens them.
  const farm = PLACES.find(pl => pl.id === "farm");
  for (const g of state.geese) {
    if (g.home) continue;
    const dx = g.x - state.player.x, dy = g.y - state.player.y, d = Math.hypot(dx, dy);
    if (d < 4.5) { g.x += (dx / (d || 1)) * dt * 3.4; g.y += (dy / (d || 1)) * dt * 3.4; }
    if (Math.hypot(g.x - farm.x, g.y - farm.y) < 3.4) {
      g.home = true; state.quest.geese += 1; state.quest.coins += 6; coinSound();
      toast(`Goose penned! ${state.quest.geese}/5 home. +6 coins from Nan.`);
    }
  }
  // Shells.
  for (const s of state.shells) {
    if (!s.taken && Math.hypot(s.x - state.player.x, s.y - state.player.y) < 1.1) {
      s.taken = true; state.quest.shells += 1; pickupSound();
      burst(s.x, s.y, "#ffb3c8", 12);
      if (state.quest.shells === 12) { state.quest.coins += 25; toast("12 tide shells! Pru pays 25 coins for the full purse."); }
      else toast(`Tide shell gathered (${state.quest.shells}/12).`, 2.2);
    }
  }
  const found = discoveredPlace(state.player, state.discovered);
  if (found) toast(`✦ Discovered ${found.name} — ${found.blurb}  (${state.discovered.size}/10)`, 5);
  // Camera glides after the player, looking a little ahead of travel.
  const lookX = state.player.x + state.player.vx * 0.55, lookY = state.player.y + state.player.vy * 0.55;
  state.cam.x += (lookX - state.cam.x) * Math.min(1, dt * 3.2);
  state.cam.y += (lookY - state.cam.y) * Math.min(1, dt * 3.2);
  state.routeTimer -= dt;
  if (state.routeTimer <= 0) { refreshRoute(); state.routeTimer = 1.6; }
  updateWeather(state.weather, state.elapsed / state.stormDeadline, dt);
  for (const pt of state.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += dt * 2.2; pt.life -= dt * 0.8; }
  state.particles = state.particles.filter(pt => pt.life > 0);
}

function drawParticles() {
  for (const pt of state.particles) {
    const sx = W / 2 + (pt.x - state.cam.x) * 46 * state.cam.zoom;
    const sy = H / 2 + (pt.y - state.cam.y) * 46 * state.cam.zoom;
    ctx.fillStyle = pt.colour; ctx.globalAlpha = Math.max(0, pt.life);
    ctx.beginPath(); ctx.arc(sx, sy, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000);
  frame.last = now;
  if (!state.mapOpen) update(dt);
  else state.time += dt * 0.25; // the tide keeps turning under the map
  drawWorld(ctx, state, W, H);
  drawParticles();
  drawPlaceBanners(ctx, state, W, H);
  const palette = skyPalette(state.sun);
  ctx.fillStyle = palette.overlay; ctx.fillRect(0, 0, W, H);
  drawWeather(ctx, state.weather, W, H, state.sun);
  drawMinimap(ctx, state, W, H);
  drawHud(ctx, state, W, H);
  if (state.mapOpen) drawFullMap(ctx, state, W, H);
  requestAnimationFrame(frame);
}

// --- Staged screenshot scenes (?shot=cover|map|sail|summit): real renders of
// this same code, posed so each still proves a different required element. ---
function stageShot(name) {
  const p = state.player;
  state.geese.forEach((g,i)=>{g.x=68+i*2;g.y=103;});
  if (name === "cover") {
    // Golden hour on the road out of Port Saffron: town, harbour, route ribbon,
    // Windmill Bell ahead, quest tracker + minimap + tide gauge all live.
    state.time = 34; state.sunOffset = 0.185; state.elapsed = 150;
    p.x = 42; p.y = 97; p.mode = "horse"; p.facing = 1; p.walkPhase = 2.2;
    state.quest.rung.add("bell-harbour"); state.quest.shells = 4; state.quest.coins = 27;
    state.discovered = new Set(["port", "market", "mill"]);
    state.objective = currentObjective(state.quest);
    state.geese.forEach((g,i)=>{g.x=70+i*2;g.y=104;});
    toast("Harbour Bell rung! Now ride the gold route to the Windmill Bell.", 30);
  } else if (name === "map") {
    state.time = 150; state.sunOffset = 0.22; state.elapsed = 320;
    p.x = 62; p.y = 88; p.mode = "foot";
    state.quest.rung.add("bell-harbour"); state.quest.rung.add("bell-mill");
    state.quest.shells = 7; state.quest.coins = 42;
    state.discovered = new Set(["port", "market", "mill", "pine", "farm"]);
    state.objective = currentObjective(state.quest);
    state.mapOpen = true;
  } else if (name === "sail") {
    // High tide: the causeway is drowned, so Wren sails past the Sunken
    // Cloister toward the Dune Bell — the tide system in one picture.
    state.time = 120; state.sunOffset = 0.30; state.elapsed = 540;
    p.x = 104; p.y = 88; p.mode = "boat"; p.facing = 1; p.angle = -0.5;
    for (let i = 0; i < 26; i++) p.wake.push({ x: p.x - i * 0.55, y: p.y + i * 0.3, life: 1 - i / 30 });
    state.quest.rung.add("bell-harbour"); state.quest.rung.add("bell-mill"); state.quest.rung.add("bell-pine");
    state.quest.shells = 9; state.quest.coins = 57; state.quest.geese = 3;
    state.discovered = new Set(["port", "market", "mill", "pine", "farm", "ruins"]);
    state.objective = currentObjective(state.quest);
    toast("High tide drowned the causeway — so we sail. Cloister Bell, here we come.", 30);
  } else if (name === "summit") {
    // Dusk at Cinder Peak: six bells lit behind her, the last bell in reach.
    state.time = 96; state.sunOffset = 0.16; state.elapsed = 860;
    p.x = 154; p.y = 47; p.mode = "foot"; p.facing = 1; p.walkPhase = 1.1;
    for (const b of BELL_TOWERS.slice(0, 6)) state.quest.rung.add(b.id);
    state.quest.shells = 12; state.quest.coins = 96; state.quest.geese = 5;
    state.discovered = new Set(PLACES.map(pl => pl.id));
    state.objective = currentObjective(state.quest);
    burst(161, 37, "#ffd166", 40);
    toast("Six bells answer across Tidemere. One remains: the Cinder Bell. Press E!", 30);
  }
  state.sun = sunHeightAt(state.time, state.sunOffset);
  state.cam.x = p.x; state.cam.y = p.y; state.cam.zoom = name === "map" ? 0.8 : 1.28;
  refreshRoute();
}

const shot = new URLSearchParams(location.search).get("shot");
if (shot) stageShot(shot);
else {
  toast("Welcome to Tidemere, Wren. Ring the Harbour Bell — follow the gold route. E = horse / boat / bell.", 7);
  refreshRoute();
}
requestAnimationFrame(frame);
