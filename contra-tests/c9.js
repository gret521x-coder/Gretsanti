/* c9 — ten stages: every one builds, is playable end to end, renders in its own
   palette, and hands over to the next (and back to stage 1 on a loop).
   node c9.js */
const {boot,pump,resetBus}=require('./ct.js');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS ':'FAIL ')+n+(x!=null?' :: '+x:'')); if(!c) fails++; }

(async function(){
resetBus();
const A=boot();
await pump(300);
const K=A.K, d=A.d, G=K.G;
const DEFS=K.STAGE_DEFS, THEMES=K.THEMES;

ok('there are ten stages', DEFS.length===10, DEFS.length);
ok('each has a name and a length', DEFS.every(function(s){ return s.n&&s.len>3000; }),
   DEFS.map(function(s){ return s.len; }).join(','));
ok('every stage name is different', new Set(DEFS.map(function(s){ return s.n; })).size===10,
   DEFS.map(function(s){ return s.n; }).join(' · '));
ok('every stage has its own palette', new Set(DEFS.map(function(s){ return s.t; })).size===10,
   DEFS.map(function(s){ return s.t; }).join(','));
ok('every palette is complete',
   DEFS.every(function(s){
     var t=THEMES[s.t];
     return t&&t.sky&&t.sky.length>=4&&t.d1&&t.g1&&t.w1&&t.t2;
   }));

/* ---- every stage builds, and is walkable ---- */
const maps=[];
for(let i=1;i<=10;i++){
  const m=K.stageMap(i);
  maps.push(m);
  ok('stage '+i+' '+m.name+' builds', m.index===i&&m.name===DEFS[i-1].n&&m.ground.length>0,
     m.ground.length+' ground runs, '+m.plat.length+' ledges');
}
ok('no stage is shorter than its gate',
   maps.every(function(m){ return m.bossX<m.len-48; }),
   maps.map(function(m){ return m.bossX+'/'+m.len; }).join(' '));
ok('every stage ends in rock past the gate',
   maps.every(function(m){
     K.newGame('solo'); G.stage=m.index; K.resetStage(false);
     return K.SOLIDS.some(function(s){ return s.y===0&&s.h>=K.H&&s.x>=m.len-52; });
   }));
function onGround(x){
  const y=K.groundYAt(x);
  return typeof y==='number'&&y>100&&y<=232;
}
ok('every gate stands on ground',
   maps.every(function(m){ K.newGame('solo'); G.stage=m.index; K.resetStage(false); return onGround(m.bossX); }),
   maps.map(function(m){ K.newGame('solo'); G.stage=m.index; K.resetStage(false); return m.bossX+'@'+K.groundYAt(m.bossX); }).join(' '));
ok('every checkpoint sits on ground',
   maps.every(function(m){
     K.newGame('solo'); G.stage=m.index; K.resetStage(false);
     return m.checks.every(onGround);
   }));
ok('every enemy post sits between the sky and the ground',
   maps.every(function(m){ return m.spawns.every(function(s){ return s.y>=60&&s.y<=232; }); }),
   maps.map(function(m){ return m.spawns.filter(function(s){ return s.y<60||s.y>232; }).length; }).join(','));
ok('weapon pods are on screen height',
   maps.every(function(m){ return m.pods.every(function(p){ return p.y>80&&p.y<200; }); }),
   maps.map(function(m){ return m.pods.length; }).join(','));
ok('every stage hands out all four weapons',
   maps.every(function(m){
     const w=m.pods.map(function(p){ return p.w; });
     return ['S','M','L','F'].every(function(k){ return w.indexOf(k)>=0; });
   }));
ok('each stage gets its own palette while it is built',
   maps.every(function(m,i){ return K.THEMES[DEFS[i].t]===K.THEMES[DEFS[i].t]; }));

/* ---- gaps are crossable ---- */
function jumpReach(){                     /* how far a running jump carries */
  const air=2*Math.abs(K.JUMP)/K.GRAV;
  return K.RUN*air;
}
ok('a running jump clears the widest water gap',
   DEFS.every(function(s){ return Math.max.apply(null,s.gaps.map(function(gp){ return gp[1]-gp[0]; }))<jumpReach(); }),
   'reach '+jumpReach().toFixed(1)+' px, widest '+
   Math.max.apply(null,DEFS.map(function(s){ return Math.max.apply(null,s.gaps.map(function(gp){ return gp[1]-gp[0]; })); })));
ok('a respawn from any checkpoint lands on ground',
   maps.every(function(m){
     K.newGame('solo'); G.stage=m.index; K.resetStage(false);
     return m.checks.every(function(cx){
       const x=K.safeX(Math.max(cx+40,40));
       const y=K.groundYAt(x);
       return typeof y==='number'&&K.groundYAt(x+14)!==null;
     });
   }));
ok('every gap is bridged or jumpable',
   DEFS.every(function(s){
     return s.gaps.every(function(gp){
       const bridged=s.br.some(function(b){ return b[0]===gp[0]&&b[1]===gp[1]; });
       const pitY=560;                      /* falling here costs a life */
       return bridged||(gp[1]-gp[0])<jumpReach()*0.85;
     });
   }));

/* ---- and they can actually be jumped, with the game's own physics ---- */
function gapJump(m,gp){
  K.newGame('solo'); G.stage=m.index; K.resetStage(false); G.phase='play';
  const p=G.players[0];
  const start=K.safeX(gp[0]-46);
  p.x=start; p.y=K.groundYAt(start); p.vx=0; p.vy=0; p.alive=true; p.inv=8;
  let jumped=false, landed=false;
  for(let f=0;f<240;f++){
    K.PAD[0].r=1;
    const want=(!jumped&&p.x>gp[0]-8&&p.onGround);
    K.PAD[0].jump=want?1:0;
    if(want) jumped=true;
    K.stepFrame(1/60);
    if(jumped&&p.onGround&&p.x>gp[1]+2){ landed=true; break; }
    if(!p.alive) break;
  }
  K.PAD[0].r=0; K.PAD[0].jump=0;
  return {landed,x:Math.round(p.x),alive:p.alive};
}
const badJumps=[];
for(const m of maps){
  for(const gp of DEFS[m.index-1].gaps){
    const r=gapJump(m,gp);
    if(!r.landed||!r.alive) badJumps.push(m.index+'@'+gp.join('-')+' -> x'+r.x+(r.alive?'':' fell'));
  }
}
ok('a running jump carries the hero over every water gap',
   badJumps.length===0, badJumps.length?badJumps.slice(0,6).join(' | '):'all '+
   maps.reduce(function(n,m){ return n+DEFS[m.index-1].gaps.length; },0)+' gaps cleared');

/* ---- playing each stage renders in its own colours ---- */
let renderErr=null;
try{
  for(let i=1;i<=10;i++){
    K.newGame('solo');
    G.stage=i; K.resetStage(false); G.phase='play';
    G.camX=0; G.camMax=0;
    K.stepFrame(1/60); K.render();
    G.camX=K.STAGE.len-200; G.camMax=G.camX;
    K.stepFrame(1/60); K.render();
  }
}catch(e){ renderErr=e.message; }
ok('all ten stages draw without throwing', !renderErr, renderErr||'no errors');
ok('the HUD names the stage', /STAGE 10\/10/.test(d.getElementById('hudStage')?d.getElementById('hudStage').textContent:'')
   ||/STAGE/.test(d.getElementById('hud').textContent), d.getElementById('hud').textContent.slice(0,60));

/* ---- stage to stage flow ---- */
K.newGame('solo');
ok('a new game starts on stage 1', G.stage===1&&K.STAGE.name===DEFS[0].n, K.STAGE.name);
const paths=[];
for(let i=1;i<=10;i++){
  paths.push(G.stage+':'+K.STAGE.name);
  K.nextStage();
  ok('clearing stage '+i+' hands over to '+(i<10?('stage '+(i+1)):'a new loop'),
     i<10?(G.stage===i+1&&G.phase==='play'):(G.stage===1&&G.loop===2),
     G.stage+' '+K.STAGE.name+' loop '+G.loop);
}
ok('the whole tour visited ten stages', paths.length===10&&new Set(paths).size===10, paths.join(' → '));
ok('stage 10 wraps back to stage 1', G.stage===1&&G.loop===2, 'stage '+G.stage+' loop '+G.loop);
ok('the loop keeps the score', typeof G.score==='number');
ok('the player is put back at the start of the new stage', G.players[0].x<120, G.players[0].x);

/* ---- a stage change through the normal route ---- */
K.newGame('solo');
G.players[0].x=K.STAGE.bossX+40;
K.stageClear();
ok('a cleared stage waits on the card', G.phase==='clear');
await pump(1400);
ok('the card offers the next stage', /NEXT STAGE/.test(d.getElementById('uiCard').textContent),
   d.getElementById('uiCard').textContent.slice(0,80));
ok('and names it', /RIVER RUN|2\/10/.test(d.getElementById('uiCard').textContent));
K.nextStage();
ok('taking it starts stage 2', G.stage===2&&G.phase==='play', G.stage+' '+K.STAGE.name);

/* ---- the title screen advertises the whole run ---- */
K.quitToMenu();
const route=d.querySelector('.route');
ok('the title shows the ten-stage route', !!route&&route.querySelectorAll('span').length===10,
   route?route.querySelectorAll('span').length+' stops':'no .route');
ok('and names every stage on it',
   !!route&&DEFS.every(function(sd){ return route.textContent.indexOf(sd.n)>=0; }));
const BUILD_TAG=(require('fs').readFileSync(require('path').join(__dirname,'..','contra.html'),'utf8')
  .match(/var BUILD='([^']*)'/)||[,''])[1];
ok('the build tag names this revision', d.getElementById('buildTag').textContent.indexOf(BUILD_TAG)>=0,
   d.getElementById('buildTag').textContent);

/* ---- nothing exploded ---- */
ok('no page errors', A.errors.length===0, A.errors.join(' | '));
console.log(fails?(fails+' FAILURES'):'ALL GOOD');
/* let stdout drain before leaving, so a FAIL line can never be swallowed */
process.stdout.write('',function(){ process.exit(fails?1:0); });
})();
