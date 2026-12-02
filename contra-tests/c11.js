/* c11 — the labs path (labs/counter.html) is the same game, byte for byte.
 *
 * Links, bookmarks and phones that were pointed at the old Counter file must
 * open KONTRA, and they must keep opening it without a redirect that a
 * downloaded file or a blob would break. So the file at that path is a mirror
 * of contra.html, and this test fails the moment the two drift apart.
 *
 *   node c11.js
 */
const fs = require('fs');
const path = require('path');
let fails = 0;
function ok(n, c, x) { console.log((c ? 'PASS ' : 'FAIL ') + n + (x != null ? ' :: ' + x : '')); if (!c) fails++; }

const root = path.join(__dirname, '..');
const game = fs.readFileSync(path.join(root, 'contra.html'));
const mirror = fs.readFileSync(path.join(root, 'labs', 'counter.html'));
const legacy = path.join(root, 'labs', 'counter-legacy.html');

const text = mirror.toString('utf8');
const build = (game.toString('utf8').match(/var BUILD='([^']*)'/) || [, '?'])[1];

ok('labs/counter.html exists', mirror.length > 100000, mirror.length + ' bytes');
ok('it is the same size as contra.html', mirror.length === game.length,
   mirror.length + ' vs ' + game.length);
ok('it is byte for byte the same file', mirror.equals(game));
ok('it carries the current build tag', text.indexOf("var BUILD='" + build + "'") >= 0, build);
ok('it is KONTRA, not the old Counter', text.indexOf('KONTRA') >= 0 && text.indexOf('the last road') < 0);
ok('no redirect left in it', !/http-equiv="refresh"/.test(text));
ok('it still has the ten stages', ['JUNGLE', 'RIVER RUN', 'RED CANYON', 'FROZEN PASS', 'STEEL BASE',
  'HANGAR', 'ALIEN LAIR', 'SKY FORTRESS', 'FIRE ZONE', 'THE LAST WALL'].every(function (n) {
  return text.indexOf(n) >= 0;
}));
/* the Alpha hub (pindutan.html) opens this file as its "counter" chair and applies exactly these
   three checks before it will run it — a shorter file, a missing </html> or a missing COUNTER-APP
   marker is reported to the player as "the file that came back is not a whole game" */
ok('it passes the hub chair check (bytes, </html>, COUNTER-APP)',
   text.length >= 20000 && text.indexOf('</html>') >= 0 && text.indexOf('COUNTER-APP') >= 0,
   text.length + ' chars');
ok('the source carries the marker too', game.toString('utf8').indexOf('COUNTER-APP') >= 0);
ok('the old build is kept alongside it', fs.existsSync(legacy) && fs.statSync(legacy).size > 100000,
   fs.existsSync(legacy) ? fs.statSync(legacy).size + ' bytes' : 'missing');

console.log(fails ? '\nFAILURES: ' + fails : '\nALL GOOD');
process.exit(fails ? 1 : 0);
