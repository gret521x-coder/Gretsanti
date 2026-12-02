const {boot}=require('./pool.js');
const {P,w,close}=boot();
P.setAutoCpu(false);
P.newMatch('pvp');
// clear the table, one object ball straight ahead
P.balls.forEach((b,i)=>{ if(i>1) b.potted=true; });
const cue=P.balls[0], one=P.balls.find(b=>b.n===1);
P.balls.forEach(b=>{ if(b.n===8){b.potted=false;b.x=900;b.y=460;} });
cue.x=600;cue.y=250; one.x=650; one.y=250;
P.shoot(0,1);
const v0=Math.hypot(cue.vx,cue.vy);
console.log('cue launch speed', v0.toFixed(1));
P.update(1/120); P.update(1/120);
console.log('after 2 frames cue v', Math.hypot(cue.vx,cue.vy).toFixed(1), 'ball1 v', Math.hypot(one.vx,one.vy).toFixed(1));
P.settle();
console.log('final cue', cue.x.toFixed(1), 'ball1', one.x.toFixed(1), one.y.toFixed(1), 'potted', one.potted);
// measure how far a lone ball travels with v=1750 started at rest
P.newMatch('pvp');
P.balls.forEach((b,i)=>{ if(i>1) b.potted=true; });
const c2=P.balls[0];
c2.x=100;c2.y=250;c2.vx=1750;c2.vy=0; P.state.phase='shooting'; P.state.players[0].group='solids';
P.settle();
console.log('lone ball from x=100 with 1750 ended at x=',c2.x.toFixed(1));
close();
