const fs=require('fs');const {JSDOM,VirtualConsole}=require('jsdom');
const RUN=fs.readFileSync('/tmp/arena-coding-uploads/pindutan-run.html','utf8');
const FEED=fs.readFileSync('/tmp/feed.json','utf8');
const GAME=fs.readFileSync('/tmp/main-pindutan.html','utf8');
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}

function boot(mode){
  const errors=[];const vc=new VirtualConsole();
  vc.on('jsdomError',e=>errors.push(e.message.split('\n')[0]));vc.on('error',m=>errors.push('err:'+m));
  let ctx=new Proxy({},{get(t,p){if(p in t)return t[p];if(p==='createLinearGradient'||p==='createRadialGradient')return()=>({addColorStop(){}});if(p==='measureText')return()=>({width:8});return(...a)=>ctx;},set(t,p,v){t[p]=v;return true;}});
  const dom=new JSDOM(RUN,{url:'http://aidekupal.unaux.com/pindutan-run.html',runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){
    w.HTMLCanvasElement.prototype.getContext=()=>ctx;
    w.requestAnimationFrame=()=>0; w.AudioContext=function(){return new Proxy({},{get:()=>()=>undefined,set:()=>true});};
    const reply=(url)=>{
      if(/pindutan-build\.json/.test(url)) return FEED;
      if(/pindutan\.html/.test(url)) return GAME;
      return null;
    };
    if(mode==='fail'){
      w.fetch=()=>Promise.reject(new Error('offline'));
      w.XMLHttpRequest=function(){ const self=this; this.open=function(){}; this.send=function(){ setTimeout(function(){ self.onerror && self.onerror(); },0); }; };
    } else if(mode==='no-fetch'){   /* only XHR available */
      w.fetch=undefined;
      w.XMLHttpRequest=function(){
        const self=this; this.open=function(m,u){ self.url=u; }; this.send=function(){
          const body=reply(self.url);
          setTimeout(()=>{ if(body==null){ self.status=404; self.onload&&self.onload(); } else { self.status=200; self.responseText=body; self.onload&&self.onload(); } },0);
        };
      };
    } else {
      w.fetch=(url)=>Promise.resolve({ok:reply(url)!=null,status:reply(url)!=null?200:404,text:()=>Promise.resolve(reply(url)||'')});
      w.XMLHttpRequest=function(){ this.open=function(){}; this.send=function(){ setTimeout(()=>{ this.status=404; this.onerror&&this.onerror(); },0); }; };
    }
  }});
  return {w:dom.window,d:dom.window.document,errors,close:()=>dom.window.close()};
}

(async()=>{
 /* ---------- happy path with the real main-branch feed ---------- */
 const A=boot('ok');
 await new Promise(r=>setTimeout(r,120));
 ok('the game took over the page (its own title wins)', /Alpha|Pindutan/i.test(A.d.title), A.d.title);
 const body=A.d.body.innerHTML;
 ok('game html replaced the runner', body.length>20000 && !/Looking for the newest build/.test(body), 'len='+body.length);
 ok('game markers present', /SELF-UPDATE/.test(body) || /PINDUTAN/.test(body));
 ok('no js errors on the happy path', A.errors.length===0, A.errors.slice(0,2).join(' | '));
 A.close();

 /* ---------- fetch missing, XHR works ---------- */
 const B=boot('no-fetch');
 await new Promise(r=>setTimeout(r,150));
 ok('works with XHR only', /Alpha|Pindutan/i.test(B.d.title), B.d.title);
 ok('XHR path no errors', B.errors.length===0, B.errors.slice(0,2).join(' | '));
 B.close();

 /* ---------- network down ---------- */
 const C=boot('fail');
 await new Promise(r=>setTimeout(r,150));
 ok('failure screen shown', /Could not get the newest build/.test(C.d.getElementById('line').textContent), C.d.getElementById('line').textContent);
 ok('retry + hosted buttons appear', C.d.getElementById('again').hidden===false && C.d.getElementById('hosted').hidden===false);
 ok('hint explains', /signal|repo|refused|offline/i.test(C.d.getElementById('hint').textContent), C.d.getElementById('hint').textContent.slice(0,60));
 ok('failure path no uncaught errors', C.errors.filter(e=>!/Could not get/i.test(e)).length===0, C.errors.slice(0,2).join(' | '));
 C.close();

 console.log(fails===0?'ALL GOOD':fails+' FAILURES');
 process.exitCode=fails?1:0; process.exit(process.exitCode);
})();
