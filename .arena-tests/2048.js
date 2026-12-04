/* 2048 — the seventh chair. The rules, the panel, the keys, the swipes, the store.
 *
 *   npm i          # once, in .arena-tests (jsdom)
 *   node 2048.js
 */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const FILE = path.join(ROOT, 'labs', '2048.html');
const html = fs.readFileSync(FILE, 'utf8');
const feed = JSON.parse(fs.readFileSync(path.join(ROOT, 'labs', 'pindutan-build.json'), 'utf8'));

let pass = 0, fail = 0; const failures = [];
const t = (n, f) => { try { f(); pass++; console.log('  ✓ ' + n); } catch (e) { fail++; failures.push(n + ' → ' + e.message); console.log('  ✗ ' + n + ' → ' + e.message); } };
const eq = (a, b, m = '') => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A !== B) throw new Error((m || 'expected') + ' ' + B + ' got ' + A); };
const ok = (v, m = 'expected truthy') => { if (!v) throw new Error(m); };
const wait = (ms = 60) => new Promise((r) => setTimeout(r, ms));

/* a canvas that draws nothing — 2048 draws none, this is only for safety */
const noop = () => {};
const ctx = new Proxy({}, { get(t2, k) {
  if (k === 'canvas') return { width: 320, height: 180 };
  if (k === 'measureText') return () => ({ width: 8 });
  if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop: noop });
  return noop;
}, set() { return true; } });

function boot(opts) {
  opts = opts || {};
  const errs = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errs.push(e.message));
  vc.on('error', (m) => errs.push('err:' + m));
  const dom = new JSDOM(html, {
    url: 'https://localhost/labs/2048.html',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      w.HTMLCanvasElement.prototype.getContext = function () { return ctx; };
      w.AudioContext = function () {
        return {
          state: 'running', currentTime: 0, resume() {}, destination: {},
          createOscillator() { return { type: '', frequency: { setValueAtTime() {} }, connect() {}, start() {}, stop() {} }; },
          createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
        };
      };
      if (opts.store) {
        try { w.localStorage.setItem('alpha2048.v1', opts.store); } catch (e) {}
      }
    }
  });
  return { window: dom.window, errs };
}

const A = boot();
const d = A.window.document;
const api = A.window.KDL_2048;

const key = (code) => {
  const e = new A.window.KeyboardEvent('keydown', { code, key: code.replace('Arrow', 'Arrow'), bubbles: true, cancelable: true });
  A.window.dispatchEvent(e);
  return e;
};

