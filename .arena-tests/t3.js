const {boot}=require('./pool.js');
const {w,d,P,errors,close}=boot();
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}
function finite(){ return P.balls.every(b=>isFinite(b.x)&&isFinite(b.y)&&isFinite(b.vx)&&isFinite(b.vy)); }
function inBounds(){ return P.balls.every(b=>b.potted||(b.x>=-1&&b.x<=P.WORLD.w+1&&b.y>=-1&&b.y<=P.WORLD.h+1)); }
function overlaps(){ const a=P.balls.filter(b=>!b.potted); for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){ if(Math.hypot(a[i].x-a[j].x,a[i].y-a[j].y)<2*P.R-1.6) return true; } return false; }
P.setAutoCpu(false);

/* ---------- 300 random shots, invariants every time ---------- */
P.seed(4242);
P.newMatch('cpu');
let bad=0, over=0, restarts=0, maxSteps=0;
for(let i=0;i<300;i++){
  if(!P.state||P.state.phase==='over'){ P.newMatch(i%2?'cpu':'pvp'); restarts++; }
  if(P.state.phase!=='aim'){ bad++; break; }
  const ang=Math.random()*Math.PI*2, pw=0.15+Math.random()*0.85;
  P.shoot(ang,pw);
  const st=P.settle();
  maxSteps=Math.max(maxSteps,st);
  if(!finite()||!inBounds()||overlaps()||P.state.phase==='shooting'){ bad++; console.log('BAD at shot',i,'phase',P.state.phase); break; }
  if(P.state.phase==='over') over++;
}
ok('300 random shots clean', bad===0, 'bad='+bad+' restarts='+restarts+' games='+over+' maxSteps='+maxSteps);
ok('no runtime errors after stress', errors.length===0, errors.slice(0,2).join(' | '));

/* ---------- bot vs bot, full match to a winner ---------- */
P.newMatch('pvp');
let shots=0, stuck=0;
while(P.state.phase!=='over'&&shots<400){
  if(P.state.phase==='aim'){
    if(P.state.ballInHand) P.placeCue({x:250,y:250});
    const plan=P.planShot();
    P.shoot(plan.angle,plan.power);
    P.settle();
    shots++;
  } else { stuck++; break; }
}
ok('full match reaches a winner', P.state.phase==='over', 'shots='+shots+' winner='+P.state.winner);
ok('winner is valid', P.state.winner===0||P.state.winner===1, String(P.state.winner));
ok('no stuck phases in full match', stuck===0);
ok('stats updated by matches', P.getSave().wins+P.getSave().losses>0, 'w'+P.getSave().wins+' l'+P.getSave().losses);
ok('battle finite', finite()&&inBounds());

/* ---------- cpu vs player loop, 3 levels ---------- */
let cpuFails=0;
['easy','normal','pro'].forEach(function(lvl){
  P.newMatch('cpu',lvl);
  P.getSave().cpu=lvl;
  for(let t=0;t<40&&P.state.phase!=='over';t++){
    if(P.state.phase!=='aim'){ cpuFails++; break; }
    if(P.state.turn===1){
      if(P.state.ballInHand) P.placeCue({x:250,y:250});
      const plan=P.cpuTurn();
      if(!plan||!isFinite(plan.angle)){ cpuFails++; break; }
      P.settle();
    } else {
      const plan=P.planShot();
      P.shoot(plan.angle,plan.power);
      P.settle();
    }
    if(!finite()||!inBounds()){ cpuFails++; break; }
  }
  if(P.state.phase==='shooting'){ cpuFails++; }
});
ok('cpu turns run on all levels', cpuFails===0, 'fails='+cpuFails);

/* ---------- drawing pass (exercise the renderer a few thousand times) ---------- */
P.newMatch('pvp');
let drawErr=0;
try{
  for(let f=0;f<600;f++){
    const cb=w.__raf[0]||w.__raf[w.__raf.length-1];
    if(typeof cb==='function') cb(f*16.7);
  }
}catch(e){ drawErr++; console.log('draw error',e.message); }
ok('render loop survives 600 frames', drawErr===0);
ok('no errors overall', errors.length===0, errors.slice(0,3).join(' | '));
console.log(fails===0?'ALL GOOD':fails+' FAILURES');
process.exitCode=fails?1:0;
close();
