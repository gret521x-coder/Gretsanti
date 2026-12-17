# Gretsanti

Launcher, group chat, Aurora and Pindutan — plain HTML files, no build step, no framework.

**The live copies run on the PHP host.** Pages is not used: the files are uploaded to the host and opened
from there. The repository is public, which is what lets a hosted page read a build file from it.

| What | Address |
|---|---|
| Launcher | `https://aidekupal.unaux.com/index.html` |
| Aurora | `https://aidekupal.unaux.com/Aurora.html` |
| Group chat | `https://aidekupal.unaux.com/gc-v5.html` |
| Pindutan | `https://aidekupal.unaux.com/pindutan-run.html` |
| FreeModel relay | `https://aidekupal.unaux.com/api-free.php` |
| Dispatch Deck | `https://aidekupal.unaux.com/dispatch.html` |

## Files

| File | Size | What |
|---|---|---|
| `index.html` | 31 KB | Launcher (an upload of `index-v5.html`) — Pindutan opens a three-slot picker, slot 3 plays the newest build |
| `index-v5.html` | 54 KB | Launcher in use — motion, and cards that open the file name the host actually has |
| `gc-v5.html` | 139 KB | Group chat — KDL skin, lightning storm, sky of stars/satellites/rockets |
| `api-v5.php` | 43 KB | Backend for the chat: log, presence, uploads, single admin slot |
| `aurora-v4.html` | 118 KB | Aurora — FreeModel only, KDL skin |
| `api-free.php` | 10 KB | FreeModel relay — key typed once in a browser form, streamed answers |
| `worker-free.js` | 5 KB | Same relay as a free Cloudflare Worker, for a host that blocks cross-site calls |
| `dispatch.html` | 376 KB | **The Dispatch Deck** — a call desk that reads a live caption and writes the dispatch blocks: summary paragraph, Safety Status line, destination lines, Why, Unconfirmed, Probing Questions, the Notice line and the two follow-up chips. The local engine decides the routing from the Rules V22 tables (all 24 Safety reasons, the 7 Non-Safety categories, the 14 On Trip names, the destination order and the urgency rules), and the host relay writes the summary prose when a key is set. Commands: `n` new call, `c` combined, `ns` non-safety routing, `status`, `help` |
| `dispatch/` | 236 KB | The decision pack — `master-prompt-v8.txt` (how the answer is written), `rules-v22.txt` (how the call is classified), `dispatch-build.json` (the pointer the page reads, plus the decision ledger), and `dispatch-write.php` (the host-side writer: key-checked, atomic, deployed at the host root). `node dispatch/build-pack.js` drops the two text files into the page as the embedded baseline |
| `aurora-v3.html` · `aurora-v2.html` · `Aurora.html` | 96 · 83 · 53 KB | Older Aurora builds, kept as fallback |
| `pindutan.html` | 44 KB | **The game hub — Alpha** — the page the first runner opens: **the password gate**, then seven chairs, all seven live (Pindutan, Chess, Zumang, Counter, Armstrong, 8 Ballers, 2048), what changed and a short about-this-page. Holds no game code, keeps itself current from `menuBuild`; its chairs load `feed.arena`, `feed.chess`, `feed.three`, `feed.counter`, `feed.armstrong`, `feed.ballers` and `feed.game2048` |
| `labs/zuma.html` | 108 KB | **Zumang, game three** — a zuma-style marble shooter on a carved stone board: a jade frog idol flanked by two gold sunbursts aims at your pointer (or your finger) and fires on click or **Space**, a chain that inserts where the marble lands, 3+ of a colour pops, a cut chain **pulls its back half up** to the front and chains the reaction, power-up marbles (🌀 reverse, 🐌 slow, 💣 bomb), a shot that misses breaks on the wall instead of bouncing, rings blooming where a colour pops, a gold quota gauge and green life gems on an ornate bar over the board (score, lives, quota — no level plate), a gold skull at the end of the track, the levels a name has **finished** ticked ✓ in the grid so they can be picked again, **100 levels in ten temples, each with a board of its own** (spiral, serpent, corridor, rosette or ring, fixed by the level number) with the pace, colours and quota tightening, Web Audio sound made from oscillators, a nickname door, and a score kept **by name** on the device with a **solo** post to the ladder when there is a signal |
| `labs/2048.html` | 41 KB | **2048, game seven** — the sliding tile puzzle in one file: a 4×4 board, or **3×3 and 5×5** with a best score of its own, **one merge per tile per turn** (four 2s make two 4s, never an 8), a 90/10 spawn of 2s and 4s, **2048 the win** with Keep Going, and 4096 and up in dark gold. Tiles glide on `transform`, new ones grow in, merged ones bounce, points float off the score. **Undo ×5** (or `Z`), arrows / W A S D / swipes, sound made by oscillators with a mute, dark mode, and the board, score and bests kept in `localStorage`. Tag **g1**, marker `2048-APP` |
| `labs/counter.html` | 149 KB | **KONTRA — Jungle Strike, game four** (the r8 rebuild of Counter) — a Contra-style run and gun on a 320×180 screen, crisp at any size because the canvas is scaled by whole pixels. **Four missions** — the beachhead, the cinder foundry, the verdant ruins and the omega citadel — 2600 to 3100 px of road each, ending in a **boss arena exactly 320 px long** and a boss that owns it (Dock Sentinel, Steel Mauler, Canopy Stalker, Omega Core; 46 to 92 HP, a faster second phase at half health). **Run, jump, and shoot up** — coyote time 0.1 s and a jump buffer of 0.12 s so the input never feels stiff, prone and aim-up, five hit points and three lives. **Four weapons** drift in pods over the road (rifle, machine gun, five-way spread, piercing laser), health pods heal two, and the shelves are generated so a **turret** sits on every third one. Enemies are grunts, turrets, drones and brutes; anything that falls in a pit stays there. Scoring: grunts 200, turrets 250, drones 220, brutes 450, pods 150, pickups 250, bosses 5000, plus a time bonus on the tally; `localStorage counter_hi` keeps the best. **Everything but the four painted backdrops is drawn by code** — the soldier, the guns, the bosses, the HUD, the title and the tally screens — and the backdrops travel **inside the page as data URIs**, so the file plays the same offline, from a blob, or straight off main. Web Audio sound made from oscillators (music per mission, no files), keyboard and touch pad. Build tag **c1**, opened from `counter`/`counterBuild`. Artwork lives in `labs/art/` and the source chunks in `labs/counter-src/` |
| `labs/art/` | 100 KB | The four painted plates the counter reads — `beachhead.png`, `foundry.png`, `ruins.png`, `citadel.png`, 320×180 in 32 colours, cut from 1376×768 paintings. `labs/counter-src/build.py` inlines them as data URIs, so the game itself carries no path to this folder |
| `labs/counter-src/` | 48 KB | The counter's source: `p1.js`–`p4.js` (input and sound, state and physics, enemies and bosses, renderer and test handle), `build.py` to put them back into `labs/counter.html`, and `test.js` — 46 checks on `jsdom` alone |
| `labs/fortress.html` | 60 KB | **Fortress** — retired from the hub when Counter took the fourth chair, but the file is still here and still plays — pixel-orc tower defence (TDv11, the Royal Knight build): a 15x10 tile board, **nine towers** (Archer, Cannon, Frost, Sniper, Poison, Tesla, Laser, Mortar, and a Bank that pays 8 gold every 4s), **eighteen monsters** — thirteen orcs, bats, gargoyles, wyverns, a warlord and a sky warlord, plus five classic archetypes (Goblin Sapper, Shielded Vanguard, Siege Ram, Dark Necromancer, Sky Harpy). Some **fly** straight over the walls, and the Cannon and the Mortar cannot touch them; shields eat steel and let magic through, the ram's armour eats steel and not fire. **The Royal Knight** is playable: tap him, tap the board, he holds the road; Royal Aura fires nearby towers 18% faster and Shield Bash stuns around him on a 12s button. It opens on a **boot screen** that caches `TD/resources/assets.json` behind a progress bar, and every sprite keeps a character-grid fallback, so a missing PNG is invisible. **Five maps** (Forest Trail, Serpent Pass, Swamp Loop, Frozen Canyon, Ashen Fortress) swap every five waves, refunding 60% of any tower the new road swallows; after wave 20 the stage loops at **+50%**. Tap a tower to upgrade (+35% dmg, +10% range a level), shift-tap to sell for 60%. Menu flashes, projectile trails, death bursts, floating damage numbers and a wave preview. Locked to 60 fps. **Every one of the 41 slots takes a PNG** — towers, the knight, the HUD portrait and a **painted background per map** included; the first map and the boot screen already wear one (`TD/images/maps/forest_trail.png`, 720×480), and the HUD shows a real knight portrait — and `TD/tools/install-sprite.js` refuses a picture with the wrong shape or no alpha before it ships. Build tag **f5**; the feed still names it `fortress`/`fortressBuild` |
| `TD/` | 2 KB | **The tower defence's art root** — `images/{towers,troops,monsters,heroes,ui}/` (36 keys), `resources/assets.json` (the manifest: key → path), `assets/` and `audio/` reserved. The game reads the manifest from `../TD/`, then from `main`, then from the copy written into the page; every key keeps a drawn canvas fallback, so a missing PNG never blanks a sprite or throws. `TD_OVERHAUL_NOTES.md` holds the prompt and filename for all 36 |
| `labs/chess.html` | 96 KB | **Chess, game two** — complete rules (castling, en passant, promotion, mate, stalemate, fifty-move, threefold, dead positions), VS CPU at three levels, two players on one page, **an online lobby over three relays with tap-to-challenge, a coin toss for colours, chess clocks, rematch, PGN/FEN and a scoresheet you can tap back through**, keeps itself current from `chessBuild`, six page themes, eight board palettes with a tint slider, three piece styles |
| `Screenshot.html` · `save.php` | 3 · 1 KB | Collectibles vault — password-gated image board |
| `index-v1…v4.html` · `gc`/`gc-v2…v4` · `api-v2…v4.php` | — | Archive, one design generation each |
| `agent-widget.js` · `api-ai.php` · `agent-demo.html` | 22 · 13 · 4 KB | Floating agent bubble any page can load |
| `diag.html` | 8 KB | Link diagnostic — says whether the PHP host answers, and why not |
| `pindutan-run.html` | 7 KB | **The first runner, frozen at the Nov 26 file** — no game code and no menu; reads the feed and opens `feed.html`, the hub. Left alone on purpose: every change since lives in the hub and the game |
| `labs/pindutan-v21.html` | 374 KB | Pindutan v54 — the game: the arena, its six other chairs behind ☰ Games (**Chess**, **Zumang**, **Counter**, **Armstrong**, **8 Ballers** and **2048** each open from the feed by their own field, checked before they run), a hall of fame with two boards (**1V1** and **Royale**, no **All**), Royale tiers read off Royale wins, and a **new season** button, and the build that keeps itself current. **God mode** (the maker's `++v` name) has two tabs now — **Ban / Kick**, and a **History** of every phone that walked into the lobby with the time this phone saw it, kept across reloads, in three places on the phone (a backup key and IndexedDB beside `localStorage`), posted to the host signed (`?action=logins`) where only God mode can read them back, and never trimmed: a long list folds the oldest visits of each name into one row that keeps the count and the first and last time, so no name or first-seen date falls off the top. The lobby carries a **match history** window on the left — who fought whom and who won, ten battles a player at least, for everyone in the room, never cleared; every battle also goes up to the ladder host (`?action=history`), signed, through an outbox that waits for a signal, and the same address, GET, is the public copy anyone can read. The gate opens straight on the nickname now. The **GLIDE** panel sets how a held piece moves, for the arrow keys and the on-screen ◀ ▶ ▼ alike. Watching a battle got a real live view: in a 1v1 the two wells sit side by side like the fight itself, and a group packs every board inside the view, sized to fit — one canvas, no stretched blobs, no scrolling. Before you challenge anyone the game asks once: **arrow keys or WASD** — two clickable keycap cards, the pick kept until the next login, and Space, E / T and P stay the same in both. The picker sits above every sheet (a ⌨ Keys button beside ☰ Games opens it any time), and a missing picker can never eat a challenge. The invitee picks keys too: tapping JOIN pops the same picker before the join goes out, and nobody reaches the board without keys — once the last player picks, both sides land on the battle at once — the 1v1 starts the instant the join lands (no timer a face-down phone can sleep through), and the maker's crown survives a reload of the same tab, with the K / I keys themselves toggling the pilot. Played on a PC now: the on-screen button pad is gone, the board always fits the screen at 100% zoom, and the mode row and chips run smaller. The fight screen is a player POV now: Hold + a slim stats rail on the left, a tall Next queue on the right of the board, the rival beyond it, one layout at every window size. The boards fill the window (big even at 490×500, following a browser resize), and while a fight runs the lobby chrome stands down and the rails go slim |
| `labs/pindutan-v20.html` | 192 KB | Previous Pindutan build, kept as the tested copy |
| `labs/pindutan-build.json` | 1 KB | The build pointer — which Pindutan is newest, where the deck lives (`menu` / `menuBuild`), and the ladder's address |
| `labs/worker-leaderboard.js` | 27 KB | The ladder as a Cloudflare Worker, for when a PHP host is not wanted — and, since v39, the public match history (`?action=history`: GET for anyone, POST signed) and the maker's login log (`?action=logins`: GET with the shared key, POST signed, Clear wipes it) that the PHP file does not have yet; plus `?action=decisions` — GET returns the stored Dispatch Deck packet, POST stores one signed with `DISPATCH_KEY` (200 decisions max, bad signature refused) |
| `wrangler.jsonc` | 1 KB | Cloudflare build config — the worker, its entry file, and its KV box |
| `labs/index.html` | 12 KB | The experiment list |
| `labs/` | 7 KB + | Experiments: Castle Defense, Call Spider (one file), the transcript extension, the auto clicker APK |

## Latest changes

**A dispatch desk now sits in the launcher, and it updates itself from the newest decision.** `dispatch.html`
reads a live caption — pasted text, a dropped screenshot, or both — and answers with the blocks the Master
Prompt asks for, in the fixed order: summary paragraph, Safety Status line, destination lines, Why,
Unconfirmed, Probing Questions, the Notice line, then the two chips.

- **The routing is decided by the rules, not by the model.** A local engine holds the Rules V22 tables: all
  24 Safety reasons with their rank, the 7 Non-Safety categories, the 14 On Trip names, the destination order
  (Safety, Resolutions, Trust, Claims, Regulatory Response) and the urgency rules. Urgency is computed and
  shown in the telemetry panel, and it never reaches the status line.
- **The newest packet wins.** The page reads `dispatch/dispatch-build.json` from the host, from the repo
  and (in auto mode) from Cloudflare, compares every copy's `updated` date and numeric `build` and keeps
  the newest — a stale local copy can no longer shadow a fresher remote one, and a tie goes to the local
  file, falling back to the copy inside the page. The packet carries the master prompt, the rules file
  and a **decision ledger**, and a ledger entry can change what the engine does — `note`, `suppress`,
  `boost`, `remap` or `absorb`. A packet that suppresses a trigger really stops that trigger, not just
  the badge.
- **The host relay writes the prose.** The FreeModel relay on the host is the default, so the key never sits
  in the page; the system prompt is the Master Prompt plus a condensed Rules digest plus the ledger. The local
  engine still classifies when the relay is off, so the desk never goes blank.
- **The boundaries that decide the hard cases are in the engine**: a discharge that is not aimed never becomes
  Physical violence, a weed smell alone never becomes Drugs, an under-36-hour overstay never becomes Safety,
  every neighbour complaint is Safety whoever relays it, a host report always carries an Unconfirmed line, and
  a trauma case never gets a probing question.
- **The pre-check is real.** Without the rules file the desk says only: please upload Rules V22.txt.
- **It runs on the maker's own machine too, and then the folder beside the page is the playbook.** Open it
  from `localhost` and the deck reads `dispatch/dispatch-build.json`, `dispatch/master-prompt-v8.txt` and
  `dispatch/rules-v22.txt` from disk first, then the repo, then the host. A page opened as a file cannot
  read the folder beside it, so the desk says so and asks for a small server:
  `python3 -m http.server 8000`, then `http://localhost:8000/dispatch.html`.
- **A new decision can be written in the page, and it is kept.** The ledger panel has an editor: **New
  decision** takes an id, a date, an area, an effect (`note`, `suppress`, `boost`, `remap`, `absorb`), the
  trigger it speaks to and the decision itself. It is kept in `localStorage` under `dispatch_decisions_v1`,
  it wins over the same id in the packet, it can be turned off and back on, and it survives a reload.
  **Export** writes the whole ledger out as a packet that can be pasted over `dispatch/dispatch-build.json`.
- **Nothing publishes itself.** A decision written on a device stays on that device — in
  `localStorage` — until the **Publish** button in the ledger panel is pressed. Publishing sends the
  whole effective packet (the ledger plus the pointer fields) to one destination, chosen right beside
  the button:
  - **GitHub** — commits `dispatch/dispatch-build.json` through the Contents API. Needs a fine-grained
    personal access token with *Contents: write* on `gret521x-coder/Gretsanti`, the repository and the
    branch. The token stays in the browser's `localStorage` (`dispatch_cfg_v1`), is sent only to
    `api.github.com`, and is typed into Settings → Publish.
  - **Host (unaux)** — POSTs the packet to `dispatch-write.php`, a small atomic writer uploaded to the
    root of the PHP host beside `dispatch.html` and the `dispatch/` folder. Set your own key in
    `DISPATCH_KEY` inside that file and type the same key in Settings → Publish; the key is checked
    before anything is written and is never echoed back. It writes `dispatch/dispatch-build.json` in
    one go (temp file + rename), so a reader never sees half a packet. A GET on the same address
    returns the stored packet.
  - **Cloudflare** — signs the packet with `DISPATCH_KEY` and POSTs it to the ladder Worker
    (`labs/worker-leaderboard.js`, `?action=decisions`), which stores it in KV under the `decisions`
    key. Set `DISPATCH_KEY` as a secret in the Worker's settings and type the same key here. The stored
    packet is public on GET (any copy of the deck can read it); POSTs are limited to 200 decisions and
    refuse a bad signature.
- **The newest packet wins, whichever copy it came from.** On sync the deck reads the packet from the
  host, from the repo, and (in auto mode) from Cloudflare, compares each one's `updated` date and
  numeric `build`, and keeps the newest — a local copy no longer shadows a fresher remote one, and a
  tie goes to the local file. The effective ledger is that packet plus this device's own decisions,
  which always win over the same id in any packet.
- **To put it on the host:** upload `dispatch.html` to the root of the PHP host and the `dispatch/`
  folder beside it — the pointer, the master prompt and the rules file — plus `dispatch-write.php` at
  the root if the host destination will be used. The page reads the packet from there first, then from
  the repo, then from the copy inside the page. A newer decision reaches every copy either by pressing
  **Publish** (above) or by editing `dispatch/dispatch-build.json` directly and bumping `build` and
  `updated`; the desk picks it up on the next sync.

New, in `.arena-tests`: **`node dispatch.js`** (the routing, the block shapes, the chips, the reset art, the
urgency rules and the summary rules), **`node dispatch-sync.js`** (a fake host serving a newer packet, the
ledger changing the routing, the packet surviving a reload, the pre-check and the auto-reset),
**`node dispatch-decisions.js`** (a local run reading the folder beside the page, a decision written in the
page winning over the packet, a decision turned off, the decisions surviving a reload, and the export) and
**`node dispatch-publish.js`** (each of the three destinations receiving the packet with its key, a wrong
key refused, the Cloudflare signature verified against the Worker's own `dispSig`, the host writer's key
check and atomic rename, and the newest-packet selection across local, host, repo and Cloudflare).

**The maker's login history lives on the host now too — and only God mode can read it.** The three
on-device copies from the last build stay exactly as they were; the host box is a fourth, and the one that
survives the browser wiping the site clean.

- **Every phone posts its own visits** to the ladder host (`?action=logins`), signed with the shared string
  the board uses, through an outbox that waits for a signal. Only what changed in a save goes up — never the
  whole list, and never a folded row (a fold is a local storage trick).
- **Reading wears the shared key**, and the game only asks from God mode: a player's copy never fetches the
  log, and the keyed URL never even goes out. The host keeps the newest **4,000** visits; one GET brings the
  newest 1,000, merged in by the same visit rule the phone merges by.
- **Clear empties that box too** — the same shared key a season reset uses — and a **cut stamp** keeps a wipe
  done while offline from being undone by the next pull: rows older than the stamp stay gone, new visits
  after it come through.

`node god.js` grew to **25 checks**: a walk-in posted signed (and the signature verifies with `godLogSign`),
an offline visit waiting in the outbox and going up when the host returns, a player's copy never asking for
the keyed read while the maker's does, Clear emptying the host box with the key, and folded rows never
travelling. `node worker.js` grew to **22**: the log closed without the key, signed posts that update a visit
without duplicating it, a rename keeping both names, one bad visit refusing the whole post, the 4,000 cap,
and Clear with the key.

**Every match is saved online now, for everyone.** The match window still keeps its own copy on the phone —
that part did not change — and every finished human battle now also goes up to the ladder host
(`?action=history`), signed with the same shared string the board uses.

- **The host side is a new endpoint on the Worker** (`labs/worker-leaderboard.js`; the PHP twin does not have
  it yet). `GET ?action=history&limit=100` is open to anyone — no signature, no name, no login — and returns
  the newest battles, oldest first. `POST ?action=history` appends signed rows: one bad row refuses the whole
  post, the same battle key is stored once, and the window holds the newest **4,000** battles.
- **The phone side queues instead of losing.** Rows wait in an outbox (`pindutan_mh_outbox`) until the host
  says yes, so a battle fought with no signal goes up by itself next time — the same deal the ladder report
  already had. Whenever the window opens (and when the ladder address settles at boot) the public copy is
  pulled back and merged in like rows from another phone.
- **Two merge fixes on the way.** A Royale row keeps its commas through the merge, so a pulled battle still
  reads `out · Bea, Kiko, Rey` and not `lost to Bea Kiko Rey`; and the merge takes the full hundred rows a
  pull or a catch-up packet carries, where it used to stop at sixty and quietly drop the newest twenty of a
  newcomer's catch-up.

New, in `.arena-tests`: **`node worker.js`** — 22 checks that load the real Worker file against a fake KV:
a signed report moves the ranks, a wrong signature does not; anyone can read the history while only a signed
POST can append; one bad row refuses the whole post; forty-one rows in one post are refused; the window stays
4,000 wide with the oldest falling off; and `reset` still clears the board without touching the history.

**God mode's login history can no longer be deleted by the page.** It was being lost — "after a day every
player is gone" — and three things were doing it:

- **A save was an overwrite.** A tab left open since yesterday carries its own older list; the moment it saw
  a new arrival it wrote that older list back, and every name it had never heard of was gone. A save is now a
  **merge**: the list already on the phone and the backup come first, the caller's list is added to them. A
  stale copy can add a name and a fresher time; it can never remove one.
- **There was only one copy.** `localStorage` was the whole history — clear that entry, or let a browser hand
  back an empty one, and nothing was left. The list is now kept in **three places** on the phone: the main
  key, a backup copy, and IndexedDB. On the way in the three are merged, so an empty main key is refilled from
  the other two instead of starting the list again.
- **Two copies of one visit could split in two.** Rows now merge when they are the same phone and start less
  than the two-minute visit gap apart, so a copy with a slightly different clock is still the same visit — the
  fresher time wins and every name the visit was seen under is kept (`Bea · was Nate`). A real silence is
  still a new visit.

`Clear` is still the only thing that removes anything, still asks with a no, and now empties all three copies.
The match history got the same guard: its saves merge too, so a stale tab cannot take a battle away either.

`node god.js` grew to **20 checks**: a stale tab that only ever saw two rows cannot shrink a list of five, the
backup refills an emptied main key, a three-day-old list still lists all three names, clocks three seconds
apart are one visit while five minutes apart are two, 5,000 visits past the old 400-row cap still count as
5,000, and Clear empties every copy (it is 25 with the host copy, above).

**A match history window on the left of the lobby — for everyone.** Every human battle that ends is written
down: who fought, against whom, who won, and when. It is not the maker's window and it is not behind a key —
anyone in the lobby sees it, and it says who beat whom in the room right now.

- **Where it sits.** On a wide screen the window is docked down the left edge, beside the lobby, open for as
  long as the lobby is. On a phone there is no left edge to dock to, so a slim **⚔ Matches** tab rides the
  left edge and slides the window in — the lobby is never permanently covered. Leaving the lobby (into a
  battle, or a game) puts both away.
- **One pill per match.** Each pill is one battle: `Nate vs Kiko` on top, `Nate won` in green (`Nate lost` in
  red) under it, and the day on every stamp — `Dec 9 · 15:37`. A Royale has no single beater, so it wears a
  Royale tag and names the room instead: `Ace vs Bea, Kiko, Rey`. Thirty pills fit the window; anything older
  is counted below them (`+2,970 earlier (1,980W · 990L)`), not hidden.
- **Nothing is ever cleared.** There is no clear, no reset, no wipe — the only button on the window is the ✕
  that closes it on a phone. The rows live on the phone (`pindutan_match_log`) and survive a reload; at 2,000
  rows the oldest rows of each player fold into one counted row, so a long history loses no battle and no
  player.
- **The room agrees.** A win writes one row per player it was fought against, keyed by that battle, and the
  phone tells the room over the relay it already has. A phone that just walked in is caught up with the newest
  80 rows, so two phones that both saw a battle still show one pill for it. Solo runs and VS CPU never count —
  the same rule the ladder keeps.

New, in `.arena-tests`: **`node match.js`** — 25 checks against the real page: the window and its two homes,
a win, a loss, a group battle, a battle from another phone, duplicate packets, rubbish in a packet, ten lines
and the eleventh counted, 3,000 battles that lose nothing, a reload, no way to clear it — and the host copy: a
battle posted signed, an offline row waiting in the outbox and going up when the host returns, and a pull of
battles this phone never saw, commas and all. **`node keys.js`** — 6 checks on the burst shortcut: E and T
both route to it, a short gauge keeps its charge, no battle means nothing fires, and typing in a field never
sets it off. **`node spectate.js`** — 9 checks on the live view: two wells side by side like the battle
itself, a group packed in a grid, seven boards inside a phone-wide view, the waiting line finally cleared,
and the battle cards come back when you join instead of watch. **`node controls.js`** — 10 checks on the
keys picker and the WASD scheme: asked before the first challenge, saved until the next login, movement
routed per scheme, Space / E / T the same in both, and "not now" sends nothing — plus the regression that
caught the v48 bug: the picker must stack above the lobby sheet, the lobby button re-opens it, and a broken
picker still lets the invite fly. The invitee flow is pinned too: JOIN asks first, “not now” keeps
the invite up, and beginBattle waits for keys whatever path calls it — then walks onto the board at once. The
crown is pinned to the session storage (survives a reload, never permanent storage), the K / I keys toggle the
pilot for the maker only, a 1v1 join sends START synchronously, and the same battleId never re-deals a board.

**God mode's login history only ever grows.** The **History** tab keeps every phone that walks into the
lobby, with the time this phone saw it. Two things were quietly eating it:

- **The oldest 400 visits fell off the top.** `godLogSave` wrote `slice(-400)`, so in a busy lobby — or after
  a long evening of testing — the first name in the list, and the date it first walked in, simply vanished.
  A long list now **folds** the oldest visits of each name into one row that keeps the count, the first time
  and the last. Seven hundred arrivals from five names are still five names and seven hundred visits, and the
  first-seen stamp is still the first one. Only **Clear** takes anything away, and that is a question with a no.
- **The head counted rows, not visits.** It now adds the visits up, so a folded row still reads honestly
  (`5 names · 700 visits`), and a name that comes back is one more visit rather than a new row.
- **A rename inside one visit erased a name.** Typing a new nickname within the two-minute visit window
  overwrote the name already on the row, so the name they walked in with vanished from History. It is kept
  now and the pane says both — `Bea · was Nate` — one row, one visit.

New, in `.arena-tests`: **`node god.js`** — seven hundred arrivals, the phone copy, a reload, a returning
phone, and the Clear question, run against the real page in jsdom. The same script fails on the old build
(400 visits lost, 300 gone), which is how the fix was checked.

**A phone pass over the six chairs — nine bugs, all of them real on a handset.** The audit walked every page
with a real `@napi-rs/canvas` behind it, so the games were rendered frame by frame and looked at, not just
read:

- **Sound on Safari.** Counter, 8 Ballers and Armstrong created their `AudioContext` and never woke it. iOS
  hands it back **suspended** until a gesture resumes it, so the game ran perfectly and made no noise — while
  every node quietly played into a dead context. All three now resume a suspended context, Armstrong on the
  first tap as well as on every sound.
- **Pull-to-refresh mid-run.** Only the arena set `overscroll-behavior`. On Android Chrome a downward swipe at
  the top of the page can reload the tab and throw the run away; every full-screen page sets it now — chess,
  Zumang, KONTRA, Armstrong, 8 Ballers and 2048.
- **The home bar ate the buttons.** Counter, Zumang and 2048 ask for `viewport-fit=cover`, then pinned their
  bottom rows to a flat `12px` — under an iPhone's home indicator, where taps go to the system. The pad, the
  invite card, 2048's footer and Zumang's shell now add `env(safe-area-inset-bottom)`.
- **Long-press on the pool table** raised the iOS call-out/selection over the felt — 8 Ballers had no
  `user-select`/`touch-callout` rule at all. Both are off now, except in the nickname field where a name has
  to stay selectable.
- **The launcher's last card** sat under iOS Safari's toolbar: `index.html` sized itself with `100vh`, which
  is taller than the visible page. It is `100dvh` now, with the old `100vh` line kept underneath.
- **8 Ballers and Armstrong never stamped their build.** The feed advertised `b1`/`a3` and neither page said
  so anywhere, unlike every other chair. Both carry it now (`b2`, `a4`), on the header and the title screen.
- **The kit shipped a suite that could only crash.** `.arena-tests/counter.js` pointed at
  `labs/counter-src/test.js`, which is the *older* Counter's source and no longer boots against the page that
  ships — so that suite failed on `main` before and after anything here. It now runs the nine suites that
  match the game (t7–t15). And `labs/counter-src/build.py` would have **spliced the old engine over the
  shipped page**; it refuses to build when the page is the newer KONTRA engine.
- **2048's small controls** were 31px tall for a fingertip. Under `pointer: coarse` the size buttons grow
  downwards (same width, so the header still fits 320px) and the footer link gets a 40px target.
- **Armstrong's hidden Cancel** threw when clicked with no game running (`state.meta` on null). Unreachable
  behind `display:none`, and guarded now anyway.

| | |
| --- | --- |
| ![8 Ballers, racked](labs/assets/pool-rack.jpg) | ![Zumang](labs/assets/zumang-board.jpg) |
| **8 Ballers** — the fifteen in a proper triangle, the 8 in the middle of the third row, a 0.4px clearance on the tightest pair | **Zumang** — the chain on its groove, the frog cannon loaded, every marble riding the curve |
| ![KONTRA, stage one](labs/assets/kontra-stage.jpg) | |
| **KONTRA** — stage 1 of 10, both players on the shelf, the water gap on the right | |

These are frames the harness above actually rendered — not mock-ups.

Everything still passes: `2048` 40, `chain`/`hub2`/`hub3`/`maincase`/`localrun` green, Counter's nine suites
green, the hub suite 286 and the launcher suite 35.

**"◀ ALPHA" lands on Alpha, not on its source.** Every way back to the hub used to be a plain link to the
hub's raw address — and `raw.githubusercontent.com` serves HTML as plain text, so the tap showed the menu's
source. Now the games hand the page over instead: they fetch Alpha (the file next door first, so a folder
copy still works, then `main`), check it is really the hub — `HUB-MENU` marker, a whole page, past the size
floor — and `document.write` it, exactly the way the hub opens a chair. The three places that had it are
fixed: **2048**'s ◀ ALPHA (**g2**, now **g3**), the retired **`counter-legacy.html`**, and the arena's **open the deck ↗**
(**v54**). No answer from the host, and each says so in words — nothing is ever opened as raw text again.

**The seventh chair is 2048.** A new tile sits under 8 Ballers: the sliding tile puzzle, built from
scratch in `labs/2048.html` and wired the way the other six are. The hub is **`m19`** with seven tiles, and
the feed carries it in its own fields:

```json
"game2048": "…/main/labs/2048.html", "game2048Build": "g3", "menuBuild": "m19"
```

The rules are the real ones: one merge per tile per turn, so `[2,2,2,2]` becomes `[4,4]` and not `[8]` or
`[4,8]`, and `[4,2,2,0]` becomes `[4,4,0,0]`; a move that changes nothing spawns nothing; new tiles are 2s
nine times out of ten. **2048 is the win** and the panel asks Keep Going or New Game; a full board with no
move left is the end, with the final score and Try Again. 3×3, 4×4 and 5×5 each keep their own best on the
device, and 4096 and up are painted dark with gold text. Tiles move by `transform` with a 120ms transition
over a slot grid that never moves, new tiles scale in, merges pulse, and the points float off the score box.
Arrows, W A S D, or a 30px swipe move it; input locks for 120ms so a held key cannot outrun the animation;
**Undo** holds five moves (`Z` or `Ctrl+Z`) and the button greys out when there is nothing to take back.
Sound is oscillators only — no files — with a mute, and the theme, board, score and bests survive a reload
(`alpha2048.v1`). The arena is **v54** for the same reason: its ☰ Games sheet now lists all seven chairs, so
the sheet is the same list as the deck.

**The fourth chair is Counter — the last road.** Fortress has stepped down and a Contra-style run and gun has
taken its tile: four missions, four bosses, four guns, and a weapon pod drifting over every stretch of road.
The hub is **`m19`** and seven tiles. `labs/counter.html` is one file with every picture inside it; the
feed names it the way it names the rest:

```json
"counter": "…/main/labs/counter.html", "counterBuild": "c1", "menuBuild": "m19"
```

Fortress keeps its file, its `f5` tag and its feed fields — no chair points at it any more. Everything else on this page
describes Counter below, and Fortress is kept as the retired build it now is.

**The sixth chair — 8 Ballers — and a new Armstrong.** The hub is `m17`: six tiles, with **8 Ballers**
directly under **Armstrong**. `8-ballers.html` is real 8-ball pool — break, open table, solids or stripes,
fouls with ball in hand, and the 8 only counts once your group is cleared; **1v1** hot-seat or the **CPU** at
three levels, coins for wins, and a shop selling cues and tako (chalk) you keep on the device, plus a rack you
can resume later. `armstrong.html` is the newer Kingdom Rush defence, `a4` — one file, every image embedded.
The feed names both, so nothing else has to move:

```json
"armstrong": "…/main/armstrong.html", "armstrongBuild": "a4",
"ballers":   "…/main/8-ballers.html",  "ballersBuild":  "b2",  "menuBuild": "m17"
```

Both new chairs look for the file **beside the hub** before they ask GitHub, so a folder copy plays with no
line at all, and the old five chairs are untouched. `armstrong.html` and `8-ballers.html` sit in the repo
root next to `pindutan.html`; the launcher carries them as PLD-07 and PLD-08.

**One-character fix on the labs page.** `labs/index.html` had an unescaped apostrophe in a single-quoted
note (`Kupal's brain`), which stopped the whole script. It is escaped now, so the gallery paints.

**Build numbers — v21 stops at nine.** A minor number is one digit, so a build after `v21.9` is `v22`, and the
ones after that are `v22.1`, `v22.2` … up to `v22.9`, then `v23`. The file the board lives in keeps its old
name, `labs/pindutan-v21.html`, so the feed and every saved copy keep working; only the tag on the page moves —
the badge reads `v22` and the line under the wordmark reads `v22.1`.

**Launcher — Pindutan opens a short list before the game.** PLD-02 no longer jumps into a fixed build. It
opens a picker with three rows — **1** and **2** sit there marked `TBD` (greyed, waiting for a game), and **3
Pindutan · our latest build** reads `labs/pindutan-build.json` on `main`, fetches the build that file names,
refuses a half download, and hands the whole page over to it once it is whole. So the launcher is a runner
too, and `pindutan-run.html` is left exactly as it was. No signal, and it says so, with **Try again** and the
hosted copy. Both launchers carry it, `index.html` and `index-v5.html`, and a saved grid moves with it —
`pindutan.html`, `pindutan-v18/20/21.html`, `labs/pindutan-v21.html`, the hosted copies and even
`pindutan-run.html` all open the list now. To fill an empty row, give it a `url` in `PINDUTAN_SLOTS`. The deck
at `pindutan.html` keeps its own six chairs for the runner and for anyone who opens it directly; nothing
here changes it. Also fixed in both launchers: the wording and upgrade tables were declared below the
"still unlocked" check, so a reload hit a dead zone inside `getApps()`, the `catch` swallowed it and the
player's saved grid was thrown away — they are declared above that check now.


**Pindutan runner — one small file, always the newest game.** `pindutan-run.html` holds no game at all: it
reads `labs/pindutan-build.json` on `main` and then loads the build that file names, so a copy kept on a phone
never goes stale. If the repo cannot be reached it says so, offers a retry and a link to the hosted copy.

**Runner → hub → game.** The first link is frozen; everything after it keeps itself current.

1. `pindutan-run.html` — the **first runner**: no game, no menu. Reads `labs/pindutan-build.json` and opens
   `feed.html`. It refuses anything under 20 KB that is not a whole page carrying the `SELF-UPDATE` marker, and
   if it cannot get one it says why, offers a retry and a link to the hosted copy. **This file is frozen**:
   it is byte-for-byte the version from Nov 26 and is not to be touched again — which is exactly why the hub
   below is 29 KB and still carries that marker.
2. `pindutan.html` — the **game hub (m19)**, wordmark **Alpha**, 44 KB, no game code. It asks for **the
   password** first — that is where the lock lives now — and then shows seven chairs: **Pindutan** opens the
   build the feed calls `arena`, **Chess** opens `chess`, **Zumang** opens `three`, **Counter**
   opens `counter`, **Armstrong** opens `armstrong`, **8 Ballers** opens `ballers`, and **2048** opens
   `game2048`. Under the chairs:
   **what changed** and a short **about this page**. The hub keeps *itself* current
   from `menuBuild`/`menu`, and it checks the feed on every open and on every tap of its strip.
3. `labs/pindutan-v21.html` — the **arena** (v54): the game. It carries the same seven chairs behind a
   **☰ Games** pill in its header, and it updates itself from `arena` in the feed. A chair reads its own field
   (`arena`, `chess`, `three`, `counter`, `armstrong`, `ballers`, `game2048`), fetches that file, refuses anything that is not a whole page with
   the right marker, and only then hands the tab over to it — so the pill opens the newest Counter, not a copy
   kept inside the arena. Its gate opens **straight on
   the nickname**: the password step is gone, because it is asked one page earlier, in the hub.

## 2048 — the seventh chair

`labs/2048.html` is game seven, **41 KB**, tag **g3**, opened from `game2048`/`game2048Build` in the feed.
One file, no libraries and no pictures: four classes do the work — `StorageManager` (the `alpha2048.v1` key:
theme, sound, size, best, and a board plus undo history per size), `SoundManager` (oscillators, a gain
envelope, and nothing loaded from disk), `GameEngine` (the board, the merge rule, spawn, score, win, over,
undo) and `Renderer` (a slot grid that never moves, a tile layer above it, and one `<div>` per tile that
only ever changes its `transform`).

The merge rule is the one the spec asked for: a sweep takes the leftmost tile first, merges it with its
neighbour **once**, and marks the survivor so it cannot merge again in the same move — so `[2,2,2,2]` is
`[4,4]` (and scores 8), `[4,2,2,0]` is `[4,4,0,0]`, and `[2,2,4,0]` is `[4,4,0,0]` while the 4 stays put. New
tiles are 2s nine times in ten; a move that changes nothing spawns nothing and returns `false`, so a key
held down cannot farm tiles. 2048 opens the win panel (Keep Going keeps the same board and lets play run
past it; New Game resets), a full board with no move left opens the end panel with the final score and Try
Again, and any tile at 4096 or above is painted **dark with gold text** (`data-big="1"`).

The **◀ ALPHA** in its footer does not link the hub's raw address — that would show the menu's source, not
the menu. It fetches Alpha (folder copy first, then `main`), checks it really is Alpha — the `HUB-MENU`
marker, a whole page, past the size floor — and writes it in place, the same hand-over the hub makes when it
opens a chair. No answer, and it says so in words instead of dumping text on the page.

Input is one entry point: arrows, `W A S D`, `Z`/`Ctrl+Z` for undo, and pointer/touch swipes of 30px on the
dominant axis, all with `preventDefault` so the page never scrolls under the board. Every accepted move takes
a 120ms lock so a fast keyboard cannot outrun the animation. `Undo` keeps five moves, restores the board and
the score, and greys out when there is nothing left. The theme, sound, size, board, score and bests are
written to `localStorage` on every move, so a reload lands on the same board — with the size's own best score
beside it. The board is sized off the window (a square that fits the stage, up to 480px), so it works down to
320px wide.

![Counter — the last road](labs/assets/counter-cover.png)

`labs/counter.html` is game four, **KONTRA — Jungle Strike**, 149 KB, build tag **r8**, opened from
`counter`/`counterBuild` in the feed. It is a Contra-style run and gun on a **480×270** screen: **ten stages**
instead of four roads, a boss waiting at the end of each, one soldier or two on the same screen (TISOY and
KALOY), and a single co-op lobby where **INVITE is the only door**. The canvas is scaled by whole pixels, so it
is crisp on a phone and crisp on a desktop instead of soft.

> Everything in the paragraphs below describes the **older four-road build (`c1`)** — the art, the physics and
> the scoring carried over into the rebuild, but the campaign, the bosses and the handle have moved on. The
> game's own suites (`.arena-tests/t7.js` … `t15.js`) are the description that is current, and the handle they
> hold is `window.Kontra`.

**The run.** Arrow keys or the pad move, **Z** jumps, **X** fires, **W** aims up, **S** goes prone, **P**
pauses. Coyote time is 0.1 s and the jump is buffered 0.12 s, so a jump that is a frame early or a frame late
still happens — a held jump lifts 33 px, a tapped one 27, and no pit on any road is wider than 42. Five hit
points, three lives, and a pod of health every so often.

**The guns.** Four weapons drift over the road in pods: the **rifle** (0.15 s, two damage), the **machine
gun** (0.07 s, one), the **spread** (five ways, 0.24 s) and the **laser** (three damage, pierces two). Rounds
that leave the screen cost nothing, so the spread gun is worth chasing.

**The roads.** Four missions, and each one is a little longer and a little meaner than the last:

| Mission | Road | Boss | HP |
| --- | --- | --- | --- |
| 1 | **Beachhead** — 2600 px | Dock Sentinel | 46 |
| 2 | **Cinder Foundry** — 2800 px | Steel Mauler | 62 |
| 3 | **Verdant Ruins** — 2900 px | Canopy Stalker | 74 |
| 4 | **Omega Citadel** — 3100 px | Omega Core | 92 |

The last **320 px** of every road is the boss arena, and the camera stops scrolling there — every boss fight
is the same size on screen, whatever the road behind it. Bosses drop into a faster second phase at half
health. The shelves are generated per mission rather than authored by hand: a low shelf, a high one and
occasionally a third, spaced 186 px apart on the beach and 150 by the citadel, with a **turret** on every
third one. Enemies are grunts, turrets, drones and brutes; anything that walks off the edge of a shelf falls
and is gone for good.

**The scoring.** Grunts 200, turrets 250, drones 220, brutes 450, pods 150, weapon pickups 250, bosses 5000,
and a time bonus on the tally — `(120 − seconds) × 20`. The best is kept in `localStorage counter_hi`, and
the tally screens carry it forward.

**What is art and what is code.** The soldier, the guns, all four bosses, the enemies, the HUD, the title
screen and every panel are **drawn by code** — no sprite sheets to keep in sync. The four backdrops are
painted at 1376×768 and cut down to 320×180 in 32 colours — the finished plates sit in `labs/art/`, twenty-odd
kilobytes each — and they travel **inside the page as data URIs**, so the single file plays the same offline,
from a blob, or straight off `main`. Sound is made from oscillators, music included, with a mute button.

**Where the source lives.** The page is assembled, not hand-kept: `labs/counter-src/p1…p4.js` hold the
game in four chunks (input and sound, state and physics, enemies and bosses, renderer and the test handle) and

```
python3 labs/counter-src/build.py     # inlines the plates, rewrites labs/counter.html
```

puts them back together. The build is deterministic — the same chunks and the same PNGs give byte-identical
HTML. **These chunks are the older build**: the page that ships is the KONTRA engine, which they do not have,
so `build.py` now refuses to run rather than splice the old game over the new one. That is also why
`labs/counter-src/test.js` no longer boots: it is the four-road suite. The current checks live in
`.arena-tests/t7.js` … `t15.js` and run on `jsdom` alone:

```
npm i -D jsdom && node labs/counter-src/test.js
```

`window.KDL_COUNTER` is the handle the tests hold: `start(i)`, `step(n)`, `toBoss()`, `hitBoss(n)`,
`kill()`, `map()`, `warp(x, y)`, `info()`, plus plain getters for state, mission, score, lives, hp and the
boss's health. Every screen in this README's artwork was taken through it.

**Fortress is retired, not deleted.** It was game four until Counter took the chair and stayed out of
the six when Armstrong and 8 Ballers arrived: the file is still on
`main` at `labs/fortress.html` (build **f5**), the feed still names it, and it still plays — it is simply not
one of the six chairs any more. What follows describes it, and the `TD/` art root it reads.

**The `TD/` art root.** Everything the tower defence draws lives in one folder, mapped key by key in
`TD/resources/assets.json`:

```
TD/images/{towers,troops,monsters,heroes,ui}/  36 keys, one folder each
TD/resources/assets.json                       the manifest: key → path
TD/assets/  TD/audio/                          reserved for atlases and sound
```

The game looks for the manifest at `../TD/…` (which is `/TD/…` whether the page is served from `labs/`
or written into the arena), then on `main`, then falls back to the copy written into the page — so
hosted copies, phones and offline all boot. Every key has a **drawn canvas fallback**: the character
grids are the art until a PNG lands, which is why a missing file can never blank a sprite or throw.
`KDL_FORTRESS.spriteMode(key)` says `png` or `drawn`, and `TD_OVERHAUL_NOTES.md` has the prompt and
the filename for all 36.

`labs/zuma.html` is game three: **Zumang**, 108 KB, build tag **m4**, opened from `three`/`threeBuild` in the
same file. Its door is the same door chess has — a nickname, once, before the board — and the name it is given
is the key to everything after it: the best score, the levels opened, the sound preference, all kept on the
device under that name, and the run posted to the ladder as a **solo** score (a score, not a battle: it never
touches a win column). With no signal the run is still saved locally and the board says the ladder is out of
reach; when the signal comes back the next run posts.

**Zumang — how it plays.** The track is a Catmull-Rom spline through the map's waypoints, and every marble's
position is a distance along it, so a chain is just a front position and a list of colours: inserting a marble
re-spaces the whole run along the curve instead of moving it in straight lines. Three or more of a colour
pop; the piece that was cut free is then **pulled forward** until it touches the piece in front, which is what
makes a chain reaction possible — if the two ends match, they pop too, and the combo multiplier climbs to ×9
while the reactions keep coming. The frog is placed automatically in the roomiest pocket near the middle of the
map, so every map gets a shooter that can actually see the track.

**A missed shot breaks on the wall.** A marble fired into bare stone dies where it strikes, with a small puff of
dust, instead of bouncing off the edge and possibly finding a match on the way back — missing costs a marble,
not a lucky one. The aiming line walks the same walls, so it stops where the shot would. When a colour does pop,
a white strike ring and a ring in that colour bloom from the spot with a soft glow under them, wider for bigger
runs and higher combos, and a three-chain shakes the board slightly.

**The save remembers the levels a name has finished.** Each name carries a `done` list beside its best score and
the level it has reached; the level grid paints a finished level with a green **✓** and lets the picker start it
again, while levels the name has not reached stay locked. A save written before this build has no `done` list and
is read as finished up to the level the name had already reached, so nobody loses a cleared temple. The ornate
bar carries the score, the lives and the quota — the level plate is gone from it, and the level's name only greets
you where a level opens.

**A hundred boards.** Each level draws its own map from five generators — spiral, serpent, corridor, rosette and
ring — seeded by the level number, so a board is the same board every time you come back to it, and all five
shapes are used in every twenty levels. Each candidate line is **checked before it is used**: long enough for a
stage (44–68 marbles), inside the board past the way in, no two turns of the track closer than a marble and a
half, and a clear pocket near the middle for the frog. A board that fails is drawn again with another seed, so a
level can never open on an unplayable track. The quota is a share of the track rather than a fixed number, so a
level plays the same on a phone and on a desktop, and losing a life brings the snake again from the start — the
quota starts over with it, so a life lost can never leave an empty track that would count as a cleared level.

`labs/chess.html` is game two: a complete chess app of its own, 96 KB, with its own build tag (`c7`) and its
own feed field, so it updates itself the same way the arena does. It reads `chessBuild`/`chess` from the same
small build file, checks that the page it finds is whole and really calls itself that build, and opens it —
`sessionStorage` stops a copy that was just swapped in from swapping again.

**Chess — the whole game, not a demo.** The rules are the real ones: castling on both sides with every
restriction (rights, empty squares, no castling out of, through or into check), en passant, all four promotion
pieces, check, checkmate, stalemate, the fifty-move rule, threefold repetition and dead positions (K vs K, K+B,
K+N, bishops on one colour). The move generator is proved by perft — 20 / 400 / 8902 from the start position,
48 / 2039 from Kiwipete, 6 / 264 from the promotion position, 44 / 1486 from the tricky middle game — and the
scoresheet is written in real SAN, with disambiguation and `+` / `#`. Play the CPU or two players on one page.

**The three CPU levels are three different players.** Beginner looks one move ahead, does not follow captures
through and throws a move away one time in five; Intermediate looks two moves ahead, takes anything left
hanging, and still slips once in twelve; Advanced looks three moves ahead, follows every capture to the end and
never slips. The search is a White-positive alpha-beta with a quiescence pass, and the evaluation knows about
material, piece-square tables, a bishop pair and doubled pawns. The look is
yours: six page themes, eight board palettes with a tint slider that recolours both squares, and three piece
styles (classic, outline, neon). Everything you pick is remembered.

**Chess online — one lobby, no room codes.** The same three public brokers Pindutan uses (EMQX, HiveMQ,
Mosquitto) carry one lobby channel (`kdl/chess/v1/lobby`); a BroadcastChannel and a storage bus cover the tabs
on one device for a browser that blocks WebSockets or the relay library. Names appear in the lobby as players
arrive and drop off after twelve silent seconds. Tap **⚔** beside a name and a temporary room
(`kdl/chess/v1/m/<id>`) is opened for the two of you, with an **Accept / Decline** bar at the other end.

**The colours are tossed, not handed out.** Both players put a coin in; if the two coins agree the inviter has
White, if they disagree the other player does. Each side works the answer out from the same two numbers, so both
of you agree, and neither can steer it. A toss bar slides in and names the colours, and the board turns round
for whoever gets Black. A rematch tosses again, so the colours change hands.

**Clocks, if you want them.** 3+2, 5+0, 10+0, 15+10, or none at all. The increment is added as you move, the
clocks travel with every move so both sides agree on the time, and a flag that falls ends the game for both of
you — sent as a `FLAG` packet, not left to the loser to admit. The room stays open when a game ends so a
**rematch** is one tap away, and **PGN / FEN** are one more (both copyable). Tap any move on the scoresheet to
look at that position; the live game never moves while you look.

Moves travel as squares and are re-checked with the local rules before they are played, so a stale or bogus
packet cannot put an illegal piece on your board; resign, draw offers and rematches travel the same way, and a
player who goes quiet is named on the match bar rather than left hanging.

**Two boards on the hall of fame, and two kinds of rank.** The tabs are **1V1** (`mode=duel`) and **Royale**
(`mode=group`) — the old **All** tab is gone, because a board that adds two games together ranks nobody.
1v1 keeps the star rank, built from wins minus losses: bronze, silver, gold, diamond, three tiers of three
stars and a fourth that steps you up. Royale has a rank of its own and a kinder one: the tier is read straight
off the Royale wins — **Unranked** to 4, then **Herald** at 5, **Guardian** 10, **Crusader** 15, **Archon** 20,
**Legend** 25, **Ancient** 30, **Divine** 35 and **Immortal** from 40, with no ceiling above it. Only a win
moves it, so **a match you lose can never take a Royale tier away**; the five pips beside the tier are the wins
into the next one. Nothing about a tier is stored — `royaleRank(wins)` in the game is the whole rule, which is
also why resetting the wins is all it takes to reset a rank.

**Three modes, and the third one is not a battle.** The ladder takes `duel`, `group` and, since Zumang,
`solo`. A solo report carries a score and the level reached, and it lands on its own board: the worker and the
PHP both keep it out of the win/loss/streak counters and out of the battle best, so a Zumang run can never
make somebody look like a better duellist. `?action=top&mode=solo` reads that board back.

**A new season, when the board needs one.** The hall of fame carries a quiet **↺ New season** button. It asks
once, then posts `?action=reset` with the shared key to whichever host the ladder lives on, throws away the local
copy, and redraws an empty board for everyone. A refused key and an unreachable host both say so on the note
under the list instead of pretending the wipe happened.

**Resetting one board, from the maker's window.** The same endpoint takes a narrower body: `{key, mode}` clears
that board for everyone and `{key, mode, name}` clears it for one player, in the worker and in the PHP alike.
Wins and losses go, a best score stays, and the totals for `mode=all` are added up again from `duel` and `group`
so the older board cannot keep saying a number nobody has any more. God mode draws it as two sections — 1v1 and
Royale — with a reset on every name and one for the whole board; each asks first, then clears the records on
that phone, the rows other phones handed it, the cached copy, the host, and every phone in the room (an `LBRS`
packet only a crowned maker can send). A ladder only counts upwards, so a copy that is not told would hand the
win straight back.

The feed names an address per link: `html` (the hub the runner opens), `arena` (the game the hub
opens, and the file the game updates itself from), `chess`/`chessBuild`, `three`/`threeBuild` for Zumang,
`counter`/`counterBuild` for Counter, `armstrong`/`armstrongBuild`, `ballers`/`ballersBuild`,
`game2048`/`game2048Build` for 2048 (and `fortress`/`fortressBuild`, which the retired Fortress still keeps),
and `menu`/`menuBuild` (the hub's own address and tag).
Pointing `html` at the game instead takes the runner straight to Pindutan and skips the hub — one field, no
upload.

**And the hub keeps itself current too.** On opening — and on a tap of its strip — the hub compares its own
tag with `menuBuild` in the feed (currently `m19`). If a newer hub is out it fetches it, checks it (`HUB-MENU` marker, `</html>`,
size, and that it really calls itself that build), then hands the page over; `sessionStorage` stops a hub that
was just swapped in from swapping again. The strip says which copy you are on in one line — `hub m19 · newest ·
arena v54` — turns cyan while it looks, amber when it cannot, and admits `offline` without losing the menu.

**Pindutan v22 — the page keeps itself current.** Open a copy and it reads one small file from this repo,
`labs/pindutan-build.json`; if that names something newer, it runs that instead. A hosted copy moves to the
new page — same address, same saved name, same ladder. A copy kept on a phone has the newer page written over
itself, after letting go of its relays, its lobby channel and its timers, so two versions never talk at once.
No signal, or a half download, and it simply plays the copy it has. **The game is uploaded to the host once
and never again**; publishing a build means putting it on `main` and bumping the tag in that one file.
Everything from the v20 line is inside it: the name gate and the hall of fame (wins from human battles only,
carried up to `api-leaderboard.php`), a **GLIDE** panel that sets how a held button moves — five presets and
four sliders, remembered on that phone — and two small pills beside RELAY, a green lamp then **K** or **I**,
that hand your own board to the Kupal brain or the Intermediate one in a 1v1, a group battle and against the
CPU, with the lit pill again to take your hands back. The three CPU levels were measured and rebuilt because
they had been playing the same best move: Beginner now settles for lesser spots and taps slowest,
Intermediate is brisk and leaves the odd hole, Kupal looks a piece ahead and barely waits.

**Pindutan v17 — you can see your opponent now.** In 1v1 and group battles the opponents panel was never
switched on (CSS hid it and nothing showed it again), and a SYNC without a board wiped the last board
anyway. Now, during a battle, a short strip under the board shows every rival's board live, about 4 frames a
second with the falling piece. The last one standing gets **YOU WIN** or **LAST ONE STANDING**, the rest get
**YOU LOSE** or **KNOCKED OUT**, and **Rematch** re-invites the same players. A group invite stays open for
its full window, and someone who joins late is added without restarting anyone. Boards travel as 200
characters on a new `pindutan/v17/` topic, so old v16 tabs stay in their own room.

**Aurora v4 — FreeModel only.** One platform, `https://freemodel.in/v1`, default `deepseek-v4.1-flash`.
Every other provider name is gone from the page and a test greps for 13 of them. A key inside an HTML file
cannot be hidden — hashing is one-way — so the key lives in `api-free.php` on the server and the page sends
no `Authorization` header at all.

**Why "Failed to fetch".** FreeModel does not let a page on another site call it. The page now says that
plainly instead of blaming the key, the Proxy box refuses FreeModel's own address, and **🩺 Test connection**
checks both doors — the model list, then one real chat request — and saves the address it proved.

**Launcher.** Cards resolve the real file name on the host (`Aurora.html` vs `aurora-v4.html`), remember the
answer, and never read a refused probe as a missing file. The Pindutan card opens a three-row picker, and
row 3 runs the newest build from the repo. Relative cards point at the PHP host, so the
launcher works wherever it is opened from.

**Chat.** The KDL // MISSION CONTROL skin — pure black deck, hairline grid, square corners, mono caps, one
cyan accent. A cyan lightning storm fires on send and on arrival, and a sky runs behind the messages: stars
drifting, satellites on slow orbits, a rocket every few seconds. Paused when the tab hides, off under
`prefers-reduced-motion`.

**Security.** The key never enters the repository and never enters the page. Pasted keys are treated as
leaked — revoke them. `.fmkey.php` on the server starts with `<?php exit; ?>`, so it reads blank over the web.

## Checks

All suites run in Node with jsdom, no browser needed.

- **Chat v5** — 71 · **v4 features** 37 · **v3 features** 41 · **API errors** 14 · **Pages** 11
- **Chat skin and sky** — 31: palette, square corners, mono caps, storm on send and arrival, canvas seeds
  stars and satellites, loop runs, survives a missing canvas, gone under reduced motion
- **Pindutan hub and its seven chairs** — `chain` 33 (the shipped wiring: the feed names seven chairs on
  `main`, `hub m19` reads it, `pindutan-run.html` opens it, seven whole game files, Counter and 2048 carry
  their markers, the retired Fortress keeps its own fields), `maincase` 23 (main as the only source:
  runner → seven chairs, 2048, 8 Ballers, Armstrong and Counter fetched from `main`, the password gate, a
  folder copy opening the file next door first), `hub2` 22 (both launchers, fresh and saved grids), `hub3`
  19 (seven tiles, the fourth is Counter, the seventh is 2048, Fortress gone), `localrun` 9, `counter` (nine suites — the
  game's own `t7`…`t15`, nineteen checks each on the frame, the stages, the guns and the co-op lobby), `2048` 40 (the puzzle's own suite: the merge rules,
  win and game over, undo, the three sizes, the store across a reload, keys, swipes and the input lock, a
  500-move fuzz, and the ALPHA hand-over — rendered in place with a line, a plain word with none), and 8 Ballers' own t1-t6 (136 checks × 5 runs)
- **Launcher** — 70: every card resolves to the PHP host, `Aurora.html` found when `aurora-v4.html` is
  missing, refused probe never read as missing, chosen name remembered
- **Pindutan v22** — 236: engine, glance rules, rooms over four paths, the lobby (created by KDL under the
  wordmark, the room line beside the word Lobby, the name given once at the gate and then carried only by
  your card — no box to change it, nothing repeating it beside Watch — a card that is a name and
  Playing/Available and nothing
  else — the ladder is the only place that keeps score), the table (your board on the left, your rival's
  beside it on the right at 72% of its width, a group battle or watching keeping the full-width strip
  underneath), the lobby chat (words
  ride the relay, never stored, markup shown as words, 80 characters, one message a second, floods turned
  away, five lines tall), the maker's God mode (a button beside Watch that opens inside the same tab a list of
  everyone else — Kick, Ban, and Unban; a kick empties that phone's room until it reloads, a ban is written on
  the maker's phone and only Unban undoes it, and a banned phone is simply not heard), the three-second countdown (a frozen board and a frozen CPU until GO, and for
  whoever is facing the maker in a 1v1 or a group battle one line above the numbers — “You are challenging
  the creator, Goodluck!”, which the maker never reads), the storm
  (lightning for the whole room — three jagged vector bolts, each eight points of zig-zag, drawn as SVG so
  they stay sharp on any screen — a four-second fanfare the moment the maker's key is taken, a maker-only
  ⚡ beside the relays that broadcasts, a second bolt inside 600 ms held back), eight themes that stick — the last two
  are skies: a launch pad whose three satellites and two ships fly over the page as thin line art with mission tags,
  on an arc and a climb rather than a straight line, dimming when nobody is playing, and a
  Christmas night whose snow falls over the whole page and is stopped by the table itself — the player card
  behind a row tap (wins, best, the win rate worked out from what was played, the run of wins you are on,
  last seen — no losses), the ladder (two boards, 1V1 and Royale, ten names each: the 1v1 stars — bronze,
  silver, gold, diamond, three tiers of three stars and a fourth that steps you up — and the Royale tiers read
  off Royale wins, Unranked to Immortal, which a loss can never lower —
  your own row reading "(you)", and
  the note that speaks of Cloudflare when the board lives there), an update log that opens by itself the first time
  you reach the lobby on a new build — three days of notes, and "Do not show again" in the lower right corner, with a
  📜 Updates pill beside Themes for anyone who wants it back — and the page acting as its own runner: a build strip
  under the wordmark that names the copy it is running, looks for a newer one on every open and whenever the tab comes
  back, and offers `pindutan-run.html` when GitHub cannot be reached — the CPU rival and its three levels, the name gate,
  the hall of fame (the note names whatever host the feed points at), the GLIDE panel, hold-to-slide, the
  pills, and the self-update (nothing newer leaves it alone, a newer build comes over whole, a broken
  download refused, a swap lets go of the relays first, the feed tag must match the game's own)
- **Launcher picker** — the Pindutan card opens the list, rows 1–2 are TBD and unclickable, row 3 reads the
  feed, a half download is refused, an offline start offers retry and the hosted copy, and a saved grid from
  any old Pindutan target lands on the list
- **Pindutan v17** — 48 · **Pindutan v18** — 273 · **Chess** — 84 · **Zumang** — 53 · **hub and runner** — 30 · **sprite installer** — 32 · **fortress** — 104 · **labs pages** — 20 · **leaderboard PHP** — 36 · **leaderboard worker** — 26
- **Counter** — 46 · **Fortress** — 97 · **Castle Defense** — 34
- **Aurora v4** — 49 + 54: only FreeModel survives, proxy sends no key, CORS wall named, dead relay gets its
  own message, Test connection proves a chat request
- `api-free.php` and `api-v5.php` are parsed with a real PHP grammar (no PHP binary in the sandbox), and
  every page's CSS goes through PostCSS before it ships
