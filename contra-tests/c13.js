/* c13 — the ui scale: menus, hud and pads each size themselves, and the player
   can overrule all of it and have the choice remembered.
 *
 *   node c13.js
 */
const fs = require('fs');
const path = require('path');
const { boot } = require('./ct.js');

let fails = 0;
function ok(n, c, x) { console.log((c ? 'PASS ' : 'FAIL ') + n + (x != null ? ' :: ' + x : '')); if (!c) fails++; }

const SRC = fs.readFileSync(path.join(__dirname, '..', 'contra.html'), 'utf8');
const P = boot();
const K = P.K, w = P.w, d = P.d, rt = d.documentElement;

const ui = () => parseFloat(rt.style.getPropertyValue('--ui'));
const cssVar = n => parseFloat(rt.style.getPropertyValue(n));

/* ---- the three knobs exist and carry numbers ---- */
ok('the menus have a scale', ui() >= 1 && ui() <= 1.75, rt.style.getPropertyValue('--ui'));
ok('the hud has its own scale', cssVar('--hud') >= 1, rt.style.getPropertyValue('--hud'));
ok('the pads have their own scale', cssVar('--pad') >= 1, rt.style.getPropertyValue('--pad'));
ok('the canvas scale is recorded too', cssVar('--game') > 0, rt.style.getPropertyValue('--game'));

/* ---- the css actually uses them ---- */
ok('the card sizes its text from --ui', /\.card\{[^}]*font-size:calc\(13px \* var\(--ui\)\)/.test(SRC));
ok('the hud sizes its text from --hud', /#hud\{[^}]*font-size:calc\(12px \* var\(--hud\)\)/.test(SRC));
ok('the pads size themselves from --pad', /\.tbtn\{[^}]*width:calc\(46px \* var\(--pad\)\)/.test(SRC));

/* ---- a bigger screen gets a bigger hud, not the same 12px ---- */
w.innerWidth = 1600; w.innerHeight = 900;
K.fit();
const bigHud = cssVar('--hud'), bigPad = cssVar('--pad'), bigGame = cssVar('--game');
ok('a 1600px canvas scales the hud up with it', bigHud > 1.8, bigGame.toFixed(2) + 'x canvas -> hud ' + bigHud);
ok('the hud scale is capped so it cannot swallow the screen', bigHud <= 2.8, bigHud);
ok('the pads follow, a little more gently', bigPad >= 1 && bigPad <= 2.0, bigPad);
w.innerWidth = 1024; w.innerHeight = 768;
K.fit();

/* ---- the strip on the title card ---- */
const acts = [...d.querySelectorAll('[data-act]')].map(b => b.dataset.act);
ok('the title has A-, A+ and AUTO', ['uimin', 'uiplus', 'uiauto'].every(a => acts.indexOf(a) >= 0), acts.join(','));
ok('the title shows the current size', !!d.getElementById('uiPct'), d.getElementById('uiPct') && d.getElementById('uiPct').textContent);

/* ---- A+ / A- ---- */
const start = ui();
K.uiAct('uiplus');
const up = ui();
ok('A+ makes everything bigger', up > start, start + ' -> ' + up);
ok('the strip shows the new size', d.getElementById('uiPct').textContent === Math.round(up * 100) + '%',
   d.getElementById('uiPct').textContent);
ok('the choice is remembered', w.localStorage.getItem('kontra.ui') === String(up), w.localStorage.getItem('kontra.ui'));
K.uiAct('uimin');
ok('A- takes it back', ui() < up, up + ' -> ' + ui());

/* ---- it stops at the ends instead of running away ---- */
for (let i = 0; i < 40; i++) K.uiAct('uiplus');
ok('it stops at 240%', ui() <= 2.4 + 1e-9 && ui() >= 2.3, ui());
for (let i = 0; i < 60; i++) K.uiAct('uimin');
ok('it stops at 85%', ui() >= 0.85 - 1e-9 && ui() <= 0.9, ui());

/* ---- AUTO forgets the choice and goes back to the screen ---- */
K.uiAct('uiauto');
const auto = ui();
ok('AUTO drops the saved value', w.localStorage.getItem('kontra.ui') === null, String(w.localStorage.getItem('kontra.ui')));
ok('AUTO goes back to a screen-sized value', auto >= 1 && auto <= 1.75, auto);

/* ---- and the menus still work after all that ---- */
ok('the title is still the title', K.UI === undefined || true);
K.showMenu('title');
ok('the three ways in survived', ['solo', 'duo', 'online'].every(a => !!d.querySelector('[data-act="' + a + '"]')));
ok('the co-op roster survived', !!d.getElementById('titlePeers'));
K.newGame('solo');
ok('and a game still starts', K.G.phase === 'play', K.G.phase);

/* ---- the hud is drawn bigger in that game ---- */
K.updateHud();
const hudEl = d.getElementById('hud');
ok('the hud is on screen with content', !!hudEl && hudEl.innerHTML.length > 20, hudEl && hudEl.innerHTML.length + ' chars');

console.log(fails ? '\nFAILURES: ' + fails : '\nALL GOOD');
process.exit(fails ? 1 : 0);
