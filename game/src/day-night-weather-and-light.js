// Day, night, weather and light: a full cycle paints the same districts gold,
// then violet, then lantern-lit blue. Rain sweeps in as the storm deadline
// nears, bell towers throw light-beams once rung, and the lighthouse turns —
// the horizon always has a landmark pulling the player forward.

export const DAY_LENGTH_SECONDS = 300;

export function sunHeightAt(timeSeconds, offset = 0.32) {
  const phase = ((timeSeconds / DAY_LENGTH_SECONDS) + offset) % 1;
  return Math.sin(phase * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5; // 0 night, 1 noon
}
export function skyPalette(sun) {
  // Returns overlay colour + alpha for the whole scene, plus fog colour.
  if (sun > 0.72) return { overlay: "rgba(255,244,214,0)", fog: "#bfe3ee", name: "day" };
  if (sun > 0.45) return { overlay: "rgba(255,166,88,0.16)", fog: "#f2c99a", name: "golden hour" };
  if (sun > 0.24) return { overlay: "rgba(122,72,160,0.28)", fog: "#8d7bb8", name: "dusk" };
  return { overlay: "rgba(10,18,54,0.46)", fog: "#26355e", name: "night" };
}
export function isNight(sun) { return sun < 0.3; }

export function makeWeather() {
  return { rain: 0, drops: Array.from({ length: 220 }, (_, i) => ({
    x: (i * 37.7) % 1, y: (i * 91.3) % 1, v: 0.7 + (i % 7) * 0.09,
  })), clouds: Array.from({ length: 26 }, (_, i) => ({
    x: (i * 53.3) % 1, y: (i * 29.7) % 1, s: 0.6 + (i % 5) * 0.35, drift: 0.004 + (i % 3) * 0.002,
  })) };
}
export function updateWeather(weather, stormProgress, dt) {
  const target = stormProgress > 0.75 ? 0.85 : stormProgress > 0.5 ? 0.35 : 0;
  weather.rain += (target - weather.rain) * Math.min(1, dt * 0.2);
  for (const d of weather.drops) { d.y += d.v * dt; d.x += dt * 0.12; if (d.y > 1) { d.y -= 1; d.x = Math.random(); } }
  for (const c of weather.clouds) { c.x += c.drift * dt; if (c.x > 1.25) c.x = -0.25; }
}
export function drawWeather(ctx, weather, w, h, sun) {
  // Soft cloud shadows drifting over the land.
  ctx.save();
  for (const c of weather.clouds) {
    const cx = c.x * w, cy = c.y * h, r = 130 * c.s;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(30,45,70,${0.10 + weather.rain * 0.12})`);
    g.addColorStop(1, "rgba(30,45,70,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (weather.rain > 0.03) {
    ctx.strokeStyle = `rgba(190,220,255,${0.35 * weather.rain})`;
    ctx.lineWidth = 1.4; ctx.beginPath();
    for (const d of weather.drops) {
      const x = d.x * w, y = d.y * h;
      ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 15);
    }
    ctx.stroke();
  }
  ctx.restore();
}
