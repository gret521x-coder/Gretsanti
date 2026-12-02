const {boot}=require('./pool.js');
const {w,d,P,errors,close}=boot();
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x?' :: '+x:''));if(!c)process.exitCode=1;}
ok('Pool8 api present', !!P && typeof P.newMatch==='function');
ok('menu view on', d.getElementById('viewMenu').classList.contains('on'));
P.newMatch('pvp');
ok('16 balls on rack', P.balls.length===16, 'got '+P.balls.length);
const nums=P.balls.map(b=>b.n).sort((a,b)=>a-b);
ok('balls 0..15 unique', nums.join(',')==='0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15');
const eight=P.balls.find(b=>b.n===8);
ok('8 ball near rack centre', Math.abs(eight.y-P.WORLD.h/2)<1 && eight.x>690 && eight.x<740, 'x='+eight.x.toFixed(1)+' y='+eight.y.toFixed(1));
const inBounds=P.balls.every(b=>b.x>=0&&b.x<=P.WORLD.w&&b.y>=0&&b.y<=P.WORLD.h);
ok('all balls in bounds', inBounds);
ok('no overlaps at rack', (()=>{for(let i=1;i<16;i++)for(let j=i+1;j<16;j++){const a=P.balls[i],b=P.balls[j];if(Math.hypot(a.x-b.x,a.y-b.y)<2*P.R-0.4)return false;}return true;})());
console.log('errors', errors.length, errors.slice(0,2).join(' | '));
ok('boot clean', errors.length===0);
close();
