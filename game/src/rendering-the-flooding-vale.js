// Rendering the flooding vale: painterly canvas art with no image files.
// Tiles get height shading and speckle, water animates with foam on the shore
// the tide currently owns, buildings stand up with lit windows, bell towers
// throw beams once rung, and the golden route ribbon is laid over it all so a
// single still proves map + character + route + landmark + task at once.

import { TILE, PLACES, BELL_TOWERS, ROADS, CAUSEWAYS, tileAt } from "./world-map-of-tidemere.js";
import { seaLevelAt } from "./tide-clock-that-floods-routes.js";

const BIOME_COLOURS = {
  grass: ["#7fb85c", "#7cb45a", "#82bc60"], pinewood: ["#4d7d4a", "#446f42", "#578a50"],
  sand: ["#ecd29a", "#e4c88c", "#f2dcab"], dune: ["#eec27c", "#e5b56a", "#f5d18f"],
  snow: ["#eef4f8", "#e2ecf4", "#f7fbfd"], rock: ["#a08b74", "#97826c", "#ab977e"],
};
export function makeCamera() { return { x: 36, y: 101, zoom: 1 }; }
export function worldToScreen(cam, w, h, x, y) {
  return [w / 2 + (x - cam.x) * TILE * cam.zoom, h / 2 + (y - cam.y) * TILE * cam.zoom];
}

