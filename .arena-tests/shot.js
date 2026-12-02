const fs=require('fs');
const {createCanvas}=require('@napi-rs/canvas');
const {JSDOM,VirtualConsole}=require('jsdom');
const HTML=fs.readFileSync('/home/user/Gretsanti/8-ballers.html','utf8');
const errors=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message.split('\n')[0]));vc.on('error',m=>errors.push('err:'+m));
const real=createCanvas(1000,500);
const ctx=real.getContext('2d');
const dom=new JSDOM(HTML,{url:'http://localhost/8-ballers.html',runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){
  w.HTMLCanvasElement.prototype.getContext=()=>ctx;
  w.AudioContext=function(){return new Proxy({},{get:()=>()=>({}),set:()=>true});};
  w.__raf=[]; w.requestAnimationFrame=cb=>{ w.__raf.push(cb); return w.__raf.length; };
}});
const w=dom.window,d=w.document,P=w.Pool8;
P.setAutoCpu(false);
P.newMatch('cpu');
P.showView('game');
const cvEl=d.getElementById('table'); cvEl.width=1000; cvEl.height=Math.round(1000*(500+2*P.INSET)/(1000+2*P.INSET));
P.state.turn=0;
// fake a pointer aim so the guide draws: use the exposed shooter path
w.eval && 0;
const cv=cvEl;
cv.getBoundingClientRect=()=>({left:0,top:0,width:1000,height:cvEl.height,right:1000,bottom:cvEl.height});
cv.dispatchEvent(new w.MouseEvent('pointerdown',{clientX:300,clientY:250,bubbles:true}));
cv.dispatchEvent(new w.MouseEvent('pointermove',{clientX:700,clientY:210,bubbles:true}));
// run one frame to render
const cb=w.__raf[0]; cb(16.7);
fs.writeFileSync('/tmp/pool-aim.png', real.toBuffer('image/png'));
// take a shot and render after
cv.dispatchEvent(new w.MouseEvent('pointerup',{clientX:700,clientY:210,bubbles:true}));
P.settle();
cb(33.4);
fs.writeFileSync('/tmp/pool-after.png', real.toBuffer('image/png'));
console.log('errors',errors.length, errors.slice(0,3).join(' | '));
console.log('phase',P.state.phase,'shots',P.state.shots);
dom.window.close();
