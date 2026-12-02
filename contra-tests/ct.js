/* ct.js — boot a real KONTRA page in jsdom with a real 2D canvas.
   The game draws through @napi-rs/canvas so pixel and transform bugs show up,
   and a fake mqtt module lets two pages meet over an in-process bus.
   Usage:  const {boot,pump,bus}=require('./ct.js'); */
const fs=require('fs');
const path=require('path');
const NM=path.join(__dirname,'..','.arena-tests','node_modules');
const {createCanvas}=require(path.join(NM,'@napi-rs/canvas'));
const {JSDOM,VirtualConsole}=require(path.join(NM,'jsdom'));

const DEFAULT_HTML=fs.readFileSync(path.join(__dirname,'..','contra.html'),'utf8');

/* ---- a shared broker for every page in this process ---- */
const bus={clients:[],byName:{},log:[]};
function makeMqtt(){
  return {
    connect(url,opts){
      const c={
        url,opts,subs:new Set(),handlers:{},connected:false,
        on(ev,cb){ (this.handlers[ev]=this.handlers[ev]||[]).push(cb); },
        emit(ev,...a){ (this.handlers[ev]||[]).forEach(f=>f(...a)); },
        subscribe(t){ this.subs.add(t); },
        unsubscribe(t){ this.subs.delete(t); },
        publish(topic,payload){
          bus.log.push({topic,size:String(payload).length,from:opts&&opts.clientId});
          bus.clients.forEach(cl=>{
            if(!cl.subs.has(topic)) return;
            setTimeout(()=>cl.emit('message',topic,Buffer.from(String(payload))),1);
          });
        },
        end(){ bus.clients.splice(bus.clients.indexOf(this),1); }
      };
      bus.clients.push(c);
      bus.byName[opts.clientId]=c;
      setTimeout(()=>{ c.connected=true; c.emit('connect'); },1);
      return c;
    }
  };
}
function resetBus(){ bus.clients.length=0; bus.log.length=0; for(const k in bus.byName) delete bus.byName[k]; }

function boot(opts){
  opts=opts||{};
  /* opts.file lets a test boot any page that ships next to contra.html — c12 opens the
     labs mirror the Alpha hub fetches, at the address the hub fetches it from */
  const HTML=opts.file?fs.readFileSync(path.join(__dirname,'..',opts.file),'utf8'):DEFAULT_HTML;
  const errors=[];
  const vc=new VirtualConsole();
  vc.on('jsdomError',e=>errors.push(e.message.split('\n').slice(0,2).join(' ')));
  vc.on('error',(...a)=>errors.push('console.error '+a.join(' ')));
  const canvas=createCanvas(480,270);
  const g=canvas.getContext('2d');
  const dom=new JSDOM(HTML,{url:opts.url||'http://localhost/contra.html',runScripts:'dangerously',
    virtualConsole:vc,pretendToBeVisual:true,
    beforeParse(w){
      w.__mqtt=makeMqtt();
      w.mqtt=w.__mqtt;            /* the page checks window.mqtt */
      const realCreate=w.document.createElement.bind(w.document);
      w.document.createElement=t=>String(t).toLowerCase()==='canvas'?createCanvas(4,4):realCreate(t);
      w.requestAnimationFrame=()=>0;         /* the loop is driven by the test */
      w.AudioContext=function(){
        return new Proxy({currentTime:0,destination:{}},{
          get(t,p){ return p in t?t[p]:(...a)=>({connect(){},start(){},stop(){},
            gain:{value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}},
            frequency:{value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}}}); },
          set(t,p,v){ t[p]=v; return true; }
        });
      };
    }});
  const w=dom.window,d=w.document;
  /* the page's own <canvas id="game"> gets the real 2D context */
  const game=d.getElementById('game');
  game.width=480; game.height=270;
  game.getContext=()=>g;
  game.getBoundingClientRect=()=>({left:0,top:0,width:480,height:270,right:480,bottom:270,x:0,y:0});
  const K=w.Kontra;
  if(!K){ throw new Error('no Kontra export: '+errors.join(' | ')); }
  if(!K.STAGE) K.boot();
  return {
    K,w,d,g,canvas,errors,dom,
    step(n,dt){ n=n||1; for(let i=0;i<n;i++) K.stepFrame(dt||1/60); },
    render(){ K.render(); },
    px(x,y){ const p=g.getImageData(Math.round(x),Math.round(y),1,1).data; return [p[0],p[1],p[2],p[3]]; },
    close(){ try{ dom.window.close(); }catch(e){} }
  };
}
function pump(ms){ return new Promise(r=>setTimeout(r,ms||30)); }

module.exports={boot,pump,bus,resetBus,createCanvas};
