// Minimap, full map and HUD: the instruments that prove this is an open world
// in a single still. The minimap mirrors the real terrain and tide; the full
// map (M) names every district, draws the route and marks rung bells; the HUD
// carries the quest tracker, tide gauge, storm clock and inventory at all times.

import { WORLD_W, WORLD_H, PLACES, BELL_TOWERS } from "./world-map-of-tidemere.js";
import { tideHeightAt, tidePhaseName, seaLevelAt } from "./tide-clock-that-floods-routes.js";
import { compassBearing, distanceInPaces } from "./route-ribbon-and-wayfinding.js";

function panel(ctx, x, y, w, h, fill = "rgba(10,32,46,0.84)") {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 13); ctx.fill();
  ctx.strokeStyle = "rgba(255,225,160,0.4)"; ctx.lineWidth = 1.4; ctx.stroke();
}
const MAP_COLOURS = { sea: "#1f6a96", grass: "#7fb85c", pinewood: "#446f42", sand: "#ecd29a", dune: "#eec27c", snow: "#eef4f8", rock: "#8d8578" };

export function drawMinimap(ctx, state, w, h) {
  const size = 196, x = w - size - 16, y = 16;
  panel(ctx, x - 6, y - 6, size + 12, size * (WORLD_H / WORLD_W) + 40);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size * (WORLD_H / WORLD_W), 9); ctx.clip();
  const sea = seaLevelAt(state.time), sx = size / WORLD_W, sy = (size * (WORLD_H / WORLD_W)) / WORLD_H;
  for (let ty = 0; ty < WORLD_H; ty += 2) for (let tx = 0; tx < WORLD_W; tx += 2) {
    const t = state.grid[ty * WORLD_W + tx];
    ctx.fillStyle = t.elev < sea ? (t.elev > sea - 0.09 ? "#4fb3b8" : MAP_COLOURS.sea) : t.road ? "#d8bd8f" : MAP_COLOURS[t.biome];
    ctx.fillRect(x + tx * sx, y + ty * sy, sx * 2 + 0.6, sy * 2 + 0.6);
  }
  // Route on the minimap.
  if (state.route && state.route.length > 1) {
    ctx.strokeStyle = "#ffc440"; ctx.lineWidth = 2.2; ctx.setLineDash([4, 3]);
    ctx.beginPath();
    state.route.forEach((p, i) => i ? ctx.lineTo(x + p.x * sx, y + p.y * sy) : ctx.moveTo(x + p.x * sx, y + p.y * sy));
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const bell of BELL_TOWERS) {
    const rung = state.quest.rung.has(bell.id);
    ctx.fillStyle = rung ? "#ffd166" : "#ffffff";
    ctx.strokeStyle = "#8a5a00"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(x + bell.x * sx, y + bell.y * sy, rung ? 4.4 : 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  // Player arrow.
  const px = x + state.player.x * sx, py = y + state.player.y * sy;
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.player.angle + Math.PI / 2);
  ctx.fillStyle = "#ff5a4e"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.4, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.4, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.font = "800 12px system-ui, sans-serif"; ctx.textAlign = "left"; ctx.fillStyle = "#ffe9b0";
  ctx.fillText("TIDEMERE  ·  M = full map", x + 2, y + size * (WORLD_H / WORLD_W) + 22);
}

