// render.js — camera and the world pass: terrain, water, route, every
// standing thing depth-sorted, weather light, birds and drifting motes.

import { WORLD, BEACONS, HOUSES, clamp, lerp, makeSeededRandom } from './world-data.js';
import { heightAt, WATER_LEVEL, TERRAIN_SCALE } from './terrain.js';
import {
  drawSceneryItem, drawHouse, drawHarborCrane, drawBoat, drawBeacon,
  drawLighthouseBeam, drawBeaconBeam, beaconLampHeight, drawSignpost, drawLampPost,
} from './landmarks.js';
import { drawCourier, drawCritter, drawFoxCompanion } from './player.js';
import { drawSailCart, drawCartDust } from './vehicle.js';

export function createCamera(viewW, viewH) {
  return { x: 1780, y: 2310, zoom: 0.92, viewW, viewH, shake: 0 };
}

// Camera eases after the courier, looking a little way ahead of travel
// and toward the mouse, so landmarks pull the eye forward.
export function updateCamera(camera, state, dt) {
  const focus = state.cameraFocus ?? state.courier;
  const lookX = clamp((state.input.mouseX - camera.viewW / 2) * 0.16, -120, 120);
  const lookY = clamp((state.input.mouseY - camera.viewH / 2) * 0.16, -80, 80);
  const speedLead = state.courier.inCart ? 0.34 : 0.16;
  const targetX = focus.x + (state.courier.vx ?? 0) * speedLead + lookX;
  const targetY = focus.y + (state.courier.vy ?? 0) * speedLead + lookY - 30;
  const ease = Math.min(1, dt * 3.4);
  camera.x += (targetX - camera.x) * ease;
  camera.y += (targetY - camera.y) * ease;
  const targetZoom = state.courier.inCart && Math.abs(state.courier.inCart.speed) > 380
    ? 0.78 : 0.92;
  camera.zoom += ((state.zoomOverride ?? targetZoom) - camera.zoom) * Math.min(1, dt * 2.2);
  camera.shake = Math.max(0, camera.shake - dt * 2.4);
}

export function worldToScreen(camera, x, y) {
  return {
    x: (x - camera.x) * camera.zoom + camera.viewW / 2,
    y: (y - camera.y) * camera.zoom + camera.viewH / 2,
  };
}

function isOnScreen(camera, x, y, margin = 190) {
  const p = worldToScreen(camera, x, y);
  return p.x > -margin && p.x < camera.viewW + margin
    && p.y > -margin && p.y < camera.viewH + margin;
}

// Sparkle points on the water and foam rings near the shore.
const WATER_SPARKLES = (() => {
  const rand = makeSeededRandom(11235);
  const points = [];
  let guard = 0;
  while (points.length < 420 && guard++ < 9000) {
    const x = rand() * WORLD.width, y = rand() * WORLD.height;
    if (heightAt(x, y) < WATER_LEVEL - 0.01) {
      points.push({ x, y, phase: rand() * Math.PI * 2, size: 0.6 + rand() });
    }
  }
  return points;
})();

const SIGNPOSTS = [
  { x: 1960, y: 2160, label: 'Windmill →' },
  { x: 2620, y: 1710, label: 'Dunes →' },
  { x: 2060, y: 1500, label: 'Shrine ↑' },
  { x: 1500, y: 2320, label: '← Lighthouse' },
  { x: 3480, y: 1080, label: 'Stormperch ↑' },
];

const LAMP_POSTS = [
  [1600, 2360], [1760, 2330], [1900, 2400], [2180, 2020], [2320, 1900], [1240, 2280],
];

