/**
 * .arena-tests/dispatch-publish.js — where a new decision goes.
 *
 *   node dispatch-publish.js
 *
 * A decision written in the deck is only a decision once it is published. This
 * file checks the three doors it can go through:
 *
 *   · GitHub  — the playbook file, committed in the repo
 *   · the host — dispatch-write.php, writing the file in place
 *   · Cloudflare — the packet in the worker's KV
 *
 * It also checks that the deck reads the newest packet it can find, so a host
 * copy that has gone stale never shadows a newer one, and that the signature
 * the deck computes is the same one the worker computes.
 */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = '/home/user/Gretsanti';
const PAGE = path.join(ROOT, 'dispatch.html');
let fails = 0;
function ok(n, c, x) { console.log((c ? 'PASS' : 'FAIL') + ' ' + n + (x != null ? ' :: ' + x : '')); if (!c) fails++; }

/* the worker's own digest, imported from the file that will be deployed */
let workerDispSig = null;
(async () => {
  const worker = await import(path.join(ROOT, 'labs/worker-leaderboard.js'));
  workerDispSig = worker.dispSig;

  function boot(storage, reply) {
    const errors = []; const vc = new VirtualConsole();
    vc.on('jsdomError', e => errors.push(e.message.split('\n')[0]));
    vc.on('error', m => errors.push('err:' + m));
    const dom = new JSDOM(fs.readFileSync(PAGE, 'utf8'), {
      url: 'http://aidekupal.unaux.com/dispatch.html',
      runScripts: 'dangerously', virtualConsole: vc, pretendToBeVisual: true,
      beforeParse(w) {
        w.fetch = function (url, opts) { return reply(String(url), opts || {}); };
        w.requestAnimationFrame = () => 0;
        w.btoa = s => Buffer.from(s, 'binary').toString('base64');
        w.TextEncoder = TextEncoder;
        if (storage) for (const k in storage) w.localStorage.setItem(k, storage[k]);
      }
    });
    return { w: dom.window, d: dom.window.document, errors, close: () => dom.window.close() };
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function jsonRes(obj, status) {
    status = status || 200;
    return Promise.resolve({
      ok: status >= 200 && status < 300, status: status,
      text: () => Promise.resolve(JSON.stringify(obj)),
      json: () => Promise.resolve(obj)
    });
  }

  /* ── the deck publishes to GitHub ───────────────────────────────────── */
  const calls = [];
  const A = boot(null, (url, opts) => {
    calls.push({ url: url, method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null, headers: opts.headers || {} });
    if (/api\.github\.com/.test(url)) {
      if ((opts.method || 'GET') === 'GET') return jsonRes({ sha: 'oldsha123', content: 'e30=' });
      return jsonRes({ commit: { html_url: 'https://github.com/gret521x-coder/Gretsanti/commit/abc123' }, content: { html_url: 'https://github.com/gret521x-coder/Gretsanti/blob/main/dispatch/dispatch-build.json' } });
    }
    return jsonRes({}, 404);
  });
  await sleep(120);
  const E = A.w.DispatchEngine;
  E.state.cfg.ghToken = 'github_pat_test';
  E.state.cfg.ghRepo = 'gret521x-coder/Gretsanti';
  E.state.cfg.ghBranch = 'main';
  E.state.localDecisions = [{ id: 'D-950', date: '2026-12-14', area: 'Test', effect: 'note', trigger: 'gas.leak', note: 'A decision written on the desk.', source: 'test' }];

  E.publishToGithub();
  await sleep(150);

  const put = calls.filter(c => c.method === 'PUT')[0];
  ok('the deck asks GitHub for the file first', calls.some(c => /api\.github\.com.*contents/.test(c.url) && c.method === 'GET'), calls.map(c => c.method + ' ' + c.url).join(' | '));
  ok('the deck commits the playbook file', !!put && /contents\/dispatch\/dispatch-build\.json/.test(put.url), put && put.url);
  ok('the commit carries the branch', put && put.body.branch === 'main', put && put.body.branch);
  ok('the commit carries the sha it read', put && put.body.sha === 'oldsha123', put && put.body.sha);
  ok('the commit carries the token', put && put.headers.Authorization === 'Bearer github_pat_test', put && put.headers.Authorization);
  const committed = put ? JSON.parse(Buffer.from(put.body.content, 'base64').toString('utf8')) : {};
  ok('the committed file is the playbook', !!committed.build && Array.isArray(committed.decisions), committed.build);
  ok('the committed file holds the new decision', committed.decisions && committed.decisions.some(d => d.id === 'D-950'), JSON.stringify((committed.decisions || []).map(d => d.id)));
  ok('the committed file names the master prompt', /master-prompt-v8\.txt/.test(committed.master[0]));
  ok('the published note says it came from the deck', /Dispatch Deck/.test(committed.note || ''), committed.note);
  ok('the page says it published', /published/i.test(A.d.getElementById('pubMsg').textContent), A.d.getElementById('pubMsg').textContent);
  A.close();

  /* ── the deck publishes to the host ─────────────────────────────────── */
  const hostCalls = [];
  const B = boot(null, (url, opts) => {
    hostCalls.push({ url: url, method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null });
    if (/dispatch-write\.php/.test(url)) return jsonRes({ ok: true, build: 'd9', updated: '2026-12-14', decisions: 3 });
    return jsonRes({}, 404);
  });
  await sleep(120);
  const E2 = B.w.DispatchEngine;
  E2.state.cfg.hostWrite = 'https://aidekupal.unaux.com/dispatch-write.php';
  E2.state.cfg.hostKey = 'the-key';
  E2.state.localDecisions = [{ id: 'D-951', date: '2026-12-14', area: 'Test', effect: 'note', trigger: 'gas.leak', note: 'A decision written on the desk.', source: 'test' }];
  E2.publishToHost();
  await sleep(150);
  const hpost = hostCalls.filter(c => c.method === 'POST')[0];
  ok('the deck posts to the host endpoint', !!hpost && /dispatch-write\.php/.test(hpost.url), hpost && hpost.url);
  ok('the post carries the key', hpost && hpost.body.key === 'the-key');
  ok('the post carries the packet', hpost && Array.isArray(hpost.body.packet.decisions));
  ok('the post carries the new decision', hpost && hpost.body.packet.decisions.some(d => d.id === 'D-951'));
  ok('the host answer is shown', /published/i.test(B.d.getElementById('pubMsg').textContent), B.d.getElementById('pubMsg').textContent);
  B.close();

  /* ── the deck publishes to Cloudflare ───────────────────────────────── */
  const cfCalls = [];
  const C = boot(null, (url, opts) => {
    cfCalls.push({ url: url, method: opts.method || 'GET', body: opts.body ? JSON.parse(opts.body) : null });
    if (/action=decisions/.test(url)) return jsonRes({ ok: true, build: 'd9', updated: '2026-12-14', decisions: 3 });
    return jsonRes({}, 404);
  });
  await sleep(120);
  const E3 = C.w.DispatchEngine;
  E3.state.cfg.cfStore = 'https://pindutan-ladder.example.workers.dev/';
  E3.state.cfg.cfKey = 'cf-key';
  E3.state.localDecisions = [{ id: 'D-952', date: '2026-12-14', area: 'Test', effect: 'note', trigger: 'gas.leak', note: 'A decision written on the desk.', source: 'test' }];
  E3.publishToCloudflare();
  await sleep(150);
  const cfpost = cfCalls.filter(c => c.method === 'POST')[0];
  ok('the deck posts to the worker', !!cfpost && /action=decisions/.test(cfpost.url), cfpost && cfpost.url);
  ok('the post carries a timestamp', cfpost && !!cfpost.body.ts);
  ok('the post carries the packet', cfpost && Array.isArray(cfpost.body.packet.decisions));
  ok('the post carries the new decision', cfpost && cfpost.body.packet.decisions.some(d => d.id === 'D-952'));
  ok('the deck signs the packet the way the worker checks it',
    cfpost && workerDispSig(cfpost.body.packet, cfpost.body.ts, 'cf-key') === cfpost.body.sig,
    cfpost && cfpost.body.sig);
  ok('a wrong key would not pass', cfpost && workerDispSig(cfpost.body.packet, cfpost.body.ts, 'other-key') !== cfpost.body.sig);
  C.close();

  /* ── the newest packet wins, whatever order the sources answer in ───── */
  const D = boot(null, (url) => {
    if (/unaux\.com/.test(url)) return jsonRes({ build: 'd1', updated: '2026-01-01T00:00:00Z', decisions: [{ id: 'OLD', date: '2026-01-01', effect: 'note', trigger: 'gas.leak', note: 'old' }] });
    if (/raw\.githubusercontent/.test(url)) return jsonRes({ build: 'd7', updated: '2026-12-01T00:00:00Z', decisions: [{ id: 'NEW', date: '2026-12-01', effect: 'note', trigger: 'gas.leak', note: 'new' }] });
    return jsonRes({}, 404);
  });
  await sleep(400);
  const E4 = D.w.DispatchEngine;
  ok('the newest packet wins over a stale host copy', E4.state.pack.build === 'd7', E4.state.pack.build);
  ok('the decisions come from the newest packet', E4.state.pack.ledger[0] && E4.state.pack.ledger[0].id === 'NEW', JSON.stringify(E4.state.pack.ledger.map(d => d.id)));
  D.close();

  /* ── the Cloudflare store is a source too ───────────────────────────── */
  const F = boot(null, (url) => {
    if (/action=decisions/.test(url)) return jsonRes({ ok: true, packet: { build: 'd42', updated: '2026-12-14T00:00:00Z', decisions: [{ id: 'STORED', date: '2026-12-14', effect: 'note', trigger: 'gas.leak', note: 'from the store' }] } });
    return jsonRes({}, 404);
  });
  await sleep(120);
  const E5 = F.w.DispatchEngine;
  E5.state.cfg.cfStore = 'https://store.example.workers.dev/';
  await E5.syncDecisions(false);
  await sleep(120);
  ok('the store is read as a source', E5.state.pack.build === 'd42' || E5.state.pack.ledger.some(d => d.id === 'STORED'), E5.state.pack.build + ' ' + JSON.stringify(E5.state.pack.ledger.map(d => d.id)));
  F.close();

  /* ── the host script is there and it checks the key ─────────────────── */
  const php = fs.readFileSync(path.join(ROOT, 'dispatch/dispatch-write.php'), 'utf8');
  ok('the host script exists', php.length > 1000, php.length + ' bytes');
  ok('the host script checks a key', /DISPATCH_KEY/.test(php) && /hash_equals/.test(php));
  ok('the host script writes the packet file', /dispatch-build\.json/.test(php));
  ok('the host script writes it in one go', /rename/.test(php));
  ok('the host script never echoes the key', !/echo[^;]*DISPATCH_KEY/.test(php));

  console.log(fails === 0 ? 'ALL GOOD' : fails + ' FAILURES');
  process.exitCode = fails ? 1 : 0;
  process.exit(process.exitCode);
})();
