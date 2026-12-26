// hud.js — everything drawn over the world: quest panel, compass ribbon,
// stamina and daylight meters, prompts, toasts and the title/win screens.

import { BEACONS, clamp } from './world-data.js';
import {
  formatClock, formatDistance, questScore, courierTitle, DAY_LENGTH_SECONDS,
} from './quests.js';
import { drawBeaconMarker } from './minimap.js';

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = 'rgba(24,34,40,0.55)';
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 5, w, h, radius);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(38,54,62,0.88)');
  grad.addColorStop(1, 'rgba(26,40,48,0.88)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,232,200,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

// Top-left commission card: current task, distance, sunset countdown,
// the island in numbers, and beacon pips.
export function drawQuestPanel(ctx, state) {
  const { quest, target } = state;
  panel(ctx, 20, 20, 424, 196);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f6e8c8';
  ctx.font = '700 24px Georgia, serif';
  ctx.fillText('The Saltwind Atlas', 40, 52);
  ctx.font = 'italic 14.5px Georgia, serif';
  ctx.fillStyle = 'rgba(246,232,200,0.82)';
  if (quest.won) {
    ctx.fillText('All five beacons burn bright. The fleet is safe!', 40, 76);
  } else if (target) {
    ctx.font = '700 17.5px Georgia, serif';
    ctx.fillStyle = '#ffd977';
    ctx.fillText(`Light the 5 beacons — ${target.beacon.name}`, 40, 80);
    ctx.font = '700 17px Georgia, serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`${formatDistance(target.distance)} away · 2 routes · before nightfall`, 40, 104);
    ctx.font = 'italic 13.5px Georgia, serif';
    ctx.fillStyle = 'rgba(246,232,200,0.72)';
    ctx.fillText(target.beacon.blurb, 40, 124);
  }
  // The race in numbers: daylight left, and what the island holds.
  const sunsetIn = Math.max(0, (1 - state.dayProgress) * DAY_LENGTH_SECONDS);
  ctx.font = '800 16.5px Georgia, serif';
  ctx.fillStyle = sunsetIn < 35 ? '#ff9d7a' : '#ffd977';
  ctx.fillText(`☀ sunset in ${formatClock(sunsetIn)}`, 40, 150);
  ctx.font = '600 14.5px Georgia, serif';
  ctx.fillStyle = 'rgba(246,232,200,0.88)';
  ctx.fillText('5 beacons · 6 places · 26 shards', 200, 150);
  // Beacon pips along the bottom of the card.
  BEACONS.forEach((beacon, i) => {
    const x = 56 + i * 47, y = 182;
    const isTarget = target && target.beacon.id === beacon.id;
    if (isTarget) {
      ctx.strokeStyle = '#ffd977';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y - 2, 17 + Math.sin(state.time * 4) * 1.6, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawBeaconMarker(ctx, x, y, 11, quest.lit.has(beacon.id));
  });
  ctx.font = '700 16px Georgia, serif';
  ctx.fillStyle = '#f6e8c8';
  ctx.fillText(`${quest.lit.size} / 5 lit`, 310, 188);
}

// Big speedometer while driving: the sail-cart is the fast way across
// Saltwind, and the HUD says so in numbers.
export function drawSpeedometer(ctx, state, viewW, viewH) {
  const cart = state.courier.inCart;
  if (!cart) return;
  const kmh = Math.round(Math.abs(cart.speed) / 11);
  const w = 196, h = 104, x = viewW - w - 20, y = viewH - h - 100;
  panel(ctx, x, y, w, h, 16);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd977';
  ctx.font = '800 52px Georgia, serif';
  ctx.fillText(`${kmh}`, x + w - 64, y + 60);
  ctx.textAlign = 'left';
  ctx.font = '700 17px Georgia, serif';
  ctx.fillStyle = '#f6e8c8';
  ctx.fillText('km/h', x + w - 56, y + 60);
  ctx.font = 'italic 13.5px Georgia, serif';
  ctx.fillStyle = 'rgba(246,232,200,0.8)';
  ctx.fillText('sail-cart · salt wind astern', x + 18, y + 84);
  // Speed bar toward the cart's 58 km/h top speed.
  ctx.fillStyle = 'rgba(246,232,200,0.22)';
  ctx.beginPath();
  ctx.roundRect(x + 18, y + 90, w - 36, 7, 3.5);
  ctx.fill();
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath();
  ctx.roundRect(x + 18, y + 90, (w - 36) * clamp(kmh / 58, 0, 1), 7, 3.5);
  ctx.fill();
}

// Compass ribbon across the top centre, turning with the courier's facing.
export function drawCompassRibbon(ctx, state, viewW) {
  const w = 340, x = viewW / 2 - w / 2, y = 18;
  panel(ctx, x, y, w, 40, 20);
  const points = [
    ['N', -Math.PI / 2], ['NE', -Math.PI / 4], ['E', 0], ['SE', Math.PI / 4],
    ['S', Math.PI / 2], ['SW', Math.PI * 0.75], ['W', Math.PI], ['NW', -Math.PI * 0.75],
  ];
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 3, w - 12, 34, 17);
  ctx.clip();
  ctx.textAlign = 'center';
  for (const [label, angle] of points) {
    let diff = angle - state.courier.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 1.25) continue;
    const px = viewW / 2 + diff * (w / 2.4);
    const major = label.length === 1;
    ctx.fillStyle = label === 'N' ? '#ff9d7a' : major ? '#f6e8c8' : 'rgba(246,232,200,0.6)';
    ctx.font = major ? '700 18px Georgia, serif' : '600 13px Georgia, serif';
    ctx.fillText(label, px, y + 27);
  }
  // Target diamond on the ribbon.
  if (state.target && !state.quest.won) {
    const bearing = Math.atan2(
      state.target.beacon.y - state.courier.y,
      state.target.beacon.x - state.courier.x);
    let diff = bearing - state.courier.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const px = viewW / 2 + clamp(diff, -1.22, 1.22) * (w / 2.4);
    ctx.fillStyle = '#ffd977';
    ctx.save();
    ctx.translate(px, y + 12);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd977';
  ctx.beginPath();
  ctx.moveTo(viewW / 2, y + 40);
  ctx.lineTo(viewW / 2 - 6, y + 30);
  ctx.lineTo(viewW / 2 + 6, y + 30);
  ctx.closePath();
  ctx.fill();
}

// Bottom-left: daylight arc, stamina bar, wind shards and elapsed time.
export function drawCourierMeters(ctx, state, viewH) {
  const x = 20, y = viewH - 118;
  panel(ctx, x, y, 300, 98);
  // Sun travelling its arc toward nightfall.
  const arcCx = x + 58, arcCy = y + 62, arcR = 40;
  ctx.strokeStyle = 'rgba(246,232,200,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(arcCx, arcCy, arcR, Math.PI, 0);
  ctx.stroke();
  const sunAngle = Math.PI + clamp(state.dayProgress, 0, 1) * Math.PI;
  const sunX = arcCx + Math.cos(sunAngle) * arcR;
  const sunY = arcCy + Math.sin(sunAngle) * arcR;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 22);
  sunGrad.addColorStop(0, 'rgba(255,214,120,0.95)');
  sunGrad.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd977';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(246,232,200,0.85)';
  ctx.font = '600 12.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.dayProgress > 0.92 ? 'night falls' : 'daylight', arcCx, y + 88);

  // Stamina.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f6e8c8';
  ctx.font = '600 13.5px Georgia, serif';
  ctx.fillText('Stamina', x + 118, y + 34);
  ctx.fillStyle = 'rgba(246,232,200,0.22)';
  ctx.beginPath();
  ctx.roundRect(x + 118, y + 42, 158, 11, 5.5);
  ctx.fill();
  const stamina = state.courier.inCart ? 1 : state.courier.stamina;
  ctx.fillStyle = stamina > 0.3 ? '#8fd07a' : '#e8a34d';
  ctx.beginPath();
  ctx.roundRect(x + 118, y + 42, 158 * clamp(stamina, 0, 1), 11, 5.5);
  ctx.fill();

  // Wind shards and the clock.
  ctx.fillStyle = '#aee6e0';
  ctx.save();
  ctx.translate(x + 128, y + 74);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-6, -6, 12, 12);
  ctx.restore();
  ctx.fillStyle = '#f6e8c8';
  ctx.font = '600 15px Georgia, serif';
  ctx.fillText(`${state.quest.shards} wind shards`, x + 146, y + 80);
  ctx.font = 'italic 13.5px Georgia, serif';
  ctx.fillStyle = 'rgba(246,232,200,0.8)';
  ctx.fillText(`on the road ${formatClock(state.elapsed)}`, x + 118, y + 90);
}

