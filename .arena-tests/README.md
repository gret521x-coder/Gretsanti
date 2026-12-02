# Test harness

`npm i` here once (needs `jsdom`, plus `@napi-rs/canvas` for the PNG screenshot script), then:

| Script | Covers |
|---|---|
| `node t1.js` | boot, rack, 16 balls, no overlaps |
| `node t2.js` | rules, fouls, 8-ball win/lose, coins, shop, save reload, CPU turn |
| `node t3.js` | 300 random shots, 50-match bot league, 3 CPU levels, 600 render frames |
| `node t4.js` | pointer/touch input, ball in hand, resume across a reload, corrupt save |
| `node t5.js` | menu/shop/overlay buttons, timer-driven CPU turn |
| `node t6.js` | 50 full matches, both sides can win |
| `node hub2.js` | launcher cards: Armstrong + 8 Ballers, fresh and saved grids |
| `node shot.js` | renders `/tmp/pool-aim.png` + `/tmp/pool-after.png` for a visual check |
| `node hub3.js` | hub m18: six tiles, the fourth is Counter (Fortress gone), feed fallback, both new chairs open, wrong password refused |
| `node chain.js` | the shipped wiring: feed names six chairs on main, hub m18 reads it, runner opens it, six whole game files, counter carries its marker, the retired fortress keeps its fields |
| `node maincase.js` | main as the only source: runner → six chairs, 8 Ballers, Armstrong and Counter from main, gate, folder-first |
| `node localrun.js` | `pindutan-run-local.html` → `./labs/pindutan-build.json` → `./pindutan.html` |
| `node counter.js` | Counter's own 46 checks, run from the game's source beside it (`labs/counter-src/test.js`) |
| `node probe-arm.js` / `probe-hosted.js` | one-off looks: Armstrong's title, and the hub with no files beside it |
