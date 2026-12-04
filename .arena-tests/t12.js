/* t12 — the stick is always on the cloth, and the tip can be put anywhere on the ball.
   Part 1 drives the game logic (default aim each turn, english physics, pad state).
   Part 2 renders on a real canvas and samples pixels, because "I must see the cue
   stick" is a picture, not a state flag.
   Run: node t12.js */
const fs=require('fs');
const {boot}=require('./pool.js');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:'')); if(!c) fails++; }

/* ================= part 1: logic ================= */
{
  const {w,d,P,errors,close}=boot();
  P.setAutoCpu(false);
  const ctx=d.getElementById('table').getContext('2d');
  let arcs=0, moves=0;
  ctx.arc=(...a)=>{ arcs++; return ctx; };
  ctx.moveTo=(...a)=>{ moves++; return ctx; };

  P.newMatch('pvp'); P.showView('game');
  ok('a fresh turn already has an aim point', !!P.aimPoint,
     P.aimPoint?Math.round(P.aimPoint.x)+','+Math.round(P.aimPoint.y):'none');
  arcs=0; moves=0; P.render();
  ok('the cue stick and guide are drawn before anything is touched', arcs>=2&&moves>=2,
     arcs+' arcs, '+moves+' line starts');

  /* the hand-off turn keeps the stick up */
  P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; b.vx=b.vy=0; } });
  P.balls[0].x=300; P.balls[0].y=250;
  const one=P.balls.find(b=>b.n===1); one.potted=false; one.x=520; one.y=250;
  P.state.ballInHand=false;
  P.shoot(Math.atan2(0,220),0.32); P.settle();
  ok('the next turn opens with a stick too', !!P.aimPoint, P.aimPoint?'set':'none');

  P.newMatch('cpu'); P.showView('game');
  P.state.turn=1; P.state.phase='aim';
  arcs=0; P.render();
  ok('even the bot\'s turn shows the cue stick', arcs>=3, arcs+' arcs');

  /* pad */
  P.setSpin(0.6,0.5);
  ok('the pad names the strike point', P.spin.name==='TOP RIGHT', P.spin.name);
  ok('the dot moves on the pad',
     /%/.test(d.getElementById('spinDot').style.left)&&/%/.test(d.getElementById('spinDot').style.top),
     d.getElementById('spinDot').style.left+' / '+d.getElementById('spinDot').style.top);
  ok('the label under the pad follows it',
     (d.getElementById('spinTxt').textContent||'')==='TOP RIGHT',
     d.getElementById('spinTxt').textContent);
  P.setSpin(-0.5,-0.4);
  ok('bottom english is named too', /BOTTOM/.test(P.spin.name), P.spin.name);
  P.setSpin(5,5);
  const mag=Math.hypot(P.spin.x,P.spin.y);
  ok('the dot cannot leave the ball', mag<=0.79, 'radius '+mag.toFixed(2)+' name '+P.spin.name);
  P.resetSpin();
  ok('centre can be put back', P.spin.name==='CENTER', P.spin.name);

  /* english physics: same shot three ways */
  function cueEnd(spinXY){
    P.newMatch('pvp');
    P.balls.forEach((b,i)=>{ if(i>0){ b.potted=true; b.vx=b.vy=0; } });
    P.balls[0].x=300; P.balls[0].y=250;
    const tgt=P.balls.find(b=>b.n===1); tgt.potted=false; tgt.x=520; tgt.y=250;
    P.state.ballInHand=false;
    P.setSpin(spinXY[0],spinXY[1]);
    P.shoot(0,0.36); P.settle();
    return {x:P.balls[0].x, y:P.balls[0].y, potted:P.balls[0].potted};
  }
  const centre=cueEnd([0,0]);
  const follow=cueEnd([0,0.75]);
  const draw=cueEnd([0,-0.75]);
  const side=cueEnd([0.75,0]);
  ok('follow runs the cue ball further than centre', follow.x>centre.x+3,
     'centre '+centre.x.toFixed(0)+' vs follow '+follow.x.toFixed(0));
  ok('draw pulls the cue ball back', draw.x<centre.x-3,
     'centre '+centre.x.toFixed(0)+' vs draw '+draw.x.toFixed(0));
  ok('side english kicks the cue ball off the line', Math.abs(side.y-centre.y)>3,
     'centre y '+centre.y.toFixed(0)+' vs side y '+side.y.toFixed(0));
  ok('english never breaks the table', [centre,follow,draw,side].every(r=>isFinite(r.x)&&isFinite(r.y)),
     [centre,follow,draw,side].map(r=>r.x.toFixed(0)+','+r.y.toFixed(0)).join(' | '));

  P.newMatch('pvp');
  ok('a new rack puts the tip back in the middle', P.spin.name==='CENTER', P.spin.name);
  ok('no errors in the logic pass', errors.length===0, errors.slice(0,2).join(' | '));
  close();
}