// Centre-bottom prompt: "E — light the beacon", "E — board the sail-cart".
export function drawInteractPrompt(ctx, state, viewW, viewH) {
  if (!state.prompt) return;
  const label = state.prompt;
  ctx.font = '600 17px Georgia, serif';
  const w = ctx.measureText(label).width + 86;
  const x = viewW / 2 - w / 2, y = viewH - 108;
  panel(ctx, x, y, w, 46, 23);
  ctx.fillStyle = '#ffd977';
  ctx.beginPath();
  ctx.roundRect(x + 14, y + 9, 30, 28, 7);
  ctx.fill();
  ctx.fillStyle = '#4c3a20';
  ctx.font = '800 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('E', x + 29, y + 30);
  ctx.fillStyle = '#f6e8c8';
  ctx.font = '600 17px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 56, y + 30);
}

// Progress ring while a beacon catches fire.
export function drawLightingRing(ctx, state, viewW, viewH) {
  if (!state.quest.lighting) return;
  const cx = viewW / 2, cy = viewH / 2 + 92;
  ctx.strokeStyle = 'rgba(246,232,200,0.35)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffb84d';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, 34, -Math.PI / 2,
    -Math.PI / 2 + state.quest.lighting.progress * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'italic 600 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('the flame catches…', cx, cy + 58);
}