export function drawWorld(ctx, state) {
  const { camera } = state;
  const shakeX = camera.shake ? (Math.random() - 0.5) * camera.shake * 9 : 0;
  const shakeY = camera.shake ? (Math.random() - 0.5) * camera.shake * 9 : 0;

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Terrain slice from the pre-painted island.
  const terrainScale = TERRAIN_SCALE;
  const srcX = (camera.x - camera.viewW / 2 / camera.zoom) * terrainScale;
  const srcY = (camera.y - camera.viewH / 2 / camera.zoom) * terrainScale;
  const srcW = (camera.viewW / camera.zoom) * terrainScale;
  const srcH = (camera.viewH / camera.zoom) * terrainScale;
  ctx.fillStyle = '#1d4e63';
  ctx.fillRect(-12, -12, camera.viewW + 24, camera.viewH + 24);
  ctx.drawImage(state.terrainCanvas, srcX, srcY, srcW, srcH,
    0, 0, camera.viewW, camera.viewH);

  drawWaterLife(ctx, state);
  drawHarborPier(ctx, state);
  drawQuestRoute(ctx, state);
  drawWaypoint(ctx, state);
  drawWindShards(ctx, state);

  // Everything that stands, sorted by its feet so depth reads correctly.
  const drawables = [];
  for (const item of state.scenery) {
    if (isOnScreen(camera, item.x, item.y)) {
      drawables.push({ y: item.y, draw: () => {
        const p = worldToScreen(camera, item.x, item.y);
        drawSceneryItem(ctx, item, p.x, p.y, camera.zoom, state.time);
      } });
    }
  }
  HOUSES.forEach(([hx, hy, hue], i) => {
    if (!isOnScreen(camera, hx, hy, 240)) return;
    drawables.push({ y: hy + 6, draw: () => {
      const p = worldToScreen(camera, hx, hy);
      drawHouse(ctx, p.x, p.y, camera.zoom * (0.92 + (i % 3) * 0.09), hue,
        state.time + i, i, state.light.lightLevel);
    } });
  });
  for (const beacon of BEACONS) {
    if (!isOnScreen(camera, beacon.x, beacon.y, 320)) continue;
    drawables.push({ y: beacon.y + 8, draw: () => {
      const p = worldToScreen(camera, beacon.x, beacon.y);
      drawBeacon(ctx, beacon, p.x, p.y, camera.zoom, state.time,
        state.quest.lit.has(beacon.id), state.light.lightLevel);
      drawBeaconNamePlate(ctx, state, beacon, p);
    } });
  }
  for (const boat of state.boats) {
    if (!isOnScreen(camera, boat.x, boat.y, 240)) continue;
    drawables.push({ y: boat.y, draw: () => {
      const p = worldToScreen(camera, boat.x, boat.y);
      drawBoat(ctx, p.x, p.y, camera.zoom * boat.s, state.time, boat.v);
    } });
  }
  for (const crane of [{ x: 1580, y: 2500, flip: 1 }, { x: 1820, y: 2510, flip: -1 }]) {
    if (!isOnScreen(camera, crane.x, crane.y, 260)) continue;
    drawables.push({ y: crane.y, draw: () => {
      const p = worldToScreen(camera, crane.x, crane.y);
      drawHarborCrane(ctx, p.x, p.y, camera.zoom, crane.flip);
    } });
  }
  for (const sign of SIGNPOSTS) {
    if (!isOnScreen(camera, sign.x, sign.y)) continue;
    drawables.push({ y: sign.y, draw: () => {
      const p = worldToScreen(camera, sign.x, sign.y);
      drawSignpost(ctx, p.x, p.y, camera.zoom, sign.label);
    } });
  }
  for (const [lx, ly] of LAMP_POSTS) {
    if (!isOnScreen(camera, lx, ly)) continue;
    drawables.push({ y: ly, draw: () => {
      const p = worldToScreen(camera, lx, ly);
      drawLampPost(ctx, p.x, p.y, camera.zoom, state.light.lightLevel > 0.18, state.time);
    } });
  }
  for (const critter of state.critters) {
    if (!isOnScreen(camera, critter.x, critter.y)) continue;
    drawables.push({ y: critter.y, draw: () => {
      const p = worldToScreen(camera, critter.x, critter.y);
      drawCritter(ctx, critter, p.x, p.y, camera.zoom, state.time);
    } });
  }
  for (const cart of state.carts) {
    if (!isOnScreen(camera, cart.x, cart.y, 300)) continue;
    drawables.push({ y: cart.y + 10, draw: () => {
      const p = worldToScreen(camera, cart.x, cart.y);
      drawCartDust(ctx, cart, camera, camera.zoom);
      drawSailCart(ctx, cart, p.x, p.y, camera.zoom, state.time,
        state.courier.inCart === cart);
      if (!cart.occupied && state.nearbyCart === cart) {
        drawFloatingLabel(ctx, p.x, p.y - 128 * camera.zoom, 'sail-cart', camera.zoom);
      }
    } });
  }
  if (!state.courier.inCart) {
    drawables.push({ y: state.courier.y + 12, draw: () => {
      const p = worldToScreen(camera, state.courier.x, state.courier.y);
      drawCourier(ctx, state.courier, p.x, p.y, camera.zoom, state.time,
        state.light.lightLevel);
    } });
    // The fox companion at heel (in the cart she is drawn on deck).
    if (state.fox && isOnScreen(camera, state.fox.x, state.fox.y)) {
      drawables.push({ y: state.fox.y + 11, draw: () => {
        const p = worldToScreen(camera, state.fox.x, state.fox.y);
        drawFoxCompanion(ctx, state.fox, p.x, p.y, camera.zoom, state.time);
      } });
    }
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  drawRoutePill(ctx, state);

  // Lit beacons throw beams at dusk, sweeping over the standing things.
  for (const beacon of BEACONS) {
    if (!state.quest.lit.has(beacon.id)) continue;
    if (!isOnScreen(camera, beacon.x, beacon.y, 760)) continue;
    const p = worldToScreen(camera, beacon.x, beacon.y);
    if (beacon.kind === 'lighthouse') {
      drawLighthouseBeam(ctx, p.x, p.y, camera.zoom, state.time,
        true, state.light.lightLevel);
    } else {
      drawBeaconBeam(ctx, p.x, p.y, camera.zoom, state.time,
        state.light.lightLevel, beacon.kind);
    }
  }


  drawParticles(ctx, state);
  drawBirdFlock(ctx, state);
  drawSeagulls(ctx, state);
  drawCloudShadows(ctx, state);
  ctx.restore();

  drawDaylightGrade(ctx, state);
  drawFireflies(ctx, state);
}


// The route pill rides above the scenery so trees never eat the words.
function drawRoutePill(ctx, state) {
  if (!state.target || state.quest.won || state.mode === 'title') return;
  const { camera } = state;
  const from = worldToScreen(camera, state.courier.x, state.courier.y);
  const to = worldToScreen(camera, state.target.beacon.x, state.target.beacon.y);
  const span = Math.hypot(to.x - from.x, to.y - from.y);
  if (span > 240) {
    ctx.font = '700 14px Georgia, serif';
    const label = '2 routes — direct · scenic';
    const w = ctx.measureText(label).width + 26;
    const px = from.x + 92 * camera.zoom, py = from.y + 88 * camera.zoom;
    ctx.fillStyle = 'rgba(26,40,48,0.78)';
    ctx.beginPath();
    ctx.roundRect(px, py - 15, w, 29, 14.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110,224,214,0.75)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#d8f6f1';
    ctx.textAlign = 'left';
    ctx.fillText(label, px + 13, py + 5);
  }
}

// Name plate floating over a beacon when the courier is near or it is the target.
function drawBeaconNamePlate(ctx, state, beacon, p) {
  const near = Math.hypot(beacon.x - state.courier.x, beacon.y - state.courier.y) < 620;
  const isTarget = state.target && state.target.beacon.id === beacon.id;
  if (!near && !isTarget) return;
  const label = beacon.name + (state.quest.lit.has(beacon.id) ? ' · lit' : '');
  ctx.font = '700 18px Georgia, serif';
  const w = ctx.measureText(label).width + 30;
  // The shrine gate towers over its lantern, so its plate rides higher.
  const plateLift = beacon.kind === 'shrine' ? 178 : beacon.kind === 'arch' ? 195 : 44;
  const y = p.y - (beaconLampHeight(beacon.kind) + plateLift) * state.camera.zoom;
  ctx.fillStyle = 'rgba(26,40,48,0.78)';
  ctx.beginPath();
  ctx.roundRect(p.x - w / 2, y - 17, w, 30, 15);
  ctx.fill();
  ctx.strokeStyle = isTarget ? 'rgba(255,217,119,0.95)' : 'rgba(246,232,200,0.4)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#f6e8c8';
  ctx.textAlign = 'center';
  ctx.fillText(label, p.x, y + 4);
}

function drawFloatingLabel(ctx, x, y, label, zoom) {
  ctx.font = 'italic 600 15px Georgia, serif';
  const w = ctx.measureText(label).width + 24;
  ctx.fillStyle = 'rgba(26,40,48,0.72)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 14, w, 26, 13);
  ctx.fill();
  ctx.fillStyle = '#f6e8c8';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + 4);
}

