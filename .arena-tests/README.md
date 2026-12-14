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
| `node hub3.js` | hub m19: seven tiles, the fourth is Counter (Fortress gone), the seventh is 2048, feed fallback, the new chairs open, wrong password refused |
| `node chain.js` | the shipped wiring: feed names seven chairs on main, hub m19 reads it, runner opens it, seven whole game files, counter and 2048 carry their markers, the retired fortress keeps its fields |
| `node maincase.js` | main as the only source: runner → seven chairs, 2048, 8 Ballers, Armstrong and Counter from main, gate, folder-first |
| `node localrun.js` | `pindutan-run-local.html` → `./labs/pindutan-build.json` → `./pindutan.html` |
| `node 2048.js` | the seventh chair: the merge rule, spawn, win/game over, undo, 3/4/5 sizes, the store across a reload, keys, swipes, the input lock, 500-move fuzz, ◀ ALPHA rendering the hub instead of its source, and the coarse-pointer targets |
| `node match.js` | the match history window: docked left on a wide screen, a tab on a phone, a win, a loss, a group battle, a battle from another phone, duplicate packets, rubbish refused, ten lines a player with the rest counted, 3,000 battles that lose nothing, a reload, no way to clear it — plus the host copy: a signed POST, an offline outbox that goes up when the host returns, and a pull that merges battles this phone never saw |
| `node worker.js` | the Cloudflare Worker loaded from disk against a fake KV: a signed report moves the ranks, a wrong signature does not, `?action=history` reads open to everyone while only a signed POST appends, one bad row refuses the whole post, forty-one rows in one post are refused, the window stays 4,000 wide with the oldest falling off, `reset` leaves the history alone — and `?action=logins`: closed without the shared key, signed visits that update without duplicating, a rename keeping both names, one bad visit refusing the post, the 4,000 cap, and Clear with the key |
| `node god.js` | God mode's login history: 1,400 arrivals from five names keep every visit and every first-seen stamp, 5,000 past the cap still count as 5,000, a rename keeps the old name, a stale tab cannot shrink the list, the backup refills an emptied key, clocks three seconds apart are one visit, a three-day-old list is still whole, Clear empties every copy — on the phone and on the host — a walk-in posted signed, an offline visit going up when the host returns, the keyed read refused to a player and taken by the maker, and folded rows never travelling. Point `GOD_PAGE=` at another copy to see it fail on the lossy build |
| `node counter.js` | Counter's own suites — runs `t7`…`t15` against the KONTRA page (the four-road suite in `labs/counter-src/`, and its build script, are the older build and no longer apply) |
| `node dispatch.js` | the Dispatch Deck: the routing against the Rules V22 boundaries, the exact shape of the output blocks, the two chips, the reset art, the urgency rules, the summary rules, and the host-versus-guest paths |
| `node dispatch-sync.js` | the newest decision: a fake host serving a newer packet, the ledger changing the routing, the packet surviving a reload, no host at all, the pre-check, and a new caller wiping the call |
| `node dispatch-decisions.js` | the local playbook: a run from localhost reading the folder beside the page, a decision written in the page winning over the packet, a decision turned off and back on, the decisions surviving a reload, and the export |
| `node dispatch-publish.js` | publishing, nothing automatic: the ledger's Publish button sending the packet to each destination with its key (GitHub Contents API, the host's `dispatch-write.php`, the Worker's `?action=decisions`), a wrong or missing key refused at every door, the Cloudflare signature checked against the Worker's own `dispSig`, the host writer's key check and atomic rename read from the real file, and newest-packet selection — local, host, repo and Cloudflare compared by `updated` then `build`, a stale local copy never shadowing a fresher remote one |
| `node probe-arm.js` / `probe-hosted.js` | one-off looks: Armstrong's title, and the hub with no files beside it |
