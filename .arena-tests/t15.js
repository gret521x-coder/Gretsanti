/* t15 — how the cloth feels. The complaint was that a hard shot oozed along and that
   balls did not bounce off each other properly, so this one measures the things a
   player notices: a break that scatters, a cue ball that actually travels, a clean
   transfer of speed ball on ball, a lively cushion, and no two balls glued together.
   Run: node t15.js */
const {boot}=require('./pool.js');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:'')); if(!c) fails++; }

const {P,errors,close}=boot();
P.setAutoCpu(false);
const spd=b=>Math.hypot(b.vx,b.vy);
const R=P.R;

function straightTable(){
  P.newMatch('pvp');
  P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; b.vx=b.vy=0; } });
  P.state.ballInHand=false;
  P.state.phase='aim';
}

/* ---------- 1. the rack is loose, and nothing overlaps ---------- */
let minPair=1e9, overlaps=0, tightest=0;
const SEEDS=[1000,1131,1262,1393,1524];
for(const sd of SEEDS){
  P.seed(sd); P.newMatch('pvp');
  for(let i=0;i<16;i++) for(let j=i+1;j<16;j++){
    const d=Math.hypot(P.balls[i].x-P.balls[j].x,P.balls[i].y-P.balls[j].y);
    if(d<minPair) minPair=d;
    if(d<2*R-0.05) overlaps++;
  }
}
ok('a fresh rack has no two balls inside each other', overlaps===0,
   overlaps+' overlaps over '+SEEDS.length+' racks, closest pair '+minPair.toFixed(1)+' (needs '+(2*R).toFixed(1)+')');
ok('the rack is tight enough to look racked', minPair<2*R+4.2, minPair.toFixed(1));
P.seed(SEEDS[0]); P.newMatch('pvp');
const rackXs=P.balls.slice(1).map(b=>b.x), rackYs=P.balls.slice(1).map(b=>b.y);
ok('every rack ball is on the cloth and out of the pockets',
   Math.min(...rackXs)>60&&Math.max(...rackXs)<P.WORLD.w-60&&
   Math.min(...rackYs)>60&&Math.max(...rackYs)<P.WORLD.h-60,
   'x '+Math.min(...rackXs).toFixed(0)+'..'+Math.max(...rackXs).toFixed(0));

/* ---------- 2. a full-power break scatters the pack, rack after rack ---------- */
const m40s=[], m150s=[]; let slowest=0, worstMs=0, peakMoving=0;
for(const sd of SEEDS){
  P.seed(sd); P.newMatch('pvp');
  const start0=P.balls.map(b=>({x:b.x,y:b.y}));
  P.shoot(0,1.0);
  let fr=0, moving=0;
  const t0=Date.now();
  while(P.state.phase==='shooting'&&fr<3000){
    P.update(1/60); fr++;
    moving=Math.max(moving,P.balls.filter(b=>!b.potted&&b.n!==0&&spd(b)>60).length);
  }
  const ms=Date.now()-t0;
  const tv=P.balls.slice(1).map((b,i)=>Math.hypot(b.x-start0[i+1].x,b.y-start0[i+1].y));
  m40s.push(tv.filter(d=>d>40).length);
  m150s.push(tv.filter(d=>d>150).length);
  slowest=Math.max(slowest,fr/60); worstMs=Math.max(worstMs,ms); peakMoving=Math.max(peakMoving,moving);
}
ok('a full-power break moves most of the pack every time', Math.min(...m40s)>=5,
   'balls past 40 units per rack: '+m40s.join(', ')+' of 15');
ok('and never leaves the pack asleep', m40s.reduce((a,b)=>a+b,0)/m40s.length>=7,
   'average '+(m40s.reduce((a,b)=>a+b,0)/m40s.length).toFixed(1)+' balls');
