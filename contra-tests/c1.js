/* c1 — boot, the art, and the stage it is painted on.
   node c1.js */
const {boot,createCanvas}=require('./ct.js');
let fails=0;
function ok(name,cond,extra){ console.log((cond?'PASS ':'FAIL ')+name+(extra!=null?' :: '+extra:'')); if(!cond) fails++; }

const P=boot();
const K=P.K, G=K.G;

ok('the page boots without an error', P.errors.length===0, P.errors.slice(0,2).join(' | '));
ok('the canvas is the 480x270 play field', P.canvas.width===480&&P.canvas.height===270, P.canvas.width+'x'+P.canvas.height);

/* ---- the art ---- */
const artNames=Object.keys(K.ART);
ok('every sprite is defined', artNames.length>=20, artNames.length+' sprites');
let ragged=[], unknown=[];
artNames.forEach(n=>{
  const rows=K.ART[n];
  const w=rows[0].length;
  rows.forEach((r,i)=>{ if(r.length!==w) ragged.push(n+':'+i+' ('+r.length+' vs '+w+')'); });
  const pal=K.PALETTES[K.ART_PAL[n]||'heroA']||{};
  rows.forEach(r=>{ for(const ch of r){ if(ch!=='.'&&ch!==' '&&!pal[ch]) unknown.push(n+' "'+ch+'"'); } });
});
ok('every sprite row is the same width', ragged.length===0, ragged.slice(0,3).join(', '));
ok('every pixel has a colour in its palette', unknown.length===0, [...new Set(unknown)].slice(0,3).join(', '));

const heroA=K.PALETTES.heroA, heroB=K.PALETTES.heroB;
ok('the two heroes wear different colours', heroA.A!==heroB.A&&heroA.B!==heroB.B, heroA.A+' vs '+heroB.A);
const cvA=K.artFor('hero_idle','heroA'), cvB=K.artFor('hero_idle','heroB');
ok('both hero sprites exist at the same size', cvA.width===cvB.width&&cvA.height===cvB.height,
   cvA.width+'x'+cvA.height);
function litPixels(cv){
  const c=createCanvas(cv.width,cv.height), g=c.getContext('2d');
  g.drawImage(cv,0,0);
  const d=g.getImageData(0,0,cv.width,cv.height).data;
  let n=0; for(let i=3;i<d.length;i+=4) if(d[i]>0) n++;
  return n;
}
ok('the hero sprite is actually drawn', litPixels(cvA)>120, litPixels(cvA)+' pixels');
ok('the sprites are cached, not rebuilt', K.artFor('hero_idle','heroA')===cvA);

/* ---- the stage ---- */
const S=K.STAGE;
ok('the stage is long enough for a run', S.len>=3600, S.len+' units');
ok('there are pits to jump', S.ground.length>=8, S.ground.length+' ground runs');
let gaps=[];
for(let i=0;i<S.ground.length-1;i++) gaps.push(S.ground[i+1].x0-S.ground[i].x1);
ok('every gap is one jump across', Math.max(...gaps)<=60, 'widest '+Math.max(...gaps)+' units');
ok('there is ground at the start', K.groundYAt(20)!==null);
ok('there are ledges to climb', S.plat.length>=12, S.plat.length+' ledges');
ok('there are crates to jump', S.wall.length>=6, S.wall.length+' boxes');
ok('enemies are placed along the run', S.spawns.length>=15, S.spawns.length+' enemies');
const kinds=[...new Set(S.spawns.map(s=>s.t))].sort();
ok('the whole stage-1 roster appears', kinds.join(',')==='diver,drone,runner,sniper,soldier,turret', kinds.join(','));
ok('snipers and divers are in the level', kinds.includes('sniper')&&kinds.includes('diver'),
   K.STAGE.spawns.filter(t=>t.t==='sniper').length+' snipers, '+K.STAGE.spawns.filter(t=>t.t==='diver').length+' divers');
ok('two bridges span the water', K.STAGE.bridges.length===2, K.STAGE.bridges.length+' bridges');
ok('weapon pods are out there', S.pods.length>=4, S.pods.map(p=>p.w).join(''));
ok('every pod carries a real weapon', S.pods.every(p=>!!K.WEP[p.w]), S.pods.map(p=>p.w).join(''));
ok('checkpoints march down the stage', S.checks.length>=4&&S.checks[0]===0, S.checks.join(','));
ok('there is a boss gate at the end', S.bossX>S.len-400, 'boss at '+S.bossX);

/* the world blocks: ground, walls, the gate and the far cliff */
const solidAt=(x,y)=>K.SOLIDS.some(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h);
ok('the ground is solid', solidAt(100,240));
ok('the water is not', !solidAt(460,240), 'pit at 430..488');
ok('the gate blocks the road', solidAt(S.bossX,200));
ok('the stage ends in rock', solidAt(S.len-10,100));

/* ---- painting ---- */
P.render();
const sky=P.px(240,10), ground=P.px(100,250);
ok('the sky is painted', sky[3]===255&&(sky[2]>sky[0]||sky[0]>20), sky.join(','));
ok('the ground is painted', ground[3]===255&&ground[0]>20, ground.join(','));
const colOf=(x,y)=>{ const c=createCanvas(1,1), g=c.getContext('2d'); g.drawImage(P.canvas,x,y,1,1,0,0,1,1);
  const d=g.getImageData(0,0,1,1).data; return [d[0],d[1],d[2],d[3]]; };
let lit=0;
for(let y=0;y<270;y+=3) for(let x=0;x<480;x+=3){ const p=colOf(x,y); if(p[3]>0&&p[0]+p[1]+p[2]>40) lit++; }
ok('the frame is not blank', lit>2000, lit+' lit samples');

ok('no errors after a full frame', P.errors.length===0, P.errors.slice(0,2).join(' | '));
P.close();
console.log(fails?fails+' FAILURES':'ALL GOOD');
/* let stdout drain before leaving, so a FAIL line can never be swallowed */
process.stdout.write('',function(){ process.exit(fails?1:0); });
