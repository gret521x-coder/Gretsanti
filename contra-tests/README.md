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
| `c5.js` | menus, 1P/2P, the one lobby, INVITE → accept, guest sync, input relay, leave/decline | 52 |
| `c6.js` | three honest full runs, a cheat run through the gate clear, 3000-frame input fuzz | 17 |
| `c7.js` | **one lobby**: who is online on the title and in the lobby, INVITE beside each name, no room codes / HOST / JOIN anywhere, invite → accept → both on the same private line, guest sync, back to the lobby on leave | 38 |
| `c8.js` | noclip player shots, exploding bridges, sniper bursts, divers, rising red turrets | 20 |
| `c9.js` | ten stages: names/palettes, every build, gate + checkpoint footing, a real running jump over all 45 water gaps, stage 1→10→loop flow, ten-stage route on the title, render in every palette | 52 |
| `c10.js` | the detail art: every pose of both heroes, six run frames, three somersault frames, the up-aim and prone-fire poses, five distinct guns, six lettered capsules, projectiles and five explosion frames, pose selection, per-weapon bullets, and the barrier capsule eating a hit | 39 |
| `c11.js` | `labs/counter.html` is a byte-for-byte mirror of `contra.html` (the labs path was an older game and every link to it opened the wrong one), still carries the current build tag, no redirect, passes the Alpha hub's chair check (bytes, `</html>`, `COUNTER-APP`), and the old build is preserved next to it | 10 |
| `c12.js` | the file the Alpha hub fetches: the hub's own three checks pass (`MIN_BYTES`, `</html>`, `COUNTER-APP`), the mirror is byte-for-byte `contra.html`, and that page boots, shows the title with all three ways in and the co-op roster, then runs and renders at the hub's own address | 11 |
| `c13.js` | the ui scale: `--ui` (menus), `--hud` (readout, sized to the drawn canvas) and `--pad` (touch buttons) all set and capped, the CSS wired to them, A+/A−/AUTO on the title, the 85%–240% limits, the saved preference, and the menus and a game still working afterwards | 25 |

All thirteen files exit 0 with `ALL GOOD` (381 checks).

## The lobby

There is **one** lobby and nothing to create. Every page that opens the game subscribes to the same
public channel (`kdl/contra/v1/lobby`), says hello every 3 s, and lists everyone else in it. The title
screen and the lobby screen show the same list — you at the top, then everyone online with an
**INVITE** button beside the name.

An invite is the only door into co-op: the other player gets a banner with **ACCEPT / NO**, and on
accept both ends work out the same private channel from the two ids (`p2p@<id>~<id>`, sorted) and play
TISOY and KALOY there. No room codes, no links to paste, no HOST button.

## Text size

Three knobs, all set from script, so nothing on screen is stuck at a desktop size:

| var | what it sizes | how it is chosen |
|---|---|---|
| `--ui` | the menus — the card sets one `font-size:calc(13px * var(--ui))` and every size inside it is in `em` | `0.6 + min(screenw, screenh)/900`, clamped 1–1.75, then whatever the player picked with **A− / A+** (stored in `localStorage` as `kontra.ui`, 85%–240%) |
| `--hud` | the in-game readout and the toast | the size the canvas is actually drawn at (`--game`) × the ui preference, capped at 2.8 |
| `--pad` | the touch buttons | the same, capped at 2.0 so two players still fit on a phone |

**A− / A+ / AUTO** sit on the title screen and on the pause screen; `−` and `=` do the same from the
keyboard, and AUTO throws the saved value away and goes back to following the screen.

## The labs path

`labs/counter.html` is the path a lot of old links and phone bookmarks point at; it used to be a
different four-mission game, which is why those links never showed the current build.

It is now a byte-for-byte copy of `contra.html`, not a redirect — a redirect only works while both
files sit together on the same host, and dies the moment the file is downloaded, blobbed or uploaded
on its own. Regenerate the copy after every change:

```bash
node mirror.js          # contra.html -> labs/counter.html
node c11.js             # fails if the two ever drift apart
```

The old game is kept unchanged at `labs/counter-legacy.html`.

## The art sheet

    cd contra-tests && node sheet.js     # -> art/sheet.png

`sheet.js` boots the page and lays every painted sprite out with labels: player 1
and player 2 poses, the five weapons, the six power-up capsules, the projectiles
and the five explosion frames. Like `maps.js` it draws from the game's own
`Kontra.artFor()`, so the sheet cannot drift from what ships.

Every sprite is still painted in code — no image files, no web fonts, no network.
Heroes, guns, capsules, projectiles and explosions are painted with canvas
primitives at 3x and sampled down, then snapped to a fixed console palette so
they sit next to the hand-authored grid art without looking foreign.

## Stage maps

    cd contra-tests && node maps.js

`maps.js` boots the page and asks it for each stage's layout (`Kontra.stageMap(i)`),
then paints one PNG per stage into `maps/` — ground, plateaus, water gaps, bridges,
ledges, crates, enemy posts, weapon pods, checkpoints and the gate, in that stage's
palette. `maps/stages.json` is the same data as text. Regenerate them whenever
`STAGE_DEFS` changes; the images are drawn from the game's own data, so they cannot
drift out of date on their own.
