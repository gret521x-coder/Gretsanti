/* c3 — the four weapons, what their bullets do, and the pods that carry them.
   node c3.js */
const {boot}=require('./ct.js');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS ':'FAIL ')+n+(x!=null?' :: '+x:'')); if(!c) fails++; }
const P=boot();
const K=P.K, G=K.G, KEYS=K.KEYS, WEP=K.WEP;
function clearKeys(){ for(const k in KEYS) delete KEYS[k]; }
function stage(x){
  K.newGame('solo');
  const p=G.players[0];
  p.x=x||200; p.y=232; p.vx=0; p.vy=0; p.inv=999; p.alive=true; p.face=1;
  p.weapon='R'; p.cool=0;
  G.enemies=[]; G.pods=[]; G.bullets=[]; G.items=[];
  P.step(2);
  return p;
}
function mine(){ return G.bullets.filter(b=>b.owner===0); }

ok('the rifle, the machine gun and the rest are all here',
   !!WEP.R&&!!WEP.M&&!!WEP.S&&!!WEP.L&&!!WEP.F, Object.keys(WEP).join(''));

/* R — one shot at a time */
let p=stage();
KEYS['KeyJ']=1; P.step(1);
ok('the rifle fires one bullet', mine().length===1, mine().length+' bullets');
const spd=Math.hypot(mine()[0].vx,mine()[0].vy);
ok('a bullet leaves at rifle speed', Math.abs(spd-WEP.R.spd)<2, spd.toFixed(0)+' u/s');
P.step(3);
ok('and it travels', mine()[0].x>p.x+10, 'x '+mine()[0].x.toFixed(0));
ok('the rifle has a cooldown', mine().length===1, 'still '+mine().length);
P.step(20);
ok('a second shot comes after the cooldown', mine().length>=2, mine().length+' bullets');
clearKeys();

/* M — a stream */
p=stage(); p.weapon='M';
KEYS['KeyJ']=1;
for(let i=0;i<60;i++) P.step(1);
const mg=mine().length;
ok('the machine gun sprays', mg>=8, mg+' bullets in one second');
ok('and fires faster than the rifle', WEP.M.cd<WEP.R.cd/2, WEP.M.cd+' vs '+WEP.R.cd);
clearKeys();

/* S — a fan of five */
p=stage(); p.weapon='S';
KEYS['KeyJ']=1; P.step(1);
const spread=mine();
ok('the spread gun throws five at once', spread.length===5, spread.length+' bullets');
const angles=spread.map(b=>Math.atan2(b.vy,b.vx)*180/Math.PI).sort((a,b)=>a-b);
ok('the fan is wide', angles[4]-angles[0]>25, (angles[4]-angles[0]).toFixed(1)+'° across');
ok('and it is centred on the aim', Math.abs(angles[2])<1, angles[2].toFixed(1)+'°');
clearKeys();

/* L — one beam, and it pierces */
p=stage(); p.weapon='L';
G.enemies=[K.makeEnemy('soldier',p.x+60,232,-1),K.makeEnemy('soldier',p.x+120,232,-1)];
const e1=G.enemies[0], e2=G.enemies[1];
e1.hp=5; e2.hp=5;
KEYS['KeyJ']=1; P.step(1);
ok('the laser fires a beam', mine().length===1&&mine()[0].kind==='beam', mine().map(b=>b.kind).join());
P.step(30);
ok('the beam pierces the first enemy', e1.hp<5&&e2.hp<5, 'hp '+e1.hp+'/'+e2.hp);
K.KEYS['KeyJ']=0; P.step(2);
KEYS['KeyJ']=1; P.step(1);
ok('firing again drops the old beam', G.bullets.filter(b=>b.kind==='beam').length<=1,
   G.bullets.filter(b=>b.kind==='beam').length+' beams alive');
clearKeys();

/* F — a fireball that corkscrews and dies young */
p=stage(); p.weapon='F';
KEYS['KeyJ']=1; P.step(1);
const fb=mine()[0];
ok('the fireball is a fireball', fb&&fb.kind==='fire', fb?fb.kind:'none');
clearKeys();
const ys=[];
for(let i=0;i<40;i++){ P.step(1); const b=G.bullets.find(b=>b.kind==='fire'); if(b) ys.push(b.y); }
ok('it corkscrews as it flies', ys.length>3&&(Math.max(...ys)-Math.min(...ys))>2,
   'wobble '+(Math.max(...ys)-Math.min(...ys)).toFixed(1)+' units');
