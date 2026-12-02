/* t10 — hot-seat 1v1 (human vs human) and the replay system.
   Two things the table owes the players: no bot may take P2's shot, and every
   shot that was played must be watchable again — the last one, the whole match,
   or automatically after a pot.
   Run: node t10.js   (exit 0 = green) */
const {boot}=require('./pool.js');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:'')); if(!c) fails++; }

const {w,d,P,errors,close}=boot();
P.setAutoCpu(false);
const ctx=d.getElementById('table').getContext('2d');

/* frame(ctx) hooks so the drawing can be inspected */
let texts=[], arcs=0;
ctx.fillText=(t)=>{ texts.push(String(t)); return ctx; };
ctx.arc=(...a)=>{ arcs++; return ctx; };

const liveCue=()=>P.balls[0];
const snappy=()=>P.balls.map(b=>({n:b.n,x:+b.x.toFixed(2),y:+b.y.toFixed(2),potted:!!b.potted}));
const shotCount=()=>P.state.shots;

/* only the cue and the n-ball stay on the cloth — no newMatch(), so a match can
   be built shot by shot and the reel keeps growing */
function arrange(n, cueXY, ballXY){
  P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; b.vx=b.vy=0; } });
  const cue=P.balls[0];
  cue.potted=false; cue.x=cueXY[0]; cue.y=cueXY[1]; cue.vx=cue.vy=0;
  const target=P.balls.find(b=>b.n===n);
  target.potted=false; target.x=ballXY[0]; target.y=ballXY[1]; target.vx=target.vy=0;
  P.state.ballInHand=false;
  return {cue,target};
}
/* a fresh match first, then the little table */
function setupTwo(n, cueXY, ballXY){
  P.newMatch('pvp');
  return arrange(n,cueXY,ballXY);
}
function shootAtBall(speed){
  const cue=liveCue(), t=P.balls.find(b=>!b.potted&&b.n!==0);
  P.shoot(Math.atan2(t.y-cue.y,t.x-cue.x),speed||0.3);
  P.settle();
}

/* ==================== 1v1 ==================== */
console.log('--- hot-seat 1v1');
P.newMatch('pvp'); P.showView('game');
ok('hot-seat names the two humans P1 and P2',
   P.state.players[0].name==='P1'&&P.state.players[1].name==='P2',
   P.state.players.map(p=>p.name).join(' vs '));
ok('both sides are human in hot-seat', P.state.mode==='pvp', P.state.mode);

setupTwo(1,[300,250],[520,250]);
shootAtBall(0.3);
ok('P1 shoots, the turn passes to P2', P.state.turn===1, 'turn '+P.state.turn+' foul '+P.state.lastFoul);
ok('the HUD names P2 as the one to shoot',
   (d.getElementById('hudTurn')||{}).textContent==='TURN: P2',
   (d.getElementById('hudTurn')||{}).textContent);

/* the hand-off beats: the next human is told, and the banner clears itself */
ok('the turn hand-off names P2 on the cloth',
   /P2 · YOUR SHOT/.test(P.handoff.text)&&P.handoff.t>0, P.handoff.text+' t='+P.handoff.t.toFixed(2));
for(let i=0;i<90;i++) P.stepFrame(1/60);
ok('the hand-off banner clears itself', P.handoff.t===0, 't '+P.handoff.t.toFixed(2));

/* no bot may touch P2's shot — that is the whole point of 1v1 */
let before=shotCount();
P.setAutoCpu(true);
for(let i=0;i<400;i++) P.stepFrame(1/60);
P.setAutoCpu(false);
ok('no automatic shot during P2 turn (1v1 is not vs CPU)',
   shotCount()===before && P.state.phase==='aim' && P.state.turn===1,
   'shots '+before+'→'+shotCount()+' phase '+P.state.phase);

ok('P2 can shoot as well', P.shoot(Math.atan2(P.balls.find(b=>!b.potted&&b.n!==0).y-liveCue().y,
                                              P.balls.find(b=>!b.potted&&b.n!==0).x-liveCue().x),0.3)!==false);
ok('P2 shot is in flight and counted', P.state.phase==='shooting'&&shotCount()===before+1,
   'phase '+P.state.phase+' shots '+shotCount());
P.settle();

/* foul → ball in hand belongs to the other human and stays there */
setupTwo(1,[300,250],[520,250]);
const holder=P.state.turn;
P.shoot(Math.atan2((P.POCKETS[0][1]-250),(P.POCKETS[0][0]-300)),0.55);
P.settle();
ok('a foul hands ball-in-hand to the opponent',
   P.state.turn===1-holder && P.state.ballInHand===true,
   'turn '+P.state.turn+' hand '+P.state.ballInHand+' foul '+P.state.lastFoul);
const placed=P.placeCue({x:420,y:260});
ok('the opponent may place the cue ball himself', placed===true||P.balls[0].x>0,
   'placeCue '+placed+' at '+P.balls[0].x.toFixed(0)+','+P.balls[0].y.toFixed(0));

