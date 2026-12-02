const {boot}=require('./pool.js');
const {w,d,P,errors,close}=boot();
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}
function only(nums){ // keep cue + listed numbers, pot everything else
  P.balls.forEach(b=>{ if(b.n!==0 && nums.indexOf(b.n)<0){ b.potted=true; b.vx=b.vy=0; } });
}
function put(n,x,y){ const b=P.balls.find(b=>b.n===n); b.x=x;b.y=y;b.vx=0;b.vy=0;b.potted=false; return b; }
function finite(){ return P.balls.every(b=>isFinite(b.x)&&isFinite(b.y)&&isFinite(b.vx)&&isFinite(b.vy)); }
function inBounds(){ return P.balls.every(b=>b.potted||(b.x>=-1&&b.x<=P.WORLD.w+1&&b.y>=-1&&b.y<=P.WORLD.h+1)); }

/* ---------- break shot ---------- */
P.setAutoCpu(false);
P.newMatch('pvp');
P.shoot(-Math.PI/2,1);
const steps=P.settle();
ok('break settles', P.state.phase!=='shooting', 'steps='+steps);
ok('break finite', finite());
ok('break in bounds', inBounds(), P.balls.filter(b=>!b.potted).map(b=>`${b.n}:${b.x.toFixed(0)},${b.y.toFixed(0)}`).join(' '));
ok('break recorded a hit', P.state.phase==='aim'||P.state.phase==='over');

/* ---------- open table pot assigns solids & keeps turn ---------- */
P.newMatch('pvp');
only([1,8]); put(8,100,430); put(1,500,60); put(0,500,220);
P.shoot(-Math.PI/2,0.45); P.settle();
ok('solid potted', P.balls.find(b=>b.n===1).potted);
ok('table not open anymore', P.state.open===false);
ok('shooter got solids', P.state.players[0].group==='solids', String(P.state.players[0].group));
ok('opponent got stripes', P.state.players[1].group==='stripes', String(P.state.players[1].group));
ok('turn kept after own pot', P.state.turn===0, 'turn='+P.state.turn);

/* ---------- foul: wrong ball first ---------- */
P.newMatch('pvp');
P.state.open=false; P.state.players[0].group='solids'; P.state.players[1].group='stripes';
only([1,9,8]); put(1,150,420); put(8,860,420); put(9,500,60); put(0,500,220);
P.shoot(-Math.PI/2,0.45); P.settle();
ok('wrong-first is a foul', P.state.lastFoul==='WRONG BALL FIRST', String(P.state.lastFoul));
ok('turn passed on foul', P.state.turn===1, 'turn='+P.state.turn);
ok('opponent has ball in hand', P.state.ballInHand===true);

/* ---------- foul: cue ball potted ---------- */
P.newMatch('pvp');
only([1,8]); put(8,100,430); put(1,150,420); put(0,500,300);
P.state.players[0].group='solids'; P.state.players[1].group='stripes'; P.state.open=false;
P.shoot(Math.PI/2,1); P.settle();   // cue straight down into the bottom-middle pocket
ok('cue ball came back', P.balls[0].potted===false);
ok('cue pot = foul', P.state.lastFoul==='CUE BALL IN THE POCKET'||P.state.lastFoul==='NO BALL HIT', String(P.state.lastFoul));
ok('turn passed after cue pot', P.state.turn===1);

/* ---------- win with the 8 ---------- */
P.newMatch('pvp');
P.state.open=false; P.state.players[0].group='solids'; P.state.players[1].group='stripes';
only([8,9]); put(9,150,420); put(8,500,60); put(0,500,220);
const coinsBefore=P.getSave().coins, winsBefore=P.getSave().wins;
P.shoot(-Math.PI/2,0.5); P.settle();
ok('game over on 8', P.state.phase==='over', P.state.phase);
ok('shooter wins', P.state.winner===0, String(P.state.winner));
const gained=P.getSave().coins-coinsBefore;
ok('coins awarded on win', gained>0, '+' + gained);
ok('win counted', P.getSave().wins===winsBefore+1);
ok('result overlay shown', d.getElementById('overlay').classList.contains('on'));
ok('reward text has coins', /coins/.test(d.getElementById('resultText').innerHTML));

/* ---------- lose by potting the 8 early (vs cpu: counts as a loss) ---------- */
P.newMatch('cpu');
P.state.open=false; P.state.players[0].group='solids'; P.state.players[1].group='stripes';
only([1,8,9]); put(1,150,420); put(9,860,420); put(8,500,60); put(0,500,220);
const lossesBefore=P.getSave().losses, winsB2=P.getSave().wins;
P.shoot(-Math.PI/2,0.5); P.settle();
ok('early 8 loses', P.state.phase==='over'&&P.state.winner===1, P.state.phase+'/'+P.state.winner);
ok('loss counted vs cpu', P.getSave().losses===lossesBefore+1, String(P.getSave().losses));
ok('no win credited on a loss', P.getSave().wins===winsB2);
ok('streak reset on loss', P.getSave().streak===0);

/* ---------- hot-seat: potting the 8 early gives the rack to the other local player ---------- */
P.newMatch('pvp');
P.state.open=false; P.state.players[0].group='solids'; P.state.players[1].group='stripes';
only([1,8,9]); put(1,150,420); put(9,860,420); put(8,500,60); put(0,500,220);
const coinsB4=P.getSave().coins;
P.shoot(-Math.PI/2,0.5); P.settle();
ok('hot-seat early 8 ends the rack', P.state.phase==='over'&&P.state.winner===1);
ok('hot-seat winner still gets paid', P.getSave().coins>coinsB4, '+'+(P.getSave().coins-coinsB4));

/* ---------- persistence ---------- */
const savedRaw=w.localStorage.getItem('kdl_8ballers_v1');
ok('save written to localStorage', !!savedRaw && savedRaw.length>20);
const before=P.getSave().coins;
P.getSave().coins=0;
const reloaded=P.reloadSave();
ok('coins survive reload', reloaded.coins===before, before+' -> '+reloaded.coins);

/* ---------- shop ---------- */
P.setCoins(1200);
let r=P.buyItem('cue','carbon');
ok('buy carbon cue', r.ok && P.getSave().cue==='carbon', r.msg);
ok('coins deducted', P.getSave().coins===500, String(P.getSave().coins));
r=P.buyItem('tako','tanso');
ok('buy tako tanso', r.ok && P.getSave().tako==='tanso', r.msg);
ok('coins after tako', P.getSave().coins===100, String(P.getSave().coins));
r=P.buyItem('cue','pro');
ok('cannot buy without coins', !r.ok, r.msg);
P.setCoins(2000);
r=P.buyItem('cue','carbon');
ok('already owned just equips', r.ok && P.getSave().coins===2000, r.msg);
ok('items persisted', JSON.parse(w.localStorage.getItem('kdl_8ballers_v1')).ownedCues.indexOf('carbon')>=0);

/* ---------- cpu turn ---------- */
P.setAutoCpu(false);
P.newMatch('cpu');
P.state.turn=1;
const plan=P.cpuTurn();
ok('cpu produced a plan', !!plan && isFinite(plan.angle) && isFinite(plan.power), plan?('target '+plan.target+' p '+plan.power.toFixed(2)):'none');
P.settle();
ok('cpu shot settles', P.state.phase!=='shooting');
ok('cpu shot finite', finite());
ok('cpu shot in bounds', inBounds());
ok('no runtime errors', errors.length===0, errors.slice(0,2).join(' | '));
console.log(fails===0?'ALL GOOD':fails+' FAILURES');
process.exitCode=fails?1:0;
close();