export function drawFullMap(ctx, state, w, h) {
  ctx.fillStyle = "rgba(6,22,36,0.88)"; ctx.fillRect(0, 0, w, h);
  const mw = Math.min(w - 90, (h - 130) * (WORLD_W / WORLD_H)), mh = mw * (WORLD_H / WORLD_W);
  const x = (w - mw) / 2, y = 64;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, mw, mh, 14); ctx.clip();
  const sea = seaLevelAt(state.time), sx = mw / WORLD_W, sy = mh / WORLD_H;
  const cacheKey = Math.round(mw) + ":" + Math.round(sea * 40);
  if (!drawFullMap.cache || drawFullMap.cacheKey !== cacheKey) {
    const off = document.createElement("canvas");
    off.width = Math.ceil(mw); off.height = Math.ceil(mh);
    const octx = off.getContext("2d");
    for (let ty = 0; ty < WORLD_H; ty++) for (let tx = 0; tx < WORLD_W; tx++) {
      const t = state.grid[ty * WORLD_W + tx];
      octx.fillStyle = t.elev < sea ? (t.elev > sea - 0.09 ? "#4fb3b8" : MAP_COLOURS.sea) : t.road ? "#d8bd8f" : MAP_COLOURS[t.biome];
      octx.fillRect(tx * sx, ty * sy, sx + 0.7, sy + 0.7);
    }
    drawFullMap.cache = off; drawFullMap.cacheKey = cacheKey;
  }
  ctx.drawImage(drawFullMap.cache, x, y);
  if (state.route && state.route.length > 1) {
    ctx.strokeStyle = "#ffc440"; ctx.lineWidth = 3.4; ctx.setLineDash([7, 5]);
    ctx.beginPath();
    state.route.forEach((p, i) => i ? ctx.lineTo(x + p.x * sx, y + p.y * sy) : ctx.moveTo(x + p.x * sx, y + p.y * sy));
    ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(255,225,160,0.65)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, mw, mh, 14); ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = "800 30px Georgia, serif"; ctx.fillStyle = "#ffe9b0";
  ctx.fillText("TIDEMERE — The Bell Route", w / 2, 42);
  for (const p of PLACES) {
    const px = x + p.x * sx, py = y + p.y * sy;
    ctx.fillStyle = "#fff"; ctx.strokeStyle = "#14405c"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(px, py, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = "700 13.5px system-ui, sans-serif";
    ctx.fillStyle = "rgba(8,30,46,0.88)";
    const tw = ctx.measureText(p.name).width + 12;
    ctx.beginPath(); ctx.roundRect(px - tw / 2, py - 26, tw, 19, 6); ctx.fill();
    ctx.fillStyle = "#eaf4fa"; ctx.fillText(p.name, px, py - 12);
  }
  for (const bell of BELL_TOWERS) {
    const px = x + bell.x * sx, py = y + bell.y * sy;
    const rung = state.quest.rung.has(bell.id);
    const isTarget = state.objective && state.objective.target && state.objective.target.id === bell.id;
    ctx.font = "17px system-ui, sans-serif";
    ctx.fillText(rung ? "♪" : "○", px, py + 6);
    if (isTarget) {
      ctx.strokeStyle = "#ffc440"; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(px, py, 13 + Math.sin(state.time * 3.4) * 2.4, 0, Math.PI * 2); ctx.stroke();
    }
  }
  const px = x + state.player.x * sx, py = y + state.player.y * sy;
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.player.angle + Math.PI / 2);
  ctx.fillStyle = "#ff5a4e"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7.5, 8); ctx.lineTo(0, 4); ctx.lineTo(-7.5, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.font = "600 15px system-ui, sans-serif"; ctx.fillStyle = "#cfe8f4";
  ctx.fillText(`${tidePhaseName(state.time)}   ·   gold dashes = your route   ·   ♪ = bell rung   ·   M / Esc = close`, w / 2, y + mh + 30);
}

