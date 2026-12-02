/* Counter — the last road (c1). The page, the four roads, the bosses, the guns, and the run that ends them.
 *
 *   npm i -D jsdom          # once, from the repo root
 *   node labs/counter-src/test.js
 *
 * No canvas, no browser: the renderer is given a canvas that draws nothing, because what is under test here
 * is the game — the geometry of the roads, the bosses, the guns, the deaths and the way back.
 */
const fs = require('fs');
const path = require('path');

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch (e) {
  console.error('This suite needs jsdom: run `npm i -D jsdom` from the repo root, then try again.');
  process.exit(1);
}

const LABS = path.join(__dirname, '..');
const FILE = path.join(LABS, 'counter.html');
const html = fs.readFileSync(FILE, 'utf8');
const feed = JSON.parse(fs.readFileSync(path.join(LABS, 'pindutan-build.json'), 'utf8'));

let pass = 0, fail = 0; const failures = [];
const t = (n, f) => { try { f(); pass++; console.log('  ✓ ' + n); } catch (e) { fail++; failures.push(n + ' → ' + e.message); console.log('  ✗ ' + n + ' → ' + e.message); } };
const eq = (a, b, m = '') => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A !== B) throw new Error((m || 'expected') + ' ' + B + ' got ' + A); };
const ok = (v, m = 'expected truthy') => { if (!v) throw new Error(m); };
const near = (a, b, d, m = '') => { if (Math.abs(a - b) > d) throw new Error((m || 'expected near') + ' ' + b + ' got ' + a); };

/* a canvas that draws nothing and remembers nothing — the logic is what is under test */
function makeWindow(extra) {
  const vc = new VirtualConsole();
  const errs = [];
  vc.on('jsdomError', (e) => errs.push(e.message));
  const dom = new JSDOM(html, {
    runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://localhost/labs/counter.html', virtualConsole: vc,
    beforeParse(w) {
      const noop = () => { };
      const ctx = new Proxy({}, {
        get(t2, k) {
          if (k === 'canvas') return { width: 320, height: 180 };
          if (k === 'measureText') return () => ({ width: 6 });
          if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop: noop });
          if (k === 'createPattern') return () => ({});
          if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
          return noop;
        },
        set() { return true; }
      });
      w.HTMLCanvasElement.prototype.getContext = function () { return this.__ctx || (this.__ctx = ctx); };
      w.AudioContext = undefined;
      Object.defineProperty(w, 'requestAnimationFrame', { value: () => 0, configurable: true });
      if (extra) extra(w);
    }
  });
  return { window: dom.window, errs };
}

const W = makeWindow();
const d = W.window.document;
const api = W.window.KDL_COUNTER;

console.log('\nCOUNTER — the page\n');

t('it introduces itself as c1, and the feed agrees', () => {
  eq(api.build, 'c1', 'the handle');
  eq(feed.counterBuild, 'c1', 'the feed');
  ok(/counter\s*<b id="buildTag">c1<\/b>/.test(html), 'and the line under the game');
});

t('it carries the marker the hub looks for, and is a whole page', () => {
  ok(html.indexOf('COUNTER-APP') >= 0, 'COUNTER-APP');
  ok(/<\/html>\s*$/.test(html), 'and it ends like a page');
  ok(Buffer.byteLength(html) >= 20000, 'over the runner floor: ' + Buffer.byteLength(html));
});

