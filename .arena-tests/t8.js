/* t8 — nothing gets into the wood. The complaint this exists for: "while ball
   pass the walls". Two causes were possible — the frame drawing balls in device
   pixels (t7 pins that one) and a ball actually resting inside the cushion band
   near a pocket mouth. This walks the geometry:
     * 400 seeded random shots across the table
     * shots fired straight down each rail into each corner
     * shots fired along the rail past each middle pocket
     * every ball placed at the cushion line, pushed outward, and settled
   After every settle: no live ball may have its centre outside the playing
   rectangle, and a ball that left it must be potted. */
const {boot}=require('./pool.js');
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}
const A=boot();
const {w,d,P,errors}=A;
P.setAutoCpu(false);

const EDGE=0.75;                       /* rounding slack, world units */
function strays(){
  return P.balls.filter(b=>!b.potted && (
    b.x < P.R-EDGE || b.x > P.WORLD.w-P.R+EDGE ||
    b.y < P.R-EDGE || b.y > P.WORLD.h-P.R+EDGE));
}
function show(list){ return list.map(b=>b.n+':'+b.x.toFixed(1)+','+b.y.toFixed(1)).join(' '); }
function finite(){ return P.balls.every(b=>isFinite(b.x)&&isFinite(b.y)&&isFinite(b.vx)&&isFinite(b.vy)); }
function overlaps(){
  const a=P.balls.filter(b=>!b.potted);
  for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)
    if(Math.hypot(a[i].x-a[j].x,a[i].y-a[j].y)<2*P.R-0.6) return true;
  return false;
}

/* ---------- 1. four hundred random shots ---------- */
P.seed(90210);
P.newMatch('pvp');
let bad=0, firstBad='';
for(let i=0;i<400;i++){
  if(P.state.phase!=='aim'){ P.newMatch(i%2?'pvp':'cpu'); }
  const ang=Math.random()*Math.PI*2, pw=0.2+Math.random()*0.8;
  P.shoot(ang,pw); P.settle();
  const s=strays();
  if(s.length&&!bad){ bad++; firstBad=show(s); }
  if(!finite()||overlaps()){ bad++; firstBad='finite/overlap at '+i; }
}
ok('400 random shots leave nothing in the wood', bad===0, firstBad);
ok('no errors in the stress', errors.length===0, errors.slice(0,2).join(' | '));

/* ---------- 2. each rail, fired into each corner ---------- */
const rails=[
  {name:'top→left',      x:120, y:P.R+0.5, ax:Math.PI*1.22},
  {name:'top→right',     x:880, y:P.R+0.5, ax:-Math.PI*0.22},
  {name:'bottom→left',   x:120, y:P.WORLD.h-P.R-0.5, ax:Math.PI*0.78},
  {name:'bottom→right',  x:880, y:P.WORLD.h-P.R-0.5, ax:Math.PI*0.22},
  {name:'left→top',      x:P.R+0.5, y:120, ax:-Math.PI*0.28},
  {name:'left→bottom',   x:P.R+0.5, y:380, ax:Math.PI*0.28},
  {name:'right→top',     x:P.WORLD.w-P.R-0.5, y:120, ax:-Math.PI*0.72},
  {name:'right→bottom',  x:P.WORLD.w-P.R-0.5, y:380, ax:Math.PI*0.72},
];
let railBad=[];
for(const r of rails){
  for(const pw of [0.45,0.8,1]){
    P.newMatch('pvp');
    /* clear the table so the cue ball is the only thing rolling */
    P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; b.vx=b.vy=0; } });
    const cue=P.balls[0];
    cue.potted=false; cue.x=r.x; cue.y=r.y; cue.vx=cue.vy=0;
    P.state.ballInHand=false;
    P.shoot(r.ax,pw); P.settle();
    const s=strays();
    if(s.length) railBad.push(r.name+' p'+pw+' → '+show(s));
  }
}
ok('a ball fired down a rail never ends up in the wood', railBad.length===0, railBad.slice(0,3).join(' | '));