ok('and sends a few of them a long way', Math.min(...m150s)>=1, 'past 150 units: '+m150s.join(', '));
ok('the break does not drag on forever', slowest<6, slowest.toFixed(2)+' s of table time (worst rack)');
ok('simulation is cheap enough to stay smooth', worstMs<400, worstMs+' ms for the worst rack');
ok('the pack moves as a pack, not as one line', peakMoving>=6, peakMoving+' balls moving together at once');

/* ---------- 3. the cue ball really travels at full power ---------- */
straightTable();
const cue=P.balls[0]; cue.x=140; cue.y=250;
P.shoot(0,1.0);
const cueV=spd(cue);
let crossing=0;
while(P.state.phase==='shooting'&&crossing<600){ P.update(1/60); crossing++; if(cue.x>620) break; }
ok('a full-power cue ball crosses the table quickly', crossing/60<0.75&&cueV>2000,
   'speed '+cueV.toFixed(0)+', 480 units in '+(crossing/60).toFixed(2)+' s');
function shotSpeed(pw){ straightTable(); P.balls[0].x=300; P.balls[0].y=250; P.setSpin(0,0);
  P.shoot(0,pw,{gear:{power:1,aim:1e6}}); return spd(P.balls[0]); }
const softV=shotSpeed(0.2), hardV=shotSpeed(1.0);
ok('power actually buys speed', hardV>softV*2.2,
   'soft shot '+softV.toFixed(0)+' vs hard shot '+hardV.toFixed(0));
ok('even the softest tap still rolls', shotSpeed(0.08)>400, shotSpeed(0.08).toFixed(0));

/* ---------- 4. ball on ball: the speed goes where it should ---------- */
straightTable();
const a=P.balls[0], b=P.balls.find(x=>x.n===1);
a.x=300; a.y=250; b.potted=false; b.x=520; b.y=250;
P.shoot(0,0.9,{gear:{power:1,aim:1e6}});
let inbound=0, hit=null;
for(let i=0;i<400&&P.state.phase==='shooting';i++){
  const wasMoving=spd(b)<1;
  P.update(1/60);
  if(wasMoving&&spd(b)>=1&&!hit) hit={a:spd(a),b:spd(b)};
  if(!hit&&spd(b)<1) inbound=spd(a);        /* the cue's speed just before contact */
}
ok('a head-on hit hands nearly all the speed to the object ball',
   !!hit&&hit.b>inbound*0.9&&hit.a<inbound*0.2,
   'cue '+inbound.toFixed(0)+' → cue '+(hit?hit.a.toFixed(0):'?')+', ball '+(hit?hit.b.toFixed(0):'?'));
straightTable();
const a2=P.balls[0], b2=P.balls.find(x=>x.n===1);
a2.x=300; a2.y=250; b2.potted=false; b2.x=520; b2.y=262;      /* a thin cut */
P.shoot(0,0.9,{gear:{power:1,aim:1e6}});
let cutDone=false;
for(let i=0;i<400&&P.state.phase==='shooting';i++){ P.update(1/60); if(Math.abs(b2.y-262)>20) cutDone=true; }
ok('a cut sends the object ball off along the contact line', cutDone,
   'object ball y '+b2.y.toFixed(0));

/* ---------- 5. the cushion gives the speed back ---------- */
straightTable();
const c=P.balls[0]; c.x=300; c.y=250;
c.vx=1500; c.vy=0; P.state.phase='shooting';
let inSpeed=0, outSpeed=0;
for(let i=0;i<400&&P.state.phase==='shooting';i++){
  const before=Math.abs(c.vx);
  P.update(1/60);
  if(before>200&&c.vx<-200){ inSpeed=before; outSpeed=Math.abs(c.vx); break; }
}
ok('the cushion returns most of the speed', outSpeed>inSpeed*0.85,
   'into the rail at '+inSpeed.toFixed(0)+', back at '+outSpeed.toFixed(0));

