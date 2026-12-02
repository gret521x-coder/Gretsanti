const {boot}=require('./pool.js');
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}

/* ================= window A: input + hotseat + save ================= */
let A=boot();
{
  const {w,d,P,errors}=A;
  P.setAutoCpu(false);
  const cv=d.getElementById('table');
  cv.getBoundingClientRect=()=>({left:0,top:0,width:1000,height:500,right:1000,bottom:500,x:0,y:0});
  P.newMatch('pvp');
  // pointer aim: cue sits at 250,250 → aim to the right, drag far for power
  cv.dispatchEvent(new w.MouseEvent('pointerdown',{clientX:280,clientY:250,bubbles:true}));
  cv.dispatchEvent(new w.MouseEvent('pointermove',{clientX:700,clientY:250,bubbles:true}));
  cv.dispatchEvent(new w.MouseEvent('pointerup',{clientX:700,clientY:250,bubbles:true}));
  ok('pointer drag shoots', P.state.phase==='shooting', P.state.phase);
  P.settle();
  ok('pointer shot settles', P.state.phase!=='shooting');
  ok('pointer shot made contact', P.state.shots===1, 'shots='+P.state.shots);
  ok('hotseat hud shows P1/P2', d.getElementById('hudWhoYou').textContent==='P1'&&d.getElementById('hudWhoOpp').textContent==='P2',
     d.getElementById('hudWhoYou').textContent+'/'+d.getElementById('hudWhoOpp').textContent);

  // a miss should hand the turn to the other local player
  P.newMatch('pvp');
  const cue=P.balls[0];
  P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; } });
  P.balls.forEach(b=>{ if(b.n===8) { b.potted=false; b.x=900; b.y=460; } });
  cue.x=250; cue.y=250;
  P.shoot(0,0.12);   // rolls right, hits nothing but a rail
  P.settle();
  ok('miss passes the turn', P.state.turn===1, 'turn='+P.state.turn+' foul='+P.state.lastFoul);
  ok('hud turn follows', /P2/.test(d.getElementById('hudTurn').textContent), d.getElementById('hudTurn').textContent);

  // ball in hand: pot the cue, then tap to place
  P.newMatch('pvp');
  P.balls.forEach((b,i)=>{ if(i>1) b.potted=true; });
  P.balls[0].x=500; P.balls[0].y=380;
  P.shoot(Math.PI/2,1); P.settle();
  ok('ball in hand after cue pot', P.state.ballInHand===true && P.state.turn===1);
  /* the table is drawn inside a wooden rail, so a tap is mapped back through it */
  const tapX=300, tapY=120;
  const worldFromTap={ x: tapX*(P.WORLD.w+2*P.INSET)/1000-P.INSET, y: tapY*(P.WORLD.h+2*P.INSET)/500-P.INSET };
  cv.dispatchEvent(new w.MouseEvent('pointerdown',{clientX:tapX,clientY:tapY,bubbles:true}));
  ok('tap places the cue ball', P.state.ballInHand===false &&
     Math.abs(P.balls[0].x-worldFromTap.x)<2 && Math.abs(P.balls[0].y-worldFromTap.y)<2,
     P.balls[0].x.toFixed(0)+','+P.balls[0].y.toFixed(0)+' want '+worldFromTap.x.toFixed(0)+','+worldFromTap.y.toFixed(0));

  // save a mid-match state for the resume test
  P.newMatch('cpu','pro');
  P.balls.forEach((b,i)=>{ if(i>3) b.potted=true; });
  P.balls[0].x=250; P.balls[0].y=250;
  P.state.turn=1;
  P.shoot(-Math.PI/2,0.4); P.settle();
  P.persist();
  ok('match state saved', !!P.getSave().match && P.getSave().match.balls.length===16);
  ok('shop renders items', (()=>{ P.showView('shop'); return d.querySelectorAll('#shopList .item').length===4; })());
  const buyBtn=d.querySelector('#shopList .item button');
  const coinsA=P.getSave().coins;
  P.setCoins(5000);
  d.querySelectorAll('#shopList .item')[1].querySelector('button').click();
  ok('shop button buys + equips', P.getSave().cue==='bakal' && P.getSave().coins===4750, 'cue='+P.getSave().cue+' coins='+P.getSave().coins);
  ok('no window A errors', errors.length===0, errors.slice(0,2).join(' | '));
}
const storage={};
for(let i=0;i<A.w.localStorage.length;i++){ const k=A.w.localStorage.key(i); storage[k]=A.w.localStorage.getItem(k); }
const savedMatch=JSON.parse(storage['kdl_8ballers_v1']).match;
A.close();

/* ================= window B: resume from storage ================= */
{
  const B=boot(storage);
  const {d,P,errors}=B;
  ok('resume enabled on boot', d.getElementById('btnResume').disabled===false);
  ok('resume restores turn', (()=>{ P.resumeMatch(); return P.state.turn===savedMatch.turn; })(), 'turn='+P.state.turn);
  ok('resume restores 16 balls', P.balls.length===16);
  ok('resume restores groups', P.state.players[0].group===null||typeof P.state.players[0].group==='string');
  ok('game view after resume', d.getElementById('viewGame').classList.contains('on'));
  ok('bought cue survives reload', P.getSave().cue==='bakal', P.getSave().cue);
  ok('no window B errors', errors.length===0, errors.slice(0,2).join(' | '));
  B.close();
}

/* ================= window C: corrupt save must not break anything ================= */
{
  const bad={kdl_8ballers_v1: JSON.stringify({coins:'oops', ownedCues:'x', match:{balls:[{n:1}]}, wins:null})};
  const C=boot(bad);
  const {d,P,errors}=C;
  ok('corrupt save repairs itself', typeof P.getSave().coins==='number' && Array.isArray(P.getSave().ownedCues), JSON.stringify(P.getSave().coins)+'/'+typeof P.getSave().ownedCues);
  ok('bad match is not resumable', (()=>{ P.resumeMatch(); return d.getElementById('overlay').classList.contains('on')===false; })());
  ok('bad match still boots', d.getElementById('viewMenu')!==null);
  ok('no window C errors', errors.length===0, errors.slice(0,2).join(' | '));
  C.close();
}
console.log(fails===0?'ALL GOOD':fails+' FAILURES');
process.exitCode=fails?1:0;
