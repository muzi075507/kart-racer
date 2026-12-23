# TURBO TINY GP — Eight Karts. Zero Brakes.

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/muzi075507/kart-racer/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/muzi075507/kart-racer/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

Eight tiny karts, three wild tracks, and a pocketful of dirty tricks —
drift, boost, and shove your way to the podium. A pseudo-3D kart racer
in plain Canvas 2D: one looping circuit runs from **Sunset Cove Sprint**
(pier straights, lighthouse hairpin) through **Neon Alley Nights**
(lantern tunnel, neon esses) and home over the **Cinder Peak Caldera**
rim, lava cracks glowing below.

Your seven rivals have names, personalities and opinions: Vex the
ice-cold pro, Mochi the chaos gremlin, Baron von Boost, Pippa,
Rusty, Nova the stunt show-off and Grumb — each with their own top
speed, aggression and error rate, and a line of trash talk when they
pass you.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No build step, no network, no assets — every sprite is drawn with
code and every sound is synthesized.

On the title screen, pick your racer (**←/→** or click — Ruby the
balanced ace, Azure the top-speed pro, Jade the rocket starter, Violet
the drift artist, each with real stat trade-offs) and your starting
track (**↑/↓** or click — Sunset Cove easy, Neon Alley medium, Cinder
Peak hard, with rival pace to match).

- **WASD / arrow keys** — drive
- **SHIFT + steer** — drift; release for a turbo boost (blue sparks = bigger)
- **SPACE** — use item
- **ENTER** — start / race again

Items roll from rubber-band position pools — the leader defends, the
back of the pack gets comeback tools:

- 🌶️ **Chili Rocket** — flame-trail boost
- 🫧 **Bubble Shield** — blocks one hit, pops with a splash
- 🧼 **Soap Slick** — foam patch that spins rivals out
- 🧲 **Magnet Horseshoe** — slingshot toward the kart ahead
- 🥁 **Thunder Drum** — shockwave slows everyone ahead of you
- 🚀 **Homing Rocket** — hunts the rival in front

Grab the glowing `?` item boxes, dodge soap slicks and banana peels,
mind the off-road slowdown and the centrifugal pull in fast corners.
Crowd grandstands, hot-air balloons and striped banner gantries line
the course. The HUD shows position, lap, race and best-lap time, speed,
your item by name, live standings and a track minimap with every rival
as a dot, while top-centre toast announcements call out item pickups,
drift boosts and every position change.
First to cross the finish after lap 3 wins; the results board ranks
all eight racers.

## How it works

- `game/src/track.js` — segment track builder (curves, hills, three named
  scenery zones with their own palettes, props, item rows, minimap outline)
- `game/src/render.js` — gradient skies, parallax hills, road polygons,
  procedural props (palms, neon signs, ferris wheel, lighthouse, basalt
  spires, caldera volcano…) and vector karts with drivers, spoilers,
  boost flames and bubble shields
- `game/src/main.js` — game loop, projection, named AI rivals with
  rubber-banding, aggression and corner errors, rubber-band item pools,
  rockets, drift boost, HUD, title/countdown/finish screens
- `game/src/audio.js` — WebAudio engine hum, jingles and a synthwave loop
- `main.ts` — copies `game/` + `screenshots/` to the output directory and
  writes `dossier.json` via the vendored make.fun library

MIT licensed. Built for the make.fun kart racer bounty:
https://make.fun/bounty/best-kart-racer-game-20261222-1600
