/**
 * .arena-tests/dispatch-sync.js — the newest decision wins.
 *
 *   node dispatch-sync.js
 *
 * The deck reads a decision packet from the host (or the repo), and the packet
 * carries the ledger that changes how the local engine routes. This file puts
 * a fake host in front of the page and checks that:
 *
 *   · the deck picks the packet up on its own
 *   · the master prompt and the rules file it loads are the ones served
 *   · a decision in the packet changes the routing, not just the badge
 *   · a decision that suppresses a trigger really stops that trigger
 *   · the pre-check fires when the rules file is missing
 *   · a different caller starts a new call on its own
 */
const fs = require('fs');
const { JSDOM, VirtualConsole } = require('jsdom');

const PAGE = '/home/user/Gretsanti/dispatch.html';
let fails = 0;
function ok(n, c, x) { console.log((c ? 'PASS' : 'FAIL') + ' ' + n + (x != null ? ' :: ' + x : '')); if (!c) fails++; }

/* The fake host: a pointer, a master prompt, a rules file, and one decision
   that suppresses the party trigger. */
const POINTER = {
  build: 'd9',
  masterVersion: 'V9',
  rulesVersion: 'V22',
  updated: '2026-12-14T10:00:00Z',
  master: ['https://aidekupal.unaux.com/dispatch/master-prompt-v8.txt'],
  rules: ['https://aidekupal.unaux.com/dispatch/rules-v22.txt'],
  decisions: [
    {
      id: 'D-900', date: '2026-12-14', area: 'Parties', effect: 'suppress', trigger: 'party.gathering',
      note: 'Test packet: a gathering report is handled by the community workflow, so the party trigger is off.',
      source: 'test'
    }
  ]
};

