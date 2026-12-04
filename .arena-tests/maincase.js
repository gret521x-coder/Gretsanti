/* Main is the only source now: the feed, the hub, the runner and every game live on main.
   Each suite below mocks main with this checkout's files — exactly what the merge puts there. */
const fs=require('fs');
const {JSDOM,VirtualConsole}=require('jsdom');
const ROOT='/home/user/Gretsanti';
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
  const dom=new JSDOM(read(page),{url:'https://aidekupal.unaux.com/'+page,runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){
    w.HTMLCanvasElement.prototype.getContext=()=>ctx;
    w.requestAnimationFrame=()=>0;
    w.AudioContext=function(){return new Proxy({},{get:()=>()=>undefined,set:()=>true});};
    w.fetch=(raw)=>{
      const url=String(raw).split('?')[0];
      hits.push(url);
      const pick=(u,body)=>url===u?{ok:true,status:200,text:()=>Promise.resolve(body)}:null;
      let r=null;
      if(!opts.hideMain){
        r=r||pick(MAIN+'/labs/pindutan-build.json',read('labs/pindutan-build.json'));
        r=r||pick(MAIN+'/pindutan.html',read('pindutan.html'));
        r=r||pick(MAIN+'/armstrong.html',read('armstrong.html'));
        r=r||pick(MAIN+'/8-ballers.html',read('8-ballers.html'));
        r=r||pick(MAIN+'/labs/armstrong-standalone.html',read('labs/armstrong-standalone.html'));
        r=r||pick(MAIN+'/labs/pindutan-v21.html',read('labs/pindutan-v21.html'));
        r=r||pick(MAIN+'/labs/chess.html',read('labs/chess.html'));
        r=r||pick(MAIN+'/labs/zuma.html',read('labs/zuma.html'));
        r=r||pick(MAIN+'/labs/counter.html',read('labs/counter.html'));
        r=r||pick(MAIN+'/labs/2048.html',read('labs/2048.html'));
        r=r||pick(MAIN+'/labs/fortress.html',read('labs/fortress.html'));
      }
      if(!r && /^\.\//.test(url) && !opts.noLocal){
        const f=ROOT+'/'+url.replace(/^\.\//,'');
        if(fs.existsSync(f)) r={ok:true,status:200,text:()=>Promise.resolve(fs.readFileSync(f,'utf8'))};
      }
      if(!r) return Promise.resolve({ok:false,status:404,text:()=>Promise.resolve('')});
      return Promise.resolve(r);
    };
  }});
  return {w:dom.window,d:dom.window.document,errors,hits,close:()=>dom.window.close()};
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const names=doc=>[...doc.querySelectorAll('.tile .name')].map(n=>n.textContent.trim());

(async()=>{
  /* 1. the runner the user kept, on a hosted page, nothing beside it */
  const A=boot('pindutan-run.html',{noLocal:true});
  await sleep(600);
  ok('runner reads main\'s feed', A.hits[0]===MAIN+'/labs/pindutan-build.json', A.hits.slice(0,2).join(' , '));
  ok('runner opens main\'s hub', A.hits.some(h=>h===MAIN+'/pindutan.html'));
  const n1=names(A.d);
  ok('six chairs', A.d.querySelectorAll('.tile').length===7, 'tiles='+A.d.querySelectorAll('.tile').length);
  ok('hub reads m19', /m19/i.test(A.d.body.innerHTML));
  ok('8 Ballers under Armstrong', n1.indexOf('8 Ballers')===n1.indexOf('Armstrong')+1, n1.join(' / '));
  ok('no errors', A.errors.length===0, A.errors.slice(0,2).join(' | '));

  A.d.getElementById('pwInput').value='kupal'; A.d.getElementById('pwBtn').click();
  await sleep(250);
  A.d.getElementById('tile-ballers').click();
  await sleep(500);
  ok('8 Ballers opens from main', A.hits.some(h=>h===MAIN+'/8-ballers.html') && (/8 BALLERS/i.test(A.d.title)||A.d.body.innerHTML.length>40000), 'title='+A.d.title);
  ok('no errors in the game', A.errors.length===0, A.errors.slice(0,2).join(' | '));
  A.close();

  /* 2. Armstrong, same page */
  const B=boot('pindutan-run.html',{noLocal:true});
  await sleep(600);
  B.d.getElementById('pwInput').value='kupal'; B.d.getElementById('pwBtn').click();
  await sleep(250);
  B.d.getElementById('tile-armstrong').click();
  await sleep(800);
  ok('Armstrong opens from main', B.hits.some(h=>h===MAIN+'/armstrong.html') && /Kingdom Rush/i.test(B.d.title), B.d.title);
  ok('no errors on armstrong', B.errors.length===0, B.errors.slice(0,2).join(' | '));
  B.close();

  /* 3. the hub opened on its own, hosted, nothing beside it */
  const C=boot('pindutan.html',{noLocal:true});
  await sleep(400);
  ok('hub alone: six chairs', C.d.querySelectorAll('.tile').length===7, 'tiles='+C.d.querySelectorAll('.tile').length);
  C.d.getElementById('pwInput').value='kupal'; C.d.getElementById('pwBtn').click();
  await sleep(250);
  C.d.getElementById('tile-ballers').click();
  await sleep(500);
  ok('hub alone: 8 Ballers from main', C.hits.some(h=>h===MAIN+'/8-ballers.html'), C.hits.filter(h=>/ballers/.test(h)).join(' , '));
  ok('hub alone: no errors', C.errors.length===0, C.errors.slice(0,2).join(' | '));
  C.close();

  /* 4. a folder copy still opens the file next door first */
  const D=boot('pindutan.html');
  await sleep(300);
  D.d.getElementById('pwInput').value='kupal'; D.d.getElementById('pwBtn').click();
  await sleep(200);
  D.d.getElementById('tile-ballers').click();
  await sleep(400);
  ok('folder copy opens ./8-ballers.html first', D.hits.some(h=>/^\.\/8-ballers\.html$/.test(h)), D.hits.filter(h=>/ballers/.test(h)).join(' , '));
  D.close();

  /* 5. the gate still holds */
  const E=boot('pindutan.html');
  await sleep(300);
  E.d.getElementById('pwInput').value='mali'; E.d.getElementById('pwBtn').click();
  await sleep(200);
  ok('wrong password refused', /Wrong password/i.test(E.d.body.innerHTML), (E.d.querySelector('#pwError')||{}).textContent);
  ok('no game opened on a wrong password', E.hits.filter(h=>/armstrong|ballers|pindutan-v21/.test(h)).length===0);
  E.close();

  /* 6. every chair the feed names is a whole file that is actually there */
  const feed=JSON.parse(read('labs/pindutan-build.json'));
  const chairs={arena:'build',chess:'chessBuild',three:'threeBuild',counter:'counterBuild',armstrong:'armstrongBuild',ballers:'ballersBuild',game2048:'game2048Build'};
  for(const [urlField,buildField] of Object.entries(chairs)){
    const url=String(feed[urlField]||''), tag=String(feed[buildField]||'');
    const path=url.replace(MAIN+'/','');
    const there=url.startsWith(MAIN+'/') && fs.existsSync(ROOT+'/'+path);
    const size=there?fs.statSync(ROOT+'/'+path).size:0;
    ok('feed chair '+urlField+' → '+path+' ('+tag+')', there && size>20000 && tag.length>0, size+' B');
  }
  ok('feed says menuBuild m19', feed.menuBuild==='m19', feed.menuBuild);

  console.log(fails===0?'ALL GOOD':fails+' FAILURES');
  process.exit(fails?1:0);
})();
