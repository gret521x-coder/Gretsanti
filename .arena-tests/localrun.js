const fs=require('fs');const fsp=require('fs/promises');const {JSDOM,VirtualConsole}=require('jsdom');
const ROOT='/home/user/Gretsanti';
const BASE='http://localhost:8000/';
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}
function resolve(url){
  if(/^https?:/.test(url)) return null;
  const clean=url.split('?')[0].replace(/^\.\//,'');
  return clean;
}
function boot(page){
  const errors=[];const hits=[];const vc=new VirtualConsole();
  vc.on('jsdomError',e=>errors.push(e.message.split('\n')[0]));vc.on('error',m=>errors.push('err:'+m));
  let ctx=new Proxy({},{get(t,p){if(p in t)return t[p];if(p==='createLinearGradient'||p==='createRadialGradient')return()=>({addColorStop(){}});if(p==='measureText')return()=>({width:8});return(...a)=>ctx;},set(t,p,v){t[p]=v;return true;}});
  const dom=new JSDOM(fs.readFileSync(ROOT+'/'+page,'utf8'),{url:BASE+page,runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){
    w.HTMLCanvasElement.prototype.getContext=()=>ctx;
    w.requestAnimationFrame=()=>0;
    w.AudioContext=function(){return new Proxy({},{get:()=>()=>undefined,set:()=>true});};
    w.fetch=(raw)=>{
      const rel=resolve(raw);
      hits.push(rel||raw);
      if(rel===null) return Promise.resolve({ok:false,status:404,text:()=>Promise.resolve('')});
      const file=ROOT+'/'+rel;
      if(!fs.existsSync(file)) return Promise.resolve({ok:false,status:404,text:()=>Promise.resolve('')});
      return Promise.resolve({ok:true,status:200,text:()=>fsp.readFile(file,'utf8')});
    };
  }});
  return {w:dom.window,d:dom.window.document,errors,hits,close:()=>dom.window.close()};
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const A=boot('pindutan-run-local.html');
  await sleep(250);
  ok('local runner read the canonical feed', A.hits.some(h=>/labs\/pindutan-build\.json$/.test(h)), A.hits.join(' , '));
  ok('local runner fetched the local hub', A.hits.some(h=>/pindutan\.html$/.test(h)));
  ok('the six-chair hub took over', A.d.querySelectorAll('.tile').length===6, 'tiles='+A.d.querySelectorAll('.tile').length);
  ok('hub says m17', /m17/.test(A.d.getElementById('deckBuild')?A.d.getElementById('deckBuild').textContent:'') || /m17/.test(A.d.body.innerHTML), A.d.getElementById('deckBuild')&&A.d.getElementById('deckBuild').textContent);
  const names=[...A.d.querySelectorAll('.tile .name')].map(n=>n.textContent);
  ok('8 Ballers sits under Armstrong', names.indexOf('8 Ballers')===names.indexOf('Armstrong')+1, names.join(' / '));
  ok('no errors in the local run', A.errors.length===0, A.errors.slice(0,2).join(' | '));

  /* the gate, then the new game, all from the folder */
  A.d.getElementById('pwInput').value='kupal';
  A.d.getElementById('pwBtn').click();
  await sleep(200);
  A.d.getElementById('tile-ballers').click();
  await sleep(300);
  ok('8 Ballers opened from the folder', /8 BALLERS/.test(A.d.body.innerHTML), 'len='+A.d.body.innerHTML.length);
  ok('asked for 8-ballers.html locally', A.hits.some(h=>/^8-ballers\.html$/.test(h)));
  ok('no errors after opening the game', A.errors.length===0, A.errors.slice(0,2).join(' | '));
  A.close();

  console.log(fails===0?'ALL GOOD':fails+' FAILURES');
  process.exitCode=fails?1:0; process.exit(process.exitCode);
})();
