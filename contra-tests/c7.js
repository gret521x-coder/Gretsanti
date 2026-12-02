/* c7 — the visible lobby, and the room-code invite that does not depend on
   finding each other in a list. node c7.js */
const {boot,pump,bus,resetBus}=require('./ct.js');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS ':'FAIL ')+n+(x!=null?' :: '+x:'')); if(!c) fails++; }
async function tick(A,B,n){ for(let i=0;i<(n||1);i++){ A.step(1); if(B) B.step(1); await pump(6); } }

(async function(){
resetBus();
const A=boot(), B=boot();
const KA=A.K, KB=B.K, da=A.d, db=B.d;

/* the title tells you the relay is alive */
await pump(700);
const tl=da.getElementById('titleLive');
ok('the title shows a relay lamp', !!da.getElementById('titleBulb'), (tl||{}).textContent);
ok('and it says the relays are up', /3\/3 relays up/.test(tl.textContent), tl.textContent);
ok('the title has an obvious co-op lobby button', /CO-OP LOBBY/.test(da.getElementById('uiCard').textContent));

KA.uiAct('online');
KB.uiAct('online');
await pump(700);
await tick(A,B,8);

/* the lobby is a real screen with everything on it */
const card=da.getElementById('uiCard');
ok('the lobby screen is up', da.getElementById('ui').classList.contains('on')&&KA.G.phase==='lobby');
ok('it says LOBBY', /CO-OP LOBBY/.test(card.textContent));
ok('it has a who-is-online list', !!da.getElementById('peerList')&&/who is online/i.test(card.textContent));
ok('it has a lobby lamp', !!da.getElementById('lobbyBulb'));
ok('it has the relay badges', /EMQX|HiveMQ|Mosquitto/.test(da.getElementById('relayList').textContent),
   da.getElementById('relayList').textContent.slice(0,40));
ok('it has a room-code box', !!da.getElementById('codeIn')&&!!da.getElementById('roomInfo'));
ok('it has HOST and JOIN buttons', /HOST A ROOM/.test(card.textContent)&&/JOIN/.test(card.textContent));
ok('the count counts the people here', +da.getElementById('lobbyCount').textContent>=1, da.getElementById('lobbyCount').textContent);

/* the title itself lists who is online, with invite buttons */
KB.quitToMenu();
await pump(120); await tick(A,B,6);
const tpeers=db.getElementById('titlePeers');
ok('returning from the lobby lands on the title', KB.G.phase==='title');
ok('the title lists who is online', !!tpeers&&/class="peer"/.test(tpeers.innerHTML)&&/INVITE/.test(tpeers.innerHTML),
   tpeers?tpeers.innerHTML.slice(0,90):'no #titlePeers');
ok('with an INVITE button on the title', !!tpeers&&/INVITE/.test(tpeers.innerHTML));
ok('and a live count of who is here', !!db.getElementById('titleCount')&&+db.getElementById('titleCount').textContent>=2,
   (db.getElementById('titleCount')||{}).textContent);
KB.lobby.challenge=null; KB.paintPeers();
const tbtn=tpeers.querySelector('[data-ch]');
ok('the title invite button is tappable', !!tbtn);
if(tbtn){ tbtn.click(); await pump(120); await tick(A,B,4); }
ok('inviting straight from the title reaches the other player', !!KA.lobby.invite||!!KB.lobby.challenge,
   'A invite '+(KA.lobby.invite?'set':'none')+' / B challenge '+(KB.lobby.challenge?'set':'none'));
if(KA.lobby.invite) KA.declineInvite();
KB.lobby.challenge=null;
KB.uiAct('online'); await pump(120); await tick(A,B,4);

/* the lobby is a real screen with everything on it *//* A hosts a room */
KA.hostRoom();
const code=KA.room.code;
ok('hosting makes a 4-character code', /^[A-Z0-9]{4}$/.test(code), code);
ok('the host is in the room and playing', KA.netState.on&&KA.netState.host&&KA.G.mode==='online', KA.G.mode);
ok('the room info shows the code', new RegExp(code).test(da.getElementById('roomInfo').innerHTML));
ok('and a link to send', da.getElementById('roomInfo').innerHTML.indexOf('#room='+code)>0);
ok('the link is built from the page url', KA.roomLink(code).endsWith('#room='+code), KA.roomLink(code));
ok('the host says it is waiting', /waiting/.test(da.getElementById('netStatus').textContent),
   da.getElementById('netStatus').textContent);

/* B opens the shared link */
B.close();
const C=boot({url:'http://localhost/contra.html#room='+code});
const KC=C.K, dc=C.d, host=A;      /* A is the host page */
await pump(1500);                  /* relay boot + the hash-join timer */
await tick(C,host,10);
await pump(400);
await tick(C,host,10);
ok('the link drops the guest into the lobby', dc.getElementById('ui').classList.contains('on')||KC.netState.on,
   'phase '+KC.G.phase);
ok('the guest joined the room from the link', KC.netState.on&&KC.netState.room===code, KC.netState.room);
ok('the guest is the guest', KC.G.mode==='online'&&KC.G.host===false, KC.G.mode+' host='+KC.G.host);
ok('the host sees the guest arrive', KA.netState.peerId===KC.MY_ID, KA.netState.peerId===KC.MY_ID?'yes':'no');
ok('the host peer name is set', !!KA.netState.peerName);
ok('both pages are playing', KC.G.phase==='play'&&KA.G.phase==='play', KC.G.phase+'/'+KA.G.phase);
ok('the guest carries two heroes', KC.G.players.length===2, KC.G.players.length);

/* movement still relays */
const gOwn=KC.G.players[KC.netState.seat], hP2=KA.G.players[1];
gOwn.x=300; hP2.x=300; gOwn.y=232; hP2.y=232; gOwn.inv=999; hP2.inv=999;
KC.KEYS['KeyD']=1;
await tick(host,C,45);
delete KC.KEYS['KeyD'];
ok('the guest walks on the host', hP2.x>302, 'host P2 x '+hP2.x.toFixed(1));
ok('the guest walks on its own screen', gOwn.x>302, 'guest x '+gOwn.x.toFixed(1));

/* leaving the room clears the timers */
KA.leaveRoom();
await tick(host,C,6);
ok('the guest drops back to the lobby', KC.G.phase==='lobby'&&!KC.netState.on, KC.G.phase);
ok('no timers are left running', !KA.room.beat&&!KC.room.beat);
ok('no page errors', A.errors.length===0&&C.errors.length===0,
   A.errors.concat(C.errors).slice(0,2).join(' | '));
A.close(); C.close();
console.log(fails?fails+' FAILURES':'ALL GOOD');
/* let stdout drain before leaving, so a FAIL line can never be swallowed */
process.stdout.write('',function(){ process.exit(fails?1:0); });
})();
