/* The ladder Worker — api on Cloudflare, with the public match history.
 *
 * The real labs/worker-leaderboard.js is loaded straight from disk (the
 * `export default` line swapped for a return) and driven with a fake KV, so
 * every check runs against the file that actually ships:
 *
 *   - the ladder: a signed report moves the ranks, a wrong signature does not
 *   - ?action=history: anyone can read it, only a signed POST can append
 *   - one bad row refuses the whole post, the same key is never stored twice
 *   - the window holds the newest 4,000 battles, one GET returns the newest 100
 *
 *   node worker.js
 */
const fs = require('fs');
const path = require('path');

let pass = 0, fail = 0; const failures = [];
const t = (n, f) => { try { f(); pass++; console.log('  ✓ ' + n); } catch (e) { fail++; failures.push(n + ' → ' + e.message); console.log('  ✗ ' + n + ' → ' + e.message); } };
const eq = (a, b, m = '') => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A !== B) throw new Error((m || 'expected') + ' ' + B + ' got ' + A); };
const ok = (v, m = 'expected truthy') => { if (!v) throw new Error(m); };

const SRC = fs.readFileSync(path.join(__dirname, '..', 'labs', 'worker-leaderboard.js'), 'utf8');
ok(SRC.indexOf('export default { fetch: handle };') > 0, 'the worker file is the one we think it is');
const handle = new Function(SRC.replace('export default { fetch: handle };', 'return { fetch: handle };'))().fetch;

/* ---- a KV that behaves like the real one (string values, json reads) ---- */
function makeKV() {
  const store = new Map();
  return {
    store,
    async get(k, type) {
      const v = store.has(k) ? store.get(k) : null;
      if (v == null) return null;
      return type === 'json' ? JSON.parse(v) : v;
    },
    async put(k, v) { store.set(k, String(v)); }
  };
}
const kv = makeKV();

async function call(qs, init) {
  const headers = Object.assign({ 'CF-Connecting-IP': '9.9.9.9' }, (init && init.headers) || {});
  const req = new Request('https://ladder.test/' + qs, Object.assign({}, init || {}, { headers: headers }));
  const res = await handle(req, { LADDER: kv });
  return { status: res.status, body: await res.json() };
}
const get = (qs) => call(qs);
const post = (qs, body) => call(qs, { method: 'POST', body: JSON.stringify(body) });

/* ---- the same hash the game and the worker both compute ---- */
const SECRET = 'kdl-pindutan-lb-2026-7f3a';
function lbHash(str) {
  let h1 = 0x811c9dc5, h2 = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i) & 0xff;
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = (Math.imul(h2, 131) + c) >>> 0;
  }
  const hex = n => ('0000000' + (n >>> 0).toString(16)).slice(-8);
  return hex(h1) + hex(h2);
}
const reportSig = r => lbHash(r.name + '|' + r.mode + '|' + r.win + '|' + r.score + '|' + r.lines + '|' + r.ts + '|' + SECRET);
const histSig = (rows, ts) => lbHash(rows.map(r =>
  [String(r.k), String(r.who), String(r.foe), r.won ? 1 : 0, String(r.mode), String(r.at)].join('~')
).join(';') + '|' + ts + '|' + SECRET);
const loginSig = (rows, ts) => lbHash(rows.map(r =>
  [String(r.id), String(r.name), String(r.at), String(r.last),
   (Array.isArray(r.was) ? r.was : []).join(','), r.self ? 1 : 0].join('~')
).join(';') + '|' + ts + '|' + SECRET);
const visit = (id, name, at, last, was, self) => {
  const row = { id: id, name: name, at: at, last: last == null ? at : last };
  if (was) row.was = was;
  if (self) row.self = true;
  return row;
};
const nowSec = () => Math.floor(Date.now() / 1000);
const row = (k, who, foe, won, at) => ({ k: k, who: who, foe: foe, won: won, mode: 'duel', at: at });

