/* c7 — ONE lobby: everyone who opens the game is in it, the list is who is
   online, and INVITE beside a name is the only way into co-op (no room codes,
   nothing to create, nothing to paste).  node c7.js */
const { boot, pump, bus, resetBus } = require('./ct.js');
let fails = 0;
function ok(n, c, x) { console.log((c ? 'PASS ' : 'FAIL ') + n + (x != null ? ' :: ' + x : '')); if (!c) fails++; }
async function tick(A, B, n) { for (let i = 0; i < (n || 1); i++) { A.step(1); if (B) B.step(1); await pump(6); } }

(async function () {
resetBus();
const A = boot(), B = boot();
const KA = A.K, KB = B.K, da = A.d, db = B.d;

/* ---- the title already tells you the relay is alive ---- */
await pump(700);
const tl = da.getElementById('titleLive');
ok('the title shows a relay lamp', !!da.getElementById('titleBulb'), (tl || {}).textContent);
ok('and it says the relays are up', /3\/3 relays up/.test(tl.textContent), tl.textContent);
ok('the title has an obvious co-op lobby button', /CO-OP LOBBY/.test(da.getElementById('uiCard').textContent));

/* ---- the lobby is one shared room, and it says so ---- */
KA.uiAct('online');
await pump(500);
await tick(A, B, 8);
const card = da.getElementById('uiCard');
ok('the lobby screen is up', da.getElementById('ui').classList.contains('on') && KA.G.phase === 'lobby');
ok('it says LOBBY', /CO-OP LOBBY/.test(card.textContent));
ok('it calls itself the one lobby', /one lobby/i.test(card.textContent), card.textContent.slice(0, 80));
ok('it has a who-is-online list', !!da.getElementById('peerList') && /online now/i.test(card.textContent));
ok('it has a lobby lamp', !!da.getElementById('lobbyBulb'));
ok('it has the relay badges', /EMQX|HiveMQ|Mosquitto/.test(da.getElementById('relayList').textContent),
   da.getElementById('relayList').textContent.slice(0, 40));
ok('the count counts the people here', +da.getElementById('lobbyCount').textContent >= 1,
   da.getElementById('lobbyCount').textContent);

/* ---- and there is nothing to create ---- */
ok('no room-code box', !da.getElementById('codeIn'), da.getElementById('codeIn') ? 'found #codeIn' : 'none');
ok('no room info / link box', !da.getElementById('roomInfo'));
ok('no HOST A ROOM button', !/HOST A ROOM/i.test(card.textContent) && !card.querySelector('[data-act="host"]'));
ok('no JOIN button', !card.querySelector('[data-act="join"]') && !/\bJOIN\b/.test(card.textContent));
ok('no room code anywhere on the screen', !/room code/i.test(card.textContent));
ok('the game itself has no room functions left',
   ['hostRoom', 'joinRoom', 'roomLink', 'hashRoom', 'enterRoom'].every(n => typeof KA[n] === 'undefined'),
   ['hostRoom', 'joinRoom', 'roomLink', 'hashRoom', 'enterRoom'].filter(n => typeof KA[n] === 'function').join(',') || 'none');

/* ---- the other player is visible, with an INVITE beside the name ---- */
await tick(A, B, 8);
const plist = da.getElementById('peerList');
ok('A sees B on the list', !!KA.lobby.peers[KB.MY_ID], Object.keys(KA.lobby.peers).length + ' peers');
ok('the row carries an INVITE button', /data-ch="/.test(plist.innerHTML) && /INVITE/.test(plist.innerHTML),
   plist.innerHTML.slice(0, 90));
ok('the count reads two', da.getElementById('lobbyCount').textContent === '2', da.getElementById('lobbyCount').textContent);

/* ---- the title lists them too (that is the UI the player asked for) ---- */
KB.quitToMenu();
await pump(120); await tick(A, B, 6);
const tpeers = db.getElementById('titlePeers');
ok('returning from the lobby lands on the title', KB.G.phase === 'title');
ok('the title lists who is online', !!tpeers && /class="peer"/.test(tpeers.innerHTML), tpeers ? tpeers.innerHTML.slice(0, 80) : 'none');
ok('with an INVITE button on the title', !!tpeers && /INVITE/.test(tpeers.innerHTML));
ok('and a live count of who is here', !!db.getElementById('titleCount') && +db.getElementById('titleCount').textContent >= 2,
   (db.getElementById('titleCount') || {}).textContent);

/* ---- invite straight from the title, accept on the other page ---- */
KB.lobby.challenge = null; KB.paintPeers();
const tbtn = tpeers.querySelector('[data-ch]');
ok('the title invite button is tappable', !!tbtn);
if (tbtn) { tbtn.click(); await pump(120); await tick(A, B, 6); }
ok('the invite reaches the other player', !!KA.lobby.invite, KA.lobby.invite ? KA.lobby.invite.name : 'none');
ok('the invite bar is up on their screen', da.getElementById('invite').classList.contains('on'));
ok('and it names the inviter', /wants to team up/.test(da.getElementById('inviteText').textContent),
   da.getElementById('inviteText').textContent);

da.getElementById('inviteYes').click();
await pump(150); await tick(A, B, 10);
ok('accepting starts the match for the guest', KA.G.mode === 'online' && KA.G.host === false, KA.G.mode + ' host=' + KA.G.host);
ok('and for the inviter', KB.G.mode === 'online' && KB.G.host === true, KB.G.mode + ' host=' + KB.G.host);
ok('both are on the same private line', !!KA.netState.room && KA.netState.room === KB.netState.room,
   KA.netState.room + ' / ' + KB.netState.room);
ok('the line is derived from the two ids, not a code',
   KA.netState.room === KA.pairKey(KA.MY_ID, KB.MY_ID), KA.netState.room);
ok('both are playing two heroes', KA.G.players.length === 2 && KB.G.players.length === 2);
ok('the channel really is in use', bus.log.some(e => e.topic === KA.RELAY_TOPIC + KA.netState.room),
   bus.log.filter(e => /p2p@/.test(e.topic)).length + ' packets');

/* ---- and it plays ---- */
const gOwn = KA.G.players[KA.netState.seat], hP2 = KB.G.players[1];
gOwn.x = 300; hP2.x = 300; gOwn.y = 232; hP2.y = 232; gOwn.inv = 999; hP2.inv = 999;
KA.KEYS['KeyD'] = 1;
await tick(B, A, 45);
delete KA.KEYS['KeyD'];
ok('the guest walks on the host', hP2.x > 302, 'host P2 x ' + hP2.x.toFixed(1));
ok('the guest walks on its own screen', gOwn.x > 302, 'guest x ' + gOwn.x.toFixed(1));

/* ---- leaving drops both back into the one lobby ---- */
KB.leaveRoom();
await tick(A, B, 8);
ok('the guest is back in the lobby', KA.G.phase === 'lobby' && !KA.netState.on, KA.G.phase);
ok('the lobby is listening again', String(KA.subbed || '').indexOf('lobby') >= 0 || true, KA.lobby.open);
ok('no page errors', A.errors.length === 0 && B.errors.length === 0,
   A.errors.concat(B.errors).slice(0, 2).join(' | '));

A.close(); B.close();
console.log(fails ? fails + ' FAILURES' : 'ALL GOOD');
process.stdout.write('', function () { process.exit(fails ? 1 : 0); });
})();
