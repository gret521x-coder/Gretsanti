const fs=require('fs');const {JSDOM,VirtualConsole}=require('jsdom');
const HTML=fs.readFileSync('/home/user/Gretsanti/8-ballers.html','utf8');
function boot(storage){
  const errors=[];const vc=new VirtualConsole();
  vc.on('jsdomError',e=>errors.push(e.message.split('\n')[0]));
  vc.on('error',m=>errors.push('err:'+m));
  let ctx=new Proxy({},{get(t,p){if(p in t)return t[p];if(p==='measureText')return()=>({width:8});if(p==='createLinearGradient'||p==='createRadialGradient')return()=>({addColorStop(){}});return(...a)=>ctx;},set(t,p,v){t[p]=v;return true;}});
  const dom=new JSDOM(HTML,{url:'http://localhost/8-ballers.html',runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){
    w.HTMLCanvasElement.prototype.getContext=()=>ctx;
    w.AudioContext=function(){return new Proxy({currentTime:0,destination:{}},{get:(t,p)=>(p in t?t[p]:(...a)=>({connect(){},start(){},stop(){},gain:{value:0},frequency:{value:0}})),set:(t,p,v)=>{t[p]=v;return true}});};
    w.__raf=[]; w.requestAnimationFrame=cb=>{ w.__raf.push(cb); return w.__raf.length; };
    if(storage){ for(const k in storage) w.localStorage.setItem(k,storage[k]); }
  }});
  return {dom,w:dom.window,d:dom.window.document,P:dom.window.Pool8,errors,close:()=>dom.window.close()};
}
module.exports={boot};
