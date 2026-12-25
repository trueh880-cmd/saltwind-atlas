// landmarks.js — every built and grown thing that stands on the island:
// the five beacons, houses, harbor cranes, boats, trees and rocks.
// Each painter draws one thing at a screen position, big and readable.

import { BEACONS, HOUSES, makeSeededRandom, clamp } from './world-data.js';
import { biomeAt, distanceToRoad, heightAt } from './terrain.js';

function softShadow(ctx, x, y, rx, ry, alpha = 0.22) {
  ctx.fillStyle = `rgba(24,36,30,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x + rx * 0.35, y + ry * 0.4, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// --- scenery scatter ---------------------------------------------------------
// Trees, rocks and bushes placed once, deterministically, where the biome
// suits them and never on a road or inside a town.
export function buildScenery() {
  const rand = makeSeededRandom(13579);
  const items = [];
  let guard = 0;
  while (items.length < 820 && guard++ < 30000) {
    const x = 120 + rand() * 3960, y = 120 + rand() * 2760;
    const biome = biomeAt(x, y);
    if (distanceToRoad(x, y) < 46) continue;
    if (BEACONS.some(b => Math.hypot(b.x - x, b.y - y) < 130)) continue;
    if (HOUSES.some(([hx, hy]) => Math.hypot(hx - x, hy - y) < 95)) continue;
    const roll = rand();
    if (biome === 'forest' && roll < 0.92) {
      items.push({ kind: rand() > 0.35 ? 'pine' : 'roundtree', x, y, s: 0.68 + rand() * 0.52, v: rand() });
    } else if (biome === 'meadow' && roll < 0.15) {
      items.push({ kind: rand() > 0.55 ? 'roundtree' : 'bush', x, y, s: 0.66 + rand() * 0.46, v: rand() });
    } else if ((biome === 'rock' || biome === 'snow') && roll < 0.42) {
      items.push({ kind: rand() > 0.4 ? 'rock' : 'pine', x, y, s: 0.6 + rand() * 0.7, v: rand() });
    } else if ((biome === 'dunes' || biome === 'sand') && roll < 0.20) {
      items.push({ kind: rand() > 0.5 ? 'palm' : 'rock', x, y, s: 0.68 + rand() * 0.42, v: rand() });
    }
  }
  items.sort((a, b) => a.y - b.y);
  return items;
}

export function drawSceneryItem(ctx, item, sx, sy, zoom, time) {
  if (item.kind === 'pine') drawPine(ctx, sx, sy, item.s * zoom, item.v);
  else if (item.kind === 'roundtree') drawRoundTree(ctx, sx, sy, item.s * zoom, item.v, time);
  else if (item.kind === 'palm') drawPalm(ctx, sx, sy, item.s * zoom, item.v, time);
  else if (item.kind === 'bush') drawBush(ctx, sx, sy, item.s * zoom, item.v);
  else drawRock(ctx, sx, sy, item.s * zoom, item.v);
}

function drawPine(ctx, x, y, s, v) {
  softShadow(ctx, x, y, 20 * s, 7 * s);
  ctx.fillStyle = '#6b4a30';
  ctx.fillRect(x - 3 * s, y - 16 * s, 6 * s, 16 * s);
  const greens = ['#2e5d3a', '#35704a', '#2a5436'];
  for (let tier = 0; tier < 3; tier++) {
    const w = (34 - tier * 8) * s, top = y - (30 + tier * 24) * s;
    ctx.fillStyle = greens[(tier + Math.floor(v * 3)) % 3];
    ctx.beginPath();
    ctx.moveTo(x - w, top + 26 * s);
    ctx.quadraticCurveTo(x, top - 14 * s, x + w, top + 26 * s);
    ctx.quadraticCurveTo(x, top + 14 * s, x - w, top + 26 * s);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,244,200,0.35)';
  ctx.beginPath();
  ctx.ellipse(x - 8 * s, y - 62 * s, 7 * s, 16 * s, 0.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawRoundTree(ctx, x, y, s, v, time) {
  softShadow(ctx, x, y, 24 * s, 8 * s);
  ctx.strokeStyle = '#74522f';
  ctx.lineWidth = 7 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 3 * s, y - 24 * s, x - 2 * s, y - 42 * s);
  ctx.stroke();
  const sway = Math.sin(time * 0.9 + v * 20) * 2 * s;
  const blobs = [[0, -62, 30], [-24, -48, 21], [24, -50, 22], [-6, -80, 20]];
  const greens = ['#4d8a3e', '#5da04a', '#6db356', '#579a45'];
  blobs.forEach(([bx, by, r], i) => {
    ctx.fillStyle = greens[(i + Math.floor(v * 4)) % 4];
    ctx.beginPath();
    ctx.arc(x + bx * s + sway, y + by * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(255,246,190,0.4)';
  ctx.beginPath();
  ctx.arc(x - 12 * s + sway, y - 74 * s, 13 * s, 0, Math.PI * 2);
  ctx.fill();
  if (v > 0.72) { // orchard apples
    ctx.fillStyle = '#d94f3d';
    for (let i = 0; i < 6; i++) {
      const a = v * 40 + i * 1.7;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 22 * s + sway, y - 58 * s + Math.sin(a) * 16 * s, 3.2 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPalm(ctx, x, y, s, v, time) {
  softShadow(ctx, x, y, 20 * s, 6 * s);
  const lean = (v - 0.5) * 26 * s;
  ctx.strokeStyle = '#8a6a44';
  ctx.lineWidth = 6 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean * 0.4, y - 34 * s, x + lean, y - 62 * s);
  ctx.stroke();
  ctx.strokeStyle = '#3f8f52';
  ctx.lineWidth = 4.5 * s;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + Math.sin(time * 1.3 + v * 9) * 0.05;
    ctx.beginPath();
    ctx.moveTo(x + lean, y - 62 * s);
    ctx.quadraticCurveTo(
      x + lean + Math.cos(a) * 26 * s, y - 62 * s + Math.sin(a) * 12 * s - 12 * s,
      x + lean + Math.cos(a) * 40 * s, y - 62 * s + Math.sin(a) * 20 * s + 8 * s);
    ctx.stroke();
  }
}

function drawBush(ctx, x, y, s, v) {
  softShadow(ctx, x, y, 15 * s, 5 * s, 0.16);
  ctx.fillStyle = v > 0.5 ? '#5c9a48' : '#4e8a40';
  for (const [bx, by, r] of [[-11, -8, 12], [10, -9, 13], [0, -16, 14]]) {
    ctx.beginPath();
    ctx.arc(x + bx * s, y + by * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f2a7c3';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(x + Math.sin(v * 30 + i * 2.4) * 13 * s, y - 12 * s + Math.cos(v * 20 + i) * 6 * s, 2.4 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, x, y, s, v) {
  softShadow(ctx, x, y, 18 * s, 6 * s);
  ctx.fillStyle = '#8d8578';
  ctx.beginPath();
  ctx.moveTo(x - 18 * s, y);
  ctx.lineTo(x - 12 * s, y - 18 * s);
  ctx.lineTo(x + 2 * s, y - 26 * s);
  ctx.lineTo(x + 16 * s, y - 14 * s);
  ctx.lineTo(x + 18 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a39a8a';
  ctx.beginPath();
  ctx.moveTo(x - 12 * s, y - 18 * s);
  ctx.lineTo(x + 2 * s, y - 26 * s);
  ctx.lineTo(x + 6 * s, y - 8 * s);
  ctx.lineTo(x - 6 * s, y - 6 * s);
  ctx.closePath();
  ctx.fill();
  if (v > 0.6) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(x, y - 23 * s, 9 * s, 4 * s, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- buildings ---------------------------------------------------------------
export function drawHouse(ctx, x, y, s, roofHue, time) {
  softShadow(ctx, x, y, 44 * s, 13 * s);
  const w = 62 * s, wallH = 40 * s;
  ctx.fillStyle = '#f3e6cf';
  ctx.fillRect(x - w / 2, y - wallH, w, wallH);
  ctx.fillStyle = '#e2d0ae';
  ctx.fillRect(x + w / 2 - 10 * s, y - wallH, 10 * s, wallH);
  // Roof prism.
  ctx.fillStyle = `hsl(${roofHue}, 58%, 46%)`;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 9 * s, y - wallH);
  ctx.lineTo(x, y - wallH - 34 * s);
  ctx.lineTo(x + w / 2 + 9 * s, y - wallH);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `hsl(${roofHue}, 62%, 56%)`;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 9 * s, y - wallH);
  ctx.lineTo(x, y - wallH - 34 * s);
  ctx.lineTo(x, y - wallH);
  ctx.closePath();
  ctx.fill();
  // Chimney with a curl of smoke.
  ctx.fillStyle = '#9a8a76';
  ctx.fillRect(x + 16 * s, y - wallH - 30 * s, 10 * s, 20 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 3; i++) {
    const puff = (time * 0.24 + i / 3) % 1;
    ctx.beginPath();
    ctx.arc(x + 21 * s + puff * 14 * s, y - wallH - 34 * s - puff * 26 * s,
      (4 + puff * 7) * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Door and lamplit windows.
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x - 7 * s, y - 24 * s, 14 * s, 24 * s);
  ctx.fillStyle = '#ffd977';
  ctx.fillRect(x - 24 * s, y - 30 * s, 11 * s, 11 * s);
  ctx.fillRect(x + 14 * s, y - 30 * s, 11 * s, 11 * s);
  ctx.strokeStyle = 'rgba(122,82,48,0.8)';
  ctx.lineWidth = 1.6 * s;
  ctx.strokeRect(x - 24 * s, y - 30 * s, 11 * s, 11 * s);
  ctx.strokeRect(x + 14 * s, y - 30 * s, 11 * s, 11 * s);
}

export function drawHarborCrane(ctx, x, y, s, flip) {
  softShadow(ctx, x, y, 40 * s, 10 * s);
  ctx.strokeStyle = '#7d5a36';
  ctx.lineWidth = 7 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 16 * s, y); ctx.lineTo(x, y - 96 * s);
  ctx.moveTo(x + 16 * s, y); ctx.lineTo(x, y - 96 * s);
  ctx.moveTo(x, y - 96 * s); ctx.lineTo(x + flip * 74 * s, y - 74 * s);
  ctx.stroke();
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(x + flip * 66 * s, y - 76 * s);
  ctx.lineTo(x + flip * 66 * s, y - 34 * s);
  ctx.stroke();
  ctx.fillStyle = '#b07a3f';
  ctx.fillRect(x + flip * 66 * s - 13 * s, y - 34 * s, 26 * s, 22 * s);
  ctx.strokeStyle = 'rgba(90,58,28,0.7)';
  ctx.lineWidth = 2 * s;
  ctx.strokeRect(x + flip * 66 * s - 13 * s, y - 34 * s, 26 * s, 22 * s);
}

export function drawBoat(ctx, x, y, s, time, v) {
  const bob = Math.sin(time * 1.4 + v * 12) * 3 * s;
  const tilt = Math.sin(time * 1.1 + v * 8) * 0.045;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(tilt);
  ctx.fillStyle = 'rgba(20,50,60,0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 10 * s, 44 * s, 9 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = v > 0.5 ? '#a34a38' : '#38618c';
  ctx.beginPath();
  ctx.moveTo(-42 * s, -4 * s);
  ctx.lineTo(42 * s, -4 * s);
  ctx.lineTo(30 * s, 12 * s);
  ctx.lineTo(-30 * s, 12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8d9b8';
  ctx.fillRect(-42 * s, -9 * s, 84 * s, 6 * s);
  ctx.strokeStyle = '#6b4a30';
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(0, -6 * s);
  ctx.lineTo(0, -74 * s);
  ctx.stroke();
  ctx.fillStyle = '#fdf6e3';
  ctx.beginPath();
  ctx.moveTo(2 * s, -72 * s);
  ctx.quadraticCurveTo(30 * s, -44 * s, 3 * s, -12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f0dfba';
  ctx.beginPath();
  ctx.moveTo(-2 * s, -66 * s);
  ctx.quadraticCurveTo(-24 * s, -42 * s, -3 * s, -12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d94f3d';
  ctx.beginPath();
  ctx.moveTo(0, -74 * s);
  ctx.lineTo(16 * s, -69 * s);
  ctx.lineTo(0, -64 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// --- the five beacons ----------------------------------------------------------
export function drawBeacon(ctx, beacon, sx, sy, zoom, time, lit, lightLevel) {
  const s = zoom * 1.16;
  if (beacon.kind === 'lighthouse') drawLighthouse(ctx, sx, sy, s, time, lit);
  else if (beacon.kind === 'windmill') drawWindmill(ctx, sx, sy, s, time, lit);
  else if (beacon.kind === 'arch') drawStoneArch(ctx, sx, sy, s, time, lit);
  else if (beacon.kind === 'cliff') drawCliffBrazier(ctx, sx, sy, s, time, lit);
  else drawSnowShrine(ctx, sx, sy, s, time, lit);
  if (lit) drawBeaconGlow(ctx, sx, sy - beaconLampHeight(beacon.kind) * s, s, time, Math.max(lightLevel, 0.35));
}

export function beaconLampHeight(kind) {
  return { lighthouse: 168, windmill: 118, arch: 92, cliff: 74, shrine: 86 }[kind] ?? 80;
}

function drawBeaconGlow(ctx, x, y, s, time, lightLevel) {
  const pulse = 1 + Math.sin(time * 2.6) * 0.08;
  const r = (90 + lightLevel * 130) * s * pulse;
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, 'rgba(255,214,120,0.85)');
  grad.addColorStop(0.25, 'rgba(255,190,90,0.35)');
  grad.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(x, y, 7 * s, 0, Math.PI * 2);
  ctx.fill();
}

// A soft double beam from any lit beacon as dusk falls, so a finished
// leg of the journey stays visible across the island. Drawn under the
// standing things in the world pass, like the lighthouse beam.
export function drawBeaconBeam(ctx, sx, sy, zoom, time, lightLevel, kind) {
  if (lightLevel < 0.05) return;
  const y = sy - beaconLampHeight(kind) * zoom * 1.16;
  const angle = time * 0.22 + kind.length * 1.7;
  for (const flip of [0, Math.PI]) {
    const a = angle + flip;
    const len = 500 * zoom;
    const grad = ctx.createLinearGradient(sx, y, sx + Math.cos(a) * len, y + Math.sin(a) * len * 0.42);
    grad.addColorStop(0, `rgba(255,222,140,${0.40 + 0.42 * lightLevel})`);
    grad.addColorStop(1, 'rgba(255,222,140,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + Math.cos(a - 0.11) * len, y + Math.sin(a - 0.11) * len * 0.42);
    ctx.lineTo(sx + Math.cos(a + 0.11) * len, y + Math.sin(a + 0.11) * len * 0.42);
    ctx.closePath();
    ctx.fill();
  }
}

// Rotating lighthouse beam, drawn under the tower in the world pass.
export function drawLighthouseBeam(ctx, sx, sy, zoom, time, lit, lightLevel) {
  if (!lit || lightLevel < 0.05) return;
  const y = sy - 168 * zoom * 1.16;
  const angle = time * 0.35;
  for (const flip of [0, Math.PI]) {
    const a = angle + flip;
    const len = 620 * zoom;
    const grad = ctx.createLinearGradient(sx, y, sx + Math.cos(a) * len, y + Math.sin(a) * len * 0.42);
    grad.addColorStop(0, `rgba(255,226,150,${0.48 + 0.45 * lightLevel})`);
    grad.addColorStop(1, 'rgba(255,226,150,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + Math.cos(a - 0.115) * len, y + Math.sin(a - 0.115) * len * 0.42);
    ctx.lineTo(sx + Math.cos(a + 0.115) * len, y + Math.sin(a + 0.115) * len * 0.42);
    ctx.closePath();
    ctx.fill();
  }
}

function drawLighthouse(ctx, x, y, s, time, lit) {
  softShadow(ctx, x, y, 52 * s, 15 * s);
  // Rocky point.
  ctx.fillStyle = '#7e7668';
  ctx.beginPath();
  ctx.ellipse(x, y - 4 * s, 62 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Striped tapered tower.
  const topY = y - 158 * s, baseW = 34 * s, topW = 21 * s;
  for (let band = 0; band < 5; band++) {
    const t0 = band / 5, t1 = (band + 1) / 5;
    const y0 = y - 14 * s - t0 * 144 * s, y1 = y - 14 * s - t1 * 144 * s;
    const w0 = (baseW + (topW - baseW) * t0) / 2, w1 = (baseW + (topW - baseW) * t1) / 2;
    ctx.fillStyle = band % 2 === 0 ? '#f6efe0' : '#c94f3d';
    ctx.beginPath();
    ctx.moveTo(x - w0, y0); ctx.lineTo(x + w0, y0);
    ctx.lineTo(x + w1, y1); ctx.lineTo(x - w1, y1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(90,50,40,0.18)';
  ctx.beginPath();
  ctx.moveTo(x + 4 * s, y - 14 * s);
  ctx.lineTo(x + baseW / 2, y - 14 * s);
  ctx.lineTo(x + topW / 2, topY);
  ctx.lineTo(x + 3 * s, topY);
  ctx.closePath();
  ctx.fill();
  // Gallery, lamp room and cap.
  ctx.fillStyle = '#3d4a55';
  ctx.fillRect(x - 20 * s, topY - 8 * s, 40 * s, 8 * s);
  ctx.fillStyle = lit ? '#ffe9a8' : '#9fb4bc';
  ctx.fillRect(x - 13 * s, topY - 30 * s, 26 * s, 22 * s);
  ctx.strokeStyle = '#3d4a55';
  ctx.lineWidth = 3 * s;
  ctx.strokeRect(x - 13 * s, topY - 30 * s, 26 * s, 22 * s);
  ctx.fillStyle = '#c94f3d';
  ctx.beginPath();
  ctx.moveTo(x - 18 * s, topY - 30 * s);
  ctx.lineTo(x, topY - 52 * s);
  ctx.lineTo(x + 18 * s, topY - 30 * s);
  ctx.closePath();
  ctx.fill();
  // Keeper's cottage and door.
  ctx.fillStyle = '#5d4630';
  ctx.fillRect(x - 7 * s, y - 36 * s, 14 * s, 24 * s);
  drawHouse(ctx, x + 58 * s, y + 4 * s, s * 0.72, 4, time);
}

function drawWindmill(ctx, x, y, s, time, lit) {
  softShadow(ctx, x, y, 50 * s, 14 * s);
  // Tapered stone tower with a thatched cap.
  ctx.fillStyle = '#e9dcc0';
  ctx.beginPath();
  ctx.moveTo(x - 34 * s, y);
  ctx.lineTo(x - 20 * s, y - 104 * s);
  ctx.lineTo(x + 20 * s, y - 104 * s);
  ctx.lineTo(x + 34 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(150,120,80,0.25)';
  ctx.beginPath();
  ctx.moveTo(x + 6 * s, y);
  ctx.lineTo(x + 8 * s, y - 104 * s);
  ctx.lineTo(x + 20 * s, y - 104 * s);
  ctx.lineTo(x + 34 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a8763e';
  ctx.beginPath();
  ctx.moveTo(x - 27 * s, y - 100 * s);
  ctx.quadraticCurveTo(x, y - 146 * s, x + 27 * s, y - 100 * s);
  ctx.closePath();
  ctx.fill();
  // Door, windows, sacks of grain.
  ctx.fillStyle = '#6e4a2c';
  ctx.fillRect(x - 9 * s, y - 32 * s, 18 * s, 32 * s);
  ctx.fillStyle = lit ? '#ffd977' : '#8fa5ad';
  ctx.fillRect(x - 7 * s, y - 76 * s, 14 * s, 14 * s);
  ctx.fillStyle = '#c9a86a';
  for (const [sx2, sy2] of [[-46, -4], [-34, -2], [40, -3]]) {
    ctx.beginPath();
    ctx.ellipse(x + sx2 * s, y + sy2 * s, 11 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Four lattice sails turning in the salt wind.
  const hubX = x, hubY = y - 118 * s;
  const spin = time * 0.55;
  ctx.strokeStyle = '#7a5a38';
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = spin + i * Math.PI / 2 + 0.4;
    const tipX = hubX + Math.cos(a) * 86 * s, tipY = hubY + Math.sin(a) * 86 * s;
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(hubX, hubY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    // Sail cloth on one side of each arm.
    const px = Math.cos(a + Math.PI / 2), py = Math.sin(a + Math.PI / 2);
    ctx.fillStyle = 'rgba(253,246,227,0.92)';
    ctx.beginPath();
    ctx.moveTo(hubX + Math.cos(a) * 26 * s, hubY + Math.sin(a) * 26 * s);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX + px * 24 * s, tipY + py * 24 * s);
    ctx.lineTo(hubX + Math.cos(a) * 26 * s + px * 24 * s, hubY + Math.sin(a) * 26 * s + py * 24 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(122,90,56,0.55)';
    ctx.lineWidth = 2 * s;
    ctx.stroke();
    ctx.strokeStyle = '#7a5a38';
  }
  ctx.fillStyle = '#5d4630';
  ctx.beginPath();
  ctx.arc(hubX, hubY, 8 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawStoneArch(ctx, x, y, s, time, lit) {
  softShadow(ctx, x, y, 86 * s, 18 * s);
  const stone = (px, py, w, h, tone, rot = 0) => {
    ctx.save();
    ctx.translate(x + px * s, y + py * s);
    ctx.rotate(rot);
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.roundRect(-w * s / 2, -h * s / 2, w * s, h * s, 7 * s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,244,214,0.28)';
    ctx.beginPath();
    ctx.roundRect(-w * s / 2, -h * s / 2, w * s * 0.45, h * s, 7 * s);
    ctx.fill();
    ctx.restore();
  };
  // Two stacked-stone legs and a lintel, weathered sandstone.
  const tones = ['#c8a878', '#b99768', '#d4b586', '#bd9c6c'];
  for (let i = 0; i < 4; i++) {
    stone(-58 + (i % 2) * 5 - 2, -16 - i * 27, 44, 30, tones[i % 4], (i % 2 ? 1 : -1) * 0.03);
    stone(58 - (i % 2) * 5 + 2, -16 - i * 27, 44, 30, tones[(i + 2) % 4], (i % 2 ? -1 : 1) * 0.03);
  }
  stone(-38, -122, 62, 30, tones[1], 0.05);
  stone(38, -122, 62, 30, tones[3], -0.05);
  stone(0, -138, 58, 32, tones[0], 0);
  // Carved sun disc and hanging lanterns in the opening.
  ctx.fillStyle = '#e8c877';
  ctx.beginPath();
  ctx.arc(x, y - 138 * s, 11 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,64,36,0.7)';
  ctx.lineWidth = 2.4 * s;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + time * 0.05;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 13 * s, y - 138 * s + Math.sin(a) * 13 * s);
    ctx.lineTo(x + Math.cos(a) * 18 * s, y - 138 * s + Math.sin(a) * 18 * s);
    ctx.stroke();
  }
  for (const lx of [-26, 0, 26]) {
    const sway = Math.sin(time * 1.6 + lx) * 3 * s;
    ctx.strokeStyle = 'rgba(70,50,30,0.8)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(x + lx * s, y - 108 * s);
    ctx.lineTo(x + lx * s + sway, y - 84 * s);
    ctx.stroke();
    ctx.fillStyle = lit ? '#ffca6a' : '#b8a888';
    ctx.beginPath();
    ctx.ellipse(x + lx * s + sway, y - 76 * s, 8 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fallen blocks and desert shrubs at the feet.
  stone(-96, -8, 34, 20, tones[2], 0.24);
  stone(98, -6, 28, 17, tones[1], -0.18);
}

function drawCliffBrazier(ctx, x, y, s, time, lit) {
  softShadow(ctx, x, y, 54 * s, 15 * s);
  // Layered cliff rock.
  const layers = ['#7e7668', '#8d8578', '#6e675c'];
  layers.forEach((tone, i) => {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(x - (58 - i * 10) * s, y - i * 16 * s);
    ctx.lineTo(x - (30 - i * 6) * s, y - (26 + i * 16) * s);
    ctx.lineTo(x + (34 - i * 6) * s, y - (22 + i * 16) * s);
    ctx.lineTo(x + (58 - i * 10) * s, y - i * 16 * s);
    ctx.closePath();
    ctx.fill();
  });
  // Timber tripod and iron brazier bowl.
  ctx.strokeStyle = '#5d4630';
  ctx.lineWidth = 6 * s;
  ctx.lineCap = 'round';
  for (const dx of [-24, 0, 24]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * s, y - 40 * s);
    ctx.lineTo(x + dx * 0.35 * s, y - 74 * s);
    ctx.stroke();
  }
  ctx.fillStyle = '#3d3a36';
  ctx.beginPath();
  ctx.moveTo(x - 30 * s, y - 78 * s);
  ctx.quadraticCurveTo(x, y - 56 * s, x + 30 * s, y - 78 * s);
  ctx.closePath();
  ctx.fill();
  if (lit) drawFlame(ctx, x, y - 80 * s, s * 1.5, time);
  else {
    ctx.fillStyle = '#4a4238';
    ctx.beginPath();
    ctx.ellipse(x, y - 79 * s, 24 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Prayer flags strung to two poles.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#6e5236';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(x + side * 84 * s, y);
    ctx.lineTo(x + side * 84 * s, y - 66 * s);
    ctx.stroke();
    const flagColors = ['#d94f3d', '#f2b84b', '#4a90c2', '#5da04a', '#f6efe0'];
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.5) / 5;
      const fx = x + side * (84 - t * 52) * s;
      const fy = y - (66 - t * 8 + Math.sin(t * Math.PI) * 10) * s
        + Math.sin(time * 3 + i * 1.4) * 2.5 * s;
      ctx.fillStyle = flagColors[i];
      ctx.beginPath();
      ctx.moveTo(fx - 8 * s, fy);
      ctx.lineTo(fx + 8 * s, fy);
      ctx.lineTo(fx, fy + 15 * s);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawSnowShrine(ctx, x, y, s, time, lit) {
  softShadow(ctx, x, y, 62 * s, 16 * s);
  // Stone platform and steps in the snow.
  ctx.fillStyle = '#9a9284';
  ctx.beginPath();
  ctx.ellipse(x, y - 4 * s, 74 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4f1e8';
  ctx.beginPath();
  ctx.ellipse(x, y - 10 * s, 66 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Twin vermilion pillars and a sweeping tiled roof.
  for (const dx of [-34, 34]) {
    ctx.fillStyle = '#b8432f';
    ctx.fillRect(x + dx * s - 7 * s, y - 92 * s, 14 * s, 84 * s);
    ctx.fillStyle = 'rgba(255,220,190,0.35)';
    ctx.fillRect(x + dx * s - 7 * s, y - 92 * s, 5 * s, 84 * s);
  }
  ctx.fillStyle = '#8c3524';
  ctx.fillRect(x - 46 * s, y - 66 * s, 92 * s, 9 * s);
  ctx.fillStyle = '#37424e';
  ctx.beginPath();
  ctx.moveTo(x - 66 * s, y - 88 * s);
  ctx.quadraticCurveTo(x, y - 118 * s, x + 66 * s, y - 88 * s);
  ctx.quadraticCurveTo(x, y - 100 * s, x - 66 * s, y - 88 * s);
  ctx.fill();
  ctx.fillStyle = '#f8f5ec';
  ctx.beginPath();
  ctx.moveTo(x - 58 * s, y - 94 * s);
  ctx.quadraticCurveTo(x, y - 118 * s, x + 58 * s, y - 94 * s);
  ctx.quadraticCurveTo(x, y - 104 * s, x - 58 * s, y - 94 * s);
  ctx.fill();
  // The shrine lantern at its heart.
  ctx.fillStyle = '#5d4630';
  ctx.fillRect(x - 4 * s, y - 44 * s, 8 * s, 36 * s);
  ctx.fillStyle = lit ? '#ffca6a' : '#a8b4b8';
  ctx.beginPath();
  ctx.roundRect(x - 15 * s, y - 74 * s, 30 * s, 32 * s, 5 * s);
  ctx.fill();
  ctx.strokeStyle = '#5d4630';
  ctx.lineWidth = 3 * s;
  ctx.stroke();
  if (lit) drawFlame(ctx, x, y - 60 * s, s * 0.85, time);
  // Paper stars tied to the pillars.
  ctx.fillStyle = '#f6e27a';
  for (let i = 0; i < 7; i++) {
    const px = x + (i % 2 ? 34 : -34) * s + Math.sin(time * 2 + i * 2) * 2 * s;
    const py = y - (30 + i * 8) * s;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(time * 0.4 + i);
    ctx.fillRect(-4 * s, -1.4 * s, 8 * s, 2.8 * s);
    ctx.fillRect(-1.4 * s, -4 * s, 2.8 * s, 8 * s);
    ctx.restore();
  }
}

// A lively two-tongue flame used by braziers and shrine lanterns.
export function drawFlame(ctx, x, y, s, time) {
  const flicker = Math.sin(time * 11) * 0.12 + Math.sin(time * 23 + 1) * 0.07;
  for (const [w, h, color] of [[17, 40, '#e86a2a'], [11, 30, '#f59a3c'], [6, 19, '#ffd977']]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - w * s * 0.55, y);
    ctx.quadraticCurveTo(x - w * s * 0.5, y - h * s * 0.6,
      x + flicker * 14 * s, y - h * s * (1 + flicker));
    ctx.quadraticCurveTo(x + w * s * 0.5, y - h * s * 0.6, x + w * s * 0.55, y);
    ctx.quadraticCurveTo(x, y + 5 * s, x - w * s * 0.55, y);
    ctx.fill();
  }
}

// Wooden signposts where roads fork, and harbor lamp posts.
export function drawSignpost(ctx, x, y, s, label) {
  softShadow(ctx, x, y, 14 * s, 4 * s, 0.18);
  ctx.fillStyle = '#6e5236';
  ctx.fillRect(x - 3 * s, y - 52 * s, 6 * s, 52 * s);
  ctx.fillStyle = '#a87c4c';
  ctx.beginPath();
  ctx.moveTo(x - 6 * s, y - 52 * s);
  ctx.lineTo(x + 38 * s, y - 52 * s);
  ctx.lineTo(x + 46 * s, y - 44 * s);
  ctx.lineTo(x + 38 * s, y - 36 * s);
  ctx.lineTo(x - 6 * s, y - 36 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a3520';
  ctx.font = `700 ${Math.max(9, 11 * s)}px Georgia, serif`;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 2 * s, y - 40 * s);
}

export function drawLampPost(ctx, x, y, s, lit, time) {
  softShadow(ctx, x, y, 10 * s, 3.5 * s, 0.18);
  ctx.strokeStyle = '#3d4a55';
  ctx.lineWidth = 4 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 54 * s);
  ctx.quadraticCurveTo(x, y - 62 * s, x + 12 * s, y - 62 * s);
  ctx.stroke();
  ctx.fillStyle = lit ? '#ffd977' : '#b9c6ca';
  ctx.beginPath();
  ctx.arc(x + 14 * s, y - 56 * s, 6.5 * s, 0, Math.PI * 2);
  ctx.fill();
  if (lit) {
    const grad = ctx.createRadialGradient(x + 14 * s, y - 56 * s, 0, x + 14 * s, y - 56 * s, 46 * s);
    grad.addColorStop(0, 'rgba(255,210,120,0.4)');
    grad.addColorStop(1, 'rgba(255,210,120,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x + 14 * s, y - 56 * s, 46 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

export { clamp, heightAt };
