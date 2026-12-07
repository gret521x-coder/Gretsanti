/* God mode's login history must only ever grow.
 *
 * The bug: the list was cut to its last 400 rows ("the oldest visits fall off the
 * top"), so in a busy lobby — or after a while of testing — names and first-seen
 * dates quietly disappeared from History. Now a long list folds the oldest visits
 * of each name into one row that keeps the count, the first time and the last, so
 * nothing is lost; only the Clear question takes anything away.
 *
 *   npm i          # once, in .arena-tests (jsdom)
 *   node god.js
 */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
/* GOD_PAGE lets this be pointed at another copy — used once, to prove these checks
   actually fail on the old lossy version. */
const PAGE = process.env.GOD_PAGE || path.join(ROOT, 'labs', 'pindutan-v21.html');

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
      /* the page asks the relays for things; nothing here needs a network */
      w.fetch = () => Promise.reject(new Error('offline in the harness'));
      w.WebSocket = function () { return { close() { }, send() { }, addEventListener() { }, readyState: 3 }; };
      w.RTCPeerConnection = function () { return { close() { }, createOffer: () => Promise.resolve({}), setLocalDescription: () => Promise.resolve() }; };
      w.AudioContext = function () { return { state: 'running', currentTime: 0, destination: {}, resume() { }, createOscillator() { return { connect() { }, start() { }, stop() { }, frequency: { setValueAtTime() { } } }; }, createGain() { return { connect() { }, gain: { setValueAtTime() { } } }; } }; };
      w.matchMedia = w.matchMedia || (q => ({ matches: false, media: q, addEventListener() { }, removeEventListener() { }, addListener() { }, removeListener() { } }));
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

  ok(typeof w.eval('typeof godLogSeen') === 'string' && w.eval('typeof godLogSeen') === 'function',
    'the page exposes the login log');

  /* a clean list, and nobody else in the lobby. Every copy is emptied, the way
     the maker's Clear does it — removing one key is no longer enough. */
  const wipe = () => w.eval('(() => { try { localStorage.removeItem("pindutan_god_log"); localStorage.removeItem("pindutan_god_log_bak"); localStorage.removeItem("pindutan_god_log_out"); localStorage.removeItem("pindutan_god_log_cut"); } catch (e) {} godLogCache = null; godLogRestored = 0; godLogFromHost = 0; })()');
  w.eval('setCreator(true); peers = {};');
  wipe();

  const NAMES = ['Nate', 'Bea', 'Kiko', 'Rey', 'Jm'];
  const ARRIVALS = 700;

  /* ---- 1. nothing falls off the top ---- */
  const started = Date.now();
  w.eval(`(() => {
    for (let i = 0; i < ${ARRIVALS}; i++) {
      godLogSeen('p' + i, ${JSON.stringify(NAMES)}[i % 5], false);
    }
  })()`);

  t('seven hundred arrivals: the log stays bounded but keeps every visit', () => {
    const rows = w.eval('godLogRead().length');
    const visits = w.eval('godLogRead().reduce((n, e) => n + (e.visits || 1), 0)');
    ok(rows <= w.eval('GOD_LOG_MAX'), 'rows held one by one stay under the cap: ' + rows + ' / ' + w.eval('GOD_LOG_MAX'));
    eq(visits, ARRIVALS, 'and every arrival is still counted');
  });

  t('and no name is lost', () => {
    const names = w.eval('godHistoryRows().map(r => r.name).sort()');
    eq(names, NAMES.slice().sort(), 'all five, still there');
  });

  t('the visits add up per name', () => {
    const rows = w.eval('godHistoryRows().map(r => ({ name: r.name, visits: r.visits })).sort((a, b) => a.name < b.name ? -1 : 1)');
    rows.forEach(r => eq(r.visits, ARRIVALS / NAMES.length, r.name + '\u2019s visits'));
  });

  t('the first time anyone walked in is still the first time', () => {
    const first = w.eval('Math.min.apply(null, godHistoryRows().map(r => r.first))');
    ok(first >= started - 5000 && first <= Date.now(), 'a real stamp, from this run: ' + first);
    ok(first < started + 5000, 'the earliest arrival was not thrown away');
  });

  t('the pane head counts names and visits, not rows', () => {
    w.eval('openGod(); godTab("history");');
    const d = w.document;
    eq(d.getElementById('godHistCount').textContent, '5', 'five names on the tab');
    ok(new RegExp('5 names · ' + ARRIVALS + ' visits').test(d.getElementById('godHistTotal').textContent),
      'and the head counts visits: ' + d.getElementById('godHistTotal').textContent);
    const painted = [...d.querySelectorAll('#godHistory .god-log-row')];
    eq(painted.length, 5, 'five rows on the pane');
  });

  t('another seven hundred arrivals do not lose the first seven hundred', () => {
    w.eval(`(() => { const N = ${JSON.stringify(NAMES)}; for (let i = 700; i < 1400; i++) godLogSeen("p" + i, N[i % 5], false); })()`);
    const visits = w.eval('godLogRead().reduce((n, e) => n + (e.visits || 1), 0)');
    eq(visits, 1400, 'fourteen hundred visits in fourteen hundred arrivals');
    ok(w.eval('godLogRead().length') <= w.eval('GOD_LOG_MAX'), 'and the phone copy is still under its cap: ' + w.eval('godLogRead().length'));
    const first = w.eval('Math.min.apply(null, godHistoryRows().map(r => r.first))');
    ok(first >= started - 5000 && first < started + 5000, 'the very first arrival is still the first: ' + first);
    const names = w.eval('godHistoryRows().map(r => r.name).sort()');
    eq(names, NAMES.slice().sort(), 'still five names');
  });

  t('past the cap, five thousand visits still count as five thousand', () => {
    wipe();
    w.eval(`(() => {
      const now = Date.now();
      const list = [];
      for (let i = 0; i < 5000; i++) {
        list.push({ id: "c" + i, name: "Name" + (i % 5), at: now - (5000 - i) * 1000, last: now - (5000 - i) * 1000 });
      }
      godLogSave(list);
    })()`);
    const visits = w.eval('godLogRead().reduce((n, e) => n + (e.visits || 1), 0)');
    eq(visits, 5000, 'every visit is still counted');
    ok(w.eval('godLogRead().length') <= w.eval('GOD_LOG_MAX'), 'and the list is folded to the cap: ' + w.eval('godLogRead().length'));
    eq(w.eval('godHistoryRows().map(r => r.name).sort()'), ['Name0', 'Name1', 'Name2', 'Name3', 'Name4'], 'all five names survive');
    eq(w.eval('godHistoryRows().reduce((n, r) => n + r.visits, 0)'), 5000, 'and the pane adds up to five thousand');
  });

  /* ---- 2. what is on the phone survives a reload ---- */
  t('a fresh read finds the same history on the phone', () => {
    const before = w.eval('godHistoryRows().map(r => r.name + ":" + r.visits).sort().join(",")');
    const after = w.eval('(godLogCache = null, godHistoryRows().map(r => r.name + ":" + r.visits).sort().join(","))');
    eq(after, before, 'same names, same counts');
    const stored = JSON.parse(w.eval('localStorage.getItem("pindutan_god_log")'));
    ok(Array.isArray(stored) && stored.length > 0, 'and it is written down: ' + (stored && stored.length) + ' rows');
    ok(stored.length <= w.eval('GOD_LOG_MAX'), 'the phone copy stays under its cap too: ' + stored.length);
  });

  /* ---- 3. a name that comes back is one visit more, not a new row storm ---- */
  t('a returning phone is a visit, never a lost name', () => {
    wipe();
    w.eval('(() => { const now = Date.now(); godLogSave([{ id: "n1", name: "Nate", at: now - 600000, last: now - 600000 }]); })()');
    const beforeVisits = w.eval('godHistoryRows().find(r => r.name === "Nate").visits');
    w.eval('(() => { const e = godLogRead().filter(r => r.name === "Nate"); e.forEach(r => { r.last = Date.now() - 5 * 60 * 1000; }); })()');
    w.eval('godLogSeen("returning-1", "Nate", false)');
    const afterVisits = w.eval('godHistoryRows().find(r => r.name === "Nate").visits');
    eq(afterVisits, beforeVisits + 1, 'one more visit for Nate');
    eq(w.eval('godHistoryRows().length'), 1, 'and still one name, one visit more');
  });

  /* ---- 3b. a rename inside one visit keeps the name they walked in with ---- */
  t('a rename mid-visit shows both names, not just the new one', () => {
    wipe();
    w.eval('godLogSeen("rename-1", "Nate", false); godLogSeen("rename-1", "Bea", false);');
    eq(w.eval('godHistoryRows().length'), 1, 'one phone, one row');
    eq(w.eval('godHistoryRows()[0].name'), 'Bea', 'the name they use now');
    eq(w.eval('godHistoryRows()[0].was'), ['Nate'], 'and the name they walked in with, kept');
    w.eval('openGod(); godTab("history");');
    const txt = w.document.querySelector('#godHistory .god-log-row').textContent;
    ok(/Bea/.test(txt) && /was Nate/.test(txt), 'the pane says both: ' + txt.replace(/\s+/g, ' ').trim());
  });

  /* a rename only adds a visit; it never drops the old one */
  t('and the visit it happened in is still one visit', () => {
    eq(w.eval('godHistoryRows()[0].visits'), 1, 'one visit for the row');
    w.eval('godLogSeen("rename-2", "Kiko", false); godLogSeen("rename-2", "Kiko", false)');
    eq(w.eval('godHistoryRows().length'), 2, 'a quiet second phone is its own row, no rename invented');
    eq(w.eval('JSON.stringify(godHistoryRows().find(r => r.name === "Kiko").was)'), '[]', 'with nothing "was"');
  });

  /* ---- 3c. no copy of the list can delete another ---- */
  t('a tab left open since yesterday cannot take rows away', () => {
    wipe();
    w.eval('(() => { const now = Date.now(); for (let i = 0; i < 5; i++) godLogSeen("old" + i, "Name" + i, false); })()');
    eq(w.eval('godLogRead().length'), 5, 'five on the phone');
    /* the stale tab: its cache only ever saw two of them */
    w.eval('(() => { const stale = godLogRead().slice(0, 2); godLogSave(stale); })()');
    eq(w.eval('godLogRead().length'), 5, 'still five — the save was a merge');
    eq(w.eval('JSON.parse(localStorage.getItem("pindutan_god_log")).length'), 5, 'and the phone kept all five');
  });

  t('the list is kept in a second place, and comes back from it', () => {
    eq(w.eval('JSON.parse(localStorage.getItem("pindutan_god_log_bak")).length'), 5, 'the backup has them too');
    w.eval('localStorage.removeItem("pindutan_god_log"); godLogCache = null;');
    eq(w.eval('godLogRead().length'), 0, 'the main copy is gone');
    w.eval('godLogRestore()');
    eq(w.eval('godLogRead().length'), 5, 'the way back in finds them again');
  });

  t('when the list is found again, the pane says so', () => {
    wipe();
    w.eval(`(() => {
      const now = Date.now();
      godLogSave([{ id: "r1", name: "Nate", at: now - 1000, last: now - 1000 }]);
      localStorage.removeItem("pindutan_god_log"); godLogCache = null;
      godLogRestore();
    })()`);
    eq(w.eval('godLogRead().length'), 1, 'the visit is back');
    eq(w.eval('godLogRestored'), 1, 'and the page knows it was found, not saved');
    w.eval('openGod(); godTab("history")');
    ok(/Found again from this phone's other copies/.test(w.document.getElementById('godHistory').textContent),
      'the pane says where it came from');
  });

  t('a day later the names are still there', () => {
    wipe();
    const day = 86400000;
    w.eval(`(() => {
      const now = Date.now();
      godLogSave([
        { id: "d1", name: "Nate", at: now - 3 * ${day}, last: now - 3 * ${day} },
        { id: "d2", name: "Bea", at: now - 2 * ${day}, last: now - 2 * ${day} },
        { id: "d3", name: "Kiko", at: now - ${day}, last: now - ${day} }
      ]);
      godLogRestore();
    })()`);
    eq(w.eval('godHistoryRows().length'), 3, 'three names, three days back');
    eq(w.eval('godLogRead().length'), 3, 'and three visits, none dropped for being old');
    w.eval('openGod(); godTab("history");');
    const names = [...w.document.querySelectorAll('#godHistory .god-log-row')].map(r => r.dataset.name).sort();
    eq(names, ['Bea', 'Kiko', 'Nate'], 'the pane still lists all of them');
  });

  t('two copies whose clocks disagree still make one visit', () => {
    wipe();
    const at = Date.now();
    w.eval(`(() => {
      godLogSave([{ id: "k1", name: "Kiko", at: ${at}, last: ${at} }]);
      godLogSave([{ id: "k1", name: "Kiko", at: ${at + 3000}, last: ${at + 3000} }]);
    })()`);
    eq(w.eval('godLogRead().length'), 1, 'three seconds apart is the same visit');
  });

  t('but two visits five minutes apart stay two', () => {
    wipe();
    const at = Date.now();
    w.eval(`(() => {
      godLogSave([{ id: "k2", name: "Kiko", at: ${at}, last: ${at} }]);
      godLogSave([{ id: "k2", name: "Kiko", at: ${at + 300000}, last: ${at + 300000} }]);
    })()`);
    eq(w.eval('godLogRead().length'), 2, 'a real silence is a new visit');
  });

  t('one visit seen under two names in two copies keeps both names', () => {
    wipe();
    const at = Date.now();
    w.eval(`(() => {
      /* copy one: the visit as it started. copy two: the same visit, renamed. */
      const a = [{ id: "z1", name: "Nate", at: ${at}, last: ${at} }];
      const b = [{ id: "z1", name: "Bea", at: ${at}, last: ${at + 1000} }];
      godLogSave(a);
      godLogSave(b);
    })()`);
    eq(w.eval('godLogRead().length'), 1, 'still one visit');
    eq(w.eval('godLogRead()[0].name'), 'Bea', 'the fresher name wins the row');
    eq(w.eval('godLogRead()[0].was'), ['Nate'], 'and the old one is kept, not dropped');
  });

  /* ---- 4. Clear is the only thing that takes anything away ---- */
  t('Clear still asks, and only its yes empties it', () => {
    const d = w.document;
    const before = w.eval('godLogRead().reduce((n, e) => n + (e.visits || 1), 0)');
    ok(before > 0, 'there is something to clear: ' + before);
    d.getElementById('godHistClear').click();
    eq(d.getElementById('godConfirm').hidden, false, 'the question is up');
    d.getElementById('godConfirmNo').click();
    eq(w.eval('godLogRead().reduce((n, e) => n + (e.visits || 1), 0)'), before, 'a no takes nothing');
    d.getElementById('godHistClear').click();
    d.getElementById('godConfirmYes').click();
    eq(w.eval('godLogRead().length'), 0, 'a yes empties it');
    eq(w.eval('godLogRead().reduce((n, e) => n + (e.visits || 1), 0)'), 0, 'every visit with it');
    eq(w.eval('localStorage.getItem("pindutan_god_log")'), '[]', 'the list on the phone is empty');
    eq(w.eval('localStorage.getItem("pindutan_god_log_bak")'), '[]', 'and so is the backup');
    eq(w.eval('(godLogCache = null, godLogRestore(), godLogRead().length)'), 0, 'and nothing comes back on the way in');
  });

  /* ---- the host keeps the maker's copy ---- */
  await ta('a walk-in goes up to the host, signed', async () => {
    wipe();
    const calls = [];
    w.fetch = (url, opts) => {
      const u = String(url), o = opts || {};
      calls.push({ url: u, opts: o });
      if (u.indexOf('action=logins') >= 0 && o.method === 'POST' && String(o.body || '').indexOf('"rows"') >= 0) {
        return Promise.resolve({ ok: true, json: async () => ({ ok: true, added: 1 }) });
      }
      return Promise.reject(new Error('offline'));
    };
    w.eval('godLogSeen("self", "Nate", true)');
    await wait(60);
    const post = calls.find(c => c.url.indexOf('action=logins') >= 0 && c.opts.method === 'POST' &&
      String(c.opts.body || '').indexOf('"rows"') >= 0);
    ok(post, 'the visit went up to the host');
    const body = JSON.parse(post.opts.body);
    eq(body.rows.length, 1, 'one row in the post');
    eq(body.rows[0].name, 'Nate', 'naming who walked in');
    ok(Number.isFinite(body.ts), 'with the send time');
    ok(/^[0-9a-f]{16}$/.test(body.sig), 'and a signature');
    eq(w.eval(`godLogSign(${JSON.stringify(body.rows)}, ${body.ts})`), body.sig, 'the signature the host checks');
    eq(w.eval('godLogOutRead().length'), 0, 'and it left the outbox once the host said yes');
    w.fetch = () => Promise.reject(new Error('offline in the harness'));
  });

  await ta('offline, the visit waits on the phone and goes up next time', async () => {
    wipe();
    w.fetch = () => Promise.reject(new Error('offline'));
    w.eval('godLogSeen("self", "Kiko", true)');
    await wait(40);
    eq(w.eval('godLogOutRead().length'), 1, 'kept in the outbox');
    eq(w.eval('godLogRead().length'), 1, 'and on the phone');
    let posted = null;
    w.fetch = (url, opts) => {
      if (String(url).indexOf('action=logins') >= 0 && opts && opts.method === 'POST' &&
          String(opts.body || '').indexOf('"rows"') >= 0) {
        posted = JSON.parse(opts.body);
        return Promise.resolve({ ok: true, json: async () => ({ ok: true, added: 1 }) });
      }
      return Promise.reject(new Error('offline'));
    };
    eq(await w.eval('godLogFlush()'), true, 'the host is back');
    eq(w.eval('godLogOutRead().length'), 0, 'the visit went up and the queue emptied');
    ok(posted && posted.rows.length === 1 && posted.rows[0].name === 'Kiko', 'with the right row');
    w.fetch = () => Promise.reject(new Error('offline in the harness'));
  });

  await ta('only God mode reads the host copy', async () => {
    wipe();
    w.eval('openGod(); godTab("history");');            /* any pull here uses the harness stub */
    const calls = [];
    const hostRow = { id: 'h1', name: 'Hostella', at: Date.now() - 60000, last: Date.now() - 30000 };
    w.fetch = (url, opts) => {
      const u = String(url);
      calls.push({ url: u, opts: opts || {} });
      if (u.indexOf('action=logins') >= 0 && u.indexOf('key=') >= 0) {
        return Promise.resolve({ ok: true, json: async () => ({ ok: true, rows: [hostRow] }) });
      }
      return Promise.reject(new Error('offline'));
    };
    w.eval('setCreator(false)');
    eq(await w.eval('godLogPull(true)'), 0, "a player's copy never asks");
    ok(!calls.some(c => c.url.indexOf('action=logins&key=') >= 0), 'and no keyed request went out');
    w.eval('setCreator(true)');
    w.eval('openGod(); godTab("history");');        /* losing the key closed the sheet: take it back */
    eq(await w.eval('godLogPull(true)'), 1, 'the maker pulls the host copy');
    ok(calls.some(c => c.url.indexOf('action=logins&key=') >= 0), 'with the shared key on the read');
    eq(w.eval('godLogRead().length'), 1, 'the visit is on the phone now');
    const text = w.document.getElementById('godHistory').textContent;
    ok(/Hostella/.test(text), 'and in the pane');
    ok(/From the host/.test(text), 'saying where it came from: ' + text.replace(/\s+/g, ' ').trim().slice(-120));
    w.fetch = () => Promise.reject(new Error('offline in the harness'));
  });

  await ta('Clear empties the host box too', async () => {
    wipe();
    w.eval('godLogSeen("self", "Nate", true)');         /* one visit on the phone (and queued) */
    const calls = [];
    w.fetch = (url, opts) => {
      calls.push({ url: String(url), opts: opts || {} });
      if (String(url).indexOf('action=logins') >= 0 && opts && opts.method === 'POST') {
        return Promise.resolve({ ok: true, json: async () => ({ ok: true, cleared: true }) });
      }
      return Promise.reject(new Error('offline'));
    };
    w.eval('godLogSave([], { clear: true })');
    await wait(50);
    eq(w.eval('localStorage.getItem("pindutan_god_log")'), '[]', 'the main copy is empty');
    ok(w.eval('localStorage.getItem("pindutan_god_log_cut")'), 'the cut stamp is set');
    eq(w.eval('godLogOutRead().length'), 0, 'the outbox died with it');
    const clearPost = calls.find(c => c.opts.method === 'POST' && String(c.opts.body || '').indexOf('"clear"') >= 0);
    ok(clearPost, 'the host was told to empty its box');
    const body = JSON.parse(clearPost.opts.body);
    eq(body.clear, true, 'with the clear flag');
    ok(!!body.key, 'and the shared key');
    w.fetch = () => Promise.reject(new Error('offline in the harness'));
  });

  t('folded rows never travel to the host', () => {
    wipe();
    w.eval(`(() => {
      const now = Date.now();
      const list = [];
      for (let i = 0; i < 5000; i++) {
        list.push({ id: "c" + i, name: "Name" + (i % 5), at: now - (5000 - i) * 1000, last: now - (5000 - i) * 1000 });
      }
      godLogSave(list);
    })()`);
    const box = w.eval('JSON.parse(localStorage.getItem("pindutan_god_log_out") || "[]")');
    ok(box.length > 0 && box.length <= 120, 'the outbox is capped at its newest: ' + box.length);
    ok(box.every(r => !r.folded && typeof r.id === 'string'), 'and no folded row among them');
    ok(w.eval('godLogRead().some(r => r.folded)'), 'the phone still folds its own list');
  });

  t('and the page never threw on the way through', () => {
    eq(errs.filter(e => !/not implemented/i.test(e)), [], errs.join(' | '));
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) console.log(failures.join('\n'));
  process.exit(fail ? 1 : 0);
})();
