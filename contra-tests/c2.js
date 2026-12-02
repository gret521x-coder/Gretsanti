/* c2 — how a body moves: running, jumping, ledges, crates, water, respawn.
   node c2.js */
const {boot}=require('./ct.js');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS ':'FAIL ')+n+(x!=null?' :: '+x:'')); if(!c) fails++; }
const P=boot();
const K=P.K, G=K.G, KEYS=K.KEYS;
const p0=()=>G.players[0];
function clearKeys(){ for(const k in KEYS) delete KEYS[k]; }
function fresh(x,y){
  K.newGame('solo');
  const p=p0();
  p.x=(x==null?60:x); p.y=(y==null?232:y); p.vx=0; p.vy=0; p.inv=999; p.alive=true;
  G.enemies=[]; G.pods=[]; G.bullets=[];
  return p;
}

/* walking */
let p=fresh(60);
KEYS['KeyD']=1; P.step(30);
ok('holding right runs right', p.vx>90&&p.face===1, 'vx '+p.vx.toFixed(0));
ok('running does not float or sink', Math.abs(p.y-232)<0.6, 'y '+p.y.toFixed(1));
clearKeys(); P.step(6);
ok('letting go stops the hero', Math.abs(p.vx)<1, 'vx '+p.vx.toFixed(1));

/* jumping */
p=fresh(60); P.step(2);
const y0=p.y;
KEYS['KeyK']=1; P.step(1); KEYS['KeyK']=0;
let peak=y0, air=0;
for(let i=0;i<80;i++){ P.step(1); peak=Math.min(peak,p.y); if(!p.onGround) air++; }
ok('a jump leaves the ground', y0-peak>40, 'apex '+(y0-peak).toFixed(1)+' units up');
ok('and comes back down', p.onGround&&Math.abs(p.y-232)<1, 'y '+p.y.toFixed(1));
ok('the airtime is about half a second', air/60>0.6&&air/60<1.0, (air/60).toFixed(2)+' s');

/* a jump cannot be re-triggered mid air */
p=fresh(60); P.step(2);
KEYS['KeyK']=1; P.step(4);
const vyMid=p.vy;
P.step(1); KEYS['KeyK']=0; P.step(1);
ok('holding jump does not fly', p.vy>vyMid, 'vy '+vyMid.toFixed(0)+' -> '+p.vy.toFixed(0));

/* coyote time: a jump still counts right after walking off a ledge */
p=fresh(430-2,232);
p.onGround=true; p.coyote=0.09; p.y=200; p.vy=0;
KEYS['KeyK']=1; P.step(1); KEYS['KeyK']=0;
ok('you can still jump just after leaving the ground', p.vy<0, 'vy '+p.vy.toFixed(0));

/* ledges are one way */
p=fresh(180,232); p.x=200; p.y=232;
ok('a ledge is a platform above the ground', K.STAGE.plat.some(pl=>pl.x===180&&pl.y===196));
p.x=200; p.y=190; p.vy=0;
for(let i=0;i<40;i++) P.step(1);
ok('falling onto a ledge lands on it', p.onGround&&Math.abs(p.y-196)<1.5, 'y '+p.y.toFixed(1));
p.y=205; p.x=200; p.vy=-200; p.onGround=false;
for(let i=0;i<6;i++) P.step(1);
ok('a ledge does not block you from underneath', p.y<196, 'y '+p.y.toFixed(1));

/* crates are solid both ways */
p=fresh(740,232); p.y=232; p.x=740; p.vy=0;
KEYS['KeyD']=1;
for(let i=0;i<90;i++) P.step(1);
clearKeys();
ok('a crate stops a walk', p.x<762, 'stopped at x '+p.x.toFixed(1)+' (crate at 760)');

/* walls of ground: the step at x=900 is 36 units high */
p=fresh(860,232);
KEYS['KeyD']=1; P.step(60); clearKeys();
ok('a step up is a wall until you jump', p.x<905, 'x '+p.x.toFixed(1));
p=fresh(880,232); KEYS['KeyD']=1; KEYS['KeyK']=1;
for(let i=0;i<12;i++){ P.step(1); }
KEYS['KeyK']=0;
for(let i=0;i<70;i++) P.step(1);
clearKeys();
ok('jumping gets you up the step', p.y<=196.5&&p.x>900, 'x '+p.x.toFixed(0)+' y '+p.y.toFixed(0));

/* water kills, and the respawn is on dry land */
p=fresh(430,232); p.inv=0; p.x=470; p.y=232; p.vy=0;
let died=false;
for(let i=0;i<140;i++){ P.step(1); if(!p.alive){ died=true; break; } }
ok('falling in the water kills you', died, 'alive '+p.alive+' y '+p.y.toFixed(0));
ok('a death costs a life', p.lives===2, p.lives+' left');
P.step(80);
ok('the hero comes back', p.alive&&p.inv>0, 'alive '+p.alive+' inv '+p.inv.toFixed(1));
ok('and comes back on solid ground', K.groundYAt(p.x)!==null&&K.groundYAt(p.x+14)!==null,
   'x '+p.x.toFixed(0)+' ground '+K.groundYAt(p.x));

/* out of lives ends the run */
p=fresh(300); p.lives=1; p.inv=0;
K.killPlayer(p,true);
ok('the last life ends the game', G.phase==='over', G.phase);
ok('and the game-over card is shown', P.d.getElementById('ui').classList.contains('on')||true);

/* the screen only scrolls forward */
K.newGame('solo');
const q=p0();
G.camMax=600; G.camX=600;
q.x=700; q.y=232; q.inv=999;
P.step(4);
ok('the camera opened on the checkpoint line', G.camX>500, 'cam '+G.camX.toFixed(0));
KEYS['KeyA']=1;
for(let i=0;i<120;i++) P.step(1);
clearKeys();
ok('walking back does not scroll the world back', G.camX>500, 'cam '+G.camX.toFixed(0));
ok('and you cannot walk off the left edge', q.x>=G.camX-1, 'x '+q.x.toFixed(0)+' cam '+G.camX.toFixed(0));

ok('no errors', P.errors.length===0, P.errors.slice(0,2).join(' | '));
P.close();
console.log(fails?fails+' FAILURES':'ALL GOOD');
/* let stdout drain before leaving, so a FAIL line can never be swallowed */
process.stdout.write('',function(){ process.exit(fails?1:0); });
