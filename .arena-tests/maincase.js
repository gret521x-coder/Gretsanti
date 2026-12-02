/* What happens the moment the four files land on main.
   Mocks main as: upload-to-main/labs/pindutan-build.json + this branch's
   pindutan.html / armstrong.html / 8-ballers.html. The page under test is the
   runner the user shared, byte for byte, with no local files beside it. */
const fs=require('fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const ROOT='/home/user/Gretsanti';
const BR='https://raw.githubusercontent.com/gret521x-coder/Gretsanti/arena/893d9bb9-gretsanti';
const MAIN='https://raw.githubusercontent.com/gret521x-coder/Gretsanti/main';
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}
const read=f=>fs.readFileSync(ROOT+'/'+f,'utf8');

function boot(page,opts){
  opts=opts||{};
  const errors=[],hits=[];
  const vc=new VirtualConsole();
  vc.on('jsdomError',e=>errors.push(e.message.split('\n')[0]));vc.on('error',m=>errors.push('err:'+m));
  const ctx=new Proxy({},{get(t,p){if(p in t)return t[p];if(p==='createLinearGradient'||p==='createRadialGradient')return()=>({addColorStop(){}});if(p==='measureText')return()=>({width:8});return(...a)=>ctx;},set(t,p,v){t[p]=v;return true;}});
  const dom=new JSDOM(read(page),{url:'https://pindutan.example/'+page,runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){
    w.HTMLCanvasElement.prototype.getContext=()=>ctx;
    w.requestAnimationFrame=()=>0;
    w.AudioContext=function(){return new Proxy({},{get:()=>()=>undefined,set:()=>true});};
    w.fetch=(raw)=>{
      const url=String(raw).split('?')[0];
      hits.push(url);
      const pick=(prefix,body)=>{ if(url===prefix) return {ok:true,status:200,text:()=>Promise.resolve(body)}; return null; };
      let r=null;
      if(!opts.hideBranch){ /* main is the only source here, like the host */ }
      /* main, post-upload */
      r=r||pick(MAIN+'/labs/pindutan-build.json',read('upload-to-main/labs/pindutan-build.json'));
      r=r||pick(MAIN+'/pindutan.html',read('pindutan.html'));
      r=r||pick(MAIN+'/armstrong.html',read('armstrong.html'));
      r=r||pick(MAIN+'/8-ballers.html',read('8-ballers.html'));
      r=r||pick(MAIN+'/labs/pindutan-v21.html',read('pindutan.html'));
      /* before the upload, main's feed and hub are the old ones */
      if(!opts.afterUpload){
        r=pick(MAIN+'/labs/pindutan-build.json',fs.readFileSync('/tmp/feed-main.json','utf8'));
        r=r||pick(MAIN+'/pindutan.html',fs.readFileSync('/tmp/main-pindutan.html','utf8'));
      }
      if(!r) return Promise.resolve({ok:false,status:404,text:()=>Promise.resolve('')});
      return Promise.resolve(r);
    };
  }});
  return {w:dom.window,d:dom.window.document,errors,hits,close:()=>dom.window.close()};
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

(async()=>{
  /* 1. today, before main changes: the runner they shared -> main -> m16, five chairs */
  const A=boot('pindutan-run.html');
  await sleep(500);
  ok('today: runner shows main hub m16, five chairs',
     A.d.querySelectorAll('.tile').length===5 && /m16/i.test(A.d.body.innerHTML),
     'tiles='+A.d.querySelectorAll('.tile').length);
  A.close();

  /* 2. after the four files go to main: same runner, six chairs, both new games open */
  const B=boot('pindutan-run.html',{afterUpload:true});
  await sleep(600);
  const tiles=B.d.querySelectorAll('.tile').length;
  const names=[...B.d.querySelectorAll('.tile .name')].map(n=>n.textContent.trim());
  ok('after upload: six chairs', tiles===6, 'tiles='+tiles);
  ok('after upload: hub reads m17', /m17/i.test(B.d.body.innerHTML));
  ok('after upload: 8 Ballers under Armstrong',
     names.indexOf('8 Ballers')===names.indexOf('Armstrong')+1, names.join(' / '));
  ok('after upload: no errors', B.errors.length===0, B.errors.slice(0,2).join(' | '));

  B.d.getElementById('pwInput').value='kupal'; B.d.getElementById('pwBtn').click();
  await sleep(250);
  B.d.getElementById('tile-ballers').click();
  await sleep(500);
  ok('after upload: 8 Ballers opens from main',
     /8 BALLERS/i.test(B.d.title)||B.d.body.innerHTML.length>40000,
     'title='+B.d.title+' len='+B.d.body.innerHTML.length);
  ok('after upload: it came from main, not a local file',
     B.hits.some(h=>h===MAIN+'/8-ballers.html'), B.hits.filter(h=>/ballers/.test(h)).join(' , '));
  ok('after upload: no errors in the game', B.errors.length===0, B.errors.slice(0,2).join(' | '));
  B.close();

  /* 3. and the hub on its own, with nothing beside it, from main's new feed */
  const C=boot('pindutan.html',{afterUpload:true});
  await sleep(400);
  ok('hub alone: six chairs from main', C.d.querySelectorAll('.tile').length===6,
     'tiles='+C.d.querySelectorAll('.tile').length);
  C.d.getElementById('pwInput').value='kupal'; C.d.getElementById('pwBtn').click();
  await sleep(250);
  C.d.getElementById('tile-armstrong').click();
  await sleep(700);
  ok('hub alone: Armstrong from main', /Kingdom Rush/i.test(C.d.title), C.d.title);
  ok('hub alone: no errors', C.errors.length===0, C.errors.slice(0,2).join(' | '));
  C.close();

  console.log(fails===0?'ALL GOOD':fails+' FAILURES');
  process.exit(fails?1:0);
})();
