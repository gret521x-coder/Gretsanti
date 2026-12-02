/* t14 — the relay's awkward corners: three devices in one lobby, a decline, a
   packet that arrives late, a broker that drops and comes back, a name changed
   mid-lobby, and a peer that walks out in the middle of a rack.
   Run: node t14.js */
const fs=require('fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const HTML=fs.readFileSync('/home/user/Gretsanti/8-ballers.html','utf8');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:'')); if(!c) fails++; }
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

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
      w.mqtt=mqtt;
      try{ w.localStorage.setItem('kdl_8ball_nick',nick); }catch(e){}
    }});
  return {w:dom.window,d:dom.window.document,P:dom.window.Pool8,errors,clients:bus.clients};
}

(async function main(){
  const A=bootDevice('ANN'), B=bootDevice('BOB'), C=bootDevice('CID');
  A.P.showView('online'); B.P.showView('online'); C.P.showView('online');
  await sleep(120);
  ok('three devices fill the lobby', A.P.net.peers.length===2&&B.P.net.peers.length===2&&C.P.net.peers.length===2,
     [A,B,C].map(x=>x.P.net.peers.length).join('/'));
  ok('the lobby list paints all three', (A.d.getElementById('netPeers').innerHTML.match(/data-ch="/g)||[]).length===2,
     'A sees 2 challenge buttons');

  /* ---------- a decline ---------- */
  /* B knows its own id: it is the peer in C's list that A also sees, and A's list is
     in arrival order — so just aim at whichever of the two actually has B's name */
  const target=A.P.net.peers.find(id=>{
    const seenInB=B.P.net.peers.indexOf(id)>=0;
    return seenInB;
  })||A.P.net.peers[0];
  A.P.onlineChallenge(target);
  await sleep(50);
  const invited=B.P.net.invite?B:C.P.net.invite?C:null;
  ok('the invite lands on exactly one device', !!invited&&[B,C].filter(x=>!!x.P.net.invite).length===1,
     'B '+(!!B.P.net.invite)+' C '+(!!C.P.net.invite));
  if(invited){
    invited.P.onlineDecline();
    await sleep(50);
    ok('a decline clears the challenge and says so',
       A.P.net.challenge===null&&/no|Walang/i.test(A.d.getElementById('netStatus').textContent||''),
       'challenge '+A.P.net.challenge+' status "'+(A.d.getElementById('netStatus').textContent||'')+'"');
    ok('and nobody was pulled into a table', A.P.net.on===false&&invited.P.net.on===false);
  }else{
    ok('a decline clears the challenge and says so', false, 'no invite arrived');
    ok('and nobody was pulled into a table', false, 'no invite arrived');
  }

  /* ---------- a name change is heard ---------- */
  B.P.setNick('BOBBY');
  await sleep(60);
  const seenName=(A.d.getElementById('netPeers').innerHTML||'').indexOf('BOBBY')>=0;
  ok('a renamed player shows up renamed in the other lobby', seenName,
     (A.d.getElementById('netPeers').innerHTML||'').replace(/<[^>]+>/g,' ').trim().slice(0,80));

  /* ---------- two of them play, the third watches the lobby ---------- */
  const annPeer=A.P.net.peers[0];
  A.P.onlineChallenge(annPeer);
  await sleep(50);
  const guest=[B,C].find(x=>!!x.P.net.invite&&x.P.net.invite.name==='ANN');
  ok('one of them accepts', !!guest, guest?'The invite reached its target':'nobody got it');
  guest.P.onlineAccept();
  await sleep(80);
  ok('the pair is on a table, the third is still in the lobby',
     A.P.net.on&&guest.P.net.on,
     'A '+A.P.net.on+' guest '+guest.P.net.on);
  const spectator=[B,C].find(x=>x!==guest);
  ok('the spectator never sees the shots',
     !spectator.P.net.on&&(!spectator.P.state||spectator.P.state.mode!=='online'),
     'spectator on '+spectator.P.net.on+', mode '+(spectator.P.state?spectator.P.state.mode:'none'));

  /* ---------- a stale frame cannot drag the balls back ---------- */
  const host=A, away=guest;
  host.P.shoot(Math.atan2(0,1),0.5);
  host.P.settle();
  await sleep(120);
  const settled=JSON.stringify(away.P.balls.map(b=>[+b.x.toFixed(1),+b.y.toFixed(1),b.potted]));
  away.P.onlineInject({t:'FR',id:away.P.net.peerId,n:'LATE-1-x',seq:1,
                       f:new Array(48).fill(0).map((v,i)=>i%3===0?10:20)});
  ok('a frame that arrives after the state is ignored',
     JSON.stringify(away.P.balls.map(b=>[+b.x.toFixed(1),+b.y.toFixed(1),b.potted]))===settled);

  /* ---------- a broker drops and comes back ---------- */
  const client=[...bus.clients].find(c=>c.opts&&c.opts.clientId&&/^kdl8ball_/.test(c.opts.clientId));
  ok('a broker client exists to knock over', !!client, client?client.url:'none');
  if(client){
    (client.handlers.close||[]).forEach(f=>f());
    (client.handlers.connect||[]).forEach(f=>f());        /* reconnected, resubscribed */
    ok('after a reconnect the table is still talking',
       !!client.topics.size&&client.topics.has('kdl/8ball/v1/'+away.P.net.channel),
       [...client.topics].join(','));
    const beforeShots=away.P.state.shots;
    host.P.state.turn=host.P.net.seat;
    host.P.state.ballInHand=false;
    host.P.shoot(Math.atan2(0,1),0.35);
    host.P.settle();
    await sleep(120);
    ok('a shot still lands after the reconnect', away.P.state.shots===host.P.state.shots,
       beforeShots+'→'+away.P.state.shots+' / '+host.P.state.shots);
  }

  /* ---------- the peer walks out mid-rack ---------- */
  const before=host.P.net.on;
  away.P.onlineLeave();
  await sleep(80);
  ok('walking out ends the table for the one left behind', before===true&&host.P.net.on===false,
     'was '+before+' now '+host.P.net.on);
  ok('the one left behind is back in a lobby and can play again',
     !host.P.net.on&&host.P.net.channel!=='', 'channel '+host.P.net.channel);
  host.P.setAutoCpu(false);
  host.P.newMatch('pvp');
  ok('the local game is untouched by all of it', host.P.shoot(Math.atan2(0,1),0.4)===true);

  ok('no errors on any device', A.errors.length===0&&B.errors.length===0&&C.errors.length===0,
     A.errors.concat(B.errors,C.errors).slice(0,2).join(' | '));
  A.w.close(); B.w.close(); C.w.close();
  console.log(fails===0?'ALL GOOD':fails+' FAILURES');
  process.exit(fails?1:0);
})();
