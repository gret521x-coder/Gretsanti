const {boot}=require('./pool.js');
const {P,close}=boot();
P.setAutoCpu(false);
P.seed(4242);
P.newMatch('cpu');
for(let i=0;i<400;i++){
  if(!P.state||P.state.phase==='over') P.newMatch('pvp');
  const ang=Math.random()*Math.PI*2, pw=0.15+Math.random()*0.85;
  P.shoot(ang,pw); P.settle();
  const bad=[];
  if(P.balls.some(b=>!isFinite(b.x)||!isFinite(b.y))) bad.push('nan');
  if(P.balls.some(b=>!b.potted&&(b.x<-1||b.x>P.WORLD.w+1||b.y<-1||b.y>P.WORLD.h+1))) bad.push('oob');
  const act=P.balls.filter(b=>!b.potted);
  let worst=0, pair='';
  for(let a=0;a<act.length;a++)for(let b=a+1;b<act.length;b++){
    const d=Math.hypot(act[a].x-act[b].x,act[a].y-act[b].y);
    if(2*P.R-d>worst){worst=2*P.R-d;pair=act[a].n+'/'+act[b].n;}
  }
  if(worst>1.0) bad.push('overlap '+worst.toFixed(2)+' '+pair);
  if(bad.length){ console.log('shot',i,'bad',bad.join(' '),'phase',P.state.phase); console.log(act.map(b=>b.n+':'+b.x.toFixed(1)+','+b.y.toFixed(1)).join(' ')); break; }
}
close();
