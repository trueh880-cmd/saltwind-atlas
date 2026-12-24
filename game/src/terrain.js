// terrain.js — Saltwind's shape: heightfield, biomes, water, roads, and the
// pre-rendered painterly ground the whole game stands on.

import { WORLD, ROADS, HOUSES, makeSeededRandom, clamp, lerp, smoothstep } from './world-data.js';

// --- deterministic value noise ---------------------------------------------
function hashGrid(ix, iy) {
  let n = (ix * 374761393 + iy * 668265263) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

export function valueNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hashGrid(ix, iy), b = hashGrid(ix + 1, iy);
  const c = hashGrid(ix, iy + 1), d = hashGrid(ix + 1, iy + 1);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
}

export function fbmNoise(x, y) {
  return valueNoise(x, y) * 0.55 + valueNoise(x * 2.13, y * 2.13) * 0.3
    + valueNoise(x * 4.7, y * 4.7) * 0.15;
}

// --- heightfield ------------------------------------------------------------
const HILLS = [
  { x: 1480, y: 560, r: 560, amp: 0.85 },   // Mount Vesper, snowcap shrine
  { x: 3630, y: 610, r: 520, amp: 0.55 },   // Stormperch cliffs
  { x: 3350, y: 1250, r: 700, amp: 0.34 },  // eastern dune ridge
  { x: 1050, y: 1350, r: 650, amp: 0.30 },  // Hushpine highland
  { x: 2500, y: 2250, r: 760, amp: 0.20 },  // south bluff
  { x: 2100, y: 1500, r: 900, amp: 0.16 },  // gentle island heart
];

export function heightAt(x, y) {
  const dx = (x - WORLD.width / 2) / 1980;
  const dy = (y - WORLD.height / 2) / 1330;
  const angle = Math.atan2(dy, dx);
  const wobble = Math.sin(angle * 3 + 1.2) * 0.055 + Math.sin(angle * 5 - 0.6) * 0.04
    + Math.sin(angle * 8 + 2.4) * 0.02;
  const coast = 1 - Math.hypot(dx, dy) + wobble;
  let h = coast * 0.62 - 0.10;
  for (const hill of HILLS) {
    const d = Math.hypot(x - hill.x, y - hill.y) / hill.r;
    if (d < 2.2) h += hill.amp * Math.exp(-d * d * 1.35) * smoothstep(-0.25, 0.25, coast);
  }
  h += (fbmNoise(x / 340, y / 340) - 0.5) * 0.13 * smoothstep(-0.1, 0.35, coast);
  // Roads are built up on embankments and stone causeways, so every road
  // on the map is dry underfoot — the lighthouse causeway and the north
  // ridge path included. Without this they dip through the shallows.
  const roadDist = roadDistanceNear(x, y);
  if (roadDist < 120) {
    const blend = smoothstep(120, 42, roadDist);
    h = lerp(h, Math.max(h, 0.165), blend);
  }
  return h;
}

export const WATER_LEVEL = 0.10;

export function isWater(x, y) {
  return heightAt(x, y) < WATER_LEVEL;
}

// Biome names drive ground colour, tree scatter and where the cart can roll.
export function biomeAt(x, y) {
  const h = heightAt(x, y);
  if (h < WATER_LEVEL) return h < 0.0 ? 'deepwater' : 'shallows';
  if (h < 0.155) return 'sand';
  if (h > 0.88) return 'snow';
  if (h > 0.72) return 'rock';
  const dry = smoothstep(2620, 3220, x) * (1 - smoothstep(0.46, 0.66, h));
  if (dry > 0.36 && fbmNoise(x / 500 + 9, y / 500) > 0.27) return 'dunes';
  const woods = fbmNoise(x / 620 + 31, y / 620 + 7);
  const forestBand = smoothstep(0.18, 0.34, h) * (1 - smoothstep(0.66, 0.82, h));
  if (woods > 0.625 && forestBand > 0.35) return 'forest';
  return 'meadow';
}

// --- roads ------------------------------------------------------------------
// Sample every road polyline into points once; used for painting the road,
// for the cart's road grip, and for quest route guidance.
export const ROAD_POINTS = [];
for (const road of ROADS) {
  for (let i = 0; i < road.length - 1; i++) {
    const [ax, ay] = road[i], [bx, by] = road[i + 1];
    const steps = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 26));
    for (let s = 0; s < steps; s++) {
      ROAD_POINTS.push({ x: lerp(ax, bx, s / steps), y: lerp(ay, by, s / steps) });
    }
  }
  ROAD_POINTS.push({ x: road[road.length - 1][0], y: road[road.length - 1][1] });
}

