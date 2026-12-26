// main.js — The Saltwind Atlas: game state, the main loop, interactions
// (lighting beacons, boarding sail-carts, gathering shards), discoveries,
// and the deterministic screenshot states used for the entry's pictures.

import { START, BEACONS, PLACES, CART_SPAWNS, clamp, distanceBetween } from './world-data.js';
import { paintTerrainCanvas, isWalkable } from './terrain.js';
import { buildScenery } from './landmarks.js';
import {
  createCourier, updateCourier, createCritters, updateCritters,
  createFoxCompanion, updateFoxCompanion,
} from './player.js';
import { createSailCart, updateSailCart } from './vehicle.js';
import {
  createQuestState, scatterWindShards, currentTarget, updateLighting,
  showToast, daylightAt, DAY_LENGTH_SECONDS,
} from './quests.js';
import { createInput, readMoveVector, readCartControls, isSprinting, consumePresses } from './input.js';
import { createCamera, updateCamera, drawWorld, spawnBurst, updateParticles } from './render.js';
import { drawMinimap, drawFullAtlasMap } from './minimap.js';
import {
  drawQuestPanel, drawCompassRibbon, drawCourierMeters, drawSpeedometer,
  drawInteractPrompt,
  drawLightingRing, drawToast, drawControlsHint, drawTargetEdgeArrow,
  drawTitleScreen, drawEndScreen,
} from './hud.js';
import {
  createAudioEngine, startAudio, updateHarpMusic, playBeaconChime,
  playShardSparkle, playGullCry, playWinFanfare,
} from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

function fitCanvasToWindow() {
  canvas.width = Math.max(960, window.innerWidth);
  canvas.height = Math.max(540, window.innerHeight);
}
fitCanvasToWindow();
window.addEventListener('resize', fitCanvasToWindow);

const terrainCanvas = paintTerrainCanvas();
const scenery = buildScenery();
const input = createInput(canvas);
const audio = createAudioEngine();

function freshState() {
  const courier = createCourier(START);
  return {
    mode: 'title', // title | playing | ended
    time: 0,
    elapsed: 0,
    dayProgress: 0.08,
    light: daylightAt(0.08),
    courier,
    fox: createFoxCompanion(START),
    carts: CART_SPAWNS.map(createSailCart),
    critters: createCritters(),
    shards: scatterWindShards(),
    quest: createQuestState(),
    target: null,
    waypoint: null,
    prompt: null,
    nearbyCart: null,
    nearbyBeacon: null,
    mapOpen: false,
    particles: [],
    boats: [
      { x: 1520, y: 2640, s: 1.0, v: 0.2 },
      { x: 1910, y: 2680, s: 0.85, v: 0.7 },
      { x: 1260, y: 2500, s: 0.8, v: 0.45 },
      { x: 2880, y: 2640, s: 0.9, v: 0.1 },
      { x: 940, y: 2440, s: 0.75, v: 0.9 },
    ],
    camera: createCamera(canvas.width, canvas.height),
    cameraFocus: null,
    zoomOverride: null,
    terrainCanvas,
    scenery,
    input,
    endTimer: 0,
    gullTimer: 6,
    shotMode: null,
  };
}

let state = freshState();
state.target = currentTarget(state.quest, state.courier.x, state.courier.y);