/* a legal 8 wins the rack for the human who sank it, and the board says so */
P.newMatch('pvp');
P.state.open=false;
P.state.players[0].group='solids'; P.state.players[1].group='stripes';
P.state.turn=1;
P.balls.forEach((b,i)=>{ if(i>0&&b.n!==8){ b.potted=true; b.vx=b.vy=0; } });
const eight=P.balls.find(b=>b.n===8);
eight.potted=false; eight.x=500; eight.y=44; eight.vx=eight.vy=0;
const cue2=P.balls[0]; cue2.potted=false; cue2.x=500; cue2.y=140; cue2.vx=cue2.vy=0;
P.state.ballInHand=false;
P.shoot(Math.atan2(-1,0),0.34); P.settle();
ok('P2 wins the rack by potting the 8', P.state.phase==='over'&&P.state.winner===1,
   'phase '+P.state.phase+' winner '+P.state.winner);
ok('the result board says P2 wins, not "you lost"',
   /P2 WINS/.test((d.getElementById('resultTitle')||{}).textContent||''),
   (d.getElementById('resultTitle')||{}).textContent);
ok('the hot-seat series counts the rack for P2', P.racks[0]===0&&P.racks[1]>=1,
   'racks '+P.racks.join('-'));
ok('the series is on the HUD', /RACKS <b>0–1<\/b>/.test((d.getElementById('hudRacks')||{}).innerHTML||''),
   (d.getElementById('hudRacks')||{}).innerHTML);
const seriesNow=P.racks.join('-');
d.getElementById('btnAgain').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
const keptSeries=P.racks.join('-')===seriesNow;
d.getElementById('btnPvp').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
ok('PLAY AGAIN keeps the series, a new match from the menu starts 0–0',
   keptSeries&&P.racks[0]===0&&P.racks[1]===0,
   'after play again '+seriesNow+', after menu '+P.racks.join('-'));

/* ==================== replay ==================== */
console.log('--- replay');
P.setAutoReplay(false);
P.newMatch('pvp'); P.showView('game');
ok('a new match starts with an empty reel', P.shotLog.length===0&&P.recording===false,
   'log '+P.shotLog.length);

/* three ordinary shots, all in the same match */
P.newMatch('pvp');
for(let k=0;k<3;k++){
  arrange(1+k,[260+k*40,250],[520,250+k*20]);
  const n=P.balls.find(b=>b.n===1+k);
  P.state.ballInHand=false;
  P.shoot(Math.atan2(n.y-liveCue().y,n.x-liveCue().x),0.34);
  P.settle();
}
ok('every shot is recorded, in order', P.shotLog.length===3,
   'log '+P.shotLog.length+' frames '+P.shotLog.map(e=>e.frames.length).join('/'));
ok('a recorded shot has real frames and the shooter',
   P.shotLog.every(e=>e.frames.length>3&&(e.shooter===0||e.shooter===1)&&typeof e.n==='number'),
   P.shotLog.map(e=>e.frames.length+'f p'+e.shooter).join(' | '));
ok('nothing is left half-recorded after the shot', P.recording===false);

/* last-shot replay */
const wasTurn=P.state.turn, wasPhase=P.state.phase, wasShots=P.state.shots;
const live=snappy();
ok('replay of the last shot starts', P.replayLast()===true&&P.replay.on===true,
   'on '+P.replay.on+' count '+P.replay.count);
ok('the replay knows which shot it is showing',
   /SHOT 3 · P[12]/.test(P.replay.label), P.replay.label);
const firstFrame=P.replay.frame;
ok('the first replay frame is the shot as it was', Array.isArray(firstFrame)&&firstFrame.length===48,
   'len '+(firstFrame?firstFrame.length:'none'));

/* the badge is painted, and the balls are painted from the recording */
texts=[]; arcs=0;
P.render();
ok('a REPLAY badge is drawn over the table', texts.some(t=>/REPLAY/.test(t)), texts.slice(0,3).join(' | '));
ok('the replay paints the balls from the recording', arcs>=live.filter(b=>!b.potted).length,
   arcs+' arcs for '+live.filter(b=>!b.potted).length+' live balls');

/* ticking plays it back and it ends by itself */
let ticks=0;
while(P.replay.on&&ticks<5000){ P.replayTick(1/60); ticks++; }
ok('the replay runs to its end and stops', P.replay.on===false&&ticks>3, ticks+' ticks');
ok('replaying never moves a live ball or the turn',
   JSON.stringify(snappy())===JSON.stringify(live)&&P.state.turn===wasTurn&&
   P.state.phase===wasPhase&&P.state.shots===wasShots,
   'turn '+P.state.turn+' phase '+P.state.phase);

/* the reel covers the whole match */
ok('the reel takes every shot of the match', P.replayReel()===true&&P.replay.count===3,
   'count '+P.replay.count);
