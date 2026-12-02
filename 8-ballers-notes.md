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

## Physics
Fixed 120 Hz step with 6 sub-steps, linear friction 520 u/s², stop threshold 7 u/s, ball restitution 0.96, rail 0.90. Pockets swallow at 18 u. A ball only leaves the playing rectangle through a pocket mouth — its centre crossing the cushion line pots it — so nothing can rest half outside the table. Balls that end a shot overlapping (pushed into a pocket jaw) are separated afterwards, and the cue ball respawns on the first free spot instead of on top of another ball.

## Test coverage
`t1` rack/boot 8 · `t2` rules + coins + shop 41 · `t3` stress 300 random shots, 50-match bot league, CPU levels, 600 frames 10 · `t4` pointer/touch input, ball-in-hand, save + resume + corrupt save 23 · `t5` menu/shop/overlay buttons and the timer-driven CPU turn 15 · `t6` 50 full matches 6 · hub 33. **136 checks, run five times, zero failures**, plus a 1,200-random-shot probe (0 NaN, 0 balls outside the table, 0 resting overlaps, 0 stuck phases).