function drawWaterLife(ctx, state) {
  const { camera } = state;
  ctx.lineCap = 'round';
  for (const sparkle of WATER_SPARKLES) {
    if (!isOnScreen(camera, sparkle.x, sparkle.y, 60)) continue;
    const p = worldToScreen(camera, sparkle.x, sparkle.y);
    const twinkle = 0.5 + 0.5 * Math.sin(state.time * 2.2 + sparkle.phase);
    const len = (9 + sparkle.size * 11) * camera.zoom;
    ctx.strokeStyle = `rgba(220,245,245,${0.16 + twinkle * 0.34})`;
    ctx.lineWidth = 2.2 * camera.zoom;
    ctx.beginPath();
    ctx.moveTo(p.x - len / 2, p.y);
    ctx.quadraticCurveTo(p.x, p.y - 3 * camera.zoom, p.x + len / 2, p.y);
    ctx.stroke();
  }
}

// Timber pier, crates and barrels at Lanternwick Harbor.
function drawHarborPier(ctx, state) {
  const { camera } = state;
  if (!isOnScreen(camera, 1680, 2580, 420)) return;
  const top = worldToScreen(camera, 1646, 2500);
  const bottom = worldToScreen(camera, 1714, 2700);
  ctx.fillStyle = 'rgba(20,50,60,0.35)';
  ctx.fillRect(top.x + 8 * camera.zoom, top.y, bottom.x - top.x, bottom.y - top.y);
  ctx.fillStyle = '#9a7448';
  ctx.fillRect(top.x, top.y, bottom.x - top.x, bottom.y - top.y);
  ctx.strokeStyle = 'rgba(90,62,34,0.65)';
  ctx.lineWidth = 2 * camera.zoom;
  for (let y = 2512; y < 2700; y += 26) {
    const p = worldToScreen(camera, 1646, y);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(bottom.x, p.y);
    ctx.stroke();
  }
  for (const [cx, cy] of [[1620, 2530], [1660, 2560], [1750, 2540], [1790, 2480]]) {
    const p = worldToScreen(camera, cx, cy);
    const s = camera.zoom;
    ctx.fillStyle = '#b07a3f';
    ctx.fillRect(p.x - 15 * s, p.y - 24 * s, 30 * s, 24 * s);
    ctx.strokeStyle = 'rgba(90,58,28,0.8)';
    ctx.lineWidth = 2.4 * s;
    ctx.strokeRect(p.x - 15 * s, p.y - 24 * s, 30 * s, 24 * s);
    ctx.beginPath();
    ctx.moveTo(p.x - 15 * s, p.y - 24 * s);
    ctx.lineTo(p.x + 15 * s, p.y);
    ctx.moveTo(p.x + 15 * s, p.y - 24 * s);
    ctx.lineTo(p.x - 15 * s, p.y);
    ctx.stroke();
  }
  for (const [bx, by] of [[1560, 2520], [1596, 2544], [1860, 2500]]) {
    const p = worldToScreen(camera, bx, by);
    const s = camera.zoom;
    ctx.fillStyle = '#8a5f30';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 12 * s, 14 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,44,20,0.8)';
    ctx.lineWidth = 2.4 * s;
    for (const off of [-20, -12, -4]) {
      ctx.beginPath();
      ctx.moveTo(p.x - 13 * s, p.y + off * s);
      ctx.lineTo(p.x + 13 * s, p.y + off * s);
      ctx.stroke();
    }
  }
}

