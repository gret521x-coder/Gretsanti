/* Counter's own suite, run from the kit so there is one copy of the checks.
   The game keeps them beside its source (labs/counter-src/test.js); this file
   only points node at the kit's node_modules and hands over the exit code. */
const path = require('path');
const { spawnSync } = require('child_process');

const suite = path.join(__dirname, '..', 'labs', 'counter-src', 'test.js');
const r = spawnSync(process.execPath, [suite], {
  stdio: 'inherit',
  env: { ...process.env, NODE_PATH: path.join(__dirname, 'node_modules') }
});
process.exit(r.status === null ? 1 : r.status);
