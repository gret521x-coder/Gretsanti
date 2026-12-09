/* The match history window — on the left of the lobby, for everyone.
 *
 * A battle that ends writes one row per player it was fought against: who,
 * against whom, who won, and when. The window is public (no God mode), the rows
 * are kept on the phone and shared with the room, and nothing ever clears them:
 * a long list folds its oldest rows into a counted line per player.
 *
 *   npm i          # once, in .arena-tests (jsdom)
 *   node match.js
 */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const PAGE = process.env.MH_PAGE || path.join(ROOT, 'labs', 'pindutan-v21.html');

let pass = 0, fail = 0; const failures = [];
const t = (n, f) => { try { f(); pass++; console.log('  ✓ ' + n); } catch (e) { fail++; failures.push(n + ' → ' + e.message); console.log('  ✗ ' + n + ' → ' + e.message); } };
const ta = async (n, f) => { try { await f(); pass++; console.log('  ✓ ' + n); } catch (e) { fail++; failures.push(n + ' → ' + e.message); console.log('  ✗ ' + n + ' → ' + e.message); } };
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
          createOscillator() { return { connect() { }, start() { }, stop() { }, frequency: { setValueAtTime() { } } }; },
          createGain() { return { connect() { }, gain: { setValueAtTime() { } } }; }
        };
      };
      /* a real answer for the one query the rail asks: how wide is this screen? */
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

  /* a clean list, and a battle that this phone is in */
  const reset = () => ev(`(() => {
    try { localStorage.removeItem("pindutan_match_log"); } catch (e) {}
    try { localStorage.removeItem("pindutan_mh_outbox"); } catch (e) {}
    mhCache = null;
    peers = {}; roomCode = "R1"; battleId = "B" + Math.random().toString(36).slice(2, 7);
    battlePlayers = {}; battlePlayers[myId] = true; battleNames = {};
    currentMode = "1v1";
  })()`);

  const foe = (name, id) => ev(`(() => {
    const id = ${JSON.stringify(id || 'F1')};
    battlePlayers[id] = true; battleNames[id] = ${JSON.stringify(name)};
    peers[id] = { id: id, name: ${JSON.stringify(name)}, mode: "1v1", alive: false, board: null };
  })()`);

  t('the window opens with the lobby, on the left, for everyone', () => {
    const rail = d.getElementById('matchRail');
    ok(rail, 'the rail exists');
    ok(/Match history/i.test(rail.textContent), 'and it says what it is');
    ok(d.getElementById('mrList'), 'the list is there');
    ok(d.getElementById('mrCount'), 'and a count');
    eq(ev('isCreator()'), false, 'this is not the maker — no God mode needed');
    ev('openLobby()');
    eq(rail.style.display, 'flex', 'it is open with the lobby');
    eq(rail.style.left, '', 'the docking is CSS, not an inline style');
    const sheet = fs.readFileSync(PAGE, 'utf8');
    const wide = sheet.slice(sheet.indexOf('@media (min-width: 1080px)'));
    ok(/\.match-rail \{[^}]*position?[^}]*left:\s*14px/.test(wide) || /\.match-rail \{[^}]*left:\s*14px/.test(wide),
      'and on a wide screen it is docked down the left edge, not over the lobby');
    eq(d.getElementById('mrTab').style.display, 'none', 'on a wide screen there is no tab to tap');
  });

  t('on a phone the left edge carries a tab instead of covering the lobby', () => {
    const rail = d.getElementById('matchRail');
    const tab = d.getElementById('mrTab');
    ev('closeLobby()');
    Object.defineProperty(w, 'innerWidth', { value: 390, configurable: true });
    ev('openLobby()');
    eq(rail.style.display, 'none', 'the window stays out of the way');
    eq(tab.style.display, 'flex', 'the tab is on the left edge');
    eq(tab.getAttribute('aria-expanded'), 'false');
    tab.click();
    eq(rail.style.display, 'flex', 'a tap opens it');
    eq(tab.style.display, 'none', 'and puts the tab away');
    eq(tab.getAttribute('aria-expanded'), 'true');
    d.getElementById('mrClose').click();
    eq(rail.style.display, 'none', 'the ✕ puts it away again');
    eq(tab.style.display, 'flex', 'and the tab comes back');
    tab.click();
    ev('closeLobby()');
    eq(rail.style.display, 'none', 'leaving the lobby closes it');
    eq(tab.style.display, 'none', 'and takes the tab with it');
    Object.defineProperty(w, 'innerWidth', { value: 1400, configurable: true });
    ev('openLobby()');
    eq(rail.style.display, 'flex', 'wide again, the window is back on the left');
  });

  reset();
  ev('mhPaint()');
  t('with no battles it says so', () => {
    eq(d.getElementById('mrCount').textContent, '0');
    ok(/No battles yet/.test(d.getElementById('mrList').textContent), 'the empty line');
  });

  t('a battle this phone wins is written down, against the player it beat', () => {
    foe('Bea');
    eq(ev('mhRecord(true)'), 1, 'one row written');
    eq(ev('mhRead().length'), 1, 'and it is on the phone');
    const e = ev('mhRead()[0]');
    eq(e.won, 1, 'as a win');
    eq(e.foe, 'Bea', 'against Bea');
    eq(e.who, ev('myDisplayName()'), 'for this phone');
    eq(e.mode, 'duel', 'in a 1v1');
    ok(typeof e.at === 'number', 'with a time');
    const pill = d.querySelector('#mrList .mr-pill');
    ok(/vs Bea/.test(pill.textContent), 'the window says who the match was against: ' + pill.textContent.replace(/\s+/g, ' ').trim());
    ok(/won/.test(pill.querySelector('.mr-verdict').textContent), 'and says who won');
    ok(pill.classList.contains('me'), 'and marks it as yours');
    ok(/^[A-Za-z]+ \d+( \d{4})? · \d\d:\d\d$/.test(pill.querySelector('.mr-when').textContent), 'and the day is on the stamp: ' + pill.querySelector('.mr-when').textContent);
    eq(d.getElementById('mrCount').textContent, '1 player · 1 match', 'the count line');
  });

  t('the same battle recorded twice is one row', () => {
    ev('mhRecord(true)');
    eq(ev('mhRead().length'), 1, 'still one');
  });

  t('a loss is written down too, with the name of who beat you', () => {
    reset(); foe('Kiko', 'F2');
    ev('mhRecord(false)');
    eq(ev('mhRead().length'), 1);
    const pill = d.querySelector('#mrList .mr-pill');
    ok(/vs Kiko/.test(pill.textContent), 'the window says it: ' + pill.textContent.replace(/\s+/g, ' ').trim());
    ok(/lost/.test(pill.querySelector('.mr-verdict').textContent), 'and says who lost');
  });

  t('a group battle is one row per player in it', () => {
    reset();
    foe('Bea', 'F1'); foe('Kiko', 'F2'); foe('Rey', 'F3');
    eq(ev('mhRecord(true)'), 3, 'three rows, one per rival');
    const names = ev('mhRead().map(r => r.foe).sort()');
    eq(names, ['Bea', 'Kiko', 'Rey'], 'all three named');
    ok(ev('mhRead().every(r => r.mode === "duel")'), 'the mode is read off the battle');
  });

  t('a Royale loss names the room, not a beater it never had', () => {
    reset();
    ev('currentMode = "group"');
    foe('Bea', 'F1'); foe('Kiko', 'F2'); foe('Rey', 'F3');
    eq(ev('mhRecord(false)'), 1, 'one row for the one battle');
    eq(ev('mhRead().length'), 1, 'and only one');
    const pill = d.querySelector('#mrList .mr-pill');
    ok(/vs Bea, Kiko, Rey/.test(pill.textContent),
      'the window says who was in it, without claiming each of them beat you: ' + pill.textContent.replace(/\s+/g, ' ').trim());
    ok(!/lost to/.test(pill.textContent), 'and no invented beater');
    ok(/Royale/.test(pill.textContent), 'and wears a Royale tag');
  });

  t('a 1v1 loss still names the one who beat you', () => {
    reset(); foe('Kiko', 'F2');
    ev('mhRecord(false)');
    eq(ev('mhRead().length'), 1);
    ok(/vs Kiko/.test(d.querySelector('#mrList .mr-pill').textContent), 'named');
  });

  t('solo and VS CPU never count', () => {
    reset();
    ev('currentMode = "solo"; battlePlayers = {}');
    eq(ev('mhRecord(true)'), 0, 'nothing written outside a battle');
    eq(ev('mhRead().length'), 0);
  });

  /* ---- the room sees what the other phones fought ---- */
  t('a battle told by another phone lands in the window', () => {
    reset();
    const k = ev('mhKey("Bea", "Nate", "B999")');
    ev(`onPacket({ t: "MH", from: "OTHER", rows: [{ k: ${JSON.stringify(k)}, who: "Bea", foe: "Nate", won: 1, mode: "duel", at: Date.now() }] })`);
    eq(ev('mhRead().length'), 1, 'kept');
    const pill = d.querySelector('#mrList .mr-pill');
    ok(/Bea vs Nate/.test(pill.textContent), 'and it says who she beat');
    ok(/Bea won/.test(pill.querySelector('.mr-verdict').textContent), 'under the player who won');
  });

  t('and the same battle from two phones is still one row', () => {
    const k = ev('mhRead()[0].k');
    ev(`onPacket({ t: "MH", from: "THIRD", rows: [{ k: ${JSON.stringify(k)}, who: "Bea", foe: "Nate", won: 1, mode: "duel", at: Date.now() }] })`);
    eq(ev('mhRead().length'), 1, 'no duplicate');
  });

  t('rubbish in a packet is not written down', () => {
    const before = ev('mhRead().length');
    ev(`onPacket({ t: "MH", from: "X", rows: [
      { k: "", who: "A", foe: "B", won: 1, mode: "duel", at: Date.now() },
      { k: "m>zz>a>b", who: "", foe: "B", won: 1, mode: "duel", at: Date.now() },
      { k: "m>zz>a>c", who: "A", foe: "", won: 1, mode: "duel", at: Date.now() },
      { k: "m>zz>a>d", who: "A", foe: "B", won: 1, mode: "duel", at: "soon" },
      null, 7, "no"
    ] })`);
    eq(ev('mhRead().length'), before, 'nothing kept');
  });

  /* ---- at least ten matches in the window ---- */
  t('thirty matches are shown, and the thirty-first is counted not dropped', () => {
    reset();
    ev(`(() => {
      for (let i = 0; i < 31; i++) {
        const list = mhRead();
        list.push({ k: "m>x>nate>" + i, who: "Nate", foe: "Foe" + i, won: 1, mode: "duel", at: Date.now() - i * 60000 });
        mhSave(list);
      }
      mhPaint();
    })()`);
    eq(d.querySelectorAll('#mrList .mr-pill').length, 30, 'thirty pills in the window');
    ok(/\+1 earlier/.test(d.getElementById('mrList').textContent), 'and the thirty-first is counted: ' + d.getElementById('mrList').textContent.replace(/\s+/g, ' ').trim());
    eq(ev('mhRead().length'), 31, 'all thirty-one are still on the phone');
  });

  t('the newest match is the first pill, the oldest of the thirty last', () => {
    const foes = [...d.querySelectorAll('#mrList .mr-pill .p2')].map(p => p.textContent);
    eq(foes[0], 'Foe0', 'newest first');
    eq(foes[29], 'Foe29', 'thirty of them');
  });

  t('matches are ordered by when they were fought, newest pill first', () => {
    ev(`(() => {
      const list = mhRead();
      list.push({ k: "m>y>kiko>1", who: "Kiko", foe: "Nate", won: 0, mode: "duel", at: Date.now() + 1000 });
      mhSave(list); mhPaint();
    })()`);
    ok(/Kiko vs Nate/.test(d.querySelector('#mrList .mr-pill').textContent), 'the newest match is the first pill');
  });

  /* ---- nothing deletes it ---- */
  t('there is no way to clear it in the window', () => {
    const rail = d.getElementById('matchRail');
    const buttons = [...rail.querySelectorAll('button')];
    eq(buttons.map(b => b.id), ['mrClose'], 'one button: the close on a phone, nothing else');
    ok(!buttons.some(b => /clear|reset|wipe|delete/i.test(b.textContent + b.title)),
      'no clear, no reset, no wipe');
    ok(/never cleared|ever cleared/i.test(rail.textContent), 'and it says so: ' + rail.querySelector('.mr-sub').textContent);
  });

  t('a reload finds the same history on the phone', () => {
    const before = ev('mhRead().length');
    eq(ev('(mhCache = null, mhRead().length)'), before, 'a fresh read finds them');
    const stored = JSON.parse(ev('localStorage.getItem("pindutan_match_log")'));
    eq(stored.length, before, 'and they are written down');
  });

  t('three thousand battles do not fall off the top', () => {
    ev(`(() => {
      try { localStorage.removeItem("pindutan_match_log"); } catch (e) {}
      mhCache = null;
      const list = [];
      for (let i = 0; i < 3000; i++) {
        list.push({ k: "m>big>nate>" + i, who: "Nate", foe: "Foe" + (i % 7), won: i % 3 ? 1 : 0, mode: "duel", at: 1700000000000 + i * 1000 });
      }
      mhSave(list);
    })()`);
    const total = ev('mhRead().reduce((n, r) => n + (r.sum ? (r.wins + r.losses) : 1), 0)');
    eq(total, 3000, 'every battle is still counted');
    ok(ev('mhRead().length') <= 2000, 'the phone copy stays a sensible size: ' + ev('mhRead().length'));
    eq(ev('mhFlat().reduce((n, f) => n + f.battles, 0)'), 3000, 'and the feed still counts three thousand');
    eq(ev('mhFlat().reduce((n, f) => n + (f.sum ? f.wins : (f.won ? 1 : 0)), 0)'), 2000, 'wins add up');
  });

  t('the window stays light with the rest counted', () => {
    ev('mhPaint()');
    ok(d.querySelectorAll('#mrList .mr-pill').length <= 30, 'at most thirty pills: ' + d.querySelectorAll('#mrList .mr-pill').length);
    ok(/\+\d+ earlier/.test(d.getElementById('mrList').textContent), 'and the rest counted: ' + d.getElementById('mrList').textContent.replace(/\s+/g, ' ').trim());
    const laid = [...d.querySelectorAll('#mrList [data-b]')].reduce((n, el) => n + Number(el.dataset.b), 0);
    eq(laid, 3000, 'and nothing dropped from the window count');
  });

  /* ---- it travels with the room ---- */
  t('a newcomer is caught up from what is on the phone', () => {
    reset();
    ev(`(() => {
      const list = mhRead();
      for (let i = 0; i < 5; i++) list.push({ k: "m>hi>bea>" + i, who: "Bea", foe: "Kiko", won: 1, mode: "duel", at: Date.now() });
      mhSave(list); mhSharedAt = 0;
    })()`);
    const sent = [];
    ev('sendPacket = (p) => { window.__sent = window.__sent || []; window.__sent.push(p); return true; }');
    ev('mhCatchUp()');
    ev('mhCatchUp()');
    const packets = ev('(window.__sent || []).filter(p => p.t === "MH")');
    eq(packets.length, 1, 'one packet, not a storm');
    eq(packets[0].rows.length, 5, 'carrying the rows');
    ok(packets[0].rows.every(r => r.k && r.who && r.foe && typeof r.at === 'number'), 'in a shape the other phones read');
    sent.push(1);
  });

  /* ---- the host keeps the public copy ---- */
  await ta('a finished battle is posted to the host, signed', async () => {
    reset(); foe('Bea');
    const calls = [];
    w.fetch = (url, opts) => {
      const u = String(url), o = opts || {};
      calls.push({ url: u, opts: o });
      if (u.indexOf('action=history') >= 0 && o.method === 'POST') {
        return Promise.resolve({ ok: true, json: async () => ({ ok: true, added: 1, rows: [] }) });
      }
      return Promise.reject(new Error('offline'));
    };
    ev('mhRecord(true)');
    await wait(60);
    const post = calls.find(c => c.url.indexOf('action=history') >= 0 && c.opts.method === 'POST');
    ok(post, 'the row went up to the host');
    const body = JSON.parse(post.opts.body);
    eq(body.rows.length, 1, 'one row in the post');
    eq(body.rows[0].foe, 'Bea', 'naming who was beaten');
    ok(Number.isFinite(body.ts), 'with the send time');
    ok(/^[0-9a-f]{16}$/.test(body.sig), 'and a signature');
    eq(ev(`mhSign(${JSON.stringify(body.rows)}, ${body.ts})`), body.sig, 'the signature the host checks');
    eq(ev('mhOutboxRead().length'), 0, 'and it left the outbox once the host said yes');
    w.fetch = () => Promise.reject(new Error('offline in the harness'));
  });

  await ta('offline, the row waits on the phone and goes up next time', async () => {
    reset(); foe('Kiko', 'F2');
    w.fetch = () => Promise.reject(new Error('offline'));
    ev('mhRecord(false)');
    await wait(40);
    eq(ev('mhOutboxRead().length'), 1, 'kept in the outbox');
    eq(ev('mhRead().length'), 1, 'and on the phone');
    let posted = null;
    w.fetch = (url, opts) => {
      if (String(url).indexOf('action=history') >= 0 && opts && opts.method === 'POST') {
        posted = JSON.parse(opts.body);
        return Promise.resolve({ ok: true, json: async () => ({ ok: true, added: 1, rows: [] }) });
      }
      return Promise.reject(new Error('offline'));
    };
    eq(await w.eval('mhOnlineFlush()'), true, 'the host is back');
    eq(ev('mhOutboxRead().length'), 0, 'the row went up and the queue emptied');
    ok(posted && posted.rows.length === 1 && posted.rows[0].foe === 'Kiko', 'with the right row');
    w.fetch = () => Promise.reject(new Error('offline in the harness'));
  });

  await ta('the public window pulls battles this phone never saw', async () => {
    reset();
    const at = Date.now();
    const rows = [
      { k: 'm>on1>nate>bea', who: 'Nate', foe: 'Bea', won: 1, mode: 'duel', at: at - 2000 },
      { k: 'm>on2>kiko>rey', who: 'Kiko', foe: 'Rey', won: 0, mode: 'duel', at: at - 1000 },
      { k: 'm>on3>ace>room', who: 'Ace', foe: 'Bea, Kiko, Rey', won: 0, mode: 'group', at: at }
    ];
    w.fetch = (url) => {
      if (String(url).indexOf('action=history') >= 0) {
        return Promise.resolve({ ok: true, json: async () => ({ ok: true, rows: rows }) });
      }
      return Promise.reject(new Error('offline'));
    };
    eq(await w.eval('mhOnlinePull(true)'), 3, 'all three landed');
    eq(ev('mhRead().length'), 3, 'kept on the phone');
    eq(await w.eval('mhOnlinePull(true)'), 0, 'pulling again adds nothing');
    eq(ev('mhRead().length'), 3, 'still three');
    const text = d.getElementById('mrList').textContent;
    ok(/Nate vs Bea/.test(text) && /Nate won/.test(text), 'the win is in the window');
    ok(/Kiko vs Rey/.test(text) && /Kiko lost/.test(text), 'and the loss');
    ok(/Ace vs Bea, Kiko, Rey/.test(text),
      'the Royale pill keeps the names in the room: ' + text.replace(/\s+/g, ' ').trim().slice(0, 160));
    w.fetch = () => Promise.reject(new Error('offline in the harness'));
  });

  t('the page never threw on the way through', () => {
    eq(errs.filter(e => !/not implemented/i.test(e)), [], errs.join(' | '));
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) console.log(failures.join('\n'));
  process.exit(fail ? 1 : 0);
})();