// Two charted ways to every beacon: the golden direct route and a
// teal scenic route bowing the other way, forking from the courier.
// Choosing between them — speed or shards and sights — is the game.
function drawQuestRoute(ctx, state) {
  if (!state.target || state.quest.won || state.mode === 'title') return;
  const { camera } = state;
  const from = worldToScreen(camera, state.courier.x, state.courier.y);
  const to = worldToScreen(camera, state.target.beacon.x, state.target.beacon.y);
  const span = Math.hypot(to.x - from.x, to.y - from.y);
  const midX = (from.x + to.x) / 2;
  const midY = Math.min(from.y, to.y) - 60 * camera.zoom - span * 0.06;
  // Scenic route first, under the direct one: teal dashes bowing low.
  const scenicMidY = Math.max(from.y, to.y) + 54 * camera.zoom + span * 0.05;
  ctx.lineCap = 'round';
  ctx.setLineDash([13 * camera.zoom, 10 * camera.zoom]);
  ctx.lineDashOffset = state.time * 34 * camera.zoom;
  ctx.strokeStyle = 'rgba(14,58,60,0.5)';
  ctx.lineWidth = 8.5 * camera.zoom;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y - 6 * camera.zoom);
  ctx.quadraticCurveTo(midX, scenicMidY, to.x, to.y - 10 * camera.zoom);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(110,224,214,0.95)';
  ctx.lineWidth = 5 * camera.zoom;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y - 6 * camera.zoom);
  ctx.quadraticCurveTo(midX, scenicMidY, to.x, to.y - 10 * camera.zoom);
  ctx.stroke();
  ctx.setLineDash([]);
  // Fork diamonds where the two ways part, and a small route pill.
  for (const [fx, fy, color] of [
    [from.x + (midX - from.x) * 0.16, from.y + (midY - from.y) * 0.30, '#ffd977'],
    [from.x + (midX - from.x) * 0.16, from.y + (scenicMidY - from.y) * 0.30, '#6ee0d6'],
  ]) {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = color;
    const r = 7.5 * camera.zoom;
    ctx.fillRect(-r / 1.4, -r / 1.4, r * 1.43, r * 1.43);
    ctx.strokeStyle = 'rgba(26,40,48,0.7)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-r / 1.4, -r / 1.4, r * 1.43, r * 1.43);
    ctx.restore();
  }
  // A dark underlay first, so the golden dashes read on pale road and
  // bright grass alike, even shrunk to thumbnail size.
  ctx.lineCap = 'round';
  ctx.setLineDash([16 * camera.zoom, 11 * camera.zoom]);
  ctx.lineDashOffset = -state.time * 46 * camera.zoom;
  ctx.strokeStyle = 'rgba(80,48,14,0.55)';
  ctx.lineWidth = 10 * camera.zoom;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y - 6 * camera.zoom);
  ctx.quadraticCurveTo(midX, midY, to.x, to.y - 10 * camera.zoom);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,224,130,0.98)';
  ctx.lineWidth = 6 * camera.zoom;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y - 6 * camera.zoom);
  ctx.quadraticCurveTo(midX, midY, to.x, to.y - 10 * camera.zoom);
  ctx.stroke();
  ctx.setLineDash([]);
  // Pulsing ring at the destination.
  const pulse = (state.time * 0.8) % 1;
  ctx.strokeStyle = `rgba(255,217,119,${0.85 * (1 - pulse)})`;
  ctx.lineWidth = 3.4 * camera.zoom;
  ctx.beginPath();
  ctx.ellipse(to.x, to.y, (26 + pulse * 46) * camera.zoom,
    (10 + pulse * 17) * camera.zoom, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawWaypoint(ctx, state) {
  if (!state.waypoint) return;
  const p = worldToScreen(state.camera, state.waypoint.x, state.waypoint.y);
  const bob = Math.sin(state.time * 3.4) * 5;
  ctx.strokeStyle = 'rgba(174,230,224,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, 20, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#aee6e0';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 34 + bob);
  ctx.lineTo(p.x - 10, p.y - 52 + bob);
  ctx.lineTo(p.x + 10, p.y - 52 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(p.x, p.y - 56 + bob, 9, 0, Math.PI * 2);
  ctx.fill();
}

function drawWindShards(ctx, state) {
  for (const shard of state.shards) {
    if (shard.taken || !isOnScreen(state.camera, shard.x, shard.y, 90)) continue;
    const p = worldToScreen(state.camera, shard.x, shard.y);
    const bob = Math.sin(state.time * 2.6 + shard.phase) * 6;
    const s = state.camera.zoom;
    const grad = ctx.createRadialGradient(p.x, p.y - 22 * s + bob, 0,
      p.x, p.y - 22 * s + bob, 34 * s);
    grad.addColorStop(0, 'rgba(174,230,224,0.55)');
    grad.addColorStop(1, 'rgba(174,230,224,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 22 * s + bob, 34 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y - 22 * s + bob);
    ctx.rotate(Math.PI / 4 + Math.sin(state.time * 2 + shard.phase) * 0.3);
    ctx.fillStyle = '#c9f4ee';
    ctx.fillRect(-8 * s, -8 * s, 16 * s, 16 * s);
    ctx.fillStyle = '#7fc9c2';
    ctx.fillRect(0, -8 * s, 8 * s, 16 * s);
    ctx.restore();
    ctx.fillStyle = 'rgba(24,36,30,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 13 * s, 4.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- particles, birds, clouds, daylight --------------------------------------
export function spawnBurst(state, x, y, count, color, speed = 130) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    state.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 70,
      life: 0.9 + Math.random() * 0.9, maxLife: 1.8,
      size: 3 + Math.random() * 5, color, gravity: 130,
    });
  }
}