export function drawWorld(ctx, state, w, h) {
  const { grid, cam, time } = state;
  const sea = seaLevelAt(time);
  const z = cam.zoom, ts = TILE * z;
  const x0 = Math.max(0, Math.floor(cam.x - w / 2 / ts) - 1), x1 = Math.min(189, Math.ceil(cam.x + w / 2 / ts) + 1);
  const y0 = Math.max(0, Math.floor(cam.y - h / 2 / ts) - 1), y1 = Math.min(137, Math.ceil(cam.y + h / 2 / ts) + 1);
  // Sea base with a depth gradient feel.
  const seaGrad = ctx.createLinearGradient(0, 0, 0, h);
  seaGrad.addColorStop(0, "#2e7fa8"); seaGrad.addColorStop(0.55, "#1f6a96"); seaGrad.addColorStop(1, "#17557e");
  ctx.fillStyle = seaGrad; ctx.fillRect(0, 0, w, h);

  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const t = grid[ty * 190 + tx];
    const [sx, sy] = worldToScreen(cam, w, h, tx, ty);
    if (t.elev < sea) {
      // Shallow water over drowned land glows turquoise; deep water darkens.
      const depth = Math.min(1, (sea - t.elev) * 3.2);
      if (depth < 0.55) {
        ctx.fillStyle = `rgba(94,205,200,${0.55 - depth * 0.7})`;
        ctx.fillRect(sx, sy, ts + 1, ts + 1);
      }
      // Animated sparkle + shore foam where water meets land.
      if (t.seed > 0.86) {
        ctx.fillStyle = `rgba(255,255,255,${0.10 + 0.10 * Math.sin(time * 2.4 + t.seed * 40)})`;
        ctx.fillRect(sx + t.seed * ts * 0.7, sy + ((t.seed * 7) % 1) * ts * 0.8, ts * 0.22, 2);
      }
      const shore = tileAt(grid, tx, ty - 1).elev >= sea || tileAt(grid, tx - 1, ty).elev >= sea;
      if (shore) {
        ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.25 * Math.sin(time * 2 + tx * 0.7 + ty)})`;
        ctx.fillRect(sx, sy, ts + 1, 3.5);
      }
      continue;
    }
    const palette = BIOME_COLOURS[t.biome] || BIOME_COLOURS.grass;
    ctx.fillStyle = palette[Math.floor(t.seed * 3) % 3];
    ctx.fillRect(sx, sy, ts + 1, ts + 1);
    // Height shading: higher ground catches light, hollows sit in shade.
    const shade = Math.max(-0.16, Math.min(0.20, (t.elev - 0.3) * 0.35));
    ctx.fillStyle = shade > 0 ? `rgba(255,250,220,${shade})` : `rgba(20,40,30,${-shade})`;
    ctx.fillRect(sx, sy, ts + 1, ts + 1);
    // Speckle texture: grass tufts, sand grains, snow sparkle.
    if (t.seed > 0.55) {
      ctx.fillStyle = t.biome === "grass" || t.biome === "pinewood" ? "rgba(40,90,40,0.35)" : "rgba(120,90,40,0.30)";
      const gx = sx + ((t.seed * 13) % 1) * ts, gy = sy + ((t.seed * 29) % 1) * ts;
      ctx.fillRect(gx, gy, 2.4, 5); ctx.fillRect(gx + 4, gy + 2, 2.4, 4);
    }
    if (t.biome === "grass" && t.seed > 0.93) { // wildflower dots
      ctx.fillStyle = ["#ff8fb3", "#ffd166", "#ffffff"][Math.floor(t.seed * 30) % 3];
      ctx.beginPath(); ctx.arc(sx + ts * 0.4, sy + ts * 0.5, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(sx + ts * 0.62, sy + ts * 0.34, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  drawRoads(ctx, state, w, h);
  drawRouteRibbon(ctx, state, w, h);
  drawShellsAndGeese(ctx, state, w, h);
  drawSortedSprites(ctx, state, w, h);
  drawObjectiveBeam(ctx, state, w, h);
}

function drawRoads(ctx, state, w, h) {
  const z = state.cam.zoom, sea = seaLevelAt(state.time);
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  const strokeLine = (line, width, colour, floodedColour) => {
    for (let i = 0; i < line.length - 1; i++) {
      const steps = Math.max(2, Math.ceil(Math.hypot(line[i+1][0]-line[i][0], line[i+1][1]-line[i][1]) * 1.4));
      for (let k = 0; k < steps; k++) {
        const ax = line[i][0] + (line[i+1][0]-line[i][0]) * k / steps;
        const ay = line[i][1] + (line[i+1][1]-line[i][1]) * k / steps;
        const bx = line[i][0] + (line[i+1][0]-line[i][0]) * (k+1) / steps;
        const by = line[i][1] + (line[i+1][1]-line[i][1]) * (k+1) / steps;
        const flooded = tileAt(state.grid, (ax+bx)/2, (ay+by)/2).elev < sea;
        ctx.strokeStyle = flooded ? floodedColour : colour;
        ctx.lineWidth = width * z;
        const [sx, sy] = worldToScreen(state.cam, w, h, ax, ay);
        const [ex, ey] = worldToScreen(state.cam, w, h, bx, by);
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      }
    }
  };
  for (const line of ROADS) strokeLine(line, 30, "#dec79c", "rgba(222,199,156,0.28)");
  for (const line of CAUSEWAYS) strokeLine(line, 26, "#e6d2a4", "rgba(230,210,164,0.20)");
  ctx.restore();
}
function drawRouteRibbon(ctx, state, w, h) {
  if (!state.route || state.route.length < 2) return;
  ctx.save();
  for (let i = 0; i < state.route.length; i++) {
    const p = state.route[i];
    const [sx, sy] = worldToScreen(state.cam, w, h, p.x, p.y);
    if (sx < -40 || sy < -40 || sx > w + 40 || sy > h + 40) continue;
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 3.2 - i * 0.55);
    ctx.fillStyle = `rgba(255,196,64,${0.55 * pulse})`;
    ctx.beginPath(); ctx.arc(sx, sy, 11 * state.cam.zoom, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,240,190,${0.95 * pulse})`;
    ctx.beginPath(); ctx.arc(sx, sy, 5.4 * state.cam.zoom, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawShellsAndGeese(ctx, state, w, h) {
  for (const s of state.shells) {
    if (s.taken) continue;
    const [sx, sy] = worldToScreen(state.cam, w, h, s.x, s.y);
    if (sx < -30 || sy < -30 || sx > w + 30 || sy > h + 30) continue;
    const bob = Math.sin(state.time * 2.6 + s.seed * 20) * 2;
    ctx.fillStyle = "#fff3e0"; ctx.strokeStyle = "#e8a2b8"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(sx, sy + bob, 6, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx, sy + bob - 6); ctx.lineTo(sx, sy + bob); ctx.stroke();
  }
  for (const g of state.geese) {
    if (g.home) continue;
    const [sx, sy] = worldToScreen(state.cam, w, h, g.x, g.y);
    if (sx < -40 || sy < -40 || sx > w + 40 || sy > h + 40) continue;
    const flap = Math.sin(state.time * 7 + g.phase) * 3;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(sx, sy, 11, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(sx + 9, sy - 8 + flap * 0.3, 4.6, 4.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath(); ctx.moveTo(sx + 13, sy - 8); ctx.lineTo(sx + 19, sy - 6); ctx.lineTo(sx + 13, sy - 4); ctx.fill();
    ctx.fillStyle = "#222"; ctx.beginPath(); ctx.arc(sx + 10, sy - 9, 1.3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSortedSprites(ctx, state, w, h) {
  const sprites = [];
  for (const b of state.buildings) sprites.push({ y: b.y, draw: () => drawBuilding(ctx, state, w, h, b) });
  for (const n of state.nature) sprites.push({ y: n.y, draw: () => drawNature(ctx, state, w, h, n) });
  for (const v of state.villagers) sprites.push({ y: v.y, draw: () => drawVillager(ctx, state, w, h, v) });
  for (const bell of BELL_TOWERS) sprites.push({ y: bell.y + 0.4, draw: () => drawBellTower(ctx, state, w, h, bell) });
  sprites.push({ y: state.player.y, draw: () => drawPlayer(ctx, state, w, h) });
  sprites.sort((a, b) => a.y - b.y);
  for (const s of sprites) s.draw();
  drawLandmarkExtras(ctx, state, w, h);
}

function shadow(ctx, sx, sy, rx) {
  ctx.fillStyle = "rgba(15,35,30,0.28)";
  ctx.beginPath(); ctx.ellipse(sx, sy, rx, rx * 0.34, 0, 0, Math.PI * 2); ctx.fill();
}
function drawBuilding(ctx, state, w, h, b) {
  const [sx, sy] = worldToScreen(state.cam, w, h, b.x, b.y);
  const z = state.cam.zoom;
  if (sx < -90 || sy < -140 || sx > w + 90 || sy > h + 60) return;
  const bw = b.w * TILE * z, bh = b.h * TILE * z * 0.62;
  shadow(ctx, sx, sy + 4, bw * 0.62);
  ctx.fillStyle = b.wall; ctx.fillRect(sx - bw / 2, sy - bh, bw, bh);
  ctx.fillStyle = "rgba(0,0,0,0.13)"; ctx.fillRect(sx + bw * 0.18, sy - bh, bw * 0.32, bh);
  // Roof: a proper pitched cap with a ridge highlight.
  ctx.fillStyle = b.roof;
  ctx.beginPath();
  ctx.moveTo(sx - bw * 0.62, sy - bh); ctx.lineTo(sx, sy - bh - bw * 0.52); ctx.lineTo(sx + bw * 0.62, sy - bh);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(sx - bw * 0.62, sy - bh); ctx.lineTo(sx, sy - bh - bw * 0.52); ctx.stroke();
  // Door + windows, lit warm at dusk and night.
  ctx.fillStyle = "#6b4a2f"; ctx.fillRect(sx - 5 * z, sy - 16 * z, 10 * z, 16 * z);
  const lit = b.lit && state.sun < 0.55;
  ctx.fillStyle = lit ? "#ffd166" : "#9fc7d9";
  ctx.fillRect(sx - bw * 0.36, sy - bh * 0.72, 8 * z, 9 * z);
  ctx.fillRect(sx + bw * 0.2, sy - bh * 0.72, 8 * z, 9 * z);
  if (lit) { ctx.fillStyle = "rgba(255,209,102,0.20)"; ctx.beginPath(); ctx.arc(sx, sy - bh * 0.6, bw * 0.55, 0, Math.PI * 2); ctx.fill(); }
}
function drawNature(ctx, state, w, h, n) {
  const [sx, sy] = worldToScreen(state.cam, w, h, n.x, n.y);
  const z = state.cam.zoom, s = n.s * z;
  if (sx < -70 || sy < -110 || sx > w + 70 || sy > h + 50) return;
  if (n.kind === "pine" || n.kind === "snowpine") {
    shadow(ctx, sx, sy + 3, 15 * s);
    ctx.fillStyle = "#6b4a2f"; ctx.fillRect(sx - 2.5 * s, sy - 10 * s, 5 * s, 11 * s);
    const greens = n.kind === "snowpine" ? ["#3d6b57", "#4a7d66", "#e8f2f6"] : ["#2e5d3a", "#38704a", "#45855a"];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = greens[i];
      const ww = (30 - i * 7) * s, yy = sy - (12 + i * 15) * s;
      ctx.beginPath(); ctx.moveTo(sx - ww / 2, yy); ctx.lineTo(sx, yy - 24 * s); ctx.lineTo(sx + ww / 2, yy); ctx.closePath(); ctx.fill();
    }
  } else if (n.kind === "oak" || n.kind === "palm") {
    shadow(ctx, sx, sy + 3, 17 * s);
    ctx.strokeStyle = "#7a5636"; ctx.lineWidth = 5 * s;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + 3 * s, sy - 16 * s, sx + (n.kind === "palm" ? 9 : 0) * s, sy - 26 * s); ctx.stroke();
    if (n.kind === "palm") {
      ctx.strokeStyle = "#3f9e4d"; ctx.lineWidth = 3.4 * s;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + n.seed;
        ctx.beginPath(); ctx.moveTo(sx + 9 * s, sy - 26 * s);
        ctx.quadraticCurveTo(sx + (9 + Math.cos(a) * 17) * s, sy + (-34 + Math.sin(a) * 5) * s, sx + (9 + Math.cos(a) * 25) * s, sy + (-24 + Math.sin(a) * 9) * s);
        ctx.stroke();
      }
    } else {
      for (const [dx, dy, r, c] of [[-11, -30, 15, "#4d8f43"], [11, -31, 14, "#5aa04e"], [0, -42, 16, "#67b058"], [0, -30, 13, "#7abd68"]]) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(sx + dx * s, sy + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
      }
      if (n.seed > 0.7) { ctx.fillStyle = "#e4572e"; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(sx + (n.seed * 40 + i * 9 - 18) * s, sy - (28 + i * 5) * s, 2.4 * s, 0, Math.PI * 2); ctx.fill(); } }
    }
  } else if (n.kind === "rock") {
    shadow(ctx, sx, sy + 2, 14 * s);
    ctx.fillStyle = "#8d8578";
    ctx.beginPath(); ctx.moveTo(sx - 14 * s, sy); ctx.lineTo(sx - 6 * s, sy - 16 * s); ctx.lineTo(sx + 5 * s, sy - 20 * s); ctx.lineTo(sx + 14 * s, sy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#a49a8a";
    ctx.beginPath(); ctx.moveTo(sx - 6 * s, sy - 16 * s); ctx.lineTo(sx + 5 * s, sy - 20 * s); ctx.lineTo(sx + 2 * s, sy); ctx.lineTo(sx - 8 * s, sy); ctx.closePath(); ctx.fill();
  } else if (n.kind === "flower") {
    ctx.fillStyle = ["#ff8fb3", "#ffd166", "#c084fc", "#ffffff"][Math.floor(n.seed * 4) % 4];
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(sx + Math.cos(i * 2.4 + n.seed * 9) * 7 * s, sy + Math.sin(i * 2.4) * 4 * s, 3 * s, 0, Math.PI * 2); ctx.fill(); }
  } else {
    ctx.fillStyle = "#5d9c4e";
    ctx.beginPath(); ctx.arc(sx - 6 * s, sy - 6 * s, 9 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 7 * s, sy - 5 * s, 8 * s, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawBellTower(ctx, state, w, h, bell) {
  const [sx, sy] = worldToScreen(state.cam, w, h, bell.x, bell.y);
  const z = state.cam.zoom;
  if (sx < -120 || sy < -260 || sx > w + 120 || sy > h + 80) return;
  const rung = state.quest.rung.has(bell.id);
  const isTarget = state.objective && state.objective.target && state.objective.target.id === bell.id;
  shadow(ctx, sx, sy + 6, 34 * z);
  // Stone shaft with a warm belfry, a golden bell and a pennant.
  const tw = 34 * z, th = 118 * z;
  const grad = ctx.createLinearGradient(sx - tw / 2, 0, sx + tw / 2, 0);
  grad.addColorStop(0, "#b8ab94"); grad.addColorStop(0.55, "#e6dbc4"); grad.addColorStop(1, "#9a8c72");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(sx - tw / 2, sy); ctx.lineTo(sx - tw * 0.36, sy - th); ctx.lineTo(sx + tw * 0.36, sy - th); ctx.lineTo(sx + tw / 2, sy);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,75,55,0.35)"; ctx.lineWidth = 1.4;
  for (let i = 1; i < 6; i++) { const yy = sy - (th / 6) * i; ctx.beginPath(); ctx.moveTo(sx - tw * 0.46, yy); ctx.lineTo(sx + tw * 0.46, yy); ctx.stroke(); }
  ctx.fillStyle = rung ? "#ffd166" : "#5a6a7a";
  ctx.fillRect(sx - 9 * z, sy - th * 0.62, 18 * z, 26 * z); // belfry window
  // The bell itself, swinging when rung.
  const swing = rung ? Math.sin(state.time * 2.2 + bell.x) * 0.22 : 0.04 * Math.sin(state.time + bell.x);
  ctx.save(); ctx.translate(sx, sy - th * 0.62 + 3 * z); ctx.rotate(swing);
  ctx.fillStyle = rung ? "#f5c542" : "#c9a94e";
  ctx.beginPath();
  ctx.moveTo(-8 * z, 16 * z); ctx.quadraticCurveTo(-7 * z, 0, 0, -2 * z); ctx.quadraticCurveTo(7 * z, 0, 8 * z, 16 * z);
  ctx.lineTo(10 * z, 19 * z); ctx.lineTo(-10 * z, 19 * z); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#8a6d1f"; ctx.beginPath(); ctx.arc(0, 20 * z, 3 * z, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Roof + pennant.
  ctx.fillStyle = rung ? "#c8553d" : "#7a5a8c";
  ctx.beginPath(); ctx.moveTo(sx - tw * 0.52, sy - th); ctx.lineTo(sx, sy - th - 34 * z); ctx.lineTo(sx + tw * 0.52, sy - th); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#4a3a28"; ctx.lineWidth = 2.4 * z;
  ctx.beginPath(); ctx.moveTo(sx, sy - th - 34 * z); ctx.lineTo(sx, sy - th - 52 * z); ctx.stroke();
  ctx.fillStyle = rung ? "#ffd166" : "#e4572e";
  const wave = Math.sin(state.time * 5 + bell.y) * 3 * z;
  ctx.beginPath(); ctx.moveTo(sx, sy - th - 52 * z); ctx.lineTo(sx + 24 * z, sy - th - 46 * z + wave); ctx.lineTo(sx, sy - th - 40 * z); ctx.closePath(); ctx.fill();
  if (rung) { // light beam into the sky
    const beam = ctx.createLinearGradient(0, sy - th, 0, sy - th - 340 * z);
    beam.addColorStop(0, "rgba(255,209,102,0.34)"); beam.addColorStop(1, "rgba(255,209,102,0)");
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(sx - 7 * z, sy - th); ctx.lineTo(sx + 7 * z, sy - th); ctx.lineTo(sx + 30 * z, sy - th - 340 * z); ctx.lineTo(sx - 30 * z, sy - th - 340 * z); ctx.closePath(); ctx.fill();
  }
  // Name plate so a still can read the landmark.
  ctx.font = `700 ${Math.max(11, 13 * z)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  const label = (rung ? "♪ " : "") + bell.name;
  const tw2 = ctx.measureText(label).width + 16;
  ctx.fillStyle = isTarget ? "rgba(120,72,0,0.88)" : "rgba(16,34,48,0.78)";
  ctx.beginPath(); ctx.roundRect(sx - tw2 / 2, sy + 12 * z, tw2, 22 * z, 8); ctx.fill();
  ctx.fillStyle = isTarget ? "#ffe9b0" : "#eaf4fa";
  ctx.fillText(label, sx, sy + 12 * z + 15 * z);
}

function drawLandmarkExtras(ctx, state, w, h) {
  const z = state.cam.zoom, t = state.time;
  // Windmill with turning sails on Windmill Hill.
  {
    const [sx, sy] = worldToScreen(state.cam, w, h, 52, 62);
    if (sx > -160 && sx < w + 160 && sy > -220 && sy < h + 80) {
      shadow(ctx, sx, sy + 5, 30 * z);
      ctx.fillStyle = "#e8dcc2";
      ctx.beginPath(); ctx.moveTo(sx - 20 * z, sy); ctx.lineTo(sx - 13 * z, sy - 86 * z); ctx.lineTo(sx + 13 * z, sy - 86 * z); ctx.lineTo(sx + 20 * z, sy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#a63d2a";
      ctx.beginPath(); ctx.moveTo(sx - 17 * z, sy - 86 * z); ctx.lineTo(sx, sy - 108 * z); ctx.lineTo(sx + 17 * z, sy - 86 * z); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.translate(sx, sy - 92 * z); ctx.rotate(t * 0.55);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = "rgba(250,244,225,0.95)"; ctx.strokeStyle = "#8a6d4f"; ctx.lineWidth = 2 * z;
        ctx.beginPath(); ctx.rect(4 * z, -52 * z, 15 * z, 50 * z); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = "#6b4a2f"; ctx.beginPath(); ctx.arc(sx, sy - 92 * z, 5 * z, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Gullspire Lighthouse with a rotating beam.
  {
    const [sx, sy] = worldToScreen(state.cam, w, h, 22, 40);
    if (sx > -260 && sx < w + 260 && sy > -300 && sy < h + 80) {
      shadow(ctx, sx, sy + 5, 26 * z);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? "#e4572e" : "#faf3e3";
        const yy = sy - i * 24 * z, ww = (30 - i * 2.4) * z;
        ctx.fillRect(sx - ww / 2, yy - 24 * z, ww, 24 * z);
      }
      ctx.fillStyle = "#33414f"; ctx.fillRect(sx - 11 * z, sy - 138 * z, 22 * z, 18 * z);
      ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(sx, sy - 129 * z, 6.5 * z, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#22303d";
      ctx.beginPath(); ctx.moveTo(sx - 14 * z, sy - 138 * z); ctx.lineTo(sx, sy - 156 * z); ctx.lineTo(sx + 14 * z, sy - 138 * z); ctx.closePath(); ctx.fill();
      if (state.sun < 0.62) {
        const a = t * 0.5;
        const beam = ctx.createLinearGradient(sx, sy - 129 * z, sx + Math.cos(a) * 330 * z, sy - 129 * z + Math.sin(a) * 60 * z);
        beam.addColorStop(0, "rgba(255,225,150,0.42)"); beam.addColorStop(1, "rgba(255,225,150,0)");
        ctx.fillStyle = beam;
        ctx.beginPath(); ctx.moveTo(sx, sy - 129 * z);
        ctx.lineTo(sx + Math.cos(a) * 330 * z, sy - 129 * z + Math.sin(a) * 60 * z - 34 * z);
        ctx.lineTo(sx + Math.cos(a) * 330 * z, sy - 129 * z + Math.sin(a) * 60 * z + 34 * z);
        ctx.closePath(); ctx.fill();
      }
    }
  }
  // Cinder Peak: smoking cone.
  {
    const [sx, sy] = worldToScreen(state.cam, w, h, 158, 44);
    if (sx > -240 && sx < w + 240 && sy > -300 && sy < h + 100) {
      ctx.fillStyle = "#6e6259";
      ctx.beginPath(); ctx.moveTo(sx - 120 * z, sy + 30 * z); ctx.lineTo(sx - 18 * z, sy - 96 * z); ctx.lineTo(sx + 18 * z, sy - 96 * z); ctx.lineTo(sx + 120 * z, sy + 30 * z); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#85776a";
      ctx.beginPath(); ctx.moveTo(sx - 18 * z, sy - 96 * z); ctx.lineTo(sx + 18 * z, sy - 96 * z); ctx.lineTo(sx + 46 * z, sy + 30 * z); ctx.lineTo(sx - 6 * z, sy + 30 * z); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ff7a3c";
      ctx.beginPath(); ctx.ellipse(sx, sy - 95 * z, 17 * z, 5.5 * z, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,122,60,0.85)"; ctx.lineWidth = 4 * z;
      ctx.beginPath(); ctx.moveTo(sx + 4 * z, sy - 92 * z); ctx.quadraticCurveTo(sx + 22 * z, sy - 40 * z, sx + 34 * z, sy + 18 * z); ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const ph = (t * 0.14 + i * 0.2) % 1;
        ctx.fillStyle = `rgba(240,240,245,${0.34 * (1 - ph)})`;
        ctx.beginPath(); ctx.arc(sx + ph * 46 * z, sy - (104 + ph * 84) * z, (10 + ph * 26) * z, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // Harbour docks + moored boats at Port Saffron, market stalls at Marrowgate.
  drawDocksAndStalls(ctx, state, w, h);
}

function drawDocksAndStalls(ctx, state, w, h) {
  const z = state.cam.zoom;
  const [hx, hy] = worldToScreen(state.cam, w, h, 31, 107);
  if (hx > -220 && hx < w + 220 && hy > -160 && hy < h + 160) {
    ctx.fillStyle = "#8a6d4f";
    ctx.fillRect(hx - 90 * z, hy, 180 * z, 13 * z);
    for (let i = 0; i < 9; i++) ctx.fillRect(hx - 84 * z + i * 20 * z, hy + 10 * z, 6 * z, 16 * z);
    for (let i = 0; i < 4; i++) drawMooredBoat(ctx, hx - 66 * z + i * 46 * z, hy + 38 * z + Math.sin(state.time * 1.6 + i * 2) * 2.5, z, ["#c8553d", "#2a7f9e", "#d9a441", "#5d7a3a"][i]);
    // Lantern posts along the dock.
    for (let i = 0; i < 5; i++) {
      const lx = hx - 80 * z + i * 40 * z;
      ctx.strokeStyle = "#4a3a28"; ctx.lineWidth = 3 * z;
      ctx.beginPath(); ctx.moveTo(lx, hy); ctx.lineTo(lx, hy - 30 * z); ctx.stroke();
      ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(lx, hy - 34 * z, 5 * z, 0, Math.PI * 2); ctx.fill();
      if (state.sun < 0.6) { ctx.fillStyle = "rgba(255,209,102,0.22)"; ctx.beginPath(); ctx.arc(lx, hy - 34 * z, 22 * z, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  const [mx, my] = worldToScreen(state.cam, w, h, 62, 88);
  if (mx > -220 && mx < w + 220 && my > -160 && my < h + 160) {
    const awnings = ["#c8553d", "#7a4a8c", "#2a7f9e", "#d9a441", "#5d7a3a", "#e4572e"];
    for (let i = 0; i < 6; i++) {
      const sx = mx - 78 * z + (i % 3) * 56 * z, sy = my - 26 * z + Math.floor(i / 3) * 52 * z;
      shadow(ctx, sx, sy + 14 * z, 24 * z);
      ctx.fillStyle = "#a67c52"; ctx.fillRect(sx - 20 * z, sy, 40 * z, 14 * z);
      for (let sIdx = 0; sIdx < 4; sIdx++) {
        ctx.fillStyle = sIdx % 2 ? "#faf3e3" : awnings[i];
        ctx.beginPath();
        ctx.moveTo(sx - 24 * z + sIdx * 12 * z, sy - 4 * z);
        ctx.lineTo(sx - 18 * z + sIdx * 12 * z, sy - 24 * z);
        ctx.lineTo(sx - 6 * z + sIdx * 12 * z, sy - 24 * z);
        ctx.lineTo(sx - 12 * z + sIdx * 12 * z, sy - 4 * z);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = ["#ff8fb3", "#ffd166", "#7abd68"][i % 3];
      for (let gIdx = 0; gIdx < 4; gIdx++) { ctx.beginPath(); ctx.arc(sx - 13 * z + gIdx * 9 * z, sy + 4 * z, 3.4 * z, 0, Math.PI * 2); ctx.fill(); }
    }
  }
}
function drawMooredBoat(ctx, sx, sy, z, colour) {
  ctx.fillStyle = "#7a5636";
  ctx.beginPath(); ctx.moveTo(sx - 17 * z, sy); ctx.lineTo(sx + 17 * z, sy); ctx.lineTo(sx + 11 * z, sy + 10 * z); ctx.lineTo(sx - 11 * z, sy + 10 * z); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#5a4028"; ctx.lineWidth = 2.6 * z;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 34 * z); ctx.stroke();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.moveTo(sx + 2 * z, sy - 33 * z); ctx.lineTo(sx + 16 * z, sy - 4 * z); ctx.lineTo(sx + 2 * z, sy - 4 * z); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(250,243,227,0.95)";
  ctx.beginPath(); ctx.moveTo(sx - 2 * z, sy - 30 * z); ctx.lineTo(sx - 13 * z, sy - 4 * z); ctx.lineTo(sx - 2 * z, sy - 4 * z); ctx.closePath(); ctx.fill();
}

function drawVillager(ctx, state, w, h, v) {
  const [sx, sy] = worldToScreen(state.cam, w, h, v.x, v.y);
  const z = state.cam.zoom;
  if (sx < -50 || sy < -80 || sx > w + 50 || sy > h + 50) return;
  const bob = Math.abs(Math.sin(state.time * 5 + v.phase)) * 2.4 * z;
  shadow(ctx, sx, sy + 3, 11 * z);
  ctx.fillStyle = `hsl(${v.hue} 55% 46%)`;
  ctx.beginPath(); ctx.roundRect(sx - 7 * z, sy - 22 * z - bob, 14 * z, 20 * z, 6 * z); ctx.fill();
  ctx.fillStyle = "#f2c49b"; ctx.beginPath(); ctx.arc(sx, sy - 29 * z - bob, 7 * z, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `hsl(${v.hue} 60% 32%)`;
  ctx.beginPath(); ctx.arc(sx, sy - 32 * z - bob, 7.4 * z, Math.PI, 0); ctx.fill();
  ctx.fillRect(sx - 9 * z, sy - 33 * z - bob, 18 * z, 3 * z);
}

export function drawPlayer(ctx, state, w, h) {
  const p = state.player, z = state.cam.zoom;
  const [sx, sy] = worldToScreen(state.cam, w, h, p.x, p.y);
  // Wake behind the boat.
  for (const wk of p.wake) {
    const [wx, wy] = worldToScreen(state.cam, w, h, wk.x, wk.y);
    ctx.fillStyle = `rgba(255,255,255,${0.30 * wk.life})`;
    ctx.beginPath(); ctx.ellipse(wx, wy, (1.6 - wk.life) * 26 * z, (1.6 - wk.life) * 11 * z, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (p.mode === "boat") {
    const bob = Math.sin(state.time * 2.1) * 2.4 * z;
    shadow(ctx, sx, sy + 8 * z, 30 * z);
    ctx.save(); ctx.translate(sx, sy + bob); ctx.rotate(Math.sin(state.time * 1.7) * 0.03);
    ctx.fillStyle = "#8a5a33";
    ctx.beginPath(); ctx.moveTo(-30 * z, 0); ctx.lineTo(32 * z, 0); ctx.lineTo(22 * z, 15 * z); ctx.lineTo(-20 * z, 15 * z); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#a9713f"; ctx.fillRect(-30 * z, -4 * z, 62 * z, 6 * z);
    ctx.strokeStyle = "#5a4028"; ctx.lineWidth = 3.4 * z;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -64 * z); ctx.stroke();
    const billow = Math.sin(state.time * 2.6) * 5 * z;
    ctx.fillStyle = "#faf3e3";
    ctx.beginPath(); ctx.moveTo(3 * z, -62 * z);
    ctx.quadraticCurveTo((30 + billow / z) * z, -34 * z, 4 * z, -6 * z); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#c8553d";
    ctx.beginPath(); ctx.moveTo(-3 * z, -56 * z);
    ctx.quadraticCurveTo(-24 * z, -32 * z, -3 * z, -6 * z); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.moveTo(0, -64 * z); ctx.lineTo(18 * z, -59 * z); ctx.lineTo(0, -54 * z); ctx.closePath(); ctx.fill();
    ctx.restore();
    drawWrenFigure(ctx, sx - 14 * z, sy - 6 * z + bob, z, p, state.time, true);
    return;
  }
  if (p.mode === "horse") {
    const gallop = Math.sin(p.walkPhase * 1.6) * 3 * z;
    shadow(ctx, sx, sy + 6 * z, 30 * z);
    ctx.save(); ctx.translate(sx, sy + gallop * 0.4); ctx.scale(p.facing, 1);
    ctx.strokeStyle = "#6e4a2c"; ctx.lineWidth = 5 * z; ctx.lineCap = "round";
    for (const [lx, ph] of [[-16, 0], [-11, 2.4], [14, 3.1], [19, 0.7]]) {
      const swing = Math.sin(p.walkPhase * 1.6 + ph) * 11 * z;
      ctx.beginPath(); ctx.moveTo(lx * z, -12 * z); ctx.lineTo((lx + swing / z) * z, 4 * z); ctx.stroke();
    }
    ctx.fillStyle = "#8a5a33";
    ctx.beginPath(); ctx.ellipse(0, -20 * z, 27 * z, 13 * z, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(27 * z, -33 * z, 13 * z, 7.5 * z, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#5a3a20";
    ctx.beginPath(); ctx.moveTo(16 * z, -38 * z); ctx.quadraticCurveTo(8 * z, -20 * z, 14 * z, -12 * z); ctx.lineTo(22 * z, -30 * z); ctx.closePath(); ctx.fill(); // mane
    ctx.beginPath(); ctx.moveTo(-26 * z, -26 * z); ctx.quadraticCurveTo(-40 * z, -12 * z, -34 * z, 2 * z); ctx.lineTo(-24 * z, -14 * z); ctx.closePath(); ctx.fill(); // tail
    ctx.fillStyle = "#c8553d"; ctx.fillRect(-9 * z, -33 * z, 18 * z, 9 * z); // saddle blanket
    ctx.fillStyle = "#222"; ctx.beginPath(); ctx.arc(31 * z, -36 * z, 1.9 * z, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    drawWrenFigure(ctx, sx, sy - 34 * z + gallop * 0.4, z, p, state.time, true);
    return;
  }
  drawWrenFigure(ctx, sx, sy, z, p, state.time, false);
}

function drawWrenFigure(ctx, sx, sy, z, p, time, seated) {
  const step = seated ? 0 : Math.sin(p.walkPhase) * 6 * z;
  const bob = seated ? 0 : Math.abs(Math.cos(p.walkPhase)) * 2.6 * z;
  if (!seated) shadow(ctx, sx, sy + 3, 13 * z);
  ctx.save(); ctx.translate(sx, sy - bob); ctx.scale(p.facing, 1);
  // Legs + boots.
  if (!seated) {
    ctx.strokeStyle = "#3d4a63"; ctx.lineWidth = 5.4 * z; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, -14 * z); ctx.lineTo(step, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -14 * z); ctx.lineTo(-step, 0); ctx.stroke();
  }
  // Cloak (teal, bell-ringer's colour) flowing behind.
  const flow = Math.sin(time * 3.4) * 3 * z;
  ctx.fillStyle = "#177e89";
  ctx.beginPath();
  ctx.moveTo(-3 * z, -34 * z);
  ctx.quadraticCurveTo((-17 - flow / z) * z, -18 * z, (-13 - flow / z) * z, -2 * z);
  ctx.lineTo(2 * z, -6 * z); ctx.closePath(); ctx.fill();
  // Tunic + belt + satchel.
  ctx.fillStyle = "#e8b44a";
  ctx.beginPath(); ctx.roundRect(-8 * z, -36 * z, 16 * z, 24 * z, 6 * z); ctx.fill();
  ctx.fillStyle = "#6b4a2f"; ctx.fillRect(-8 * z, -19 * z, 16 * z, 4.4 * z);
  ctx.fillStyle = "#a9713f"; ctx.fillRect(-13 * z, -17 * z, 9 * z, 10 * z);
  // Arm swinging, lantern in hand.
  const armSwing = seated ? 4 * z : -step * 0.8;
  ctx.strokeStyle = "#e8b44a"; ctx.lineWidth = 5 * z;
  ctx.beginPath(); ctx.moveTo(5 * z, -32 * z); ctx.lineTo((11 + armSwing / z) * z, -18 * z); ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc((12 + armSwing / z) * z, -14 * z, 4.6 * z, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,209,102,0.25)";
  ctx.beginPath(); ctx.arc((12 + armSwing / z) * z, -14 * z, 13 * z, 0, Math.PI * 2); ctx.fill();
  // Head, hair, scarf.
  ctx.fillStyle = "#f2c49b"; ctx.beginPath(); ctx.arc(1 * z, -44 * z, 8.4 * z, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7a3b1e";
  ctx.beginPath(); ctx.arc(-1 * z, -48 * z, 8.6 * z, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-8 * z, -38 * z, 4 * z, 9 * z, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#c8553d"; ctx.fillRect(-6 * z, -38 * z, 14 * z, 4.6 * z);
  ctx.fillStyle = "#26303d"; ctx.beginPath(); ctx.arc(5 * z, -44 * z, 1.5 * z, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Name tag: the character is readable in a still.
  ctx.font = `700 ${Math.max(11, 12.5 * z)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  const label = "Wren · Bell-Ringer";
  const tw = ctx.measureText(label).width + 14;
  ctx.fillStyle = "rgba(10,42,52,0.82)";
  ctx.beginPath(); ctx.roundRect(sx - tw / 2, sy - 74 * z, tw, 20 * z, 8); ctx.fill();
  ctx.fillStyle = "#d9f4f0"; ctx.fillText(label, sx, sy - 74 * z + 14 * z);
}

function drawObjectiveBeam(ctx, state, w, h) {
  const target = state.objective && state.objective.target;
  if (!target) return;
  const [sx, sy] = worldToScreen(state.cam, w, h, target.x, target.y);
  const bounce = Math.sin(state.time * 3) * 7;
  // Golden marker diamond + distance, clamped to screen edge when off-view.
  const cx = Math.max(46, Math.min(w - 46, sx)), cy = Math.max(90, Math.min(h - 90, sy - 150 * state.cam.zoom));
  ctx.save(); ctx.translate(cx, cy + bounce); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = "#ffc440"; ctx.strokeStyle = "#8a5a00"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.rect(-11, -11, 22, 22); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#fff3cf"; ctx.beginPath(); ctx.rect(-5, -5, 10, 10); ctx.fill();
  ctx.restore();
  const dist = Math.round(Math.hypot(target.x - state.player.x, target.y - state.player.y) * 10);
  ctx.font = "700 13px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillStyle = "rgba(90,55,0,0.9)";
  const label = `${target.name} · ${dist} paces`;
  const tw = ctx.measureText(label).width + 16;
  ctx.beginPath(); ctx.roundRect(cx - tw / 2, cy + 16 + bounce, tw, 21, 8); ctx.fill();
  ctx.fillStyle = "#ffe9b0"; ctx.fillText(label, cx, cy + 31 + bounce);
}

// Place-name banners fade in as districts enter view, so stills name the world.
export function drawPlaceBanners(ctx, state, w, h) {
  ctx.textAlign = "center";
  for (const p of PLACES) {
    const d = Math.hypot(p.x - state.player.x, p.y - state.player.y);
    if (d > 15) continue;
    const [sx, sy] = worldToScreen(state.cam, w, h, p.x, p.y);
    if (sx < 0 || sy < 0 || sx > w || sy > h) continue;
    ctx.font = "800 21px Georgia, serif";
    ctx.fillStyle = "rgba(255,250,235,0.95)";
    ctx.shadowColor = "rgba(10,30,45,0.75)"; ctx.shadowBlur = 7;
    ctx.fillText(p.name, sx, sy - 64 * state.cam.zoom);
    ctx.shadowBlur = 0;
  }
}
