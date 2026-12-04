const fs=require('fs');const {JSDOM,VirtualConsole}=require('jsdom');
const HUB=fs.readFileSync('/home/user/Gretsanti/pindutan.html','utf8');
const BALL=fs.readFileSync('/home/user/Gretsanti/8-ballers.html','utf8');
const ARM=fs.readFileSync('/home/user/Gretsanti/armstrong.html','utf8');
const FEED=fs.readFileSync('/tmp/feed.json','utf8');
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}

function boot(cfg){
  const errors=[];const fetched=[];const vc=new VirtualConsole();
  vc.on('jsdomError',e=>errors.push(e.message.split('\n')[0]));vc.on('error',m=>errors.push('err:'+m));
  let ctx=new Proxy({},{get(t,p){if(p in t)return t[p];if(p==='createLinearGradient'||p==='createRadialGradient')return()=>({addColorStop(){}});if(p==='measureText')return()=>({width:8});return(...a)=>ctx;},set(t,p,v){t[p]=v;return true;}});
  const dom=new JSDOM(HUB,{url:(cfg&&cfg.base)||'http://localhost:8000/pindutan.html',runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){
    w.HTMLCanvasElement.prototype.getContext=()=>ctx;
    w.requestAnimationFrame=()=>0;
    w.AudioContext=function(){return new Proxy({},{get:()=>()=>undefined,set:()=>true});};
    w.fetch=(url)=>{
      fetched.push(url);
      const hit=(test,body)=>/\.html|json/.test(url)&&url.indexOf(test)>=0?body:null;
      if(url.indexOf('pindutan-build.json')>=0) return Promise.resolve({ok:true,status:200,text:()=>Promise.resolve(FEED)});
      if(url.indexOf('8-ballers.html')>=0){
        if(cfg && cfg.missingLocal && /^\.\//.test(url)===false===false && !/^http/.test(url)) return Promise.resolve({ok:false,status:404,text:()=>Promise.resolve('')});
        if(cfg && cfg.noLocal && !/^http/.test(url)) return Promise.resolve({ok:false,status:404,text:()=>Promise.resolve('')});
        return Promise.resolve({ok:true,status:200,text:()=>Promise.resolve(BALL)});
      }
      if(url.indexOf('armstrong.html')>=0){
        if(cfg && cfg.noLocal && !/^http/.test(url)) return Promise.resolve({ok:false,status:404,text:()=>Promise.resolve('')});
        return Promise.resolve({ok:true,status:200,text:()=>Promise.resolve(ARM)});
      }
      if(url.indexOf('/pindutan.html')>=0) return Promise.resolve({ok:true,status:200,text:()=>Promise.resolve(HUB)});
      return Promise.resolve({ok:false,status:404,text:()=>Promise.resolve('')});
    };
  }});
  return {w:dom.window,d:dom.window.document,errors,fetched,close:()=>dom.window.close()};
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

(async()=>{
 /* ---- structure ---- */
 const A=boot();
 await sleep(60);
 const tiles=[...A.d.querySelectorAll('.tile')];
 ok('seven chairs on the hub', tiles.length===7, 'tiles='+tiles.length);
 const names=tiles.map(t=>t.querySelector('.name').textContent);
 ok('Armstrong is still called Armstrong', names.includes('Armstrong'), names.join(' / '));
 ok('8 Ballers sits directly under Armstrong', names.indexOf('8 Ballers')===names.indexOf('Armstrong')+1, names.join(' / '));
 ok('hub tag is m19', /m19/.test(A.d.getElementById('deckBuild').textContent), A.d.getElementById('deckBuild').textContent);
ok('the fourth chair is Counter', /Counter/.test(A.d.getElementById('tile-counter').textContent) && !A.d.getElementById('tile-fortress'));
ok('seven chairs, none of them empty', A.d.querySelectorAll('.tile').length === 7 && A.d.querySelectorAll('.tile.tbd').length === 0);
ok('the seventh is 2048', /2048/.test(A.d.getElementById('tile-game2048').textContent));
 ok('no deck swap against the older feed', /newest|just updated/.test(A.d.getElementById('deckState').textContent), A.d.getElementById('deckState').textContent);
 ok('gate asks for the password on load', A.d.getElementById('gate').classList.contains('open'));

 /* password */
 A.d.getElementById('pwInput').value='kupal';
 A.d.getElementById('pwBtn').click();
 await sleep(150);
 ok('kupal opens the gate', !A.d.getElementById('gate').classList.contains('open'), A.d.getElementById('pwError').textContent);

 /* ---- open 8 Ballers: local copy first ---- */
 A.d.getElementById('tile-ballers').click();
 await sleep(250);
 const body=A.d.body.innerHTML;
 ok('8 ballers opened from the file next door', /8 BALLERS/.test(body) && body.length>40000, 'len='+body.length);
 ok('the hub asked the local file first', A.fetched.some(u=>/^\.\/8-ballers\.html/.test(u)), A.fetched.filter(u=>/8-ballers/.test(u)).join(' , '));
 ok('no errors opening 8 ballers', A.errors.length===0, A.errors.slice(0,2).join(' | '));
 A.close();

 /* ---- 8 Ballers falls back to GitHub when the local file is missing ---- */
 const B=boot({noLocal:true});
 await sleep(60);
 B.d.getElementById('pwInput').value='kupal'; B.d.getElementById('pwBtn').click();
 await sleep(150);
 B.d.getElementById('tile-ballers').click();
 await sleep(300);
 ok('falls back to the repo copy', /8 BALLERS/.test(B.d.body.innerHTML), 'len='+B.d.body.innerHTML.length);
 ok('fallback had no errors', B.errors.length===0, B.errors.slice(0,2).join(' | '));
 B.close();

 /* ---- Armstrong chair opens the new build ---- */
 const C=boot();
 await sleep(60);
 C.d.getElementById('pwInput').value='kupal'; C.d.getElementById('pwBtn').click();
 await sleep(150);
 C.d.getElementById('tile-armstrong').click();
 await sleep(600);
 const abody=C.d.body.innerHTML;
 ok('armstrong opened the new Kingdom Rush build', /Kingdom Rush/i.test(C.d.title) || /Kingdom Rush/i.test(abody), C.d.title);
 ok('armstrong came from the local file first', C.fetched.some(u=>/^\.\/armstrong\.html/.test(u)));
 ok('no errors opening armstrong', C.errors.length===0, C.errors.slice(0,2).join(' | '));
 C.close();

 /* ---- wrong password still refused ---- */
 const D=boot();
 await sleep(60);
 D.d.getElementById('pwInput').value='nope'; D.d.getElementById('pwBtn').click();
 await sleep(150);
 ok('wrong password refused', D.d.getElementById('gate').classList.contains('open') && /Wrong password/.test(D.d.getElementById('pwError').textContent), D.d.getElementById('pwError').textContent);
 D.close();

 console.log(fails===0?'ALL GOOD':fails+' FAILURES');
 process.exitCode=fails?1:0; process.exit(process.exitCode);
})();
