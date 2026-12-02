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
| `c1.js` | art + stage: 20 sprites, palettes, hero A/B colours, every row, stage runs/ledges/pods/gaps | 29 |
| `c2.js` | movement: run speed, jump apex, coyote time, ledges, crates, water, respawn, camera, clamping | 24 |
| `c3.js` | weapons: R/M/S/L/F behaviour, aim in 8 directions, prone/air aim, pods, pickups, death reset | 34 |
| `c4.js` | enemies: patrol/fire/wake-up, turret, drone, kills, the gate boss, stage clear, game over | 24 |
| `c5.js` | menus, 1P/2P, lobby + invite over the relay, host/guest co-op, input relay, leave/decline | 52 |
| `c6.js` | full-run autopilot to the gate, cheat run through the clear, 3000-frame input fuzz | 18 |

All six files exit 0 with `ALL GOOD` (181 checks).