// Spatial grid over the road points so heightAt can ask "how near is a
// road?" without scanning every point for every painted cell.
const ROAD_GRID_CELL = 160;
const ROAD_GRID = new Map();
for (const p of ROAD_POINTS) {
  const key = `${Math.floor(p.x / ROAD_GRID_CELL)},${Math.floor(p.y / ROAD_GRID_CELL)}`;
  if (!ROAD_GRID.has(key)) ROAD_GRID.set(key, []);
  ROAD_GRID.get(key).push(p);
}

// Distance to the nearest road point, exact within 120 units (all the
// embankment in heightAt needs); Infinity when no road is that close.
function roadDistanceNear(x, y) {
  const cx = Math.floor(x / ROAD_GRID_CELL), cy = Math.floor(y / ROAD_GRID_CELL);
  let best = Infinity;
  for (let gx = cx - 1; gx <= cx + 1; gx++) {
    for (let gy = cy - 1; gy <= cy + 1; gy++) {
      const bucket = ROAD_GRID.get(`${gx},${gy}`);
      if (!bucket) continue;
      for (const p of bucket) {
        const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (d < best) best = d;
      }
    }
  }
  return Math.sqrt(best);
}

export function distanceToRoad(x, y) {
  let best = Infinity;
  for (const p of ROAD_POINTS) {
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

// --- ground painting ----------------------------------------------------------
const BIOME_COLORS = {
  deepwater: ['#1d4e63', '#256077', '#1a465c'],
  shallows: ['#3d8b96', '#4ba0a4', '#357e8c'],
  sand: ['#ecd9a8', '#e4cd94', '#f2e2b6'],
  dunes: ['#e8c98d', '#dfba76', '#f0d69e'],
  meadow: ['#7fae56', '#8fbc60', '#74a24e'],
  forest: ['#5d8a4c', '#679653', '#548044'],
  rock: ['#8d8578', '#7e7668', '#9a9284'],
  snow: ['#f4f1e8', '#e9e6da', '#fbf8f0'],
};

function groundColor(biome, x, y) {
  const palette = BIOME_COLORS[biome];
  const pick = fbmNoise(x / 150 + 55, y / 150 + 13);
  const base = palette[pick < 0.38 ? 0 : pick < 0.72 ? 1 : 2];
  return base;
}

// Paint the whole island once onto an offscreen canvas. The live renderer
// blits the visible slice each frame; the minimap shrinks the same canvas.
// 0.9 scale with 6-unit cells keeps the shoreline smooth at game zoom
// without the memory of a full-scale island (3780x2700, ~41 MB RGBA).
export const TERRAIN_SCALE = 0.9;

export function paintTerrainCanvas(scale = TERRAIN_SCALE) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(WORLD.width * scale);
  canvas.height = Math.round(WORLD.height * scale);
  const ctx = canvas.getContext('2d');
  const cell = 6; // world units per painted cell
  for (let y = 0; y < WORLD.height; y += cell) {
    for (let x = 0; x < WORLD.width; x += cell) {
      const biome = biomeAt(x + cell / 2, y + cell / 2);
      ctx.fillStyle = groundColor(biome, x, y);
      ctx.fillRect(x * scale - 1, y * scale - 1, cell * scale + 2, cell * scale + 2);
    }
  }
  paintSoftPatches(ctx, scale);
  paintFarmFields(ctx, scale);
  paintRoads(ctx, scale);
  paintShoreBlend(ctx, scale);
  paintShoreFoam(ctx, scale);
  paintGroundDetail(ctx, scale);
  return canvas;
}

// A height-blended band along the waterline: sand and foam wash over the
// cell edges with alpha from the heightfield itself, so the coast reads
// as a smooth curve instead of painted steps.
function paintShoreBlend(ctx, scale) {
  const cell = 6;
  for (let y = 0; y < WORLD.height; y += cell) {
    for (let x = 0; x < WORLD.width; x += cell) {
      const h = heightAt(x + cell / 2, y + cell / 2);
      if (h < WATER_LEVEL - 0.045 || h > WATER_LEVEL + 0.055) continue;
      // 0 at the deep edge of the band, 1 at the dry edge.
      const t = (h - (WATER_LEVEL - 0.045)) / 0.1;
      const foam = Math.exp(-Math.pow((t - 0.45) / 0.16, 2));
      ctx.fillStyle = `rgba(244,236,205,${(0.16 + foam * 0.5).toFixed(3)})`;
      ctx.fillRect(x * scale - 1, y * scale - 1, cell * scale + 2, cell * scale + 2);
      if (t > 0.45) {
        ctx.fillStyle = `rgba(236,217,168,${((t - 0.45) * 0.55).toFixed(3)})`;
        ctx.fillRect(x * scale - 1, y * scale - 1, cell * scale + 2, cell * scale + 2);
      }
    }
  }
}

// Large translucent colour washes so biomes melt into each other.
function paintSoftPatches(ctx, scale) {
  const rand = makeSeededRandom(7101);
  for (let i = 0; i < 520; i++) {
    const x = rand() * WORLD.width, y = rand() * WORLD.height;
    const biome = biomeAt(x, y);
    if (biome === 'deepwater') continue;
    const r = (60 + rand() * 190) * scale;
    const grad = ctx.createRadialGradient(x * scale, y * scale, 0, x * scale, y * scale, r);
    const tint = biome === 'meadow' || biome === 'forest'
      ? (rand() > 0.5 ? 'rgba(214,230,140,0.10)' : 'rgba(46,90,44,0.10)')
      : biome === 'sand' || biome === 'dunes' ? 'rgba(255,240,200,0.12)'
      : biome === 'shallows' ? 'rgba(190,240,235,0.10)' : 'rgba(255,255,255,0.08)';
    grad.addColorStop(0, tint);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x * scale, y * scale, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Striped barley and lavender fields around Barleycorn Village. The
// lavender is planted in mounded rows so it reads as a crop, not a slab.
function paintFarmFields(ctx, scale) {
  const fields = [
    { x: 2020, y: 1760, w: 300, h: 170, a: -0.24, c1: '#d9b95c', c2: '#c9a94a' },
    { x: 2480, y: 1960, w: 270, h: 160, a: 0.18, kind: 'lavender' },
    { x: 2060, y: 2050, w: 240, h: 140, a: 0.1, c1: '#a8c46a', c2: '#96b258' },
    { x: 2620, y: 1660, w: 230, h: 130, a: -0.4, c1: '#d9b95c', c2: '#cdb052' },
  ];
  const rand = makeSeededRandom(5150);
  for (const f of fields) {
    ctx.save();
    ctx.translate(f.x * scale, f.y * scale);
    ctx.rotate(f.a);
    const w = f.w * scale, h = f.h * scale;
    if (f.kind === 'lavender') {
      ctx.fillStyle = '#7c6a9e'; // tilled violet soil between the rows
      ctx.fillRect(-w / 2, -h / 2, w, h);
      const rowGap = 17 * scale;
      let row = 0;
      for (let ry = -h / 2 + rowGap / 2; ry < h / 2; ry += rowGap, row++) {
        ctx.fillStyle = 'rgba(70,54,96,0.55)';
        ctx.fillRect(-w / 2, ry + 4.5 * scale, w, 3 * scale);
        const offset = (row % 2) * 9 * scale;
        for (let rx = -w / 2 + 8 * scale + offset; rx < w / 2 - 4 * scale; rx += 18 * scale) {
          const tone = rand();
          ctx.fillStyle = tone < 0.4 ? '#9d86c4' : tone < 0.75 ? '#ac97d2' : '#8a72b4';
          ctx.beginPath();
          ctx.ellipse(rx, ry, 8.5 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(216,200,240,0.8)'; // pale flower heads
          for (let d = 0; d < 3; d++) {
            ctx.beginPath();
            ctx.arc(rx + (rand() - 0.5) * 11 * scale, ry - 2.5 * scale + (rand() - 0.5) * 4 * scale,
              1.7 * scale, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    } else {
      ctx.fillStyle = f.c1;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = f.c2;
      for (let sx = -w / 2; sx < w / 2; sx += 9 * scale) {
        ctx.fillRect(sx, -h / 2, 4.5 * scale, h);
      }
    }
    ctx.strokeStyle = 'rgba(90,70,40,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

function strokeRoadPath(ctx, road, scale, width, style) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width * scale;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(road[0][0] * scale, road[0][1] * scale);
  for (let i = 1; i < road.length - 1; i++) {
    const mx = (road[i][0] + road[i + 1][0]) / 2, my = (road[i][1] + road[i + 1][1]) / 2;
    ctx.quadraticCurveTo(road[i][0] * scale, road[i][1] * scale, mx * scale, my * scale);
  }
  const last = road[road.length - 1];
  ctx.lineTo(last[0] * scale, last[1] * scale);
  ctx.stroke();
}

function paintRoads(ctx, scale) {
  for (const road of ROADS) strokeRoadPath(ctx, road, scale, 34, 'rgba(146,116,74,0.55)');
  for (const road of ROADS) strokeRoadPath(ctx, road, scale, 25, '#d9bd8a');
  for (const road of ROADS) strokeRoadPath(ctx, road, scale, 17, '#e6cd9c');
  // Worn centre line of pale dust.
  ctx.setLineDash([14 * scale, 20 * scale]);
  for (const road of ROADS) strokeRoadPath(ctx, road, scale, 3.5, 'rgba(250,240,214,0.8)');
  ctx.setLineDash([]);
}

// A pale foam lace where shallows meet sand.
function paintShoreFoam(ctx, scale) {
  const rand = makeSeededRandom(4242);
  ctx.fillStyle = 'rgba(250,252,246,0.75)';
  for (let i = 0; i < 2600; i++) {
    const x = rand() * WORLD.width, y = rand() * WORLD.height;
    const h = heightAt(x, y);
    if (h > WATER_LEVEL - 0.035 && h < WATER_LEVEL + 0.012) {
      const r = (3 + rand() * 9) * scale;
      ctx.beginPath();
      ctx.ellipse(x * scale, y * scale, r * 1.7, r * 0.55, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Grass tufts, flower flecks and dune ripples baked into the ground.
function paintGroundDetail(ctx, scale) {
  const rand = makeSeededRandom(90210);
  for (let i = 0; i < 9000; i++) {
    const x = rand() * WORLD.width, y = rand() * WORLD.height;
    const biome = biomeAt(x, y);
    if (biome === 'meadow' || biome === 'forest') {
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(52,96,40,0.5)' : 'rgba(190,220,120,0.45)';
      ctx.lineWidth = 1.6 * scale;
      const gx = x * scale, gy = y * scale, lean = (rand() - 0.5) * 6 * scale;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + lean, gy - (7 + rand() * 8) * scale);
      ctx.stroke();
      if (rand() > 0.93) { // a flower fleck
        ctx.fillStyle = ['#f6e27a', '#f2a7c3', '#ffffff', '#c3a6e8'][Math.floor(rand() * 4)];
        ctx.beginPath();
        ctx.arc(gx + lean, gy - 9 * scale, 2.6 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (biome === 'dunes' || biome === 'sand') {
      ctx.strokeStyle = 'rgba(190,150,90,0.35)';
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.arc(x * scale, y * scale, (10 + rand() * 22) * scale, 0.2, Math.PI - 0.4);
      ctx.stroke();
    }
  }
  // Town squares: packed earth under the house clusters.
  for (const [hx, hy] of HOUSES) {
    const grad = ctx.createRadialGradient(hx * scale, hy * scale, 0, hx * scale, hy * scale, 95 * scale);
    grad.addColorStop(0, 'rgba(216,190,140,0.5)');
    grad.addColorStop(1, 'rgba(216,190,140,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(hx * scale, hy * scale, 95 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Can the courier (or cart) stand here? Water and steep rock say no.
export function isWalkable(x, y, forCart = false) {
  const h = heightAt(x, y);
  if (h < WATER_LEVEL + 0.008) return false;
  if (forCart && h > 0.78) return false;
  if (h > 1.25) return false;
  return true;
}

export function groundSpeedFactor(x, y, onRoad) {
  if (onRoad) return 1.18;
  const biome = biomeAt(x, y);
  if (biome === 'sand' || biome === 'dunes') return 0.82;
  if (biome === 'forest') return 0.9;
  if (biome === 'snow' || biome === 'rock') return 0.78;
  return 1;
}

export { clamp };
