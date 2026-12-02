const fs=require('fs');const {JSDOM,VirtualConsole}=require('jsdom');
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}
function boot(file,storage){
  const errors=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message.split('\n')[0]));vc.on('error',m=>errors.push('err:'+m));
  let ctx=new Proxy({},{get(t,p){if(p in t)return t[p];if(p==='createLinearGradient'||p==='createRadialGradient')return()=>({addColorStop(){}});return(...a)=>ctx;},set(t,p,v){t[p]=v;return true;}});
  const dom=new JSDOM(fs.readFileSync(file,'utf8'),{url:'http://aidekupal.unaux.com/index.html',runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true,beforeParse(w){
    w.HTMLCanvasElement.prototype.getContext=()=>ctx; w.open=()=>null; w.requestAnimationFrame=()=>0;
    if(storage) for(const k in storage) w.localStorage.setItem(k,storage[k]);
  }});
  return {w:dom.window,d:dom.window.document,errors,close:()=>dom.window.close()};
}
function cards(d){ return [...d.querySelectorAll('#appsGrid a')].map(a=>({text:a.textContent.replace(/\s+/g,' ').trim(),href:a.getAttribute('href')})); }
(async()=>{
for(const f of ['/home/user/Gretsanti/index.html','/home/user/Gretsanti/index-v6.html','/home/user/Gretsanti/deploy/index.html']){
  console.log('== '+f.split('/').slice(-2).join('/'));
  const isV6=f.includes('index-v6');
  const key=isV6?'kdl_unlocked_v6':'kdl_unlocked_v11';
  const appsKey=isV6?'kdl_spacex_apps_v6':'kdl_spacex_apps_v11';

  const A=boot(f,{[key]:'true'});
  await new Promise(r=>setTimeout(r,10));
  const list=cards(A.d);
  const iA=list.findIndex(c=>/Armstrong/.test(c.text)), iB=list.findIndex(c=>/8 Ballers/.test(c.text));
  ok('fresh grid: armstrong present', iA>=0, 'n='+list.length);
  ok('fresh grid: 8 ballers right under armstrong', iB===iA+1, iA+' -> '+iB);
  ok('fresh grid: links', iA>=0&&/armstrong\.html$/.test(list[iA].href)&&/8-ballers\.html$/.test(list[iB].href));
  ok('fresh grid clean', A.errors.length===0, A.errors.slice(0,2).join(' | '));
  A.close();

  const saved=[{code:'PLD-01',icon:'🚨',title:'TNS',desc:'x',url:'tns.html',newTab:true},
               {code:'PLD-02',icon:'🏰',title:'ARmstrong game',desc:'old',url:'kingdom-rush.html',newTab:true},
               {code:'PLD-03',icon:'🌌',title:'Aurora',desc:'x',url:'aurora-v4.html',newTab:true}];
  const B=boot(f,{[key]:'true',[appsKey]:JSON.stringify(saved)});
  await new Promise(r=>setTimeout(r,10));
  const l2=cards(B.d);
  const a2=l2.findIndex(c=>/Armstrong/.test(c.text)), b2=l2.findIndex(c=>/8 Ballers/.test(c.text));
  ok('saved grid paints the saved list', l2.length>=4, 'n='+l2.length);
  ok('saved grid renames to Armstrong', a2>=0 && /Armstrong/.test(l2[a2].text) && !/ARmstrong/.test(l2[a2].text), l2[a2]&&l2[a2].text.slice(0,40));
  ok('saved grid rewires to armstrong.html', a2>=0 && /armstrong\.html$/.test(l2[a2].href), l2[a2]&&l2[a2].href);
  ok('saved grid puts 8 ballers directly below', b2===a2+1, a2+' -> '+b2);
  ok('saved grid keeps the user cards', l2.some(c=>/TNS/.test(c.text)) && l2.some(c=>/Aurora/.test(c.text)));
  const persisted=JSON.parse(B.w.localStorage.getItem(appsKey));
  ok('migration persisted', persisted.some(x=>x.url==='8-ballers.html') && persisted.some(x=>x.url==='armstrong.html'));
  ok('saved grid clean', B.errors.length===0, B.errors.slice(0,2).join(' | '));
  B.close();
}
console.log(fails===0?'ALL GOOD':fails+' FAILURES');
process.exitCode=fails?1:0;
process.exit(process.exitCode);
})();
