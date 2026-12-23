# TURBO TINY GP — Eight Karts. Zero Brakes.

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/muzi075507/kart-racer/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/muzi075507/kart-racer/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

Eight tiny karts, six wild maps, and a pocketful of dirty tricks —
drift, boost, and shove your way to the podium. A pseudo-3D kart racer
in plain Canvas 2D: one looping circuit tours **Sunset Cove** (seaside
pier straights, lighthouse hairpin), **Sahara Dune Dash** (cactus
slalom), **Emerald Forest Run** (oak tunnel, mushroom chicane),
**Glacier Pass GP** (crystal slalom, snowmen), **Cinder Peak Caldera**
(lava cracks below) and **Neon Alley Nights** (lantern tunnel) — each
with its own palette, roadside props and painted backdrop. Every zone
is built around colossal landmarks — a twin-beam mega lighthouse and
neon ferris wheel on the coast, golden pyramids and a seated colossus
in the desert, lantern-hung world trees in the forest, glowing crystal
mountains under the aurora, an erupting volcano with lava rivers and a
lava waterfall, and hologram-ringed neon towers — layered over
three-depth parallax silhouettes, a horizon cloud sea, god rays,
theme weather (snow, embers, sand, fireflies, neon rain), barrier
walls, checker gates, wet-look road reflections, hill-crest occlusion,
distance fog on every object, tire marks, three-stage drift sparks
(gold → cyan → magenta) and a speed-reactive camera FOV.

Your seven rivals have names, personalities and opinions: Vex the
ice-cold pro, Mochi the chaos gremlin, Baron von Boost, Pippa,
Rusty, Nova the stunt show-off and Grumb — each with their own top
speed, aggression and error rate, and a line of trash talk when they
pass you.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No build step, no network — sprites are drawn with code, three
zone backdrops and the title-screen hero karts (Ruby's red/gold,
Jade's teal, Violet's pink — transparent cutouts on the picker cards
and as the big hero shot) are local AI-painted images
(procedural/vector fallback if absent), and
every sound is synthesized.

On the title screen, pick your racer (**←/→** or click — Ruby the
balanced ace, Azure the top-speed pro, Jade the rocket starter, Violet
the drift artist, each with real stat trade-offs) and your starting
starting map (**↑/↓** or click — seaside, desert, forest, glacier or
volcano, with rival pace to match; the loop then tours all six zones).

- **WASD / arrow keys** — drive
- **SHIFT + steer** — drift; release for a turbo boost (gold → cyan → magenta sparks = bigger)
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
  spires, caldera volcano…) and wide-body aero vector karts — sculpted
  fenders, double-element rear wing on a shark fin, fat rear slicks with
  spoked rims, metallic clearcoat paint with per-racer liveries, neon
  underglow, titanium exhausts with mach-diamond boost flames, LED rain
  light, aero helmets, drift smoke and bubble shields
- `game/src/main.js` — game loop, projection, named AI rivals with
  rubber-banding, aggression and corner errors, rubber-band item pools,
  rockets, drift boost, HUD, title/countdown/finish screens
- `game/src/audio.js` — WebAudio engine hum, jingles and a synthwave loop
- `main.ts` — copies `game/` + `screenshots/` to the output directory and
  writes `dossier.json` via the vendored make.fun library

MIT licensed. Built for the make.fun kart racer bounty:
https://make.fun/bounty/best-kart-racer-game-20261222-1600
