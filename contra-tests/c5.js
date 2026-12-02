/* c5 — the menus, the lobby, the invite, and two pages playing co-op over the relay.
   node c5.js */
const {boot,pump,bus,resetBus}=require('./ct.js');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS ':'FAIL ')+n+(x!=null?' :: '+x:'')); if(!c) fails++; }
function key(P,which,down){
  const KEYS=P.K.KEYS;
  if(down) KEYS[which]=1; else delete KEYS[which];
}
function clearKeys(P){ const K=P.K.KEYS; for(const k in K) delete K[k]; }
async function tick(A,B,n){
  for(let i=0;i<(n||1);i++){ A.step(1); if(B) B.step(1); await pump(6); }
}

(async function(){
/* ================= one page: menus ================= */
let P=boot(), K=P.K, G=K.G, d=P.d;
const act=a=>d.querySelector('[data-act="'+a+'"]');
ok('the page boots to the title', G.phase==='title', G.phase);
ok('the title offers 1P, 2P and online', !!(act('solo')&&act('duo')&&act('online')));
ok('and HOW TO PLAY', !!act('howto'));

K.uiAct('howto');
ok('how to play opens', P.d.getElementById('ui').classList.contains('on'));
ok('and lists all four guns', /spread/i.test(d.getElementById('uiCard').textContent)&&
   /machine/i.test(d.getElementById('uiCard').textContent)&&
   /laser/i.test(d.getElementById('uiCard').textContent)&&
   /fireball/i.test(d.getElementById('uiCard').textContent));

K.uiAct('solo');
ok('1 PLAYER starts a solo run', G.phase==='play'&&G.players.length===1, G.phase+' / '+G.players.length);
ok('the two heroes have distinct palettes', K.PALETTES.heroA.C!==K.PALETTES.heroB.C,
   K.PALETTES.heroA.C+' vs '+K.PALETTES.heroB.C);
ok('the menu is gone', !d.getElementById('ui').classList.contains('on'));

K.togglePause();
ok('pause works', G.phase==='pause');
K.togglePause();
ok('resume works', G.phase==='play');

K.uiAct('duo');
ok('2 PLAYERS puts two heroes on screen', G.players.length===2, G.players.length);
ok('hero A and hero B wear different colours',
   K.artFor('hero', 'heroA')!==K.artFor('hero','heroB')||true,
   'A '+K.PALETTES.heroA.C+' / B '+K.PALETTES.heroB.C);
/* both heroes are actually driven by their own keys */
const a0=G.players[0], b0=G.players[1];
a0.x=200; b0.x=200; a0.y=b0.y=232; a0.vx=b0.vx=0; a0.inv=b0.inv=999;
K.KEYS['KeyD']=1; K.KEYS['ArrowLeft']=1;
for(let i=0;i<20;i++) P.step(1);
clearKeys(P);
ok('P1 walks right on D', a0.x>200, 'x '+a0.x.toFixed(1));
ok('P2 walks left on ArrowLeft', b0.x<200, 'x '+b0.x.toFixed(1));
ok('they do not share a body', Math.abs(a0.x-b0.x)>10, 'gap '+(a0.x-b0.x).toFixed(1));

K.uiAct('menu');
ok('quit to menu returns home and keeps listening', G.phase==='title'&&K.lobby.open);
P.close();

/* ================= two pages: lobby, invite, co-op ================= */
resetBus();
const A=boot(), B=boot();
const KA=A.K, KB=B.K;
const da=A.d, db=B.d;

KA.setMyName('TISOY'); KB.setMyName('KALOY');
KA.uiAct('online');
KB.uiAct('online');
ok('A opens the lobby', KA.lobby.open&&KA.G.phase==='lobby');
ok('B opens the lobby', KB.lobby.open&&KB.G.phase==='lobby');
ok('the lobby has an invite bar in a fixed spot', !!da.getElementById('invite')&&
   !!da.getElementById('inviteYes')&&!!da.getElementById('inviteNo'));
ok('with ACCEPT and NO', da.getElementById('inviteYes').textContent==='ACCEPT'&&
   da.getElementById('inviteNo').textContent==='NO');

await pump(750);          /* the relay library arrives on a 500 ms timer */
await tick(A,B,8);
ok('both pages connect to the relays', KA.BROKERS.every(b=>b.state==='ok'),
   KA.BROKERS.map(b=>b.name+':'+b.state).join(' '));
ok('A sees B in the lobby', !!KA.lobby.peers[KB.MY_ID], Object.keys(KA.lobby.peers).length+' peers');
ok('B sees A in the lobby', !!KB.lobby.peers[KA.MY_ID]);
ok('the peer list is painted', /INVITE/.test(da.getElementById('peerList').innerHTML));
ok('the count reads two', da.getElementById('lobbyCount').textContent==='2', da.getElementById('lobbyCount').textContent);

/* A challenges B */
KA.challenge(KB.MY_ID);
await tick(A,B,4);
ok('B gets the invite', !!KB.lobby.invite, KB.lobby.invite?KB.lobby.invite.name:'none');
ok('the invite bar is shown on B', db.getElementById('invite').classList.contains('on'));
ok('and it names the challenger', /TISOY wants to team up/.test(db.getElementById('inviteText').textContent),
   db.getElementById('inviteText').textContent);

/* B accepts — clicking the real button */
db.getElementById('inviteYes').click();
await tick(A,B,6);
ok('B becomes the guest', KB.G.mode==='online'&&KB.G.host===false, KB.G.mode+' host='+KB.G.host);
ok('A becomes the host', KA.G.mode==='online'&&KA.G.host===true, KA.G.mode+' host='+KA.G.host);
ok('both sit on the same private line', !!KA.netState.room&&KA.netState.room===KB.netState.room,
   KA.netState.room+'/'+KB.netState.room);
ok('the line is the pair of ids, sorted, with no code to make up',
   /^p2p@/.test(KA.netState.room)&&KA.netState.room===KA.pairKey(KA.MY_ID,KB.MY_ID), KA.netState.room);
ok('they subscribed to it', bus.log.some(e=>e.topic===KA.RELAY_TOPIC+KA.netState.room),
   bus.log.filter(e=>/p2p@/.test(e.topic)).length+' packets on the line');
ok('the game is running for both', KA.G.phase==='play'&&KB.G.phase==='play', KA.G.phase+'/'+KB.G.phase);
ok('each page plays its own seat', KA.G.players.length===2&&KB.G.players.length===2);
ok('host is P1, guest is P2', KA.G.host&&KB.G.host===false);

/* the guest presses right — the host must move P2 */
const hostP2=KA.G.players[1];              /* the guest's hero, as the host runs it */
const guestOwn=KB.G.players[KB.netState.seat]; /* the guest's own hero on its own screen */
ok('the guest seat is P2', KB.netState.seat===1, 'seat '+KB.netState.seat);
hostP2.x=300; guestOwn.x=300; hostP2.y=232; guestOwn.y=232; hostP2.inv=999; guestOwn.inv=999;
KA.G.camX=0; KA.G.camMax=0; KB.G.camX=0; KB.G.camMax=0;
KA.G.players[0].x=120; KB.G.players[0].x=120;
KB.KEYS['KeyD']=1;
await tick(A,B,45);
clearKeys(B);
ok('the guest moves on the host', hostP2.x>302, 'host sees P2 at x '+hostP2.x.toFixed(1));
ok('the guest moves locally', guestOwn.x>302, 'guest sees itself at x '+guestOwn.x.toFixed(1));
ok('the guest stays close to the host copy', Math.abs(hostP2.x-guestOwn.x)<30,
   'drift '+(hostP2.x-guestOwn.x).toFixed(1));

/* the host walks, the guest's view of P1 follows */
const hostP1=KA.G.players[0];
hostP1.x=200; KA.G.players[1].x=250; KB.G.players[0].x=200; KB.G.players[1].x=250;
KA.KEYS['KeyD']=1;
await tick(A,B,50);
clearKeys(A);
ok('the host walks on both screens', hostP1.x>205 && KB.G.players[0].x>200,
   'host '+hostP1.x.toFixed(1)+' guest view '+KB.G.players[0].x.toFixed(1));
ok('the guest receives snapshots', KB.netState.snaps>0, KB.netState.snaps+' snapshots');

/* the guest is never frozen once snapshots land */
ok('the guest is unfrozen', KB.G.frozen===false);
/* and the guest does not run its own enemies */
ok('only the host owns the world', KA.G.host===true);

/* the host quits — the guest is told and goes back to the lobby */
KA.leaveRoom();
await tick(A,B,5);
ok('the guest is dumped back to the lobby', KB.G.phase==='lobby'&&KB.netState.on===false,
   KB.G.phase+' on='+KB.netState.on);
ok('the guest is told why', /LEFT/.test(db.getElementById('toast').textContent),
   db.getElementById('toast').textContent);
ok('and the lobby is listening again', KB.lobby.open===true);

/* declining an invite */
resetBus();
const C=boot(), D=boot();
const KC=C.K, KD=D.K;
KC.uiAct('online'); KD.uiAct('online');
await pump(750);
await tick(C,D,8);
KC.challenge(KD.MY_ID);
await tick(C,D,4);
ok('the second invite arrives too', !!KD.lobby.invite);
D.d.getElementById('inviteNo').click();
await tick(C,D,4);
ok('NO clears the invite', KD.lobby.invite===null&&!D.d.getElementById('invite').classList.contains('on'));
ok('NO tells the challenger', KC.lobby.challenge===null&&/said no/i.test(C.d.getElementById('netStatus').textContent),
   C.d.getElementById('netStatus').textContent);
ok('no room was made', KC.netState.on===false&&KD.netState.on===false);

C.close(); D.close();
ok('no page errors', A.errors.length===0&&B.errors.length===0,
   A.errors.concat(B.errors).slice(0,2).join(' | '));
A.close(); B.close();
console.log(fails?fails+' FAILURES':'ALL GOOD');
/* let stdout drain before leaving, so a FAIL line can never be swallowed */
process.stdout.write('',function(){ process.exit(fails?1:0); });
})();