export function drawHud(ctx, state, w, h) {
  const q = state.quest, obj = state.objective;
  // Quest tracker, top-left.
  panel(ctx, 16, 16, 372, 118);
  ctx.textAlign = "left";
  ctx.font = "800 13px system-ui, sans-serif"; ctx.fillStyle = "#ffc440";
  ctx.fillText("★ MAIN QUEST — RING THE SEVEN BELLS", 32, 40);
  ctx.font = "800 19px system-ui, sans-serif"; ctx.fillStyle = "#ffffff";
  ctx.fillText(obj.title, 32, 66);
  ctx.font = "500 14.5px system-ui, sans-serif"; ctx.fillStyle = "#cfe8f4";
  ctx.fillText(obj.detail, 32, 88, 344);
  if (obj.target) {
    ctx.font = "700 14px system-ui, sans-serif"; ctx.fillStyle = "#ffe9b0";
    ctx.fillText(`➤ ${compassBearing(state.player, obj.target)} · ${distanceInPaces(state.player, obj.target)} paces · follow the gold route`, 32, 112);
  }
  // Bell pips.
  for (let i = 0; i < 7; i++) {
    const rung = i < q.rung.size;
    ctx.font = "17px system-ui, sans-serif";
    ctx.fillStyle = rung ? "#ffd166" : "rgba(255,255,255,0.35)";
    ctx.fillText(rung ? "♪" : "○", 318 + (i % 4) * 17, 42 + Math.floor(i / 4) * 20);
  }
  // Title cartouche, top-centre.
  ctx.textAlign = "center";
  ctx.font = "800 25px Georgia, serif";
  ctx.shadowColor = "rgba(8,30,46,0.8)"; ctx.shadowBlur = 8;
  ctx.fillStyle = "#fff7e0"; ctx.fillText("LOWTIDE", w / 2, 38);
  ctx.font = "600 12.5px system-ui, sans-serif"; ctx.fillStyle = "#ffe9b0";
  ctx.fillText("— THE BELL ROUTE —", w / 2, 56);
  ctx.shadowBlur = 0;
  // Tide gauge + storm clock, bottom-left.
  const tide = tideHeightAt(state.time);
  panel(ctx, 16, h - 104, 320, 88);
  ctx.textAlign = "left";
  ctx.font = "800 13px system-ui, sans-serif"; ctx.fillStyle = "#8fd8e8";
  ctx.fillText("" + tidePhaseName(state.time), 32, h - 78);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath(); ctx.roundRect(32, h - 68, 288, 13, 6); ctx.fill();
  const tg = ctx.createLinearGradient(32, 0, 320, 0);
  tg.addColorStop(0, "#4fb3b8"); tg.addColorStop(1, "#1f6a96");
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.roundRect(32, h - 68, Math.max(14, 288 * tide), 13, 6); ctx.fill();
  ctx.font = "600 12px system-ui, sans-serif"; ctx.fillStyle = "#cfe8f4";
  ctx.fillText("LOW — walk the causeways", 32, h - 42);
  ctx.textAlign = "right"; ctx.fillText("HIGH — sail", 320, h - 42);
  ctx.textAlign = "left";
  const stormLeft = Math.max(0, state.stormDeadline - state.elapsed);
  const mm = String(Math.floor(stormLeft / 60)).padStart(2, "0"), ss = String(Math.floor(stormLeft % 60)).padStart(2, "0");
  ctx.font = "800 14px system-ui, sans-serif";
  ctx.fillStyle = stormLeft < 180 ? "#ff8a7a" : "#ffe9b0";
  ctx.fillText(`Storm: Storm landfall in ${mm}:${ss}`, 32, h - 22);
  // Inventory + mode, bottom-centre.
  const modeLabel = state.player.mode === "boat" ? "Sailing" : state.player.mode === "horse" ? "Riding Bramble" : "On foot";
  panel(ctx, w / 2 - 238, h - 62, 476, 46);
  ctx.textAlign = "center"; ctx.font = "700 15.5px system-ui, sans-serif"; ctx.fillStyle = "#ffffff";
  ctx.fillText(`${modeLabel}    coins ${q.coins}    shells ${q.shells}/12    lamp oil ×${q.lampOil}    geese ${q.geese}/5    places ${state.discovered.size}/10`, w / 2, h - 33);
  // Hearts + stamina, bottom-right.
  panel(ctx, w - 196, h - 104, 180, 88);
  ctx.textAlign = "left"; ctx.font = "17px system-ui, sans-serif"; ctx.fillStyle = "#ff8a7a";
  ctx.fillText("♥".repeat(state.player.health) + "♡".repeat(5 - state.player.health), w - 178, h - 74);
  ctx.font = "700 12px system-ui, sans-serif"; ctx.fillStyle = "#cfe8f4";
  ctx.fillText("STAMINA (Shift = sprint)", w - 178, h - 50);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath(); ctx.roundRect(w - 178, h - 42, 144, 10, 5); ctx.fill();
  ctx.fillStyle = "#7abd68";
  ctx.beginPath(); ctx.roundRect(w - 178, h - 42, 144 * state.player.stamina, 10, 5); ctx.fill();
  // Controls strip.
  ctx.textAlign = "center"; ctx.font = "600 13px system-ui, sans-serif";
  ctx.fillStyle = "rgba(240,248,252,0.92)";
  ctx.shadowColor = "rgba(8,30,46,0.85)"; ctx.shadowBlur = 6;
  ctx.fillText("WASD / arrows move · E horse · boat · ring bell · talk · M map · wheel zoom · click to set course", w / 2, h - 76);
  ctx.shadowBlur = 0;
  // Toast / dialogue line.
  if (state.toast && state.time < state.toastUntil) {
    ctx.font = "700 17px system-ui, sans-serif";
    const tw = Math.min(w - 80, ctx.measureText(state.toast).width + 44);
    panel(ctx, w / 2 - tw / 2, h - 158, tw, 42, "rgba(64,40,4,0.9)");
    ctx.textAlign = "center"; ctx.fillStyle = "#ffe9b0";
    ctx.fillText(state.toast, w / 2, h - 131, tw - 28);
  }
  if (state.quest.finished) {
    panel(ctx, w / 2 - 320, h / 2 - 92, 640, 184, "rgba(16,52,44,0.93)");
    ctx.textAlign = "center";
    ctx.font = "800 34px Georgia, serif"; ctx.fillStyle = "#ffd166";
    ctx.fillText("♪ SEVEN BELLS RUNG ♪", w / 2, h / 2 - 34);
    ctx.font = "600 17px system-ui, sans-serif"; ctx.fillStyle = "#eafaf2";
    ctx.fillText("The storm breaks on the sound and turns out to sea.", w / 2, h / 2 + 2);
    ctx.fillText(`Tidemere is safe.  Shells ${q.shells}/12 · Geese ${q.geese}/5 · Places ${state.discovered.size}/10 · Coins ${q.coins}`, w / 2, h / 2 + 32);
    ctx.fillText("Keep exploring — the tide never stops.  (R = play again)", w / 2, h / 2 + 62);
  }
}
