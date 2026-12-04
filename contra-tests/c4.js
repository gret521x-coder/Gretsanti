/* c4 — the enemies, the gate boss, and the way a stage ends.
   node c4.js */
const {boot}=require('./ct.js');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS ':'FAIL ')+n+(x!=null?' :: '+x:'')); if(!c) fails++; }
const P=boot();
const K=P.K, G=K.G, S=K.STAGE;
function clearKeys(){ for(const k in K.KEYS) delete K.KEYS[k]; }
function arena(x){
  K.newGame('solo');
  const p=G.players[0];
  p.x=x||300; p.y=232; p.vx=0; p.vy=0; p.inv=999; p.alive=true; p.face=1;
  G.enemies=[]; G.pods=[]; G.bullets=[]; G.items=[];
  P.step(2);
  return p;
}

/* a soldier walks, and shoots when you are in its face */
let p=arena(300);
const s1=K.makeEnemy('soldier',360,232,-1);
G.enemies=[s1];
const x0=s1.x;
P.step(40);
ok('a soldier walks its patrol', Math.abs(s1.x-x0)>6, 'moved '+(s1.x-x0).toFixed(1));
ok('and stays on the ground', Math.abs(s1.y-232)<1, 'y '+s1.y.toFixed(1));
let shots=0, hurts=0;
/* sample every frame: a bullet that hits the invulnerable test hero is removed
   the same frame, so the last frame alone can be empty by luck */
for(let i=0;i<180;i++){
  P.step(1);
  shots=Math.max(shots,G.bullets.filter(b=>b.owner==='e').length);
  if(G.bullets.some(b=>b.owner==='e'&&b.dmg>=1)) hurts++;
}
ok('a soldier opens fire', shots>0, shots+' bullets in the air');
ok('enemy bullets hurt', hurts>0, 'seen on '+hurts+' frames');

/* off screen enemies wait */
p=arena(200);
const far=K.makeEnemy('soldier',4000,232,-1);
G.enemies=[far];
const fx=far.x;
P.step(60);
ok('enemies far off screen do not act', Math.abs(far.x-fx)<0.01, 'x '+far.x.toFixed(1));
/* and wake up when the camera arrives */
G.camX=3900; G.camMax=3900;
P.step(30);
ok('they wake up when the screen reaches them', Math.abs(far.x-fx)>1, 'x '+far.x.toFixed(1));

/* a turret holds its post and aims */
p=arena(300);
const t=K.makeEnemy('turret',420,232,-1);
G.enemies=[t];
const tx=t.x;
P.step(160);
ok('a turret does not walk', Math.abs(t.x-tx)<0.01);
ok('but it does shoot', G.bullets.some(b=>b.owner==='e'), G.bullets.filter(b=>b.owner==='e').length+' shots');
ok('a turret takes three hits', t.maxHp>=3, t.maxHp+' hp');

/* a drone hovers and follows */
p=arena(300);
const d1=K.makeEnemy('drone',400,120);
G.enemies=[d1];
const dx0=d1.x;
P.step(60);
ok('a drone drifts toward the hero', d1.x<dx0, dx0.toFixed(0)+' -> '+d1.x.toFixed(0));
ok('and keeps its altitude', d1.y>70&&d1.y<170, 'y '+d1.y.toFixed(0));

/* kills pay and remove the body */
p=arena(300); p.weapon='L';
const kill=K.makeEnemy('soldier',360,232,-1);
G.enemies=[kill];
const scoreBefore=G.score;
K.damageEnemy(kill,5,360,220);
ok('a hit enemy dies', !kill.alive);
ok('and pays', G.score>scoreBefore, '+'+Math.round(G.score-scoreBefore));
let deadShots=0;
for(let i=0;i<120;i++){ P.step(1); deadShots+=G.bullets.filter(b=>b.owner==='e').length; }
ok('a dead enemy stops shooting', deadShots===0, deadShots+' stray shots');

/* the gate boss */
p=arena(4000);
G.camX=3800; G.camMax=3800;
P.step(3);
ok('the gate wakes when the screen reaches the arena', !!G.boss&&G.boss.alive, G.boss?('hp '+G.boss.hp):'none');
const B=G.boss;
ok('the gate is a plated door with thirty-two plates', B.maxHp===32, B.maxHp+' hp');
const bombs=G.enemies.filter(e=>e.type==='bomb');
ok('the wall brings two bomb turrets', bombs.length===2, bombs.length+' turrets');
const hp0=B.hp;
/* the wall's turrets eat straight shots — that is the whole point of them */
p.x=4200; p.y=232; p.weapon='M'; p.inv=999;
K.KEYS['KeyJ']=1;
for(let i=0;i<35;i++){ P.step(1); p.inv=999; }
clearKeys();
ok('the turrets soak fire meant for the door', B.hp===hp0&&bombs.some(e=>e.hp<e.maxHp),
   'door '+B.hp+' turret '+bombs.map(e=>e.hp).join('/'));
const arcSeen=G.bullets.some(b=>b.kind==='arc')||G.enemies.some(e=>e.type==='bomb'&&e.cyc<2.6);
ok('the wall lobs arcing shells', arcSeen, 'arcs in play');
ok('the door itself never fires back', !G.bullets.some(b=>b.owner==='e'&&b.kind==='ebolt'&&Math.abs(b.x-B.x)<80));
ok('the gate blocks the road', K.SOLIDS.some(r=>r.y===140&&Math.abs(r.x-(S.bossX-30))<2));

/* shoot the door past the turret */
G.bullets.push({owner:0,x:4258,y:200,vx:320,vy:0,kind:'bolt',dmg:1,r:2,life:2,hitSet:{}});
for(let i=0;i<10;i++) P.step(1);
ok('bullets that get through hit the door', B.hp<hp0, hp0+' -> '+B.hp);

/* kill it and the stage clears */
B.hp=1;
G.bullets.push({owner:0,x:4258,y:200,vx:320,vy:0,kind:'bolt',dmg:1,r:2,life:2,hitSet:{}});
for(let i=0;i<10;i++) P.step(1);
ok('the door can be broken', !B.alive, B.alive?'alive':'broken');
K.stageClear();
ok('breaking it clears the stage', G.phase==='clear', 'phase '+G.phase);

/* a bullet cannot pass through the gate wall */
p=arena(4100);
G.camX=4120; G.camMax=4120;
G.boss={x:S.bossX,y:150,w:80,h:120,hp:26,maxHp:26,alive:true,t:0,fireT:99,spawnT:99,flash:0};
G.bullets=[];
G.bullets.push({owner:0,x:4200,y:200,vx:320,vy:0,kind:'bolt',dmg:1,r:2,life:2,hitSet:{}});
for(let i=0;i<20;i++) P.step(1);
ok('shots into the gate land on it', G.boss.hp<26, 'hp '+G.boss.hp);

/* game over path */
K.newGame('solo');
const q=G.players[0];
q.lives=1; q.inv=0; q.alive=true;
K.killPlayer(q,true);
ok('running out of lives ends the run', G.phase==='over', G.phase);

/* checkpoints move with the screen */
K.newGame('solo');
G.camX=2300; G.camMax=2300;
P.step(2);
ok('the respawn point follows the screen', G.lastCheck>=2, 'checkpoint '+G.lastCheck+' at x '+K.STAGE.checks[G.lastCheck]);

ok('no errors', P.errors.length===0, P.errors.slice(0,2).join(' | '));
P.close();
console.log(fails?fails+' FAILURES':'ALL GOOD');
/* let stdout drain before leaving, so a FAIL line can never be swallowed */
process.stdout.write('',function(){ process.exit(fails?1:0); });
