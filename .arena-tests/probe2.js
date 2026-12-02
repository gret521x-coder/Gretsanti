const {boot}=require('./pool.js');
const {P,close}=boot();
P.setAutoCpu(false);
P.newMatch('pvp');
P.balls.forEach((b,i)=>{ if(i>1) b.potted=true; });
P.balls.forEach(b=>{ if(b.n===8){b.potted=false;b.x=900;b.y=460;} });
const c=P.balls[0];
c.x=100;c.y=250;c.vx=1750;c.vy=0;
P.state.phase='shooting'; P.state.players[0].group='solids';
for(let i=0;i<12;i++){
  for(let k=0;k<60;k++) P.update(1/120);
  console.log(i, 'x',c.x.toFixed(1),'y',c.y.toFixed(1),'v',Math.hypot(c.vx,c.vy).toFixed(1));
}
close();
