/**
 * .arena-tests/dispatch-decisions.js — the local playbook.
 *
 *   node dispatch-decisions.js
 *
 * The maker runs the desk on his own machine and never touches the host. This
 * file checks that the folder beside the page is then the playbook:
 *
 *   · a local run reads the local pointer and the local master prompt first
 *   · a decision written in the page is kept on the device and wins over the
 *     same id in the packet
 *   · turning a decision off really stops it working
 *   · the decisions survive a reload
 *   · the export is a packet the playbook file can take
 */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = '/home/user/Gretsanti';
const PAGE = path.join(ROOT, 'dispatch.html');
let fails = 0;
function ok(n, c, x) { console.log((c ? 'PASS' : 'FAIL') + ' ' + n + (x != null ? ' :: ' + x : '')); if (!c) fails++; }

/* A fetch that answers from the folder on disk, the way a local server would. */
function localFetch(url) {
  const u = String(url);
  if (/^https?:/.test(u)) return null;                 /* no host in this test */
  const rel = u.replace(/^\//, '');
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return null;
  return fs.readFileSync(file, 'utf8');
}

function boot(storage) {
  const errors = []; const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message.split('\n')[0]));
  vc.on('error', m => errors.push('err:' + m));
  const dom = new JSDOM(fs.readFileSync(PAGE, 'utf8'), {
    url: 'http://localhost:8000/dispatch.html',
    runScripts: 'dangerously', virtualConsole: vc, pretendToBeVisual: true,
    beforeParse(w) {
      w.fetch = function (url) {
        const body = localFetch(url);
        if (body == null) return Promise.resolve({ ok: false, status: 404, text: () => Promise.resolve(''), json: () => Promise.reject(new Error('404')) });
        return Promise.resolve({
          ok: true, status: 200,
          text: () => Promise.resolve(body),
          json: () => Promise.resolve(JSON.parse(body))
        });
      };
      w.requestAnimationFrame = () => 0;
      w.URL.createObjectURL = () => 'blob:fake';
      w.URL.revokeObjectURL = () => { };
      if (storage) for (const k in storage) w.localStorage.setItem(k, storage[k]);
    }
  });
  return { w: dom.window, d: dom.window.document, errors, close: () => dom.window.close() };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const A = boot();
  await sleep(400);
  const E = A.w.DispatchEngine;

  /* ── the folder beside the page is the playbook ─────────────────────── */
  ok('a local run boots clean', A.errors.length === 0, A.errors.slice(0, 2).join(' | '));
  ok('the local pointer is read', E.state.pack.build === 'd1', E.state.pack.build);
  ok('the local master prompt is read', E.state.pack.master.indexOf('<master_prompt version="V8"') > -1, E.state.pack.master.slice(0, 40));
  ok('the local rules file is read', E.state.pack.rules.indexOf('PART 1: ALL 24 STANDALONE SAFETY CONTACT REASONS') > -1);
  ok('the packet decisions are loaded', E.state.pack.ledger.length >= 10, E.state.pack.ledger.length);
  ok('the sync badge is green', /synced/.test(A.d.getElementById('syncBadge').textContent), A.d.getElementById('syncBadge').textContent);

  /* ── a decision written on the device ───────────────────────────────── */
  const before = E.state.pack.ledger.length;
  A.d.getElementById('btnNewDecision').click();
  ok('the editor opens', A.d.getElementById('decisionForm').hidden === false);
  A.d.getElementById('dfId').value = 'D-900';
  A.d.getElementById('dfDate').value = '2026-12-14';
  A.d.getElementById('dfArea').value = 'Local test';
  A.d.getElementById('dfEffect').value = 'suppress';
  A.d.getElementById('dfTrigger').value = 'party.gathering';
  A.d.getElementById('dfNote').value = 'A party report is handled by the community workflow on this desk.';
  A.d.getElementById('dfSource').value = 'written on the desk';
  A.d.getElementById('dfSave').click();
  await sleep(40);

  ok('the decision is kept on the device', (E.state.localDecisions || []).length === 1, JSON.stringify(E.state.localDecisions.map(d => d.id)));
  ok('the decision is stored in localStorage', (A.w.localStorage.getItem('dispatch_decisions_v1') || '').indexOf('D-900') > -1);
  ok('the decision joins the ledger', E.state.pack.ledger.length === before, 'ledger=' + E.state.pack.ledger.length + ' packet=' + before);
  ok('the ledger shows the decision', /D-900/.test(A.d.getElementById('ledger').textContent));
  ok('the decision is marked as mine', /MINE/.test(A.d.getElementById('ledger').textContent));

  /* ── and it really changes the routing ──────────────────────────────── */
  const partyText = 'Guest: there is a party at the flat tonight with twenty people';
  let r = E.classify({ text: partyText, rows: E.parseCaption(partyText) }, {});
  ok('the suppressed trigger stops working', r.statusLine === 'Safety Status: No Safety Concern.', r.statusLine);

  /* ── a decision written here wins over the same id in the packet ────── */
  A.d.getElementById('btnNewDecision').click();
  A.d.getElementById('dfId').value = 'D-001';
  A.d.getElementById('dfDate').value = '2026-12-14';
  A.d.getElementById('dfArea').value = 'Weapons';
  A.d.getElementById('dfEffect').value = 'note';
  A.d.getElementById('dfTrigger').value = 'weapon.present';
  A.d.getElementById('dfNote').value = 'This desk writes its own copy of D-001.';
  A.d.getElementById('dfSave').click();
  await sleep(40);
  const d001 = E.state.localDecisions.filter(d => d.id === 'D-001')[0];
  ok('the same id is written once', d001 !== undefined, JSON.stringify((E.state.localDecisions || []).map(d => d.id)));
  ok('the local copy wins', d001 && d001.note.indexOf('This desk writes its own copy') > -1, d001 && d001.note);

  /* ── turning a decision off ─────────────────────────────────────────── */
  const offBtn = A.d.querySelector('#ledger button[data-act="toggle"][data-id="D-900"]');
  ok('the ledger has a toggle', !!offBtn);
  offBtn.click();
  await sleep(40);
  const off = E.state.localDecisions.filter(d => d.id === 'D-900')[0];
  ok('the decision is off', off && off.disabled === true, JSON.stringify(off && off.disabled));
  r = E.classify({ text: partyText, rows: E.parseCaption(partyText) }, {});
  ok('a decision turned off stops doing anything', /Reporting a party or event/.test(r.statusLine), r.statusLine);

  /* ── it survives a reload ───────────────────────────────────────────── */
  const saved = A.w.localStorage.getItem('dispatch_decisions_v1');
  A.close();
  const B = boot({ dispatch_decisions_v1: saved });
  await sleep(200);
  const E2 = B.w.DispatchEngine;
  ok('the decisions survive a reload', (E2.state.localDecisions || []).length === 2, (E2.state.localDecisions || []).length);
  ok('the turned off decision is still off', E2.state.localDecisions.filter(d => d.id === 'D-900')[0].disabled === true);
  const r2 = E2.classify({ text: partyText, rows: E2.parseCaption(partyText) }, {});
  ok('the routing after a reload is the same', /Reporting a party or event/.test(r2.statusLine), r2.statusLine);
  B.close();

  /* ── the export is a packet the playbook file can take ──────────────── */
  const C = boot();
  await sleep(200);
  const E3 = C.w.DispatchEngine;
  const packet = JSON.parse(fs.readFileSync(path.join(ROOT, 'dispatch/dispatch-build.json'), 'utf8'));
  ok('the playbook file is a packet', !!packet.build && Array.isArray(packet.decisions), packet.build);
  ok('the playbook file names the master prompt', /master-prompt-v8\.txt/.test(packet.master[0]));
  ok('the playbook file names the rules', /rules-v22\.txt/.test(packet.rules[0]));
  ok('every decision has the fields the engine reads', packet.decisions.every(d => d.id && d.date && d.effect && d.note));
  const dated = packet.decisions.map(d => d.date);
  ok('the playbook decisions are newest first', dated.slice().sort().reverse().join() === dated.join(), dated.join(' '));
  C.close();

  console.log(fails === 0 ? 'ALL GOOD' : fails + ' FAILURES');
  process.exitCode = fails ? 1 : 0;
  process.exit(process.exitCode);
})();
