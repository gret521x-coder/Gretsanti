/* c10 — the detail art: the sheet's poses, the five guns, the winged capsules,
   the projectiles and the barrier. node c10.js */
const {boot,pump,resetBus,createCanvas}=require('./ct.js');
let fails=0;
function ok(n,c,x){ console.log((c?'PASS ':'FAIL ')+n+(x!=null?' :: '+x:'')); if(!c) fails++; }

function litPixels(cv){
  if(!cv||!cv.width) return 0;
  const c=createCanvas(cv.width,cv.height), g=c.getContext('2d');
  g.drawImage(cv,0,0);
  const d=g.getImageData(0,0,cv.width,cv.height).data;
  let n=0; for(let i=3;i<d.length;i+=4) if(d[i]>0) n++;
  return n;
}
/* a cheap fingerprint: sampled rgba, so two sprites can be compared */
function sig(cv){
  if(!cv||!cv.width) return '';
  const c=createCanvas(cv.width,cv.height), g=c.getContext('2d');
  g.drawImage(cv,0,0);
  const d=g.getImageData(0,0,cv.width,cv.height).data;
  let h=2166136261;
  for(let i=0;i<d.length;i+=4){
    h^= (d[i]&255); h=Math.imul(h,16777619);
    h^= (d[i+1]&255); h=Math.imul(h,16777619);
    h^= (d[i+3]&255); h=Math.imul(h,16777619);
  }
  return cv.width+'x'+cv.height+':'+(h>>>0).toString(36);
}

