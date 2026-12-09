/* The shipped wiring, read straight off the files — no network, no mocks.
   main must carry: a feed naming seven chairs, a hub m19 that reads that feed,
   the runner that opens it, and six whole game files (plus the retired
   Fortress, which keeps its file and its feed fields but no chair). */
const fs=require('fs');
const ROOT='/home/user/Gretsanti';
const MAIN='https://raw.githubusercontent.com/gret521x-coder/Gretsanti/main';
let fails=0;
function ok(n,c,x){console.log((c?'PASS':'FAIL')+' '+n+(x!=null?' :: '+x:''));if(!c)fails++;}
const read=f=>fs.readFileSync(ROOT+'/'+f,'utf8');
const size=f=>fs.statSync(ROOT+'/'+f).size;

const feed=JSON.parse(read('labs/pindutan-build.json'));
const hub=read('pindutan.html');
const runner=read('pindutan-run.html');

/* the feed */
ok('feed build is v41', feed.build==='v41', feed.build);
ok('feed menuBuild is m19', feed.menuBuild==='m19', feed.menuBuild);
const chairs=[['arena','build'],['chess','chessBuild'],['three','threeBuild'],
              ['counter','counterBuild'],['armstrong','armstrongBuild'],['ballers','ballersBuild'],
              ['game2048','game2048Build']];
for(const [u,b] of chairs){
  const url=String(feed[u]||''), tag=String(feed[b]||'');
  const path=url.replace(MAIN+'/','');
  const there=url.indexOf(MAIN+'/')===0 && fs.existsSync(ROOT+'/'+path);
  ok('chair '+u+' → main/'+path+' · '+tag, there && tag.length>0, there?size(path)+' B':'missing');
}
ok('feed points the hub at main/pindutan.html', feed.html===MAIN+'/pindutan.html' && feed.menu===MAIN+'/pindutan.html');

/* the hub */
ok('hub advertises m19', hub.indexOf('hub m19')>=0 && /var DECK = "m19"/.test(hub));
ok('hub reads main\'s feed', hub.indexOf('var FEED = "'+MAIN+'/labs/pindutan-build.json"')>=0);
for(const id of ['tile-pindutan','tile-chess','tile-three','tile-counter','tile-armstrong','tile-ballers','tile-game2048'])
  ok('hub has '+id, hub.indexOf('id="'+id+'"')>=0);
ok('the fourth chair is not fortress any more', hub.indexOf('id="tile-fortress"')<0);
ok('the hub opens counter from the feed', /counterBuild/.test(hub) && /COUNTER-APP/.test(hub));
ok('the hub takes 2048 from the feed and checks its marker', /game2048Build/.test(hub) && /2048-APP/.test(hub));
ok('and the feed points 2048 at a file that is here', fs.existsSync(ROOT+'/labs/2048.html'));
const g2048 = read('labs/2048.html');
ok('2048 opens Alpha by fetching it, not by linking its raw address',
  /function openAlpha/.test(g2048) && !/id="hubLink" href="https:\/\/raw/.test(g2048));
ok('the arena deck link does the same', /function openDeck/.test(read('labs/pindutan-v21.html')));
ok('hub keeps the password gate', /targetHash/.test(hub) && /Wrong password/.test(hub) && /sha256/.test(hub));
ok('hub can still update itself', /MIN_DECK_BYTES/.test(hub) && /pindutan_deck_applied/.test(hub));
ok('hub is big enough to be whole', size('pindutan.html')>3000, size('pindutan.html')+' B');

/* the runner the user kept */
ok('runner reads main\'s feed', runner.indexOf('var FEED = "'+MAIN+'/labs/pindutan-build.json"')>=0);
ok('runner has one address, no feed list', runner.indexOf('FEEDS')<0);
ok('runner is main\'s own copy', size('pindutan-run.html')===9110, size('pindutan-run.html')+' B');

/* the games are whole files, not stubs */
const whole=(f,marker)=>{const t=read(f);return t.length>20000 && t.indexOf('</html>')>0 && (marker?t.indexOf(marker)>=0:true);};
ok('armstrong.html is a whole game', whole('armstrong.html','Kingdom Rush'), size('armstrong.html')+' B');
ok('8-ballers.html is a whole game', whole('8-ballers.html','8 BALLERS'), size('8-ballers.html')+' B');
for(const f of ['labs/pindutan-v21.html','labs/chess.html','labs/zuma.html','labs/counter.html','labs/fortress.html'])
  ok(f+' is present and whole', whole(f,null), size(f)+' B');
ok('counter.html carries its own marker', read('labs/counter.html').indexOf('COUNTER-APP')>=0);
ok('2048.html carries its own marker', read('labs/2048.html').indexOf('2048-APP')>=0);
ok('the retired fortress keeps its feed fields', feed.fortress===MAIN+'/labs/fortress.html' && feed.fortressBuild==='f5', feed.fortressBuild);

console.log(fails===0?'ALL GOOD':fails+' FAILURES');
process.exit(fails?1:0);
