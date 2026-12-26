# The Saltwind Atlas

[![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/trueh880-cmd/saltwind-atlas/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/trueh880-cmd/saltwind-atlas/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

An original open-world game in the browser, built for make.fun's
"best open world game" bounty:
[make.fun/bounty/best-open-world-game-20261224-0000](https://make.fun/bounty/best-open-world-game-20261224-0000).

You are the lantern-courier of Saltwind Isle. Five beacons have gone dark —
Gullcry Lighthouse, Barleycorn Windmill, The Whispering Arch, Stormperch
Beacon and Snowcap Shrine — and the fishing fleet needs their light to steer
home. Race the sunset in a sail-cart that tops 58 km/h (speedometer on the
HUD, dust and wind streaks astern), or cross the island on foot: 5 beacons,
6 named places and 26 wind shards in one continuous world, with the sunset
countdown always ticking on the quest panel. The Snowcap Shrine fox has
adopted you: she trots at your heel on foot and rides the sail-cart's
fore-deck at speed, teal neckerchief streaming. Every beacon has 2
charted routes — the golden direct line and the teal scenic line forking
from your feet — so choose speed or shards and sights, gather shards to
hold back the sun, and relight all five flames before nightfall.

The island is one continuous world: meadow and barley fields, the Hushpine
Wood, singing dunes, a working harbor, and a snowcapped shrine, joined by
roads and pilgrim paths. The parchment atlas fills in as you discover named
places, the day turns through golden hour to dusk, and lit beacons throw
rotating beams across the water.

## How to play

Open `game/index.html` in a desktop browser (or serve the `game/` folder
with any static file server). The game is plain static files — no build
step, no network requests, no downloads. Sound is procedural WebAudio and
starts on your first key press or click.

Press **Enter** to set out. The quest panel (top left) names your current
beacon and its distance; the dashed golden route, compass ribbon, minimap
and edge arrow all point the way. Stand by a dark beacon and press **E** to
light it — stay close while the flame catches. Light all five before the
sun arc (bottom left) runs out.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Walk |
| Shift | Sprint (drains stamina) |
| E | Light a beacon, board or step down from a sail-cart |
| W/S + A/D in a cart | Drive and steer (roads and dunes are fastest) |
| M or Tab | Open the full atlas map |
| Mouse | Aim / look ahead |
| Click | Set a personal waypoint |
| 1–5 | Choose which beacon the route points to |
| Enter | Start, and walk the island again after the results |

Wind shards (the pale blue diamonds) buy a little extra daylight each.
Your score counts beacons, shards and time to spare, and earns you a
courier's title at the end of the day.

## Layout

- `game/` — the game itself: `index.html` plus single-purpose modules in
  `game/src/` (world data, terrain, landmarks, player, vehicle, quests,
  minimap, HUD, render, audio, input, main).
- `screenshots/` — pictures of the game running in a browser.
- `main.ts` — hands the game and screenshots in with a dossier, as the
  bounty requires.
- `LICENSE` — MIT.