/* ---------- 6. nothing tunnels at full speed ---------- */
straightTable();
const a3=P.balls[0], b3=P.balls.find(x=>x.n===1);
a3.x=300; a3.y=250; b3.potted=false; b3.x=400; b3.y=250;
P.shoot(0,1.0); P.settle();
ok('a ball at full speed cannot pass through another', b3.x>420||b3.potted,
   'object ball ended at '+b3.x.toFixed(0)+','+b3.y.toFixed(0)+(b3.potted?' (potted)':''));

/* ---------- 6b. english has to bite, and not only on the first touch ---------- */
function railShot(sx,sy,px,py){
  straightTable();
  P.setSpin(0,0);
  const c=P.balls[0];
  c.x=px; c.y=py;
  P.setSpin(sx,sy);
  P.shoot(0,1.0,{gear:{power:1,aim:1e6}});     /* no aim wobble: measure the spin alone */
  let inV=0, out=null;
  for(let i=0;i<600&&P.state.phase==='shooting';i++){
    const before=Math.abs(c.vx);
    P.update(1/60);
    if(before>300&&c.vx<-100&&!out){ inV=before; out={vx:c.vx,vy:c.vy}; break; }
  }
  P.setSpin(0,0);
  const sp=out?Math.hypot(out.vx,out.vy):0;
  const ang=out?Math.atan2(out.vy,-out.vx)*180/Math.PI:0;   /* 0 = straight back */
  return {inV,sp,ang};
}
const plain=railShot(0,0,300,250);
const sideR=railShot(0.8,0,300,250);
ok('a plain ball comes off the rail straight back', Math.abs(plain.ang)<2.5,
   'return angle '+plain.ang.toFixed(1)+'° at '+plain.sp.toFixed(0));
ok('side spin throws the ball off the cushion', Math.abs(sideR.ang-plain.ang)>2.5,
   'plain '+plain.ang.toFixed(1)+'° vs right english '+sideR.ang.toFixed(1)+'°');
ok('side spin does not cost the ball its speed', sideR.sp>plain.sp*0.9,
   plain.sp.toFixed(0)+' → '+sideR.sp.toFixed(0));
const top=railShot(0,0.8,300,250);
const draw=railShot(0,-0.8,300,250);
ok('top spin runs the ball off the rail', top.sp>plain.sp*1.03,
   'plain '+plain.sp.toFixed(0)+' vs top '+top.sp.toFixed(0));
ok('draw checks the ball up on the rail', draw.sp<plain.sp*0.97,
   'plain '+plain.sp.toFixed(0)+' vs draw '+draw.sp.toFixed(0));
ok('english dies away instead of driving for ever', draw.sp>plain.sp*0.8&&top.sp<plain.sp*1.25,
   'draw '+draw.sp.toFixed(0)+' / top '+top.sp.toFixed(0)+' against plain '+plain.sp.toFixed(0));

/* ---------- 6c. and a spun shot still comes to rest ---------- */
for(let k=0;k<6;k++){
  P.seed(7000+k*53); P.newMatch('pvp');
  P.setSpin([0.7,0.7,-0.7,-0.7][k%4],[0.7,-0.7,0.7,-0.7][k%4]);
  P.shoot((k/6)*Math.PI*2,0.9,{gear:{power:1,aim:1e6}});
  P.settle();
  if(P.state.phase==='shooting'){ ok('spun shot '+(k+1)+' came to rest',false,'still moving'); break; }
}
P.setSpin(0,0);
ok('spun shots settle like any other', P.state.phase!=='shooting');

/* ---------- 7. and it always comes to rest ---------- */
let stuck=0;
for(let k=0;k<12;k++){
  P.seed(4000+k*97); P.newMatch('pvp');
  P.shoot((k/12)*Math.PI*2,0.5+(k%3)*0.2);
  const steps=P.settle();
  if(P.state.phase==='shooting'||steps>=9000) stuck++;
}
ok('twelve hard shots all come to rest', stuck===0, stuck+' shots never settled');
ok('no errors', errors.length===0, errors.slice(0,2).join(' | '));
close();
console.log(fails===0?'ALL GOOD':fails+' FAILURES');
process.exit(fails?1:0);
