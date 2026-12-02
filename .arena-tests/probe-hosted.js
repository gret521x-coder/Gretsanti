const fs=require('fs');const {JSDOM,VirtualConsole}=require('jsdom');
const ROOT='/home/user/Gretsanti';
const BR='https://raw.githubusercontent.com/gret521x-coder/Gretsanti/arena/893d9bb9-gretsanti';
const MAIN='https://raw.githubusercontent.com/gret521x-coder/Gretsanti/main';
const vc=new VirtualConsole();const hits=[];const errors=[];
vc.on('jsdomError',e=>errors.push(e.message.split('\n')[0]));
let ctx=new Proxy({},{get(t,p){if(p in t)return t[p];if(p==='createLinearGradient'||p==='createRadialGradient')return()=>({addColorStop(){}});if(p==='measureText')return()=>({width:8});return(...a)=>ctx;},set(t,p,v){t[p]=v;return true;}});
const dom=new JSDOM(fs.readFileSync(ROOT+'/pindutan.html','utf8'),{url:'https://aidekupal.unaux.com/pindutan.html',runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){
  w.HTMLCanvasElement.prototype.getContext=()=>ctx; w.requestAnimationFrame=()=>0;
  w.AudioContext=function(){return new Proxy({},{get:()=>()=>undefined,set:()=>true});};
  w.fetch=(raw)=>{ const u=String(raw).split('?')[0]; hits.push(u);
    const pick=(pre,body)=> u.indexOf(pre)===0 ? {ok:true,status:200,text:()=>Promise.resolve(body)} : null;
    let r=pick(BR+'/labs/pindutan-build.json', fs.readFileSync(ROOT+'/labs/pindutan-build.json','utf8'));
    r=r||pick(BR+'/pindutan.html', fs.readFileSync(ROOT+'/pindutan.html','utf8'));
    r=r||pick(BR+'/8-ballers.html', fs.readFileSync(ROOT+'/8-ballers.html','utf8'));
    r=r||pick(MAIN+'/labs/pindutan-build.json', fs.readFileSync('/tmp/feed-main.json','utf8'));
    r=r||pick(MAIN+'/pindutan.html', fs.readFileSync('/tmp/main-pindutan.html','utf8'));
    return Promise.resolve(r||{ok:false,status:404,text:()=>Promise.resolve('')});
  };
}});
const d=dom.window.document;
setTimeout(()=>{
  d.getElementById('pwInput').value='kupal'; d.getElementById('pwBtn').click();
  setTimeout(()=>{
    d.getElementById('tile-ballers').click();
    setTimeout(()=>{
      console.log('title:',d.title);
      console.log('note:',d.getElementById('note')?d.getElementById('note').textContent:'(gone)');
      console.log('all hits:',hits.filter(h=>/ballers|build\.json/.test(h)).join(' , '));
      console.log('errors:',errors.slice(0,2).join(' | ')||'none');
      process.exit(0);
    },2500);
  },300);
},300);