// --- screenshot states -------------------------------------------------------
// Real renders of the game, posed: ?shot=cover|map|vehicle|vista places the
// courier, quest and sun in a photogenic moment and holds time still.
function applyShotState(name) {
  state.shotMode = name;
  state.mode = 'playing';
  state.time = 14.25;
  const place = (x, y, facing) => {
    state.courier.x = x; state.courier.y = y; state.courier.facing = facing;
    state.camera.x = x; state.camera.y = y - 30;
  };
  if (name === 'cover') {
    state.quest.lit.add('lighthouse');
    state.quest.targetId = 'windmill';
    state.dayProgress = 0.62;
    state.time = 17.1;
    // The courier at full sail on the village road, racing the sunset
    // toward Barleycorn Windmill: cart big and central with its dust
    // trail and speedometer, windmill towering clear of the minimap,
    // village houses, barley and lavender fields around. Camera
    // (2200, 1980) at zoom 0.78 frames x 1379..3021, y 1518..2442.
    const cart = state.carts[0];
    cart.x = 2096; cart.y = 2082; cart.angle = -0.74; cart.speed = 592;
    cart.occupied = true;
    for (let i = 0; i < 30; i++) {
      cart.dustTrail.push({
        x: cart.x - Math.cos(cart.angle) * (42 + i * 14) + Math.sin(i * 2.7) * 18,
        y: cart.y - Math.sin(cart.angle) * (42 + i * 14) + Math.cos(i * 2.1) * 14,
        life: 0.94 - i * 0.028, size: 10 + i * 0.85,
      });
    }
    state.courier.inCart = cart;
    place(cart.x, cart.y, cart.angle);
    state.courier.speedNow = 592;
    state.cameraFocus = { x: 2190, y: 2010 };
    state.camera.x = 2190; state.camera.y = 2010;
    state.zoomOverride = 0.75;
    state.elapsed = 92;
    state.quest.shards = 6;
  } else if (name === 'map') {
    state.quest.lit.add('lighthouse');
    state.quest.lit.add('windmill');
    state.quest.targetId = 'arch';
    state.dayProgress = 0.44;
    place(2880, 1620, -0.35);
    state.mapOpen = true;
    state.elapsed = 68;
    state.quest.shards = 7;
  } else if (name === 'vehicle') {
    state.quest.lit.add('lighthouse');
    state.quest.lit.add('windmill');
    state.quest.targetId = 'arch';
    state.dayProgress = 0.55;
    const cart = state.carts[0];
    cart.x = 3100; cart.y = 1545; cart.angle = -0.42; cart.speed = 604;
    cart.occupied = true;
    for (let i = 0; i < 26; i++) {
      cart.dustTrail.push({
        x: cart.x - Math.cos(cart.angle) * (40 + i * 13) + Math.sin(i * 2.7) * 17,
        y: cart.y - Math.sin(cart.angle) * (40 + i * 13) + Math.cos(i * 2.1) * 13,
        life: 0.92 - i * 0.028, size: 10 + i * 0.8,
      });
    }
    state.courier.inCart = cart;
    place(cart.x, cart.y, cart.angle);
    state.cameraFocus = { x: cart.x + 170, y: cart.y - 135 };
    state.camera.x = cart.x + 170; state.camera.y = cart.y - 135;
    state.zoomOverride = 0.95;
    state.elapsed = 105;
    state.quest.shards = 9;
  } else if (name === 'vista') {
    for (const id of ['lighthouse', 'windmill', 'arch', 'cliff']) state.quest.lit.add(id);
    state.quest.targetId = 'shrine';
    state.dayProgress = 0.72;
    place(1575, 795, -2.25);
    state.courier.walkPhase = 4.0;
    state.courier.speedNow = 150;
    state.cameraFocus = { x: 1505, y: 720 };
    state.camera.x = 1505; state.camera.y = 660;
    state.zoomOverride = 0.74;
    state.elapsed = 168;
    state.quest.shards = 14;
    for (let i = 0; i < 24; i++) {
      state.particles.push({
        x: 1505 + Math.sin(i * 12.9898) * 620,
        y: 720 + Math.cos(i * 7.233) * 330,
        vx: 0, vy: 0, life: 3, maxLife: 3,
        size: 2 + (i % 4), color: '#ffe9a8', gravity: 0, ambient: true,
      });
    }
  }
  // Pose the fox: riding the fore-deck in the cart shots, trotting at
  // heel in the vista, so every picture shows the pair together.
  if (state.courier.inCart) {
    state.fox.riding = true;
    state.fox.x = state.courier.x;
    state.fox.y = state.courier.y;
    state.fox.facing = state.courier.facing;
    state.fox.moving = false;
  } else {
    const back = state.courier.facing + Math.PI;
    const side = state.courier.facing + Math.PI / 2;
    state.fox.x = state.courier.x + Math.cos(back) * 66 + Math.cos(side) * 58;
    state.fox.y = state.courier.y + Math.sin(back) * 66 + Math.sin(side) * 58;
    state.fox.facing = state.courier.facing;
    state.fox.moving = name === 'vista';
  }
  state.light = daylightAt(state.dayProgress);
  if (state.zoomOverride) state.camera.zoom = state.zoomOverride;
  state.target = currentTarget(state.quest, state.courier.x, state.courier.y);
}

