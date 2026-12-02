const fs=require('fs');const {JSDOM,VirtualConsole}=require('jsdom');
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
  let ctx=new Proxy({},{get(t,p){if(p in t)return t[p];if(p==='createLinearGradient'||p==='createRadialGradient')return()=>({addColorStop(){}});if(p==='measureText')return()=>({width:8});return(...a)=>ctx;},set(t,p,v){t[p]=v;return true;}});
  const dom=new JSDOM(fs.readFileSync(ROOT+'/'+page,'utf8'),{url:'https://pindutan.example/'+page,runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){
    w.HTMLCanvasElement.prototype.getContext=()=>ctx;
    w.requestAnimationFrame=()=>0;
    w.AudioContext=function(){return new Proxy({},{get:()=>()=>undefined,set:()=>true});};
    w.fetch=(raw)=>{
      const url=String(raw).split('?')[0];
      hits.push(url);
      const pick=(prefix,file,body)=>{ if(url.indexOf(prefix)===0) return {ok:true,status:200,text:()=>Promise.resolve(body)}; return null; };
      let r=null;
      if(opts.breakBranch && url.indexOf(BR)===0) return Promise.resolve({ok:false,status:404,text:()=>Promise.resolve('')});
      r=r||pick(BR+'/labs/pindutan-build.json','',read('labs/pindutan-build.json'));
      r=r||pick(BR+'/pindutan.html','',read('pindutan.html'));
      r=r||pick(BR+'/armstrong.html','',read('armstrong.html'));
      r=r||pick(BR+'/8-ballers.html','',read('8-ballers.html'));
      if(!r && url.indexOf(MAIN+'/labs/pindutan-build.json')===0) r={ok:true,status:200,text:()=>Promise.resolve(fs.readFileSync('/tmp/feed-main.json','utf8'))};
      if(!r && url.indexOf(MAIN+'/pindutan.html')===0) r={ok:true,status:200,text:()=>Promise.resolve(fs.readFileSync('/tmp/main-pindutan.html','utf8'))};
      if(!r && /^\.\//.test(url)) {
        if(!opts.noLocal){ const f=ROOT+'/'+url.replace(/^\.\//,''); if(fs.existsSync(f)) r={ok:true,status:200,text:()=>Promise.resolve(fs.readFileSync(f,'utf8'))}; }
      }
      if(!r) return Promise.resolve({ok:false,status:404,text:()=>Promise.resolve('')});
      return Promise.resolve(r);
    };
  }});
  return {w:dom.window,d:dom.window.document,errors,hits,close:()=>dom.window.close()};
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

(async()=>{
  /* 1. the runner is the file the user shared, untouched */
  const fsx=require('fs'), crypto=require('crypto');
  const md5=crypto.createHash('md5').update(fsx.readFileSync(ROOT+'/pindutan-run.html')).digest('hex');
  ok('pindutan-run.html is the file they shared, byte for byte', md5==='18b6321145101079ddab88a6e4d14b89' && fsx.statSync(ROOT+'/pindutan-run.html').size===7289, md5+' '+fsx.statSync(ROOT+'/pindutan-run.html').size+'B');

  /* 2. and behaves exactly as it always has: main's feed, main's hub, m16, five chairs */
  const A=boot('pindutan-run.html');
  await sleep(500);
  ok('runner still asks main for the feed', A.hits.some(h=>h.indexOf(MAIN+'/labs/pindutan-build.json')===0), A.hits.filter(h=>/build\.json/.test(h)).join(' , '));
  ok('runner still opens the main hub', A.hits.some(h=>h.indexOf(MAIN+'/pindutan.html')===0), A.hits.filter(h=>/pindutan\.html/.test(h)).join(' , '));
  ok('runner unchanged: five chairs, hub m16', A.d.querySelectorAll('.tile').length===5 && /m16/i.test(A.d.body.innerHTML), 'tiles='+A.d.querySelectorAll('.tile').length);
  ok('runner load has no new errors', A.errors.length===0, A.errors.slice(0,2).join(' | '));
  A.close();

  /* 3. branch feed down -> falls back to main, never a dead end */
  const B=boot('pindutan-run.html',{breakBranch:true});
  await sleep(500);
  const bbody=B.d.body.innerHTML;
  ok('falls back to the main feed', B.hits.some(h=>h.indexOf(MAIN+'/labs/pindutan-build.json')===0), B.hits.filter(h=>/build\.json/.test(h)).join(' , '));
  ok('fallback still shows a hub', /HUB-MENU|deckBuild/.test(bbody) || B.d.querySelectorAll('.tile').length>0, 'tiles='+B.d.querySelectorAll('.tile').length);
  ok('fallback has no errors', B.errors.length===0, B.errors.slice(0,2).join(' | '));
  B.close();

  /* 4. Armstrong chair */
  const C=boot('pindutan.html');
  await sleep(300);
  C.d.getElementById('pwInput').value='kupal'; C.d.getElementById('pwBtn').click();
  await sleep(200);
  C.d.getElementById('tile-armstrong').click();
  await sleep(600);
  ok('Armstrong opens the new build', /Kingdom Rush/i.test(C.d.title), C.d.title);
  ok('no errors on armstrong', C.errors.length===0, C.errors.slice(0,2).join(' | '));
  C.close();

  /* 5. hosted case: no local files at all, the feed's branch URLs must carry it */
  const E=boot('pindutan.html',{noLocal:true});
  await sleep(300);
  E.d.getElementById('pwInput').value='kupal'; E.d.getElementById('pwBtn').click();
  await sleep(200);
  E.d.getElementById('tile-ballers').click();
  await sleep(500);
  ok('hosted case: 8 Ballers from the branch URL', /8 BALLERS/i.test(E.d.title)||E.d.body.innerHTML.length>40000, E.d.title);
  ok('hosted case used the feed address', E.hits.some(h=>h.indexOf(BR+'/8-ballers.html')===0), E.hits.filter(h=>/ballers/.test(h)).join(' , '));
  ok('hosted case no errors', E.errors.length===0, E.errors.slice(0,2).join(' | '));
  E.close();

  console.log(fails===0?'ALL GOOD':fails+' FAILURES');
  process.exitCode=fails?1:0; process.exit(process.exitCode);
})();
