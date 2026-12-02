# 8 Ballers — build notes

Single file, no external assets, no network: `8-ballers.html`. Hub card **PLD-10 · 8 Ballers**, directly under **PLD-09 · Armstrong**.

## Modes
| Mode | What it is |
|---|---|
| 1 vs 1 | Hot-seat on one device, P1 / P2, same rules. |
| 1 vs CPU | Bot plays player 2. Levels EASY / NORMAL / PRO (saved on the device). |

## Controls
- **Aim + shoot:** press and drag on the table. The dashed line is the cue path (with a ghost ball at the contact point); the further you drag, the harder the shot. Release to shoot.
- **Ball in hand:** tap an empty spot to drop the cue ball; an occupied spot is refused with a message.
- **Space** shoots at the current aim (keyboard). **QUIT** returns to the menu; the rack is still saved.
- On a phone held upright the table is small — the hint asks for landscape.

## Rules implemented
- Break, open table. First legal pot assigns SOLIDS 1–7 or STRIPES 9–15 to the shooter.
- Continue your turn if you legally pot your own group.
- Fouls: cue ball potted, no ball contacted, wrong group hit first, or hitting anything but the 8 once your group is cleared → opponent gets **ball in hand**.
- Potting the 8 with your group cleared wins. Potting the 8 early, or on a foul, loses — the rack goes to the other player.
- Potting an opponent ball is not a foul; the turn just passes.

## Coins
| Where | Payout |
|---|---|
| vs CPU win | `120 + 15 × opponent balls left + 20 × min(streak, 5)` |
| Hot-seat win | `60 + 10 × opponent balls left` (no streak bonus, so a friendly rack cannot farm as fast) |
| Loss (vs CPU) | 0 coins, streak reset |

## Shop (`SHOP · CUE AT TAKO`)
| Cue | Price | Power | Aim |
|---|---|---|---|
| Kawayan Cue | free | 1.00 | 1.00 |
| Bakal Cue | 250 | 1.12 | 1.18 |
| Carbon Cue | 700 | 1.20 | 1.38 |
| Pro Cue | 1500 | 1.28 | 1.62 |

| Tako (chalk) | Price | Aim |
|---|---|---|
| Tako ng Tindahan | free | 1.00 |
| Tako Bughaw | 150 | 1.22 |
| Tako Tanso | 400 | 1.45 |
| Tako Diyamante | 900 | 1.80 |

Aim reduces shot wobble (`0.016 rad ÷ (cue aim × tako aim)`); power scales the top cue speed (420 → 1750 units/s). The CPU always plays with base gear, so shop upgrades only help the local player.

## Saved details (`localStorage`, key `kdl_8ballers_v1`)
`coins, wins, losses, streak, bestStreak, ownedCues, ownedTakos, cue, tako, cpu, sound, match`.
`match` stores the 16 balls plus turn/groups/open-table/shots, so **RESUME MATCH** restores the rack after a refresh or a closed tab. A malformed save is repaired on load (bad coins/arrays reset, unusable match dropped).

## 1v1 (hot-seat)
The menu's `1 vs 1` is two humans on one device: `state.mode='pvp'`, `players[0].name='P1'`,
`players[1].name='P2'`, and **no bot listens on that table at all** — `maybeCpu()` bails unless the
mode is `cpu`, so P2's shot can never be taken by the machine. Both sides aim, shoot, and place
their own ball-in-hand with the same tap/drag. When the turn changes, the cloth gets a beat of
`P2 · YOUR SHOT` (1.3 s, canvas-drawn, hands back on its own) so the phone can be passed without
guessing, and the rack ends with `P2 WINS` naming the human instead of the solo `WIN`. The
hand-off is hot-seat only; against the CPU nothing flashes. A rack series (`RACKS 2–1`) sits in the
HUD for the two humans; `PLAY AGAIN` keeps it, starting a match from the menu resets it.

## Replay
Every shot is recorded while it happens — one frame per rendered tick, 16 balls × (x, y, potted),
rounded to a tenth of a unit, dead tail trimmed — so playing it back is exact, not a re-simulation.
`shotLog` keeps the last 24 shots of the current rack; `newMatch()` clears it.