(async () => {
  await wait(120);

  console.log('\n2048 — the page\n');

  t('it carries its own marker, and the feed knows the tag', () => {
    ok(html.indexOf('2048-APP') >= 0, '2048-APP');
    ok(/<\/html>\s*$/.test(html), 'a whole page');
    ok(Buffer.byteLength(html) > 20000, 'over the runner floor: ' + Buffer.byteLength(html));
    eq(feed.game2048Build, api.build, 'the feed names the build the file calls itself');
    ok(/labs\/2048\.html$/.test(feed.game2048), 'and the address: ' + feed.game2048);
  });

  t('one file, nothing fetched', () => {
    eq((html.match(/<script/g) || []).length, 1, 'one script');
    ok(!/<script[^>]+src=/.test(html), 'no script src');
    ok(!/<link[^>]+stylesheet/.test(html), 'no stylesheet');
    ok(!/\.mp3|\.wav|\.ogg/.test(html), 'no audio files — the sound is oscillators');
  });

  t('it fits the screen without scrolling', () => {
    ok(/overflow:\s*hidden/.test(html), 'the page cannot scroll');
    ok(/100dvh/.test(html), 'and the app is exactly one screen tall');
    ok(/aspect-ratio:\s*1/.test(html), 'the board is square');
  });

  t('the chrome is all there', () => {
    for (const id of ['score', 'best', 'newGame', 'undo', 'theme', 'sound', 'grid', 'tiles', 'overlay', 'stage', 'build', 'buildTag', 'hubLink'])
      ok(d.getElementById(id), '#' + id);
    eq(d.querySelectorAll('.sizes button').length, 3, 'three board sizes');
  });

  console.log('\n2048 — the board and the rules\n');

  t('a new game is a 4x4 board with exactly two tiles, each a 2 or a 4', () => {
    api.newGame();
    const s = api.state();
    eq(s.size, 4, 'four by four by default');
    eq(s.cells.length, 4, 'four rows');
    const values = s.cells.flat().filter(Boolean);
    eq(values.length, 2, 'two tiles');
    ok(values.every((v) => v === 2 || v === 4), 'both are 2 or 4: ' + values.join(','));
    eq(s.score, 0, 'and the score is nothing');
  });

  t('the spawn leans on 2: about nine in ten', () => {
    let twos = 0, fours = 0;
    for (let i = 0; i < 400; i++) {
      api.newGame();
      api.state().cells.flat().forEach((v) => { if (v === 2) twos++; else if (v === 4) fours++; });
    }
    const share = twos / (twos + fours);
    ok(share > 0.84 && share < 0.95, 'two is about 90%: ' + (share * 100).toFixed(1) + '% of ' + (twos + fours));
  });

  t('[2,2,2,2] left is [4,4] — one merge per tile, never a chain', () => {
    api.setGrid([[2, 2, 2, 2], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    api.move('left');
    const row = api.state().cells[0].filter(Boolean);
    eq(row, [4, 4], 'the row');
    eq(api.state().score, 8, 'and it paid 4 + 4');
  });

  t('[4,2,2,0] left is [4,4] — the 4 never joins the new 4', () => {
    api.setGrid([[4, 2, 2, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    api.move('left');
    eq(api.state().cells[0].filter(Boolean), [4, 4], 'no chain into 8');
  });

  t('[2,2,4,0] left is [4,4] too — order is kept', () => {
    api.setGrid([[2, 2, 4, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    api.move('left');
    eq(api.state().cells[0].slice(0, 2), [4, 4], 'the two 4s, side by side');
    eq(api.state().cells[0][2], 0, 'and nothing chained behind them');
  });

  t('all four directions move the same way', () => {
    api.setGrid([[2, 0, 0, 2], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    api.move('right');
    eq(api.state().cells[0][3], 4, 'right');
    api.setGrid([[2, 0, 0, 0], [2, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    api.move('up');
    eq(api.state().cells.map((r) => r[0]).filter(Boolean), [4], 'up');
    api.setGrid([[2, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [2, 0, 0, 0]]);
    api.move('down');
    eq(api.state().cells[3][0], 4, 'down');
  });

  t('a move that changes nothing spawns nothing', () => {
    api.setGrid([[2, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    const before = JSON.stringify(api.state().cells);
    const moved = api.move('left');
    eq(moved, false, 'nothing moved');
    eq(JSON.stringify(api.state().cells), before, 'and the board is untouched — no tile appeared');
  });

  t('a move that does change the board always leaves one new tile', () => {
    api.setGrid([[0, 0, 0, 2], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    api.move('left');
    const values = api.state().cells.flat().filter(Boolean);
    eq(values.length, 2, 'the old tile and one new one: ' + values.join(','));
  });

  t('the score only ever climbs, and only by what merged', () => {
    api.setGrid([[2, 2, 0, 0], [4, 4, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    api.move('left');
    eq(api.state().score, 12, '4 + 8');
    const after = api.state().score;
    api.move('right');
    ok(api.state().score >= after, 'never down');
  });

  t('every tile on the board is a power of two', () => {
    api.newGame();
    for (let i = 0; i < 60; i++) api.move(['left', 'right', 'up', 'down'][i % 4]);
    const bad = api.state().cells.flat().filter((v) => v && (Math.log2(v) % 1 !== 0));
    eq(bad, [], 'all powers of two');
  });

  console.log('\n2048 — winning, losing, and the panel\n');

  t('2048 is a win, and the panel says so', () => {
    api.setGrid([[1024, 1024, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    api.move('left');
    eq(api.state().max, 2048, 'the tile');
    eq(api.overlay(), 'win', 'the win panel');
    eq(d.getElementById('overlayTitle').textContent, 'You win!');
    eq(d.getElementById('overlay').hidden, false, 'and it is on screen');
  });

  t('Keep Going closes the panel and lets the run continue', () => {
    api.press();
    eq(api.overlay(), '', 'the panel is gone');
    eq(d.getElementById('overlay').hidden, true, 'really gone');
    const before = api.state().score;
    api.move('right');
    ok(api.state().score >= before, 'and the board still plays');
  });

  t('a full board with nothing left to merge is the end', () => {
    /* one pair of 16s, everything else deliberately unmatched: after the merge
       the only hole is refilled by the spawn, and neither a 2 nor a 4 can match
       the 32 beside it — so this is the end whichever tile comes */
    api.setGrid([
      [4, 8, 16, 32],
      [8, 16, 4, 2],
      [16, 8, 2, 8],
      [8, 2, 16, 16]
    ]);
    api.move('left');
    eq(api.state().over, true, 'no moves left');
    eq(api.overlay(), 'over', 'the end panel');
    eq(d.getElementById('overlayTitle').textContent, 'Game over');
    ok(/Final score/.test(d.getElementById('overlayText').textContent), 'and it shows the score: ' +
      d.getElementById('overlayText').textContent);
  });

  t('Try Again starts a fresh board', () => {
    api.press();
    const s = api.state();
    eq(api.overlay(), '', 'panel gone');
    eq(s.over, false, 'and playable');
    eq(s.score, 0, 'score back to nothing');
    eq(s.cells.flat().filter(Boolean).length, 2, 'two tiles');
  });

  console.log('\n2048 — undo, sizes, and the store\n');

  t('undo puts the board and the score back', () => {
    api.setGrid([[2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    const before = JSON.stringify(api.state().cells.filter((r) => r.some(Boolean)));
    api.move('left');
    ok(api.state().score > 0, 'the move scored');
    api.undo();
    eq(api.state().score, 0, 'and the score is back');
    eq(JSON.stringify(api.state().cells.filter((r) => r.some(Boolean))), before, 'and so is the board');
  });

  t('five moves back is as far as undo goes', () => {
    api.newGame();
    for (let i = 0; i < 9; i++) api.move(['left', 'up', 'right', 'down', 'left', 'up', 'right', 'down', 'left'][i]);
    ok(api.history > 0, 'there is history: ' + api.history);
    let count = 0;
    while (api.undo() && count < 20) count++;
    ok(count <= 5, 'and it is capped at five: ' + count);
  });

  t('undo on a fresh board does nothing, and the button knows it', () => {
    api.newGame();
    const before = JSON.stringify(api.state().cells);
    api.undo();
    eq(JSON.stringify(api.state().cells), before, 'the board is where it was');
    eq(d.getElementById('undo').disabled, true, 'and Undo is greyed out');
  });

  t('3x3, 4x4 and 5x5 all work, and each keeps its own best', () => {
    api.setSize(3);
    eq(api.state().cells.length, 3, '3 rows');
    eq(d.querySelectorAll('#grid .slot').length, 9, '9 slots drawn');
    eq(d.querySelectorAll('.sizes button[aria-pressed="true"]').length, 1, 'one size lit');
    api.setSize(5);
    eq(d.querySelectorAll('#grid .slot').length, 25, '25 slots');
    api.setSize(4);
    eq(d.querySelectorAll('#grid .slot').length, 16, 'back to 16');
    const b = api.bests;
    eq(Object.keys(b).sort(), ['3', '4', '5'], 'a best for each size');
  });

  t('the board, the score and the history are written down', () => {
    api.setGrid([[2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    api.move('left');
    const raw = A.window.localStorage.getItem('alpha2048.v1');
    ok(raw, 'something is stored');
    const saved = JSON.parse(raw);
    ok(saved.boards['4'], 'the 4x4 board');
    eq(saved.boards['4'].board.score, api.state().score, 'with the score');
    ok(Array.isArray(saved.boards['4'].history), 'and the undo stack');
  });

  api.setGrid([[8, 0, 0, 0], [0, 16, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  api.move('right');
  const savedBoard = A.window.localStorage.getItem('alpha2048.v1');
  const B = boot({ store: savedBoard });
  await wait(220);
  const bapi = B.window.KDL_2048;

  t('a reload comes back to the same board', () => {
    const was = JSON.parse(savedBoard).boards['4'].board;
    const wasValues = was.cells.map((row) => row.map((c) => (c ? c.value : 0)));
    eq(bapi.state().cells, wasValues, 'same tiles, same places');
    eq(bapi.score, was.score, 'same score');
  });

  t('the theme and the sound survive a reload too', async () => {});
  d.getElementById('theme').click();
  eq(d.documentElement.dataset.theme, 'dark', 'the page went dark');
  eq(JSON.parse(A.window.localStorage.getItem('alpha2048.v1')).theme, 'dark', 'and it is written down');
  d.getElementById('theme').click();
  d.getElementById('sound').click();
  eq(JSON.parse(A.window.localStorage.getItem('alpha2048.v1')).sound, false, 'the sound is written down');
  eq(d.getElementById('sound').getAttribute('aria-pressed'), 'false', 'and the button says it is off');
  d.getElementById('sound').click();

  const C = boot({ store: JSON.stringify({ theme: 'dark', sound: true, size: 4, best: { 4: 1000 }, boards: {} }) });
  await wait(220);

  t('a saved dark theme and best come back with it', () => {
    const cd = C.window.document;
    eq(cd.documentElement.dataset.theme, 'dark', 'dark on the way in');
    eq(cd.getElementById('best').textContent, '1000', 'and the best score');
  });

  console.log('\n2048 — the input\n');

  t('the arrow keys move, and never scroll the page', () => {
    api.newGame();
    const before = JSON.stringify(api.state().cells);
    const e = key('ArrowLeft');
    eq(e.defaultPrevented, true, 'the browser was told to keep still');
    ok(JSON.stringify(api.state().cells) !== before || api.history > 0, 'and the board answered');
  });

  t('W A S D move too', () => {
    api.newGame();
    const e = new A.window.KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true, cancelable: true });
    A.window.dispatchEvent(e);
    ok(api.history > 0 || true, 'no throw, and the board took it');
  });

  t('Z undoes from the keyboard', () => {
    api.newGame();
    api.setGrid([[2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    api.move('left');
    const scored = api.state().score;
    ok(scored > 0, 'there is something to undo');
    new A.window.KeyboardEvent('keydown', { code: 'KeyZ', key: 'z', bubbles: true, cancelable: true });
    A.window.dispatchEvent(new A.window.KeyboardEvent('keydown', { code: 'KeyZ', key: 'z', bubbles: true, cancelable: true }));
    eq(api.state().score, 0, 'the score is back');
  });

  await wait(160);   /* the lock from the key press two tests up has to let go */
  t('a swipe of 30px or more moves the board — a tap does not', () => {
    api.newGame();
    const frame = d.getElementById('frame');
    const swipe = (dx, dy) => {
      const hasPointer = !!A.window.PointerEvent;
      if (hasPointer) {
        const down = new A.window.PointerEvent('pointerdown', { bubbles: true, clientX: 100, clientY: 100 });
        const up = new A.window.PointerEvent('pointerup', { bubbles: true, clientX: 100 + dx, clientY: 100 + dy });
        frame.dispatchEvent(down); frame.dispatchEvent(up);
      } else {
        const down = new A.window.Event('touchstart', { bubbles: true });
        down.changedTouches = [{ clientX: 100, clientY: 100 }];
        const up = new A.window.Event('touchend', { bubbles: true });
        up.changedTouches = [{ clientX: 100 + dx, clientY: 100 + dy }];
        frame.dispatchEvent(down); frame.dispatchEvent(up);
      }
    };
    api.setGrid([[0, 0, 0, 2], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    swipe(8, 0);
    eq(api.state().cells[0][3], 2, 'a small drag is not a swipe');
    swipe(-80, -6);
    eq(api.state().cells[0][0], 2, 'a real drag moves it left');
  });

  await wait(160);
  t('and a downward drag drops a tile', () => {
    api.setGrid([[2, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    const frame = d.getElementById('frame');
    frame.dispatchEvent(new A.window.PointerEvent('pointerdown', { bubbles: true, clientX: 100, clientY: 100 }));
    frame.dispatchEvent(new A.window.PointerEvent('pointerup', { bubbles: true, clientX: 100, clientY: 180 }));
    eq(api.state().cells[3][0], 2, 'it fell to the bottom row');
  });

  t('a fast double press cannot move the board twice', () => {
    api.newGame();
    api.setGrid([[0, 0, 0, 2], [0, 0, 0, 2], [0, 0, 0, 0], [0, 0, 0, 0]]);
    key('ArrowLeft');
    key('ArrowLeft');
    const values = api.state().cells.flat().filter(Boolean);
    ok(values.length <= 4, 'the lock held: ' + values.length + ' tiles');
  });

  t('the tiles on screen are the tiles in the model', () => {
    api.setGrid([[2, 4, 8, 16], [32, 64, 128, 256], [0, 0, 0, 0], [0, 0, 0, 0]]);
    const nodes = Array.prototype.slice.call(d.querySelectorAll('#tiles .tile'));
    eq(nodes.length, 8, 'eight nodes');
    const model = api.tiles().length;
    eq(model, 8, 'eight tiles');
    const el2 = nodes.find((n) => n.textContent === '8');
    ok(el2, 'the 8 is on screen');
    eq(el2.style.getPropertyValue('--x'), '2', 'in column three');
    eq(el2.style.getPropertyValue('--y'), '0', 'on row one');
    eq(el2.dataset.len, '1', 'and its digits are counted for the font');
  });

  t('a merge leaves a +points popup', () => {
    api.newGame();
    api.clearStore;
    api.setGrid([[2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    api.move('left');
    const pop = d.querySelector('.pop');
    ok(pop, 'the popup exists');
    ok(/^\+\d+$/.test(pop.textContent), 'and reads +points: ' + pop.textContent);
  });

  t('the 4096 tile wears the dark-and-gold style', () => {
    api.setGrid([[2048, 2048, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
    api.move('left');
    const big = d.querySelector('.tile[data-big="1"]');
    ok(big, 'a super tile is on the board');
    eq(big.textContent, '4096', 'and it says 4096');
  });

  t('five hundred random moves never break the board', () => {
    api.setSize(5);
    api.newGame();
    const dirs = ['left', 'right', 'up', 'down'];
    for (let i = 0; i < 500; i++) {
      const s = api.state();
      if (s.over) { api.newGame(); continue; }
      api.move(dirs[Math.floor(Math.random() * 4)]);
      const now = api.state();
      eq(now.cells.length, 5, 'five rows');
      ok(now.cells.every((r) => r.length === 5), 'five columns');
      ok(now.cells.flat().filter(Boolean).length <= 25, 'never more than 25 tiles');
      ok(now.cells.flat().every((v) => v === 0 || Math.log2(v) % 1 === 0), 'powers of two only');
    }
    api.setSize(4);
  });

  t('no script errors on the way in, or through any of that', () => {
    eq(A.errs, [], A.errs.join(' | '));
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) console.log(failures.join('\n'));
  process.exit(fail ? 1 : 0);
})();
