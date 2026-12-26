// vehicle.js — the sail-cart: a little land yacht the courier can board
// and drive across the island, faster on roads, drifting on the dunes.

import { clamp } from './world-data.js';
import { isWalkable, distanceToRoad, biomeAt } from './terrain.js';
import { drawRidingFox } from './player.js';

export function createSailCart(spawn) {
  return {
    x: spawn.x, y: spawn.y, angle: spawn.angle,
    speed: 0, steer: 0, sailFlap: 0, occupied: false,
    dustTrail: [],
  };
}

const CART_TOP_SPEED = 640;
const CART_REVERSE = -170;

// Drive with W/S throttle and A/D steering; the sail catches the salt wind.
export function updateSailCart(cart, input, dt, time) {
  const onRoad = distanceToRoad(cart.x, cart.y) < 34;
  const biome = biomeAt(cart.x, cart.y);
  const grip = onRoad ? 1 : biome === 'dunes' || biome === 'sand' ? 0.78 : 0.88;
  const top = CART_TOP_SPEED * grip;

  if (input.throttle > 0) cart.speed += 340 * dt * grip;
  else if (input.throttle < 0) cart.speed -= 300 * dt;
  cart.speed -= cart.speed * (input.throttle === 0 ? 0.55 : 0.16) * dt; // rolling drag
  cart.speed = clamp(cart.speed, CART_REVERSE, top);

  const steerTarget = input.steer * clamp(Math.abs(cart.speed) / 260, 0, 1);
  cart.steer += (steerTarget - cart.steer) * Math.min(1, dt * 7);
  cart.angle += cart.steer * dt * 1.55 * Math.sign(cart.speed || 1)
    * clamp(Math.abs(cart.speed) / 320, 0, 1);

  const vx = Math.cos(cart.angle) * cart.speed;
  const vy = Math.sin(cart.angle) * cart.speed;
  const nextX = cart.x + vx * dt;
  const nextY = cart.y + vy * dt;
  if (isWalkable(nextX, cart.y, true)) cart.x = nextX;
  else cart.speed *= 0.35;
  if (isWalkable(cart.x, nextY, true)) cart.y = nextY;
  else cart.speed *= 0.35;

  cart.sailFlap = Math.sin(time * (4 + Math.abs(cart.speed) / 60)) * clamp(Math.abs(cart.speed) / 500, 0.15, 1);

  // Dust kicked up behind the wheels at speed.
  if (Math.abs(cart.speed) > 240 && Math.random() < 0.65) {
    cart.dustTrail.push({
      x: cart.x - Math.cos(cart.angle) * 34 + (Math.random() - 0.5) * 22,
      y: cart.y - Math.sin(cart.angle) * 34 + (Math.random() - 0.5) * 22,
      life: 0.9, size: 8 + Math.random() * 14,
    });
  }
  for (const puff of cart.dustTrail) puff.life -= dt;
  cart.dustTrail = cart.dustTrail.filter(p => p.life > 0);
}

export function drawCartDust(ctx, cart, camera, zoom) {
  // Wind streaks streaming past the sail at speed, so a still frame
  // still reads as motion.
  const speedFrac = clamp(Math.abs(cart.speed) / CART_TOP_SPEED, 0, 1);
  if (speedFrac > 0.35) {
    const cx = (cart.x - camera.x) * zoom + camera.viewW / 2;
    const cy = (cart.y - camera.y) * zoom + camera.viewH / 2;
    const back = cart.angle + Math.PI;
    ctx.strokeStyle = `rgba(253,246,227,${0.16 + speedFrac * 0.3})`;
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const side = (i - 4) * 17 * zoom;
      const phase = (i * 37) % 90;
      const len = (46 + speedFrac * 95) * zoom;
      const ox = cx + Math.cos(back + Math.PI / 2) * side
        + Math.cos(back) * (30 + phase) * zoom;
      const oy = cy + Math.sin(back + Math.PI / 2) * side
        + Math.sin(back) * (30 + phase) * zoom - 34 * zoom;
      ctx.lineWidth = (1.6 + (i % 3)) * zoom;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(back) * len, oy + Math.sin(back) * len);
      ctx.stroke();
    }
  }
  for (const puff of cart.dustTrail) {
    const sx = (puff.x - camera.x) * zoom + camera.viewW / 2;
    const sy = (puff.y - camera.y) * zoom + camera.viewH / 2;
    ctx.fillStyle = `rgba(232,214,175,${puff.life * 0.34})`;
    ctx.beginPath();
    ctx.arc(sx, sy, puff.size * zoom * (1.6 - puff.life), 0, Math.PI * 2);
    ctx.fill();
  }
}

