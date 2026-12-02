const {boot}=require('./pool.js');
const {P,close}=boot();
P.setAutoCpu(false);
P.seed(777);
let oob=0, ovl=0, nan=0, worstOv=0, potted=0;
P.newMatch('pvp');
for(let i=0;i<1200;i++){
  if(!P.state||P.state.phase==='over'){ P.newMatch(i%3?'cpu':'pvp'); }
  P.shoot(Math.random()*Math.PI*2,0.15+Math.random()*0.85);
  P.settle();
  const act=P.balls.filter(b=>!b.potted);
  potted+=16-act.length-1;
  if(P.balls.some(b=>!isFinite(b.x)||!isFinite(b.y))) nan++;
  if(act.some(b=>b.x<0||b.x>P.WORLD.w||b.y<0||b.y>P.WORLD.h)) oob++;
  for(let a=0;a<act.length;a++)for(let b=a+1;b<act.length;b++){
    const d=Math.hypot(act[a].x-act[b].x,act[a].y-act[b].y), o=2*P.R-d;
    if(o>worstOv) worstOv=o;
    if(o>0.6) ovl++;
  }
  if(P.state.phase==='shooting') { console.log('stuck shooting at',i); break; }
}
console.log({nan,oob,overlapping:ovl,worstOverlap:+worstOv.toFixed(2),pottedBalls:potted});
close();
