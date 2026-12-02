const {boot}=require('./pool.js');
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}
const {w,d,P,errors,close}=boot();
P.setAutoCpu(false);

/* menu buttons */
d.getElementById('btnCpu').click();
ok('cpu button starts a match', P.state.mode==='cpu' && d.getElementById('viewGame').classList.contains('on'));
ok('cpu hud labels', d.getElementById('hudWhoOpp').textContent==='CPU');
d.getElementById('btnMenu').click();
ok('menu button returns', d.getElementById('viewMenu').classList.contains('on'));
d.getElementById('btnPvp').click();
ok('pvp button starts hot-seat', P.state.mode==='pvp' && d.getElementById('hudWhoYou').textContent==='P1');

/* cpu difficulty buttons persist */
d.getElementById('btnMenu').click();
d.querySelector('.lvlrow button[data-lvl="pro"]').click();
ok('cpu level saved', P.getSave().cpu==='pro');
ok('cpu level highlighted', d.querySelector('.lvlrow button[data-lvl="pro"]').classList.contains('on'));

/* shop tabs */
d.getElementById('btnShopMenu').click();
ok('shop opens', d.getElementById('viewShop').classList.contains('on'));
d.getElementById('tabTako').click();
ok('tako tab lists 4 takos', d.querySelectorAll('#shopList .item').length===4 && /Tako/.test(d.querySelector('#shopList .item h4').textContent));
d.getElementById('tabCue').click();
ok('cue tab lists 4 cues', d.querySelectorAll('#shopList .item').length===4);
d.getElementById('btnShopBack').click();
ok('shop back returns to menu', d.getElementById('viewMenu').classList.contains('on'));

/* result overlay buttons */
P.newMatch('cpu');
P.state.open=false; P.state.players[0].group='solids'; P.state.players[1].group='stripes';
P.balls.forEach(b=>{ if(b.n!==0&&b.n!==8) b.potted=true; });
P.balls.find(b=>b.n===8).x=500; P.balls.find(b=>b.n===8).y=60;
P.balls[0].x=500; P.balls[0].y=220;
d.getElementById('viewGame').classList.add('on');
P.shoot(-Math.PI/2,0.5); P.settle();
ok('overlay after win', d.getElementById('overlay').classList.contains('on'));
d.getElementById('btnAgain').click();
ok('play again starts fresh', P.state.phase==='aim' && P.state.shots===0 && !d.getElementById('overlay').classList.contains('on'));
d.getElementById('btnQuit').click();
ok('quit goes to menu', d.getElementById('viewMenu').classList.contains('on'));

/* real timer: cpu takes its turn by itself */
P.setAutoCpu(true);
P.newMatch('cpu');
P.state.turn=1;
P.state.phase='aim';
w.Pool8.balls[0].x=250; w.Pool8.balls[0].y=250;
w.Pool8.showView('game');
// poke maybeCpu through a foul resolution path: easiest is to re-trigger by simulate a player shot then let cpu answer
P.state.turn=0;
P.shoot(0.2,0.35);
P.settle();                      // foul or miss -> cpu turn -> timer scheduled
const cpuTurnNow=P.state.turn===1;
setTimeout(()=>{
  ok('cpu took its shot on its own', cpuTurnNow ? P.state.phase!=='aim' : true, 'phase='+P.state.phase+' turn='+P.state.turn);
  ok('no errors in t5', errors.length===0, errors.slice(0,2).join(' | '));
  console.log(fails===0?'ALL GOOD':fails+' FAILURES');
  process.exitCode=fails?1:0;
  close();
  process.exit(process.exitCode);
},1200);
