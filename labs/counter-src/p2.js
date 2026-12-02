
  /* ================= the shape of a run ================= */
  let state = "title";           /* title · play · pause · clear · over · win */
  let mission = 0;
  let level = null;
  let player = null;
  let bullets = [];
  let particles = [];
  let cameraX = 0;
  let shake = 0;
  let globalTime = 0;
  let banner = 0;
  let notice = "";
  let noticeTime = 0;
  let noticeKind = "info";
  let checkpointX = 20;
  let clearTally = null;
  let inputLock = 0;             /* a fresh screen never takes the key you are holding */
  let deaths = 0;
  let kills = 0;
  let missionStartedAt = 0;
  let runScore = 0;
  let hiScore = 0;
  let slowmo = 0;

  try { hiScore = parseInt(localStorage.getItem("counter_hi") || "0", 10) || 0; } catch (_) { hiScore = 0; }

  function saveHi() {
    if (runScore <= hiScore) return false;
    hiScore = runScore;
    try { localStorage.setItem("counter_hi", String(hiScore)); } catch (_) {}
    const tag = document.getElementById("hiTag");
    if (tag) tag.textContent = "HI " + String(hiScore).padStart(7, "0");
    return true;
  }

  const WEAPONS = {
    rifle: { key: "R", name: "RIFLE", cool: 0.15, dmg: 2, speed: 300, color: "#ffe36b", w: 4, h: 2 },
    machine: { key: "M", name: "MACHINE", cool: 0.07, dmg: 1, speed: 335, color: "#8ff6ff", w: 4, h: 2 },
    spread: { key: "S", name: "SPREAD", cool: 0.24, dmg: 1, speed: 285, color: "#ffd24a", w: 3, h: 3, fan: 5 },
    laser: { key: "L", name: "LASER", cool: 0.19, dmg: 3, speed: 430, color: "#c9a3ff", w: 7, h: 2, pierce: 2 }
  };

  /* ================= the four fronts =================
     pits are [x, width] gaps in the floor. The shelves are built from the
     mission number (see ledgeRun), and every walker is dropped onto the
     surface under it, so no level asks for more than the soldier can do. */
  const MISSIONS = [
    {
      key: "shore",
      name: "BEACHHEAD",
      tag: "THE LAST ROAD · I",
      theme: "shore",
      width: 2600,
      bossStart: 2280,
      pits: [[400, 44], [760, 48], [1240, 44], [1700, 48], [2060, 40]],
      enemies: [
        ["grunt", 200, 144, 150, 330], ["turret", 168, 118],
        ["drone", 300, 70], ["pod", 420, 84],
        ["grunt", 500, 144, 470, 640], ["turret", 500, 118],
        ["drone", 640, 60], ["brute", 700, 140, 660, 860],
        ["grunt", 900, 144, 860, 1050], ["turret", 900, 118],
        ["drone", 1080, 72], ["grunt", 1150, 144, 1110, 1300],
        ["turret", 1020, 90], ["pod", 1280, 76],
        ["brute", 1400, 140, 1360, 1560], ["drone", 1500, 64],
        ["grunt", 1650, 144, 1600, 1800], ["turret", 1630, 118],
        ["grunt", 1850, 144, 1820, 2020], ["drone", 1950, 70],
        ["turret", 1960, 90], ["brute", 2150, 140, 2100, 2260],
        ["grunt", 2230, 144, 2200, 2270]
      ],
      pods: [["health", 980, 118], ["machine", 1740, 96], ["spread", 2040, 112]],
      checkpoints: [820, 1720],
      boss: { type: "sentinel", name: "DOCK SENTINEL", hp: 46, x: 2470, y: 116, w: 46, h: 42 }
    },
    {
      key: "foundry",
      name: "CINDER FOUNDRY",
      tag: "THE LAST ROAD · II",
      theme: "foundry",
      width: 2800,
      bossStart: 2480,
      pits: [[360, 48], [700, 52], [960, 44], [1300, 50], [1660, 46], [2060, 50], [2320, 44]],
      enemies: [
        ["turret", 140, 118], ["grunt", 220, 144, 160, 340],
        ["drone", 300, 66], ["brute", 460, 140, 420, 660],
        ["turret", 440, 90], ["drone", 620, 74],
        ["grunt", 800, 144, 760, 940], ["turret", 790, 118],
        ["pod", 980, 84], ["brute", 1060, 140, 1020, 1260],
        ["drone", 1180, 62], ["grunt", 1330, 144, 1300, 1500],
        ["turret", 1240, 90], ["drone", 1560, 70],
        ["brute", 1720, 140, 1680, 1900], ["turret", 1750, 118],
        ["grunt", 1960, 144, 1920, 2140], ["drone", 2040, 60],
        ["pod", 2100, 96], ["brute", 2280, 140, 2240, 2440],
        ["turret", 2390, 118], ["grunt", 2430, 144, 2400, 2460]
      ],
      pods: [["laser", 690, 110], ["health", 1450, 118], ["spread", 2000, 104]],
      checkpoints: [900, 1800],
      boss: { type: "mauler", name: "STEEL MAULER", hp: 62, x: 2610, y: 124, w: 54, h: 34 }
    },
    {
      key: "ruins",
      name: "VERDANT RUINS",
      tag: "THE LAST ROAD · III",
      theme: "ruins",
      width: 2900,
      bossStart: 2580,
      pits: [[420, 50], [820, 46], [1150, 52], [1520, 48], [1900, 46], [2250, 50]],
      enemies: [
        ["grunt", 180, 144, 120, 360], ["drone", 260, 66],
        ["turret", 300, 90], ["brute", 520, 140, 470, 760],
        ["drone", 700, 74], ["turret", 610, 62],
        ["grunt", 860, 144, 820, 1060], ["pod", 1000, 88],
        ["brute", 1180, 140, 1140, 1400], ["drone", 1300, 64],
        ["turret", 1200, 90], ["grunt", 1450, 144, 1400, 1620],
        ["drone", 1600, 70], ["brute", 1700, 140, 1660, 1900],
        ["turret", 1860, 62], ["pod", 1950, 84],
        ["grunt", 2050, 144, 2000, 2220], ["drone", 2150, 60],
        ["brute", 2350, 140, 2300, 2540], ["turret", 2440, 90],
        ["grunt", 2500, 144, 2470, 2560]
      ],
      pods: [["spread", 560, 100], ["health", 1280, 118], ["machine", 2020, 96], ["health", 2420, 118]],
      checkpoints: [950, 1880],
      boss: { type: "stalker", name: "CANOPY STALKER", hp: 74, x: 2720, y: 118, w: 36, h: 40 }
    },
    {
      key: "citadel",
      name: "OMEGA CITADEL",
      tag: "THE LAST ROAD · IV",
      theme: "citadel",
      width: 3100,
      bossStart: 2780,
      pits: [[380, 50], [700, 52], [1050, 48], [1420, 52], [1760, 48], [2100, 52], [2450, 48]],
      enemies: [
        ["turret", 130, 118], ["grunt", 210, 144, 160, 360],
        ["drone", 300, 62], ["brute", 450, 140, 410, 660],
        ["turret", 370, 62], ["pod", 520, 90],
        ["grunt", 780, 144, 740, 980], ["drone", 860, 70],
        ["brute", 1120, 140, 1080, 1340], ["turret", 1130, 90],
        ["drone", 1280, 60], ["pod", 1360, 84],
        ["grunt", 1480, 144, 1440, 1700], ["brute", 1560, 140, 1520, 1740],
        ["turret", 1780, 90], ["drone", 1840, 66],
        ["grunt", 1980, 144, 1940, 2180], ["brute", 2200, 140, 2160, 2400],
        ["turret", 2040, 62], ["drone", 2300, 58],
        ["grunt", 2420, 144, 2380, 2620], ["brute", 2520, 140, 2480, 2720],
        ["turret", 2530, 90], ["drone", 2660, 64], ["pod", 2700, 96]
      ],
      pods: [["laser", 320, 100], ["health", 1200, 118], ["spread", 1900, 100], ["health", 2600, 118]],
      checkpoints: [980, 1960, 2500],
      boss: { type: "core", name: "OMEGA CORE", hp: 92, x: 2960, y: 62, w: 42, h: 38 }
    }
  ];

  /* ---------- the shelves ----------
     Generated from the mission number, so every road has a chain you can
     actually climb: a low shelf off the floor, and sometimes a higher one set
     beside it — never overhead, or a jump would break its head on it. */
  /* The shelves come in stacks: a low board, sometimes one above it, sometimes a third above
     that. A stack is kept or dropped whole, because a shelf with nothing under it is a shelf
     nobody can reach. Each group is [x, y, w] boxes, lowest first. */
  function ledgeRun(index, end) {
    const groups = [];
    const seeds = [0, 7, 13, 21];
    const seed = seeds[index % seeds.length];
    const spacing = [186, 170, 158, 150][index % 4];
    let x = 96 + (seed % 3) * 16;
    let n = 0;
    while (x < end - 170) {
      const w = 58 + ((seed + n * 11) % 18);
      const group = [[x, 130, w]];
      if (n % 2 === 1) {
        group.push([x + w + 14, 102, 50 + ((seed + n * 5) % 16)]);
        if (n % 6 === 3) group.push([x + w + 80, 74, 42 + ((seed + n * 3) % 12)]);
      }
      groups.push(group);
      x += spacing + ((seed + n * 17) % 34);
      n++;
    }
    return groups;
  }

  /* a spot that is over floor, never over a gap */
  function snapFloor(x, w, platforms) {
    const floors = platforms.filter((p) => p.floor);
    for (const p of floors) if (x + w > p.x + 2 && x < p.x + p.w - 2) return x;
    let best = null;
    for (const p of floors) {
      const d = x < p.x ? p.x - x : x - (p.x + p.w);
      if (!best || d < best.d) best = { d, x: clamp(x, p.x + 4, Math.max(p.x + 4, p.x + p.w - w - 4)) };
    }
    return best ? best.x : x;
  }

  /* put a walker on the highest surface at its feet, and keep its patrol there */
  function standOn(e, platforms) {
    if (e.type === "drone" || e.type === "pod") return e;
    e.x = snapFloor(e.x, e.w, platforms);
    let best = null;
    for (const p of platforms) {
      if (e.x + e.w <= p.x || e.x >= p.x + p.w) continue;
      if (p.y < e.y - 12) continue;                /* that one is above its head */
      if (!best || p.y < best.y) best = p;
    }
    if (!best) {
      best = platforms.filter((p) => p.floor).find((p) => e.x + e.w > p.x && e.x < p.x + p.w);
    }
    if (!best) return e;
    e.y = best.y - e.h;
    e.min = Math.max(e.min, best.x + 2);
    e.max = Math.min(e.max, best.x + best.w - e.w - 2);
    if (e.max < e.min) { e.min = best.x + 2; e.max = Math.max(e.min + 4, best.x + best.w - e.w - 2); }
    e.highGround = !best.floor;
    return e;
  }

  function createLevel(index) {
    const m = MISSIONS[index];
    const platforms = [];

    /* no gap ever asks for more than the shortest jump can clear */
    const pits = m.pits.map(([x, w]) => [x, Math.min(w, 42)]).sort((a, b) => a[0] - b[0]);
    let cursor = 0;
    pits.forEach(([x, w]) => {
      if (x > cursor) platforms.push({ x: cursor, y: GROUND, w: x - cursor, h: 22, floor: true });
      cursor = Math.max(cursor, x + w);
    });
    if (cursor < m.width) platforms.push({ x: cursor, y: GROUND, w: m.width - cursor, h: 22, floor: true });
    /* A shelf is a ceiling. Hang one over a pit and the jump hits its underside instead of
       clearing the gap, so every stack that lands in a jump lane is dropped whole. */
    const jumpLanes = pits.map(([x, w]) => [x - 34, x + w + 34]);
    const overPit = (x, w) => jumpLanes.some(([a, b]) => x < b && x + w > a);
    ledgeRun(index, m.bossStart).forEach((group) => {
      const [lx, , lw] = group[0];
      let shift = 0;
      while (overPit(lx + shift, lw) && shift < 84) shift += 28;   /* slide it clear first */
      if (overPit(lx + shift, lw)) return;                        /* and drop it if it will not go */
      group.forEach(([x, y, w]) => platforms.push({ x: x + shift, y, w, h: 8, floor: false }));
    });
    /* one platform in every boss arena: somewhere to stand, and to run to */
    platforms.push({ x: m.bossStart + 150, y: 126, w: 56, h: 8, floor: false, arena: true });

    const enemies = m.enemies.map(([type, x, y, min, max]) => makeEnemy(type, x, y, min, max));

    /* a turret on every third shelf: the high ground should bite */
    let shelf = 0;
    platforms.filter((p) => !p.floor && !p.arena).forEach((p) => {
      shelf++;
      if (shelf % 3 !== 1 || p.x > m.bossStart - 90) return;
      const t = makeEnemy("turret", p.x + Math.max(5, p.w - 30), p.y - 12);
      t.min = p.x + 2;
      t.max = p.x + p.w - t.w - 2;
      enemies.push(t);
    });

    /* every walker lands on the surface under it, and keeps its patrol there */
    enemies.forEach((e) => standOn(e, platforms));

    const pickups = m.pods.map(([kind, x, y]) => ({
      kind, x, y, baseY: y, w: 9, h: 9, taken: false, t: Math.random() * 6, life: 0
    }));

    /* a pod inside a board cannot be picked up: lift it to sit just above the board */
    pickups.forEach((p) => {
      platforms.forEach((pl) => {
        const hit = p.x + p.w > pl.x && p.x < pl.x + pl.w && p.y + p.h > pl.y && p.y < pl.y + pl.h;
        if (hit) { p.y = p.baseY = pl.y - 16; }
      });
    });

    const boss = {
      type: m.boss.type,
      name: m.boss.name,
      x: m.boss.x, y: m.boss.y, w: m.boss.w, h: m.boss.h,
      baseX: m.boss.x, baseY: m.boss.y,
      hp: m.boss.hp, maxHp: m.boss.hp,
      vx: 0, vy: 0, dir: -1, alive: true, active: false,
      t: 0, flash: 0, phase: 1,
      shot: 1.1, lob: 2.6, jump: 1.4, summon: 3.6, radial: 2.8, charge: 4.5,
      telegraph: 0, dead: 0
    };

    return {
      key: m.key, name: m.name, tag: m.tag, theme: m.theme,
      width: m.width, bossStart: m.bossStart,
      platforms, enemies, pickups,
      checkpoints: m.checkpoints.map((c) => Math.round(snapFloor(c, 12, platforms))),
      boss, bossActive: false, cleared: false
    };
  }

  /* ================= bodies and terrain ================= */
  function moveBody(body, dt) {
    let hitWall = false;

    body.x += body.vx * dt;
    for (const p of level.platforms) {
      if (!overlap(body, p)) continue;
      if (body.vx > 0) body.x = p.x - body.w;
      else if (body.vx < 0) body.x = p.x + p.w;
      body.vx = 0;
      hitWall = true;
    }

    body.y += body.vy * dt;
    body.onGround = false;
    for (const p of level.platforms) {
      if (!overlap(body, p)) continue;
      if (body.vy > 0) { body.y = p.y - body.h; body.vy = 0; body.onGround = true; }
      else if (body.vy < 0) { body.y = p.y + p.h; body.vy = 0; }
    }

    body.x = clamp(body.x, 0, level.width - body.w);
    return hitWall;
  }

  function solidAt(x, y) {
    for (const p of level.platforms) {
      if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) return true;
    }
    return false;
  }

  /* ================= particles and bullets ================= */
  function sparks(x, y, color, count, speed, gravity) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = Math.random() * (speed || 70);
      const life = 0.2 + Math.random() * 0.5;
      particles.push({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20,
        color, life, maxLife: life,
        size: Math.random() < 0.65 ? 1 : 2,
        g: gravity === undefined ? 220 : gravity
      });
    }
  }

  function ring(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      particles.push({
        x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        color, life: 0.3, maxLife: 0.3, size: 2, g: 0
      });
    }
  }

  function spawnBullet(o) {
    bullets.push(Object.assign({
      x: 0, y: 0, w: 3, h: 3, vx: 0, vy: 0, g: 0, life: 3,
      enemy: false, dmg: 1, color: "#fff", pierce: 0, ghost: false,
      ignore: null, streak: 0
    }, o));
  }

  function enemyShot(x, y, angle, speed, o) {
    const opt = o || {};
    const size = opt.size || 3;
    spawnBullet({
      x: x - size / 2, y: y - size / 2, w: size, h: size,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      g: opt.g || 0, life: opt.life || 5, enemy: true, dmg: opt.dmg || 1,
      color: opt.color || "#ff6156", ghost: !!opt.ghost
    });
  }

  function aimedShot(x, y, tx, ty, speed, o) {
    enemyShot(x, y, Math.atan2(ty - y, tx - x), speed, o);
  }

  /* take every enemy round out of the air — in place, because this can be
     called from inside the bullet loop (a boss dying to the last shot) */
  function clearEnemyBullets() {
    for (let i = bullets.length - 1; i >= 0; i--) {
      if (bullets[i] && bullets[i].enemy) bullets.splice(i, 1);
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function updateBullets(dt) {
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      if (!b) continue;               /* a boss dying can take rounds out under us */
      b.life -= dt;
      b.vy += b.g * dt;
      if (b.homing) {
        const want = Math.atan2(player.y + 7 - b.y, player.x + 5 - b.x);
        const cur = Math.atan2(b.vy, b.vx);
        const diff = ((want - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const turn = clamp(diff, -b.homing * dt, b.homing * dt);
        const speed = Math.hypot(b.vx, b.vy);
        b.vx = Math.cos(cur + turn) * speed;
        b.vy = Math.sin(cur + turn) * speed;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      let gone = b.life <= 0 || b.x < -40 || b.x > level.width + 40 || b.y < -50 || b.y > H + 60;

      if (!gone && !b.ghost) {
        for (const p of level.platforms) {
          if (!overlap(b, p)) continue;
          gone = true;
          if (Math.random() < 0.5) sparks(b.x, b.y, b.color, 2, 24, 120);
          break;
        }
      }

      if (!gone && b.enemy) {
        if (!player.dead && overlap(b, player)) {
          hurtPlayer(b.dmg, b.x + b.w / 2);
          gone = true;
        }
      } else if (!gone) {
        for (const e of level.enemies) {
          if (!e.alive) continue;
          if (b.ignore && b.ignore.indexOf(e) >= 0) continue;
          if (!overlap(b, e)) continue;
          e.hp -= b.dmg;
          e.flash = 0.08;
          if (e.hp <= 0) killEnemy(e);
          else sound.sfx("tick");
          if (b.pierce > 0) {
            b.pierce--;
            if (!b.ignore) b.ignore = [];
            b.ignore.push(e);
          } else {
            gone = true;
          }
          break;
        }

        if (!gone && level.bossActive && level.boss.alive && overlap(b, level.boss)) {
          hurtBoss(b.dmg);
          if (b.pierce > 0) b.pierce--;
          else gone = true;
        }
      }

      if (gone) {
        const at = bullets.indexOf(b);   /* by identity: the list may have shifted */
        if (at >= 0) bullets.splice(at, 1);
      }
    }
  }

  /* ================= the soldier ================= */
  function makePlayer(weapon) {
    return {
      x: 22, y: GROUND - 16, w: 10, h: 16,
      vx: 0, vy: 0, facing: 1,
      onGround: false, coyote: 0, jumpBuffer: 0, jumpHeld: false,
      fire: 0, hp: 5, maxHp: 5, lives: 3, score: 0,
      weapon: weapon || "rifle",
      invuln: 0, dead: false, deathT: 0, anim: 0,
      prone: false, aimUp: false, muzzle: 0, landed: 0, recoil: 0
    };
  }

  const SPEED = 92;
  const GRAV = 660;
  const JUMP_V = -215;

  function updatePlayer(dt) {
    const left = keys.has("KeyA") || keys.has("ArrowLeft");
    const right = keys.has("KeyD") || keys.has("ArrowRight");
    const up = keys.has("KeyW") || keys.has("ArrowUp");
    const down = keys.has("KeyS") || keys.has("ArrowDown");
    const shooting = keys.has("KeyX") || keys.has("KeyJ") || keys.has("Space");
    const jumpPressed = take("KeyZ", "KeyK", "ShiftLeft", "ShiftRight");

    player.anim += dt;
    player.fire -= dt;
    player.invuln = Math.max(0, player.invuln - dt);
    player.muzzle = Math.max(0, player.muzzle - dt);
    player.landed = Math.max(0, player.landed - dt);
    player.recoil = Math.max(0, player.recoil - dt);

    const wasGround = player.onGround;
    player.prone = !!down && player.onGround && !up;
    player.aimUp = !!up && !player.prone;

    if (player.onGround) player.coyote = 0.1;
    else player.coyote = Math.max(0, player.coyote - dt);

    if (jumpPressed) player.jumpBuffer = 0.12;
    else player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);

    const horizontal = player.prone ? 0 : (right ? 1 : 0) - (left ? 1 : 0);
    if (horizontal !== 0) player.facing = horizontal;

    const target = horizontal * SPEED;
    const accel = player.onGround ? 900 : 520;
    player.vx = approach(player.vx, target, accel * dt);

    if (player.jumpBuffer > 0 && player.coyote > 0) {
      player.vy = JUMP_V;
      player.onGround = false;
      player.coyote = 0;
      player.jumpBuffer = 0;
      player.jumpHeld = true;
      sound.sfx("jump");
    }
    /* let go early and the jump is cut short — but never into a stub hop */
    if (player.jumpHeld && !keys.has("KeyZ") && !keys.has("KeyK") && player.vy < -170) {
      player.vy = -170;
      player.jumpHeld = false;
    }
    if (player.onGround) player.jumpHeld = false;

    player.vy = Math.min(player.vy + GRAV * dt, 300);

    const vyBefore = player.vy;
    moveBody(player, dt);
    if (!wasGround && player.onGround && vyBefore > 120) {
      player.landed = 0.12;
      sound.sfx("land");
      sparks(player.x + player.w / 2, player.y + player.h, "#8fa3b8", 4, 40, 180);
    }

    if (level.bossActive) player.x = Math.max(player.x, level.bossStart + 8);

    if (shooting && player.fire <= 0) fire();

    if (player.y > H + 24) {
      player.hp = 0;
      killPlayer();
    }
  }

  function fire() {
    const w = WEAPONS[player.weapon] || WEAPONS.rifle;
    let dx = player.facing;
    let dy = 0;
    if (player.prone) { dx = player.facing; dy = 0; }
    else if (player.aimUp && player.onGround) { dy = -1; dx = 0; }
    else if (player.aimUp) { dy = -0.707; dx = player.facing * 0.707; }
    else if (keys.has("KeyS") || keys.has("ArrowDown")) { dy = 0.707; dx = player.facing * 0.707; }

    const mx = player.x + player.w / 2 + dx * 8;
    const my = player.y + (player.prone ? 4 : 7) + dy * 8;

    const make = (ax, ay) => {
      const len = Math.hypot(ax, ay) || 1;
      ax /= len; ay /= len;
      const vertical = Math.abs(ay) > 0.7;
      spawnBullet({
        x: mx - (vertical ? w.h : w.w) / 2 + ax * 3,
        y: my - (vertical ? w.w : w.h) / 2 + ay * 3,
        w: vertical ? w.h : w.w,
        h: vertical ? w.w : w.h,
        vx: ax * w.speed, vy: ay * w.speed,
        life: 1.5, enemy: false, dmg: w.dmg, color: w.color,
        pierce: w.pierce || 0, streak: 1
      });
    };

    if (w.fan) {
      const base = Math.atan2(dy, dx || player.facing);
      for (let i = 0; i < w.fan; i++) {
        const a = base + (i - (w.fan - 1) / 2) * 0.19;
        make(Math.cos(a), Math.sin(a));
      }
      sound.sfx("spread");
    } else {
      make(dx, dy);
      sound.sfx(player.weapon === "laser" ? "laser" : "shoot");
    }

    player.fire = w.cool;
    player.muzzle = 0.07;
    player.recoil = 0.08;
    /* a casing, kicked out of the rifle */
    particles.push({
      x: mx - dx * 4, y: my, vx: -dx * 24 + rnd(-12, 12), vy: rnd(-70, -30),
      color: "#d8b56a", life: 0.5, maxLife: 0.5, size: 1, g: 420
    });
  }

  function hurtPlayer(amount, fromX) {
    if (player.dead || player.invuln > 0 || level.cleared) return false;
    player.hp -= amount;
    player.invuln = 1.35;
    player.vy = -120;
    player.vx = (fromX < player.x + player.w / 2 ? 1 : -1) * 110;
    shake = Math.min(6, shake + 3);
    sound.sfx("hurt");
    sparks(player.x + player.w / 2, player.y + player.h / 2, "#ff5b6e", 10, 70, 200);
    if (player.hp <= 0) { player.hp = 0; killPlayer(); }
    return true;
  }

  function killPlayer() {
    if (player.dead) return;
    player.dead = true;
    player.deathT = 1.15;
    player.lives--;
    deaths++;
    shake = 7;
    sound.sfx("death");
    sparks(player.x + player.w / 2, player.y + player.h / 2, "#5fe4ff", 22, 110, 180);
    sparks(player.x + player.w / 2, player.y + player.h / 2, "#ffd24a", 12, 80, 150);
    ring(player.x + player.w / 2, player.y + player.h / 2, "#ffffff", 10, 60);
  }

  function respawn() {
    player.dead = false;
    player.hp = player.maxHp;
    player.vx = 0;
    player.vy = 0;
    player.invuln = 1.6;
    player.prone = false;
    player.jumpHeld = false;
    player.jumpBuffer = 0;
    player.onGround = false;
    clearEnemyBullets();

    let x = level.bossActive ? level.bossStart + 40 : checkpointX + 6;
    /* stand on the highest surface over that spot, never in the air over a pit */
    let standY = null;
    for (const p of level.platforms) {
      if (x + player.w > p.x && x < p.x + p.w && p.y >= 60) {
        if (standY === null || p.y < standY) standY = p.y;
      }
    }
    if (standY === null) {
      x = level.bossActive ? level.bossStart + 40 : Math.max(24, checkpointX);
      standY = GROUND;
    }
    player.x = x;
    player.y = Math.max(20, standY - player.h - 2);
    showNotice("RETURN TO BATTLE", 1.1, "good");
  }

  function showNotice(text, time, kind) {
    notice = text;
    noticeTime = time === undefined ? 1.5 : time;
    noticeKind = kind || "info";
  }
