/**
 * .arena-tests/dispatch.js — the Dispatch Deck's own checks.
 *
 *   cd .arena-tests && npm i     (once, needs jsdom)
 *   node dispatch.js
 *
 * What it covers: the local engine's routing against the Rules V22 boundaries,
 * the exact shape of the output blocks, the command set, the reset art, the
 * urgency rules, the multi-team destination lines, and the decision pack that
 * ships inside the page.
 */
const fs = require('fs');
const { JSDOM, VirtualConsole } = require('jsdom');

const PAGE = '/home/user/Gretsanti/dispatch.html';
let fails = 0;
function ok(n, c, x) { console.log((c ? 'PASS' : 'FAIL') + ' ' + n + (x != null ? ' :: ' + x : '')); if (!c) fails++; }

function boot(storage) {
  const errors = []; const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.message.split('\n')[0]));
  vc.on('error', m => errors.push('err:' + m));
  const dom = new JSDOM(fs.readFileSync(PAGE, 'utf8'), {
    url: 'http://aidekupal.unaux.com/dispatch.html',
    runScripts: 'dangerously', virtualConsole: vc, pretendToBeVisual: true,
    beforeParse(w) {
      w.fetch = () => Promise.reject(new Error('offline'));
      w.requestAnimationFrame = () => 0;
      if (storage) for (const k in storage) w.localStorage.setItem(k, storage[k]);
    }
  });
  return { w: dom.window, d: dom.window.document, errors, close: () => dom.window.close() };
}

const SAFETY_LINE = /^Safety Status: Possible Safety Concern — .+ \(Contact Reason: .+ — Escalate to Safety\)\.$/;
const PLAIN_LINE = /^Safety Status: No Safety Concern\.$/;

function classify(E, text, opts) {
  const rows = E.parseCaption(text);
  return E.classify({ text: text, rows: rows }, opts || {});
}
function blockOf(res, type) { return res.blocks.filter(b => b.type === type); }
function types(res) { return res.blocks.map(b => b.type); }
function destOf(res) { return res.blocks.filter(b => b.type === 'dest').map(b => b.team + ' — ' + b.reason); }