- `⟲ REPLAY` / `R` — the last shot, 0.55×, with a corner bug (`● REPLAY · SHOT 4 · P2 · POTTED 2`)
  and a progress hairline.
- `▤ REEL` / `Shift+R` — every recorded shot of the match, back to back at 1.9×, with `3/24` on the
  bug; also works after the rack is over.
- `AUTO ⟲` — on by default (`save.autoReplay`): a pot or a foul queues a 0.6× replay, which the
  frame loop plays before anything else. `P.cpuTurn()` returns `null` while a replay is up and
  `maybeCpu()` re-arms its timer, so the bot can never shoot into a frozen recording.
- A tap, `Esc`/`Space`, or any key skips it; the tap that skips is swallowed, so it never aims the
  next shot by accident. Replaying never touches a live ball, the turn, the shot count or the save,
  and `shoot()` refuses outright while a recording is on the cloth, so no key, tap or bot can fire
  into one.

## Online (the relay)
`⚔ 1 vs 1 ONLINE` is the same idea as Pindutan's and Chess's relays, in this file only:

- **Three public MQTT brokers over WebSocket** — `broker.emqx.io:8084`, `broker.hivemq.com:8884`,
  `test.mosquitto.org:8081` — with `mqtt.min.js` loaded from a CDN on first use.
- **The tabs on this device** over `BroadcastChannel`, and a `localStorage` bus for a browser that has
  neither. Every packet goes out on all of them at once, and a repeated packet is dropped by nonce.
- **One lobby, no room codes**: a heartbeat every 4 s puts you in everybody's list; tap `⚔ CHALLENGE`
  beside a name and the two of you get a temporary `room/XXXXXX` channel. The challenger is P1 and
  breaks, the one who accepts is P2.
- **The shooter is the authority.** It publishes `SHOT` (cue position, spin), then one `FR` packet per
  four recorded ticks (~15/s) carrying the same flat ball frame the replay recorder already makes, then
  a settled `ST` with every ball, the turn, the groups, ball-in-hand, the racks and the winner. The
  other side *watches* instead of simulating, so two tables can never drift apart, and the frames it
  receives go into its own `shotLog` — the shot can be replayed on both devices.
- `PLACE` carries a ball-in-hand drop, `NEW` re-racks a rematch on both sides, `ROOMBYE` ends the table
  for whoever is left. A `FR` that arrives after its `ST` is ignored (`net.done`), and an older `ST`
  cannot undo a newer one.
- Only the side whose turn it is may aim, place, shoot or press space; the other gets "Turn ni <name>"
  and nothing else. An online rack is never written to the save (the room is gone after a reload) and
  coins are counted per device: the winner is paid on theirs, the loser's device counts the loss.

If the CDN is blocked the relay says so and the tabs on the device still find each other.

## The strike point, and the stick on every turn
The pad under the table is the face of the cue ball: drag the red dot and the tip follows it (the ball
wears the same dot at `.62R` when the strike is off centre). `x` is right english, `+y` is top (follow),
`-y` is bottom (draw), and the dot cannot leave the ball (`SPIN_MAX 0.78`). The spin takes hold on the
cue ball's **first contact** (`SPIN_FOLLOW 250` along the shot line, `SPIN_SIDE 170` across it), so
follow runs through, draw comes back and side english kicks the cue ball off the line while the
object ball keeps the line it was given — and it keeps biting **off the cushions** while it lasts
(`SPIN_LIFE 2.6` s of table time, spent twice as fast by each rail): side english grabs the rubber and
throws the ball along it (`RAIL_SPIN 0.42`, up to about 20° at full power and full english), top spin
runs the ball off the rail and draw checks it up (`RAIL_RUN 0.15`). A ball only gets one lips-grab's
worth out of each cushion, so english can never drive a shot for ever. A new rack puts the tip back in
the centre.