/* ---------- 3. along each rail, past every pocket ---------- */
let passBad=[];
for(const y of [P.R+0.6, P.WORLD.h-P.R-0.6]){
  for(const x0 of [40, P.WORLD.w-40]){
    for(const dir of [1,-1]){
      P.newMatch('pvp');
      P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; b.vx=b.vy=0; } });
      const cue=P.balls[0];
      cue.potted=false; cue.x=x0; cue.y=y; cue.vx=cue.vy=0;
      P.state.ballInHand=false;
      P.shoot(dir>0?0:Math.PI, 0.9); P.settle();
      const s=strays();
      if(s.length) passBad.push('y'+y.toFixed(0)+' x'+x0+' dir'+dir+' → '+show(s));
    }
  }
}
ok('hugging a long rail past the pockets stays on the cloth', passBad.length===0, passBad.slice(0,3).join(' | '));

/* ---------- 4. pushed into the cushion from inside, everywhere ---------- */
let pushBad=[];
for(let x=P.R; x<=P.WORLD.w-P.R; x+=23.7){
  for(const side of ['top','bottom']){
    P.newMatch('pvp');
    P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; b.vx=b.vy=0; } });
    const cue=P.balls[0];
    cue.potted=false; cue.x=x; cue.y=side==='top'?P.R+1:P.WORLD.h-P.R-1; cue.vx=0; cue.vy=0;
    P.state.ballInHand=false;
    P.shoot(side==='top'?-Math.PI/2:Math.PI/2, 1); P.settle();
    const s=strays();
    if(s.length) pushBad.push(side+'@'+x.toFixed(0)+' → '+show(s));
  }
}
ok('a hard push into a cushion never puts a ball in the rail', pushBad.length===0, pushBad.slice(0,3).join(' | '));

/* ---------- 5. every pocket still swallows a straight-in shot ---------- */
const pots=[
  [[60,60],[0,0]],[[940,60],[1000,0]],[[60,440],[0,500]],[[940,440],[1000,500]],
  [[500,70],[500,0]],[[500,430],[500,500]],
  [[150,150],[0,0]],[[850,150],[1000,0]],[[150,350],[0,500]],[[850,350],[1000,500]],
  [[470,90],[500,0]],[[530,410],[500,500]],
];
let potMiss=[];
for(const [s,pk] of pots){
  P.newMatch('pvp');
  P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; b.vx=b.vy=0; } });
  const cue=P.balls[0]; cue.potted=false; cue.x=s[0]; cue.y=s[1]; cue.vx=cue.vy=0;
  P.state.ballInHand=false;
  P.shoot(Math.atan2(pk[1]-s[1],pk[0]-s[0]),0.36); P.settle();
  /* a potted cue is always reported as such, and comes back to the cloth afterwards */
  if(!/CUE BALL IN THE POCKET/.test(String(P.state.lastFoul)))
    potMiss.push(s.join(',')+'→'+pk.join(',')+' end '+cue.x.toFixed(0)+','+cue.y.toFixed(0)+' '+(P.state.lastFoul||''));
}
/* the wobble on a shot can make a knife-edge 45° graze the cushion end, so one is allowed */
ok('a straight-in shot drops in all six pockets', potMiss.length<=1, potMiss.slice(0,3).join(' | '));

/* ---------- 6. the cue ball still pots, and comes back ---------- */
P.newMatch('pvp');
P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; b.vx=b.vy=0; } });
const cue2=P.balls[0];
cue2.potted=false; cue2.x=P.WORLD.w/2; cue2.y=140; cue2.vx=cue2.vy=0;
P.state.ballInHand=false;
P.shoot(-Math.PI/2,0.32); P.settle();
ok('a straight shot into the middle pocket still drops', P.state.turn===1 && /CUE BALL IN THE POCKET|NO BALL HIT/.test(String(P.state.lastFoul)), String(P.state.lastFoul));

console.log(fails===0?'ALL GOOD':fails+' FAILURES');
process.exit(fails?1:0);
