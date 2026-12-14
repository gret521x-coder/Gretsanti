/**
 * dispatch/build-pack.js — put the decision pack inside dispatch.html
 *
 * WHY THIS EXISTS
 * The deck needs two files to work: the Master Prompt (how the answer is written)
 * and the Rules file (how the call is classified). Both change, and both are
 * long, so they live in their own files under dispatch/ and this script drops
 * them into the page as the embedded baseline.
 *
 *   node dispatch/build-pack.js
 *
 * The page prefers a newer packet from the host or the repo at runtime. The
 * copy inside the page is only the floor: the deck still works with no signal
 * at all, and it never fights the newest decision for the sake of the build.
 *
 * Markers: <script type="text/plain" id="pack-master">…</script> and the same
 * for id="pack-rules". Everything between the opening tag and </script> is
 * replaced, so the pack can be swapped without touching the page itself.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PAGE = path.join(ROOT, 'dispatch.html');
const MASTER = path.join(__dirname, 'master-prompt-v8.txt');
const RULES = path.join(__dirname, 'rules-v22.txt');

function pack(text, id, file) {
  const open = '<script type="text/plain" id="' + id + '">';
  const start = text.indexOf(open);
  if (start < 0) throw new Error('no marker for ' + id);
  const bodyStart = start + open.length;
  const end = text.indexOf('</script>', bodyStart);
  if (end < 0) throw new Error('unclosed marker for ' + id);
  /* the pack must never close the script tag itself */
  const body = fs.readFileSync(file, 'utf8').replace(/<\/script/gi, '<\\/script');
  return text.slice(0, bodyStart) + '\n' + body + '\n' + text.slice(end);
}

let page = fs.readFileSync(PAGE, 'utf8');
page = pack(page, 'pack-master', MASTER);
page = pack(page, 'pack-rules', RULES);
fs.writeFileSync(PAGE, page);

const size = (fs.statSync(PAGE).size / 1024).toFixed(0);
console.log('dispatch.html rebuilt with the decision pack · ' + size + ' KB');