export function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.gravity ?? 0) * dt;
    p.vx *= (1 - dt * 1.4);
  }
  state.particles = state.particles.filter(p => p.life > 0);
  // Ambient fireflies and drifting seeds near the courier.
  if (Math.random() < 0.4 && state.particles.length < 260) {
    const a = Math.random() * Math.PI * 2;
    const r = 180 + Math.random() * 620;
    state.particles.push({
      x: state.courier.x + Math.cos(a) * r,
      y: state.courier.y + Math.sin(a) * r * 0.7,
      vx: (Math.random() - 0.5) * 26, vy: -8 - Math.random() * 18,
      life: 2.6 + Math.random() * 2, maxLife: 4.6,
      size: 2 + Math.random() * 3,
      color: state.light.lightLevel > 0.3 ? '#ffe9a8' : '#ffffff',
      gravity: -6, ambient: true,
    });
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    if (!isOnScreen(state.camera, p.x, p.y, 80)) continue;
    const s = worldToScreen(state.camera, p.x, p.y);
    const alpha = clamp(p.life / (p.maxLife ?? 1.8), 0, 1)
      * (p.ambient ? 0.35 + state.light.lightLevel * 0.55 : 0.95);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size * state.camera.zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBirdFlock(ctx, state) {
  const flockX = ((state.time * 46) % (WORLD.width + 900)) - 450;
  const flockY = 760 + Math.sin(state.time * 0.24) * 180;
  ctx.strokeStyle = 'rgba(38,52,60,0.75)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const bx = flockX - i * 44 + (i % 2) * 26;
    const by = flockY + Math.abs(i - 4) * 17 + Math.sin(state.time * 2 + i) * 5;
    if (!isOnScreen(state.camera, bx, by, 90)) continue;
    const p = worldToScreen(state.camera, bx, by);
    const flap = Math.sin(state.time * 9 + i * 1.3) * 7;
    const s = state.camera.zoom;
    ctx.beginPath();
    ctx.moveTo(p.x - 13 * s, p.y + flap * s);
    ctx.quadraticCurveTo(p.x - 4 * s, p.y - 5 * s, p.x, p.y);
    ctx.quadraticCurveTo(p.x + 4 * s, p.y - 5 * s, p.x + 13 * s, p.y + flap * s);
    ctx.stroke();
  }
}

