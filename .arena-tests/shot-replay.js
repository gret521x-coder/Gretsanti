/* Renders the replay the way a browser would: real canvas, real table cache, and
   the last shot played back mid-frame. Writes /tmp/pool-replay.png */
const fs=require('fs');
const {createCanvas}=require('@napi-rs/canvas');
const {JSDOM,VirtualConsole}=require('jsdom');
const ROOT='/home/user/Gretsanti';
const HTML=fs.readFileSync(ROOT+'/8-ballers.html','utf8');

const W=1000, H=Math.round(1000*568/1068);
const main=createCanvas(W,H);
const mctx=main.getContext('2d');
const vc=new VirtualConsole();
vc.on('jsdomError',e=>console.log('ERR',e.message.split('\n')[0]));

const dom=new JSDOM(HTML,{url:'http://localhost/8-ballers.html',runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,
  beforeParse(w){
    w.HTMLCanvasElement.prototype.getContext=()=>mctx;
    w.AudioContext=function(){return new Proxy({currentTime:0,destination:{}},{get(t,p){return p in t?t[p]:(...a)=>({connect(){},start(){},stop(){},gain:{value:0},frequency:{value:0}});},set(t,p,v){t[p]=v;return true;}});};
    w.requestAnimationFrame=()=>0;
    const realCreate=w.document.createElement.bind(w.document);
    w.document.createElement=tag=>String(tag).toLowerCase()==='canvas'?createCanvas(2,2):realCreate(tag);
  }});
const w=dom.window, d=w.document, P=w.Pool8;
P.setAutoCpu(false);
P.newMatch('pvp');
P.showView('game');
const cvEl=d.getElementById('table');
cvEl.width=W; cvEl.height=H;
cvEl.getBoundingClientRect=()=>({left:0,top:0,width:W,height:H,right:W,bottom:H,x:0,y:0});

/* a nice cut: the 3 ball into the top-left pocket, everything else racked away */
P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; b.vx=b.vy=0; } });
const three=P.balls.find(b=>b.n===3);
three.potted=false; three.x=500; three.y=46;
const cue=P.balls[0]; cue.potted=false; cue.x=500; cue.y=150;
P.state.ballInHand=false;
P.shoot(Math.atan2(-1,0),0.40);
P.settle();

P.replayLast();
const total=(P.replay.entry?P.replay.entry.frames.length:1);
console.log('replay:', P.replay.label, '| frames', total, '| potted', JSON.stringify(P.replay.entry&&P.replay.entry.potted));
/* park it on the frame where the 3 goes down */
let stopAt=Math.max(1,Math.floor(total*0.55));
for(let i=0;i<stopAt;i++) P.stepFrame(1/60);
console.log('at frame', Math.round(P.replay.t*60), 'of', total, '| on', P.replay.on);
P.render();
fs.writeFileSync('/tmp/pool-replay.png', main.toBuffer('image/png'));
console.log('wrote /tmp/pool-replay.png');

/* and the hot-seat hand-off, straight after a turn change */
P.replayStop();
P.newMatch('pvp');
P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; b.vx=b.vy=0; } });
P.balls[0].x=300; P.balls[0].y=250;
const one=P.balls.find(b=>b.n===1);
one.potted=false; one.x=520; one.y=250;
P.state.ballInHand=false;
P.shoot(Math.atan2(0,220),0.32);
P.settle();
P.stepFrame(1/60);
console.log('hand-off:', JSON.stringify(P.handoff), '| turn', P.state.turn);
P.render();
fs.writeFileSync('/tmp/pool-handoff.png', main.toBuffer('image/png'));
console.log('wrote /tmp/pool-handoff.png');

/* the stick and the strike point, every turn */
P.newMatch('pvp');
P.setSpin(0.55,0.62);          /* top right: a touch of follow and right english */
P.defaultAim();
P.render();
fs.writeFileSync('/tmp/pool-spin.png', main.toBuffer('image/png'));
console.log('spin', JSON.stringify(P.spin), '| aim', JSON.stringify(P.aimPoint));
console.log('wrote /tmp/pool-spin.png');
dom.window.close();