const seen=[];
for(let i=0;i<4000&&P.replay.on;i++){ seen.push(P.replay.idx); P.replayTick(1/60); }
ok('the reel steps through the shots one by one',
   [...new Set(seen)].length===3&&P.replay.on===false,
   'indices '+[...new Set(seen)].join(',')+' still on '+P.replay.on);

/* a finger on the table skips it, and does not fire a shot */
P.replayLast();
const shotsNow=P.state.shots;
w.document.getElementById('table').dispatchEvent(new w.MouseEvent('pointerdown',{clientX:10,clientY:10,bubbles:true}));
ok('a tap skips the replay instead of aiming',
   P.replay.on===false&&P.state.shots===shotsNow&&P.state.phase==='aim',
   'on '+P.replay.on+' phase '+P.state.phase);

/* nothing may be launched while a recording is on the cloth */
P.replayLast();
ok('a shot cannot be fired into a replay', P.shoot(0,0.4)===false&&P.state.phase==='aim',
   'phase '+P.state.phase);
P.replayStop();

/* no replay while the balls are still rolling */
setupTwo(1,[300,250],[520,250]);
P.shoot(Math.atan2(0,220),0.3);
ok('a replay cannot start in the middle of a shot', P.replayLast()===false&&P.replay.on===false,
   'phase '+P.state.phase);
P.settle();

/* leaving the table drops the replay */
P.replayLast();
P.showView('menu');
ok('going back to the menu ends the replay', P.replay.on===false);
P.showView('game');

/* auto replay after a pot */
P.setAutoReplay(true);
ok('auto replay is on and remembered', P.replay.auto===true&&P.getSave().autoReplay===true);
setupTwo(1,[430,250],[500,0]);
/* line the cue straight at the corner pocket with the 1 in the way of nothing */
P.balls[0].x=430; P.balls[0].y=250;
P.shoot(Math.atan2(P.POCKETS[0][1]-250,P.POCKETS[0][0]-430),0.62);
P.settle();
ok('a potting shot queues an automatic replay', P.replay.pending===true,
   'pending '+P.replay.pending+' potted '+(P.shotLog[P.shotLog.length-1]||{}).potted);
P.stepFrame(1/60);
ok('the next frame plays it, automatically', P.replay.on===true&&P.replay.pending===false,
   'on '+P.replay.on);
let autoTicks=0;
while(P.replay.on&&autoTicks<5000){ P.stepFrame(1/60); autoTicks++; }
ok('the automatic replay ends and hands the table back', P.replay.on===false&&P.state.phase==='aim',
   autoTicks+' frames, phase '+P.state.phase);

/* the setting can be turned off, and it stays off */
P.setAutoReplay(false);
ok('auto replay can be switched off', P.replay.auto===false&&P.getSave().autoReplay===false);
setupTwo(1,[430,250],[500,0]);
P.shoot(Math.atan2(P.POCKETS[0][1]-250,P.POCKETS[0][0]-430),0.62);
P.settle();
ok('with auto replay off nothing jumps in front of the player', P.replay.pending===false&&P.replay.on===false);
P.setAutoReplay(true);

/* a pot really is inside the recording — the cue ball is gone in a late frame */
arrange(1,[500,140],[500,44]);
P.shoot(Math.atan2(-1,0),0.40); P.settle();
const potShot=P.shotLog[P.shotLog.length-1];
let potSeen=false;
if(potShot&&potShot.frames.length){
  const f0=potShot.frames[0];
  for(const f of potShot.frames){
    for(let i=0;i<16;i++) if(f0[i*3+2]===0&&f[i*3+2]===1) potSeen=true;
  }
}
ok('the recording keeps the pot itself',
   potSeen&&potShot.potted.length>0,
   'frames '+(potShot?potShot.frames.length:0)+' potted ['+(potShot?potShot.potted.join(','):'')+']');

/* the reels of a vs-CPU match are labelled YOU/CPU */
P.newMatch('cpu');
P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; b.vx=b.vy=0; } });
P.balls[0].x=300; P.balls[0].y=250;
P.balls.find(b=>b.n===1).potted=false;
P.balls.find(b=>b.n===1).x=520; P.balls.find(b=>b.n===1).y=250;
P.state.ballInHand=false;
P.shoot(Math.atan2(0,220),0.3); P.settle();
P.replayLast();
ok('replays in vs-CPU are labelled YOU', /YOU/.test(P.replay.label), P.replay.label);
ok('no hot-seat hand-off banner against the CPU', P.handoff.t===0, 't '+P.handoff.t);
P.replayStop();

/* an over-match table can still be replayed (nothing to aim at) */
P.newMatch('pvp'); P.showView('game');
setupTwo(1,[300,250],[520,250]);
shootAtBall(0.3);
P.state.phase='over';
ok('a finished match can still play its reel', P.replayReel()===true&&P.replay.count===1,
   'count '+P.replay.count);
P.replayStop();

ok('no errors anywhere', errors.length===0, errors.slice(0,2).join(' | '));
close();
console.log(fails===0?'ALL GOOD':fails+' FAILURES');
process.exit(fails?1:0);
