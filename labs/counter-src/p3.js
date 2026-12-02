
  /* ================= the enemy roster ================= */
  const ENEMY = {
    grunt: { w: 10, h: 14, hp: 2, score: 200 },
    turret: { w: 12, h: 12, hp: 3, score: 250 },
    drone: { w: 14, h: 9, hp: 2, score: 220 },
    brute: { w: 16, h: 18, hp: 6, score: 450 },
    pod: { w: 12, h: 10, hp: 1, score: 150 }
  };
  let podIndex = 0;
  const POD_DROPS = ["machine", "spread", "laser"];

  function makeEnemy(type, x, y, min, max) {
    const s = ENEMY[type] || ENEMY.grunt;
    const e = {
      type, x, y, homeX: x, homeY: y,
      w: s.w, h: s.h, hp: s.hp, maxHp: s.hp, score: s.score,
      min: min === undefined ? x - 46 : min,
      max: max === undefined ? x + 46 : max,
      vx: 0, vy: 0, dir: Math.random() < 0.5 ? -1 : 1,
      alive: true, onGround: false, flash: 0,
      t: Math.random() * 6, cool: 0.6 + Math.random(),
      recoil: 0, drift: Math.random() * Math.PI * 2
    };
    if (type === "pod") { e.drop = POD_DROPS[podIndex % POD_DROPS.length]; podIndex++; }
    return e;
  }

  function killEnemy(e) {
    if (!e.alive) return;
    e.alive = false;
    player.score += e.score;
    runScore += e.score;
    kills++;
    const cx = e.x + e.w / 2;
    const cy = e.y + e.h / 2;
    sound.sfx(e.type === "brute" ? "explosion" : "explosion");
    sparks(cx, cy, e.type === "drone" || e.type === "pod" ? "#8ff6ff" : "#ffa14a",
      e.type === "brute" ? 18 : 10, 85, 190);
    if (e.type === "brute" || e.type === "turret") ring(cx, cy, "#ffd24a", 8, 55);
    if (e.type === "pod") {
      level.pickups.push({
        kind: e.drop || "machine", x: cx - 4, y: cy - 4, baseY: cy - 4,
        w: 9, h: 9, taken: false, t: 0, life: 14, dropped: true
      });
      showNotice("POD DOWN — TAKE THE GUN", 1.2, "good");
    }
    shake = Math.min(5, shake + (e.type === "brute" ? 2.5 : 1));
  }

  function updateEnemies(dt) {
    const px = player.x + player.w / 2;

    for (const e of level.enemies) {
      if (!e.alive) continue;
      e.flash = Math.max(0, e.flash - dt);
      e.recoil = Math.max(0, e.recoil - dt);
      e.t += dt;

      if (e.y > H + 40) { e.alive = false; continue; }   /* fell into the gap: gone, no score */
      const near = Math.abs(e.x - player.x) < 400;
      const dx = px - (e.x + e.w / 2);
      const dy = (player.y + player.h / 2) - (e.y + e.h / 2);

      if (!near) {
        e.cool = Math.max(e.cool, 0.45);
        continue;
      }

      e.cool -= dt;

      if (e.type === "grunt" || e.type === "brute") {
        const speed = e.type === "brute" ? 15 : 22;
        if (e.x <= e.min || e.x >= e.max) e.dir *= -1;
        const footX = e.dir > 0 ? e.x + e.w + 3 : e.x - 3;
        if (e.onGround && !solidAt(footX, e.y + e.h + 3)) e.dir *= -1;
        if (e.dir > 0 && e.x > e.max) e.dir = -1;
        if (e.dir < 0 && e.x < e.min) e.dir = 1;

        e.vx = e.dir * speed;
        e.vy = Math.min(e.vy + GRAV * dt, 320);
        if (moveBody(e, dt)) e.dir *= -1;

        if (Math.abs(dx) < 165 && Math.abs(dy) < 80 && e.cool <= 0) {
          e.dir = dx < 0 ? -1 : 1;
          const sy = e.y + 6;
          const aim = Math.atan2(player.y + 7 - sy, px - (e.x + e.w / 2));
          aimedShot(e.x + e.w / 2, sy, player.x + player.w / 2, player.y + 7,
            e.type === "brute" ? 95 : 80,
            { color: e.type === "brute" ? "#ffb347" : "#ff6156", size: e.type === "brute" ? 4 : 3 });
          if (e.type === "brute") {
            enemyShot(e.x + e.w / 2, sy, aim - 0.18, 88, { color: "#ffb347", size: 3 });
            enemyShot(e.x + e.w / 2, sy, aim + 0.18, 88, { color: "#ffb347", size: 3 });
          }
          e.recoil = 0.1;
          e.cool = e.type === "brute" ? 1.7 : 1.9;
          sound.sfx("enemyShoot");
        }
      } else if (e.type === "turret") {
        e.dir = dx < 0 ? -1 : 1;
        if (Math.abs(dx) < 205 && Math.abs(dy) < 115 && e.cool <= 0) {
          aimedShot(e.x + e.w / 2, e.y + 4, player.x + player.w / 2, player.y + 7, 98,
            { color: "#ff4f79", size: 3 });
          e.recoil = 0.12;
          e.cool = 1.35;
          sound.sfx("enemyShoot");
        }
      } else if (e.type === "drone") {
        e.x = e.homeX + Math.sin(e.t * 1.3) * 28;
        e.y = e.homeY + Math.sin(e.t * 2.1 + e.drift) * 8;
        e.dir = dx < 0 ? -1 : 1;
        if (Math.abs(dx) < 210 && e.cool <= 0) {
          aimedShot(e.x + e.w / 2, e.y + e.h, player.x + player.w / 2, player.y + 7, 84,
            { color: "#c96cff", size: 3 });
          e.cool = 1.75;
          sound.sfx("enemyShoot");
        }
      } else if (e.type === "pod") {
        e.x = e.homeX + Math.sin(e.t * 0.9 + e.drift) * 22;
        e.y = e.homeY + Math.sin(e.t * 1.7 + e.drift) * 10;
      }

      if (!player.dead && overlap(e, player) && e.type !== "pod") hurtPlayer(1, e.x + e.w / 2);
    }
  }

  /* ================= the four bosses =================
     Each one is a small state machine of its own. Everything they fire is a
     normal bullet, so the same rules kill them as everything else. */
  const BOSSES = {
    sentinel: {
      update(b, dt) {
        const arenaL = level.bossStart + 70;
        const arenaR = level.width - b.w - 14;
        b.x = clamp(b.x, arenaL, arenaR);
        const phase2 = b.phase === 2;
        const cx = b.x + b.w / 2;

        if (b.shot <= 0) {
          const base = Math.atan2(player.y + 7 - (b.y + 12), player.x + 5 - cx);
          const n = phase2 ? 5 : 3;
          for (let i = 0; i < n; i++) {
            const a = base + (i - (n - 1) / 2) * 0.16;
            enemyShot(cx, b.y + 12, a, phase2 ? 118 : 100, { color: "#ff543e", size: 4 });
          }
          b.shot = phase2 ? 0.85 : 1.2;
          sound.sfx("enemyShoot");
        }

        if (b.lob <= 0) {
          const a = Math.atan2(player.y - b.y, player.x - cx);
          spawnBullet({
            x: cx, y: b.y + 6, w: 5, h: 5,
            vx: Math.cos(a) * 70, vy: Math.sin(a) * 70 - 120,
            g: 230, life: 6, enemy: true, dmg: 1, color: "#ffcf5c"
          });
          b.lob = phase2 ? 2.3 : 3.3;
          sound.sfx("enemyShoot");
        }

        if (phase2 && b.radial <= 0) {
          const arms = 10;
          for (let i = 0; i < arms; i++) {
            enemyShot(cx, b.y + 18, (Math.PI * 2 * i) / arms + b.t, 78, { color: "#ff9c4a", size: 3 });
          }
          b.radial = 2.9;
          sound.sfx("enemyShoot");
        }
      }
    },

    mauler: {
      update(b, dt) {
        const arenaL = level.bossStart + 64;
        const arenaR = level.width - b.w - 12;
        const phase2 = b.phase === 2;

        if (b.telegraph > 0) {
          b.telegraph -= dt;
          b.vx = 0;
          if (b.telegraph <= 0) {
            b.vx = b.dir * 170;
            b.charge = phase2 ? 2.6 : 3.4;
            sound.sfx("alarm");
          }
        } else if (b.charge < (phase2 ? 2.6 : 3.4) && b.charge > 1.4) {
          /* mid dash */
        } else {
          b.vx = b.dir * (phase2 ? 34 : 26);
          if (b.x <= arenaL) { b.x = arenaL; b.dir = 1; }
          if (b.x + b.w >= arenaR) { b.x = arenaR - b.w; b.dir = -1; }
        }

        b.x = clamp(b.x + b.vx * dt, arenaL, arenaR - b.w);
        b.dir = player.x < b.x + b.w / 2 ? -1 : 1;

        if (phase2 && b.charge <= 0) {
          b.telegraph = 0.7;
          b.charge = 3.4;
          showNotice("IT IS COMING", 0.7, "bad");
        }

        if (b.shot <= 0) {
          const cx = b.x + b.w / 2;
          const base = Math.atan2(player.y + 7 - (b.y + 16), player.x + 5 - (b.dir > 0 ? b.x + b.w : b.x));
          const n = phase2 ? 5 : 3;
          for (let i = 0; i < n; i++) {
            enemyShot(b.dir > 0 ? b.x + b.w - 2 : b.x + 2, b.y + 16,
              base + (i - (n - 1) / 2) * 0.15, 100, { color: "#ffb347", size: 3 });
          }
          b.shot = phase2 ? 1.05 : 1.45;
          sound.sfx("enemyShoot");
        }

        if (b.lob <= 0) {
          const a = Math.atan2(player.y - b.y, player.x - (b.x + b.w / 2));
          spawnBullet({
            x: b.x + b.w / 2, y: b.y + 4, w: 5, h: 5,
            vx: Math.cos(a) * 90, vy: Math.sin(a) * 90 - 110,
            g: 260, life: 6, enemy: true, dmg: 1, color: "#ff7a3d"
          });
          b.lob = phase2 ? 2.1 : 3.0;
          sound.sfx("enemyShoot");
        }
      }
    },

    stalker: {
      update(b, dt) {
        const arenaL = level.bossStart + 70;
        const arenaR = level.width - b.w - 12;
        const phase2 = b.phase === 2;
        const wasGround = b.onGround;

        b.vy = Math.min(b.vy + GRAV * dt, 360);
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        if (b.y + b.h >= GROUND) {
          b.y = GROUND - b.h;
          b.vy = 0;
          b.onGround = true;
          if (!wasGround) {
            /* the landing sends a shockwave down the floor, both ways */
            shake = Math.min(7, shake + 4);
            sound.sfx("explosion");
            ring(b.x + b.w / 2, GROUND - 2, "#f4ff57", 12, 80);
            [-1, 1].forEach((s) => {
              spawnBullet({
                x: b.x + b.w / 2, y: GROUND - 8, w: 6, h: 6,
                vx: s * 150, vy: 0, g: 0, life: 2.2, enemy: true,
                dmg: 1, color: "#c8ff5e", ghost: true
              });
            });
          }
        } else {
          b.onGround = false;
        }

        if (b.x <= arenaL) { b.x = arenaL; b.vx = Math.abs(b.vx); }
        if (b.x + b.w >= arenaR) { b.x = arenaR - b.w; b.vx = -Math.abs(b.vx); }

        if (b.jump <= 0 && b.onGround) {
          b.vy = phase2 ? -280 : -250;
          b.vx = (player.x < b.x ? -1 : 1) * (phase2 ? 92 : 74);
          b.jump = phase2 ? 1.9 : 2.5;
          b.dir = b.vx < 0 ? -1 : 1;
          sound.sfx("jump");
        }

        b.dir = player.x < b.x + b.w / 2 ? -1 : 1;

        if (b.shot <= 0) {
          const cx = b.x + b.w / 2;
          const base = Math.atan2(player.y + 7 - (b.y + 14), player.x + 5 - cx);
          const n = phase2 ? 5 : 3;
          for (let i = 0; i < n; i++) {
            enemyShot(cx, b.y + 14, base + (i - (n - 1) / 2) * 0.2, 96, { color: "#8dff5a", size: 3 });
          }
          b.shot = phase2 ? 1.15 : 1.55;
          sound.sfx("enemyShoot");
        }

        if (b.summon <= 0) {
          const live = level.enemies.filter((e) => e.alive && e.type === "drone" && e.x > level.bossStart).length;
          if (live < 2) {
            level.enemies.push(makeEnemy("drone", level.bossStart + 90 + Math.random() * 90, 52 + Math.random() * 34));
            showNotice("IT CALLS THE SWARM", 1.2, "bad");
          }
          b.summon = phase2 ? 4.6 : 6.4;
        }
      }
    },

    core: {
      update(b, dt) {
        const phase2 = b.phase === 2;
        const speed = phase2 ? 1.7 : 1.15;
        b.x = b.baseX + Math.sin(b.t * speed) * 46;
        /* it sinks into reach for half of every sweep, so a rifle on the floor
           can hurt it and not only a shot aimed up */
        b.y = 104 + Math.sin(b.t * speed * 1.6) * 26;
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;

        if (b.shot <= 0) {
          const base = Math.atan2(player.y + 7 - cy, player.x + 5 - cx);
          [-0.12, 0.12].forEach((o) => {
            enemyShot(cx, cy, base + o, phase2 ? 124 : 108, { color: "#f45cff", size: 4 });
          });
          b.shot = phase2 ? 0.62 : 0.9;
          sound.sfx("enemyShoot");
        }

        if (b.radial <= 0) {
          const arms = phase2 ? 16 : 12;
          for (let i = 0; i < arms; i++) {
            enemyShot(cx, cy, (Math.PI * 2 * i) / arms + b.t * 0.6, 80, { color: "#ff6cbf", size: 3 });
          }
          b.radial = phase2 ? 2.5 : 3.4;
          sound.sfx("enemyShoot");
        }

        if (phase2 && b.summon <= 0) {
          for (let i = 0; i < 2; i++) {
            const a = Math.atan2(player.y - cy, player.x - cx) + (i ? 0.5 : -0.5);
            spawnBullet({
              x: cx, y: cy, w: 5, h: 5,
              vx: Math.cos(a) * 70, vy: Math.sin(a) * 70,
              g: 0, life: 5.5, enemy: true, dmg: 1, color: "#b98cff", homing: 1.9
            });
          }
          b.summon = 3.6;
          sound.sfx("enemyShoot");
        }
      }
    }
  };

  function hurtBoss(dmg) {
    const b = level.boss;
    if (!b.alive) return;
    b.hp -= dmg;
    b.flash = 0.07;
    sound.sfx("tick");
    if (b.phase === 1 && b.hp <= b.maxHp * 0.5) {
      b.phase = 2;
      showNotice(b.name + " IS ANGRY", 1.4, "bad");
      sound.sfx("alarm");
      shake = 5;
      ring(b.x + b.w / 2, b.y + b.h / 2, "#ff5b6e", 16, 90);
    }
    if (b.hp <= 0) {
      b.hp = 0;
      b.alive = false;
      b.flash = 0;              /* no white ghost left over the wreck */
      b.dying = 2.1;
      clearEnemyBullets();
      player.score += 5000;
      runScore += 5000;
      shake = 8;
      sound.sfx("bigBoom");
      level.enemies.forEach((e) => { if (e.alive && e.type !== "pod") killEnemy(e); });
      showNotice(b.name + " DOWN", 2, "good");
    }
  }

  function bossExplode(b, dt) {
    b.dying -= dt;
    b.boom = (b.boom || 0) - dt;
    if (b.boom <= 0) {
      b.boom = 0.1;
      const x = b.x + Math.random() * b.w;
      const y = b.y + Math.random() * b.h;
      sparks(x, y, Math.random() < 0.5 ? "#ffd24a" : "#ff623e", 10, 110, 120);
      if (Math.random() < 0.5) ring(x, y, "#ffffff", 6, 50);
      shake = Math.min(8, shake + 1.4);
      sound.sfx("explosion");
    }
    if (b.dying <= 0) finishMission();
  }

  function updateBoss(dt) {
    const b = level.boss;
    if (!b.active) return;
    if (!b.alive) { bossExplode(b, dt); return; }

    b.t += dt;
    b.flash = Math.max(0, b.flash - dt);
    b.shot -= dt;
    b.lob -= dt;
    b.jump -= dt;
    b.summon -= dt;
    b.radial -= dt;
    b.charge -= dt;

    const brain = BOSSES[b.type];
    if (brain) brain.update(b, dt);

    if (!player.dead && overlap(b, player)) hurtPlayer(1, b.x + b.w / 2);
  }

  function activateBossIfNeeded() {
    if (level.bossActive || player.x < level.bossStart + 118) return;
    level.bossActive = true;
    level.boss.active = true;
    clearEnemyBullets();
    cameraX = level.bossStart;
    showNotice("⚠ " + level.boss.name + " ⚠", 2.2, "bad");
    sound.sfx("alarm");
    shake = 4;
  }

  /* ================= pods and checkpoints ================= */
  function updatePickups(dt) {
    for (const p of level.pickups) {
      if (p.taken) continue;
      p.t += dt;
      p.y = p.baseY + Math.sin(p.t * 3) * 2;
      if (p.dropped) {
        p.life -= dt;
        if (p.life <= 0) { p.taken = true; continue; }
      }
      if (player.dead || !overlap(p, player)) continue;

      if (p.kind === "health") {
        if (player.hp >= player.maxHp) continue;
        player.hp = Math.min(player.maxHp, player.hp + 2);
        showNotice("ARMOUR PATCHED", 1.2, "good");
      } else if (WEAPONS[p.kind]) {
        player.weapon = p.kind;
        showNotice(WEAPONS[p.kind].name + " — TAKE IT", 1.3, "good");
      }
      p.taken = true;
      player.score += 250;
      runScore += 250;
      sound.sfx("pickup");
      sparks(p.x + 4, p.y + 4, "#8ff6ff", 8, 60, 120);
    }
  }

  function updateCheckpoints() {
    for (const c of level.checkpoints) {
      if (player.x > c && c > checkpointX) {
        checkpointX = c;
        sound.sfx("checkpoint");
        showNotice("CHECKPOINT", 1.3, "good");
      }
    }
  }

  /* ================= a mission, start to finish ================= */
  function loadMission(index) {
    mission = clamp(index, 0, MISSION_TOTAL - 1);
    level = createLevel(mission);
    if (!player) player = makePlayer();
    player.x = 22;
    player.y = GROUND - player.h;
    player.vx = 0;
    player.vy = 0;
    player.hp = player.maxHp;
    player.dead = false;
    player.deathT = 0;
    player.invuln = 1.4;
    player.prone = false;
    player.jumpHeld = false;
    player.onGround = false;

    bullets = [];
    particles = [];
    cameraX = 0;
    checkpointX = 20;
    banner = 2.4;
    notice = "";
    noticeTime = 0;
    shake = 0;
    clearTally = null;
    missionStartedAt = globalTime;
    state = "play";
    inputLock = 0.35;
    const hi = document.getElementById("hiTag");
    if (hi) hi.textContent = "HI " + String(hiScore).padStart(7, "0");
    sound.playMusic(level.theme);
  }

  function startRun(index) {
    player = makePlayer("rifle");
    player.lives = 3;
    player.score = 0;
    player.weapon = "rifle";
    runScore = 0;
    kills = 0;
    deaths = 0;
    loadMission(index || 0);
  }

  function finishMission() {
    const seconds = Math.max(1, Math.round(globalTime - missionStartedAt));
    const timeBonus = Math.max(0, 120 - seconds) * 20;
    player.score += timeBonus;
    runScore += timeBonus;
    clearTally = {
      score: player.score,
      kills,
      time: seconds,
      bonus: timeBonus,
      last: mission >= MISSION_TOTAL - 1
    };
    saveHi();
    state = "clear";
    inputLock = 0.5;
    sound.stopMusic();
    sound.sfx("clear");
  }

  function gameOver() {
    state = "over";
    inputLock = 0.6;
    saveHi();
    sound.stopMusic();
    sound.sfx("over");
  }

  function goNext() {
    if (mission < MISSION_TOTAL - 1) {
      loadMission(mission + 1);
    } else {
      state = "win";
      inputLock = 0.6;
      saveHi();
      sound.stopMusic();
      sound.sfx("win");
    }
  }

  /* ================= the frame ================= */
  function updateWorld(dt) {
    if (banner > 0) banner -= dt;
    if (noticeTime > 0) noticeTime -= dt;
    shake = Math.max(0, shake - dt * 12);

    if (player.dead) {
      player.deathT -= dt;
      updateParticles(dt);
      updateBullets(dt);
      if (player.deathT <= 0) {
        if (player.lives <= 0) gameOver();
        else respawn();
      }
      return;
    }

    updatePlayer(dt);
    activateBossIfNeeded();
    updateEnemies(dt);
    updateBoss(dt);
    updateBullets(dt);
    updatePickups(dt);
    updateCheckpoints();
    updateParticles(dt);

    if (level.bossActive) {
      cameraX = approach(cameraX, level.bossStart, Math.max(60, Math.abs(level.bossStart - cameraX) * dt * 6));
    } else {
      const want = clamp(player.x - W * 0.42, 0, level.bossStart);
      cameraX += (want - cameraX) * Math.min(1, dt * 8);
    }
  }

  function update(dt) {
    globalTime += dt;
    if (inputLock > 0) inputLock -= dt;

    if (take("KeyM")) toggleSound();

    if (state === "title") {
      if (inputLock <= 0 && take("Enter", "Space", "KeyX", "KeyJ", "KeyZ")) startRun(0);
      return;
    }

    if (state === "play") {
      if (take("KeyP", "Escape")) {
        state = "pause";
        inputLock = 0.25;
        sound.stopMusic();
        return;
      }
      updateWorld(dt);
      return;
    }

    if (state === "pause") {
      if (inputLock <= 0 && take("KeyP", "Escape", "Enter", "Space")) {
        state = "play";
        inputLock = 0.2;
        if (level) sound.playMusic(level.theme);
      }
      return;
    }

    if (state === "clear") {
      updateParticles(dt);
      if (inputLock <= 0 && take("Enter", "Space", "KeyX", "KeyJ", "KeyZ")) goNext();
      return;
    }

    if (state === "over" || state === "win") {
      if (inputLock <= 0 && take("Enter", "Space", "KeyX", "KeyJ", "KeyZ")) {
        if (state === "win") { state = "title"; inputLock = 0.4; }
        else startRun(0);
      }
    }
  }
