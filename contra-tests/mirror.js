/* mirror.js — keep labs/counter.html a byte-for-byte copy of contra.html
 *
 * History: "counter.html" was the labs path a lot of links (and phone
 * bookmarks) pointed at. That file used to be a different, older game, so
 * those links showed a game that never changed.
 *
 * A redirect only works when both files sit next to each other on the same
 * host. It does not survive a downloaded file, a blob, or a copy that was
 * uploaded somewhere on its own. So instead of forwarding, the labs path now
 * *is* the game, byte for byte — whatever way it is opened, it opens KONTRA.
 *
 * Run this after every change to contra.html:  node contra-tests/mirror.js
 * c11.js fails the suite if the two files ever drift apart.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = path.join(root, 'contra.html');
const dst = path.join(root, 'labs', 'counter.html');

const body = fs.readFileSync(src);
const build = (body.toString('utf8').match(/var BUILD='([^']*)'/) || [, '?'])[1];
fs.writeFileSync(dst, body);

console.log('mirrored contra.html -> labs/counter.html');
console.log('  bytes ' + body.length + ' · build ' + build);
