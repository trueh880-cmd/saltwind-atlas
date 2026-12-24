// world-data.js — the island of Saltwind: dimensions, landmarks, beacons,
// roads, villages and every named place the courier can discover.
// Pure data plus a seeded random generator; no drawing happens here.

export const WORLD = { width: 4200, height: 3000, name: 'Saltwind Isle' };

export const START = { x: 1780, y: 2310, facing: -0.6 };

// The five beacons the lantern-courier must relight before nightfall.
export const BEACONS = [
  { id: 'lighthouse', name: 'Gullcry Lighthouse', kind: 'lighthouse', x: 1080, y: 2260,
    blurb: 'Its lamp guides the fishing fleet home.' },
  { id: 'windmill', name: 'Barleycorn Windmill', kind: 'windmill', x: 2380, y: 1800,
    blurb: 'The miller hangs a lantern in the sail loft.' },
  { id: 'arch', name: 'The Whispering Arch', kind: 'arch', x: 3380, y: 1400,
    blurb: 'Wind through the stones hums a low note.' },
  { id: 'cliff', name: 'Stormperch Beacon', kind: 'cliff', x: 3630, y: 610,
    blurb: 'A cliff-top brazier above the north swell.' },
  { id: 'shrine', name: 'Snowcap Shrine', kind: 'shrine', x: 1480, y: 620,
    blurb: 'Pilgrims leave paper stars for the climb.' },
];

// Named places that are not beacons: towns, farms and points of interest.
export const PLACES = [
  { id: 'harbor', name: 'Lanternwick Harbor', kind: 'harbor', x: 1680, y: 2420 },
  { id: 'millvillage', name: 'Barleycorn Village', kind: 'village', x: 2220, y: 1960 },
  { id: 'pinewood', name: 'The Hushpine Wood', kind: 'forest', x: 1180, y: 1280 },
  { id: 'dunes', name: 'The Singing Dunes', kind: 'dunes', x: 3300, y: 1650 },
  { id: 'peak', name: 'Mount Vesper', kind: 'peak', x: 1480, y: 520 },
  { id: 'cove', name: 'Mermaid Cove', kind: 'cove', x: 2860, y: 2480 },
];

// Roads as waypoint polylines. The courier route (quest guidance) follows
// these; the sail-cart rolls faster on them.
export const ROADS = [
  // Harbor road west to the lighthouse point.
  [[1780, 2330], [1560, 2360], [1340, 2330], [1180, 2290], [1080, 2260]],
  // The great north road: harbor -> village -> windmill.
  [[1780, 2330], [1960, 2190], [2110, 2060], [2220, 1960], [2310, 1880], [2380, 1800]],
  // East road: windmill -> dunes -> stone arch.
  [[2380, 1800], [2660, 1740], [2960, 1620], [3200, 1500], [3380, 1400]],
  // Cliff path: arch -> stormperch.
  [[3380, 1400], [3520, 1120], [3600, 860], [3630, 610]],
  // Pilgrim path: windmill -> pinewood -> snowcap shrine.
  [[2380, 1800], [2080, 1520], [1780, 1240], [1600, 950], [1480, 620]],
  // Shrine ridge east to the cliff beacon (the hard, beautiful way).
  [[1480, 620], [2050, 560], [2720, 540], [3300, 560], [3630, 610]],
  // Cove lane: harbor east along the south shore.
  [[1780, 2330], [2180, 2400], [2560, 2460], [2860, 2480]],
];

// House clusters: [x, y, roofHue] around the harbor and the mill village.
export const HOUSES = [
  [1560, 2380, 8], [1630, 2330, 18], [1710, 2370, 4], [1600, 2470, 26],
  [1760, 2420, 12], [1840, 2370, 32], [1900, 2440, 6], [1500, 2440, 20],
  [1960, 2360, 14], [1680, 2520, 24], [2150, 2000, 30], [2260, 1920, 10],
  [2180, 1880, 38], [2300, 2020, 16], [2090, 1940, 22], [2440, 1900, 28],
];

// Where the two sail-carts wait to be driven.
export const CART_SPAWNS = [
  { x: 1860, y: 2270, angle: -0.9 },
  { x: 2300, y: 1860, angle: 0.4 },
];

// Deterministic random numbers so every visit finds the same island.
export function makeSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function distanceBetween(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Smoothstep easing used for camera, lighting and animation blends.
export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
