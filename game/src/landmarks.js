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
// Houses come in several cottage variants — roof shape and colour, wall
// tint, awnings, flower boxes, shutters, a round attic window — picked
// deterministically from the house index so villages stop looking cloned.
// Windows glow warmer as darkness (lightLevel) rises.
export function drawHouse(ctx, x, y, s, roofHue, time, variant = 0, lightLevel = 0) {
  softShadow(ctx, x, y, 44 * s, 13 * s);
  const v = ((variant % 6) + 6) % 6;
  const wallTints = ['#f3e6cf', '#f6e8d8', '#efe3c2', '#f3dfc8', '#e9e4d2', '#f6ead6'];
  const shadeTints = ['#e2d0ae', '#e6d2b8', '#ddc9a0', '#e4c9a8', '#d5cdb4', '#e8d6ba'];
  const w = (58 + (v % 3) * 5) * s, wallH = (38 + (v % 2) * 6) * s;
  const roofH = (30 + ((v * 7) % 3) * 5) * s;
  // Stone footing and walls with a shaded side.
  ctx.fillStyle = '#a99a80';
  ctx.fillRect(x - w / 2 - 2 * s, y - 7 * s, w + 4 * s, 7 * s);
  ctx.fillStyle = wallTints[v];
  ctx.fillRect(x - w / 2, y - wallH, w, wallH);
  ctx.fillStyle = shadeTints[v];
  ctx.fillRect(x + w / 2 - 11 * s, y - wallH, 11 * s, wallH);
  // Timber corner posts on some cottages.
  if (v % 2 === 0) {
    ctx.fillStyle = 'rgba(122,82,48,0.55)';
    ctx.fillRect(x - w / 2, y - wallH, 3.4 * s, wallH);
    ctx.fillRect(x + w / 2 - 3.4 * s, y - wallH, 3.4 * s, wallH);
    ctx.fillRect(x - w / 2, y - wallH, w, 3.4 * s);
  }
  // Roof: gable, hipped or gambrel, two tones with tile rows.
  const roofDark = `hsl(${roofHue}, 58%, 42%)`;
  const roofLight = `hsl(${roofHue}, 62%, 55%)`;
  const eaveY = y - wallH, peakY = eaveY - roofH;
  ctx.fillStyle = roofDark;
  ctx.beginPath();
  if (v === 1 || v === 4) { // hipped: flat ridge
    ctx.moveTo(x - w / 2 - 9 * s, eaveY);
    ctx.lineTo(x - w * 0.22, peakY);
    ctx.lineTo(x + w * 0.22, peakY);
    ctx.lineTo(x + w / 2 + 9 * s, eaveY);
  } else if (v === 2) { // gambrel: two slopes
    ctx.moveTo(x - w / 2 - 9 * s, eaveY);
    ctx.lineTo(x - w * 0.34, eaveY - roofH * 0.55);
    ctx.lineTo(x - w * 0.16, peakY);
    ctx.lineTo(x + w * 0.16, peakY);
    ctx.lineTo(x + w * 0.34, eaveY - roofH * 0.55);
    ctx.lineTo(x + w / 2 + 9 * s, eaveY);
  } else { // classic gable
    ctx.moveTo(x - w / 2 - 9 * s, eaveY);
    ctx.lineTo(x, peakY);
    ctx.lineTo(x + w / 2 + 9 * s, eaveY);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = roofLight;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 9 * s, eaveY);
  if (v === 1 || v === 4) ctx.lineTo(x - w * 0.22, peakY);
  else if (v === 2) { ctx.lineTo(x - w * 0.34, eaveY - roofH * 0.55); ctx.lineTo(x - w * 0.16, peakY); }
  else ctx.lineTo(x, peakY);
  ctx.lineTo(x, eaveY);
  ctx.closePath();
  ctx.fill();
  // Tile rows following the roof slope.
  ctx.strokeStyle = `hsla(${roofHue}, 55%, 32%, 0.45)`;
  ctx.lineWidth = 1.6 * s;
  for (let t = 0.28; t < 1; t += 0.24) {
    const ry = eaveY - roofH * t;
    const half = (w / 2 + 9 * s) * (1 - t * 0.82);
    ctx.beginPath();
    ctx.moveTo(x - half, ry);
    ctx.lineTo(x + half, ry);
    ctx.stroke();
  }
  // Chimney (side varies) with a curl of smoke.
  const chimX = x + (v % 2 ? -20 : 16) * s;
  ctx.fillStyle = '#9a8a76';
  ctx.fillRect(chimX, peakY + 2 * s, 10 * s, roofH * 0.72);
  ctx.fillStyle = '#7d6f5c';
  ctx.fillRect(chimX - 1.6 * s, peakY, 13.2 * s, 4 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 3; i++) {
    const puff = (time * 0.24 + i / 3) % 1;
    ctx.beginPath();
    ctx.arc(chimX + 5 * s + puff * 14 * s, peakY - 3 * s - puff * 26 * s,
      (4 + puff * 7) * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Round attic window on gabled cottages.
  if (v === 0 || v === 3 || v === 5) {
    ctx.fillStyle = lightLevel > 0.25 ? '#ffdf8e' : '#b8d4dc';
    ctx.beginPath();
    ctx.arc(x, eaveY - roofH * 0.34, 5.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(122,82,48,0.85)';
    ctx.lineWidth = 1.8 * s;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 5.4 * s, eaveY - roofH * 0.34);
    ctx.lineTo(x + 5.4 * s, eaveY - roofH * 0.34);
    ctx.stroke();
  }
  // Door (arched on some), step, and a lantern beside it at dusk.
  const doorX = x + (v % 3 - 1) * 9 * s;
  ctx.fillStyle = ['#7a5230', '#5d7a52', '#8a4a3a', '#4a6a8a', '#7a5230', '#6a5a8a'][v];
  if (v % 2 === 1) {
    ctx.beginPath();
    ctx.moveTo(doorX - 7 * s, y);
    ctx.lineTo(doorX - 7 * s, y - 19 * s);
    ctx.arc(doorX, y - 19 * s, 7 * s, Math.PI, 0);
    ctx.lineTo(doorX + 7 * s, y);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(doorX - 7 * s, y - 25 * s, 14 * s, 25 * s);
  }
  ctx.fillStyle = '#e8c87a';
  ctx.beginPath();
  ctx.arc(doorX + 4.2 * s, y - 12 * s, 1.7 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b8a888';
  ctx.fillRect(doorX - 10 * s, y - 2.6 * s, 20 * s, 2.6 * s);
  if (lightLevel > 0.18) {
    const lx = doorX + 13 * s, ly = y - 24 * s;
    const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, 20 * s);
    glow.addColorStop(0, `rgba(255,214,130,${0.55 * lightLevel})`);
    glow.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, 20 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(lx - 2.6 * s, ly - 3.6 * s, 5.2 * s, 7.2 * s);
    ctx.strokeStyle = '#4a3a28';
    ctx.lineWidth = 1.4 * s;
    ctx.strokeRect(lx - 2.6 * s, ly - 3.6 * s, 5.2 * s, 7.2 * s);
  }
  // Windows: warm lamplight grows with darkness; shutters, flower boxes
  // and a striped awning vary by cottage.
  const winGlow = clamp(lightLevel, 0, 1);
  for (const wx of [x - w / 2 + 8 * s, x + w / 2 - 19 * s]) {
    const wy = y - wallH + 12 * s;
    if (winGlow > 0.15) {
      const glow = ctx.createRadialGradient(wx + 5.5 * s, wy + 5.5 * s, 0,
        wx + 5.5 * s, wy + 5.5 * s, 17 * s);
      glow.addColorStop(0, `rgba(255,214,130,${0.5 * winGlow})`);
      glow.addColorStop(1, 'rgba(255,214,130,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(wx + 5.5 * s, wy + 5.5 * s, 17 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = winGlow > 0.22 ? '#ffd977' : '#c4dde2';
    ctx.fillRect(wx, wy, 11 * s, 12 * s);
    ctx.strokeStyle = 'rgba(122,82,48,0.85)';
    ctx.lineWidth = 1.6 * s;
    ctx.strokeRect(wx, wy, 11 * s, 12 * s);
    ctx.beginPath();
    ctx.moveTo(wx + 5.5 * s, wy);
    ctx.lineTo(wx + 5.5 * s, wy + 12 * s);
    ctx.moveTo(wx, wy + 6 * s);
    ctx.lineTo(wx + 11 * s, wy + 6 * s);
    ctx.stroke();
    if (v === 1 || v === 4) { // shutters
      ctx.fillStyle = `hsl(${(roofHue + 140) % 360}, 38%, 42%)`;
      ctx.fillRect(wx - 5.4 * s, wy, 4.6 * s, 12 * s);
      ctx.fillRect(wx + 11.8 * s, wy, 4.6 * s, 12 * s);
    }
    if (v === 0 || v === 3) { // flower box
      ctx.fillStyle = '#8a5f30';
      ctx.fillRect(wx - 1.6 * s, wy + 12.4 * s, 14.2 * s, 4 * s);
      for (let f = 0; f < 5; f++) {
        ctx.fillStyle = ['#e86a8a', '#f2a7c3', '#e86a4e', '#f6e27a', '#c3a6e8'][(f + v) % 5];
        ctx.beginPath();
        ctx.arc(wx + (1 + f * 2.6) * s, wy + 11.6 * s, 2.1 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (v === 2 || v === 5) { // striped awning
      for (let aStripe = 0; aStripe < 4; aStripe++) {
        ctx.fillStyle = aStripe % 2 ? '#f6ecd4' : `hsl(${roofHue}, 58%, 50%)`;
        ctx.beginPath();
        ctx.moveTo(wx - 2.4 * s + aStripe * 4.2 * s, wy - 5.4 * s);
        ctx.lineTo(wx + 1.8 * s + aStripe * 4.2 * s, wy - 5.4 * s);
        ctx.lineTo(wx + 3.2 * s + aStripe * 4.2 * s, wy - 0.6 * s);
        ctx.lineTo(wx - 1 * s + aStripe * 4.2 * s, wy - 0.6 * s);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  // A cat-sized rooftop bird on a few cottages, tail flicking.
  if (v === 2 || v === 5) {
    const bx = x - w * 0.3, by = peakY + roofH * 0.42;
    const flick = Math.sin(time * 2.6 + variant) * 2.2 * s;
    ctx.fillStyle = '#e8eef2';
    ctx.beginPath();
    ctx.ellipse(bx, by, 6.4 * s, 4.4 * s, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + 6 * s, by - 4.4 * s, 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0a83e';
    ctx.beginPath();
    ctx.moveTo(bx + 9 * s, by - 4.6 * s);
    ctx.lineTo(bx + 13.4 * s, by - 3.4 * s);
    ctx.lineTo(bx + 9 * s, by - 2.4 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c8d4dc';
    ctx.beginPath();
    ctx.moveTo(bx - 5.6 * s, by - 1 * s);
    ctx.lineTo(bx - 12 * s, by - 4.4 * s + flick);
    ctx.lineTo(bx - 11 * s, by + 1.6 * s + flick);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#33302e';
    ctx.beginPath();
    ctx.arc(bx + 7 * s, by - 5.2 * s, 0.9 * s, 0, Math.PI * 2);
    ctx.fill();
  }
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
  else drawSnowShrine(ctx, sx, sy, s, time, lit, lightLevel);
  if (lit) drawBeaconGlow(ctx, sx, sy - beaconLampHeight(beacon.kind) * s, s, time, Math.max(lightLevel, 0.35));
}

export function beaconLampHeight(kind) {
  return { lighthouse: 168, windmill: 118, arch: 92, cliff: 74, shrine: 80 }[kind] ?? 80;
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

// --- The Whispering Arch: a ruined desert gate ------------------------------
// Two massive carved sandstone pillars under a broken lintel, runes that
// breathe with teal-gold light, wind chimes and banners stirring overhead,
// and the beacon lamp hanging in bronze at the heart of the opening.
function drawStoneArch(ctx, x, y, s, time, lit) {
  softShadow(ctx, x, y + 8 * s, 132 * s, 26 * s, 0.30);
  const pulse = 0.72 + Math.sin(time * 1.7) * 0.28;
  const outline = 'rgba(74,48,26,0.85)';

  // Standing stones and rubble scattered around the ruin.
  const rubble = [
    [-148, 6, 26, 52, -0.10], [150, 10, 22, 42, 0.14], [-122, 20, 34, 20, 0.3],
    [126, 24, 30, 17, -0.22], [-168, 26, 24, 14, 0.5], [172, 30, 20, 12, -0.4],
  ];
  for (const [rx, ry, w, h, rot] of rubble) {
    ctx.save();
    ctx.translate(x + rx * s, y + ry * s);
    ctx.rotate(rot);
    ctx.fillStyle = '#a97e4e';
    ctx.beginPath();
    ctx.roundRect(-w * s / 2, -h * s, w * s, h * s, 5 * s);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2 * s;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,230,180,0.35)';
    ctx.fillRect(-w * s / 2, -h * s, w * s * 0.4, h * s);
    ctx.restore();
  }

  // One massive pillar: stacked carved blocks, capital, plinth, cracks,
  // and a column of glowing glyphs down its face.
  const pillar = (cx, flip, seed) => {
    const px = x + cx * s;
    // Stepped plinth half-buried in drifted sand.
    ctx.fillStyle = '#8a6238';
    ctx.beginPath();
    ctx.roundRect(px - 44 * s, y - 16 * s, 88 * s, 18 * s, 5 * s);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4 * s;
    ctx.stroke();
    ctx.fillStyle = '#9c7142';
    ctx.beginPath();
    ctx.roundRect(px - 38 * s, y - 30 * s, 76 * s, 16 * s, 4 * s);
    ctx.fill();
    ctx.stroke();
    // Shaft: five great blocks, warm dark sandstone, slight offsets.
    const tones = ['#b5854f', '#a97a45', '#bc8c55', '#a2763f', '#b0814a'];
    for (let i = 0; i < 5; i++) {
      const by = y - 30 * s - (i + 1) * 29 * s;
      const off = Math.sin(seed + i * 2.1) * 3 * s;
      const w = (62 - i * 2.4) * s;
      ctx.fillStyle = tones[i];
      ctx.beginPath();
      ctx.roundRect(px - w / 2 + off, by, w, 30 * s, 5 * s);
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.6 * s;
      ctx.stroke();
      // Sunlit left face, shaded right face.
      ctx.fillStyle = 'rgba(255,232,186,0.38)';
      ctx.fillRect(px - w / 2 + off + 2 * s, by + 2 * s, w * 0.34, 26 * s);
      ctx.fillStyle = 'rgba(84,52,24,0.30)';
      ctx.fillRect(px + w * 0.16 + off, by + 2 * s, w * 0.32, 26 * s);
      // Carved band across each block.
      ctx.strokeStyle = 'rgba(84,52,24,0.55)';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(px - w / 2 + off + 5 * s, by + 7 * s);
      ctx.lineTo(px + w / 2 + off - 5 * s, by + 7 * s);
      ctx.stroke();
      for (let d = 0; d < 5; d++) { // diamond carving row
        const dx = px + off + (d - 2) * 11 * s;
        ctx.fillStyle = 'rgba(84,52,24,0.5)';
        ctx.save();
        ctx.translate(dx, by + 13.5 * s);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-2.6 * s, -2.6 * s, 5.2 * s, 5.2 * s);
        ctx.restore();
      }
    }
    // Capital: flared slab the lintel once rested on.
    ctx.fillStyle = '#96693a';
    ctx.beginPath();
    ctx.moveTo(px - 30 * s, y - 175 * s);
    ctx.lineTo(px + 30 * s, y - 175 * s);
    ctx.lineTo(px + 40 * s, y - 192 * s);
    ctx.lineTo(px - 40 * s, y - 192 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.6 * s;
    ctx.stroke();
    ctx.fillStyle = '#a97a45';
    ctx.beginPath();
    ctx.roundRect(px - 42 * s, y - 202 * s, 84 * s, 12 * s, 4 * s);
    ctx.fill();
    ctx.stroke();
    // Weathering cracks.
    ctx.strokeStyle = 'rgba(66,40,18,0.65)';
    ctx.lineWidth = 1.8 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px + flip * 14 * s, y - 168 * s);
    ctx.lineTo(px + flip * 8 * s, y - 138 * s);
    ctx.lineTo(px + flip * 16 * s, y - 112 * s);
    ctx.lineTo(px + flip * 10 * s, y - 88 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px - flip * 18 * s, y - 96 * s);
    ctx.lineTo(px - flip * 12 * s, y - 70 * s);
    ctx.lineTo(px - flip * 19 * s, y - 48 * s);
    ctx.stroke();
    // Glowing runes down the inner face, breathing in turn.
    for (let i = 0; i < 5; i++) {
      const gy = y - (52 + i * 29) * s;
      const gx = px - flip * 19 * s;
      const glowA = 0.45 + 0.55 * Math.max(0, Math.sin(time * 1.7 - i * 0.9 + seed));
      ctx.save();
      ctx.shadowColor = 'rgba(64,224,196,0.9)';
      ctx.shadowBlur = 13 * s * glowA;
      ctx.strokeStyle = `rgba(120,240,214,${0.55 + 0.45 * glowA})`;
      ctx.lineWidth = 3 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const kind = (i + (flip > 0 ? 2 : 0)) % 4;
      if (kind === 0) { // diamond with a stem
        ctx.moveTo(gx, gy - 9 * s); ctx.lineTo(gx + 7 * s, gy);
        ctx.lineTo(gx, gy + 9 * s); ctx.lineTo(gx - 7 * s, gy);
        ctx.closePath();
        ctx.moveTo(gx, gy + 9 * s); ctx.lineTo(gx, gy + 15 * s);
      } else if (kind === 1) { // forked branch
        ctx.moveTo(gx, gy + 12 * s); ctx.lineTo(gx, gy - 12 * s);
        ctx.moveTo(gx, gy - 2 * s); ctx.lineTo(gx - 8 * s, gy - 10 * s);
        ctx.moveTo(gx, gy - 2 * s); ctx.lineTo(gx + 8 * s, gy - 10 * s);
      } else if (kind === 2) { // sun ring
        ctx.arc(gx, gy, 7.5 * s, 0, Math.PI * 2);
        ctx.moveTo(gx + 2.6 * s, gy);
        ctx.arc(gx, gy, 2.6 * s, 0, Math.PI * 2);
      } else { // wave whisper
        ctx.moveTo(gx - 9 * s, gy + 5 * s);
        ctx.quadraticCurveTo(gx - 4 * s, gy - 7 * s, gx, gy + 3 * s);
        ctx.quadraticCurveTo(gx + 4 * s, gy + 12 * s, gx + 9 * s, gy - 4 * s);
      }
      ctx.stroke();
      ctx.restore();
    }
    // Sand drift banked against the base, with dry grass tufts.
    ctx.fillStyle = '#e6c98f';
    ctx.beginPath();
    ctx.ellipse(px - flip * 26 * s, y + 4 * s, 52 * s, 13 * s, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.55)';
    ctx.beginPath();
    ctx.ellipse(px - flip * 34 * s, y - 2 * s, 30 * s, 7 * s, -0.12, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b3a05a';
    ctx.lineWidth = 2.2 * s;
    for (let i = 0; i < 7; i++) {
      const gx = px + (Math.sin(seed * 7 + i * 2.6) * 46) * s;
      const lean = Math.sin(time * 2 + i * 1.7) * 3 * s;
      ctx.beginPath();
      ctx.moveTo(gx, y + 5 * s);
      ctx.quadraticCurveTo(gx + lean * 0.4, y - 9 * s, gx + lean + (i % 3 - 1) * 5 * s, y - 17 * s);
      ctx.stroke();
    }
  };
  pillar(-84, -1, 1.7);
  pillar(84, 1, 4.3);

  // The broken lintel: two great beams reaching from each capital,
  // snapped short of meeting, jagged ends over the opening.
  const lintel = (side) => {
    const x0 = x + side * 128 * s, x1 = x + side * 18 * s;
    const topY = y - 228 * s, botY = y - 198 * s;
    const grad = ctx.createLinearGradient(0, topY, 0, botY);
    grad.addColorStop(0, '#c1915a');
    grad.addColorStop(1, '#96693a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0, topY + 6 * s);
    ctx.lineTo(x1 + side * 10 * s, topY);
    ctx.lineTo(x1, topY + 12 * s);            // jagged break
    ctx.lineTo(x1 + side * 12 * s, (topY + botY) / 2);
    ctx.lineTo(x1 + side * 2 * s, botY - 8 * s);
    ctx.lineTo(x1 + side * 14 * s, botY);
    ctx.lineTo(x0, botY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8 * s;
    ctx.stroke();
    // Carved sun-and-wave frieze along the beam.
    ctx.strokeStyle = `rgba(255,214,130,${0.55 + 0.4 * pulse})`;
    ctx.lineWidth = 2.6 * s;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const fx = x + side * (108 - i * 24) * s;
      const fy = y - 213 * s;
      ctx.beginPath();
      ctx.arc(fx, fy, 6.5 * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2 * s, 0, Math.PI * 2);
      ctx.stroke();
    }
    // A crack running in from the break.
    ctx.strokeStyle = 'rgba(66,40,18,0.7)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(x1 + side * 8 * s, topY + 4 * s);
    ctx.lineTo(x1 + side * 30 * s, topY + 14 * s);
    ctx.lineTo(x1 + side * 24 * s, botY - 6 * s);
    ctx.stroke();
  };
  lintel(-1);
  lintel(1);
  // Fallen lintel chunk resting in the sand between the pillars' feet,
  // clear of the road's centre line.
  ctx.save();
  ctx.translate(x - 158 * s, y + 50 * s);
  ctx.rotate(0.16);
  ctx.fillStyle = '#a97a45';
  ctx.beginPath();
  ctx.roundRect(-32 * s, -13 * s, 64 * s, 26 * s, 6 * s);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6 * s;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,214,130,0.75)';
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.arc(-14 * s, 0, 7 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6 * s, 7 * s);
  ctx.quadraticCurveTo(16 * s, -8 * s, 28 * s, 4 * s);
  ctx.stroke();
  ctx.restore();

  // Wind chimes and cloth banners hung from the lintel, swaying.
  const hang = (hx, len, phase, draw) => {
    const sway = Math.sin(time * 1.9 + phase) * 5 * s;
    ctx.strokeStyle = 'rgba(74,52,30,0.85)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(x + hx * s, y - 198 * s);
    ctx.quadraticCurveTo(x + hx * s + sway * 0.4, y - (198 - len * 0.55) * s,
      x + hx * s + sway, y - (198 - len) * s);
    ctx.stroke();
    draw(x + hx * s + sway, y - (198 - len) * s, sway);
  };
  const bannerColors = ['#c94f3d', '#2e8f86', '#e8a33d', '#7a5fa8'];
  [-104, -58, 58, 104].forEach((hx, i) => {
    hang(hx, 34, i * 1.6, (bx, by, sway) => {
      ctx.fillStyle = bannerColors[i];
      ctx.beginPath();
      ctx.moveTo(bx - 11 * s, by);
      ctx.lineTo(bx + 11 * s, by);
      ctx.quadraticCurveTo(bx + 10 * s + sway * 0.5, by + 30 * s, bx + sway * 0.7, by + 46 * s);
      ctx.quadraticCurveTo(bx - 10 * s + sway * 0.5, by + 30 * s, bx - 11 * s, by);
      ctx.fill();
      ctx.fillStyle = 'rgba(253,246,227,0.92)';
      ctx.beginPath();
      ctx.arc(bx + sway * 0.3, by + 15 * s, 5.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bannerColors[i];
      ctx.beginPath();
      ctx.arc(bx + sway * 0.3, by + 15 * s, 2.4 * s, 0, Math.PI * 2);
      ctx.fill();
    });
  });
  [-80, -34, 34, 80].forEach((hx, i) => {
    hang(hx, 26, 2.2 + i * 1.3, (bx, by, sway) => {
      // Bronze disc and three chime tubes that catch the light.
      ctx.fillStyle = '#8a6238';
      ctx.beginPath();
      ctx.ellipse(bx, by, 11 * s, 4 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let t = -1; t <= 1; t++) {
        const tx = bx + t * 7 * s + sway * (0.25 + Math.abs(t) * 0.12);
        const grad = ctx.createLinearGradient(tx - 2.6 * s, 0, tx + 2.6 * s, 0);
        grad.addColorStop(0, '#c9a86a');
        grad.addColorStop(0.5, '#f2dc9e');
        grad.addColorStop(1, '#a87c4c');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(tx - 2.6 * s, by + 3 * s, 5.2 * s, (20 - Math.abs(t) * 4) * s, 2.4 * s);
        ctx.fill();
      }
      ctx.fillStyle = '#c94f3d'; // paper tag below the tubes
      ctx.beginPath();
      ctx.moveTo(bx - 4.5 * s + sway * 0.5, by + 25 * s);
      ctx.lineTo(bx + 4.5 * s + sway * 0.5, by + 25 * s);
      ctx.lineTo(bx + sway * 0.8, by + 40 * s);
      ctx.closePath();
      ctx.fill();
    });
  });

  // The beacon lamp: a great bronze lantern chained in the opening,
  // its heart at the beacon's lamp height so glow and beam align.
  const sway = Math.sin(time * 1.25) * 3.5 * s;
  const lx = x + sway, ly = y - 92 * s;
  ctx.strokeStyle = '#4a3a2c';
  ctx.lineWidth = 3.4 * s;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) { // twin chains up to the broken beams
    ctx.beginPath();
    ctx.moveTo(x + side * 30 * s, y - 202 * s);
    ctx.quadraticCurveTo(x + side * 16 * s + sway * 0.5, y - 160 * s, lx, ly - 40 * s);
    ctx.stroke();
    for (let i = 1; i < 6; i++) { // chain links
      const t = i / 6;
      const cxp = x + side * 30 * s * (1 - t) + lx * t;
      const cyp = y - 202 * s + (ly - 40 * s - (y - 202 * s)) * t;
      ctx.beginPath();
      ctx.arc(cxp, cyp, 2.6 * s, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (lit) { // warm halo before the lantern body
    const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, 96 * s);
    halo.addColorStop(0, 'rgba(255,205,110,0.55)');
    halo.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lx, ly, 96 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bronze crown, ring and finial.
  ctx.strokeStyle = '#6e4f2a';
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.arc(lx, ly - 42 * s, 7 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#8a6238';
  ctx.beginPath();
  ctx.moveTo(lx - 30 * s, ly - 26 * s);
  ctx.quadraticCurveTo(lx, ly - 46 * s, lx + 30 * s, ly - 26 * s);
  ctx.quadraticCurveTo(lx, ly - 34 * s, lx - 30 * s, ly - 26 * s);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4 * s;
  ctx.stroke();
  // Glass heart: amber flame when lit, pale teal ember-glow when not.
  const glass = ctx.createRadialGradient(lx, ly, 2 * s, lx, ly, 34 * s);
  if (lit) {
    glass.addColorStop(0, '#fff6cf');
    glass.addColorStop(0.5, '#ffca6a');
    glass.addColorStop(1, '#e07f2e');
  } else {
    glass.addColorStop(0, 'rgba(196,246,232,0.95)');
    glass.addColorStop(0.55, 'rgba(110,205,190,0.75)');
    glass.addColorStop(1, 'rgba(62,130,124,0.85)');
  }
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(lx - 24 * s, ly - 26 * s);
  ctx.quadraticCurveTo(lx - 30 * s, ly + 6 * s, lx - 15 * s, ly + 28 * s);
  ctx.lineTo(lx + 15 * s, ly + 28 * s);
  ctx.quadraticCurveTo(lx + 30 * s, ly + 6 * s, lx + 24 * s, ly - 26 * s);
  ctx.closePath();
  ctx.fill();
  // Bronze cage ribs over the glass.
  ctx.strokeStyle = '#6e4f2a';
  ctx.lineWidth = 4.4 * s;
  for (const rx of [-24, -12, 0, 12, 24]) {
    ctx.beginPath();
    ctx.moveTo(lx + rx * s, ly - 26 * s);
    ctx.quadraticCurveTo(lx + rx * 1.24 * s, ly + 4 * s, lx + rx * 0.62 * s, ly + 28 * s);
    ctx.stroke();
  }
  ctx.lineWidth = 3.6 * s;
  for (const ry of [-26, -2, 28]) {
    ctx.beginPath();
    ctx.moveTo(lx - (ry === -2 ? 29 : 24) * s, ly + ry * s);
    ctx.quadraticCurveTo(lx, ly + (ry + 6) * s, lx + (ry === -2 ? 29 : 24) * s, ly + ry * s);
    ctx.stroke();
  }
  if (lit) drawFlame(ctx, lx, ly + 22 * s, s * 1.25, time);
  else { // a faint teal ember breathing inside, waiting to be lit
    ctx.save();
    ctx.shadowColor = 'rgba(64,224,196,0.95)';
    ctx.shadowBlur = 16 * s * pulse;
    ctx.fillStyle = `rgba(170,248,228,${0.65 + 0.35 * pulse})`;
    ctx.beginPath();
    ctx.ellipse(lx, ly + 8 * s, 6.5 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Bronze foot and a long tassel stirring below.
  ctx.fillStyle = '#8a6238';
  ctx.beginPath();
  ctx.moveTo(lx - 17 * s, ly + 28 * s);
  ctx.lineTo(lx + 17 * s, ly + 28 * s);
  ctx.lineTo(lx + 8 * s, ly + 40 * s);
  ctx.lineTo(lx - 8 * s, ly + 40 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2 * s;
  ctx.stroke();
  ctx.fillStyle = '#2e8f86';
  ctx.beginPath();
  ctx.moveTo(lx - 6 * s, ly + 40 * s);
  ctx.lineTo(lx + 6 * s, ly + 40 * s);
  ctx.quadraticCurveTo(lx + sway * 0.9, ly + 58 * s, lx + sway * 1.3, ly + 72 * s);
  ctx.quadraticCurveTo(lx - 3 * s, ly + 56 * s, lx - 6 * s, ly + 40 * s);
  ctx.fill();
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

// --- Snowcap Shrine: a grand vermilion gate in the snow -------------------
// Original painterly design: double-lintel torii-style gate, sacred rope
// with paper streamers, a small shrine hall behind, stone fox guardians
// with red bibs flanking the steps, stone lanterns, banners and blossom.
function drawStoneFoxStatue(ctx, x, y, s, flip) {
  // Pedestal with a snow cap.
  ctx.fillStyle = '#8d94a0';
  ctx.beginPath();
  ctx.roundRect(x - 30 * s, y - 16 * s, 60 * s, 17 * s, 4 * s);
  ctx.fill();
  ctx.fillStyle = '#f4f6f8';
  ctx.beginPath();
  ctx.ellipse(x, y - 16 * s, 30 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y - 15 * s);
  ctx.scale(flip, 1);
  const stone = '#8f99a8', shade = '#6e7887', light = '#aeb7c4';
  // Curled tail sweeping around the haunch, tip resting in front.
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(-8 * s, -34 * s);
  ctx.quadraticCurveTo(-34 * s, -30 * s, -33 * s, -8 * s);
  ctx.quadraticCurveTo(-32 * s, 2 * s, -14 * s, 1 * s);
  ctx.quadraticCurveTo(-24 * s, -12 * s, -16 * s, -24 * s);
  ctx.quadraticCurveTo(-10 * s, -30 * s, -8 * s, -34 * s);
  ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(-17 * s, -3 * s, 9 * s, 5 * s, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // Sitting body: haunches, upright chest, front legs together.
  ctx.fillStyle = stone;
  ctx.beginPath();
  ctx.moveTo(-20 * s, 0);
  ctx.quadraticCurveTo(-24 * s, -26 * s, -13 * s, -40 * s);
  ctx.quadraticCurveTo(-8 * s, -52 * s, 2 * s, -54 * s);
  ctx.quadraticCurveTo(14 * s, -52 * s, 16 * s, -38 * s);
  ctx.quadraticCurveTo(20 * s, -18 * s, 22 * s, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = light; // sunlit chest
  ctx.beginPath();
  ctx.moveTo(-4 * s, -52 * s);
  ctx.quadraticCurveTo(8 * s, -50 * s, 10 * s, -34 * s);
  ctx.quadraticCurveTo(10 * s, -14 * s, 4 * s, 0);
  ctx.lineTo(-6 * s, 0);
  ctx.quadraticCurveTo(-10 * s, -28 * s, -4 * s, -52 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,98,110,0.65)';
  ctx.lineWidth = 2 * s;
  ctx.lineCap = 'round';
  for (const lx of [-3, 8]) { // front legs and paws
    ctx.beginPath();
    ctx.moveTo(lx * s, -26 * s);
    ctx.lineTo(lx * s, -3 * s);
    ctx.stroke();
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.ellipse((lx + 2) * s, -1.5 * s, 6 * s, 3 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Red bib with a gold bell, tied at the neck.
  ctx.fillStyle = '#c23a2a';
  ctx.beginPath();
  ctx.moveTo(-9 * s, -50 * s);
  ctx.quadraticCurveTo(3 * s, -44 * s, 15 * s, -50 * s);
  ctx.quadraticCurveTo(12 * s, -32 * s, 3 * s, -24 * s);
  ctx.quadraticCurveTo(-6 * s, -32 * s, -9 * s, -50 * s);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.arc(3 * s, -27 * s, 4.2 * s, 0, Math.PI * 2);
  ctx.fill();
  // Head: pointed ears, narrow muzzle, serene closed eyes.
  ctx.fillStyle = stone;
  for (const ex of [-11, 13]) {
    ctx.beginPath();
    ctx.moveTo((ex - 6) * s, -66 * s);
    ctx.lineTo(ex * s, -88 * s);
    ctx.lineTo((ex + 7) * s, -64 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo((ex - 2.5) * s, -68 * s);
    ctx.lineTo(ex * s, -81 * s);
    ctx.lineTo((ex + 3.5) * s, -67 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = stone;
  }
  ctx.beginPath();
  ctx.ellipse(1 * s, -62 * s, 17 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath(); // muzzle
  ctx.moveTo(-6 * s, -56 * s);
  ctx.quadraticCurveTo(1 * s, -46 * s, 8 * s, -56 * s);
  ctx.quadraticCurveTo(1 * s, -60 * s, -6 * s, -56 * s);
  ctx.fill();
  ctx.fillStyle = '#5c646f';
  ctx.beginPath();
  ctx.ellipse(1 * s, -52 * s, 3.4 * s, 2.4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5c646f';
  ctx.lineWidth = 2.2 * s;
  for (const ex of [-8, 10]) { // closed, watchful eyes
    ctx.beginPath();
    ctx.moveTo((ex - 4) * s, -64 * s);
    ctx.quadraticCurveTo(ex * s, -61.5 * s, (ex + 4) * s, -64 * s);
    ctx.stroke();
  }
  // Snow settled on the head and ears.
  ctx.fillStyle = '#f7f9fa';
  ctx.beginPath();
  ctx.ellipse(0, -74 * s, 13 * s, 4.6 * s, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStoneLantern(ctx, x, y, s, lit, time, phase) {
  softShadow(ctx, x, y, 15 * s, 4.5 * s, 0.18);
  ctx.fillStyle = '#939ba6';
  ctx.beginPath();
  ctx.roundRect(x - 13 * s, y - 8 * s, 26 * s, 9 * s, 3 * s); // base
  ctx.fill();
  ctx.fillRect(x - 4.5 * s, y - 34 * s, 9 * s, 27 * s); // pillar
  ctx.beginPath();
  ctx.roundRect(x - 13 * s, y - 40 * s, 26 * s, 7 * s, 3 * s); // platform
  ctx.fill();
  // Fire box with a warm window.
  ctx.fillStyle = '#a7aeb8';
  ctx.beginPath();
  ctx.roundRect(x - 12 * s, y - 60 * s, 24 * s, 21 * s, 3 * s);
  ctx.fill();
  const flicker = 0.85 + Math.sin(time * 7 + phase) * 0.15;
  ctx.fillStyle = lit ? `rgba(255,199,106,${flicker})` : '#c8cfd6';
  ctx.beginPath();
  ctx.roundRect(x - 6.5 * s, y - 56 * s, 13 * s, 13 * s, 2 * s);
  ctx.fill();
  if (lit) {
    const grad = ctx.createRadialGradient(x, y - 50 * s, 0, x, y - 50 * s, 40 * s);
    grad.addColorStop(0, 'rgba(255,205,120,0.42)');
    grad.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y - 50 * s, 40 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Curved roof, jewel finial and snow.
  ctx.fillStyle = '#7e8794';
  ctx.beginPath();
  ctx.moveTo(x - 20 * s, y - 60 * s);
  ctx.quadraticCurveTo(x, y - 78 * s, x + 20 * s, y - 60 * s);
  ctx.quadraticCurveTo(x, y - 67 * s, x - 20 * s, y - 60 * s);
  ctx.fill();
  ctx.fillStyle = '#f4f6f8';
  ctx.beginPath();
  ctx.moveTo(x - 15 * s, y - 65 * s);
  ctx.quadraticCurveTo(x, y - 78 * s, x + 15 * s, y - 65 * s);
  ctx.quadraticCurveTo(x, y - 70 * s, x - 15 * s, y - 65 * s);
  ctx.fill();
  ctx.fillStyle = '#939ba6';
  ctx.beginPath();
  ctx.arc(x, y - 78 * s, 4.5 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawShrineBanner(ctx, x, y, s, time, phase) {
  ctx.strokeStyle = '#6e4630';
  ctx.lineWidth = 4.5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 118 * s);
  ctx.stroke();
  const wave = Math.sin(time * 2.2 + phase) * 4 * s;
  ctx.fillStyle = '#c23a2a';
  ctx.beginPath();
  ctx.moveTo(x, y - 116 * s);
  ctx.quadraticCurveTo(x + 16 * s + wave, y - 108 * s, x + 15 * s + wave, y - 78 * s);
  ctx.quadraticCurveTo(x + 14 * s + wave * 0.6, y - 52 * s, x + 8 * s, y - 40 * s);
  ctx.lineTo(x, y - 48 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f6ead2'; // white crest disc and paper star
  ctx.beginPath();
  ctx.arc(x + 8 * s + wave * 0.7, y - 96 * s, 6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.save();
  ctx.translate(x + 7 * s + wave * 0.5, y - 70 * s);
  ctx.rotate(0.6);
  ctx.fillRect(-5 * s, -1.8 * s, 10 * s, 3.6 * s);
  ctx.fillRect(-1.8 * s, -5 * s, 3.6 * s, 10 * s);
  ctx.restore();
  ctx.fillStyle = '#f4f6f8'; // snow on the pole top
  ctx.beginPath();
  ctx.ellipse(x, y - 119 * s, 6 * s, 3 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBlossomTree(ctx, x, y, s, time, phase) {
  softShadow(ctx, x, y, 30 * s, 9 * s);
  ctx.strokeStyle = '#5d4034';
  ctx.lineCap = 'round';
  ctx.lineWidth = 9 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 6 * s, y - 42 * s, x - 4 * s, y - 78 * s);
  ctx.stroke();
  ctx.lineWidth = 5 * s;
  for (const [bx, by] of [[-38, -104], [34, -110], [2, -128]]) {
    ctx.beginPath();
    ctx.moveTo(x - 4 * s, y - 74 * s);
    ctx.quadraticCurveTo(x + bx * 0.5 * s, y + (by + 26) * s, x + bx * s, y + by * s);
    ctx.stroke();
  }
  const sway = Math.sin(time * 0.8 + phase) * 2.5 * s;
  const blobs = [[0, -128, 34], [-40, -106, 25], [38, -112, 27], [-16, -146, 24], [20, -142, 22]];
  const pinks = ['#f3b8c8', '#eda4bc', '#f7cdd9', '#e995b1'];
  blobs.forEach(([bx, by, r], i) => {
    ctx.fillStyle = pinks[i % pinks.length];
    ctx.beginPath();
    ctx.arc(x + bx * s + sway, y + by * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(255,250,252,0.85)'; // snow dusting on the blossom
  for (const [bx, by, r] of [[-14, -150, 16], [24, -140, 13], [-42, -120, 11]]) {
    ctx.beginPath();
    ctx.ellipse(x + bx * s + sway, y + by * s, r * s, r * 0.42 * s, -0.15, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSnowShrine(ctx, x, y, s, time, lit, lightLevel = 0) {
  // Footprints in the snow along the pilgrim path, arriving at the steps.
  ctx.fillStyle = 'rgba(140,165,190,0.5)';
  for (let i = 0; i < 9; i++) {
    const fy = y + (66 + i * 15) * s;
    const fx = x + ((i % 2 ? 11 : -11) + Math.sin(i * 1.7) * 5) * s;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 5.5 * s, 8.5 * s, (i % 2 ? 0.25 : -0.25), 0, Math.PI * 2);
    ctx.fill();
  }
  softShadow(ctx, x, y + 26 * s, 128 * s, 30 * s, 0.20);
  // Blossom trees behind the gate, framing it in pink and snow.
  drawBlossomTree(ctx, x - 142 * s, y - 6 * s, s * 0.95, time, 1.3);
  drawBlossomTree(ctx, x + 146 * s, y - 2 * s, s * 0.88, time, 4.1);

  // Raised stone platform with a snow sheet.
  ctx.fillStyle = '#8d94a0';
  ctx.beginPath();
  ctx.ellipse(x, y + 8 * s, 126 * s, 32 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eef2f4';
  ctx.beginPath();
  ctx.ellipse(x, y + 1 * s, 116 * s, 27 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190,205,220,0.55)'; // sparkle shadows in the snow
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, r = 34 + (i % 5) * 17;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * s, y + (Math.sin(a) * r * 0.22) * s,
      6 * s, 2.2 * s, a, 0, Math.PI * 2);
    ctx.fill();
  }

  // The shrine hall behind the gate: cream walls, vermilion posts,
  // a wide dark tiled roof carrying snow.
  ctx.fillStyle = '#f0e3c8';
  ctx.fillRect(x - 58 * s, y - 92 * s, 116 * s, 84 * s);
  ctx.fillStyle = 'rgba(190,150,100,0.35)';
  ctx.fillRect(x + 22 * s, y - 92 * s, 36 * s, 84 * s);
  for (const dx of [-58, -20, 20, 50]) {
    ctx.fillStyle = '#b8432f';
    ctx.fillRect(x + dx * s, y - 92 * s, 8 * s, 84 * s);
  }
  ctx.fillStyle = lit ? '#ffd977' : '#7d8b96'; // hall windows
  for (const dx of [-44, 30]) ctx.fillRect(x + dx * s, y - 74 * s, 20 * s, 30 * s);
  ctx.strokeStyle = '#6e4630';
  ctx.lineWidth = 2.4 * s;
  for (const dx of [-44, 30]) ctx.strokeRect(x + dx * s, y - 74 * s, 20 * s, 30 * s);
  ctx.fillStyle = '#4a3a34'; // dark inner doorway
  ctx.fillRect(x - 13 * s, y - 66 * s, 26 * s, 58 * s);
  ctx.fillStyle = '#37424e'; // sweeping roof
  ctx.beginPath();
  ctx.moveTo(x - 92 * s, y - 88 * s);
  ctx.quadraticCurveTo(x - 40 * s, y - 116 * s, x, y - 118 * s);
  ctx.quadraticCurveTo(x + 40 * s, y - 116 * s, x + 92 * s, y - 88 * s);
  ctx.quadraticCurveTo(x + 92 * s, y - 78 * s, x + 78 * s, y - 80 * s);
  ctx.quadraticCurveTo(x, y - 98 * s, x - 78 * s, y - 80 * s);
  ctx.quadraticCurveTo(x - 92 * s, y - 78 * s, x - 92 * s, y - 88 * s);
  ctx.fill();
  ctx.fillStyle = '#f7f9fa'; // snow along the ridge
  ctx.beginPath();
  ctx.moveTo(x - 70 * s, y - 102 * s);
  ctx.quadraticCurveTo(x, y - 122 * s, x + 70 * s, y - 102 * s);
  ctx.quadraticCurveTo(x, y - 110 * s, x - 70 * s, y - 102 * s);
  ctx.fill();
  ctx.fillStyle = '#c23a2a'; // ridge finials
  for (const dx of [-64, 64]) {
    ctx.beginPath();
    ctx.arc(x + dx * s, y - 104 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // The grand gate: twin tapered vermilion pillars on stone bases.
  for (const dx of [-74, 74]) {
    ctx.fillStyle = '#8d94a0';
    ctx.beginPath();
    ctx.roundRect(x + dx * s - 17 * s, y - 14 * s, 34 * s, 16 * s, 4 * s);
    ctx.fill();
    ctx.fillStyle = '#f4f6f8';
    ctx.beginPath();
    ctx.ellipse(x + dx * s, y - 14 * s, 17 * s, 4.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createLinearGradient(x + (dx - 11) * s, 0, x + (dx + 11) * s, 0);
    grad.addColorStop(0, '#d2543a');
    grad.addColorStop(0.45, '#c23a2a');
    grad.addColorStop(1, '#93301f');
    ctx.fillStyle = grad;
    ctx.beginPath(); // slight inward taper as it rises
    ctx.moveTo(x + (dx - 11) * s, y - 8 * s);
    ctx.lineTo(x + (dx - 8.5) * s, y - 168 * s);
    ctx.lineTo(x + (dx + 8.5) * s, y - 168 * s);
    ctx.lineTo(x + (dx + 11) * s, y - 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#37424e'; // dark collar rings
    ctx.fillRect(x + (dx - 10.5) * s, y - 34 * s, 21 * s, 6 * s);
    ctx.fillRect(x + (dx - 9.5) * s, y - 150 * s, 19 * s, 6 * s);
  }
  // Tie beam (nuki) passing through both pillars.
  ctx.fillStyle = '#a83624';
  ctx.beginPath();
  ctx.roundRect(x - 96 * s, y - 122 * s, 192 * s, 13 * s, 4 * s);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,220,190,0.30)';
  ctx.fillRect(x - 96 * s, y - 122 * s, 192 * s, 4 * s);
  // Upper beam (shimaki) and the great curved top lintel (kasagi).
  ctx.fillStyle = '#b8432f';
  ctx.beginPath();
  ctx.roundRect(x - 104 * s, y - 162 * s, 208 * s, 15 * s, 5 * s);
  ctx.fill();
  ctx.fillStyle = '#8c2f1e'; // center plaque post between the lintels
  ctx.fillRect(x - 7 * s, y - 162 * s, 14 * s, 40 * s);
  ctx.fillStyle = '#37424e';
  ctx.beginPath();
  ctx.roundRect(x - 13 * s, y - 152 * s, 26 * s, 30 * s, 4 * s);
  ctx.fill();
  ctx.fillStyle = '#f2c14e'; // gold paper-star crest on the plaque
  ctx.save();
  ctx.translate(x, y - 137 * s);
  ctx.rotate(time * 0.15);
  ctx.fillRect(-8 * s, -2.6 * s, 16 * s, 5.2 * s);
  ctx.fillRect(-2.6 * s, -8 * s, 5.2 * s, 16 * s);
  ctx.restore();
  const kasagi = ctx.createLinearGradient(0, y - 196 * s, 0, y - 162 * s);
  kasagi.addColorStop(0, '#d2543a');
  kasagi.addColorStop(1, '#a83624');
  ctx.fillStyle = kasagi;
  ctx.beginPath(); // long lintel, ends sweeping up
  ctx.moveTo(x - 126 * s, y - 176 * s);
  ctx.quadraticCurveTo(x - 60 * s, y - 188 * s, x, y - 189 * s);
  ctx.quadraticCurveTo(x + 60 * s, y - 188 * s, x + 126 * s, y - 176 * s);
  ctx.quadraticCurveTo(x + 128 * s, y - 164 * s, x + 112 * s, y - 162 * s);
  ctx.quadraticCurveTo(x, y - 172 * s, x - 112 * s, y - 162 * s);
  ctx.quadraticCurveTo(x - 128 * s, y - 164 * s, x - 126 * s, y - 176 * s);
  ctx.fill();
  ctx.fillStyle = '#2e3944'; // dark cap along the very top
  ctx.beginPath();
  ctx.moveTo(x - 126 * s, y - 176 * s);
  ctx.quadraticCurveTo(x, y - 196 * s, x + 126 * s, y - 176 * s);
  ctx.quadraticCurveTo(x, y - 186 * s, x - 126 * s, y - 176 * s);
  ctx.fill();
  ctx.fillStyle = '#f7f9fa'; // snow resting on the lintel
  ctx.beginPath();
  ctx.moveTo(x - 88 * s, y - 184 * s);
  ctx.quadraticCurveTo(x, y - 197 * s, x + 88 * s, y - 184 * s);
  ctx.quadraticCurveTo(x, y - 189 * s, x - 88 * s, y - 184 * s);
  ctx.fill();

  // Sacred rope (shimenawa) sagging between the pillars, with tassels
  // and white paper streamers (shide) stirring in the wind.
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 9 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 72 * s, y - 142 * s);
  ctx.quadraticCurveTo(x, y - 118 * s, x + 72 * s, y - 142 * s);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(140,105,55,0.7)';
  ctx.lineWidth = 2.4 * s;
  for (let i = 0; i < 9; i++) { // rope twist marks
    const t = (i + 0.5) / 9;
    const rx = x + (-72 + t * 144) * s;
    const ry = y + (-142 + Math.sin(t * Math.PI) * 17) * s;
    ctx.beginPath();
    ctx.moveTo(rx - 3 * s, ry - 4 * s);
    ctx.lineTo(rx + 3 * s, ry + 4 * s);
    ctx.stroke();
  }
  for (const tx of [-46, 0, 46]) { // straw tassels
    const ty = y + (-142 + Math.sin((tx + 72) / 144 * Math.PI) * 17) * s;
    ctx.fillStyle = '#d9bc7f';
    ctx.beginPath();
    ctx.moveTo(x + (tx - 6) * s, ty + 2 * s);
    ctx.lineTo(x + (tx + 6) * s, ty + 2 * s);
    ctx.lineTo(x + tx * s, ty + 26 * s);
    ctx.closePath();
    ctx.fill();
  }
  for (const [px, phase] of [[-62, 0], [-24, 2.1], [24, 4.2], [62, 1.2]]) {
    const py = y + (-142 + Math.sin((px + 72) / 144 * Math.PI) * 17) * s;
    const sway = Math.sin(time * 2.4 + phase) * 3.5 * s;
    ctx.fillStyle = '#fdfaf0';
    ctx.beginPath(); // zigzag paper streamer
    ctx.moveTo(x + px * s - 5 * s, py + 4 * s);
    ctx.lineTo(x + px * s + 5 * s, py + 4 * s);
    ctx.lineTo(x + px * s + sway, py + 14 * s);
    ctx.lineTo(x + px * s + 6 * s + sway, py + 16 * s);
    ctx.lineTo(x + px * s + sway * 1.4, py + 28 * s);
    ctx.lineTo(x + px * s - 6 * s + sway, py + 16 * s);
    ctx.lineTo(x + px * s + sway, py + 14 * s);
    ctx.closePath();
    ctx.fill();
  }

  // The beacon lantern hanging at the heart of the gate, bigger now.
  const sway = Math.sin(time * 1.3) * 2.5 * s;
  ctx.strokeStyle = '#4a3a2c';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(x, y - 120 * s);
  ctx.lineTo(x + sway, y - 104 * s);
  ctx.stroke();
  const lx = x + sway, ly = y - 80 * s;
  ctx.fillStyle = '#37424e'; // lantern cap
  ctx.beginPath();
  ctx.moveTo(lx - 24 * s, ly - 22 * s);
  ctx.quadraticCurveTo(lx, ly - 36 * s, lx + 24 * s, ly - 22 * s);
  ctx.quadraticCurveTo(lx, ly - 28 * s, lx - 24 * s, ly - 22 * s);
  ctx.fill();
  ctx.fillStyle = '#f7f9fa';
  ctx.beginPath();
  ctx.ellipse(lx, ly - 30 * s, 13 * s, 3.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const lampGrad = ctx.createRadialGradient(lx, ly, 2 * s, lx, ly, 30 * s);
  if (lit) {
    lampGrad.addColorStop(0, '#fff3c4');
    lampGrad.addColorStop(0.55, '#ffca6a');
    lampGrad.addColorStop(1, '#e8913c');
  } else {
    lampGrad.addColorStop(0, '#d8e2e6');
    lampGrad.addColorStop(1, '#93a5ad');
  }
  ctx.fillStyle = lampGrad;
  ctx.beginPath();
  ctx.roundRect(lx - 20 * s, ly - 22 * s, 40 * s, 44 * s, 8 * s);
  ctx.fill();
  ctx.strokeStyle = '#5d4630';
  ctx.lineWidth = 3.4 * s;
  ctx.stroke();
  ctx.lineWidth = 2 * s; // lattice bars
  for (const bx of [-10, 0, 10]) {
    ctx.beginPath();
    ctx.moveTo(lx + bx * s, ly - 22 * s);
    ctx.lineTo(lx + bx * s, ly + 22 * s);
    ctx.stroke();
  }
  if (lit) drawFlame(ctx, lx, ly + 14 * s, s * 1.05, time);
  ctx.fillStyle = '#c23a2a'; // red tassel under the lantern
  ctx.beginPath();
  ctx.moveTo(lx - 6 * s, ly + 24 * s);
  ctx.lineTo(lx + 6 * s, ly + 24 * s);
  ctx.lineTo(lx + sway * 0.6, ly + 42 * s);
  ctx.closePath();
  ctx.fill();

  // Stone steps descending south from the platform.
  for (let i = 0; i < 4; i++) {
    const w = (58 + i * 11) * s, top = y + (16 + i * 13) * s;
    ctx.fillStyle = ['#9aa2ad', '#8d94a0', '#a7aeb8', '#939ba6'][i];
    ctx.beginPath();
    ctx.roundRect(x - w / 2, top, w, 13 * s, 3 * s);
    ctx.fill();
    ctx.fillStyle = 'rgba(247,249,250,0.9)'; // snow on each tread edge
    ctx.fillRect(x - w / 2 + 3 * s, top + 1.5 * s, w - 6 * s, 3 * s);
  }

  // Stone fox guardians flanking the steps, red banners behind them,
  // and stone lanterns lighting the path at dusk.
  drawShrineBanner(ctx, x - 112 * s, y + 34 * s, s, time, 0.7);
  drawShrineBanner(ctx, x + 104 * s, y + 34 * s, s, time, 3.4);
  drawStoneFoxStatue(ctx, x - 84 * s, y + 52 * s, s, 1);
  drawStoneFoxStatue(ctx, x + 84 * s, y + 52 * s, s, -1);
  drawStoneLantern(ctx, x - 56 * s, y + 92 * s, s * 0.92, lit || lightLevel > 0.15, time, 1.1);
  drawStoneLantern(ctx, x + 56 * s, y + 92 * s, s * 0.92, lit || lightLevel > 0.15, time, 3.9);
  drawStoneLantern(ctx, x - 118 * s, y + 66 * s, s * 0.78, lit || lightLevel > 0.15, time, 5.2);
  drawStoneLantern(ctx, x + 118 * s, y + 66 * s, s * 0.78, lit || lightLevel > 0.15, time, 2.6);

  // Falling blossom petals and snow sparkles drifting through the gate.
  for (let i = 0; i < 26; i++) {
    const fall = (time * (9 + (i % 5) * 2.4) + i * 47) % 230;
    const px = x + (Math.sin(i * 12.9898) * 150
      + Math.sin(time * 1.1 + i * 2.3) * 16) * s;
    const py = y + (-196 + fall) * s;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(time * (1 + (i % 3) * 0.5) + i);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.9)' : 'rgba(247,196,212,0.88)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.6 * s, 2.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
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
