// minimap.js — the courier's atlas: a round minimap that matches the
// island, and the full parchment map opened with M.

import { WORLD, BEACONS, PLACES, clamp } from './world-data.js';

function worldToMap(x, y, rect) {
  return {
    x: rect.x + (x / WORLD.width) * rect.w,
    y: rect.y + (y / WORLD.height) * rect.h,
  };
}

// Small flame marker for a beacon; grey and hollow while unlit.
export function drawBeaconMarker(ctx, x, y, size, lit, pulse = 0) {
  if (lit) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, size * 2.4);
    grad.addColorStop(0, 'rgba(255,205,110,0.75)');
    grad.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, size * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = lit ? '#ffb84d' : 'rgba(240,240,235,0.92)';
  ctx.strokeStyle = lit ? '#b85c1e' : '#5d6a72';
  ctx.lineWidth = Math.max(1.4, size * 0.22);
  ctx.beginPath();
  ctx.moveTo(x, y - size * (1.25 + pulse * 0.14));
  ctx.quadraticCurveTo(x + size * 0.85, y - size * 0.25, x + size * 0.55, y + size * 0.55);
  ctx.quadraticCurveTo(x, y + size * 0.95, x - size * 0.55, y + size * 0.55);
  ctx.quadraticCurveTo(x - size * 0.85, y - size * 0.25, x, y - size * (1.25 + pulse * 0.14));
  ctx.fill();
  ctx.stroke();
  if (lit) {
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(x, y + size * 0.28, size * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Round minimap in the top-right corner: real terrain, beacons, the
// dashed route to the current target, and the courier as an arrow.
export function drawMinimap(ctx, state, viewW) {
  const radius = 126;
  const cx = viewW - radius - 18, cy = radius + 34;
  const rect = { x: cx - radius, y: cy - radius * (WORLD.height / WORLD.width), w: radius * 2, h: radius * 2 * (WORLD.height / WORLD.width) };

  ctx.save();
  // Brass ring and parchment backing.
  ctx.fillStyle = 'rgba(38,48,54,0.55)';
  ctx.beginPath();
  ctx.arc(cx, cy + 4, radius + 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 5, 0, Math.PI * 2);
  ctx.fillStyle = '#8a6a3c';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#2a5a6e';
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.drawImage(state.terrainCanvas, rect.x, rect.y, rect.w, rect.h);
  ctx.fillStyle = 'rgba(246,232,200,0.16)';
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  // Route to the current beacon target.
  if (state.target && !state.quest.won) {
    const from = worldToMap(state.courier.x, state.courier.y, rect);
    const to = worldToMap(state.target.beacon.x, state.target.beacon.y, rect);
    ctx.strokeStyle = 'rgba(255,250,230,0.95)';
    ctx.lineWidth = 3.2;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -state.time * 22;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo((from.x + to.x) / 2, Math.min(from.y, to.y) - 16, to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const beacon of BEACONS) {
    const p = worldToMap(beacon.x, beacon.y, rect);
    const isTarget = state.target && state.target.beacon.id === beacon.id;
    drawBeaconMarker(ctx, p.x, p.y, isTarget ? 11 : 8.5,
      state.quest.lit.has(beacon.id), isTarget ? Math.sin(state.time * 4) * 0.5 + 0.5 : 0);
  }

  // The courier arrow.
  const me = worldToMap(state.courier.x, state.courier.y, rect);
  ctx.save();
  ctx.translate(me.x, me.y);
  ctx.rotate(state.courier.facing);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#175a57';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-9, -8);
  ctx.lineTo(-4.5, 0);
  ctx.lineTo(-9, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // North tick and label under the ring.
  ctx.fillStyle = '#f6e8c8';
  ctx.font = '700 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - radius - 12);
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius - 8);
  ctx.lineTo(cx - 5, cy - radius + 2);
  ctx.lineTo(cx + 5, cy - radius + 2);
  ctx.closePath();
  ctx.fill();
  ctx.font = 'italic 14.5px Georgia, serif';
  ctx.fillStyle = 'rgba(246,232,200,0.92)';
  ctx.fillText('Saltwind Isle', cx, cy + radius + 24);
}

// The full atlas: parchment, named places, beacons, route and legend.
export function drawFullAtlasMap(ctx, state, viewW, viewH) {
  ctx.fillStyle = 'rgba(18,28,36,0.62)';
  ctx.fillRect(0, 0, viewW, viewH);

  const panelW = Math.min(viewW - 36, 1210);
  const panelH = Math.min(viewH - 28, 682);
  const px = (viewW - panelW) / 2, py = (viewH - panelH) / 2;

  // Parchment sheet with a deckled double border.
  ctx.fillStyle = 'rgba(30,24,16,0.5)';
  ctx.beginPath();
  ctx.roundRect(px + 6, py + 10, panelW, panelH, 14);
  ctx.fill();
  const parchment = ctx.createLinearGradient(px, py, px + panelW, py + panelH);
  parchment.addColorStop(0, '#f2e3bc');
  parchment.addColorStop(0.55, '#ecd9ac');
  parchment.addColorStop(1, '#e2c892');
  ctx.fillStyle = parchment;
  ctx.beginPath();
  ctx.roundRect(px, py, panelW, panelH, 14);
  ctx.fill();
  ctx.strokeStyle = '#8a6a3c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(px + 10, py + 10, panelW - 20, panelH - 20, 10);
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(px + 17, py + 17, panelW - 34, panelH - 34, 8);
  ctx.stroke();

  // Title cartouche.
  ctx.fillStyle = '#5d4426';
  ctx.textAlign = 'center';
  ctx.font = '700 36px Georgia, serif';
  ctx.fillText('THE SALTWIND ATLAS', viewW / 2, py + 46);
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillStyle = '#7a5c34';
  ctx.fillText('five beacons to relight before nightfall', viewW / 2, py + 68);

  // The island itself, drawn from the same terrain the world uses.
  const mapRect = { x: px + 44, y: py + 78, w: panelW - 88, h: panelH - 150 };
  const fitH = mapRect.w * (WORLD.height / WORLD.width);
  if (fitH < mapRect.h) { mapRect.y += (mapRect.h - fitH) / 2; mapRect.h = fitH; }
  else { const fitW = mapRect.h * (WORLD.width / WORLD.height); mapRect.x += (mapRect.w - fitW) / 2; mapRect.w = fitW; }

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mapRect.x, mapRect.y, mapRect.w, mapRect.h, 8);
  ctx.clip();
  ctx.fillStyle = '#7fb3b8';
  ctx.fillRect(mapRect.x, mapRect.y, mapRect.w, mapRect.h);
  ctx.drawImage(state.terrainCanvas, mapRect.x, mapRect.y, mapRect.w, mapRect.h);
  ctx.fillStyle = 'rgba(242,227,188,0.28)';
  ctx.fillRect(mapRect.x, mapRect.y, mapRect.w, mapRect.h);
  // Faint latitude grid.
  ctx.strokeStyle = 'rgba(122,92,52,0.20)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(mapRect.x + (mapRect.w / 7) * i, mapRect.y);
    ctx.lineTo(mapRect.x + (mapRect.w / 7) * i, mapRect.y + mapRect.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mapRect.x, mapRect.y + (mapRect.h / 5) * i);
    ctx.lineTo(mapRect.x + mapRect.w, mapRect.y + (mapRect.h / 5) * i);
    ctx.stroke();
  }

  // Route to the current target.
  if (state.target && !state.quest.won) {
    const from = worldToMap(state.courier.x, state.courier.y, mapRect);
    const to = worldToMap(state.target.beacon.x, state.target.beacon.y, mapRect);
    ctx.strokeStyle = '#b8432f';
    ctx.lineWidth = 3;
    ctx.setLineDash([9, 8]);
    ctx.lineDashOffset = -state.time * 26;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo((from.x + to.x) / 2, Math.min(from.y, to.y) - 34, to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(122,92,52,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(mapRect.x, mapRect.y, mapRect.w, mapRect.h, 8);
  ctx.stroke();

  // Place labels with leader dots.
  ctx.textAlign = 'left';
  for (const place of PLACES) {
    const p = worldToMap(place.x, place.y, mapRect);
    ctx.fillStyle = '#5d4426';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'italic 600 16.5px Georgia, serif';
    ctx.fillStyle = 'rgba(242,227,188,0.75)';
    const labelW = ctx.measureText(place.name).width;
    ctx.fillRect(p.x + 7, p.y - 13, labelW + 8, 19);
    ctx.fillStyle = '#5d4426';
    ctx.fillText(place.name, p.x + 11, p.y + 2);
  }

  // Beacons with names and lit state.
  for (const beacon of BEACONS) {
    const p = worldToMap(beacon.x, beacon.y, mapRect);
    const lit = state.quest.lit.has(beacon.id);
    const isTarget = state.target && state.target.beacon.id === beacon.id;
    if (isTarget) {
      ctx.strokeStyle = '#b8432f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 19 + Math.sin(state.time * 4) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawBeaconMarker(ctx, p.x, p.y, 14, lit);
    ctx.font = '700 16.5px Georgia, serif';
    const labelW = ctx.measureText(beacon.name).width;
    const lx = clamp(p.x + 16, mapRect.x + 4, mapRect.x + mapRect.w - labelW - 12);
    ctx.fillStyle = 'rgba(242,227,188,0.82)';
    ctx.fillRect(lx - 4, p.y - 24, labelW + 10, 20);
    ctx.fillStyle = lit ? '#9a5a14' : '#4c3a20';
    ctx.fillText(beacon.name, lx + 1, p.y - 9);
  }

  // Courier marker with a halo.
  const me = worldToMap(state.courier.x, state.courier.y, mapRect);
  ctx.fillStyle = 'rgba(31,111,107,0.28)';
  ctx.beginPath();
  ctx.arc(me.x, me.y, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(me.x, me.y);
  ctx.rotate(state.courier.facing);
  ctx.fillStyle = '#175a57';
  ctx.strokeStyle = '#f6e8c8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(-8, -8);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // "You are here" rides in its own pill above the marker (below it near
  // the map's top edge), so it never collides with a place label.
  ctx.font = 'italic 700 13.5px Georgia, serif';
  const hereW = ctx.measureText('you are here').width + 20;
  const hereX = clamp(me.x - hereW / 2, mapRect.x + 4, mapRect.x + mapRect.w - hereW - 4);
  const hereY = me.y - 52 < mapRect.y ? me.y + 24 : me.y - 52;
  ctx.fillStyle = 'rgba(23,90,87,0.92)';
  ctx.beginPath();
  ctx.roundRect(hereX, hereY, hereW, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#f6e8c8';
  ctx.textAlign = 'center';
  ctx.fillText('you are here', hereX + hereW / 2, hereY + 15);

  drawCompassRose(ctx, px + panelW - 72, py + 122, 44);
  drawAtlasLegend(ctx, state, px + 44, py + panelH - 48);
  ctx.textAlign = 'right';
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillStyle = '#7a5c34';
  ctx.fillText('M — fold the atlas', px + panelW - 40, py + panelH - 24);
}

function drawCompassRose(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const len = i % 2 === 0 ? r : r * 0.55;
    ctx.fillStyle = i % 2 === 0 ? '#8a6a3c' : '#c9a86a';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + 0.32) * r * 0.18, Math.sin(a + 0.32) * r * 0.18);
    ctx.lineTo(Math.cos(a - 0.32) * r * 0.18, Math.sin(a - 0.32) * r * 0.18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#5d4426';
  ctx.font = '700 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -r - 8);
  ctx.restore();
}

function drawAtlasLegend(ctx, state, x, y) {
  ctx.textAlign = 'left';
  ctx.font = '600 14.5px Georgia, serif';
  ctx.fillStyle = '#5d4426';
  drawBeaconMarker(ctx, x + 8, y - 4, 8, true);
  ctx.fillStyle = '#5d4426';
  ctx.fillText('beacon lit', x + 24, y);
  drawBeaconMarker(ctx, x + 128, y - 4, 8, false);
  ctx.fillStyle = '#5d4426';
  ctx.fillText('beacon dark', x + 144, y);
  ctx.strokeStyle = '#b8432f';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(x + 268, y - 4);
  ctx.lineTo(x + 308, y - 4);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#5d4426';
  ctx.fillText('your route', x + 316, y);
  ctx.fillStyle = '#175a57';
  ctx.beginPath();
  ctx.moveTo(x + 432, y - 4);
  ctx.lineTo(x + 418, y - 11);
  ctx.lineTo(x + 418, y + 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d4426';
  ctx.fillText('the courier', x + 440, y);
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillText(`${state.quest.lit.size} of 5 beacons lit`, x, y + 26);
}
