/* t13 — the relay: two devices, three brokers, one table.
   Two real pages are booted in one process and a fake `mqtt` module carries their
   packets through a shared bus, so this exercises the same code path a browser runs
   (connect → subscribe → publish → onPacket), minus the network.
   Run: node t13.js */
const fs=require('fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const HTML=fs.readFileSync('/home/user/Gretsanti/8-ballers.html','utf8');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:'')); if(!c) fails++; }
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- a stand-in for the public brokers ---------- */
const bus={
  clients:new Set(),
  publish(from,topic,payload){
    for(const c of bus.clients){
      if(c===from||!c.topics.has(topic)) continue;
      setTimeout(()=>{ (c.handlers.message||[]).forEach(f=>f(topic,Buffer.from(payload))); },1);
    }
  }
};
const mqtt={
  connect(url,opts){
    const c={url,opts,topics:new Set(),handlers:{}};
    c.on=(ev,fn)=>{ (c.handlers[ev]=c.handlers[ev]||[]).push(fn); return c; };
    c.subscribe=t=>{ c.topics.add(t); };
    c.unsubscribe=t=>{ c.topics.delete(t); };
    c.publish=(t,p)=>bus.publish(c,t,p);
    c.end=()=>bus.clients.delete(c);
    bus.clients.add(c);
    setTimeout(()=>{ (c.handlers.connect||[]).forEach(f=>f()); },0);
    return c;
  }
};

function bootDevice(nick){
  const errors=[];
  const vc=new VirtualConsole();
  vc.on('jsdomError',e=>errors.push(e.message.split('\n')[0]));
  const dom=new JSDOM(HTML,{url:'http://localhost/8-ballers.html',runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,
    beforeParse(w){
      let ctx=new Proxy({},{get(t,p){ if(p in t) return t[p];
        if(p==='measureText') return ()=>({width:8});
        if(p==='createLinearGradient'||p==='createRadialGradient') return ()=>({addColorStop(){}});
        return (...a)=>ctx;
      },set(t,p,v){ t[p]=v; return true; }});
      w.HTMLCanvasElement.prototype.getContext=()=>ctx;
      w.AudioContext=function(){return new Proxy({currentTime:0,destination:{}},{get:(t,p)=>(p in t?t[p]:(...a)=>({connect(){},start(){},stop(){},gain:{value:0},frequency:{value:0}})),set:(t,p,v)=>{t[p]=v;return true}});};
      w.__raf=[]; w.requestAnimationFrame=cb=>{ w.__raf.push(cb); return w.__raf.length; };
      w.mqtt=mqtt;                       /* the relay library, already here */
      try{ w.localStorage.setItem('kdl_8ball_nick',nick); }catch(e){}
    }});
  const w=dom.window;
  const P=w.Pool8;
  P.setAutoCpu(false);
  return {w,d:w.document,P,errors,ctx:w.document.getElementById('table').getContext('2d')};
}

(async function main(){
  const A=bootDevice('ANN');
  const B=bootDevice('BOB');
  const idA=A.P.net?A.P.onlineName():'';
  ok('both devices boot with their own id', A.P.onlineName()==='ANN'&&B.P.onlineName()==='BOB',
     A.P.onlineName()+' / '+B.P.onlineName());

  /* ---------- lobby ---------- */
  A.P.showView('online');
  B.P.showView('online');
  await sleep(60);
  ok('the relays are marked live', A.P.net.brokers.every(b=>/:ok$/.test(b)), A.P.net.brokers.join(' '));
  ok('the lobby channel is open and heard by both', A.P.net.channel==='lobby'&&B.P.net.channel==='lobby',
     A.P.net.channel+' / '+B.P.net.channel);
  const peersA=A.P.net.peers, peersB=B.P.net.peers;
  ok('each device sees the other in the lobby', peersA.length===1&&peersB.length===1,
     'A sees '+peersA.length+', B sees '+peersB.length);
  ok('the lobby draws the peer with a challenge button',
     /BOB/.test(A.d.getElementById('netPeers').innerHTML)&&/data-ch="/.test(A.d.getElementById('netPeers').innerHTML),
     A.d.getElementById('netPeers').innerHTML.slice(0,90));

  /* a duplicate packet must not double a peer */
  const peerId=peersA[0];
  const before=peersA.length;
  const dup={t:'HI',id:peerId,name:'BOB',inMatch:false,n:'DUP-1-xyz'};
  A.P.onlineInject(dup); A.P.onlineInject(JSON.parse(JSON.stringify(dup)));
  ok('a repeated packet is dropped by its nonce', A.P.net.peers.length===before,
     before+'→'+A.P.net.peers.length);

  /* ---------- challenge → accept → room ---------- */
  A.P.onlineChallenge(peerId);
  await sleep(40);
  ok('the challenge reaches the other device', !!B.P.net.invite&&B.P.net.invite.name==='ANN',
     JSON.stringify(B.P.net.invite));
  ok('the invite banner is shown', B.d.getElementById('netInvite').style.display!=='none',
     B.d.getElementById('netInvite').style.display);
  B.P.onlineAccept();
  await sleep(60);
  ok('both sides are at the same table', A.P.net.on&&B.P.net.on&&A.P.net.room===B.P.net.room,
     A.P.net.room+' / '+B.P.net.room);
  ok('the challenger plays P1, the accepter plays P2', A.P.net.seat===0&&B.P.net.seat===1,
     'A seat '+A.P.net.seat+', B seat '+B.P.net.seat);
  ok('both are on an online table', A.P.state.mode==='online'&&B.P.state.mode==='online',
     A.P.state.mode+' / '+B.P.state.mode);
  ok('each table shows both names',
     A.P.state.players[0].name==='ANN'&&A.P.state.players[1].name==='BOB',
     A.P.state.players.map(p=>p.name).join(' vs '));
  ok('the room channel is the one subscribed', /^room\//.test(A.P.net.channel), A.P.net.channel);

  /* ---------- it is not your turn ---------- */
  ok('only P1 may break', A.P.net.myTurn===true&&B.P.net.myTurn===false,
     'A '+A.P.net.myTurn+' B '+B.P.net.myTurn);
  const bShots=B.P.state.shots;
  ok('P2 cannot shoot out of turn', B.P.shoot(0,0.4)===false&&B.P.state.shots===bShots);

  /* ---------- the break travels ---------- */
  A.P.shoot(Math.atan2(0,1),0.55);
  A.P.settle();
  await sleep(120);
  ok('P2 saw the shot happen', B.P.state.shots===A.P.state.shots,
     'A shots '+A.P.state.shots+' B shots '+B.P.state.shots);
  const same=(x,y)=>x.balls.every((b,i)=>Math.abs(b.x-y.balls[i].x)<0.2&&Math.abs(b.y-y.balls[i].y)<0.2&&!!b.potted===!!y.balls[i].potted);
  ok('the two tables agree on every ball', same(A.P,B.P),
     A.P.balls.filter((b,i)=>Math.abs(b.x-B.P.balls[i].x)>0.2).length+' balls apart');
  ok('the turn passed to both sides together', A.P.state.turn===B.P.state.turn&&A.P.state.turn===1,
     'A turn '+A.P.state.turn+' B turn '+B.P.state.turn);
  ok('P2 may now shoot, P1 may not', B.P.net.myTurn===true&&A.P.net.myTurn===false);
  ok('the shot was recorded on the other device too', B.P.shotLog.length>=1,
     B.P.shotLog.length+' shots recorded');
  ok('and it can be replayed there', B.P.replayLast()===true&&B.P.replay.on===true);
  B.P.replayStop();

  /* ---------- P2 answers, and the state comes home ---------- */
  const live=B.P.balls.filter(b=>!b.potted);
  const tgt=live.find(b=>b.n!==0)||live[0];
  B.P.shoot(Math.atan2(tgt.y-B.P.balls[0].y,tgt.x-B.P.balls[0].x),0.42);
  B.P.settle();
  await sleep(120);
  ok('the second shot lands on the first device too', same(A.P,B.P)&&A.P.state.shots===B.P.state.shots,
     'shots '+A.P.state.shots+'/'+B.P.state.shots);
  ok('whose turn it is agrees on both sides', A.P.state.turn===B.P.state.turn,
     'A turn '+A.P.state.turn+' B turn '+B.P.state.turn);
  ok('the groups are in step', JSON.stringify(A.P.state.players.map(p=>p.group))===JSON.stringify(B.P.state.players.map(p=>p.group)),
     JSON.stringify(A.P.state.players.map(p=>p.group)));

  /* ---------- ball in hand travels ---------- */
  const shooter=A.P.state.turn===A.P.net.seat?A:B;
  const other=shooter===A?B:A;
  shooter.P.state.ballInHand=true;
  const placed=shooter.P.placeCue({x:320,y:200});
  await sleep(60);
  ok('a placed cue ball appears on the other table',
     placed===true&&Math.abs(other.P.balls[0].x-320)<0.5&&Math.abs(other.P.balls[0].y-200)<0.5,
     'other cue at '+other.P.balls[0].x.toFixed(0)+','+other.P.balls[0].y.toFixed(0));
  ok('and the other side knows the hand is used up', other.P.state.ballInHand===false);

  /* ---------- a fresh rack on both tables ---------- */
  shooter.P.onlineRematch();
  await sleep(60);
  ok('a rematch re-racks both tables',
     shooter.P.state.shots===0&&other.P.state.shots===0&&
     shooter.P.balls.filter(b=>!b.potted).length===16&&other.P.balls.filter(b=>!b.potted).length===16,
     'balls '+shooter.P.balls.filter(b=>!b.potted).length+'/'+other.P.balls.filter(b=>!b.potted).length);

  /* ---------- the 8 decides it, for both of them ---------- */
  const winnerSide=shooter;               /* it broke, so it is P1 */
  const loserSide=other;
  const wSeat=winnerSide.P.net.seat, lSeat=loserSide.P.net.seat;
  winnerSide.P.state.open=false;
  winnerSide.P.state.players[wSeat].group='solids';
  winnerSide.P.state.players[lSeat].group='stripes';
  winnerSide.P.state.turn=wSeat;
  winnerSide.P.balls.forEach((b,i)=>{ if(i>0&&b.n!==8){ b.potted=true; b.vx=b.vy=0; } });
  const eight=winnerSide.P.balls.find(b=>b.n===8);
  eight.potted=false; eight.x=500; eight.y=44;
  const cue=winnerSide.P.balls[0]; cue.potted=false; cue.x=500; cue.y=140; cue.vx=cue.vy=0;
  winnerSide.P.state.ballInHand=false;
  loserSide.P.state.open=false;
  loserSide.P.state.players[wSeat].group='solids';
  loserSide.P.state.players[lSeat].group='stripes';
  loserSide.P.balls.forEach((b,i)=>{ if(i>0&&b.n!==8){ b.potted=true; b.vx=b.vy=0; } });
  const eightB=loserSide.P.balls.find(b=>b.n===8);
  eightB.potted=false; eightB.x=500; eightB.y=44;
  const cueB=loserSide.P.balls[0]; cueB.potted=false; cueB.x=500; cueB.y=140; cueB.vx=cueB.vy=0;
  loserSide.P.state.ballInHand=false;

  const winsBefore=loserSide.P.getSave().losses||0;
  winnerSide.P.shoot(Math.atan2(-1,0),0.34);
  winnerSide.P.settle();
  await sleep(120);
  ok('the winning shot ends the rack on both tables',
     winnerSide.P.state.phase==='over'&&loserSide.P.state.phase==='over',
     winnerSide.P.state.phase+' / '+loserSide.P.state.phase);
  ok('both sides name the same winner', winnerSide.P.state.winner===wSeat&&loserSide.P.state.winner===wSeat,
     'winner '+winnerSide.P.state.winner+' (seat '+wSeat+')');
  ok('the loser\'s device counts a loss', (loserSide.P.getSave().losses||0)===winsBefore+1,
     winsBefore+'→'+(loserSide.P.getSave().losses||0));
  ok('the server-side overlay says who won',
     new RegExp('ANN|BOB').test(loserSide.d.getElementById('resultTitle').textContent||''),
     loserSide.d.getElementById('resultTitle').textContent);

  /* ---------- leaving ---------- */
  loserSide.P.onlineLeave();
  await sleep(80);
  ok('leaving the table tells the other side', winnerSide.P.net.on===false, 'on '+winnerSide.P.net.on);
  ok('and drops it back to the lobby', winnerSide.P.net.channel==='lobby'||winnerSide.P.net.channel==='',
     winnerSide.P.net.channel);

  ok('no errors on either device', A.errors.length===0&&B.errors.length===0,
     A.errors.concat(B.errors).slice(0,2).join(' | '));
  A.w.close(); B.w.close();
  console.log(fails===0?'ALL GOOD':fails+' FAILURES');
  process.exit(fails?1:0);
})();
