// player.js — the lantern-courier: movement, stamina, sprinting, and the
// big readable character with the flowing scarf and swinging lantern.

import { clamp } from './world-data.js';
import { isWalkable, distanceToRoad, groundSpeedFactor } from './terrain.js';

export function createCourier(start) {
  return {
    x: start.x, y: start.y,
    vx: 0, vy: 0,
    facing: start.facing,       // radians, direction of travel / aim
    walkPhase: 0,               // leg-swing clock
    speedNow: 0,
    stamina: 1,                 // 0..1, drained by sprinting
    lanternSwing: 0,
    inCart: null,               // sail-cart being driven, if any
  };
}

const WALK_SPEED = 265;
const SPRINT_SPEED = 430;

// Advance the courier one step. input = {moveX, moveY, sprint, aimAngle}.
export function updateCourier(courier, input, dt) {
  if (courier.inCart) return; // the cart moves the courier instead
  const wantSprint = input.sprint && courier.stamina > 0.02
    && (input.moveX !== 0 || input.moveY !== 0);
  if (wantSprint) courier.stamina = clamp(courier.stamina - dt * 0.30, 0, 1);
  else courier.stamina = clamp(courier.stamina + dt * 0.20, 0, 1);

  const onRoad = distanceToRoad(courier.x, courier.y) < 30;
  const ground = groundSpeedFactor(courier.x, courier.y, onRoad);
  const topSpeed = (wantSprint ? SPRINT_SPEED : WALK_SPEED) * ground;
  const accel = 9; // weighty start and stop
  courier.vx += (input.moveX * topSpeed - courier.vx) * Math.min(1, accel * dt);
  courier.vy += (input.moveY * topSpeed - courier.vy) * Math.min(1, accel * dt);

  const nextX = courier.x + courier.vx * dt;
  const nextY = courier.y + courier.vy * dt;
  if (isWalkable(nextX, courier.y)) courier.x = nextX; else courier.vx = 0;
  if (isWalkable(courier.x, nextY)) courier.y = nextY; else courier.vy = 0;

  courier.speedNow = Math.hypot(courier.vx, courier.vy);
  if (courier.speedNow > 24) {
    courier.facing = Math.atan2(courier.vy, courier.vx);
    courier.walkPhase += dt * courier.speedNow * 0.045;
  } else if (input.aimAngle !== null && input.aimAngle !== undefined) {
    courier.facing = input.aimAngle;
  }
  courier.lanternSwing = Math.sin(courier.walkPhase * 1.0) * clamp(courier.speedNow / 300, 0, 1);
}