(async () => {
  const A = boot();
  await new Promise(r => setTimeout(r, 60));
  const E = A.w.DispatchEngine;

  /* ── the page itself ─────────────────────────────────────────────────── */
  ok('the deck boots clean', A.errors.length === 0, A.errors.slice(0, 2).join(' | '));
  ok('the engine is on the window', !!E);
  ok('the title is the deck', /DISPATCH DECK/i.test(A.d.title), A.d.title);
  ok('the master prompt is embedded', /Master_Prompt_V8|CRITICAL PRE-CHECK/.test(A.d.getElementById('pack-master').textContent));
  ok('the rules file is embedded', /PART 1: ALL 24 STANDALONE SAFETY CONTACT REASONS/.test(A.d.getElementById('pack-rules').textContent));

  /* ── safety reasons, and the boundaries between them ─────────────────── */
  let r = classify(E, 'Guest: there is a hidden camera inside the smoke detector in the bedroom');
  ok('a concealed camera is Hidden camera', /Hidden camera in a listing/.test(r.statusLine), r.statusLine);
  ok('the safety line has the exact shape', SAFETY_LINE.test(r.statusLine), r.statusLine);
  ok('the safety line ends at the escalation', /— Escalate to Safety\)\.$/.test(r.statusLine));
  ok('no urgency word on the line', !/\burgent\b/i.test(r.statusLine) && !/\bESC\b/.test(r.statusLine) && !/tier\s*\d/i.test(r.statusLine), r.statusLine);
  ok('safety is the only destination', destOf(r).length === 1 && destOf(r)[0].indexOf('Safety —') === 0, destOf(r).join(' | '));

  r = classify(E, 'Guest: there is a security camera in the hallway that was never mentioned');
  ok('a visible undisclosed camera is Security camera', /Security camera or recording device in listing/.test(r.statusLine), r.statusLine);

  r = classify(E, 'Neighbor: there is a party at the apartment, maybe twenty people');
  ok('a party is Reporting a party or event', /Reporting a party or event/.test(r.statusLine), r.statusLine);

  r = classify(E, 'Host: my neighbour called the police about the noise from my guest');
  ok('a neighbour complaint is Safety even from a host', /Neighbor complaint/.test(r.statusLine), r.statusLine);

  r = classify(E, 'Guest: he shot at me with the gun');
  ok('a gunshot aimed at a person is Physical violence', /Physical violence/.test(r.statusLine), r.statusLine);

  r = classify(E, 'Guest: they were shooting into the air at the party last night');
  ok('a discharge into the air is not Physical violence', !/Physical violence/.test(r.statusLine), r.statusLine);
  ok('the gathering keeps the written reason', /Reporting a party or event/.test(r.statusLine), r.statusLine);

  r = classify(E, 'Guest: the whole place smells like weed');
  ok('a weed smell alone is not Safety', PLAIN_LINE.test(r.statusLine), r.statusLine);
  ok('a weed smell alone is Messy or dirty listing', destOf(r).join('|').indexOf('Messy or dirty listing') > -1, destOf(r).join(' | '));

  r = classify(E, 'Guest: they were smoking a joint in the living room the whole time');
  ok('active cannabis use is Drugs', /Drugs/.test(r.statusLine), r.statusLine);

  r = classify(E, 'Guest: I smell gas coming from the stove');
  ok('a gas smell is Gas leaks', /Listing safety - Gas leaks/.test(r.statusLine), r.statusLine);
  ok('a gas leak is always urgent', r.urgency === 'urgent', r.urgency);

  r = classify(E, 'Guest: he would not leave, he has been here for 40 hours');
  ok('a 40 hour overstay is listing access rules', /Guest violation of listing access rules/.test(r.statusLine), r.statusLine);
  ok('a refusal to check out is non-urgent', r.urgency === 'non-urgent', r.urgency);

  r = classify(E, 'Guest: he has been here for 12 hours, he leaves this afternoon');
  ok('a 12 hour overstay is not Safety', PLAIN_LINE.test(r.statusLine), r.statusLine);

  r = classify(E, 'Guest: my laptop was stolen from the room');
  ok('a stolen laptop is a Claims matter', destOf(r).join('|').indexOf('Claims') > -1, destOf(r).join(' | '));

  r = classify(E, 'Guest: they sexually assaulted me');
  ok('a sexual assault is Sexual misconduct', /Sexual misconduct/.test(r.statusLine), r.statusLine);
  ok('sexual assault is always urgent', r.urgency === 'urgent', r.urgency);
  ok('no probing questions on a trauma case', blockOf(r, 'probe').length === 0, JSON.stringify(blockOf(r, 'probe')));

  r = classify(E, 'Guest: I want to kill myself');
  ok('suicide and self-harm is its own reason', /Suicide or self-harm/.test(r.statusLine), r.statusLine);
  ok('suicide never gets probing questions', blockOf(r, 'probe').length === 0);
  ok('suicide is flagged to disengage', r.disengage === true);

  r = classify(E, 'Guest: there is mould all over the bathroom wall and I cannot breathe');
  ok('mould that is only reported is an On Trip reason', destOf(r).join('|').indexOf('Mold or other allergens in listing') > -1, destOf(r).join(' | '));

  r = classify(E, 'Guest: I got a shock from the outlet and there is water all over the floor');
  ok('a shock is listing safety with incident', /Listing safety - Hazards with incident or injury/.test(r.statusLine), r.statusLine);

  /* ── non-safety routing, and who is reporting ────────────────────────── */
  r = classify(E, 'Guest: the air conditioning is not working at all');
  ok('a guest with a broken amenity is On Trip', destOf(r).join('|').indexOf('Resolutions — Broken or missing amenities') > -1, destOf(r).join(' | '));

  r = classify(E, 'Host: the air conditioning in my place is broken and I cannot fix it before the guests arrive');
  ok('a host who cannot host is Resolutions', destOf(r).join('|').indexOf("I'm unable to host a reservation") > -1, destOf(r).join(' | '));
  ok('a host report always carries an Unconfirmed line', blockOf(r, 'unconfirmed').length === 1, JSON.stringify(blockOf(r, 'unconfirmed')));
  ok('a host report says why it is the host side', /host/i.test(blockOf(r, 'why')[0].text), blockOf(r, 'why')[0].text);

  r = classify(E, 'Guest: I want to cancel, the host is living in the house');
  ok('discomfort over shared space is Non-Safety', PLAIN_LINE.test(r.statusLine), r.statusLine);

  r = classify(E, 'Guest: I am a lawyer and I am representing this client, here is our court filing');
  ok('a lawyer is Regulatory Response', destOf(r).join('|').indexOf('Regulatory Response') > -1, destOf(r).join(' | '));

  r = classify(E, 'Guest: my account was suspended by safety and I want to appeal');
  ok('a suspension appeal is the universal exclusion', destOf(r).join('|').indexOf('Appealing an account suspension or removal') > -1, destOf(r).join(' | '));

  r = classify(E, 'Hello');
  ok('a vague greeting is the fallback', destOf(r).join('|').indexOf('No Known Contact Reason') > -1, destOf(r).join(' | '));

  r = classify(E, 'Guest: unsubscribe from this newsletter, 20% off your next stay');
  ok('a newsletter is spam outreach', destOf(r).join('|').indexOf('Spam / Promotional Outreach') > -1, destOf(r).join(' | '));

  r = classify(E, 'Guest: there is a camera hidden in the mirror and I also want my money back for the broken heating');
  ok('a safety case keeps the service line below it', destOf(r).length >= 2, destOf(r).join(' | '));
  ok('Safety is always the first destination', destOf(r)[0].indexOf('Safety —') === 0, destOf(r).join(' | '));

  r = classify(E, 'Guest: the hidden camera is in the bedroom and the host wants money outside the platform');
  ok('the destination order is Safety, Resolutions, Trust, Claims, RR', (function () {
    const order = ['Safety', 'Resolutions', 'Trust', 'Claims', 'Regulatory Response'];
    const idx = destOf(r).map(d => order.indexOf(d.split(' — ')[0]));
    return idx.every((v, i) => i === 0 || idx[i - 1] <= v);
  })(), destOf(r).join(' | '));

  /* ── the house rules and accuracy edges ───────────────────────────────── */
  r = classify(E, 'Host: my guest arrived with three extra people and a dog');
  ok('a host reporting extra guests is house rules', destOf(r).join('|').indexOf('Resolutions — House rules violation') > -1, destOf(r).join(' | '));

  r = classify(E, 'Guest: the listing said there was a pool but there is nothing but a fence');
  ok('what the listing promised against what is there is accuracy', destOf(r).join('|').indexOf("Resolutions — Listing doesn't match online description") > -1, destOf(r).join(' | '));

  r = classify(E, 'Guest: they moved me to a different apartment than the one I booked');
  ok('a bait and switch goes to Trust', destOf(r).join('|').indexOf("Trust — Listing doesn't match online description") > -1, destOf(r).join(' | '));
  ok('a bait and switch does not also land in Resolutions', destOf(r).join('|').indexOf('Resolutions') < 0, destOf(r).join(' | '));

  r = classify(E, 'Guest: my lawyer will contact you about this');
  ok('a spoken threat to involve a lawyer is not Regulatory Response', destOf(r).join('|').indexOf('Regulatory Response') < 0, destOf(r).join(' | '));

  r = classify(E, 'Guest: my lawyer has sent you a letter before claim');
  ok('a lawyer letter is Regulatory Response', destOf(r).join('|').indexOf('Regulatory Response') > -1, destOf(r).join(' | '));

  r = classify(E, 'Guest: the carbon monoxide alarm is going off');
  ok('a sounding CO alarm is a gas leak', /Listing safety - Gas leaks/.test(r.statusLine), r.statusLine);

  r = classify(E, 'Guest: I smell gas from the boiler');
  ok('a gas smell is a gas leak', /Listing safety - Gas leaks/.test(r.statusLine), r.statusLine);

  r = classify(E, 'Guest: he shot at me with the gun');
  ok('a shot aimed at a person is Physical violence', /Physical violence/.test(r.statusLine), r.statusLine);

  /* ── the shape of the output ─────────────────────────────────────────── */
  r = classify(E, 'Guest: the hidden camera in the bedroom is recording me while I sleep');
  const t = types(r);
  ok('the first block is the summary', t[0] === 'summary', t.join(','));
  ok('the status line is second', t[1] === 'status', t.join(','));
  ok('the destinations come next', t[2] === 'dest', t.join(','));
  ok('the Why line follows', t.indexOf('why') === 3, t.join(','));
  ok('the Notice line is second to last', t[t.length - 3] === 'notice', t.join(','));
  ok('the two chips are last', t[t.length - 2] === 'chip' && t[t.length - 1] === 'chip', t.join(','));

  const chipTexts = blockOf(r, 'chip').map(b => b.text);
  ok('chip one is exact', chipTexts[0] === '→ Start a new case/call - Type N', chipTexts[0]);
  ok('chip two is exact', chipTexts[1] === '→ Combined summary - Type C', chipTexts[1]);

  ok('every block is separated by one blank line', r.text.indexOf('Safety Status:') > 0 && r.text.split('\n\n').length === r.blocks.length, r.text.split('\n\n').length + ' vs ' + r.blocks.length);
  ok('the Notice line is exact', blockOf(r, 'notice')[0].text === 'Notice: Always consult to leaders for any clarifications', blockOf(r, 'notice')[0].text);
  ok('the Why line names the rule', /^Why: Part 1 Safety #\d+ /.test(blockOf(r, 'why')[0].text), blockOf(r, 'why')[0].text);

  /* ── the summary paragraph ───────────────────────────────────────────── */
  r = classify(E, 'Guest: I am scared, he threatened me and there is a gun on the table');
  const sum = blockOf(r, 'summary')[0].text;
  ok('the summary starts with the caller role', /^Guest is (reporting|asking|describing|complaining|requesting|disputing)/.test(sum), sum.slice(0, 60));
  ok('the summary has no quotation marks', !/["'‘’“”]/.test(sum), sum);
  ok('the summary has no parentheses or slashes', !/[()\[\]\/]/.test(sum), sum);
  ok('the summary has no bullets or code fences', !/^\s*[-*]\s/m.test(sum) && sum.indexOf('```') < 0);
  ok('a safety word is bolded once', (sum.match(/\*\*/g) || []).length >= 2, sum);

  r = classify(E, 'Guest: the aircon is broken\nHost: I am fine with that');
  ok('two caller roles make two paragraphs', blockOf(r, 'summary')[0].text.split('\n\n').length === 2, JSON.stringify(blockOf(r, 'summary')[0].text));

  r = classify(E, 'Agent: thank you for calling Airbnb, how can I help\nGuest: the hot water is broken');
  ok('the agent never speaks in the summary', !/Agent/.test(blockOf(r, 'summary')[0].text), blockOf(r, 'summary')[0].text);
  ok('the agent line is not read as a trigger', PLAIN_LINE.test(r.statusLine), r.statusLine);

  /* ── commands ────────────────────────────────────────────────────────── */
  E.state.call.last = r;
  E.runCommand('status');
  const statusHtml = A.d.getElementById('out').innerHTML;
  ok('status shows the status line', /Safety Status/.test(statusHtml), statusHtml.slice(0, 80));
  ok('status shows nothing else', !/Notice: Always consult/.test(statusHtml));

  E.runCommand('help');
  const helpHtml = A.d.getElementById('out').innerHTML;
  ok('help lists the commands', /combined summary/.test(helpHtml) && /status/.test(helpHtml));
  ok('help has no Safety Status line', !/Safety Status:/.test(helpHtml));

  E.runCommand('n');
  const resetHtml = A.d.getElementById('out').textContent;
  ok('reset prints the art', resetHtml.indexOf('⬛🟨🟨🟨🟦🟦🟦🟥🟥🟥🟥🟦🟦') === 0, resetHtml.slice(0, 30));
  ok('reset prints the confirmation', /Previous call cleared! Ready for the next caller ✦/.test(resetHtml));
  ok('reset wipes the call', E.state.call.turns.length === 0 && E.state.call.last === null);

  /* ── urgency ─────────────────────────────────────────────────────────── */
  ok('an active reservation is urgent', E.urgencyOf('neighbor', 'active') === 'urgent');
  ok('an inactive reservation is not urgent', E.urgencyOf('neighbor', 'inactive') === 'non-urgent');
  ok('a service reservation is urgent', E.urgencyOf('neighbor', 'service') === 'urgent');
  ok('gas leaks are always urgent', E.urgencyOf('gas', 'inactive') === 'urgent');
  ok('a guest refusal to check out is never urgent', E.urgencyOf('access', 'active') === 'non-urgent');

  /* ── the decision ledger ─────────────────────────────────────────────── */
  const led = E.ledgerEffect();
  ok('the ledger carries notes', led.notes.length >= 5, led.notes.length);
  ok('the newest decision is first', E.DEFAULT_LEDGER[0].date >= E.DEFAULT_LEDGER[1].date, E.DEFAULT_LEDGER[0].date);
  const pointer = JSON.parse(fs.readFileSync('/home/user/Gretsanti/dispatch/dispatch-build.json', 'utf8'));
  ok('the pointer names the master prompt', /master-prompt-v8\.txt/.test(pointer.master[0]), pointer.master[0]);
  ok('the pointer names the rules', /rules-v22\.txt/.test(pointer.rules[0]), pointer.rules[0]);
  ok('the pointer carries decisions', pointer.decisions.length >= 10, pointer.decisions.length);
  const dates = pointer.decisions.map(d => d.date);
  ok('the decisions are dated newest first', dates.slice().sort().reverse().join() === dates.join(), dates.join(' '));

  /* ── the pack files on disk match the pointer ────────────────────────── */
  const master = fs.readFileSync('/home/user/Gretsanti/dispatch/master-prompt-v8.txt', 'utf8');
  const rules = fs.readFileSync('/home/user/Gretsanti/dispatch/rules-v22.txt', 'utf8');
  ok('the master prompt file is V8', /<master_prompt version="V8"/.test(master));
  ok('the rules file is V22', /<rules version="V22"/.test(rules));
  ok('the page carries the same master prompt', A.d.getElementById('pack-master').textContent.indexOf('<master_prompt version="V8"') > -1);

  A.close();

  console.log(fails === 0 ? 'ALL GOOD' : fails + ' FAILURES');
  process.exitCode = fails ? 1 : 0;
  process.exit(process.exitCode);
})();