Every turn now opens with the cue already on the cloth: `defaultAim()` points the stick at the nearest
legal ball (150 units out, about 60 % power) as soon as the rack is made, after every turn change and
after a ball-in-hand drop, so the stick, the cue ball and a guide line are always there to be moved.
The bot's turn shows the stick too, but never the guide line. `drawAim()` used to draw its shadow and
shaft to `buttX/buttY` *before* those two were computed — the line segments were dropped, so the stick
looked broken; the butt is now worked out first and the stick is drawn full length.

## Physics
A fixed 360 Hz clock (`SUB_DT`) driven by an accumulator, so a 144 Hz phone and a 30 fps tab
simulate the same table; at most 56 sub-steps per frame and the accumulator is dropped past that,
so a stalled tab resumes instead of fast-forwarding. A frame is clamped to `1/12` s (not `1/20`),
so even a 15 fps tab plays at real speed instead of in slow motion. Linear cloth friction 430 u/s²,
stop threshold 5 u/s, ball restitution 0.97, cushion 0.92 with a 0.985 drag along the rubber, a
0.045 tangential grip between two balls, and `MIN_SPEED 470` / `MAX_SPEED 2400`: a full-power break
leaves the cue at 2400 u/s and crosses half the table in a fifth of a second. All four rails go
through one `cushion(ball,nx,ny,tx,ty)` helper, which is where english bites.

Cushions have **jaws**: inside a mouth (`POCKET_R × 0.94`, never less than 1.35 ball radii) the
straight rail is skipped, so a ball running along the cushion into a corner enters the mouth
instead of bouncing off an invisible wall. The jaw itself only turns away a ball that is *leaving*
the pocket (radial velocity ≥ 0, pushed back out to `POCKET_R + R/4` with a 0.4 bounce); one on its
way in is never touched, or the mouth would act like a lid and nothing would ever drop. Ball on
ball is resolved twice per sub-step, so a break cannot leave a stuck overlap. Pockets swallow at
18 u, and a ball only leaves the playing rectangle through a mouth (the centre crossing the
cushion line pots it). Balls that end a shot overlapping are separated afterwards, and the cue
ball respawns on the first free spot.

**"Malagkit" — three separate faults, all measured.** (1) The cloth was far too draggy and the top
speed too low: 520 u/s² and a 1750 u/s ceiling meant a full-power shot died in about three seconds
and could not carry the pack. (2) The rack was a *lattice*: rows 20.7 u apart along x with balls
23.9 u apart across the row, so every ball in the break touched its neighbours along one nearly
identical normal and the impulse passed straight through the pack like a billiard beam — a full-power
break moved **1 of 15 balls** more than 25 u. (3) A slow tab clamped a frame to 50 ms but the physics
clock only ran 40 sub-steps, so a lagging phone played the whole table in slow motion — the classic
"sticky" feel. Fixes: a loose rack (gaps of about a fifth of a ball, a little jitter, and a 14-pass
separation loop so nothing starts interpenetrating), `FRICTION 430 / STOP_V 5 / REST 0.97 /
RAIL 0.92`, `MAX_SPEED 2400`, 56 sub-steps and a `1/12` s frame clamp. A full-power break now moves
6–13 of the 15 balls more than 40 u (average 8) and three or more of them more than 150 u, and it
settles in 2–3.5 s of table time with no resting overlaps. `t15` measures all of it, plus a head-on
transfer (2171 → cue 29, object 2131), a cushion returning 91 % of the speed, and english biting on
the rail (side spin throws a 2090 u/s ball 17° off the cushion, top spin comes off faster, draw
slower).

## The table
Drawn, not an image: walnut rail with a bevel, grain and seven brass sights a side, a green cloth
with a woven tile, a lamp falloff and the cushion's shadow on the felt, rubber cushions whose nose
sits exactly on the ball line, leather-lined pockets with a chrome rim cut into the rail, and the
two markings a real table has (head string, foot spot). Balls read as spheres: body, stripe band,
white number disc, a tight specular and a soft second highlight, each with a contact shadow.

