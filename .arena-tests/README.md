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