(async function(){
resetBus();
const A=boot();
await pump(300);
const K=A.K, G=K.G, P=A;
const W=K.WEP;

/* ---- every painted sprite exists and has pixels ---- */
const names=K.art2Names();
ok('there is a painted set', names.length>=35, names.length+' painted sprites');
const empty=names.filter(n=>litPixels(K.artFor(n,'heroA'))===0);
ok('every painted sprite actually has pixels', empty.length===0, empty.join(','));

/* ---- the hero poses from the sheet ---- */
const poses=['hero_idle','hero_idle2','hero_run1','hero_run2','hero_run3',
              'hero_run4','hero_run5','hero_run6','hero_up','hero_jump1',
              'hero_jump2','hero_jump3','hero_prone','hero_prone_fire','hero_dead'];
ok('the hero has the sheet\'s poses', poses.every(n=>!!K.artFor(n,'heroA')),
   poses.filter(n=>!K.artFor(n,'heroA')).join(','));
const sigs=poses.map(n=>sig(K.artFor(n,'heroA')));
ok('idle and its breathing frame differ', sig(K.artFor('hero_idle','heroA'))!==sig(K.artFor('hero_idle2','heroA')));
ok('the six run frames are all different', new Set(sigs.slice(2,8)).size===6,
   new Set(sigs.slice(2,8)).size+' distinct');
ok('the three somersault frames are all different',
   new Set(sigs.slice(9,12)).size===3, new Set(sigs.slice(9,12)).size+' distinct');
ok('aiming up is its own pose', sig(K.artFor('hero_up','heroA'))!==sig(K.artFor('hero_idle','heroA')));
ok('prone firing is not the same as prone', sig(K.artFor('hero_prone','heroA'))!==sig(K.artFor('hero_prone_fire','heroA')));

/* ---- the two heroes are still different colours ---- */
const hA=K.artFor('hero_idle','heroA'), hB=K.artFor('hero_idle','heroB');
ok('hero A and hero B are drawn in different palettes', sig(hA)!==sig(hB));
ok('player 1 wears a red band', /d8453b/i.test(K.PALETTES.heroA.H), K.PALETTES.heroA.H);
ok('player 2 wears a blue band', /2f6fd0/i.test(K.PALETTES.heroB.H), K.PALETTES.heroB.H);

/* ---- the five weapons have five guns ---- */
const guns=['gunR','gunM','gunS','gunL','gunF'].map(n=>K.artFor(n,'heroA'));
ok('all five guns exist', guns.every(Boolean));
ok('each gun is rifle sized', guns.every(g=>g&&g.width>=30&&g.height>=12),
   guns.map(g=>g.width+'x'+g.height).join(' '));
ok('the five guns are all different', new Set(guns.map(sig)).size===5, new Set(guns.map(sig)).size);

/* ---- the capsules carry their letters ---- */
const caps=['capR','capM','capS','capL','capF','capB'].map(n=>K.artFor(n,'metal'));
ok('all six capsules exist', caps.every(Boolean));
ok('the capsules are all different', new Set(caps.map(sig)).size===6, new Set(caps.map(sig)).size);
ok('capsules are bigger than the old pod', caps[0].width>=18&&caps[0].height>=20,
   caps[0].width+'x'+caps[0].height);

/* ---- projectiles and flashes ---- */
const shots=['tracer','mgshot','pellet','enemybolt','laser','flame1','flame2','flame3','flash'];
ok('every projectile has art', shots.every(n=>litPixels(K.artFor(n,'heroA'))>0),
   shots.filter(n=>!K.artFor(n,'heroA')).join(',')||'all there');
ok('the three flame frames are animated', new Set(['flame1','flame2','flame3'].map(n=>sig(K.artFor(n,'warm')))).size===3);
const blasts=[1,2,3,4,5].map(i=>K.artFor('blast'+i,'rust'));
ok('the explosion has five frames', blasts.every(b=>litPixels(b)>0));
ok('those frames grow then smoke out', blasts[0].width===blasts[4].width&&
   new Set(blasts.map(sig)).size===5, new Set(blasts.map(sig)).size+' distinct');

/* ---- the pose the game asks for ---- */
K.newGame('solo');
const p=G.players[0];
p.alive=true; p.prone=false; p.onGround=true; p.vx=0; p.aim={x:1,y:0};
ok('standing still is the idle pose', /^hero_idle/.test(K.playerSprite(p)), K.playerSprite(p));
p.vx=104; ok('running uses a run frame', /^hero_run/.test(K.playerSprite(p)), K.playerSprite(p));
p.anim=0.35; const runLate=K.playerSprite(p);
p.anim=0.05; ok('the run cycle advances with distance', runLate!==K.playerSprite(p), runLate+' then '+K.playerSprite(p));
p.vx=0; p.onGround=false; ok('in the air he tucks', /^hero_jump/.test(K.playerSprite(p)), K.playerSprite(p));
p.onGround=true; p.aim={x:0.2,y:-1};
ok('aiming up is the braced pose', K.playerSprite(p)==='hero_up', K.playerSprite(p));
p.aim={x:1,y:0}; p.prone=true; ok('prone is the lying pose', K.playerSprite(p)==='hero_prone', K.playerSprite(p));
p.muzzle=0.05; ok('prone and firing has its own frame', K.playerSprite(p)==='hero_prone_fire', K.playerSprite(p));
p.prone=false;

/* ---- bullets carry the weapon that fired them ---- */
['R','M','S','L','F'].forEach(w=>{
  G.bullets=[]; p.weapon=w; p.cool=0; p.aim={x:1,y:0}; p.onGround=true;

  K.fire(p,W[w]);
  ok('a '+w+' shot is tagged with its weapon', G.bullets.length>0&&G.bullets.every(b=>b.wname===w),
     w+': '+G.bullets.length+' bullet(s), kinds '+[...new Set(G.bullets.map(b=>b.kind))].join('/'));
});

/* ---- the barrier capsule ---- */
K.newGame('solo');
const pods=G.pods;
ok('every stage hides a barrier capsule', pods.some(pd=>pd.w==='B'),
   pods.filter(pd=>pd.w==='B').length+' barrier pod(s)');
G.items=[{x:G.players[0].x,y:G.players[0].y-10,w:'B',t:0,vy:0,landed:true}];
const pp=G.players[0];
G.players.forEach(q=>q.inv=0);
for(let i=0;i<3;i++){ P.step(1); }
ok('taking the barrier arms the shield', pp.shield>0&&G.items.length===0, 'shield '+pp.shield.toFixed(1));
const before=pp.lives;
K.killPlayer(pp,false);
ok('the shield eats a hit', pp.alive&&pp.lives===before, 'alive '+pp.alive+' lives '+pp.lives);
pp.shield=0; K.killPlayer(pp,false);
ok('without it the same hit lands', !pp.alive, 'alive '+pp.alive);

/* ---- and it all draws ---- */
let err=null;
try{
  K.newGame('solo');
  const q=G.players[0];
  G.pods=[]; G.enemies=[]; G.bullets=[]; G.fx=[]; G.items=[];
  ['R','M','S','L','F'].forEach(w=>{
    q.weapon=w; q.muzzle=0.05; q.aim={x:1,y:0}; K.fire(q,W[w]);
    K.stepFrame(1/60); K.render();
  });
  G.fx=[{kind:'boom',x:q.x+10,y:210,t:0.1,life:0.42,size:1.5}];
  q.aim={x:0,y:-1}; q.muzzle=0.05; K.fire(q,W.L);
  K.stepFrame(1/60); K.render();
  q.shield=5; q.prone=true; K.render();
}catch(e){ err=e.message; }
ok('the frame draws with every new sprite in it', !err, err||'no errors');
ok('no page errors', A.errors.length===0, A.errors.join(' | '));

console.log(fails?(fails+' FAILURES'):'ALL GOOD');
process.stdout.write('',function(){ process.exit(fails?1:0); });
})();
