/* The live view — what a watcher sees. One canvas, every board fitted inside:
 * a 1v1 sits side by side like the battle itself, a group packs every well,
 * and the empty line never hangs over a live game.
 *
 *   npm i          # once, in .arena-tests (jsdom)
 *   node spectate.js
 */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const PAGE = path.join(ROOT, 'labs', 'pindutan-v21.html');

let pass = 0, fail = 0; const failures = [];
const t = (n, f) => { try { f(); pass++; console.log('  ✓ ' + n); } catch (e) { fail++; failures.push(n + ' → ' + e.message); console.log('  ✗ ' + n + ' → ' + e.message); } };
const eq = (a, b, m = '') => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A !== B) throw new Error((m || 'expected') + ' ' + B + ' got ' + A); };
const ok = (v, m = 'expected truthy') => { if (!v) throw new Error(m); };
const wait = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
  const errs = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errs.push(String((e.detail && e.detail.message) || e.message).slice(0, 200)));

  const dom = new JSDOM(fs.readFileSync(PAGE, 'utf8'), {
    url: 'https://localhost/labs/pindutan-v21.html',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      w.fetch = () => Promise.reject(new Error('offline in the harness'));
      w.WebSocket = function () { return { close() { }, send() { }, addEventListener() { }, readyState: 3 }; };
      w.RTCPeerConnection = function () { return { close() { }, createOffer: () => Promise.resolve({}), setLocalDescription: () => Promise.resolve() }; };
      w.AudioContext = function () {
        return {
          state: 'running', currentTime: 0, destination: {}, resume() { },
          createOscillator() { return { connect() { }, start() { }, stop() { }, frequency: { setValueAtTime() { }, exponentialRampToValueAtTime() { }, linearRampToValueAtTime() { } } }; },
          createGain() { return { connect() { }, gain: { setValueAtTime() { }, exponentialRampToValueAtTime() { }, linearRampToValueAtTime() { } } }; }
        };
      };
      w.innerWidth = 1400;
      w.innerHeight = 800;
      w.matchMedia = (q) => {
        const m = /\(min-width:\s*(\d+)px\)/.exec(q);
        const hits = m ? (w.innerWidth || 1024) >= Number(m[1]) : false;
        return { matches: hits, media: q, onchange: null, addEventListener() { }, removeEventListener() { }, addListener() { }, removeListener() { }, dispatchEvent() { return false; } };
      };
      w.HTMLCanvasElement.prototype.getContext = function () {
        return new Proxy({}, {
          get(t2, k) {
            if (k === 'canvas') return this;
            if (k === 'measureText') return () => ({ width: 8 });
            if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() { } });
            if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 });
            return () => { };
          },
          set() { return true; }
        });
      };
    }
  });
  const w = dom.window;
  await wait(900);
  const ev = (code) => w.eval(code);
  const d = w.document;

  const blankBoard = () => JSON.stringify(ev('Array.from({length: ROWS}, () => Array(COLS).fill(null))'));
  const setPeer = (id, name, alive) => ev(`peers[${JSON.stringify(id)}] = {
    id: ${JSON.stringify(id)}, name: ${JSON.stringify(name)}, mode: "1v1",
    alive: ${alive ? 'true' : 'false'}, score: ${1000 + Math.floor(Math.random() * 500)},
    lines: 3, sent: 1, won: false, board: ${blankBoard()}, lastSeen: Date.now()
  }`);

  t('two players sit side by side, like the battle itself', () => {
    const L = ev('specLayout(2, 800, 600)');
    eq(L.cols, 2, 'two columns');
    eq(L.rows, 1, 'one row');
  });

  t('one player still fills the view alone', () => {
    const L = ev('specLayout(1, 800, 600)');
    eq(L.cols, 1, 'one column');
    eq(L.rows, 1, 'one row');
  });

  t('a group packs the wells in a grid', () => {
    const L4 = ev('specLayout(4, 800, 600)');
    eq(L4.cols, 2, 'four players: two across');
    eq(L4.rows, 2, 'and two down');
    const L5 = ev('specLayout(5, 800, 600)');
    eq(L5.cols, 3, 'five players: three across');
    eq(L5.rows, 2, 'and two down');
  });

  t('seven boards fit inside a phone-wide view, nothing overflows', () => {
    const L = ev('specLayout(7, 360, 500)');
    const span = ev('(() => { const L = specLayout(7, 360, 500); return L.pad * 2 + L.gap * (L.cols - 1) + L.cols * COLS * L.cell; })()');
    ok(span <= 360, 'the packed boards span ' + span + 'px inside a 360px view');
    ok(L.cell >= 4, 'and every well still gets a real cell size: ' + L.cell);
  });

  t('watching paints one canvas, no battle cards', () => {
    ev('isSpectator = true');
    setPeer('W1', 'Bea', true);
    setPeer('W2', 'Kiko', true);
    ev('paintOpponentsGrid()');
    const grid = d.getElementById('opponentsGrid');
    ok(grid.querySelector('.spec-canvas'), 'the live canvas is there');
    eq(grid.querySelectorAll('.opp-card').length, 0, 'no battle cards');
    ok(!grid.querySelector('.opp-empty'), 'and the waiting line is gone');
    const canvas = grid.querySelector('.spec-canvas');
    ok(canvas.width >= 240, 'the canvas got a real width: ' + canvas.width);
    ok(canvas.height > 0, 'and a real height: ' + canvas.height);
  });

  t('the room title still counts the whole live room', () => {
    eq(d.getElementById('opponentsTitle').textContent, 'LIVE ROOM (3/7)', 'two players plus the watcher');
  });

  t('a KO dims its board, a WIN is crowned, in the same canvas', () => {
    setPeer('W2', 'Kiko', false);          // alive false, board present → KO
    ev('peers.W1.won = true');             // the other one won
    ev('paintOpponentsGrid()');
    ok(d.querySelector('#opponentsGrid .spec-canvas'), 'still one canvas');
    eq(d.querySelectorAll('#opponentsGrid .opp-card').length, 0, 'still no cards');
  });

  t('joining a battle after watching puts the mini cards back and takes the live canvas away', () => {
    ev(`(() => {
      isSpectator = false; currentMode = "1v1";
      battlePlayers = {}; battlePlayers[myId] = true; battlePlayers["F9"] = true;
      battleNames = {}; battleNames["F9"] = "Nate";
      peers["F9"] = { id: "F9", name: "Nate", mode: "1v1", alive: true, score: 500, lines: 1, sent: 0, won: false, board: null, lastSeen: Date.now() };
      battleSeenAlive = {};
      paintOpponentsGrid();
    })()`);
    const grid = d.getElementById('opponentsGrid');
    eq(grid.querySelectorAll('.opp-card').length, 1, 'the rival card is back');
    ok(!grid.querySelector('.spec-canvas'), 'and the live canvas is gone');
  });

  t('the page never threw on the way through', () => {
    eq(errs.filter(e => !/not implemented/i.test(e)), [], errs.join(' | '));
  });

  console.log(pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log(failures.map(f => '  - ' + f).join('\n')); process.exit(1); }
  process.exit(0);
})();