(async () => {
  /* ---------------- the ladder still works ---------------- */
  t('an empty board reads back as an empty board', async () => {
    const r = await get('?action=top&mode=all');
    eq(r.status, 200, 'status');
    eq(r.body.ok, true, 'ok');
    eq(r.body.rows, [], 'no rows yet');
  });

  t('a signed report moves the ranks', async () => {
    const rep = { id: 'abc123', name: 'Nate', mode: 'duel', win: 1, score: 4200, lines: 9, ts: nowSec() };
    rep.sig = reportSig(rep);
    const r = await post('?action=report', rep);
    eq(r.body.ok, true, 'accepted');
    eq(r.body.rank, 1, 'first place');
    const top = await get('?action=top&mode=duel');
    eq(top.body.rows[0].name, 'Nate', 'and he is on the board');
    eq(top.body.rows[0].wins, 1, 'with the win');
  });

  t('a wrong signature is refused', async () => {
    const rep = { id: 'xyz789', name: 'Bea', mode: 'duel', win: 1, score: 100, lines: 1, ts: nowSec(), sig: 'deadbeefdeadbeef' };
    const r = await post('?action=report', rep);
    eq(r.status, 403, 'status');
    eq(r.body.ok, false, 'not accepted');
  });

  /* ---------------- the public match history ---------------- */
  t('anyone can read the history, no signature needed', async () => {
    const r = await get('?action=history');
    eq(r.status, 200, 'status');
    eq(r.body.ok, true, 'ok');
    eq(r.body.rows, [], 'empty to start');
    eq(r.body.total, 0, 'and it says how many it holds');
  });

  t('a signed post puts battles in it, and everyone can read them back', async () => {
    const at = Date.now();
    const rows = [row('m>b1>nate>bea', 'Nate', 'Bea', 1, at), row('m>b2>bea>nate', 'Bea', 'Nate', 0, at + 1000)];
    const ts = nowSec();
    const r = await post('?action=history', { rows: rows, ts: ts, sig: histSig(rows, ts) });
    eq(r.body.ok, true, 'accepted');
    eq(r.body.added, 2, 'two battles added');
    const back = await get('?action=history');
    eq(back.body.total, 2, 'both are on the host');
    eq(back.body.rows.map(x => x.k), ['m>b1>nate>bea', 'm>b2>bea>nate'], 'in order, oldest first');
    eq(back.body.rows[0].won, 1, 'the win survives the round trip');
  });

  t('the same battle posted twice is stored once', async () => {
    const at = Date.now();
    const rows = [row('m>b1>nate>bea', 'Nate', 'Bea', 1, at)];
    const ts = nowSec();
    const r = await post('?action=history', { rows: rows, ts: ts, sig: histSig(rows, ts) });
    eq(r.body.added, 0, 'nothing new');
    eq(r.body.total, 2, 'still two battles');
  });

  t('a post with the wrong signature is refused', async () => {
    const at = Date.now();
    const rows = [row('m>b3>fraud>name', 'Fraud', 'Name', 1, at)];
    const r = await post('?action=history', { rows: rows, ts: nowSec(), sig: 'ffffffffffffffff' });
    eq(r.status, 403, 'status');
    const back = await get('?action=history');
    eq(back.body.total, 2, 'and nothing was added');
  });

  t('a stale send time is refused', async () => {
    const at = Date.now();
    const rows = [row('m>b4>old>news', 'Old', 'News', 1, at)];
    const ts = nowSec() - 5000;
    const r = await post('?action=history', { rows: rows, ts: ts, sig: histSig(rows, ts) });
    eq(r.body.ok, false, 'refused');
    eq((await get('?action=history')).body.total, 2, 'nothing added');
  });

  t('one bad row refuses the whole post', async () => {
    const at = Date.now();
    const rows = [row('m>b5>good>row', 'Good', 'Row', 1, at), row('no-prefix>bad', 'Bad', 'Row', 1, at)];
    const ts = nowSec();
    const r = await post('?action=history', { rows: rows, ts: ts, sig: histSig(rows, ts) });
    eq(r.body.error, 'bad row', 'it says which kind of problem');
    eq((await get('?action=history')).body.total, 2, 'and the good row in the same post did not slip in');
  });

  t('a Royale row keeps the names in the room', async () => {
    const at = Date.now();
    const rows = [{ k: 'm>b6>ace>room', who: 'Ace', foe: 'Bea, Kiko, Rey', won: 0, mode: 'group', at: at }];
    const ts = nowSec();
    const r = await post('?action=history', { rows: rows, ts: ts, sig: histSig(rows, ts) });
    eq(r.body.added, 1, 'added');
    const back = await get('?action=history');
    eq(back.body.rows[back.body.total - 1].foe, 'Bea, Kiko, Rey', 'commas intact');
  });

  t('one post cannot carry more than forty rows', async () => {
    const at = Date.now();
    const rows = [];
    for (let i = 0; i < 41; i++) rows.push(row('m>big>' + i, 'Nate', 'Foe' + i, 1, at + i));
    const ts = nowSec();
    const r = await post('?action=history', { rows: rows, ts: ts, sig: histSig(rows, ts) });
    eq(r.body.ok, false, 'refused');
    eq((await get('?action=history')).body.total, 3, 'nothing added');
  });

  t('one GET returns the newest hundred, oldest first', async () => {
    /* fill the window straight into the KV — a hundred posts would be silly */
    const rows = [];
    for (let i = 0; i < 150; i++) rows.push(row('m>fill>' + i, 'Nate', 'Foe' + i, i % 2, 1700000000000 + i * 1000));
    kv.store.set('history', JSON.stringify({ updated: nowSec(), rows: rows }));
    const all = await get('?action=history');
    eq(all.body.total, 150, 'the host says 150');
    eq(all.body.rows.length, 100, 'but one GET carries a hundred');
    eq(all.body.rows[0].k, 'm>fill>50', 'and they are the newest hundred');
    eq(all.body.rows[99].k, 'm>fill>149', 'ending at the newest of all');
    const five = await get('?action=history&limit=5');
    eq(five.body.rows.length, 5, 'limit is honoured');
    eq(five.body.rows[4].k, 'm>fill>149', 'the five are the newest five');
  });

  t('the window holds four thousand battles, the oldest falling off first', async () => {
    const rows = [];
    for (let i = 0; i < 4000; i++) rows.push(row('m>cap>' + i, 'Nate', 'Foe' + (i % 7), i % 2, 1700000000000 + i * 1000));
    kv.store.set('history', JSON.stringify({ updated: nowSec(), rows: rows }));
    const at = Date.now();
    const fresh = [row('m>brand-new>x>y', 'Bea', 'Nate', 1, at)];
    const ts = nowSec();
    const r = await post('?action=history', { rows: fresh, ts: ts, sig: histSig(fresh, ts) });
    eq(r.body.added, 1, 'the new battle is in');
    eq(r.body.total, 4000, 'the window stays four thousand wide — one fell off the back');
    const back = await get('?action=history');
    eq(back.body.rows[99].k, 'm>brand-new>x>y', 'the new battle is the newest of the hundred');
    ok(back.body.rows.every(x => x.k !== 'm>cap>0'), 'and the oldest battle fell off the end');
  });

  t('reset still clears the board and leaves the history alone', async () => {
    const r = await post('?action=reset', { key: SECRET });
    eq(r.body.ok, true, 'the board is cleared');
    const hist = await get('?action=history');
    eq(hist.body.total, 4000, 'the public match window is a different key, untouched');
  });

  /* ---------------- the maker's login log ---------------- */
  t("the log is closed without the maker's key", async () => {
    const none = await get('?action=logins');
    eq(none.status, 403, 'no key, no log');
    const wrong = await get('?action=logins&key=not-the-key');
    eq(wrong.status, 403, 'wrong key, no log');
  });

  t('every phone posts its own visits, signed', async () => {
    const at = Date.now();
    const rows = [visit('p1', 'Nate', at - 60000, at)];
    const ts = nowSec();
    const r = await post('?action=logins', { rows: rows, ts: ts, sig: loginSig(rows, ts) });
    eq(r.body.ok, true, 'accepted');
    eq(r.body.added, 1, 'one visit added');
    const back = await get('?action=logins&key=' + SECRET);
    eq(back.body.total, 1, 'and it is on the host');
    eq(back.body.rows[0].name, 'Nate', 'under the name they used');
  });

  t('the same visit posted again updates it, never duplicates', async () => {
    const at = Date.now();
    const rows = [visit('p1', 'Nate', at - 60000, at + 5000)];
    const ts = nowSec();
    const r = await post('?action=logins', { rows: rows, ts: ts, sig: loginSig(rows, ts) });
    eq(r.body.ok, true, 'accepted');
    eq(r.body.total, 1, 'still one visit for that phone');
    eq(r.body.rows[0].last, at + 5000, 'with the fresher time');
  });

  t('a rename inside a visit keeps the name they walked in with', async () => {
    const at = Date.now();
    const rows = [visit('p2', 'Bea', at - 90000, at - 10000, ['Kiko'])];
    const ts = nowSec();
    const r = await post('?action=logins', { rows: rows, ts: ts, sig: loginSig(rows, ts) });
    eq(r.body.added, 1, 'a second phone');
    const back = await get('?action=logins&key=' + SECRET);
    const row = back.body.rows.find(x => x.id === 'p2');
    eq(row.name, 'Bea', 'the newer name');
    eq(row.was, ['Kiko'], 'and the one they came in with');
  });

  t('one bad visit refuses the whole post', async () => {
    const at = Date.now();
    const rows = [visit('p3', 'Good', at), visit('bad id!', 'Bad', at)];
    const ts = nowSec();
    const r = await post('?action=logins', { rows: rows, ts: ts, sig: loginSig(rows, ts) });
    eq(r.body.error, 'bad row', 'it says which kind of problem');
    const back = await get('?action=logins&key=' + SECRET);
    ok(!back.body.rows.some(x => x.id === 'p3'), 'and the good visit in the same post did not slip in');
  });

  t('one GET returns the newest thousand at most', async () => {
    const rows = [];
    for (let i = 0; i < 1200; i++) rows.push(visit('v' + i, 'Name' + (i % 7), 1700000000000 + i * 1000));
    kv.store.set('logins', JSON.stringify({ updated: nowSec(), rows: rows }));
    const back = await get('?action=logins&key=' + SECRET);
    eq(back.body.total, 1200, 'the host holds all twelve hundred');
    eq(back.body.rows.length, 1000, 'but one GET carries a thousand');
    eq(back.body.rows[0].id, 'v200', 'and they are the newest thousand');
    const five = await get('?action=logins&key=' + SECRET + '&limit=5');
    eq(five.body.rows.length, 5, 'limit is honoured');
  });

  t('the log holds four thousand visits, the oldest falling off first', async () => {
    const rows = [];
    for (let i = 0; i < 4000; i++) rows.push(visit('w' + i, 'Name' + (i % 9), 1700000000000 + i * 1000));
    kv.store.set('logins', JSON.stringify({ updated: nowSec(), rows: rows }));
    const at = Date.now();
    const fresh = [visit('brand-new', 'Zoe', at)];
    const ts = nowSec();
    const r = await post('?action=logins', { rows: fresh, ts: ts, sig: loginSig(fresh, ts) });
    eq(r.body.added, 1, 'the new visit is in');
    eq(r.body.total, 4000, 'the log stays four thousand wide — one fell off the back');
    const back = await get('?action=logins&key=' + SECRET);
    ok(back.body.rows.some(x => x.id === 'brand-new'), 'the new visit is among the newest');
    ok(!back.body.rows.some(x => x.id === 'w0'), 'and the oldest visit fell off the end');
  });

  t("the maker's Clear empties it — and only with the key", async () => {
    const denied = await post('?action=logins', { clear: true, key: 'not-the-key' });
    eq(denied.status, 403, 'the wrong key changes nothing');
    const back = await get('?action=logins&key=' + SECRET);
    eq(back.body.total, 4000, 'still four thousand');
    const done = await post('?action=logins', { clear: true, key: SECRET });
    eq(done.body.ok, true, 'the right key empties it');
    eq(done.body.cleared, true, 'and says so');
    const after = await get('?action=logins&key=' + SECRET);
    eq(after.body.total, 0, 'the log is empty');
  });

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) console.log(failures.join('\n'));
  process.exit(fail ? 1 : 0);
})();