// Seagulls wheeling over the harbor, lighthouse point and cove: white
// bodies, grey wingtips, orange beaks, flapping then gliding in turns.
const SEAGULLS = (() => {
  const rand = makeSeededRandom(60321);
  // A small coastal flock only — harbor, lighthouse point and the east
  // cove — so no frame is scattered with birds.
  const anchors = [
    [1450, 2420], [1120, 2280], [2860, 2400], [3380, 1280],
  ];
  const gulls = [];
  for (let i = 0; i < 8; i++) {
    const [ax, ay] = anchors[i % anchors.length];
    gulls.push({
      ax: ax + (rand() - 0.5) * 180, ay: ay + (rand() - 0.5) * 130,
      radius: 70 + rand() * 110, speed: (0.14 + rand() * 0.13) * (rand() > 0.5 ? 1 : -1),
      phase: rand() * Math.PI * 2, size: 0.60 + rand() * 0.22,
      flapPhase: rand() * Math.PI * 2,
    });
  }
  return gulls;
})();

function drawSeagulls(ctx, state) {
  const { camera } = state;
  for (const g of SEAGULLS) {
    const a = state.time * g.speed + g.phase;
    const gx = g.ax + Math.cos(a) * g.radius;
    const gy = g.ay + Math.sin(a) * g.radius * 0.52
      + Math.sin(state.time * 0.9 + g.flapPhase) * 14;
    if (!isOnScreen(camera, gx, gy, 110)) continue;
    const p = worldToScreen(camera, gx, gy);
    const s = camera.zoom * g.size;
    const heading = Math.cos(a) * Math.sign(g.speed) >= 0 ? 1 : -1;
    // Flap in bursts, then glide with wings held in a shallow V.
    const glide = Math.sin(state.time * 0.55 + g.flapPhase * 3) > 0.25;
    const flap = glide ? 0.32 : Math.sin(state.time * 8.5 + g.flapPhase) * 0.85;
    // Soft shadow far below sells the height.
    ctx.fillStyle = 'rgba(24,36,30,0.11)';
    ctx.beginPath();
    ctx.ellipse(p.x + 16 * s, p.y + 64 * s, 15 * s, 4.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(heading, 1);
    ctx.rotate(Math.sin(a) * 0.12 * Math.sign(g.speed));
    // Far wing, body, near wing, tail fan, head and beak.
    ctx.fillStyle = '#c8d4dc';
    ctx.beginPath();
    ctx.moveTo(-2 * s, -2 * s);
    ctx.quadraticCurveTo(-14 * s, (-13 - flap * 13) * s, -27 * s, (-7 - flap * 20) * s);
    ctx.quadraticCurveTo(-13 * s, (-3 - flap * 6) * s, 1 * s, 1 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#dfe7ec';
    ctx.beginPath();
    ctx.moveTo(-11 * s, 0);
    ctx.lineTo(-21 * s, -4.6 * s);
    ctx.lineTo(-20 * s, 2.6 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fbfcfd';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14.5 * s, 6 * s, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eef3f6';
    ctx.beginPath();
    ctx.moveTo(1 * s, -3 * s);
    ctx.quadraticCurveTo(-8 * s, (-19 - flap * 15) * s, -23 * s, (-15 - flap * 24) * s);
    ctx.quadraticCurveTo(-9 * s, (-7 - flap * 8) * s, 6 * s, 1 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9fb2be'; // grey wingtip
    ctx.beginPath();
    ctx.moveTo(-17 * s, (-12.4 - flap * 19) * s);
    ctx.quadraticCurveTo(-21 * s, (-14.4 - flap * 22.6) * s, -23 * s, (-15 - flap * 24) * s);
    ctx.quadraticCurveTo(-15 * s, (-9.6 - flap * 13) * s, -12.4 * s, (-8.6 - flap * 10.6) * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fbfcfd';
    ctx.beginPath();
    ctx.arc(13.5 * s, -3.6 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0a83e';
    ctx.beginPath();
    ctx.moveTo(17.6 * s, -4.6 * s);
    ctx.lineTo(25 * s, -2.8 * s);
    ctx.lineTo(17.6 * s, -1.4 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#33302e';
    ctx.beginPath();
    ctx.arc(14.8 * s, -4.8 * s, 1.15 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Fireflies: seeded drifting motes over meadow, forest edge and village
// gardens that fade in as darkness grows and blink on their own clocks.
// Drawn after the daylight grade so they glow through the dusk.
const FIREFLIES = (() => {
  const rand = makeSeededRandom(918273);
  const spots = [
    [2050, 2050], [2250, 1900], [1700, 2300], [1200, 1350], [1500, 800],
    [2600, 1750], [1950, 1650], [1450, 2050], [2850, 2350], [1100, 1900],
  ];
  const flies = [];
  for (let i = 0; i < 150; i++) {
    const [sx, sy] = spots[i % spots.length];
    flies.push({
      x: sx + (rand() - 0.5) * 760, y: sy + (rand() - 0.5) * 520,
      phase: rand() * Math.PI * 2, blink: 0.5 + rand() * 0.9,
      drift: 0.24 + rand() * 0.4, size: 0.7 + rand() * 0.9,
    });
  }
  return flies;
})();

function drawFireflies(ctx, state) {
  const darkness = state.light.lightLevel;
  if (darkness < 0.38) return;
  const strength = clamp((darkness - 0.38) / 0.4, 0, 1);
  const { camera } = state;
  for (const f of FIREFLIES) {
    const fx = f.x + Math.sin(state.time * f.drift + f.phase) * 46
      + Math.sin(state.time * 0.37 + f.phase * 2.7) * 22;
    const fy = f.y + Math.cos(state.time * f.drift * 0.83 + f.phase) * 30
      - 26 - Math.sin(state.time * 0.8 + f.phase) * 9;
    if (!isOnScreen(camera, fx, fy, 60)) continue;
    const blink = Math.pow(0.5 + 0.5 * Math.sin(state.time * f.blink * 2.4 + f.phase * 5), 2);
    if (blink < 0.04) continue;
    const p = worldToScreen(camera, fx, fy);
    const s = camera.zoom * f.size;
    const alpha = strength * blink;
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 17 * s);
    glow.addColorStop(0, `rgba(255,240,170,${0.75 * alpha})`);
    glow.addColorStop(0.4, `rgba(240,230,140,${0.32 * alpha})`);
    glow.addColorStop(1, 'rgba(240,230,140,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 17 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,252,220,${0.95 * alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCloudShadows(ctx, state) {
  for (let i = 0; i < 6; i++) {
    const cx = ((state.time * (16 + i * 4) + i * 977) % (WORLD.width + 1100)) - 550;
    const cy = 420 + i * 430 + Math.sin(state.time * 0.1 + i * 2) * 90;
    if (!isOnScreen(state.camera, cx, cy, 620)) continue;
    const p = worldToScreen(state.camera, cx, cy);
    const r = (300 + i * 46) * state.camera.zoom;
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    grad.addColorStop(0, 'rgba(30,50,60,0.07)');
    grad.addColorStop(1, 'rgba(30,50,60,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.52, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Golden-hour warmth, dusk blue and a soft vignette over everything.
function drawDaylightGrade(ctx, state) {
  const { viewW, viewH } = state.camera;
  const { lightLevel, golden } = state.light;
  // Warm saturation lift at all hours, so biomes separate clearly.
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = 'rgba(255,176,102,0.22)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.globalCompositeOperation = 'source-over';
  if (golden > 0.03) {
    ctx.fillStyle = `rgba(255,158,72,${golden * 0.10})`;
    ctx.fillRect(0, 0, viewW, viewH);
    const sunGlow = ctx.createRadialGradient(
      viewW * 0.16, viewH * 0.1, 0, viewW * 0.16, viewH * 0.1, viewW * 0.75);
    sunGlow.addColorStop(0, `rgba(255,196,110,${golden * 0.18})`);
    sunGlow.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, viewW, viewH);
  }
  if (lightLevel > 0.03) {
    ctx.fillStyle = `rgba(24,38,78,${lightLevel * 0.30})`;
    ctx.fillRect(0, 0, viewW, viewH);
    // Stars fade in overhead at night.
    if (lightLevel > 0.55) {
      const rand = makeSeededRandom(777);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 130; i++) {
        const x = rand() * viewW, y = rand() * viewH * 0.7;
        ctx.globalAlpha = (lightLevel - 0.55) * (0.35 + rand() * 0.65);
        ctx.beginPath();
        ctx.arc(x, y, rand() * 1.7 + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
  const vignette = ctx.createRadialGradient(
    viewW / 2, viewH / 2, Math.min(viewW, viewH) * 0.52,
    viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.78);
  vignette.addColorStop(0, 'rgba(10,20,26,0)');
  vignette.addColorStop(1, 'rgba(10,20,26,0.20)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, viewW, viewH);
}

export { lerp };
