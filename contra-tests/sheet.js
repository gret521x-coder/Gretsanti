/* sheet.js — bake the art sheet: every hero pose for both players, the five
   guns, the six capsules, the projectiles and the explosions, laid out the way
   the reference sheet is. node sheet.js  ->  art/sheet.png */
const fs=require('fs');
const path=require('path');
const NM=path.join(__dirname,'..','.arena-tests','node_modules');
const {createCanvas}=require(path.join(NM,'@napi-rs/canvas'));
const {boot,pump,resetBus}=require('./ct.js');

const OUT=path.join(__dirname,'art');
fs.mkdirSync(OUT,{recursive:true});

const Z=6;              /* blow every sprite up 6x so the detail is visible */
const PAD=14;
const ROWS=[
  {title:'PLAYER 1 · red band, blue jeans', pal:'heroA',
   names:['hero_idle','hero_idle2','hero_run1','hero_run2','hero_run3',
          'hero_run4','hero_run5','hero_run6','hero_up','hero_jump1',
          'hero_jump2','hero_jump3','hero_prone','hero_prone_fire','hero_dead']},
  {title:'PLAYER 2 · blue band, red jeans', pal:'heroB',
   names:['hero_idle','hero_idle2','hero_run1','hero_run2','hero_run3',
          'hero_run4','hero_run5','hero_run6','hero_up','hero_jump1',
          'hero_jump2','hero_jump3','hero_prone','hero_prone_fire','hero_dead']},
  {title:'WEAPONS · R pulse · M machine · S spread · L laser · F flame',
   pal:'heroA', names:['gunR','gunM','gunS','gunL','gunF']},
  {title:'POWER-UP CAPSULES · R · M · S · L · F · B barrier',
   pal:'metal', names:['capR','capM','capS','capL','capF','capB']},
  {title:'PROJECTILES · tracer · machine shot · spread pellet · laser · flame frames · flash',
   pal:'heroA', names:['tracer','mgshot','pellet','laser','flame1','flame2','flame3','flash']},
  {title:'ENEMY FIRE · and the five explosion frames',
   pal:'rust', names:['enemybolt','blast1','blast2','blast3','blast4','blast5']}
];

(async function(){
  resetBus();
  const A=boot();
  await pump(300);
  const K=A.K;

  const rows=ROWS.map(r=>{
    const sprites=r.names.map(n=>({n, cv:K.artFor(n,r.pal)})).filter(s=>s.cv);
    const w=sprites.reduce((a,s)=>a+s.cv.width*Z+PAD,PAD);
    const h=Math.max(...sprites.map(s=>s.cv.height*Z),40)+PAD*2+16;
    return {title:r.title, sprites, w, h};
  });
  const W=Math.max(...rows.map(r=>r.w), 900);
  const H=rows.reduce((a,r)=>a+r.h,0)+PAD;

  const sheet=createCanvas(W,H), g=sheet.getContext('2d');
  const bg=g.createLinearGradient(0,0,0,H);
  bg.addColorStop(0,'#0d141b'); bg.addColorStop(1,'#0a0f14');
  g.fillStyle=bg; g.fillRect(0,0,W,H);

  let y=PAD*0.5;
  for(const row of rows){
    g.fillStyle='#ffb347'; g.font='bold 13px ui-sans-serif,sans-serif'; g.textAlign='left';
    g.fillText(row.title, PAD, y+14);
    g.strokeStyle='rgba(255,179,71,.25)'; g.lineWidth=1;
    g.beginPath(); g.moveTo(PAD,y+20); g.lineTo(W-PAD,y+20); g.stroke();
    let x=PAD;
    const base=y+row.h-18;
    for(const s of row.sprites){
      /* a soft floor line so feet sit on something */
      g.strokeStyle='rgba(255,255,255,.07)';
      g.beginPath(); g.moveTo(x,base); g.lineTo(x+s.cv.width*Z,base); g.stroke();
      g.imageSmoothingEnabled=false;
      g.drawImage(s.cv, x, base-s.cv.height*Z, s.cv.width*Z, s.cv.height*Z);
      g.fillStyle='#7d8fa2'; g.font='10px ui-sans-serif,sans-serif'; g.textAlign='center';
      g.fillText(s.n, x+(s.cv.width*Z)/2, base+12);
      x+=s.cv.width*Z+PAD;
    }
    y+=row.h;
  }
  fs.writeFileSync(path.join(OUT,'sheet.png'), sheet.toBuffer('image/png'));
  console.log('wrote art/sheet.png — '+W+'x'+H+', '+rows.reduce((a,r)=>a+r.sprites.length,0)+' sprites');
  process.exit(0);
})();
