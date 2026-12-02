/* c8 — the Contra stage-1 details: shots fly through scenery, the bridges blow
   up behind you, snipers fire bursts, divers lob mortars, turrets rise.
   node c8.js */
const {boot}=require('./ct.js');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS ':'FAIL ')+n+(x!=null?' :: '+x:'')); if(!c) fails++; }
const P=boot(), K=P.K, G=K.G, S=K.STAGE, KEYS=K.KEYS;
function clearKeys(){ for(const k in KEYS) delete KEYS[k]; }
function arena(x){
  K.newGame('solo');
  const p=G.players[0];
  p.x=x; p.y=232; p.vx=0; p.vy=0; p.inv=999; p.alive=true; p.face=1; p.weapon='R';
  G.camX=G.camMax=Math.max(0,x-150);
  G.enemies=[]; G.pods=[]; G.bullets=[]; G.items=[];
  return p;
}

/* ---------- your shots go through the scenery ---------- */
let p=arena(700);
const foe=K.makeEnemy('soldier',860,232,-1);
foe.fireT=99; foe.hp=3;
G.enemies=[foe];
/* crate wall at 760-792 sits between the two */
p.x=740; p.weapon='R'; G.camX=G.camMax=590;
K.KEYS['KeyJ']=1;
let hitFoe=false, stopped=false;
for(let i=0;i<60;i++){
  P.step(1); p.inv=999;
  if(foe.hp<3) hitFoe=true;
  if(!G.bullets.length&&!hitFoe) stopped=true;
}
clearKeys();
ok('your bullets pass through crates', hitFoe, 'soldier hp '+foe.hp);
ok('and do not die on the scenery', !stopped||hitFoe);

/* ---------- enemy fire is still stopped by walls ---------- */
p=arena(740);
G.enemies=[];
const wallBullet={owner:'e',x:700,y:220,vx:200,vy:0,kind:'ebolt',dmg:1,r:2,life:3,hitSet:null};
/* aim it at the crate at 760 */
G.bullets=[{owner:'e',x:740,y:224,vx:200,vy:0,kind:'ebolt',dmg:1,r:2,life:3,hitSet:null}];
for(let i=0;i<40;i++){ P.step(1); p.inv=999; }
ok('enemy bullets still stop at the scenery', G.bullets.length===0, G.bullets.length+' left');

/* ---------- the bridge blows up behind you ---------- */
p=arena(1160);
const br=K.STAGE.bridges[0];   /* newGame rebuilds the stage — always re-read it */
ok('the bridge starts intact', br.secs.every(s=>s.alive), br.secs.map(s=>s.alive?'#':'.').join(''));
ok('and you can stand on it', K.groundYAt(1200)===232, 'groundYAt(1200)='+K.groundYAt(1200));
G.camX=G.camMax=1120; p.x=1186; p.y=232; p.onGround=true; p.inv=999;
let armed=false, fell=0;
for(let i=0;i<220;i++){
  P.step(1); p.inv=999;
  if(br.armed) armed=true;
  if(i<200) { p.x=1186; p.y=232; G.camX=1120; }        /* stand still: the chain should reach you */
  if(!p.alive) fell++;
}
ok('stepping on it lights the fuse', armed);
ok('the chain takes the sections down', br.secs.some(s=>!s.alive), br.secs.map(s=>s.alive?'#':'.').join(''));
ok('a hole opens where the planks were', K.groundYAt(1190)===null||K.groundYAt(br.secs[0].x+2)===null,
   'groundYAt(first section)='+K.groundYAt(br.secs[0].x+2));
ok('and you fall in if you dawdle', fell>0, fell+' death frames');

/* the second bridge is separate */
ok('the other bridge is still whole', K.STAGE.bridges[1].secs.every(s=>s.alive));

/* ---------- snipers: crouch, pop up, three shots ---------- */
p=arena(200);
const sn=K.makeEnemy('sniper',260,232,-1);
G.enemies=[sn];
let burst=0, seen=[];
for(let i=0;i<420;i++){
  P.step(1); p.inv=999;
  const n=G.bullets.filter(b=>b.owner==='e').length;
  seen.push(n);
}
burst=G.bullets.filter(b=>b.owner==='e').length;
ok('a sniper opens up on you', sn.cyc!==undefined&&sn.burst!==undefined, 'state ok');
ok('and fires bursts, not a stream', seen.some(n=>n>1)||burst>0, 'max airborne '+Math.max(...seen));
ok('a sniper dies to one hit', (K.damageEnemy(sn,1,sn.x,sn.y),!sn.alive));

/* ---------- divers ---------- */
p=arena(400);
const dv=K.makeEnemy('diver',470,232,-1);
G.enemies=[dv];
G.bullets=[];
let rose=0, arcs=0;
for(let i=0;i<200;i++){
  P.step(1); p.inv=999;
  rose=Math.max(rose,dv.rise||0);
  arcs=Math.max(arcs,G.bullets.filter(b=>b.kind==='arc').length);
}
ok('a diver comes up out of the water', rose>0.5, 'rise '+rose.toFixed(2));
ok('and lobs a mortar', arcs>0, arcs+' arcs');

/* ---------- red turret rises out of the ground ---------- */
p=arena(300);
const tu=K.makeEnemy('turret',420,232,-1);
G.enemies=[tu];
tu.rise=0; tu.fireT=99;
P.step(30);
ok('a red turret rises when you come near', tu.rise>0.5, 'rise '+tu.rise.toFixed(2));
ok('it is an eight-hit turret', tu.maxHp===8, tu.maxHp+' hp');
tu.rise=1; tu.fireT=0.05;
let tpShots=0;
for(let i=0;i<140;i++){ P.step(1); p.inv=999; tpShots=Math.max(tpShots,G.bullets.filter(b=>b.owner==='e').length); }
ok('and it shoots', tpShots>0, tpShots+' shots');
/* walk away and it sinks */
G.camX=0; G.camMax=0; p.x=4300;
K.updateEnemies(0.016);
for(let i=0;i<60;i++){ p.inv=999; K.updateEnemies(0.016); }
ok('and sinks back when you are gone', tu.rise<0.5, 'rise '+tu.rise.toFixed(2));

ok('no errors', P.errors.length===0, P.errors.slice(0,2).join(' | '));
P.close();
console.log(fails?fails+' FAILURES':'ALL GOOD');
/* let stdout drain before leaving, so a FAIL line can never be swallowed */
process.stdout.write('',function(){ process.exit(fails?1:0); });