The rail lives in a 34-unit margin (`INSET`) that is **presentation only** — physics still runs in
`0..WORLD`, `toWorld()` takes the margin back out so a tap lands where the cloth is under the
finger, and the canvas aspect is `(WORLD.h + 2·INSET)/(WORLD.w + 2·INSET)` so the rail is never
squeezed by the letterbox. The whole still picture is painted once into an offscreen canvas and
blitted every frame (rebuilt on resize or a DPR change), so frame time goes on the balls; a shared
test context (`octx === ctx`) falls back to painting live.

**The blit has to reset the transform.** That is the one trap in here: a canvas is cleared and
blitted at identity, but the balls, shadows and cue stick are drawn in world units, so the very
next call after the `drawImage` must be `setTable()` again. Missing it draws all sixteen balls in
raw device pixels in the top-left corner — the table looks completely empty and the cue has no
stick, which is exactly the bug that was reported. `t7` (transform + draw calls) and `t9` (real
pixels through the cached path) both fail loudly if it ever goes missing again.

## Test coverage
`t1` rack/boot 8 · `t2` rules + coins + shop 41 · `t3` stress 300 random shots, 50-match bot league, CPU levels, 600 frames 10 · `t4` pointer/touch input, ball-in-hand, save + resume + corrupt save 23 · `t5` menu/shop/overlay buttons and the timer-driven CPU turn 15 · `t6` 50 full matches 6 · `t7` frame-level drawing: table transform, rail margin, 16 balls, shadows, cue + guide 8 · `t8` stray-ball geometry: 400 random shots, 24 rail-into-corner shots, rail-hugging sweeps, 46 cushion pushes, straight-in pots at all six pockets 7 · `t9` real pixels off a real canvas through the table cache: wood rail, cloth, cue ball, rack, cue stick, aim line 8 · `t10` 1v1 (names, no bot takeover, both humans shoot, foul → opponent's ball-in-hand, P2 WINS board, hand-off banner, rack series) and replay (recording, last shot, reel, tap-to-skip, no shot into a replay, auto replay on/off, labels, pots kept in the recording) 44 · `t11` bug hunt: 60 hot-seat shots each replayed and checked for a moved ball / changed turn / stuck phase, the whole match as one reel, the bot refusing to shoot into a replay, the buttons and the auto setting 19 · `t12` the stick on every turn and the strike point (pad names, clamping, follow/draw/side physics, pixels for the stick, the dot and a clean centre) 21 · `t13` the relay with two devices over a fake broker: lobby, nonce dedupe, challenge/accept, seats, turn gating, a break syncing ball-for-ball, a shot back, ball-in-hand, rematch, the 8 for both sides, leaving 34 · `t14` the awkward corners: three devices, a decline, a rename, two players and a spectator, a stale frame, a broker reconnect, a peer walking out mid-rack 17 · `t15` how the cloth feels: five seeded racks with no resting overlaps, break scatter rack after rack, settle time, a head-on transfer, speed retention off a cushion, no tunnelling at 2400 u/s, side/top/draw english on the rail, and spun shots coming to rest 25 · hub 33. **319 checks, run three times back to back, zero failures**, plus a 1,200-random-shot probe (0 NaN, 0 balls outside the table, 0 resting overlaps, 0 stuck phases).

`t7` and `t9` are the ones to keep: jsdom hands back one shared 2D context, which hides both the
transform and the cache path, so `t7` records the calls and `t9` gives the table cache its own real
canvas and reads the pixels back. `t11` is the seam test: it plays real matches with the replay
system live, which is where a recording left open, a reel that never ends, or a bot shot into a
paused table would show up.

`shot.js` renders the aim frame and `shot-replay.js` renders a replay mid-flight, the hot-seat hand-off
and the strike point to `/tmp/pool-replay.png`, `/tmp/pool-handoff.png` and `/tmp/pool-spin.png`.

`t13`/`t14` boot two and three real pages in one process and give them a fake `mqtt` module over a
shared bus, so the relay's own code path (connect → subscribe → publish → onPacket) runs exactly as it
does in a browser, without a network. What they cannot cover is the brokers themselves: the CDN and the
three public WebSocket endpoints are only reachable from a real browser.
