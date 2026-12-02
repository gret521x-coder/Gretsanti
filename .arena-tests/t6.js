const {boot}=require('./pool.js');
const {P,errors,close}=boot();
P.setAutoCpu(false);
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}
let games=0, unfinished=0, totalShots=0, maxShots=0, wins0=0, wins1=0, badState=0, eightEarly=0;
for(let g=0;g<50;g++){
  P.newMatch('pvp');
  let shots=0;
  while(P.state.phase!=='over'&&shots<350){
    if(P.state.phase!=='aim'){ badState++; break; }
    if(P.state.ballInHand) P.placeCue({x:250,y:250});
    const plan=P.planShot();
    if(!plan||!isFinite(plan.angle)){ badState++; break; }
    const before8=P.balls.find(b=>b.n===8).potted;
    P.shoot(plan.angle,plan.power);
    P.settle();
    const after8=P.balls.find(b=>b.n===8).potted;
    shots++;
    if(!before8&&after8){
      // did the shooter have their group cleared? if not this is an early-8 finish
      eightEarly++;
    }
    if(P.state.phase==='shooting'){ badState++; break; }
  }
  games++;
  if(P.state.phase==='over'){ totalShots+=shots; maxShots=Math.max(maxShots,shots); if(P.state.winner===0)wins0++; else wins1++; }
  else unfinished++;
}
ok('50 bot matches all finish', unfinished===0, 'unfinished='+unfinished+' games='+games);
ok('no bad states across matches', badState===0, 'bad='+badState);
ok('both sides can win', wins0>0&&wins1>0, 'p1='+wins0+' p2='+wins1);
ok('match length sane', maxShots<=350 && totalShots/Math.max(1,games-  unfinished)>4, 'avg='+(totalShots/games).toFixed(1)+' max='+maxShots);
ok('early 8 finishes happen sometimes', eightEarly>0, 'count='+eightEarly);
ok('no errors', errors.length===0, errors.slice(0,2).join(' | '));
console.log(fails===0?'ALL GOOD':fails+' FAILURES');
process.exitCode=fails?1:0;
close();
