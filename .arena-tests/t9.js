/* t9 — real pixels through the *cached* table path.
   t7 proves the transform; this one proves the picture: a real canvas, a real
   offscreen canvas for the table cache (so the blit path is the one a browser
   takes), then sample the pixels where the balls have to be. If the balls or the
   cue are ever drawn in the wrong coordinate space again, "no balls" comes back
   as a FAIL here. */
const fs=require('fs');
const {createCanvas}=require('@napi-rs/canvas');
const {JSDOM,VirtualConsole}=require('jsdom');
const ROOT='/home/user/Gretsanti';
const HTML=fs.readFileSync(ROOT+'/8-ballers.html','utf8');
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}

const W=1000, H=Math.round(1000*568/1068);
const main=createCanvas(W,H);
const mctx=main.getContext('2d');
const errors=[];
const vc=new VirtualConsole();
vc.on('jsdomError',e=>errors.push(e.message.split('\n')[0]));
vc.on('error',m=>errors.push('err:'+m));
let offs=0;

const dom=new JSDOM(HTML,{url:'http://localhost/8-ballers.html',runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,
  beforeParse(w){
    w.HTMLCanvasElement.prototype.getContext=function(){ return mctx; };
    w.AudioContext=function(){return new Proxy({currentTime:0,destination:{}},{get(t,p){return p in t?t[p]:(...a)=>({connect(){},start(){},stop(){},gain:{value:0},frequency:{value:0}});},set(t,p,v){t[p]=v;return true;}});};
    w.__raf=[]; w.requestAnimationFrame=cb=>{ w.__raf.push(cb); return w.__raf.length; };
    /* a browser gives the table cache its own canvas and its own context */
    const realCreate=w.document.createElement.bind(w.document);
    w.document.createElement=function(tag){
      if(String(tag).toLowerCase()==='canvas'){ offs++; const c=createCanvas(2,2); return c; }
      return realCreate(tag);
    };
  }});
const w=dom.window, d=w.document, P=w.Pool8;
P.setAutoCpu(false);
P.newMatch('pvp');
const cvEl=d.getElementById('table');
cvEl.width=W; cvEl.height=H;
cvEl.getBoundingClientRect=()=>({left:0,top:0,width:W,height:H,right:W,bottom:H,x:0,y:0});
P.showView('game');

const SC=Math.min(W/(P.WORLD.w+2*P.INSET), H/(P.WORLD.h+2*P.INSET));
const TX=P.INSET*SC, TY=P.INSET*SC;
const px=(x,y)=>[Math.round(x*SC+TX), Math.round(y*SC+TY)];
function at(x,y){
  const [sx,sy]=px(x,y);
  const dd=mctx.getImageData(sx,sy,1,1).data;
  return {r:dd[0],g:dd[1],b:dd[2],a:dd[3],sx,sy};
}
const bright=c=>c.r+c.g+c.b;
const green=c=>c.g>c.r+20 && c.g>c.b+10;

P.render();
ok('the cache path is the one under test', offs>0, 'offscreen canvases: '+offs);

let wood=0, woodPix='';
for(let x=120;x<=880;x+=60){
  for(const yy of [-0.78,-0.30]){
    const c=at(x,P.INSET*yy);
    if(c.r>60 && c.r>c.b+20){ wood++; woodPix='rgb '+c.r+','+c.g+','+c.b; }
  }
}
ok('the rail is wood, not empty canvas', wood>=8, wood+'/14 wood samples, e.g. '+woodPix);
const cloth=at(430,170);
ok('the cloth is green', green(cloth), 'rgb '+cloth.r+','+cloth.g+','+cloth.b);
const cuePixel=at(250,250);
ok('the cue ball is on the cloth', bright(cuePixel)>560, 'rgb '+cuePixel.r+','+cuePixel.g+','+cuePixel.b+' at '+cuePixel.sx+','+cuePixel.sy);

/* the rack: at least a few of its ball centres must be off-cloth colours */
const rack=[[690,250],[711,239],[711,261],[732,228],[732,250],[732,272],[753,217],[753,239],[753,261],[753,283]];
const painted=rack.filter(([x,y])=>{ const c=at(x,y); return !green(c) || bright(c)>330; });
ok('the rack is painted, not missing', painted.length>=6, painted.length+'/10 rack pixels off-cloth');

/* aim, then look for the cue behind the ball */
cvEl.dispatchEvent(new w.MouseEvent('pointerdown',{clientX:px(700,300)[0],clientY:px(700,300)[1],bubbles:true}));
cvEl.dispatchEvent(new w.MouseEvent('pointermove',{clientX:px(760,300)[0],clientY:px(760,300)[1],bubbles:true}));
P.render();
/* the stick runs back from the cue ball along the aim line, so sample that line */
const dx=760-250, dy=300-250, dlen=Math.hypot(dx,dy), ux=dx/dlen, uy=dy/dlen;
let stick=false, stickPix='';
for(let t2=40;t2<200;t2+=4){
  for(const off of [-2,-1,0,1,2]){
    const c=at(250-ux*t2-uy*off, 250-uy*t2+ux*off);
    if(bright(c)>330 && !green(c)){ stick=true; stickPix='rgb '+c.r+','+c.g+','+c.b+' at d='+t2; }
  }
}
ok('the cue stick is drawn behind the ball', stick, stickPix);

/* the guide line: a bright dash somewhere between the cue ball and the rack */
const clothBright=bright(cloth);
let dash=0;
for(let t2=20;t2<200;t2+=3){
  for(const off of [-1.5,-0.5,0.5,1.5]){
    const c=at(250+ux*t2-uy*off, 250+uy*t2+ux*off);
    if(bright(c)>clothBright*1.30){ dash++; break; }
  }
}
ok('the aim line reaches out from the cue ball', dash>=6, dash+' bright samples on the line');

fs.writeFileSync('/tmp/pool-cache.png', main.toBuffer('image/png'));
ok('no errors', errors.length===0, errors.slice(0,2).join(' | '));
dom.window.close();
console.log(fails===0?'ALL GOOD':fails+' FAILURES');
process.exit(fails?1:0);
