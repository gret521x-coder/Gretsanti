/* maps.js — draw a map image for every stage, straight from the game's own
   layout data.  node maps.js
   Each PNG lands in contra-tests/maps/ and shows ground, plateaus, water gaps,
   bridges, ledges, crates, enemy posts, weapon pods, checkpoints and the gate,
   painted in that stage's palette. */
const fs=require('fs');
const path=require('path');
const NM=path.join(__dirname,'..','.arena-tests','node_modules');
const {createCanvas}=require(path.join(NM,'@napi-rs/canvas'));
const {boot,pump,resetBus}=require('./ct.js');

const OUT=path.join(__dirname,'maps');
const BUILD_LINE=(/var BUILD='([^']*)'/.exec(fs.readFileSync(path.join(__dirname,'..','contra.html'),'utf8'))||[,'?'])[1];
fs.mkdirSync(OUT,{recursive:true});

function hex(c,fallback){ return /^#[0-9a-f]{3,8}$/i.test(String(c||''))?c:(fallback||'#888'); }

function drawMap(m,TH,DEF){
  const W=1400, PAD=54, TOP=78, BOT=104;
  const landscapeW=W-PAD*2;
  const sc=landscapeW/m.len;                    /* world px -> image px */
  const h=TOP+220+BOT;
  const cv=createCanvas(W,h), g=cv.getContext('2d');
  const X=x=>PAD+x*sc;
  const Y=y=>TOP+(y-40)*0.86;                   /* world y, compressed a bit */

  /* sky from the stage palette */
  const sky=TH.sky||['#0e1a18','#16302a'];
  const grd=g.createLinearGradient(0,0,0,h);
  for(let i=0;i<sky.length;i++) grd.addColorStop(i/(sky.length-1),sky[i]);
  g.fillStyle=grd; g.fillRect(0,0,W,h);

  /* horizon hills in the theme's mid tones */
  g.fillStyle=hex(TH.t2,'#2c4a3a'); g.beginPath(); g.moveTo(0,Y(150));
  for(let x=0;x<=W;x+=40) g.lineTo(x,Y(150)+Math.sin(x/150)*10);
  g.lineTo(W,h); g.lineTo(0,h); g.closePath(); g.globalAlpha=.55; g.fill(); g.globalAlpha=1;
  g.fillStyle=hex(TH.t3,'#213a30'); g.beginPath(); g.moveTo(0,Y(178));
  for(let x=0;x<=W;x+=60) g.lineTo(x,Y(178)+Math.cos(x/110)*7);
  g.lineTo(W,h); g.lineTo(0,h); g.closePath(); g.globalAlpha=.7; g.fill(); g.globalAlpha=1;

  /* --- water gaps first, so ground can sit on top --- */
  const sortedGround=m.ground.slice().sort((a,b)=>a.x0-b.x0);
  const gaps=(DEF.gaps||[]).slice();
  const bridged={}; for(const br of (DEF.br||[])) bridged[br[0]]=true;
  for(const [x0,x1] of gaps){
    const gg=g.createLinearGradient(0,Y(232),0,Y(232)+40);
    gg.addColorStop(0,hex(TH.w2,'#2b6b8a')); gg.addColorStop(1,hex(TH.w1,'#123a52'));
    g.fillStyle=gg; g.fillRect(X(x0),Y(232),Math.max(3,(x1-x0)*sc),52);
    g.strokeStyle='rgba(255,255,255,.25)'; g.lineWidth=1;
    g.beginPath(); g.moveTo(X(x0),Y(232)+3); g.lineTo(X(x1),Y(232)+3); g.stroke();
  }

  /* --- ground runs: top band light, body darker, with a grass lip --- */
  for(const r of sortedGround){
    const x=X(r.x0), w=Math.max(2,(r.x1-r.x0)*sc), y=Y(r.y);
    const body=g.createLinearGradient(0,y,0,y+54);
    body.addColorStop(0,hex(TH.d2,'#39414a')); body.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=hex(TH.d3,'#2a2f36'); g.fillRect(x,y,w,54);
    g.fillStyle=body; g.fillRect(x,y,w,54);
    g.fillStyle=hex(TH.d1,'#4b5560'); g.fillRect(x,y,w,11);
    g.fillStyle=hex(TH.g1,'#6fb54a'); g.fillRect(x,y,w,3);
    g.fillStyle=hex(TH.g2,'#4a8b31');
    for(let px=x;px<x+w;px+=7) g.fillRect(px,y-3,2,3);
  }

  /* --- ledges --- */
  for(const p of m.plat){
    const x=X(p.x), w=Math.max(6,p.w*sc);
    g.fillStyle='#dff0a8'; g.fillRect(x,Y(p.y),w,3);
    g.fillStyle=hex(TH.g2,'#4a8b31'); g.fillRect(x,Y(p.y)+3,w,3);
    g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(x+2,Y(p.y)+5,w-4,4);
  }

  /* --- crates --- */
  for(const b of m.wall){
    g.fillStyle='#8a6a3a'; g.fillRect(X(b.x),Y(b.y)-8,Math.max(3,b.w*sc),9);
    g.fillStyle='#5d4526'; g.fillRect(X(b.x),Y(b.y)-3,Math.max(3,b.w*sc),2);
  }

  /* --- bridges: the sections a shot can blow away --- */
  for(const br of m.bridges){
    const x=X(br.x0), w=Math.max(6,(br.x1-br.x0)*sc);
    g.strokeStyle='#d9b26a'; g.lineWidth=2; g.setLineDash([4,3]);
    g.beginPath(); g.moveTo(x,Y(224)); g.lineTo(x+w,Y(224)); g.stroke();
    g.setLineDash([]);
    for(const s of br.secs){
      g.fillStyle='#c9932f'; g.fillRect(X(s.x),Y(224)-1,Math.max(2,s.w*sc)-1,4);
    }
  }

  /* --- checkpoints --- */
  for(const cx of m.checks){
    const x=X(cx), y=Y(232);
    g.strokeStyle='#e7eef7'; g.lineWidth=2;
    g.beginPath(); g.moveTo(x,y-26); g.lineTo(x,y); g.stroke();
    g.fillStyle='#6ad3ff'; g.beginPath();
    g.moveTo(x,y-26); g.lineTo(x+13,y-21); g.lineTo(x,y-16); g.closePath(); g.fill();
  }

  /* --- enemy posts, by code --- */
  const COLOR={soldier:'#e05a5a',runner:'#f0a63a',turret:'#c9c9c9',sniper:'#b07bff',
               diver:'#57d0ff',drone:'#ff7ad9'};
  for(const s of m.spawns){
    const x=X(s.x), y=Y(s.y)-7;
    g.fillStyle=COLOR[s.t]||'#fff';
    g.beginPath(); g.arc(x,y,s.t==='turret'?3.5:2.6,0,Math.PI*2); g.fill();
    if(s.t==='sniper'){ g.strokeStyle=g.fillStyle; g.lineWidth=1; g.strokeRect(x-4,y-4,8,8); }
  }

  /* --- weapon pods --- */
  for(const p of m.pods){
    const x=X(p.x), y=Y(p.y)-12;
    g.fillStyle='#f0d36a';
    g.beginPath(); g.moveTo(x,y-6); g.lineTo(x+6,y); g.lineTo(x,y+6); g.lineTo(x-6,y); g.closePath(); g.fill();
    g.fillStyle='#2a2a20'; g.font='bold 8px sans-serif'; g.textAlign='center';
    g.fillText(String(p.w||''),x,y+3);
  }

  /* --- the gate --- */
  const gx=X(m.bossX);
  g.fillStyle='#20242c'; g.fillRect(gx-4,Y(232)-46,8,50);
  g.fillStyle='#e0473c'; g.fillRect(gx-4,Y(232)-46,8,5);
  g.fillStyle='#fff'; g.font='bold 9px sans-serif'; g.textAlign='center';
  g.fillText('GATE',gx,Y(232)-52);
  /* the rock that ends the stage */
  g.fillStyle='#1a1e24'; g.fillRect(X(m.len-48),Y(0)+18,Math.max(4,48*sc),h);

  /* --- ruler --- */
  g.strokeStyle='rgba(255,255,255,.18)'; g.lineWidth=1;
  for(let x=0;x<=m.len;x+=500){
    g.beginPath(); g.moveTo(X(x),h-96); g.lineTo(X(x),h-90); g.stroke();
    g.fillStyle='rgba(255,255,255,.45)'; g.font='9px sans-serif'; g.textAlign='center';
    g.fillText(String(x),X(x),h-80);
  }

  /* --- header --- */
  g.textAlign='left';
  g.fillStyle='#fff'; g.font='bold 24px sans-serif';
  g.fillText('STAGE '+m.index+' · '+m.name, PAD, 34);
  g.fillStyle=hex(TH.g1,'#6fb54a'); g.font='bold 12px sans-serif';
  g.fillText(m.len+' px long · '+m.ground.length+' ground runs · '+gaps.length+' water gaps ('+
             (DEF.br||[]).length+' bridged) · '+m.spawns.length+' enemies · '+m.pods.length+' pods · '+
             m.checks.length+' checkpoints · theme "'+m.theme+'"', PAD, 54);

  /* --- legend --- */
  const items=[['ground',hex(TH.g1,'#6fb54a')],['water',hex(TH.w2,'#2b6b8a')],
    ['ledge',hex(TH.g2,'#4a8b31')],['crate','#8a6a3a'],['bridge','#c9932f'],
    ['checkpoint','#6ad3ff'],['pod','#f0d36a'],['enemy','#e05a5a'],['gate','#e0473c']];
  let lx=PAD;
  g.font='10px sans-serif';
  for(const [name,col] of items){
    g.fillStyle=col; g.fillRect(lx,h-52,9,9);
    g.fillStyle='#dfe7f0'; g.textAlign='left'; g.fillText(name,lx+13,h-44);
    lx+=24+g.measureText(name).width;
  }
  g.fillStyle='rgba(255,255,255,.55)'; g.textAlign='right';
  g.fillText('KONTRA · '+BUILD_LINE, W-PAD, h-14);
  return cv;
}

(async function(){
  resetBus();
  const A=boot();
  await pump(300);
  const K=A.K;
  const made=[];
  for(let i=1;i<=K.STAGE_DEFS.length;i++){
    const m=K.stageMap(i);
    const TH=K.THEMES[K.STAGE_DEFS[i-1].t];
    const cv=drawMap(m,TH,K.STAGE_DEFS[i-1]);
    const name='stage-'+(i<10?'0':'')+i+'.png';
    fs.writeFileSync(path.join(OUT,name),cv.toBuffer('image/png'));
    /* a flat summary line the tests and I can read */
    made.push({i,name,name_:m.name,len:m.len,ground:m.ground.length,enemies:m.spawns.length,
      pods:m.pods.length,checks:m.checks.length,gate:m.bossX});
    console.log('stage '+i+' '+m.name+' -> maps/'+name);
  }
  fs.writeFileSync(path.join(OUT,'stages.json'),JSON.stringify(made,null,1));
  console.log('wrote '+made.length+' stage maps into '+OUT);
  process.exit(0);
})();