function boot(storage, reply) {
  const errors = []; const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message.split('\n')[0]));
  vc.on('error', m => errors.push('err:' + m));
  const dom = new JSDOM(fs.readFileSync(PAGE, 'utf8'), {
    url: 'http://aidekupal.unaux.com/dispatch.html',
    runScripts: 'dangerously', virtualConsole: vc, pretendToBeVisual: true,
    beforeParse(w) {
      w.fetch = function (url) {
        const u = String(url);
        const body = reply(u);
        if (body == null) return Promise.resolve({ ok: false, status: 404, text: () => Promise.resolve(''), json: () => Promise.reject(new Error('no body')) });
        return Promise.resolve({
          ok: true, status: 200,
          text: () => Promise.resolve(body),
          json: () => Promise.resolve(JSON.parse(body))
        });
      };
      w.requestAnimationFrame = () => 0;
      if (storage) for (const k in storage) w.localStorage.setItem(k, storage[k]);
    }
  });
  return { w: dom.window, d: dom.window.document, errors, close: () => dom.window.close() };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  /* ── the host serves a newer packet ─────────────────────────────────── */
  const A = boot(null, (u) => {
    if (/dispatch-build\.json/.test(u)) return JSON.stringify(POINTER);
    if (/master-prompt-v8\.txt/.test(u)) return 'MASTER FROM THE HOST — version V9';
    if (/rules-v22\.txt/.test(u)) return 'RULES FROM THE HOST — version V22';
    return null;
  });
  await sleep(400);

  const E = A.w.DispatchEngine;
  ok('the deck boots with a host present', A.errors.length === 0, A.errors.slice(0, 2).join(' | '));
  ok('the pack badge shows the served version', /V9/.test(A.d.getElementById('packBadge').textContent), A.d.getElementById('packBadge').textContent);
  ok('the sync badge turns green', /synced/.test(A.d.getElementById('syncBadge').textContent), A.d.getElementById('syncBadge').textContent);
  ok('the served master prompt is loaded', E.state.pack.master.indexOf('MASTER FROM THE HOST') > -1, E.state.pack.master.slice(0, 40));
  ok('the served rules file is loaded', E.state.pack.rules.indexOf('RULES FROM THE HOST') > -1, E.state.pack.rules.slice(0, 40));
  ok('the served ledger is loaded', E.state.pack.ledger.length === 1 && E.state.pack.ledger[0].id === 'D-900', JSON.stringify(E.state.pack.ledger.map(d => d.id)));
  ok('the ledger panel shows the served decision', /D-900/.test(A.d.getElementById('ledger').textContent));

  /* ── the decision changes the routing, not only the badge ───────────── */
  const rows = E.parseCaption('Guest: there is a party at the flat tonight');
  const before = E.classify({ text: 'Guest: there is a party at the flat tonight', rows: rows }, {});
  ok('a suppressed trigger no longer fires', before.statusLine === 'Safety Status: No Safety Concern.', before.statusLine);
  ok('the party label is gone from the triage list', !/party or gathering/.test(JSON.stringify(before.hits.map(h => h.label))), JSON.stringify(before.hits.map(h => h.label)));

  /* ── the packet survives a reload ───────────────────────────────────── */
  const saved = A.w.localStorage.getItem('dispatch_pack_v1');
  ok('the packet is stored on the device', !!saved && saved.indexOf('D-900') > -1, saved ? saved.slice(0, 60) : 'nothing stored');
  A.close();

  const B = boot({ dispatch_pack_v1: saved }, (u) => null);
  await sleep(120);
  const E2 = B.w.DispatchEngine;
  ok('a reload keeps the newest packet', E2.state.pack.ledger[0] && E2.state.pack.ledger[0].id === 'D-900', JSON.stringify(E2.state.pack.ledger.map(d => d.id)));
  ok('a reload keeps the served master prompt', E2.state.pack.master.indexOf('MASTER FROM THE HOST') > -1);
  B.close();

  /* ── no host, no repo: the embedded baseline carries the deck ───────── */
  const C = boot(null, () => null);
  await sleep(250);
  const E3 = C.w.DispatchEngine;
  ok('with no host the embedded baseline is used', E3.state.pack.master.indexOf('<master_prompt version="V8"') > -1, E3.state.pack.master.slice(0, 30));
  ok('with no host the sync badge says so', /sync failed/.test(C.d.getElementById('syncBadge').textContent), C.d.getElementById('syncBadge').textContent);
  ok('the deck still classifies with no host', E3.classify({ text: 'Guest: hidden camera in the bedroom', rows: E3.parseCaption('Guest: hidden camera in the bedroom') }, {}).statusLine.indexOf('Hidden camera') > -1);
  C.close();

  /* ── the pre-check: no rules file, no summary ───────────────────────── */
  const D = boot(null, () => null);
  await sleep(200);
  const E4 = D.w.DispatchEngine;
  E4.EMBED.rules = '';
  E4.state.pack.rules = '';
  ok('the pre-check knows the rules file is missing', E4.rulesLoaded() === false);
  D.d.getElementById('cap').value = 'Guest: the hot water is broken';
  D.d.getElementById('btnRun').click();
  await sleep(60);
  const out = D.d.getElementById('out').textContent;
  ok('the pre-check says the one line', out.indexOf('⚠️ Please upload Rules V22.txt (Knowledge Center Classification Rules) before I summarize this call.') > -1, out.slice(0, 120));
  ok('the pre-check adds nothing else', out.replace('⚠️ Please upload Rules V22.txt (Knowledge Center Classification Rules) before I summarize this call.', '').trim() === '', JSON.stringify(out));
  D.close();

  /* ── a new caller starts a new call by itself ───────────────────────── */
  const F = boot(null, () => null);
  await sleep(200);
  const E5 = F.w.DispatchEngine;
  const cap = F.d.getElementById('cap');
  cap.value = 'Guest: the hidden camera in my bedroom is recording me';
  F.d.getElementById('btnRun').click();
  await sleep(60);
  ok('the first turn is on the timeline', F.d.getElementById('timeline').textContent.indexOf('Guest') > -1);
  cap.value = 'Host: I am the host, and I am cancelling because the power is out';
  F.d.getElementById('btnRun').click();
  await sleep(60);
  const turns = F.d.querySelectorAll('#timeline li[data-i]').length;
  ok('a different caller wipes the earlier call', turns === 1, 'turns=' + turns);
  ok('the new call is the host one', /host/i.test(F.d.getElementById('timeline').textContent), F.d.getElementById('timeline').textContent.slice(0, 60));
  F.close();

  console.log(fails === 0 ? 'ALL GOOD' : fails + ' FAILURES');
  process.exitCode = fails ? 1 : 0;
  process.exit(process.exitCode);
})();