/* ================= part 2: pixels ================= */
{
  const {createCanvas}=require('@napi-rs/canvas');
  const {JSDOM,VirtualConsole}=require('jsdom');
  const HTML=fs.readFileSync('/home/user/Gretsanti/8-ballers.html','utf8');
  const W=1000, H=Math.round(1000*568/1068);
  const main=createCanvas(W,H);
  const mctx=main.getContext('2d');
  const vc=new VirtualConsole(); const errs=[];
  vc.on('jsdomError',e=>errs.push(e.message.split('\n')[0]));
  const dom=new JSDOM(HTML,{url:'http://localhost/8-ballers.html',runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,
    beforeParse(w){
      w.HTMLCanvasElement.prototype.getContext=()=>mctx;
      w.AudioContext=function(){return new Proxy({currentTime:0,destination:{}},{get(t,p){return p in t?t[p]:(...a)=>({connect(){},start(){},stop(){},gain:{value:0},frequency:{value:0}});},set(t,p,v){t[p]=v;return true;}});};
      w.requestAnimationFrame=()=>0;
      const realCreate=w.document.createElement.bind(w.document);
      w.document.createElement=tag=>String(tag).toLowerCase()==='canvas'?createCanvas(2,2):realCreate(tag);
    }});
  const w=dom.window, d=dom.window.document, P=w.Pool8;
  P.setAutoCpu(false);
  P.newMatch('pvp'); P.showView('game');
  const cv=d.getElementById('table');
  cv.width=W; cv.height=H;
  cv.getBoundingClientRect=()=>({left:0,top:0,width:W,height:H,right:W,bottom:H,x:0,y:0});
  const SC=Math.min(W/(P.WORLD.w+2*P.INSET),H/(P.WORLD.h+2*P.INSET));
  const TX=P.INSET*SC, TY=P.INSET*SC;
  const at=(x,y)=>mctx.getImageData(Math.round(x*SC+TX),Math.round(y*SC+TY),1,1).data;
  const sum=c=>c[0]+c[1]+c[2];

  P.render();                                  /* nothing touched yet */
  const cueBall=at(250,250);
  ok('the cue ball is on the table at the start of the turn',
     cueBall[3]===255&&cueBall[0]>200&&cueBall[1]>200&&cueBall[2]>195,
     'rgb '+cueBall[0]+','+cueBall[1]+','+cueBall[2]);
  /* the butt runs back from the ball, so look along that line for wood */
  let wood=0, sample='';
  for(let x=60;x<230;x+=4){
    for(const dy of [-3,-2,-1,0,1,2,3]){
      const c=at(x,250+dy);
      if(c[0]>70&&c[0]>c[2]+25){ wood++; sample='rgb '+c[0]+','+c[1]+','+c[2]+' at '+x; break; }
    }
  }
  ok('the cue stick is visible before the first tap', wood>8, wood+' wood samples, e.g. '+sample);

  /* the strike dot shows up on the ball once the tip is off centre */
  P.setSpin(-0.7,-0.6);
  P.render();
  const dotLeft=at(250-0.7*11.5*0.62,250+0.6*11.5*0.62);
  ok('the strike point is painted on the cue ball',
     dotLeft[0]>150&&dotLeft[1]<140&&dotLeft[2]<140,
     'rgb '+dotLeft[0]+','+dotLeft[1]+','+dotLeft[2]);
  P.resetSpin(); P.render();
  const dotMid=at(250,250);
  ok('dead centre keeps the ball clean', sum(dotMid)>650&&dotMid[0]-dotMid[1]<20,
     'rgb '+dotMid[0]+','+dotMid[1]+','+dotMid[2]);

  fs.writeFileSync('/tmp/pool-spin.png', main.toBuffer('image/png'));
  ok('no errors in the pixel pass', errs.length===0, errs.slice(0,2).join(' | '));
  dom.window.close();
}

console.log(fails===0?'ALL GOOD':fails+' FAILURES');
process.exit(fails?1:0);
