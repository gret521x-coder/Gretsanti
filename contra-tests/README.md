# contra-tests

Headless tests for `../contra.html`. Each page is booted in jsdom with a **real**
`@napi-rs/canvas` 2D context and a fake `mqtt` module on an in-process bus, so art,
physics and the two-player relay are all exercised without a browser.

Deps are borrowed from `../.arena-tests/node_modules` (jsdom + @napi-rs/canvas):

    cd /home/user/Gretsanti/.arena-tests && npm i jsdom @napi-rs/canvas   # once

Run one file:

    cd contra-tests && node c1.js

| file | covers | checks |
|------|--------|--------|
| `ct.js` | harness: boots a page, steps frames, samples pixels, shared broker | — |
| `c1.js` | art + stage: 20 sprites, palettes, hero A/B colours, every row, stage runs/ledges/pods/gaps | 31 |
| `c2.js` | movement: run speed, jump apex, coyote time, ledges, crates, water, respawn, camera, clamping | 24 |
| `c3.js` | weapons: R/M/S/L/F behaviour, aim in 8 directions, prone/air aim, pods, pickups, death reset | 34 |
| `c4.js` | enemies: patrol/fire/wake-up, turret, drone, kills, the gate boss, stage clear, game over | 28 |
| `c5.js` | menus, 1P/2P, lobby + CHALLENGE invite, host/guest co-op, input relay, leave/decline | 52 |
| `c6.js` | three honest full runs, a cheat run through the gate clear, 3000-frame input fuzz | 18 |
| `c7.js` | the visible lobby, the online roster on the title screen, relay lamps, HOST A ROOM, `#room=CODE` link auto-join, guest sync | 35 |
| `c8.js` | noclip player shots, exploding bridges, sniper bursts, divers, rising red turrets | 20 |
| `c9.js` | ten stages: names/palettes, every build, gate + checkpoint footing, a real running jump over all 45 water gaps, stage 1→10→loop flow, ten-stage route on the title, render in every palette | 52 |

All nine files exit 0 with `ALL GOOD` (294 checks).

## Stage maps

    cd contra-tests && node maps.js

`maps.js` boots the page and asks it for each stage's layout (`Kontra.stageMap(i)`),
then paints one PNG per stage into `maps/` — ground, plateaus, water gaps, bridges,
ledges, crates, enemy posts, weapon pods, checkpoints and the gate, in that stage's
palette. `maps/stages.json` is the same data as text. Regenerate them whenever
`STAGE_DEFS` changes; the images are drawn from the game's own data, so they cannot
drift out of date on their own.
