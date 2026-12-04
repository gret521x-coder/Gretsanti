/* c12 — the file the Alpha hub fetches is a working game.
 *
 * pindutan.html opens its "counter" chair by fetching labs/counter.html,
 * checking it, and writing that text over its own page. Three things have to
 * hold for that chair to open, and this test checks all three:
 *
 *   1. the hub's own checks pass — size, a closing </html>, the COUNTER-APP
 *      marker; miss any one and the player is told
 *      "the file that came back is not a whole game";
 *   2. the mirror is the same game as contra.html, byte for byte;
 *   3. that file boots and plays when it is parsed at the hub's own address.
 *
 *   node c12.js
 */
const fs = require('fs');
const path = require('path');
const { boot } = require('./ct.js');

let fails = 0;
function ok(n, c, x) { console.log((c ? 'PASS ' : 'FAIL ') + n + (x != null ? ' :: ' + x : '')); if (!c) fails++; }

const root = path.join(__dirname, '..');
const mirrorBytes = fs.readFileSync(path.join(root, 'labs', 'counter.html'));
const text = mirrorBytes.toString('utf8');
const source = fs.readFileSync(path.join(root, 'contra.html'));

/* ---- 1. the hub's checks, verbatim (pindutan.html: MIN_BYTES, </html>, marker) ---- */
const MIN_BYTES = 20000;
ok('hub check: long enough', text.length >= MIN_BYTES, text.length + ' chars');
ok('hub check: a whole page', text.indexOf('</html>') >= 0);
ok('hub check: the COUNTER-APP marker', text.indexOf('COUNTER-APP') >= 0);

/* ---- 2. it is the same game ---- */
ok('mirror is contra.html, byte for byte', mirrorBytes.equals(source),
   mirrorBytes.length + ' vs ' + source.length);

/* ---- 3. it boots at the address the hub fetches it from ---- */
const P = boot({
  file: 'labs/counter.html',
  url: 'https://raw.githubusercontent.com/gret521x-coder/Gretsanti/main/labs/counter.html'
});
const K = P.K, d = P.d, G = K.G;

ok('it boots with no page errors', P.errors.length === 0, P.errors.slice(0, 2).join(' | ') || 'none');
ok('ten stages came with it', K.STAGE_DEFS.length === 10, K.STAGE_DEFS.length);
ok('the title screen is there', !!d.getElementById('uiCard'));
ok('the three ways in are there',
   ['solo', 'duo', 'online'].every(a => !!d.querySelector('[data-act="' + a + '"]')),
   ['solo', 'duo', 'online'].map(a => !!d.querySelector('[data-act="' + a + '"]')).join(','));
ok('the visible co-op roster is on the title', !!d.getElementById('titlePeers'));

/* and it plays */
K.newGame('solo');
const p = G.players[0];
p.x = 60; p.y = 232; p.vx = 0; p.vy = 0; p.inv = 999; p.alive = true;
G.enemies = []; G.pods = []; G.bullets = [];
const x0 = p.x;
K.KEYS['KeyD'] = 1;
P.step(30);
delete K.KEYS['KeyD'];
ok('one player runs after the hand-over', p.x > x0 + 20 && p.vx > 90,
   Math.round(p.x - x0) + 'px, vx ' + p.vx.toFixed(0));
P.render();
ok('it renders at 480x270', !!P.g && K.W === 480 && K.H === 270, K.W + 'x' + K.H);

console.log(fails ? '\nFAILURES: ' + fails : '\nALL GOOD');
process.exit(fails ? 1 : 0);
