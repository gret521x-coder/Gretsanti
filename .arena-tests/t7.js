/* t7 — the frame, op by op. The bug this exists for: after blitting the cached
   table, the canvas transform was left at identity, so all sixteen balls and the
   cue were drawn in raw device pixels — a phone showed an empty table, and the
   first two suites could not see it because their context is shared with the
   offscreen one (so the cache path is skipped there).

   Here the context is a recording proxy and document.createElement('canvas')
   hands back a *different* context, exactly as a browser would. */
const fs=require('fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const ROOT='/home/user/Gretsanti';
const HTML=fs.readFileSync(ROOT+'/8-ballers.html','utf8');
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}

function recorder(name){
  const log=[];
  const self={name,log,state:{}};
  const ctx=new Proxy(self,{
    get(t,p){
      if(p in t) return t[p];
      if(p==='createLinearGradient'||p==='createRadialGradient') return ()=>({addColorStop(){}});
      if(p==='createPattern') return ()=>({});
      if(p==='measureText') return ()=>({width:8});
      if(p==='getTransform') return ()=>({a:1,b:0,c:0,d:1,e:0,f:0});
      return (...a)=>{ log.push([p,...a]); };
    },
    set(t,p,v){ t[p]=v; return true; }
  });
  return ctx;
}

const errors=[];
const vc=new VirtualConsole();
vc.on('jsdomError',e=>errors.push(e.message.split('\n')[0]));
vc.on('error',m=>errors.push('err:'+m));

const main=recorder('main');
const offCtx=recorder('offscreen');
let offMade=0;

const dom=new JSDOM(HTML,{url:'http://localhost/8-ballers.html',runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,
  beforeParse(w){
    w.HTMLCanvasElement.prototype.getContext=function(){ return main; };
    w.AudioContext=function(){return new Proxy({currentTime:0,destination:{}},{get(t,p){return p in t?t[p]:(...a)=>({connect(){},start(){},stop(){},gain:{value:0},frequency:{value:0}});},set(t,p,v){t[p]=v;return true;}});};
    w.__raf=[]; w.requestAnimationFrame=cb=>{ w.__raf.push(cb); return w.__raf.length; };
    /* the offscreen canvas a browser would give the table cache */
    const realCreate=w.document.createElement.bind(w.document);
    w.document.createElement=function(tag){
      if(String(tag).toLowerCase()==='canvas'){
        offMade++;
        return { width:0, height:0, style:{}, getContext(){ return offCtx; } };
      }
      return realCreate(tag);
    };
  }});

const w=dom.window, d=w.document, P=w.Pool8;
P.setAutoCpu(false);
P.newMatch('pvp');
const cvEl=d.getElementById('table');
cvEl.width=1000; cvEl.height=568;
cvEl.getBoundingClientRect=()=>({left:0,top:0,width:1000,height:568,right:1000,bottom:568,x:0,y:0});
P.showView('game');

/* the transform the frame should be using: rail margin included */
const SC=Math.min(cvEl.width/(P.WORLD.w+2*P.INSET), cvEl.height/(P.WORLD.h+2*P.INSET));
const TX=P.INSET*SC, TY=P.INSET*SC;

main.log.length=0;
P.render();

const tfs=main.log.filter(o=>o[0]==='setTransform');
ok('the frame sets a transform', tfs.length>0, String(tfs.length));
const last=tfs[tfs.length-1]||[];
ok('the transform includes the rail margin', Math.abs((last[5]||0)-TX)<0.01 && Math.abs(last[1]-SC)<0.001,
   'scale='+(last[1]||0).toFixed(3)+' tx='+(last[5]||0).toFixed(1)+' want '+SC.toFixed(3)+'/'+TX.toFixed(1));

/* every ball is drawn, and drawn *under* that transform */
const ballArcs=main.log.filter(o=>o[0]==='arc'&&Math.abs((o[3]||0)-P.R)<0.001);
ok('all sixteen balls are drawn', ballArcs.length>=16, 'arcs with r=R: '+ballArcs.length);
const firstBallIdx=main.log.findIndex(o=>o[0]==='arc'&&Math.abs((o[3]||0)-P.R)<0.001);
const before=main.log.slice(0,firstBallIdx).filter(o=>o[0]==='setTransform');
const atBalls=before[before.length-1]||[];
ok('the balls are drawn in world units, not device pixels',
   Math.abs(atBalls[1]-SC)<0.001 && Math.abs(atBalls[5]-TX)<0.01,
   'scale='+(atBalls[1]||0).toFixed(3)+' tx='+(atBalls[5]||0).toFixed(1));
const inWorld=ballArcs.every(o=>o[1]>=-1&&o[1]<=P.WORLD.w+1&&o[2]>=-1&&o[2]<=P.WORLD.h+1);
ok('ball positions are inside the table', inWorld);

/* the cue only appears once you aim — so aim, then look for it */
cvEl.dispatchEvent(new w.MouseEvent('pointerdown',{clientX:600,clientY:300,bubbles:true}));
cvEl.dispatchEvent(new w.MouseEvent('pointermove',{clientX:760,clientY:300,bubbles:true}));
main.log.length=0;
P.render();
const strokes=main.log.filter(o=>o[0]==='lineTo').length;
const ghost=main.log.filter(o=>o[0]==='arc'&&Math.abs((o[3]||0)-P.R)<0.001).length;
ok('aiming puts the cue and the guide on the table', strokes>=3 && ghost>16, 'lineTo='+strokes+' arcs='+ghost);

/* the cache path was really exercised */
ok('the table still is drawn through the cache', offMade>0, 'offscreen canvases: '+offMade);
ok('no errors', errors.length===0, errors.slice(0,2).join(' | '));

dom.window.close();
console.log(fails===0?'ALL GOOD':fails+' FAILURES');
process.exit(fails?1:0);