const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) applyShotState(shotParam);

// --- interactions --------------------------------------------------------------
function beginQuest() {
  state.mode = 'playing';
  state.quest.startedAt = state.time;
  showToast(state.quest, 'The commission',
    'Relight the five beacons of Saltwind Isle before nightfall.', state.time, 5.2);
}

function restartGame() {
  const keepShot = state.shotMode;
  state = freshState();
  if (keepShot) applyShotState(keepShot);
  else beginQuest();
  state.target = currentTarget(state.quest, state.courier.x, state.courier.y);
}

function handleInteract() {
  const { courier, quest } = state;
  if (courier.inCart) {
    const cart = courier.inCart;
    // Step down onto dry ground: search a ring around the cart, starting
    // at its side, so the courier never lands in the sea or on a cliff.
    let exit = null;
    for (const r of [62, 86, 112]) {
      for (let i = 0; i < 12 && !exit; i++) {
        const a = cart.angle + Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6);
        const ex = cart.x + Math.cos(a) * r, ey = cart.y + Math.sin(a) * r;
        if (isWalkable(ex, ey)) exit = { x: ex, y: ey };
      }
      if (exit) break;
    }
    if (!exit) {
      showToast(quest, 'No dry ground', 'Roll a little further before stepping down.', state.time, 2.6);
      return;
    }
    cart.occupied = false;
    courier.inCart = null;
    courier.x = exit.x;
    courier.y = exit.y;
    courier.vx = 0; courier.vy = 0;
    return;
  }
  if (state.nearbyBeacon && !quest.lit.has(state.nearbyBeacon.id) && !quest.lighting) {
    quest.lighting = { beaconId: state.nearbyBeacon.id, progress: 0 };
    courier.facing = Math.atan2(
      state.nearbyBeacon.y - courier.y, state.nearbyBeacon.x - courier.x);
    return;
  }
  if (state.nearbyCart) {
    const cart = state.nearbyCart;
    cart.occupied = true;
    courier.inCart = cart;
    courier.x = cart.x; courier.y = cart.y;
    showToast(quest, 'The sail-cart',
      'W/S to drive, A/D to steer. The fox hops aboard the fore-deck.', state.time, 3.6);
  }
}

