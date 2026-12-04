/* t11 — bug hunt: play real matches with the replay system live.
   Everything here is about the seams: a replay that starts while the bot is
   thinking, a reel that runs to the end, a shot that is recorded while the turn
   is changing. If any of it wedges a phase, moves a ball, or leaves a recording
   open, this test is the one that shouts.
   Run: node t11.js */
const {boot}=require('./pool.js');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:'')); if(!c) fails++; }
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const snap=P=>P.balls.map(b=>({n:b.n,x:+b.x.toFixed(3),y:+b.y.toFixed(3),potted:!!b.potted}));

(async function main(){
  const {w,d,P,errors,close}=boot();
  P.setAutoCpu(false);
  P.showView('game');

  /* ---------- 1. 60 hot-seat shots, replaying every one of them ---------- */
  P.setAutoReplay(true);
  P.newMatch('pvp');
  let bad=[], replays=0, potted=0, fouls=0, maxFrames=0;
  for(let k=0;k<60;k++){
    if(P.state.phase==='over'){ P.newMatch('pvp'); }
    const taker=P.state.turn;
    if(P.state.ballInHand){ const free=P.balls.findIndex((b,i)=>i>0&&!b.potted); P.placeCue({x:200+ (k*37)%500,y:120+(k*53)%260}); }
    const cue=P.balls[0];
    /* aim somewhere plausible: at a live ball when there is one, else at a rail */
    const live=P.balls.filter(b=>!b.potted&&b.n!==0);
    const tgt=live.length?live[k%live.length]:{x:900,y:250};
    const ang=Math.atan2(tgt.y-cue.y,tgt.x-cue.x);
    if(!P.shoot(ang,0.25+((k*7)%40)/100)){ bad.push('shot '+k+' refused'); continue; }
    const steps=P.settle();
    if(steps>=9000) bad.push('shot '+k+' never settled');
    if(P.state.phase!=='aim'&&P.state.phase!=='over') bad.push('shot '+k+' left phase '+P.state.phase);
    if(P.state.turn!==0&&P.state.turn!==1) bad.push('shot '+k+' bad turn');
    if(P.recording) bad.push('shot '+k+' left a recording open');
    if(P.state.lastFoul) fouls++;
    const entry=P.shotLog[P.shotLog.length-1];
    if(entry){
      maxFrames=Math.max(maxFrames,entry.frames.length);
      if(entry.shooter!==taker) bad.push('shot '+k+' recorded shooter '+entry.shooter+' not '+taker);
      if(entry.potted.length) potted++;
      /* play it back and make sure nothing moves and it terminates */
      const live0=snap(P), turn0=P.state.turn, phase0=P.state.phase;
      if(P.replayLast()){
        replays++;
        let n=0;
        while(P.replay.on&&n<4000){ P.stepFrame(1/60); n++; }
        if(P.replay.on) bad.push('shot '+k+' replay never ended');
        if(JSON.stringify(snap(P))!==JSON.stringify(live0)) bad.push('shot '+k+' replay moved a ball');
        if(P.state.turn!==turn0||P.state.phase!==phase0) bad.push('shot '+k+' replay changed the game');
      } else if(entry.frames.length>3){
        bad.push('shot '+k+' could not be replayed');
      }
    }
  }
  ok('60 hot-seat shots recorded, replayed and handed back', bad.length===0, bad.slice(0,4).join(' | '));
  ok('replays ran for real', replays>=55, replays+' replays');
  ok('the reel is capped so it cannot eat the phone', P.shotLog.length<=24,
     P.shotLog.length+' shots, longest '+maxFrames+' frames');
  ok('a frame is never longer than the recorder allows', maxFrames<=900, maxFrames+' frames');
  ok('pots and fouls were actually part of the sixty', potted>0||fouls>0, potted+' potting shots, '+fouls+' fouls');

  /* ---------- 2. the whole match as one reel ---------- */
  if(P.shotLog.length){
    const count=P.shotLog.length;
    const live0=snap(P);
    ok('a reel of the whole match starts', P.replayReel()===true&&P.replay.count===count,
       P.replay.count+'/'+count);
    let n=0, seen=new Set();
    while(P.replay.on&&n<200000){ seen.add(P.replay.idx); P.stepFrame(1/60); n++; }
    ok('the reel plays every shot and stops', !P.replay.on&&seen.size===count,
       seen.size+' shots in '+n+' frames');
    ok('the reel left the table exactly as it was', JSON.stringify(snap(P))===JSON.stringify(live0));
  }

  /* ---------- 3. the bot must not shoot into a replay ---------- */
  P.newMatch('cpu');
  P.setAutoCpu(true);
  P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; b.vx=b.vy=0; } });
  P.balls.find(b=>b.n===1).potted=false;
  P.balls.find(b=>b.n===1).x=520; P.balls.find(b=>b.n===1).y=250;
  P.balls[0].x=300; P.balls[0].y=250;
  P.shoot(Math.atan2(0,220),0.42); P.settle();          /* P1 (human) break */
  ok('vs-CPU: the turn goes to the bot', P.state.turn===1&&P.state.phase==='aim',
     'turn '+P.state.turn);
  P.replayLast();
  ok('a replay can be opened on the bot\'s turn', P.replay.on===true);
  const beforeShot=P.state.shots;
  const botSwing=P.cpuTurn();
  ok('the bot refuses to shoot while the replay is up', botSwing===null&&P.state.shots===beforeShot,
     'shots '+beforeShot+'→'+P.state.shots);
  let guard=0;
  while(P.replay.on&&guard<4000){ P.stepFrame(1/60); guard++; }
  ok('the replay still ends on the bot\'s turn', P.replay.on===false&&P.state.turn===1);
  /* the real timer path: give it a moment, the bot should now play */
  let waited=0;
  while(P.state.turn===1&&P.state.phase==='aim'&&waited<4000){ P.stepFrame(1/60); await sleep(2); waited++; }
  ok('the bot plays once the replay is over',
     P.state.shots>beforeShot, 'shots '+beforeShot+'→'+P.state.shots+' after '+waited+' ticks');

  /* ---------- 4. replay buttons follow the match ---------- */
  P.setAutoCpu(false);
  if(P.state.phase==='shooting') P.settle();      /* the bot's shot was still rolling */
  const rb=d.getElementById('btnReplay'), re=d.getElementById('btnReel'), ab=d.getElementById('btnAuto');
  ok('replay buttons exist and are enabled after shots', !!rb&&!!re&&rb.disabled===false&&re.disabled===false,
     'replay '+(rb&&rb.disabled)+' reel '+(re&&re.disabled));
  P.newMatch('pvp');
  ok('a new match disables them again', rb.disabled===true&&re.disabled===true);
  const auto0=P.replay.auto;
  ab.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
  ok('the AUTO button flips the setting', P.replay.auto===!auto0&&P.getSave().autoReplay===!auto0,
     'auto '+P.replay.auto);
  ab.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
  ok('and flips back', P.replay.auto===auto0);

  /* ---------- 5. nothing leaks between matches ---------- */
  P.setAutoReplay(false);
  P.newMatch('pvp');
  const bags=P.balls.map(b=>b.n).join(',');
  P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; b.vx=b.vy=0; } });
  P.balls[0].x=300; P.balls[0].y=250;
  P.balls.find(b=>b.n===1).potted=false; P.balls.find(b=>b.n===1).x=520; P.balls.find(b=>b.n===1).y=250;
  P.shoot(Math.atan2(0,220),0.3); P.settle();
  P.replayLast();
  P.newMatch('pvp');
  ok('a new rack stops the replay and clears the reel',
     P.replay.on===false&&P.shotLog.length===0&&P.balls.map(b=>b.n).join(',')===bags,
     'on '+P.replay.on+' log '+P.shotLog.length);

  ok('no errors during the whole hunt', errors.length===0, errors.slice(0,2).join(' | '));
  close();
  console.log(fails===0?'ALL GOOD':fails+' FAILURES');
  process.exit(fails?1:0);
})();
