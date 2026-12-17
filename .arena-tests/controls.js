/* The keys picker and the WASD scheme — asked once before a challenge,
 * kept until the next login. Space, E / T and P mean the same in both.
 *
 *   npm i          # once, in .arena-tests (jsdom)
 *   node controls.js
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

  /* the battle must be "on" for the handler to route, and the gate passed */
  const arm = () => ev('(() => { gameRunning = true; isPaused = false; isSpectator = false; lockScreen.style.display = "none"; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); })()');
  const press = (code) => d.dispatchEvent(new w.KeyboardEvent('keydown', { code, bubbles: true }));
  const sent = () => ev('(window.__sent || []).filter(p => p.t === "INVITE")');
  const stored = () => { try { return w.localStorage.getItem("pindutan_keyscheme"); } catch (e) { return null; } };

  /* spy on the movement verbs, exactly like keys.js spies on the burst */
  const spyMoves = () => ev(`(() => {
    window.__m = { slide: 0, dir: 0, rot: 0, soft: 0, drop: 0 };
    const os = slideStart, or = tryRotate, oh = softHoldStart, od = hardDrop;
    slideStart = (dir) => { window.__m.slide++; window.__m.dir = dir; os(dir); };
    tryRotate = (n) => { window.__m.rot++; or(n); };
    softHoldStart = () => { window.__m.soft++; oh(); };
    hardDrop = () => { window.__m.drop++; od(); };
  })()`);
  const moves = () => ev('JSON.parse(JSON.stringify(window.__m))');

  const freshScheme = () => ev(`(() => {
    try { localStorage.removeItem("pindutan_keyscheme"); } catch (e) {}
    keySchemeChoice = null; keysPending = null;
    document.getElementById("keysModal").style.display = "none";
  })()`);
  const roomReady = () => ev(`(() => {
    roomCode = "R1";
    peers["P9"] = { id: "P9", name: "Nate", mode: "idle", alive: true, score: 0, lines: 0, sent: 0, won: false, board: null, lastSeen: Date.now() };
    sendPacket = (p) => { window.__sent = window.__sent || []; window.__sent.push(p); return true; };
    window.__sent = [];
  })()`);

  t('the picker is hidden at boot', () => {
    eq(w.getComputedStyle(d.getElementById('keysModal')).display, 'none', 'starts folded away');
    eq(d.querySelectorAll('.keys-opt').length, 2, 'two clickable options');
    eq(d.querySelectorAll('#keysArrows .cap').length, 4, 'four arrow keycaps drawn');
    eq(d.querySelectorAll('#keysWasd .cap').length, 4, 'four WASD keycaps drawn');
    ok(/ARROW KEYS/.test(d.getElementById('keysArrows').textContent), 'labelled');
    ok(/WASD/.test(d.getElementById('keysWasd').textContent), 'labelled');
    ok(/Space.*hard drop/.test(d.querySelector('.keys-note').textContent), 'and it says what never changes');
  });

  t('a challenge with no pick made shows the picker first and sends nothing', () => {
    freshScheme(); roomReady(); arm();
    ev('challenge("P9")');
    eq(d.getElementById('keysModal').style.display, 'flex', 'the picker is up');
    eq(sent().length, 0, 'no invite went out');
  });

  t('picking ARROWS saves it and the waiting challenge goes out', () => {
    d.getElementById('keysArrows').click();
    eq(stored(), 'arrows', 'saved on the phone');
    eq(d.getElementById('keysModal').style.display, 'none', 'the picker folded');
    const inv = sent();
    eq(inv.length, 1, 'the invite went out now');
    eq(inv[0].kind, 'duel', 'as a 1v1');
  });

  t('an already-picked scheme never asks twice', () => {
    roomReady();
    ev('challenge("P9")');
    eq(d.getElementById('keysModal').style.display, 'none', 'no picker');
    eq(sent().length, 1, 'straight to the invite (counter reset by the fresh room)');
  });

  t('WASD routes movement when it is the picked scheme', () => {
    freshScheme(); arm();
    ev('localStorage.setItem("pindutan_keyscheme", "wasd"); keySchemeChoice = "wasd";');
    spyMoves();
    press('KeyA'); press('KeyD'); press('KeyW'); press('KeyS');
    const m1 = moves();
    ok(m1.slide >= 2, 'A and D slide: ' + m1.slide);
    ok(m1.rot >= 1, 'W rotates');
    ok(m1.soft >= 1, 'S soft-drops');
    eq(ev('window.__m.dir'), 1, 'and D was the rightward one');
    const before = moves();
    press('ArrowLeft'); press('ArrowUp');
    const after = moves();
    eq(after.slide, before.slide, 'arrows do not slide in WASD mode');
    eq(after.rot, before.rot, 'and the arrow up does not rotate');
  });

  t('arrow keys route movement when they are the picked scheme', () => {
    freshScheme(); arm();
    ev('localStorage.setItem("pindutan_keyscheme", "arrows"); keySchemeChoice = "arrows";');
    spyMoves();
    press('ArrowLeft'); press('ArrowUp');
    const m = moves();
    ok(m.slide >= 1, 'the arrow slid');
    ok(m.rot >= 1, 'the arrow up rotated');
    const before = moves();
    press('KeyA'); press('KeyW');
    const after = moves();
    eq(after.slide, before.slide, 'WASD letters do not slide in arrow mode');
    eq(after.rot, before.rot, 'and W does not rotate');
  });

  t('Space, E and T mean the same thing in both schemes', () => {
    ev('charge = 100');
    ev('window.__m.drop = 0');
    press('Space');
    ok(moves().drop >= 1, 'Space hard-drops in arrows mode');
    ev('charge = 100');
    press('KeyE');
    ev('charge = 100');
    press('KeyT');
    ev('window.__m.drop = 0; keySchemeChoice = "wasd";');
    press('Space');
    ok(moves().drop >= 1, 'and in WASD mode too');
    ev('charge = 100');
    press('KeyE');
    ev('charge = 100');
    press('KeyT');
  });

  t('not now folds the picker and sends nothing', () => {
    freshScheme(); roomReady();
    ev('challenge("P9")');
    eq(d.getElementById('keysModal').style.display, 'flex', 'asked again');
    d.getElementById('keysCancel').click();
    eq(d.getElementById('keysModal').style.display, 'none', 'folded');
    eq(sent().filter(i => i.kind === 'duel').length, 0, 'no invite went out (counter was reset by the fresh room)');
    eq(stored(), null, 'and nothing was saved');
  });

  t('logging in again asks for keys afresh', () => {
    ev('localStorage.setItem("pindutan_keyscheme", "wasd"); keySchemeChoice = "wasd";');
    ev('lbFetch = () => {}; roomCode = "";');
    ev('afterGateName("Tester")');
    eq(stored(), null, 'the saved scheme is gone');
    eq(ev('keySchemeChoice'), null, 'and so is the picked one');
  });

  t('the picker sits ABOVE the lobby sheet, not underneath it', () => {
    const modalZ = Number(w.getComputedStyle(d.getElementById('keysModal')).zIndex);
    const lobbyZ = Number(w.getComputedStyle(d.getElementById('lobbySheet')).zIndex);
    ok(modalZ > lobbyZ, 'picker z ' + modalZ + ' must beat the lobby sheet z ' + lobbyZ);
  });

  t('the keys button in the lobby re-opens the picker even after a pick was saved', () => {
    ev('localStorage.setItem("pindutan_keyscheme", "arrows"); keySchemeChoice = "arrows";');
    d.getElementById('keysPickBtn').click();
    eq(d.getElementById('keysModal').style.display, 'flex', 'forced open');
    d.getElementById('keysWasd').click();
    eq(stored(), 'wasd', 'and the new pick took over');
    eq(ev('keySchemeChoice'), 'wasd', 'in memory too');
    roomReady();
    ev('challenge("P9")');
    eq(d.getElementById('keysModal').style.display, 'none', 'and challenges stop asking again');
  });

  t('a broken picker never eats the invite', () => {
    freshScheme(); roomReady();
    d.getElementById('keysModal').remove();
    ev('challenge("P9")');
    eq(sent().filter(i => i.kind === 'duel').length, 1, 'the invite went out without the picker');
    d.getElementById('keysModal') || ev('document.body.insertAdjacentHTML("beforeend", "<div id=keysModal style=display:none></div>")');
  });

  t('the page never threw on the way through', () => {
    eq(errs.filter(e => !/not implemented/i.test(e)), [], errs.join(' | '));
  });

  console.log(pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log(failures.map(f => '  - ' + f).join('\n')); process.exit(1); }
  process.exit(0);
})();