// The courier, drawn big and readable — about 70 screen pixels tall at
// cover zoom — so the character reads at a glance even in a thumbnail.
export function drawCourier(ctx, courier, sx, sy, zoom, time, lightLevel) {
  const s = zoom * 1.58;
  const bob = Math.abs(Math.sin(courier.walkPhase)) * 3.4 * s
    * clamp(courier.speedNow / 260, 0, 1);
  const flip = Math.cos(courier.facing) < 0 ? -1 : 1;
  const lean = clamp(courier.speedNow / 900, 0, 0.16) * flip;

  // Ground shadow and lantern light pool.
  ctx.fillStyle = 'rgba(24,36,30,0.30)';
  ctx.beginPath();
  ctx.ellipse(sx + 6 * s, sy + 3 * s, 19 * s, 6.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const poolR = (58 + lightLevel * 70) * s;
  const pool = ctx.createRadialGradient(sx, sy - 18 * s, 0, sx, sy - 18 * s, poolR);
  pool.addColorStop(0, `rgba(255,205,110,${0.30 + lightLevel * 0.34})`);
  pool.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.arc(sx, sy - 18 * s, poolR, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(sx, sy - bob);
  ctx.rotate(lean * 0.4);
  ctx.scale(flip, 1);

  // Legs and boots, swinging with the walk cycle.
  const legSwing = Math.sin(courier.walkPhase) * 11 * s * clamp(courier.speedNow / 240, 0, 1);
  ctx.strokeStyle = '#4a3b52';
  ctx.lineWidth = 7.5 * s;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const footX = side * 6 * s + legSwing * side;
    const lift = Math.max(0, Math.sin(courier.walkPhase + (side > 0 ? 0 : Math.PI)))
      * 3.2 * s * clamp(courier.speedNow / 260, 0, 1);
    ctx.beginPath();
    ctx.moveTo(side * 5 * s, -22 * s);
    ctx.quadraticCurveTo(side * 7 * s + legSwing * side * 0.5, -12 * s - lift,
      footX, -3 * s - lift);
    ctx.stroke();
    // Boot with a darker sole and a pale cuff.
    ctx.fillStyle = '#6b4a2e';
    ctx.beginPath();
    ctx.ellipse(footX + 3 * s, -2.6 * s - lift, 6.4 * s, 3.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d2c1e';
    ctx.fillRect(footX - 3.4 * s, -1.6 * s - lift, 13 * s, 1.8 * s);
    ctx.fillStyle = '#e8d9b8';
    ctx.fillRect(footX - 3.6 * s, -8.6 * s - lift, 7.4 * s, 2.6 * s);
  }

  // Teal travel cloak with a cream hem.
  const cloakSway = Math.sin(time * 2.2) * 2 * s - courier.speedNow * 0.012 * s;
  ctx.fillStyle = '#1f6f6b';
  ctx.beginPath();
  ctx.moveTo(-13 * s, -46 * s);
  ctx.quadraticCurveTo(-19 * s + cloakSway, -24 * s, -15 * s + cloakSway, -6 * s);
  ctx.quadraticCurveTo(0, -11 * s, 15 * s, -6 * s);
  ctx.quadraticCurveTo(17 * s, -26 * s, 12 * s, -46 * s);
  ctx.quadraticCurveTo(0, -52 * s, -13 * s, -46 * s);
  ctx.fill();
  // Cloak shading, front opening, brass toggles and a woven belt.
  ctx.fillStyle = 'rgba(10,52,50,0.35)';
  ctx.beginPath();
  ctx.moveTo(-13 * s, -46 * s);
  ctx.quadraticCurveTo(-19 * s + cloakSway, -24 * s, -15 * s + cloakSway, -6 * s);
  ctx.quadraticCurveTo(-6 * s, -10 * s, -4 * s, -48 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(243,230,207,0.75)';
  ctx.lineWidth = 1.7 * s;
  ctx.beginPath();
  ctx.moveTo(3 * s, -47 * s);
  ctx.quadraticCurveTo(5 * s, -30 * s, 4 * s, -13 * s);
  ctx.stroke();
  ctx.fillStyle = '#d9a84e';
  for (const ty of [-42, -35, -28]) {
    ctx.beginPath();
    ctx.arc(4.4 * s, ty * s, 1.9 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-13.5 * s, -24.5 * s, 27 * s, 4.6 * s);
  ctx.strokeStyle = '#e8c87a';
  ctx.lineWidth = 1.8 * s;
  ctx.strokeRect(-2.6 * s, -25.4 * s, 6.4 * s, 6.4 * s);
  ctx.fillStyle = '#f3e6cf';
  ctx.beginPath();
  ctx.moveTo(-15 * s + cloakSway, -6 * s);
  ctx.quadraticCurveTo(0, -11 * s, 15 * s, -6 * s);
  ctx.lineTo(14 * s, -11 * s);
  ctx.quadraticCurveTo(0, -16 * s, -14 * s + cloakSway, -11 * s);
  ctx.closePath();
  ctx.fill();
  // Satchel with the beacon-lighting kit, a rolled chart and a buckle.
  ctx.strokeStyle = '#8a5f30';
  ctx.lineWidth = 3.4 * s;
  ctx.beginPath();
  ctx.moveTo(10 * s, -46 * s);
  ctx.lineTo(-11 * s, -30 * s);
  ctx.stroke();
  ctx.fillStyle = '#b07a3f';
  ctx.beginPath();
  ctx.roundRect(-18 * s, -34 * s, 14 * s, 16 * s, 3 * s);
  ctx.fill();
  ctx.fillStyle = '#96652f';
  ctx.beginPath();
  ctx.roundRect(-18 * s, -34 * s, 14 * s, 6.5 * s, 3 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,58,28,0.75)';
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.roundRect(-18 * s, -34 * s, 14 * s, 16 * s, 3 * s);
  ctx.stroke();
  ctx.fillStyle = '#e8c87a';
  ctx.fillRect(-12.6 * s, -29.4 * s, 3.4 * s, 4.2 * s);
  ctx.fillStyle = '#f6ecd4';
  ctx.save();
  ctx.translate(-15.5 * s, -36.5 * s);
  ctx.rotate(-0.5);
  ctx.fillRect(-2 * s, -8 * s, 4.4 * s, 11 * s);
  ctx.fillStyle = '#d9573f';
  ctx.fillRect(-2 * s, -3.4 * s, 4.4 * s, 2 * s);
  ctx.restore();

  // Head, hood and the famous coral scarf streaming behind.
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(2 * s, -56 * s, 10.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#175a57';
  ctx.beginPath();
  ctx.arc(0, -59 * s, 12.5 * s, Math.PI * 0.85, Math.PI * 2.05);
  ctx.quadraticCurveTo(-13 * s, -46 * s, -8 * s, -44 * s);
  ctx.quadraticCurveTo(-4 * s, -54 * s, 2 * s, -55 * s);
  ctx.quadraticCurveTo(10 * s, -54 * s, 12 * s, -48 * s);
  ctx.quadraticCurveTo(14 * s, -58 * s, 8 * s, -66 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#33302e';
  ctx.beginPath();
  ctx.arc(7 * s, -56 * s, 1.8 * s, 0, Math.PI * 2);
  ctx.fill();
  // Cheek blush, a small smile, hair fringe and a hood point with tassel.
  ctx.fillStyle = 'rgba(232,120,90,0.45)';
  ctx.beginPath();
  ctx.ellipse(8.6 * s, -52.4 * s, 3.2 * s, 2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9a5a40';
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.arc(6.8 * s, -51.6 * s, 3 * s, 0.25, 1.5);
  ctx.stroke();
  ctx.fillStyle = '#5d4630';
  ctx.beginPath();
  ctx.arc(3.5 * s, -63.5 * s, 6.5 * s, Math.PI * 1.02, Math.PI * 1.78);
  ctx.quadraticCurveTo(4 * s, -58.5 * s, 9.5 * s, -61.5 * s);
  ctx.quadraticCurveTo(6 * s, -66.5 * s, 3.5 * s, -63.5 * s);
  ctx.fill();
  ctx.strokeStyle = '#175a57';
  ctx.lineWidth = 3.6 * s;
  ctx.beginPath();
  ctx.moveTo(-4 * s, -69 * s);
  ctx.quadraticCurveTo(-13 * s, -72 * s, -16 * s + Math.sin(time * 3.1) * 1.6 * s, -64 * s);
  ctx.stroke();
  ctx.fillStyle = '#e8c87a';
  ctx.beginPath();
  ctx.arc(-16 * s + Math.sin(time * 3.1) * 1.6 * s, -62.5 * s, 2.6 * s, 0, Math.PI * 2);
  ctx.fill();
  const scarfWave = Math.sin(time * 6) * 3 * s;
  ctx.fillStyle = '#e86a4e';
  ctx.beginPath();
  ctx.moveTo(-2 * s, -48 * s);
  ctx.quadraticCurveTo(-20 * s - courier.speedNow * 0.03 * s, -46 * s + scarfWave,
    -32 * s - courier.speedNow * 0.055 * s, -38 * s + scarfWave * 1.6);
  ctx.quadraticCurveTo(-18 * s, -38 * s, -4 * s, -41 * s);
  ctx.closePath();
  ctx.fill();
  // Second scarf tail, cream stripes and fringe on both ends.
  ctx.fillStyle = '#d9573f';
  ctx.beginPath();
  ctx.moveTo(-4 * s, -44 * s);
  ctx.quadraticCurveTo(-18 * s - courier.speedNow * 0.02 * s, -40 * s - scarfWave * 0.7,
    -27 * s - courier.speedNow * 0.04 * s, -31 * s - scarfWave);
  ctx.quadraticCurveTo(-15 * s, -33 * s, -5 * s, -38 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,236,212,0.85)';
  ctx.lineWidth = 2 * s;
  for (const [fx, fy] of [[-29, -37], [-24.5, -33.5]]) {
    ctx.beginPath();
    ctx.moveTo((fx - courier.speedNow * 0.05) * s, (fy + scarfWave / s) * s);
    ctx.lineTo((fx - 2.5 - courier.speedNow * 0.05) * s, (fy + 3.4 + scarfWave / s) * s);
    ctx.stroke();
  }
  ctx.fillStyle = '#d9573f';
  ctx.beginPath();
  ctx.roundRect(-8 * s, -50.5 * s, 18 * s, 7.6 * s, 3.4 * s);
  ctx.fill();
  ctx.fillStyle = '#e86a4e';
  ctx.beginPath();
  ctx.roundRect(-8 * s, -50.5 * s, 18 * s, 3.6 * s, 3 * s);
  ctx.fill();

  // Arm holding the lantern out front, swinging as she walks.
  const handX = 17 * s, handY = -34 * s + Math.sin(courier.walkPhase) * 2.4 * s;
  ctx.strokeStyle = '#1f6f6b';
  ctx.lineWidth = 7 * s;
  ctx.beginPath();
  ctx.moveTo(9 * s, -44 * s);
  ctx.quadraticCurveTo(16 * s, -40 * s, handX, handY);
  ctx.stroke();
  // Cream cuff and a small hand gripping the lantern handle.
  ctx.strokeStyle = '#f3e6cf';
  ctx.lineWidth = 7.6 * s;
  ctx.beginPath();
  ctx.moveTo(handX - 4.6 * s, handY + 1.8 * s);
  ctx.lineTo(handX - 1.4 * s, handY + 0.6 * s);
  ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(handX, handY, 3.6 * s, 0, Math.PI * 2);
  ctx.fill();
  const swing = courier.lanternSwing * 0.35 + Math.sin(time * 1.7) * 0.05;
  const lampX = handX + Math.sin(swing) * 13 * s;
  const lampY = handY + Math.cos(swing) * 15 * s;
  ctx.strokeStyle = '#5d4630';
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(lampX, lampY - 8 * s);
  ctx.stroke();
  ctx.fillStyle = '#3d4a55';
  ctx.beginPath();
  ctx.roundRect(lampX - 7 * s, lampY - 9 * s, 14 * s, 17 * s, 3 * s);
  ctx.fill();
  const lampGlow = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, 26 * s);
  lampGlow.addColorStop(0, 'rgba(255,230,160,0.95)');
  lampGlow.addColorStop(1, 'rgba(255,200,100,0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath();
  ctx.arc(lampX, lampY, 26 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffeec0';
  ctx.beginPath();
  ctx.roundRect(lampX - 4.5 * s, lampY - 6 * s, 9 * s, 11 * s, 2 * s);
  ctx.fill();
  // Flickering flame, iron frame bars, cap and base ring.
  const flicker = 1 + Math.sin(time * 11) * 0.14 + Math.sin(time * 23.7) * 0.07;
  ctx.fillStyle = '#ffb84e';
  ctx.beginPath();
  ctx.ellipse(lampX, lampY + 0.6 * s, 2.2 * s * flicker, 3.8 * s * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.ellipse(lampX, lampY + 1.4 * s, 1.1 * s, 2 * s * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2e3a42';
  ctx.lineWidth = 1.7 * s;
  for (const bx of [-4.5, 0, 4.5]) {
    ctx.beginPath();
    ctx.moveTo(lampX + bx * s, lampY - 8.6 * s);
    ctx.lineTo(lampX + bx * s, lampY + 7.6 * s);
    ctx.stroke();
  }
  ctx.fillStyle = '#2e3a42';
  ctx.beginPath();
  ctx.moveTo(lampX - 8.4 * s, lampY - 8.6 * s);
  ctx.lineTo(lampX, lampY - 14.5 * s);
  ctx.lineTo(lampX + 8.4 * s, lampY - 8.6 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(lampX - 7.6 * s, lampY + 7.2 * s, 15.2 * s, 2.8 * s);
  ctx.fillStyle = '#e8c87a';
  ctx.beginPath();
  ctx.arc(lampX, lampY - 15.4 * s, 1.9 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// The shrine fox, who has adopted the courier: trots at her heel on
// foot, rides the sail-cart's fore-deck at speed, ears up, brush tail
// streaming. One living companion no other entry's cover can match.
export function createFoxCompanion(start) {
  return {
    kind: 'fox', phase: 2.2,
    x: start.x - 64, y: start.y + 42,
    vx: 0, vy: 0, facing: start.facing,
    moving: false, riding: false, speedNow: 0,
  };
}

// Follow a heel-and-side station behind the courier; hurry when left
// behind, and if the gap ever grows absurd (a long cart run taken
// without her) she slips through the grass and reappears at heel.
export function updateFoxCompanion(fox, courier, dt, time) {
  if (courier.inCart) {
    fox.riding = true;
    fox.x = courier.x;
    fox.y = courier.y;
    fox.facing = courier.facing;
    fox.moving = false;
    fox.speedNow = courier.speedNow;
    return;
  }
  const wasRiding = fox.riding;
  fox.riding = false;
  const back = courier.facing + Math.PI;
  const side = courier.facing + Math.PI / 2;
  const idleSway = Math.sin(time * 0.7) * 10;
  const tx = courier.x + Math.cos(back) * 72 + Math.cos(side) * (46 + idleSway);
  const ty = courier.y + Math.sin(back) * 72 + Math.sin(side) * (46 + idleSway);
  const dist = Math.hypot(tx - fox.x, ty - fox.y);
  if (wasRiding || dist > 520) {
    fox.x = tx; fox.y = ty;
    fox.vx = 0; fox.vy = 0;
  } else if (dist > 14) {
    const speed = Math.min(150 + dist * 2.6, 720);
    const vx = (tx - fox.x) / dist * speed;
    const vy = (ty - fox.y) / dist * speed;
    fox.vx += (vx - fox.vx) * Math.min(1, dt * 6);
    fox.vy += (vy - fox.vy) * Math.min(1, dt * 6);
    fox.x += fox.vx * dt;
    fox.y += fox.vy * dt;
  } else {
    fox.vx *= Math.max(0, 1 - dt * 6);
    fox.vy *= Math.max(0, 1 - dt * 6);
    fox.x += fox.vx * dt;
    fox.y += fox.vy * dt;
  }
  fox.speedNow = Math.hypot(fox.vx, fox.vy);
  fox.moving = fox.speedNow > 26;
  if (fox.moving) fox.facing = Math.atan2(fox.vy, fox.vx);
  else fox.facing = courier.facing;
}

// The companion drawn a touch larger than the wild critters, with a
// teal neckerchief matching the courier's cloak so the pair reads as
// a pair even in a thumbnail.
export function drawFoxCompanion(ctx, fox, sx, sy, zoom, time) {
  drawCritter(ctx, fox, sx, sy, zoom * 1.28, time);
  const s = zoom * 1.28;
  const flip = Math.cos(fox.facing ?? 0) < 0 ? -1 : 1;
  const bob = fox.moving ? Math.abs(Math.sin(time * 7 + fox.phase)) * 2.4 * s : 0;
  ctx.save();
  ctx.translate(sx, sy - bob);
  ctx.scale(flip, 1);
  ctx.fillStyle = '#1f6f6b';
  ctx.beginPath();
  ctx.moveTo(11 * s, -27 * s);
  ctx.lineTo(23 * s, -24 * s);
  ctx.lineTo(16 * s, -13 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e86a4e';
  ctx.beginPath();
  ctx.arc(16.5 * s, -24.5 * s, 2.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// The fox seated on the sail-cart's fore-deck, drawn in cart space:
// haunches down, front paws together, ears pricked into the wind and
// the brush tail curled around her side, white tip showing.
export function drawRidingFox(ctx, s, time, speed) {
  const stream = clamp(Math.abs(speed) / 640, 0, 1);
  const earTwitch = Math.sin(time * 3.1) * 0.05;
  ctx.save();
  ctx.translate(33 * s, 18 * s);
  ctx.scale(1.24, 1.24);
  // Tail curled around the haunch, tip flicking in the slipstream.
  ctx.fillStyle = '#d96f32';
  ctx.beginPath();
  ctx.ellipse(-9 * s, 3 * s, 14 * s, 6.5 * s, 0.35 + stream * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fdf6ea';
  ctx.beginPath();
  ctx.ellipse(-19 * s - stream * 5 * s, 6 * s, 6.5 * s, 4.6 * s, 0.4, 0, Math.PI * 2);
  ctx.fill();
  // Seated body and pale chest.
  ctx.fillStyle = '#e07f3a';
  ctx.beginPath();
  ctx.ellipse(0, -6 * s, 10.5 * s, 12.5 * s, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6e3c8';
  ctx.beginPath();
  ctx.ellipse(4.5 * s, -4 * s, 6 * s, 9.5 * s, -0.1, 0, Math.PI * 2);
  ctx.fill();
  // Front legs straight down, dark paws side by side.
  ctx.strokeStyle = '#8a4a26';
  ctx.lineWidth = 3.4 * s;
  ctx.lineCap = 'round';
  for (const lx of [3.5, 8]) {
    ctx.beginPath();
    ctx.moveTo(lx * s, -2 * s);
    ctx.lineTo(lx * s, 7.5 * s);
    ctx.stroke();
  }
  // Head, tall ears leaned into the wind, narrow muzzle.
  ctx.fillStyle = '#e07f3a';
  for (const ex of [-3, 4]) {
    ctx.save();
    ctx.translate(ex * s, -24 * s);
    ctx.rotate(-stream * 0.22 + earTwitch);
    ctx.beginPath();
    ctx.moveTo(-3.6 * s, 2 * s);
    ctx.lineTo(0, -13 * s);
    ctx.lineTo(4.4 * s, 1.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7a3c1e';
    ctx.beginPath();
    ctx.moveTo(-1.4 * s, 0);
    ctx.lineTo(0, -8.5 * s);
    ctx.lineTo(2.2 * s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e07f3a';
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(2 * s, -19 * s, 9 * s, 7.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fdf6ea';
  ctx.beginPath();
  ctx.moveTo(6 * s, -16.5 * s);
  ctx.quadraticCurveTo(16 * s, -15.5 * s, 17 * s, -12.5 * s);
  ctx.quadraticCurveTo(11 * s, -9.5 * s, 4.5 * s, -11 * s);
  ctx.quadraticCurveTo(1.5 * s, -14.5 * s, 6 * s, -16.5 * s);
  ctx.fill();
  ctx.fillStyle = '#33302e';
  ctx.beginPath();
  ctx.ellipse(16.5 * s, -13 * s, 2.1 * s, 1.7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(6.5 * s, -20 * s, 1.8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(7.1 * s, -20.6 * s, 0.65 * s, 0, Math.PI * 2);
  ctx.fill();
  // Teal neckerchief, knot streaming back.
  ctx.fillStyle = '#1f6f6b';
  ctx.beginPath();
  ctx.moveTo(-5 * s, -13.5 * s);
  ctx.lineTo(8 * s, -12 * s);
  ctx.lineTo(1 * s, -3.5 * s);
  ctx.closePath();
  ctx.fill();
  const scarfWave = Math.sin(time * 8) * 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(-4 * s, -12 * s);
  ctx.quadraticCurveTo((-12 - stream * 10) * s, -11 * s + scarfWave,
    (-17 - stream * 14) * s, -7 * s + scarfWave * 1.4);
  ctx.quadraticCurveTo((-9 - stream * 6) * s, -6.5 * s, -3 * s, -8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Villagers, sheep and deer that make the island feel lived in.
export function createCritters() {
  const critters = [];
  const villagerSpots = [
    [1620, 2400], [1740, 2360], [1850, 2410], [2200, 1940], [2290, 1980], [1560, 2460],
  ];
  villagerSpots.forEach(([x, y], i) => critters.push({
    kind: 'villager', homeX: x, homeY: y, x, y, phase: i * 1.7,
    hue: [16, 200, 90, 320, 45, 260][i % 6], radius: 90,
  }));
  for (let i = 0; i < 9; i++) {
    critters.push({
      kind: 'sheep', homeX: 2050 + (i % 3) * 130, homeY: 1620 + Math.floor(i / 3) * 110,
      x: 2050 + (i % 3) * 130, y: 1620 + Math.floor(i / 3) * 110,
      phase: i * 2.3, radius: 150,
    });
  }
  for (let i = 0; i < 6; i++) {
    critters.push({
      kind: 'deer', homeX: 1120 + i * 90, homeY: 1180 + (i % 2) * 160,
      x: 1120 + i * 90, y: 1180 + (i % 2) * 160, phase: i * 3.1, radius: 190,
    });
  }
  // No wild fox here: the shrine fox travels with the courier now
  // (see createFoxCompanion), so she is never in two places at once.
  return critters;
}

export function updateCritters(critters, time, dt) {
  for (const c of critters) {
    const wander = time * 0.14 + c.phase;
    const tx = c.homeX + Math.sin(wander) * c.radius;
    const ty = c.homeY + Math.cos(wander * 0.83) * c.radius * 0.6;
    c.vx = (tx - c.x) * Math.min(1, dt * 0.8);
    c.vy = (ty - c.y) * Math.min(1, dt * 0.8);
    c.x += c.vx;
    c.y += c.vy;
    c.moving = Math.hypot(c.vx, c.vy) > 0.14;
    if (c.moving) c.facing = Math.atan2(c.vy, c.vx);
  }
}

export function drawCritter(ctx, c, sx, sy, zoom, time) {
  const s = zoom;
  ctx.fillStyle = 'rgba(24,36,30,0.25)';
  ctx.beginPath();
  ctx.ellipse(sx + 4 * s, sy + 2 * s, 13 * s, 4.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const flip = Math.cos(c.facing ?? 0) < 0 ? -1 : 1;
  const bob = c.moving ? Math.abs(Math.sin(time * 7 + c.phase)) * 2.4 * s : 0;
  ctx.save();
  ctx.translate(sx, sy - bob);
  ctx.scale(flip, 1);
  if (c.kind === 'villager') {
    ctx.fillStyle = `hsl(${c.hue}, 45%, 42%)`;
    ctx.beginPath();
    ctx.moveTo(-9 * s, 0);
    ctx.quadraticCurveTo(-11 * s, -26 * s, 0, -30 * s);
    ctx.quadraticCurveTo(11 * s, -26 * s, 9 * s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath();
    ctx.arc(1 * s, -37 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8d9a8'; // straw hat
    ctx.beginPath();
    ctx.ellipse(1 * s, -43 * s, 13 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(1 * s, -44 * s, 7 * s, Math.PI, 0);
    ctx.fill();
  } else if (c.kind === 'sheep') {
    ctx.strokeStyle = '#5d5248';
    ctx.lineWidth = 3.4 * s;
    for (const lx of [-9, 8]) {
      ctx.beginPath();
      ctx.moveTo(lx * s, -10 * s);
      ctx.lineTo(lx * s + (c.moving ? Math.sin(time * 8 + c.phase) * 3 * s : 0), 0);
      ctx.stroke();
    }
    ctx.fillStyle = '#f6f1e4';
    for (const [bx, by, r] of [[-10, -18, 11], [2, -23, 13], [12, -17, 10]]) {
      ctx.beginPath();
      ctx.arc(bx * s, by * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#5d5248';
    ctx.beginPath();
    ctx.ellipse(20 * s, -19 * s, 7 * s, 5.5 * s, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.kind === 'fox') {
    // A small orange fox: big brush tail with a white tip, white chest,
    // dark stockings, trotting legs and a tail that waves as it goes.
    const trot = c.moving ? Math.sin(time * 10 + c.phase) : 0;
    const tailWave = Math.sin(time * 2.6 + c.phase) * 0.16;
    ctx.strokeStyle = '#8a4a26';
    ctx.lineWidth = 3.6 * s;
    ctx.lineCap = 'round';
    for (const [lx, ph] of [[-11, 0], [10, Math.PI]]) {
      ctx.beginPath();
      ctx.moveTo(lx * s, -13 * s);
      ctx.lineTo((lx + trot * 4 * Math.cos(ph)) * s, 0);
      ctx.stroke();
    }
    // Brush tail, sweeping up behind.
    ctx.save();
    ctx.translate(-15 * s, -20 * s);
    ctx.rotate(-0.5 + tailWave);
    ctx.fillStyle = '#d96f32';
    ctx.beginPath();
    ctx.ellipse(-13 * s, 0, 17 * s, 8.5 * s, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fdf6ea'; // white tip
    ctx.beginPath();
    ctx.ellipse(-26 * s, -3.5 * s, 8 * s, 6 * s, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#e07f3a'; // body
    ctx.beginPath();
    ctx.ellipse(0, -19 * s, 19 * s, 10.5 * s, -0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6e3c8'; // pale belly and chest
    ctx.beginPath();
    ctx.ellipse(7 * s, -13.5 * s, 12 * s, 6 * s, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // Head with tall ears and a narrow muzzle.
    ctx.fillStyle = '#e07f3a';
    for (const ex of [15, 23]) {
      ctx.beginPath();
      ctx.moveTo((ex - 4) * s, -34 * s);
      ctx.lineTo(ex * s, -50 * s);
      ctx.lineTo((ex + 5) * s, -33 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7a3c1e';
      ctx.beginPath();
      ctx.moveTo((ex - 1.5) * s, -36 * s);
      ctx.lineTo(ex * s, -45 * s);
      ctx.lineTo((ex + 2.5) * s, -35 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e07f3a';
    }
    ctx.beginPath();
    ctx.ellipse(20 * s, -30 * s, 10.5 * s, 8.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fdf6ea'; // muzzle and cheek ruff
    ctx.beginPath();
    ctx.moveTo(24 * s, -27 * s);
    ctx.quadraticCurveTo(36 * s, -26 * s, 37 * s, -22.5 * s);
    ctx.quadraticCurveTo(30 * s, -19 * s, 22 * s, -21 * s);
    ctx.quadraticCurveTo(18 * s, -25 * s, 24 * s, -27 * s);
    ctx.fill();
    ctx.fillStyle = '#33302e'; // nose and eye
    ctx.beginPath();
    ctx.ellipse(36.5 * s, -23.5 * s, 2.4 * s, 1.9 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(24 * s, -31 * s, 1.9 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(24.7 * s, -31.7 * s, 0.7 * s, 0, Math.PI * 2);
    ctx.fill();
  } else { // deer
    ctx.strokeStyle = '#8a5f3a';
    ctx.lineWidth = 3.6 * s;
    ctx.lineCap = 'round';
    for (const lx of [-11, 10]) {
      ctx.beginPath();
      ctx.moveTo(lx * s, -16 * s);
      ctx.lineTo(lx * s + (c.moving ? Math.sin(time * 9 + c.phase) * 4 * s : 0), 0);
      ctx.stroke();
    }
    ctx.fillStyle = '#a8763e';
    ctx.beginPath();
    ctx.ellipse(0, -24 * s, 19 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6efe0';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc((-10 + i * 7) * s, (-27 + (i % 2) * 6) * s, 2.2 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#a8763e';
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.moveTo(15 * s, -28 * s);
    ctx.lineTo(23 * s, -42 * s);
    ctx.stroke();
    ctx.fillStyle = '#a8763e';
    ctx.beginPath();
    ctx.ellipse(26 * s, -44 * s, 8 * s, 5.5 * s, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 2.4 * s;
    for (const spread of [-0.5, 0.1]) {
      ctx.beginPath();
      ctx.moveTo(23 * s, -48 * s);
      ctx.quadraticCurveTo((19 + spread * 8) * s, -58 * s, (15 + spread * 14) * s, -62 * s);
      ctx.stroke();
    }
  }
  ctx.restore();
}