function updateInteractions(dt) {
  const { courier, quest } = state;
  state.nearbyBeacon = null;
  state.nearbyCart = null;
  state.prompt = null;

  for (const beacon of BEACONS) {
    // Generous radius: the lighthouse stands on a rocky point in the
    // shallows, so its nearest dry ground is ~108 units from the tower.
    if (distanceBetween(courier.x, courier.y, beacon.x, beacon.y) < 160) {
      state.nearbyBeacon = beacon;
      break;
    }
  }
  for (const cart of state.carts) {
    if (!cart.occupied && distanceBetween(courier.x, courier.y, cart.x, cart.y) < 104) {
      state.nearbyCart = cart;
      break;
    }
  }

  if (courier.inCart) {
    state.prompt = Math.abs(courier.inCart.speed) < 90
      ? 'Step down from the sail-cart' : null;
  } else if (state.nearbyBeacon && !quest.lit.has(state.nearbyBeacon.id)) {
    state.prompt = quest.lighting
      ? `Lighting ${state.nearbyBeacon.name}…`
      : `Light ${state.nearbyBeacon.name}`;
  } else if (state.nearbyCart) {
    state.prompt = 'Board the sail-cart';
  }

  // Lighting holds only while the courier stays by the beacon.
  if (quest.lighting) {
    const beacon = BEACONS.find(b => b.id === quest.lighting.beaconId);
    if (distanceBetween(courier.x, courier.y, beacon.x, beacon.y) > 225) {
      quest.lighting = null;
      showToast(quest, 'The flame guttered', 'Stay close while the beacon catches.', state.time, 3);
    } else {
      const litBeacon = updateLighting(quest, dt);
      if (litBeacon) {
        playBeaconChime(audio, quest.lit.size);
        state.camera.shake = 0.55;
        spawnBurst(state, litBeacon.x, litBeacon.y - 90, 90, '#ffd977', 210);
        spawnBurst(state, litBeacon.x, litBeacon.y - 90, 40, '#ff9d5c', 140);
        if (quest.won) {
          playWinFanfare(audio);
          state.endTimer = 1.6;
          showToast(quest, 'All five beacons lit!',
            'Saltwind shines from shore to shore.', state.time, 5);
        } else {
          showToast(quest, `${litBeacon.name} is lit`,
            `${quest.lit.size} of 5 beacons burn. Onward, courier.`, state.time, 4.4);
        }
      } else if (Math.random() < 0.5) {
        spawnBurst(state, beacon.x, beacon.y - 70, 3, '#ffb84d', 70);
      }
    }
  }

  // Wind shards: a touch of extra daylight.
  for (const shard of state.shards) {
    if (shard.taken) continue;
    if (distanceBetween(courier.x, courier.y, shard.x, shard.y) < 52) {
      shard.taken = true;
      quest.shards++;
      state.dayProgress = Math.max(0.02, state.dayProgress - 0.014);
      playShardSparkle(audio);
      spawnBurst(state, shard.x, shard.y - 24, 22, '#aee6e0', 120);
      showToast(quest, 'Wind shard gathered',
        'The sun lingers a little longer for you.', state.time, 2.6);
    }
  }

  // Discovering named places.
  for (const place of PLACES) {
    if (quest.discoveries.has(place.id)) continue;
    if (distanceBetween(courier.x, courier.y, place.x, place.y) < 270) {
      quest.discoveries.add(place.id);
      if (state.mode === 'playing' && !quest.lighting) {
        showToast(quest, place.name, 'A new name inked into the atlas.', state.time, 3.4);
      }
    }
  }

  if (state.waypoint
    && distanceBetween(courier.x, courier.y, state.waypoint.x, state.waypoint.y) < 60) {
    state.waypoint = null;
  }
}