// Toast card for discoveries and beacon-lighting announcements. Kept
// compact and translucent so it announces without covering the world.
export function drawToast(ctx, state, viewW) {
  const msg = state.quest.message;
  if (!msg || state.time > msg.until) return;
  const fade = clamp((msg.until - state.time) / 0.7, 0, 1);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.font = '700 18px Georgia, serif';
  const titleW = ctx.measureText(msg.title).width;
  ctx.font = 'italic 13.5px Georgia, serif';
  const bodyW = ctx.measureText(msg.body).width;
  const w = Math.min(400, Math.max(titleW, bodyW) + 44);
  const x = viewW / 2 - w / 2, y = 70;
  ctx.fillStyle = 'rgba(26,40,48,0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 56, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,232,200,0.4)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd977';
  ctx.font = '700 18px Georgia, serif';
  ctx.fillText(msg.title, viewW / 2, y + 24);
  ctx.fillStyle = 'rgba(246,232,200,0.92)';
  ctx.font = 'italic 13.5px Georgia, serif';
  ctx.fillText(msg.body, viewW / 2, y + 44);
  ctx.restore();
}

// Small controls reminder, bottom-right.
export function drawControlsHint(ctx, state, viewW, viewH) {
  const lines = state.courier.inCart
    ? ['W/S drive · A/D steer', 'E step down · M atlas map']
    : ['WASD walk · Shift sprint · E interact', 'M atlas map · click sets a waypoint'];
  ctx.font = '600 13.5px Georgia, serif';
  const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 36;
  panel(ctx, viewW - w - 20, viewH - 84, w, 64, 12);
  ctx.fillStyle = 'rgba(246,232,200,0.9)';
  ctx.textAlign = 'left';
  lines.forEach((line, i) => ctx.fillText(line, viewW - w - 2, viewH - 56 + i * 22));
}

// Off-screen target arrow at the screen edge, so the route is never lost.
export function drawTargetEdgeArrow(ctx, state, viewW, viewH) {
  if (!state.target || state.quest.won || state.mapOpen) return;
  const { camera, target } = state;
  const sx = (target.beacon.x - camera.x) * camera.zoom + viewW / 2;
  const sy = (target.beacon.y - camera.y) * camera.zoom + viewH / 2;
  if (sx > 70 && sx < viewW - 70 && sy > 70 && sy < viewH - 70) return;
  const cx = clamp(sx, 64, viewW - 64);
  const cy = clamp(sy, 84, viewH - 84);
  const angle = Math.atan2(sy - viewH / 2, sx - viewW / 2);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(38,54,62,0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,119,0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd977';
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-6, -9);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-6, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#f6e8c8';
  ctx.font = '700 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(formatDistance(target.distance), cx, cy + 40);
}

