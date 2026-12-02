const fs=require('fs');const {JSDOM,VirtualConsole}=require('jsdom');
const ROOT='/home/user/Gretsanti';
const vc=new VirtualConsole();const errors=[];
vc.on('jsdomError',e=>errors.push(e.message.split('\n')[0]));
let ctx=new Proxy({},{get(t,p){if(p in t)return t[p];if(p==='createLinearGradient'||p==='createRadialGradient')return()=>({addColorStop(){}});if(p==='measureText')return()=>({width:8});return(...a)=>ctx;},set(t,p,v){t[p]=v;return true;}});
const hits=[];
const dom=new JSDOM(fs.readFileSync(ROOT+'/pindutan.html','utf8'),{url:'http://localhost:8000/pindutan.html',runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){
  w.HTMLCanvasElement.prototype.getContext=()=>ctx; w.requestAnimationFrame=()=>0;
  w.AudioContext=function(){return new Proxy({},{get:()=>()=>undefined,set:()=>true});};
  w.fetch=(raw)=>{ const u=String(raw).split('?')[0]; hits.push(u);
    if(/pindutan-build\.json$/.test(u)) return Promise.resolve({ok:true,status:200,text:()=>Promise.resolve(fs.readFileSync('/home/user/Gretsanti/labs/pindutan-build.json','utf8'))});
    if(/^\//.test(u)) return Promise.resolve({ok:false,status:404,text:()=>Promise.resolve('')});
    if(/pindutan\.html$/.test(u)) return Promise.resolve({ok:true,status:200,text:()=>Promise.resolve(fs.readFileSync(ROOT+'/pindutan.html','utf8'))});
    const f=ROOT+'/'+u.replace(/^\.\//,'');
    if(fs.existsSync(f)) return Promise.resolve({ok:true,status:200,text:()=>Promise.resolve(fs.readFileSync(f,'utf8'))});
    return Promise.resolve({ok:false,status:404,text:()=>Promise.resolve('')});
  };
}});
const d=dom.window.document;
setTimeout(()=>{
  d.getElementById('pwInput').value='kupal'; d.getElementById('pwBtn').click();
  setTimeout(()=>{
    d.getElementById('tile-armstrong').click();
    setTimeout(()=>{
      console.log('title:',d.title);
      console.log('note:',d.getElementById('note')?d.getElementById('note').textContent:'(gone)');
      console.log('bar:',d.getElementById('bar')?d.getElementById('bar').style.width:'(gone)');
      console.log('hits:',hits.filter(h=>/armstrong/.test(h)).join(' , '));
      console.log('errors:',errors.slice(0,3).join(' | ')||'none');
      console.log('body starts:',d.body.innerHTML.slice(0,120).replace(/\s+/g,' '));
      process.exit(0);
    },4000);
  },400);
},400);
