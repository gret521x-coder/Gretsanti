/* The one-file switch.
   Upload upload-to-main/temp/labs/pindutan-build.json to main/labs/ and the runner the
   user shared (unchanged, nothing beside it) opens the six-chair hub on the branch.
   This mocks exactly that: main's feed = the temp feed, branch files = this checkout. */
const fs=require('fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const ROOT='/home/user/Gretsanti';
const BR='https://raw.githubusercontent.com/gret521x-coder/Gretsanti/arena/893d9bb9-gretsanti';
const MAIN='https://raw.githubusercontent.com/gret521x-coder/Gretsanti/main';
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}
const read=f=>fs.readFileSync(ROOT+'/'+f,'utf8');
const TEMP=read('upload-to-main/temp/labs/pindutan-build.json');

function boot(page,opts){
  opts=opts||{};
  const errors=[],hits=[];
  const vc=new VirtualConsole();
  vc.on('jsdomError',e=>errors.push(e.message.split('\n')[0]));vc.on('error',m=>errors.push('err:'+m));
  const ctx=new Proxy({},{get(t,p){if(p in t)return t[p];if(p==='createLinearGradient'||p==='createRadialGradient')return()=>({addColorStop(){}});if(p==='measureText')return()=>({width:8});return(...a)=>ctx;},set(t,p,v){t[p]=v;return true;}});
  const dom=new JSDOM(read(page),{url:'https://aidekupal.unaux.com/'+page,runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){
    w.HTMLCanvasElement.prototype.getContext=()=>ctx;
    w.requestAnimationFrame=()=>0;
    w.AudioContext=function(){return new Proxy({},{get:()=>()=>undefined,set:()=>true});};
    w.fetch=(raw)=>{
      const url=String(raw).split('?')[0];
      hits.push(url);
      const pick=(u,body)=>url===u?{ok:true,status:200,text:()=>Promise.resolve(body)}:null;
      let r=null;
      /* main, after the single upload */
      r=r||pick(MAIN+'/labs/pindutan-build.json',TEMP);
      /* the branch keeps its own files, exactly as pushed */
      r=r||pick(BR+'/labs/pindutan-build.json',read('labs/pindutan-build.json'));
      r=r||pick(BR+'/pindutan.html',read('pindutan.html'));
      r=r||pick(BR+'/armstrong.html',read('armstrong.html'));
      r=r||pick(BR+'/8-ballers.html',read('8-ballers.html'));
      if(!r) return Promise.resolve({ok:false,status:404,text:()=>Promise.resolve('')});
      return Promise.resolve(r);
    };
  }});
  return {w:dom.window,d:dom.window.document,errors,hits,close:()=>dom.window.close()};
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

(async()=>{
  const A=boot('pindutan-run.html');
  await sleep(600);
  ok('runner asked main for the feed', A.hits.some(h=>h===MAIN+'/labs/pindutan-build.json'), A.hits.slice(0,2).join(' , '));
  ok('runner opened the hub the feed names', A.hits.some(h=>h===BR+'/pindutan.html'));
  const tiles=A.d.querySelectorAll('.tile').length;
  const names=[...A.d.querySelectorAll('.tile .name')].map(n=>n.textContent.trim());
  ok('six chairs', tiles===6, 'tiles='+tiles);
  ok('hub reads m17', /m17/i.test(A.d.body.innerHTML));
  ok('8 Ballers under Armstrong', names.indexOf('8 Ballers')===names.indexOf('Armstrong')+1, names.join(' / '));
  ok('no errors', A.errors.length===0, A.errors.slice(0,2).join(' | '));

  A.d.getElementById('pwInput').value='kupal'; A.d.getElementById('pwBtn').click();
  await sleep(250);
  A.d.getElementById('tile-ballers').click();
  await sleep(500);
  ok('8 Ballers opens', /8 BALLERS/i.test(A.d.title)||A.d.body.innerHTML.length>40000, 'title='+A.d.title+' len='+A.d.body.innerHTML.length);
  ok('8 Ballers came from the branch file', A.hits.some(h=>h===BR+'/8-ballers.html'), A.hits.filter(h=>/ballers/.test(h)).join(' , '));
  ok('no errors in the game', A.errors.length===0, A.errors.slice(0,2).join(' | '));
  A.close();

  const B=boot('pindutan-run.html');
  await sleep(600);
  B.d.getElementById('pwInput').value='kupal'; B.d.getElementById('pwBtn').click();
  await sleep(250);
  B.d.getElementById('tile-armstrong').click();
  await sleep(700);
  ok('Armstrong opens', /Kingdom Rush/i.test(B.d.title), B.d.title);
  ok('no errors on armstrong', B.errors.length===0, B.errors.slice(0,2).join(' | '));
  B.close();

  console.log(fails===0?'ALL GOOD':fails+' FAILURES');
  process.exit(fails?1:0);
})();