// --- per-frame update ------------------------------------------------------------
function update(dt) {
  state.camera.viewW = canvas.width;
  state.camera.viewH = canvas.height;

  if (input.anyKeyPressed || input.mouseDown) startAudio(audio);

  if (state.mode === 'title') {
    state.time += dt;
    // A slow establishing pan from the harbor toward the lighthouse.
    const pan = (Math.sin(state.time * 0.07) + 1) / 2;
    state.camera.x = 1780 - pan * 520;
    state.camera.y = 2280 - pan * 60;
    state.camera.zoom = 0.84;
    state.light = daylightAt(0.78);
    updateCritters(state.critters, state.time, dt);
    updateFoxCompanion(state.fox, state.courier, dt, state.time);
    if (input.startPressed) beginQuest();
    consumePresses(input);
    return;
  }

  if (state.mode === 'ended') {
    state.time += dt;
    updateParticles(state, dt);
    updateCritters(state.critters, state.time, dt);
    updateFoxCompanion(state.fox, state.courier, dt, state.time);
    if (input.startPressed) restartGame();
    consumePresses(input);
    return;
  }

  // Playing.
  state.time += dt;
  state.elapsed += dt;
  state.dayProgress += dt / DAY_LENGTH_SECONDS;
  state.light = daylightAt(state.dayProgress);
  if (state.dayProgress >= 1 && !state.quest.won) {
    state.quest.nightFell = true;
    state.mode = 'ended';
  }
  if (state.endTimer > 0) {
    state.endTimer -= dt;
    if (state.endTimer <= 0) state.mode = 'ended';
  }

  if (input.mapPressed) state.mapOpen = !state.mapOpen;
  // Number keys choose which beacon the route points to.
  for (let i = 0; i < BEACONS.length; i++) {
    if (input.keys.has(String(i + 1))) state.quest.targetId = BEACONS[i].id;
  }

  const move = readMoveVector(input);
  const aimAngle = Math.atan2(
    input.mouseY - canvas.height / 2, input.mouseX - canvas.width / 2);
  if (state.courier.inCart) {
    const cart = state.courier.inCart;
    updateSailCart(cart, readCartControls(input), dt, state.time);
    state.courier.x = cart.x;
    state.courier.y = cart.y;
    state.courier.facing = cart.angle;
    state.courier.vx = Math.cos(cart.angle) * cart.speed;
    state.courier.vy = Math.sin(cart.angle) * cart.speed;
    state.courier.speedNow = Math.abs(cart.speed);
  } else {
    updateCourier(state.courier, {
      moveX: move.x, moveY: move.y,
      sprint: isSprinting(input), aimAngle,
    }, dt);
  }

  if (input.interactPressed) handleInteract();
  updateInteractions(dt);
  updateCritters(state.critters, state.time, dt);
  updateFoxCompanion(state.fox, state.courier, dt, state.time);
  updateParticles(state, dt);
  state.target = currentTarget(state.quest, state.courier.x, state.courier.y);

  // Click to set a personal waypoint on walkable ground.
  if (input.waypointClick && !state.mapOpen) {
    const wx = state.camera.x + (input.waypointClick.x - canvas.width / 2) / state.camera.zoom;
    const wy = state.camera.y + (input.waypointClick.y - canvas.height / 2) / state.camera.zoom;
    if (isWalkable(wx, wy)) state.waypoint = { x: wx, y: wy };
  }

  updateCamera(state.camera, state, dt);
  updateHarpMusic(audio, state.time, state.quest.lit.size / 5);
  state.gullTimer -= dt;
  if (state.gullTimer < 0) {
    state.gullTimer = 7 + Math.random() * 9;
    if (state.courier.y > 1900) playGullCry(audio);
  }
  consumePresses(input);
}

function render() {
  state.camera.viewW = canvas.width;
  state.camera.viewH = canvas.height;
  drawWorld(ctx, state);
  if (state.mode === 'title') {
    drawTitleScreen(ctx, state, canvas.width, canvas.height);
    return;
  }
  drawQuestPanel(ctx, state);
  drawCompassRibbon(ctx, state, canvas.width);
  drawMinimap(ctx, state, canvas.width);
  drawCourierMeters(ctx, state, canvas.height);
  drawSpeedometer(ctx, state, canvas.width, canvas.height);
  drawControlsHint(ctx, state, canvas.width, canvas.height);
  drawTargetEdgeArrow(ctx, state, canvas.width, canvas.height);
  drawInteractPrompt(ctx, state, canvas.width, canvas.height);
  drawLightingRing(ctx, state, canvas.width, canvas.height);
  drawToast(ctx, state, canvas.width);
  if (state.mapOpen) drawFullAtlasMap(ctx, state, canvas.width, canvas.height);
  if (state.mode === 'ended') drawEndScreen(ctx, state, canvas.width, canvas.height);
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = clamp((now - lastTimestamp) / 1000, 0, 0.05);
  lastTimestamp = now;
  if (!state.shotMode) update(dt);
  else {
    state.camera.viewW = canvas.width;
    state.camera.viewH = canvas.height;
    consumePresses(input);
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A read-only handle on the live state, for automated playthrough checks.
window.saltwindAtlas = { get state() { return state; } };