// Title screen over the living world behind it.
export function drawTitleScreen(ctx, state, viewW, viewH) {
  const grad = ctx.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, 'rgba(16,34,48,0.42)');
  grad.addColorStop(0.55, 'rgba(16,34,48,0.10)');
  grad.addColorStop(1, 'rgba(16,34,48,0.52)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20,30,38,0.55)';
  ctx.font = '700 76px Georgia, serif';
  ctx.fillText('The Saltwind Atlas', viewW / 2 + 3, 168);
  ctx.fillStyle = '#fdf3d8';
  ctx.fillText('The Saltwind Atlas', viewW / 2, 164);
  ctx.font = 'italic 23px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('You are the lantern-courier. Relight the five beacons of Saltwind Isle before nightfall.', viewW / 2, 206);
  ctx.font = '600 18px Georgia, serif';
  ctx.fillStyle = 'rgba(253,243,216,0.94)';
  ctx.fillText('Drive the sail-cart at 58 km/h · 5 beacons · 2 routes to each · 6 places · 26 shards · one fox · one sunset', viewW / 2, 244);
  const pulse = 0.72 + Math.sin(state.time * 2.6) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.font = '800 25px Georgia, serif';
  ctx.fillStyle = '#ffd977';
  ctx.fillText('Press Enter or click to set out', viewW / 2, viewH - 92);
  ctx.restore();
  ctx.font = '600 15.5px Georgia, serif';
  ctx.fillStyle = 'rgba(253,243,216,0.88)';
  ctx.fillText('WASD walk · Shift sprint · E interact / board cart · M atlas map · mouse aims, click sets a waypoint', viewW / 2, viewH - 58);
}

// Win / nightfall results card.
export function drawEndScreen(ctx, state, viewW, viewH) {
  ctx.fillStyle = 'rgba(14,24,34,0.58)';
  ctx.fillRect(0, 0, viewW, viewH);
  const w = 620, h = 380, x = viewW / 2 - w / 2, y = viewH / 2 - h / 2;
  panel(ctx, x, y, w, h, 20);
  ctx.textAlign = 'center';
  const won = state.quest.won;
  ctx.fillStyle = won ? '#ffd977' : '#cfe0e8';
  ctx.font = '700 42px Georgia, serif';
  ctx.fillText(won ? 'The island shines again' : 'Night has fallen', viewW / 2, y + 76);
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = 'rgba(246,232,200,0.92)';
  ctx.fillText(won
    ? 'Five flames answer across the water. The fleet steers home by your light.'
    : 'Some beacons still sleep, but the road will keep until dawn.', viewW / 2, y + 112);
  BEACONS.forEach((beacon, i) => {
    drawBeaconMarker(ctx, viewW / 2 - 104 + i * 52, y + 162, 15, state.quest.lit.has(beacon.id));
  });
  ctx.font = '600 20px Georgia, serif';
  ctx.fillStyle = '#f6e8c8';
  const rows = [
    ['Beacons lit', `${state.quest.lit.size} of 5`],
    ['Wind shards gathered', `${state.quest.shards}`],
    ['Time on the road', formatClock(state.elapsed)],
    ['Score', `${questScore(state.quest, state.elapsed)}`],
  ];
  rows.forEach(([label, value], i) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(246,232,200,0.8)';
    ctx.fillText(label, x + 130, y + 206 + i * 32);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd977';
    ctx.fillText(value, x + w - 130, y + 206 + i * 32);
  });
  ctx.textAlign = 'center';
  ctx.font = 'italic 700 20px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(courierTitle(state.quest, state.elapsed), viewW / 2, y + h - 50);
  ctx.font = '600 15.5px Georgia, serif';
  ctx.fillStyle = 'rgba(246,232,200,0.85)';
  ctx.fillText('Press Enter to walk the island again', viewW / 2, y + h - 28);
}