ok('and it burns out quickly', G.bullets.filter(b=>b.kind==='fire').length===0, 'life '+WEP.F.life+' s');

/* the spread gun deals more than the rifle up close */
p=stage(); G.enemies=[K.makeEnemy('turret',p.x+40,232,-1)];
const t=G.enemies[0]; t.hp=20;
p.weapon='S'; KEYS['KeyJ']=1; P.step(1); clearKeys(); P.step(6);
ok('spread hits harder at point blank', t.hp<=17, 'hp '+t.hp+' of 20');
p=stage(); G.enemies=[K.makeEnemy('turret',p.x+40,232,-1)];
const t2=G.enemies[0]; t2.hp=20;
p.weapon='R'; KEYS['KeyJ']=1; P.step(1); clearKeys(); P.step(6);
ok('the rifle is one bullet one hit', t2.hp===19, 'hp '+t2.hp);

/* aiming: eight directions */
p=stage();
function aimWith(keys){
  for(const k in KEYS) delete KEYS[k];
  keys.forEach(k=>{ KEYS[k]=1; });
  P.step(1);
  const a=p.aim;
  for(const k in KEYS) delete KEYS[k];
  return a;
}
let a=aimWith(['KeyD']); ok('aim right', a.x>0.9&&Math.abs(a.y)<0.1, a.x.toFixed(2)+','+a.y.toFixed(2));
a=aimWith(['KeyA']); ok('aim left', a.x<-0.9, a.x.toFixed(2));
a=aimWith(['KeyW']); ok('aim up', a.y<-0.9, a.y.toFixed(2));
a=aimWith(['KeyW','KeyD']); ok('aim up-right', a.x>0.6&&a.y<-0.6, a.x.toFixed(2)+','+a.y.toFixed(2));
a=aimWith(['KeyW','KeyA']); ok('aim up-left', a.x<-0.6&&a.y<-0.6, a.x.toFixed(2)+','+a.y.toFixed(2));
/* down on the ground is a prone stance shooting level */
p=stage(); KEYS['KeyS']=1; P.step(2);
ok('down on the ground lies the hero flat', p.prone, 'prone '+p.prone);
ok('and a prone shot is still level', Math.abs(p.aim.y)<0.01, 'aim y '+p.aim.y.toFixed(2));
clearKeys(); P.step(2);
ok('standing up again', !p.prone);
/* down in the air aims at the floor */
p=stage(); p.y=180; p.vy=-40; p.onGround=false;
KEYS['KeyS']=1; KEYS['KeyD']=1; P.step(1); clearKeys();
ok('in the air, down-forward shoots at the floor', p.aim.y>0.6&&p.aim.x>0.6, p.aim.x.toFixed(2)+','+p.aim.y.toFixed(2));

/* pods: shoot it, take what falls */
p=stage(600);
G.pods=[{x:600,y:150,w:'S',hp:1,alive:true,phase:0}];
p.x=600; p.y=232; p.face=1;
/* the pod hangs right above the muzzle: shoot straight up */
KEYS['KeyW']=1; KEYS['KeyJ']=1;
let burst=false;
for(let i=0;i<120&&!burst;i++){
  P.step(1);
  if(!G.pods[0].alive) burst=true;
  if(G.items.length) break;
}
clearKeys();
ok('shooting a pod opens it', !G.pods[0].alive, 'alive '+G.pods[0].alive);
ok('it drops the weapon it carried', G.items.length===1&&G.items[0]&&G.items[0].w==='S', G.items.map(i=>i.w).join());
const item=G.items[0]||{x:p.x,y:232};
p.x=item.x; p.y=K.groundYAt(item.x)||232; p.inv=999;
for(let i=0;i<60&&G.items.length;i++) P.step(1);
ok('walking over it picks it up', p.weapon==='S', 'weapon '+p.weapon);
ok('and the badge is gone', G.items.length===0);

/* dying puts you back on the rifle */
p.weapon='L';
p.inv=0; K.killPlayer(p,false);
ok('a death takes the weapon away', p.weapon==='R', p.weapon);

ok('no errors', P.errors.length===0, P.errors.slice(0,2).join(' | '));
P.close();
console.log(fails?fails+' FAILURES':'ALL GOOD');
/* let stdout drain before leaving, so a FAIL line can never be swallowed */
process.stdout.write('',function(){ process.exit(fails?1:0); });
