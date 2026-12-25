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
  const s = zoom * 1.44;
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
    ctx.beginPath();
    ctx.moveTo(side * 5 * s, -22 * s);
    ctx.lineTo(side * 6 * s + legSwing * side, -3 * s);
    ctx.stroke();
    ctx.fillStyle = '#5d4630';
    ctx.beginPath();
    ctx.ellipse(side * 6 * s + legSwing * side + 3 * s, -2 * s, 6 * s, 3.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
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
  ctx.fillStyle = '#f3e6cf';
  ctx.beginPath();
  ctx.moveTo(-15 * s + cloakSway, -6 * s);
  ctx.quadraticCurveTo(0, -11 * s, 15 * s, -6 * s);
  ctx.lineTo(14 * s, -11 * s);
  ctx.quadraticCurveTo(0, -16 * s, -14 * s + cloakSway, -11 * s);
  ctx.closePath();
  ctx.fill();
  // Satchel with the beacon-lighting kit.
  ctx.fillStyle = '#b07a3f';
  ctx.beginPath();
  ctx.roundRect(-17 * s, -34 * s, 13 * s, 15 * s, 3 * s);
  ctx.fill();
  ctx.fillStyle = '#8a5f30';
  ctx.fillRect(-17 * s, -34 * s, 13 * s, 5 * s);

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
  const scarfWave = Math.sin(time * 6) * 3 * s;
  ctx.fillStyle = '#e86a4e';
  ctx.beginPath();
  ctx.moveTo(-2 * s, -48 * s);
  ctx.quadraticCurveTo(-20 * s - courier.speedNow * 0.03 * s, -46 * s + scarfWave,
    -32 * s - courier.speedNow * 0.055 * s, -38 * s + scarfWave * 1.6);
  ctx.quadraticCurveTo(-18 * s, -38 * s, -4 * s, -41 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d9573f';
  ctx.fillRect(-8 * s, -50 * s, 17 * s, 7 * s);

  // Arm holding the lantern out front, swinging as she walks.
  const handX = 17 * s, handY = -34 * s + Math.sin(courier.walkPhase) * 2.4 * s;
  ctx.strokeStyle = '#1f6f6b';
  ctx.lineWidth = 7 * s;
  ctx.beginPath();
  ctx.moveTo(9 * s, -44 * s);
  ctx.quadraticCurveTo(16 * s, -40 * s, handX, handY);
  ctx.stroke();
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
