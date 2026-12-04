/* Counter's own suites, run from the kit so there is one copy of the checks.
 *
 * The game is now the KONTRA engine (ten stages, the co-op lobby), and its checks
 * live in t7..t15 beside this file. labs/counter-src/ is the *older* build's source
 * and its test.js no longer boots against the page that ships, so pointing at it
 * only produced a stack trace on main. This runs the suites that match the game.
 */
const path = require('path');
const { spawnSync } = require('child_process');

const SUITES = ['t7.js', 't8.js', 't9.js', 't10.js', 't11.js', 't12.js', 't13.js', 't14.js', 't15.js'];

let failed = 0;
for (const suite of SUITES) {
  const file = path.join(__dirname, suite);
  const r = spawnSync(process.execPath, [file], {
    stdio: 'pipe',
    encoding: 'utf8',
    env: { ...process.env, NODE_PATH: path.join(__dirname, 'node_modules') }
  });
  const out = (r.stdout || '') + (r.stderr || '');
  const bad = r.status !== 0 || /FAIL/.test(out);
  const tail = out.trim().split('\n').slice(-1)[0] || ('exit ' + r.status);
  console.log((bad ? 'FAIL ' : 'ok   ') + suite + ' :: ' + tail.slice(0, 120));
  if (bad) {
    failed++;
    if (process.env.VERBOSE) console.log(out.slice(-2000));
  }
}
console.log(failed ? failed + ' SUITES FAILED' : 'ALL GOOD (' + SUITES.length + ' suites)');
process.exit(failed ? 1 : 0);
