/* c6 — a full run, twice over: an autopilot that must reach and break the gate,
   and a random-key fuzz that must never throw. Also samples how hard the stage is.
   node c6.js */
const {boot,pump}=require('./ct.js');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS ':'FAIL ')+n+(x!=null?' :: '+x:'')); if(!c) fails++; }
const P=boot(), K=P.K, G=K.G, S=K.STAGE;
const KEYS=K.KEYS;

const MOVE={l:'ArrowLeft',r:'ArrowRight',u:'ArrowUp',d:'ArrowDown',jump:'KeyK'};
function apply(inp){
  for(const k in KEYS) delete KEYS[k];
  for(const k of ['l','r','u','d','jump']) if(inp[k]) KEYS[MOVE[k]]=1;
  if(inp.fire) KEYS.KeyJ=1;
}
function scan(seen){
  const all=[].concat(G.players,G.enemies,G.bullets,G.items,G.pods,G.boss?[G.boss]:[]);
  all.forEach((o,i)=>{
    for(const k of ['x','y','vx','vy']) if(o[k]!==undefined&&!isFinite(o[k])) seen.push('#'+i+'.'+k);
  });
  if(!isFinite(G.camX)) seen.push('camX');
  if(!isFinite(G.score)) seen.push('score');
  if(G.players.some(p=>!isFinite(p.aim.x)||!isFinite(p.aim.y))) seen.push('aim');
}

/* one hero, a plan: run right, hop pits and crates, shoot the gate */
function autopilot(){
  const p=G.players[0], out={fire:1,r:1};
  if(!p.alive) return {fire:0};
  const look=p.x+18;
  const pit=K.groundYAt(look)===null&&K.groundYAt(p.x+8)===null;
  const wall=K.SOLIDS.some(r=>p.x+9>r.x-3&&p.x+9<r.x+r.w&&r.y<p.y-1&&r.y+r.h>p.y-24);
  const boxUp=K.SOLIDS.some(r=>Math.abs(r.x+p.x*0)>=0&&p.x+22>r.x&&p.x+22<r.x+r.w&&r.y<p.y-18&&r.y+r.h>p.y-46);
  let threat=null;
  for(const b of G.bullets){
    if(b.owner!=='e') continue;
    const dx=b.x-p.x, dy=b.y-p.y;
    if(Math.abs(dx)<44&&Math.abs(dy)<22&&b.vx*dx<0) threat={b,dx,dy};
  }
  if(p.onGround&&(pit||wall)) out.jump=1;
  if(p.onGround&&boxUp&&!pit) out.jump=1;
  if(threat){
    if(p.onGround) out.jump=1;
    if(threat.dy>4&&!p.onGround) out.d=1;      /* drop under a high shot */
    if(threat.dy<-6&&!p.onGround) out.u=1;
  }
  return out;
}

let seed=20260101;
function rnd(){ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; }
function fuzz(){ const r=rnd(); return {l:r<0.15,r:r<0.8&&r>0.45,u:r>0.86&&r<0.9,
  d:r>0.9&&r<0.93,fire:rnd()<0.7,jump:rnd()<0.1}; }

async function run(opts){
  const o=opts||{};
  K.newGame('solo');
  const p=G.players[0];
  let deaths=0, wasDead=false, maxX=p.x, frames=0, bossSeen=false, bossDeadAt=0;
  const seen=[];
  for(let f=0;f<(o.frames||6000);f++){
    if(o.god){ p.inv=999; p.invUsed=1; }
    apply(o.fuzz?fuzz():autopilot());
    P.step(1);
    frames++;
    if(o.god&&p.lives<9) p.lives=9;
    if(!p.alive&&!wasDead){ deaths++; wasDead=true; }
    if(p.alive) wasDead=false;
    maxX=Math.max(maxX,p.x);
    if(G.boss) bossSeen=true;
    if(G.boss&&!G.boss.alive&&!bossDeadAt) bossDeadAt=frames;
    if(f%29===0) scan(seen);
    if(f%12===0) await pump(2);        /* let the page's own timers fire */
    if(G.phase==='clear') break;
  }
  /* the gate falls on a 1.3 s timer — give it that */
  if(bossDeadAt&&G.phase!=='clear'){ for(let i=0;i<30&&G.phase!=='clear';i++) await pump(120); }
  return {p,deaths,frames,maxX,seen,phase:G.phase,score:G.score,bossSeen,bossDeadAt};
}

(async function(){
/* 1. honest runs — the world is random, so take three and judge the best.
      A blind autopilot is a weak player: if IT can reach the gate, a person can. */
const runs=[];
for(let i=0;i<3;i++) runs.push(await run({frames:4200}));
const fair=runs.reduce((a,b)=>b.maxX>a.maxX?b:a);
const deaths=runs.reduce((a,r)=>a+r.deaths,0);
ok('an honest run reaches the gate', fair.maxX>4150||fair.phase==='clear',
   'best x '+fair.maxX.toFixed(0)+' of '+S.len+' ('+fair.phase+')');
ok('the three runs never blow up', runs.every(r=>r.seen.length===0), fair.seen.slice(0,3).join(' '));
ok('deaths stay in single figures over three runs', deaths<10, deaths+' deaths');

/* 2. a cheat run — the whole world has to survive to the gate and back */
const god=await run({god:true,frames:6000});
ok('the gate appears at the arena', god.bossSeen);
ok('the gate can be broken', !!god.bossDeadAt, 'frame '+(god.bossDeadAt||'-'));
ok('breaking it clears the stage', god.phase==='clear', god.phase);
ok('no enemy leaks past the stage end', G.enemies.every(e=>e.x<S.len+90), G.enemies.length+' enemies');
ok('the camera stops at the last screen', G.camX<=S.len-K.W+1, 'cam '+G.camX.toFixed(0));
ok('the score is carried through', god.score>0, Math.round(god.score));
ok('no NaN under full load', god.seen.length===0, god.seen.slice(0,3).join(' '));

/* 3. fuzz — three thousand frames of nonsense */
const fz=await run({fuzz:true,frames:3000});
ok('random keys never throw', P.errors.length===0, P.errors.slice(0,2).join(' | '));
ok('random keys never produce NaN', fz.seen.length===0, fz.seen.slice(0,3).join(' '));
ok('the phase is still a legal one', ['play','over','clear','pause'].includes(G.phase), G.phase);
ok('bullets are capped', G.bullets.length<400, G.bullets.length+' bullets');
ok('effects are capped', G.fx.length<=90, G.fx.length+' effects');
ok('enemies are capped', G.enemies.length<80, G.enemies.length+' enemies');

let drew=true;
try{ P.render(); }catch(e){ drew=false; console.log('  render threw: '+e.message); }
ok('the frame still renders', drew);
ok('no page errors at all', P.errors.length===0, P.errors.slice(0,2).join(' | '));

console.log('  honest runs: '+runs.map(r=>r.deaths+' deaths @ x'+r.maxX.toFixed(0)).join(' | '));
P.close();
console.log(fails?fails+' FAILURES':'ALL GOOD');
/* let stdout drain before leaving, so a FAIL line can never be swallowed */
process.stdout.write('',function(){ process.exit(fails?1:0); });
})();