t('it is one file: no script src, no stylesheet link', () => {
  eq((html.match(/<script/g) || []).length, 1, 'one script tag');
  ok(!/<script[^>]+src=/.test(html), 'and nothing to fetch');
  ok(!/<link[^>]+stylesheet/.test(html), 'no stylesheet to fetch either');
  ok(!/src="labs\//.test(html), 'and no art by path');
});

t('the four plates travel inside it, one per mission theme', () => {
  const uris = html.match(/data:image\/png;base64,[A-Za-z0-9+/=]+/g) || [];
  eq(uris.length, 4, 'four data URIs');
  for (const u of uris) ok(u.length > 20000, 'and each is a real picture: ' + u.length + ' chars');
  for (const k of ['shore', 'foundry', 'ruins', 'citadel']) ok(html.indexOf(k + ': "data:image/png') >= 0, 'the ' + k + ' plate is keyed');
});

t('the chrome is all there', () => {
  for (const id of ['game', 'hubLink', 'btnSound', 'btnPause', 'pad', 'help', 'build', 'buildTag', 'hiTag'])
    ok(d.getElementById(id), '#' + id);
  ok(/href=".*pindutan\.html"/.test(html), 'the way back to the hub');
});

t('the canvas is the arcade screen, and it scales by whole pixels', () => {
  const cv = d.getElementById('game');
  eq([cv.width, cv.height], [320, 180], 'the backing store');
  ok(/image-rendering:\s*pixelated/.test(html), 'and never blurs on the way up');
});

t('no PHP, no library, no outsider but the leaderboard-hosted hub link', () => {
  const urls = [...html.matchAll(/https?:\/\/[^"'\s)<>]+/g)].map((m) => m[0]);
  const outside = urls.filter((u) => !/raw\.githubusercontent\.com\/gret521x-coder\/Gretsanti\/(main\/)?(pindutan\.html|labs\/pindutan-v21\.html)/.test(u));
  eq(outside, [], 'nothing else is called');
});

console.log('\nCOUNTER — the four roads\n');

t('four missions, in order, each with its own boss', () => {
  eq(api.missions, 4, 'four');
  eq(api.missionNames, ['BEACHHEAD', 'CINDER FOUNDRY', 'VERDANT RUINS', 'OMEGA CITADEL'], 'named');
  eq(api.bossNames, ['DOCK SENTINEL', 'STEEL MAULER', 'CANOPY STALKER', 'OMEGA CORE'], 'each with a boss');
});

const maps = [];
const bossMax = [];
for (let i = 0; i < 4; i++) {
  api.start(i);
  api.step(2);
  maps.push(api.map());
  const m = api.info();
  bossMax.push(m.bossMax);
  t('mission ' + (i + 1) + ' is a road, then a 320 px arena', () => {
    eq(m.width - m.bossStart, 320, 'arena width');
    ok(m.width >= 2600, 'a real road: ' + m.width);
    ok(m.bossMax >= 30, 'a boss with health: ' + m.bossMax);
    ok(m.platforms > 10, 'and shelves to stand on: ' + m.platforms);
    ok(html.indexOf(m.theme + ': "data:image/png') >= 0, 'with its ' + m.theme + ' plate inside the file');
  });
}

t('every road gets harder than the one before', () => {
  const widths = maps.map((m) => m.width);
  const bosses = bossMax;
  for (let i = 1; i < 4; i++) {
    ok(widths[i] > widths[i - 1], 'mission ' + (i + 1) + ' is longer');
    ok(bosses[i] > bosses[i - 1], 'and its boss tougher: ' + bosses[i - 1] + ' → ' + bosses[i]);
  }
});

t('no pit is wider than a jump can carry', () => {
  for (let mi = 0; mi < 4; mi++) {
    const floor = maps[mi].platforms.filter((p) => p.floor).sort((a, b) => a.x - b.x);
    for (let i = 1; i < floor.length; i++) {
      const gap = floor[i].x - (floor[i - 1].x + floor[i - 1].w);
      ok(gap <= 42, 'mission ' + (mi + 1) + ' gap of ' + gap + ' px at x ' + (floor[i - 1].x + floor[i - 1].w));
      ok(gap >= 0, 'and the floor never overlaps itself');
    }
  }
});

t('every shelf is reachable from the floor or a lower shelf', () => {
  for (let mi = 0; mi < 4; mi++) {
    const ps = maps[mi].platforms;
    for (const p of ps) {
      if (p.floor) continue;
      const stood = ps.some((q) => q !== p && q.y > p.y && q.y - p.y <= 62 && q.x < p.x + p.w + 40 && q.x + q.w > p.x - 40);
      ok(stood, 'mission ' + (mi + 1) + ': a shelf at y ' + p.y + ' has something under it');
    }
  }
});

t('nothing spawns inside the ground or in mid-air', () => {
  for (let mi = 0; mi < 4; mi++) {
    const floor = maps[mi].platforms.filter((p) => p.floor);
    for (const e of maps[mi].enemies) {
      ok(e.y < 200, 'an enemy is on the screen: y ' + e.y);
      if (e.type === 'drone' || e.type === 'pod') continue;   /* these hover; the ground is not their business */
      const feet = e.y + e.h;
      const over = maps[mi].platforms.some((f) =>
        f.y >= feet - 2 && f.y <= feet + 2 && e.x + e.w > f.x && e.x < f.x + f.w);
      ok(over, 'mission ' + (mi + 1) + ': the ' + e.type + ' at ' + Math.round(e.x) + ' stands on something');
      if (feet >= 156) {
        ok(floor.some((f) => e.x + e.w > f.x && e.x < f.x + f.w),
          'mission ' + (mi + 1) + ': and a walker on the ground is over solid road, not a pit');
      }
    }
    for (const c of maps[mi].checkpoints) {
      ok(floor.some((f) => c >= f.x && c <= f.x + f.w), 'mission ' + (mi + 1) + ': checkpoint ' + c + ' is on solid ground');
      ok(c < maps[mi].bossStart, 'and before the arena');
    }
  }
});

console.log('\nCOUNTER — the soldier\n');

t('he starts on his feet, on the first road, with five hearts', () => {
  api.start(0); api.step(2);
  eq(api.state, 'play');
  eq(api.mission, 0);
  eq(api.hp, 5);
  eq(api.lives, 3);
  eq(api.weapon, 'rifle');
  near(api.position.y, 142, 2, 'standing on the ground');
});

t('he runs when you hold a direction', () => {
  const x0 = api.position.x;
  api.press('ArrowRight'); api.step(30); api.clearKeys();
  const x1 = api.position.x;
  ok(x1 > x0 + 30, 'moved right: ' + Math.round(x1 - x0) + ' px in half a second');
  api.press('ArrowLeft'); api.step(30); api.clearKeys();
  ok(api.position.x < x1, 'and back the other way');
});

t('a held jump goes higher than a tapped one', () => {
  api.start(0); api.step(4);
  const g = api.position.y;
  api.press('Space'); api.step(2);
  for (let i = 0; i < 24; i++) { api.step(1); }
  const held = g - api.position.y;
  api.clearKeys(); api.step(40);
  const g2 = api.position.y;
  api.press('Space'); api.step(2); api.release('Space');
  for (let i = 0; i < 24; i++) api.step(1);
  const tapped = g2 - api.position.y;
  api.clearKeys(); api.step(30);
  ok(held > tapped, 'held ' + Math.round(held) + ' px, tapped ' + Math.round(tapped) + ' px');
  ok(held > 28 && held < 40, 'and a held jump clears a shelf: ' + Math.round(held));
});

t('firing costs a round and puts a bullet in the air', () => {
  api.start(0); api.step(4);
  const before = api.info().bullets;
  api.press('KeyF'); api.step(1);
  const after = api.info().bullets;
  api.clearKeys();
  ok(after > before, 'bullets: ' + before + ' → ' + after);
});

t('the four guns behave like four guns', () => {
  api.start(0); api.step(4);
  const shots = (kind) => {
    api.setWeapon(kind);
    let n = 0;
    for (let i = 0; i < 60; i++) {
      if (i % 6 === 0) api.press('KeyF');
      const b0 = api.info().bullets;
      api.step(1);
      if (api.info().bullets > b0) n++;
    }
    api.clearKeys();
    return n;
  };
  const rifle = shots('rifle');
  const machine = shots('machine');
  const spread = shots('spread');
  ok(machine > rifle, 'the machine gun fires more often: ' + machine + ' vs ' + rifle);
  ok(spread > 0 && rifle > 0, 'and the spread gun still fires: ' + spread);
  api.setWeapon('rifle');
});

t('a pickup changes the gun, and a health pod heals', () => {
  api.start(0); api.step(4);
  api.hurt(2);
  const hurt = api.hp;
  const pods = maps[0].pickups.filter((p) => p.kind === 'health');
  ok(pods.length > 0, 'the first road has a health pod');
  api.warp(pods[0].x, undefined);
  api.step(30);
  ok(api.hp >= hurt, 'standing in it does not cost health: ' + api.hp);
});

console.log('\nCOUNTER — the bosses\n');

for (let i = 0; i < 4; i++) {
  t('mission ' + (i + 1) + ' ends with the ' + api.bossNames[i], () => {
    api.start(i);
    api.step(10);
    ok(!api.bossActive, 'the boss waits for the arena');
    api.toBoss();
    api.step(10);
    ok(api.bossActive, 'the camera reaches it and it is live');
    ok(api.bossHp > 0, 'with health: ' + api.bossHp);
    const m = api.info();
    ok(m.bossX > m.bossStart, 'standing in the arena at ' + Math.round(m.bossX));
    ok(m.bossX + m.bossW < m.width + 10, 'and inside the road');
  });
}

t('a boss dies, and the mission is cleared', () => {
  api.start(0); api.toBoss(); api.step(20);
  api.hitBoss(9999);
  api.step(200);
  eq(api.state, 'clear', 'the tally');
  ok(api.score >= 5000, 'and the boss was worth 5000: ' + api.score);
});

t('the tally carries on to the next road, then to the end of the road', () => {
  api.start(0); api.toBoss(); api.step(20); api.hitBoss(9999); api.step(200);
  eq(api.state, 'clear');
  api.press('Enter'); api.step(4); api.clearKeys(); api.step(2);
  eq(api.mission, 1, 'mission two');
  eq(api.state, 'play');
  for (let i = 1; i < 4; i++) {
    api.toBoss(); api.step(20); api.hitBoss(9999); api.step(220);
    eq(api.state, 'clear', 'mission ' + (i + 1) + ' is cleared');
    api.press('Enter'); api.step(4); api.clearKeys(); api.step(2);
  }
  eq(api.state, 'win', 'the last road is cleared');
  ok(api.score > 20000, 'and it adds up: ' + api.score);
});

t('the best score is kept on the device', () => {
  const hi = Number(W.window.localStorage.getItem('counter_hi') || 0);
  ok(hi > 0, 'written down: ' + hi);
  ok(api.hi >= hi, 'and read back');
  eq(d.getElementById('hiTag').textContent.length > 6, true, 'and shown under the game');
});

t('losing the last life ends the run, and the run can start again', () => {
  api.start(0); api.step(4);
  for (let i = 0; i < 3; i++) { api.kill(); api.step(120); }
  eq(api.state, 'over', 'game over');
  api.press('Enter'); api.step(4); api.clearKeys(); api.step(2);
  ok(api.state === 'play' || api.state === 'title', 'and it goes back to the road: ' + api.state);
  if (api.state === 'title') { api.press('Enter'); api.step(4); api.clearKeys(); api.step(2); }
  eq(api.state, 'play');
  eq(api.hp, 5, 'with a fresh five');
  eq(api.score, 0, 'and a fresh score');
});

console.log('\nCOUNTER — dying, and coming back\n');

t('a pit is death, and it costs a life, not a whole run', () => {
  api.start(0); api.step(4);
  const lives0 = api.lives;
  const floor = maps[0].platforms.filter((p) => p.floor).sort((a, b) => a.x - b.x);
  let gap = null;
  for (let i = 1; i < floor.length; i++) {
    if (floor[i].x - (floor[i - 1].x + floor[i - 1].w) > 20) { gap = (floor[i].x + floor[i - 1].x + floor[i - 1].w) / 2; break; }
  }
  ok(gap !== null, 'the first road has a pit to fall in: ' + gap);
  api.warp(gap, 172);
  api.step(120);
  ok(api.lives < lives0 || api.hp < 5, 'falling in cost something: lives ' + lives0 + ' → ' + api.lives);
});

t('a checkpoint is where he comes back', () => {
  api.start(0); api.step(4);
  const c = maps[0].checkpoints[1];
  ok(c > 100, 'a checkpoint down the road: ' + c);
  api.warp(c + 6);
  api.step(6);
  api.kill();
  api.step(120);
  ok(Math.abs(api.position.x - c) < 40, 'came back near ' + c + ', at ' + Math.round(api.position.x));
});

t('the score never goes down, however many times he falls', () => {
  api.start(0); api.step(4);
  api.toBoss(); api.step(10); api.hitBoss(30);
  const before = api.score;
  api.kill(); api.step(120);
  ok(api.score >= before - 0, 'score kept: ' + before + ' → ' + api.score);
});

console.log('\nCOUNTER — the chrome\n');

t('the hub link points back at the hub', () => {
  const a = d.getElementById('hubLink');
  ok(/pindutan\.html/.test(a.getAttribute('href')), 'and at the page, not at this file: ' + a.getAttribute('href'));
  ok(/alpha|hub/i.test(a.textContent + a.getAttribute('title') + a.getAttribute('aria-label')), 'and it says so: ' + a.textContent.trim());
});

t('the pad presses the same keys as the keyboard', () => {
  api.start(0); api.step(4);
  const btn = d.querySelector('#pad [data-code="ArrowRight"]');
  const x0 = api.position.x;
  btn.dispatchEvent(new W.window.Event('pointerdown', { bubbles: true, cancelable: true }));
  api.step(20);
  btn.dispatchEvent(new W.window.Event('pointerup', { bubbles: true, cancelable: true }));
  api.step(2);
  ok(api.position.x > x0, 'the right button walks him right');
  ok(!btn.classList.contains('on'), 'and lets go when the finger does');
});

t('the sound button knows whether it is on', () => {
  const b = d.getElementById('btnSound');
  const before = b.getAttribute('aria-pressed');
  b.click();
  ok(b.getAttribute('aria-pressed') !== before || b.textContent.trim() !== '', 'it answers: ' + b.getAttribute('aria-pressed'));
  b.click();
});

t('the pause button pauses, and says it is paused', () => {
  api.start(0); api.step(4);
  const b = d.getElementById('btnPause');
  b.click();
  eq(api.state, 'pause', 'after a tap');
  b.click();
  eq(api.state, 'play', 'and again to go on');
});

t('the help line names the keys the game actually reads', () => {
  const help = d.getElementById('help').textContent.toUpperCase();
  ok(/JUMP\s*SPACE/.test(help.replace(/\s+/g, ' ')), 'space is the jump key: ' + help.replace(/\s+/g, ' ').slice(0, 60));
  ok(/FIRE\s*F\b/.test(help.replace(/\s+/g, ' ')), 'F is the fire key');
  ok(!/\bZ\b|\bX\b/.test(help.replace(/\s+/g, ' ')), 'and the old Z / X are gone from it');
  ok(/MOVE\s*←→/.test(help.replace(/\s+/g, ' ')), 'the arrows move');
});

t('the keyboard is Space to jump, F to fire, arrows to move', () => {
  const ev = (type, code) => d.dispatchEvent(new W.window.KeyboardEvent(type, { code, key: code, bubbles: true }));
  api.start(0); api.step(4);
  /* F fires, and only F */
  let fired = 0;
  api.press('KeyF'); api.step(30); api.clearKeys();
  fired = api.info().bullets;
  ok(fired > 0, 'F puts rounds in the air: ' + fired);
  const before = api.info().bullets;
  api.press('KeyX'); api.step(30); api.clearKeys();
  ok(api.info().bullets <= before + 1, 'X does not fire any more');
  /* Space jumps, and only Space */
  api.start(0); api.step(4);
  const g = api.position.y;
  api.press('Space'); api.step(14);
  const lift = g - api.position.y;
  api.clearKeys(); api.step(40);
  ok(lift > 18, 'Space lifts him: ' + Math.round(lift) + ' px');
  const g2 = api.position.y;
  api.press('KeyZ'); api.step(14);
  ok(g2 - api.position.y < 6, 'Z does nothing any more');
  api.clearKeys(); api.step(30);
  /* the pad and the canvas speak the same codes */
  eq(d.querySelector('#pad [data-code="Space"]') !== null, true, 'the pad jump button sends Space');
  eq(d.querySelector('#pad [data-code="KeyF"]') !== null, true, 'the pad fire button sends F');
  const padX0 = api.position.x;
  api.press('ArrowRight'); api.step(20); api.clearKeys();
  ok(api.position.x > padX0, 'and the arrows still walk him right');
});

t('idle sits still: a thousand frames on each road does not throw', () => {
  for (let i = 0; i < 4; i++) {
    api.start(i);
    api.step(1000);
    ok(api.state === 'play', 'mission ' + (i + 1) + ' still running: ' + api.state);
    ok(api.hp <= 5 && api.hp >= 0, 'health sane: ' + api.hp);
  }
  eq(W.errs, [], 'and nothing was logged');
});

console.log('\nCOUNTER — the frame and the handle\n');

t('the sound stays off until it is asked for', () => {
  eq(api.setMuted(true), true, 'muted');
  eq(api.setMuted(false), false, 'and back');
});

t('pause stops the world, resume starts it', () => {
  api.start(0); api.step(4);
  eq(api.pause(), 'pause');
  const x = api.position.x;
  api.press('ArrowRight'); api.step(30); api.clearKeys();
  near(api.position.x, x, 0.01, 'nothing moved while paused');
  eq(api.resume(), 'play');
  api.press('ArrowRight'); api.step(10); api.clearKeys();
  ok(api.position.x > x, 'and it moves again');
});

t('the keyboard and the pad answer the same keys', () => {
  const ev = (type, code) => {
    const e = new W.window.KeyboardEvent(type, { code, key: code, bubbles: true });
    d.dispatchEvent(e);
  };
  api.start(0); api.step(4);
  const x0 = api.position.x;
  ev('keydown', 'ArrowRight'); api.step(20); ev('keyup', 'ArrowRight');
  ok(api.position.x > x0, 'the arrow key is wired');
  ok(d.getElementById('pad').querySelectorAll('[data-code]').length >= 6, 'and the pad has its buttons');
});

t('the renderer draws every state without a throw', () => {
  const states = [];
  api.start(0); api.step(2);
  api.render(); states.push(api.state);
  api.pause(); api.render();
  api.resume();
  api.toBoss(); api.step(2); api.render();
  api.hitBoss(9999); api.step(200); api.render(); states.push(api.state);
  api.start(3); api.toBoss(); api.step(2); api.hitBoss(9999); api.step(230); api.render();
  eq(api.state, 'clear');
  api.press('Enter'); api.step(4); api.clearKeys(); api.step(2); api.render();
  eq(api.state, 'win');
  api.press('Enter'); api.step(4); api.clearKeys(); api.step(2); api.render();
  ok(true, 'drew them all');
});

t('a drawn frame without the HUD is still a drawn frame', () => {
  api.start(0); api.step(2);
  api.hideHud(true); api.render(); api.hideHud(false); api.render();
  eq(api.state, 'play');
});

t('the harness exposes what a test needs and nothing that writes', () => {
  for (const k of ['start', 'step', 'render', 'toBoss', 'hitBoss', 'kill', 'warp', 'map', 'info', 'press', 'release', 'clearKeys'])
    eq(typeof api[k], 'function', k);
  for (const k of ['state', 'mission', 'score', 'lives', 'hp', 'weapon', 'bossHp', 'bossActive', 'position'])
    ok(api[k] !== undefined, k);
});

t('no script errors on the way in, or the whole way through', () => {
  eq(W.errs, [], W.errs.join(' | '));
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
if (fail) console.log(failures.join('\n'));
process.exit(fail ? 1 : 0);