// The cart seen from a three-quarter top view, sail bellied by the wind.
// When occupied, the courier rides in it, scarf streaming.
export function drawSailCart(ctx, cart, sx, sy, zoom, time, courierRiding) {
  const s = zoom * 1.34;
  ctx.fillStyle = 'rgba(24,36,30,0.30)';
  ctx.beginPath();
  ctx.ellipse(sx + 8 * s, sy + 8 * s, 46 * s, 15 * s, cart.angle * 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(cart.angle);

  // Wheels with spokes, the front one turned by the steering.
  const wheel = (wx, wy, steerAngle) => {
    ctx.save();
    ctx.translate(wx * s, wy * s);
    ctx.rotate(steerAngle);
    ctx.fillStyle = '#4a3826';
    ctx.beginPath();
    ctx.ellipse(0, 0, 13 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a86a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 8.5 * s, 4.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a5a38';
    ctx.lineWidth = 2 * s;
    for (let i = 0; i < 3; i++) {
      const a = time * cart.speed * 0.02 + i * Math.PI / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -8 * s, Math.sin(a) * -4 * s);
      ctx.lineTo(Math.cos(a) * 8 * s, Math.sin(a) * 4 * s);
      ctx.stroke();
    }
    ctx.restore();
  };
  wheel(-30, -20, 0);
  wheel(-30, 20, 0);
  wheel(34, 0, cart.steer * 0.55);

  // Wooden hull-deck with a coral stripe.
  ctx.fillStyle = '#a8763e';
  ctx.beginPath();
  ctx.moveTo(-44 * s, -17 * s);
  ctx.quadraticCurveTo(6 * s, -24 * s, 46 * s, -6 * s);
  ctx.quadraticCurveTo(52 * s, 0, 46 * s, 6 * s);
  ctx.quadraticCurveTo(6 * s, 24 * s, -44 * s, 17 * s);
  ctx.quadraticCurveTo(-52 * s, 0, -44 * s, -17 * s);
  ctx.fill();
  ctx.fillStyle = '#c98f4e';
  ctx.beginPath();
  ctx.moveTo(-40 * s, -12 * s);
  ctx.quadraticCurveTo(4 * s, -18 * s, 40 * s, -4 * s);
  ctx.quadraticCurveTo(4 * s, 4 * s, -40 * s, 2 * s);
  ctx.quadraticCurveTo(-46 * s, -5 * s, -40 * s, -12 * s);
  ctx.fill();
  ctx.fillStyle = '#e86a4e';
  ctx.fillRect(-42 * s, -3 * s, 84 * s, 5 * s);
  // Bench and cargo: lanterns and a rolled chart.
  ctx.fillStyle = '#7a5230';
  ctx.beginPath();
  ctx.roundRect(-34 * s, -13 * s, 20 * s, 26 * s, 4 * s);
  ctx.fill();
  ctx.fillStyle = '#f3e6cf';
  ctx.beginPath();
  ctx.roundRect(14 * s, 6 * s, 22 * s, 8 * s, 4 * s);
  ctx.fill();
  ctx.fillStyle = '#ffca6a';
  ctx.beginPath();
  ctx.arc(24 * s, -12 * s, 6 * s, 0, Math.PI * 2);
  ctx.fill();

  if (courierRiding) {
    drawRidingCourier(ctx, s, time, cart.speed);
    // The fox rides the fore-deck, clear of the sail's foot.
    drawRidingFox(ctx, s, time, cart.speed);
  }

  // Mast and the big cream sail, drawn last so it towers over the cart.
  ctx.strokeStyle = '#6b4a30';
  ctx.lineWidth = 5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4 * s, 0);
  ctx.lineTo(4 * s, -96 * s);
  ctx.stroke();
  const belly = (16 + cart.sailFlap * 9) * s;
  ctx.fillStyle = '#fdf6e3';
  ctx.beginPath();
  ctx.moveTo(6 * s, -94 * s);
  ctx.quadraticCurveTo(6 * s + belly + 34 * s, -58 * s, 8 * s, -14 * s);
  ctx.quadraticCurveTo(2 * s, -52 * s, 6 * s, -94 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180,150,100,0.65)';
  ctx.lineWidth = 2 * s;
  ctx.stroke();
  // Coral sun emblem painted on the sail.
  ctx.fillStyle = '#e86a4e';
  ctx.beginPath();
  ctx.arc(24 * s + belly * 0.4, -54 * s, 10 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e86a4e';
  ctx.lineWidth = 3 * s;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo((24 + Math.cos(a) * 13) * s + belly * 0.4, (-54 + Math.sin(a) * 13) * s);
    ctx.lineTo((24 + Math.cos(a) * 18) * s + belly * 0.4, (-54 + Math.sin(a) * 18) * s);
    ctx.stroke();
  }
  // Pennant at the masthead.
  ctx.fillStyle = '#1f6f6b';
  const wave = Math.sin(time * 7) * 4 * s;
  ctx.beginPath();
  ctx.moveTo(4 * s, -96 * s);
  ctx.quadraticCurveTo(20 * s, -94 * s + wave, 34 * s, -90 * s + wave);
  ctx.quadraticCurveTo(20 * s, -87 * s, 4 * s, -86 * s);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawRidingCourier(ctx, s, time, speed) {
  // Seated courier: cloak, hood, scarf streaming in the slipstream.
  ctx.fillStyle = '#1f6f6b';
  ctx.beginPath();
  ctx.ellipse(-24 * s, -6 * s, 15 * s, 17 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(-20 * s, -26 * s, 10 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#175a57';
  ctx.beginPath();
  ctx.arc(-22 * s, -29 * s, 12 * s, Math.PI * 0.8, Math.PI * 2.05);
  ctx.quadraticCurveTo(-30 * s, -18 * s, -24 * s, -17 * s);
  ctx.quadraticCurveTo(-16 * s, -24 * s, -12 * s, -22 * s);
  ctx.quadraticCurveTo(-10 * s, -30 * s, -16 * s, -36 * s);
  ctx.closePath();
  ctx.fill();
  const stream = clamp(Math.abs(speed) / 22, 8, 34) * s;
  const wave = Math.sin(time * 8) * 4 * s;
  ctx.fillStyle = '#e86a4e';
  ctx.beginPath();
  ctx.moveTo(-26 * s, -20 * s);
  ctx.quadraticCurveTo(-26 * s - stream * 0.6, -22 * s + wave, -26 * s - stream, -14 * s + wave * 1.5);
  ctx.quadraticCurveTo(-26 * s - stream * 0.5, -12 * s, -24 * s, -14 * s);
  ctx.closePath();
  ctx.fill();
  // Hands on the tiller.
  ctx.strokeStyle = '#1f6f6b';
  ctx.lineWidth = 6.5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16 * s, -14 * s);
  ctx.lineTo(-2 * s, -6 * s);
  ctx.stroke();
}
