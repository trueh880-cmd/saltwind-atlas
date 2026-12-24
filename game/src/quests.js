// quests.js — the courier's commission: relight five beacons before
// nightfall, gather wind shards for extra daylight, and earn a title.

import { BEACONS, makeSeededRandom, distanceBetween, clamp } from './world-data.js';
import { biomeAt, distanceToRoad } from './terrain.js';

export const DAY_LENGTH_SECONDS = 190; // dawn to nightfall; the route
// itself takes under a minute at a run, so the sun is a real deadline
// for a first-time courier who stops to explore.

export function createQuestState() {
  return {
    lit: new Set(),
    targetId: null,
    shards: 0,
    shardsTotal: 0,
    startedAt: null,
    finishedAt: null,
    won: false,
    nightFell: false,
    message: null,       // {title, body, until} toast shown in the HUD
    lighting: null,      // {beaconId, progress} while a beacon catches fire
    discoveries: new Set(),
  };
}

// Wind shards: glinting motes scattered along roads and beauty spots.
// Each one buys the courier a little more daylight.
export function scatterWindShards() {
  const rand = makeSeededRandom(24680);
  const shards = [];
  let guard = 0;
  while (shards.length < 26 && guard++ < 6000) {
    const x = 260 + rand() * 3680, y = 260 + rand() * 2480;
    const biome = biomeAt(x, y);
    if (biome === 'deepwater' || biome === 'shallows') continue;
    const nearRoad = distanceToRoad(x, y) < 150;
    if (!nearRoad && rand() > 0.35) continue;
    if (shards.some(s => distanceBetween(s.x, s.y, x, y) < 240)) continue;
    shards.push({ x, y, taken: false, phase: rand() * Math.PI * 2 });
  }
  return shards;
}

export function nearestUnlitBeacon(quest, x, y) {
  let best = null, bestDist = Infinity;
  for (const beacon of BEACONS) {
    if (quest.lit.has(beacon.id)) continue;
    const d = distanceBetween(x, y, beacon.x, beacon.y);
    if (d < bestDist) { bestDist = d; best = beacon; }
  }
  return best ? { beacon: best, distance: bestDist } : null;
}

export function currentTarget(quest, x, y) {
  const chosen = BEACONS.find(b => b.id === quest.targetId && !quest.lit.has(b.id));
  if (chosen) return { beacon: chosen, distance: distanceBetween(x, y, chosen.x, chosen.y) };
  return nearestUnlitBeacon(quest, x, y);
}

// Begin lighting a beacon; returns true when the flame catches.
export function updateLighting(quest, dt) {
  if (!quest.lighting) return false;
  quest.lighting.progress += dt / 1.6;
  if (quest.lighting.progress < 1) return false;
  const beacon = BEACONS.find(b => b.id === quest.lighting.beaconId);
  quest.lit.add(beacon.id);
  quest.lighting = null;
  quest.targetId = null;
  if (quest.lit.size >= BEACONS.length) {
    quest.won = true;
    quest.finishedAt = performance.now() / 1000;
  }
  return beacon;
}

export function showToast(quest, title, body, now, seconds = 4.2) {
  quest.message = { title, body, until: now + seconds };
}

// Score and courier title for the win / nightfall screen.
export function questScore(quest, elapsedSeconds) {
  const beaconPoints = quest.lit.size * 400;
  const shardPoints = quest.shards * 35;
  const timeBonus = quest.won ? Math.max(0, Math.round((DAY_LENGTH_SECONDS - elapsedSeconds) * 2)) : 0;
  return beaconPoints + shardPoints + timeBonus;
}

export function courierTitle(quest, elapsedSeconds) {
  if (!quest.won) return quest.lit.size >= 3 ? 'Keeper of Three Flames' : 'Lantern Apprentice';
  if (elapsedSeconds < 85) return 'Swiftwind, First Courier of Saltwind';
  if (elapsedSeconds < 135) return 'Beaconkeeper of the Saltwind Atlas';
  return 'Lantern-Courier, Friend of the Fleet';
}

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function formatDistance(worldUnits) {
  const metres = Math.round(worldUnits / 4);
  return metres >= 1000 ? `${(metres / 1000).toFixed(1)} km` : `${metres} m`;
}

// Sun position 0..1 across the day; lightLevel 0 = full night.
export function daylightAt(dayProgress) {
  const sunHeight = Math.sin(clamp(dayProgress, 0, 1.08) * Math.PI);
  return {
    sunHeight,
    lightLevel: clamp(1 - sunHeight, 0, 1), // how dark it is
    golden: clamp(1 - Math.abs(dayProgress - 0.82) * 5.2, 0, 1)
      + clamp(1 - Math.abs(dayProgress - 0.06) * 6, 0, 1),
  };
}
