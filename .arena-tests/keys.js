/* The T shortcut joins E for the Pindutan burst — same route, same guards.
 *
 *   npm i          # once, in .arena-tests (jsdom)
 *   node keys.js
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

  /* a counting stand-in over the real burst: the tests watch the routing,
     and the real body still runs so its own guards are exercised too */
  ev(`(() => {
    window.__burst = 0;
    const orig = tryBurst;
    tryBurst = function () { window.__burst++; orig(); };
  })()`);
  const press = (code) => d.dispatchEvent(new w.KeyboardEvent('keydown', { code, bubbles: true }));
  /* the real page hides the lock screen when the gate accepts a name — pass the gate first */
  const arm = () => ev('gameRunning = true; isPaused = false; isSpectator = false; charge = 100; lockScreen.style.display = "none"; if (document.activeElement && document.activeElement.blur) document.activeElement.blur();');

  t('both letters route to the burst while the battle runs', () => {
    arm();
    press('KeyE');
    eq(ev('window.__burst'), 1, 'E fired once');
    ev('charge = 100');
    press('KeyT');
    eq(ev('window.__burst'), 2, 'T fired too');
  });

  t('a short gauge keeps its charge, whichever letter you press', () => {
    ev('charge = 40');
    press('KeyT');
    eq(ev('window.__burst'), 3, 'the letter still routes');
    eq(ev('charge'), 40, 'and the gauge kept its charge');
  });

  t('no battle running, neither letter does anything', () => {
    ev('gameRunning = false; charge = 100');
    press('KeyT');
    press('KeyE');
    eq(ev('window.__burst'), 3, 'the handler stops before the switch');
  });

  t('typing in a field never fires the burst', () => {
    arm();
    const input = d.createElement('input');
    d.body.appendChild(input);
    input.focus();
    eq(d.activeElement, input, 'the field has the focus');
    press('KeyT');
    press('KeyE');
    eq(ev('window.__burst'), 3, 'the input guard ate both');
    input.remove();
  });

  t('the help line names both letters', () => {
    ok(/<b>E \/ T<\/b> Pindutan burst/.test(fs.readFileSync(PAGE, 'utf8')), 'E / T on the help line');
  });

  t('and the page never threw on the way through', () => {
    eq(errs.filter(e => !/not implemented/i.test(e)), [], errs.join(' | '));
  });

  console.log(pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log(failures.map(f => '  - ' + f).join('\n')); process.exit(1); }
  process.exit(0);
})();
