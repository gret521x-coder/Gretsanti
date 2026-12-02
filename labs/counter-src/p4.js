
  /* ================= the paint ================= */
  function rect(x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function text(str, x, y, c, align, size) {
    ctx.fillStyle = c;
    ctx.font = "bold " + (size || 8) + "px monospace";
    ctx.textAlign = align || "left";
    ctx.textBaseline = "top";
    ctx.fillText(str, Math.round(x), Math.round(y));
  }

  function shadowText(str, x, y, c, align, size) {
    text(str, x + 1, y + 1, "#04070d", align, size);
    text(str, x, y, c, align, size);
  }

  const THEME = {
    shore: { sky: "#0d2233", far: "#123c48", mid: "#18505a", near: "#0e2a30",
      floorTop: "#c9ac7c", floorBody: "#6d5a3f", floorLine: "#3a3021",
      hazard: "#0c5f78", hazardGlow: "#63d9f0", rivet: "#4a3d2a" },
    foundry: { sky: "#160f18", far: "#2a1618", mid: "#3a1f1c", near: "#1a1114",
      floorTop: "#8a6a44", floorBody: "#453322", floorLine: "#241a12",
      hazard: "#8c2a10", hazardGlow: "#ffb03a", rivet: "#1d1510" },
    ruins: { sky: "#0f2320", far: "#14403a", mid: "#1a5446", near: "#0d2a25",
      floorTop: "#7fa05a", floorBody: "#435a34", floorLine: "#22301c",
      hazard: "#1d5a6b", hazardGlow: "#7fe6f2", rivet: "#1c2a1d" },
    citadel: { sky: "#0a0716", far: "#1a1030", mid: "#251647", near: "#120c22",
      floorTop: "#6a5a92", floorBody: "#332a52", floorLine: "#1b1630",
      hazard: "#3a0f52", hazardGlow: "#e26bff", rivet: "#171228" }
  };

  function drawBackdrop(theme) {
    const t = THEME[theme] || THEME.shore;
    const img = art[theme];

    if (img) {
      /* the plate drifts a few pixels with the camera; the world moves around it */
      const drift = -mod(cameraX * 0.055, 28);
      ctx.drawImage(img, drift - 14, 0, W + 30, H + 2);
      ctx.fillStyle = "rgba(5,9,14,0.52)";
      ctx.fillRect(0, 0, W, H);
    } else {
      rect(0, 0, W, H, t.sky);
      rect(0, 40, W, 80, t.far);
      rect(0, 84, W, 40, t.mid);
      for (let i = 0; i < 10; i++) {
        const x = i * 40 - mod(cameraX * 0.12, 40);
        rect(x, 96 - (i % 3) * 8, 30, 40, t.near);
      }
    }

    /* mid silhouettes: the layer that tells you the road is moving */
    for (let i = 0; i < 9; i++) {
      const x = i * 44 - mod(cameraX * 0.34, 44);
      if (theme === "shore") {
        rect(x, 118, 26, 40, "rgba(8,20,22,0.55)");
        rect(x + 5, 108, 16, 12, "rgba(8,20,22,0.55)");
      } else if (theme === "foundry") {
        rect(x, 104, 20, 54, "rgba(14,10,14,0.5)");
        rect(x + 4, 92, 6, 14, "rgba(14,10,14,0.5)");
      } else if (theme === "ruins") {
        rect(x, 112, 28, 46, "rgba(8,24,20,0.5)");
        rect(x + 8, 100, 12, 14, "rgba(8,24,20,0.5)");
      } else {
        rect(x, 100, 16, 58, "rgba(10,7,20,0.55)");
        rect(x + 3, 88, 10, 12, "rgba(10,7,20,0.55)");
      }
    }

    /* a little floor haze so sprites read against the plate */
    const g = ctx.createLinearGradient ? ctx.createLinearGradient(0, 96, 0, H) : null;
    if (g) {
      g.addColorStop(0, "rgba(4,8,12,0)");
      g.addColorStop(1, "rgba(4,8,12,0.72)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 96, W, H - 96);
    }
  }

  function drawHazard() {
    const t = THEME[level.theme] || THEME.shore;
    rect(0, GROUND, W, H - GROUND, t.hazard);
    for (let x = -10; x < W + 10; x += 12) {
      const wave = Math.sin(globalTime * 4 + x * 0.18) * 2;
      rect(x + mod(-cameraX, 12), GROUND + 4 + wave, 9, 2, t.hazardGlow);
      rect(x + 3 + mod(-cameraX, 12), GROUND + 11 - wave, 6, 2, t.hazardGlow);
    }
    rect(0, GROUND, W, 2, "rgba(0,0,0,0.6)");
  }

  function drawGate() {
    if (level.bossActive) return;
    const x = Math.round(level.bossStart - cameraX);
    if (x > W + 8 || x < -8) return;
    rect(x, 22, 4, GROUND - 22, "#1b2230");
    for (let y = 26; y < GROUND - 4; y += 10) rect(x + 1, y, 2, 5, "#ffcf5c");
  }

  function drawPlatforms() {
    const t = THEME[level.theme] || THEME.shore;
    for (const p of level.platforms) {
      const x = Math.round(p.x - cameraX);
      if (x + p.w < -4 || x > W + 4) continue;

      if (p.floor) {
        rect(x, p.y, p.w, p.h, t.floorBody);
        rect(x, p.y + p.h, p.w, 2, "rgba(0,0,0,0.55)");
        rect(x, p.y, p.w, 3, t.floorTop);
        rect(x, p.y, p.w, 1, "rgba(255,255,255,0.22)");
        rect(x, p.y + 3, p.w, 2, t.floorLine);
        for (let i = x + 9; i < x + p.w; i += 22) {
          rect(i, p.y + 7, 2, 2, t.rivet);
          rect(i + 6, p.y + 13, 3, 2, t.floorLine);
        }
        rect(x, p.y + p.h - 2, p.w, 2, "rgba(0,0,0,0.45)");
      } else {
        rect(x - 1, p.y - 1, p.w + 2, p.h + 2, "rgba(0,0,0,0.55)");
        rect(x, p.y, p.w, p.h, t.floorBody);
        rect(x, p.y, p.w, 2, t.floorTop);
        rect(x, p.y, p.w, 1, "rgba(255,255,255,0.25)");
        rect(x, p.y + 2, p.w, 1, t.floorLine);
        rect(x + 2, p.y + p.h, 2, 4, t.floorLine);
        rect(x + p.w - 4, p.y + p.h, 2, 4, t.floorLine);
        for (let i = x + 6; i < x + p.w - 4; i += 12) rect(i, p.y + 4, 2, 2, t.rivet);
      }
    }
  }

  /* ---------- the soldier ---------- */
  function drawPlayer() {
    if (!level || !player) return;
    if (player.dead) return;
    if (player.invuln > 0 && Math.floor(globalTime * 22) % 2 === 0) return;

    const x = Math.round(player.x - cameraX);
    const y = Math.round(player.y);
    const run = player.onGround && Math.abs(player.vx) > 12 && Math.floor(player.anim * 11) % 2;

    const SKIN = "#f2c08a", BAND = "#ff3d52", VEST = "#e6f1f7", STRAP = "#3f7a4a",
      PANTS = "#2f5fa8", BOOT = "#1b2436", GUN = "#a8b6c6", DARK = "#0d1420";

    if (player.prone) {
      /* flat on the sand, rifle out front */
      rect(x - 1, y + 8, 13, 7, DARK);
      rect(x, y + 9, 11, 5, VEST);
      rect(x + 8, y + 9, 3, 4, SKIN);
      rect(x + 7, y + 8, 4, 2, BAND);
      rect(x + 9, y + 11, 8, 2, GUN);
      rect(x + 1, y + 13, 8, 3, PANTS);
      if (player.muzzle > 0) rect(x + 17, y + 10, 3, 3, "#ffe9a3");
      return;
    }

    ctx.save();
    ctx.translate(x + (player.facing < 0 ? player.w : 0), y);
    ctx.scale(player.facing, 1);

    /* outline block, then the body over it */
    rect(-1, 0, 12, 16, DARK);

    /* head + bandana */
    rect(2, 1, 6, 5, SKIN);
    rect(2, 0, 6, 2, BAND);
    rect(1, 1, 1, 2, BAND);
    rect(7, 0, 2, 1, BAND);
    rect(8, 1, 1, 2, BAND);     /* the tail */
    rect(6, 3, 1, 1, "#20304a"); /* eye */

    /* torso, straps, arm */
    rect(2, 6, 6, 6, VEST);
    rect(3, 6, 1, 6, STRAP);
    rect(6, 6, 1, 3, STRAP);
    rect(0, 7, 2, 3, SKIN);
    rect(7, 7, 2, 3, SKIN);

    /* legs */
    if (!player.onGround) {
      rect(1, 12, 3, 3, PANTS);
      rect(6, 12, 3, 2, PANTS);
      rect(1, 15, 3, 1, BOOT);
      rect(8, 14, 2, 2, BOOT);
    } else if (run) {
      rect(1, 12, 3, 3, PANTS);
      rect(6, 12, 3, 4, PANTS);
      rect(0, 15, 4, 1, BOOT);
      rect(6, 15, 3, 1, BOOT);
    } else {
      rect(2, 12, 3, 4, PANTS);
      rect(6, 12, 3, 4, PANTS);
      rect(1, 15, 4, 1, BOOT);
      rect(6, 15, 3, 1, BOOT);
    }

    /* the rifle: forward, up, or down */
    if (player.aimUp && player.onGround) {
      rect(8, 3, 2, 9, GUN);
      rect(8, 2, 2, 1, "#dfe9f4");
      if (player.muzzle > 0) rect(8, -2, 2, 3, "#ffe9a3");
    } else if (player.aimUp) {
      rect(8, 4, 2, 7, GUN);
      rect(10, 2, 2, 6, GUN);
      if (player.muzzle > 0) rect(11, -1, 3, 2, "#ffe9a3");
    } else {
      const kick = player.recoil > 0 ? -1 : 0;
      rect(8 + kick, 8, 8, 2, GUN);
      rect(8 + kick, 10, 2, 2, "#5c6a7a");
      rect(7 + kick, 8, 2, 1, "#dfe9f4");
      if (player.muzzle > 0) rect(16 + kick, 7, 4, 3, "#ffe9a3");
      if (player.muzzle > 0) rect(19 + kick, 8, 2, 1, "#fffbe8");
    }

    ctx.restore();

    if (player.landed > 0) rect(x, y + 15, player.w, 1, "rgba(255,255,255,0.35)");
  }

  /* ---------- everyone else ---------- */
  function drawEnemy(e) {
    if (!e.alive) return;
    const x = Math.round(e.x - cameraX);
    const y = Math.round(e.y);
    if (x < -24 || x > W + 24) return;
    const f = e.flash > 0;
    const DARK = "#0b0f16";

    if (e.type === "pod") {
      const blink = Math.floor(globalTime * 8) % 2;
      rect(x - 1, y + 1, e.w + 2, e.h - 2, DARK);
      rect(x, y + 2, e.w, e.h - 4, f ? "#fff" : "#2c4a5e");
      rect(x + 2, y + 4, e.w - 4, 3, f ? "#fff" : blink ? "#8ff6ff" : "#5ac6e0");
      rect(x + 3, y - 1, 2, 2, "#ffcf5c");
      rect(x + e.w - 5, y - 1, 2, 2, "#ffcf5c");
      return;
    }

    if (e.type === "drone") {
      rect(x + 2, y, 10, 2, f ? "#fff" : "#6b6390");
      rect(x, y + 2, 14, 5, f ? "#fff" : "#3b3459");
      rect(x + 3, y + 7, 8, 2, f ? "#fff" : "#c04ff0");
      rect(x + 5, y + 3, 3, 2, "#ffe36b");
      rect(x + (Math.floor(globalTime * 12) % 2 ? 1 : 10), y + 7, 2, 2, "#8ff6ff");
      return;
    }

    ctx.save();
    ctx.translate(x + (e.dir < 0 ? e.w : 0), y);
    ctx.scale(e.dir, 1);
    rect(-1, 0, e.w + 2, e.h, DARK);

    if (e.type === "grunt") {
      rect(2, 0, 6, 4, f ? "#fff" : "#d8996b");
      rect(1, 0, 8, 2, f ? "#fff" : "#8c263d");
      rect(2, 4, 7, 6, f ? "#fff" : "#c0392f");
      rect(2, 10, 3, 4, "#26314a");
      rect(7, 10, 3, 4, "#26314a");
      rect(7, 6, 5 + (e.recoil > 0 ? -1 : 0), 2, "#20283a");
      rect(6, 2, 1, 1, "#ffd24d");
    } else if (e.type === "brute") {
      rect(3, 0, 9, 5, f ? "#fff" : "#bd7c63");
      rect(1, 1, 13, 3, f ? "#fff" : "#4d2f44");
      rect(1, 5, 13, 9, f ? "#fff" : "#b45c2e");
      rect(2, 6, 3, 7, "#7d3d1d");
      rect(10, 7, 6 + (e.recoil > 0 ? -1 : 0), 4, "#2d2630");
      rect(2, 14, 4, 4, "#332b35");
      rect(9, 14, 4, 4, "#332b35");
      rect(4, 3, 2, 2, "#ffe36b");
    } else {
      /* turret: a dome on a tripod, barrel toward the soldier */
      rect(1, 0, 10, 3, f ? "#fff" : "#5c6377");
      rect(0, 3, 12, 6, f ? "#fff" : "#3c4355");
      rect(4, 4, 4, 3, "#ff4d72");
      rect(10, 4, 6 + (e.recoil > 0 ? -2 : 0), 3, "#202636");
      rect(2, 9, 2, 3, "#252b38");
      rect(8, 9, 2, 3, "#252b38");
      rect(3, 12, 6, 1, "#171c26");
    }
    ctx.restore();
  }

  function drawBoss() {
    const b = level && level.boss;
    if (!b || !b.active) return;
    if (!b.alive && b.dying <= 0) return;
    if (!b.alive && Math.floor(globalTime * 24) % 2 === 0) return;   /* it is coming apart */

    const x = Math.round(b.x - cameraX);
    const y = Math.round(b.y);
    if (x + b.w < -40 || x > W + 40) return;
    const f = b.flash > 0;
    const DARK = "#06090f";
    const hot = f ? "#ffffff" : null;

    /* a shadow under it, so it sits on the sand instead of floating over it */
    ctx.globalAlpha = 0.35;
    rect(x + 3, y + b.h - 2, b.w - 6, 2, "#000000");
    ctx.globalAlpha = 1;

    if (b.type === "sentinel") {
      /* sandbags, a plated dome, two eyes, and one long gun that follows you */
      rect(x, y + 30, b.w, 12, DARK);
      rect(x + 1, y + 31, b.w - 2, 10, hot || "#2f3644");
      for (let i = 0; i < 6; i++) {
        rect(x + 2 + i * 7, y + 30, 6, 4, "#465063");
        rect(x + 5 + i * 7, y + 35, 6, 4, "#39424f");
      }
      rect(x + 5, y + 6, b.w - 10, 24, DARK);
      rect(x + 6, y + 7, b.w - 12, 22, hot || "#4d586b");
      rect(x + 9, y + 3, b.w - 18, 6, hot || "#6b788f");
      rect(x + 6, y + 24, b.w - 12, 4, "#2b3341");
      /* warning chevrons on the skirt */
      for (let i = 0; i < 5; i++) rect(x + 8 + i * 7, y + 26, 4, 2, i % 2 ? "#ffcf5c" : "#1b1f28");
      /* the eye slit */
      const eye = Math.floor(globalTime * 6) % 2 ? "#ff3d52" : "#ff8f6a";
      rect(x + 14, y + 11, 18, 7, "#12161f");
      rect(x + 16, y + 12, 14, 5, eye);
      rect(x + 18, y + 13, 10, 2, "#ffd7dd");
      /* the gun: a boxy mount and a barrel pointed at the soldier */
      const cx = x + b.w / 2;
      const cy = y + 20;
      const ang = Math.atan2(player.y + 7 - (b.y + 20), player.x + 5 - (b.x + b.w / 2));
      for (let i = 1; i <= 13; i++) {
        rect(cx + Math.cos(ang) * i - 2, cy + Math.sin(ang) * i - 2, 4, 4, i > 10 ? "#8a94a8" : "#242a37");
      }
      rect(cx - 5, cy - 5, 10, 10, "#39424f");
      rect(cx - 3, cy - 3, 6, 6, "#8a94a8");
      if (b.shot < 0.14) {
        const mx = cx + Math.cos(ang) * 15;
        const my = cy + Math.sin(ang) * 15;
        rect(mx - 4, my - 4, 8, 8, "#ffe9a3");
        rect(mx - 2, my - 2, 4, 4, "#ffffff");
      }
    } else if (b.type === "mauler") {
      /* a tank: rollers, hull, turret, and a barrel that points where it looks */
      rect(x, y + 22, b.w, 12, DARK);
      rect(x + 1, y + 23, b.w - 2, 10, hot || "#1d232e");
      for (let i = 0; i < 7; i++) {
        const off = mod(Math.floor(globalTime * 30) + i * 8, b.w - 12);
        rect(x + 6 + off, y + 25, 5, 6, "#39424f");
        rect(x + 6 + off, y + 25, 5, 2, "#5d6a80");
      }
      rect(x + 2, y + 24, b.w - 4, 2, "#0d1118");
      rect(x + 4, y + 8, b.w - 8, 16, DARK);
      rect(x + 5, y + 9, b.w - 10, 14, hot || "#4a566b");
      rect(x + 7, y + 6, b.w - 22, 6, hot || "#67748c");
      /* hazard stripes along the hull */
      for (let i = 0; i < 6; i++) rect(x + 8 + i * 7, y + 20, 4, 2, i % 2 ? "#ffcf5c" : "#20242e");
      /* the exhaust */
      const puff = Math.floor(globalTime * 8) % 3;
      rect(x + 2, y + 2, 5, 7, "#2a303c");
      ctx.globalAlpha = 0.5;
      rect(x - 1 - puff, y - 2 - puff, 5, 5, "#4a5566");
      ctx.globalAlpha = 1;
      /* the eye and the turret */
      rect(x + b.w - 20, y + 11, 7, 5, "#12161f");
      rect(x + b.w - 19, y + 12, 5, 3, b.telegraph > 0 ? "#ffffff" : "#ff3d52");
      const dir = b.dir > 0 ? 1 : -1;
      const gx = dir > 0 ? x + b.w - 6 : x + 6;
      rect(dir > 0 ? gx : gx - 18, y + 12, 18, 4, "#20263a");
      rect(dir > 0 ? gx : gx - 18, y + 12, 18, 1, "#5d6a80");
      rect(dir > 0 ? gx + 18 : gx - 24, y + 11, 6, 6, "#8a94a8");
      if (b.shot < 0.14) rect(dir > 0 ? gx + 24 : gx - 30, y + 9, 6, 10, "#ffcf5c");
    } else if (b.type === "stalker") {
      /* a beast: low body, wide claws, and eyes that light the leaves */
      const squash = b.onGround ? 0 : -3;
      rect(x + 2, y + 12 + squash, b.w - 4, 20, DARK);
      rect(x + 4, y + 13 + squash, b.w - 8, 17, hot || "#4f8c42");
      rect(x + 7, y + 8 + squash, b.w - 14, 8, hot || "#3a6d33");
      rect(x + 9, y + 3 + squash, b.w - 18, 6, hot || "#2b5527");
      /* spikes */
      for (let i = 0; i < 3; i++) rect(x + 11 + i * 6, y + 1 + squash, 3, 4, "#8bff55");
      /* eyes */
      rect(x + 10, y + 8 + squash, 4, 3, "#f4ff57");
      rect(x + 22, y + 8 + squash, 4, 3, "#f4ff57");
      rect(x + 11, y + 9 + squash, 2, 1, "#20340f");
      rect(x + 23, y + 9 + squash, 2, 1, "#20340f");
      /* the belly and the claw arms */
      rect(x + 14, y + 18 + squash, 9, 9, hot || "#8bff55");
      rect(x + 14, y + 20 + squash, 5, 4, "#3a6d33");
      rect(x + 1, y + 18 + squash, 5, 10, hot || "#3a6d33");
      rect(x + b.w - 6, y + 18 + squash, 5, 10, hot || "#3a6d33");
      rect(x, y + 26 + squash, 6, 3, "#e8ffb0");
      rect(x + b.w - 6, y + 26 + squash, 6, 3, "#e8ffb0");
      /* legs */
      rect(x + 6, y + 30 + squash, 6, 10, hot || "#334432");
      rect(x + b.w - 12, y + 30 + squash, 6, 10, hot || "#334432");
      rect(x + 3, y + 38 + squash, 10, 2, "#1d2722");
      rect(x + b.w - 13, y + 38 + squash, 10, 2, "#1d2722");
      if (b.jump < 0.25) rect(x + 6, y - 1 + squash, b.w - 12, 1, "#ff5b6e");
    } else {
      /* the core: a ring of plates around one eye, turning */
      const pulse = Math.floor(globalTime * 9) % 2;
      const cx = x + b.w / 2;
      const cy = y + b.h / 2;
      /* a halo made of rings, not a box: the eye burns through the dark */
      const halo = pulse ? "#ff62e9" : "#68f4ff";
      for (let i = 0; i < 3; i++) {
        const pad = 6 + i * 7;
        ctx.globalAlpha = 0.17 - i * 0.045;
        ctx.strokeStyle = halo;
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(cx - b.w / 2 - pad) + 0.5, Math.round(cy - b.h / 2 - pad) + 0.5,
          b.w + pad * 2 - 1, b.h + pad * 2 - 1);
      }
      ctx.globalAlpha = 0.16;
      rect(cx - 13, cy - 13, 26, 26, halo);
      ctx.globalAlpha = 1;
      rect(x + 2, y + 2, b.w - 4, b.h - 4, DARK);
      rect(x + 3, y + 3, b.w - 6, b.h - 6, hot || "#2e2a56");
      /* four plates, turning with time */
      for (let i = 0; i < 4; i++) {
        const a = b.t * 1.6 + (Math.PI / 2) * i;
        const px = cx + Math.cos(a) * 15;
        const py = cy + Math.sin(a) * 15;
        rect(px - 4, py - 4, 9, 9, "#5a5490");
        rect(px - 3, py - 3, 7, 7, pulse ? "#8ff6ff" : "#c58bff");
      }
      rect(cx - 9, cy - 9, 18, 18, "#141130");
      rect(cx - 7, cy - 7, 14, 14, pulse ? "#ff62e9" : "#68f4ff");
      rect(cx - 4, cy - 4, 8, 8, "#fff4b2");
      rect(cx - 2, cy - 2, 4, 4, "#ffffff");
      /* the spokes that hold the ring together */
      for (let i = 0; i < 6; i++) {
        const a = b.t * 1.6 + (Math.PI / 3) * i;
        for (let d = 8; d < 15; d += 2) {
          rect(cx + Math.cos(a) * d - 1, cy + Math.sin(a) * d - 1, 2, 2, "#4a4478");
        }
      }
      rect(x + 1, y + 14, 4, 10, "#7c33a0");
      rect(x + b.w - 5, y + 14, 4, 10, "#7c33a0");
      rect(x + 8, y + 1, b.w - 16, 2, "#5a5490");
      rect(x + 8, y + b.h - 3, b.w - 16, 2, "#5a5490");
    }
  }

  function drawBullets() {
    for (const b of bullets) {
      const x = b.x - cameraX;
      if (x < -12 || x > W + 12) continue;
      if (b.enemy) {
        rect(x - 1, b.y - 1, b.w + 2, b.h + 2, "rgba(255,90,90,0.22)");
        rect(x, b.y, b.w, b.h, b.color);
        rect(x + 1, b.y + 1, Math.max(1, b.w - 2), Math.max(1, b.h - 2), "#ffe8e8");
      } else {
        rect(x, b.y, b.w, b.h, b.color);
        rect(x - b.vx * 0.012, b.y - b.vy * 0.012, Math.max(1, b.w - 1), Math.max(1, b.h - 1), "rgba(255,255,255,0.55)");
        rect(x + 1, b.y, Math.max(1, b.w - 2), 1, "#ffffff");
      }
    }
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      rect(p.x - cameraX, p.y, p.size, p.size, p.color);
    }
    ctx.globalAlpha = 1;
  }

  function drawPickups() {
    const glyph = { health: "+", machine: "M", spread: "S", laser: "L" };
    for (const p of level.pickups) {
      if (p.taken) continue;
      const x = Math.round(p.x - cameraX);
      if (x < -16 || x > W + 16) continue;
      const y = Math.round(p.y);
      const blink = p.dropped && p.life < 4 && Math.floor(globalTime * 10) % 2 === 0;
      if (blink) continue;
      rect(x, y, 9, 9, "#0b131c");
      rect(x + 1, y + 1, 7, 7, p.kind === "health" ? "#5a1b28" : "#123a4a");
      text(glyph[p.kind] || "?", x, y + 1, p.kind === "health" ? "#ff8fa0" : "#8ff6ff", "center", 7);
      text(" ", x + 4.5, y + 1, "#fff", "center", 7);
    }
  }

  /* ---------- the dashboard ---------- */
  function drawHUD() {
    ctx.globalAlpha = 0.80;
    rect(3, 3, 118, 25, "#050a10");
    rect(W - 96, 3, 93, 17, "#050a10");
    ctx.globalAlpha = 1;
    rect(3, 3, 118, 1, "#1d3145");

    /* lives */
    for (let i = 0; i < Math.min(4, player.lives); i++) {
      const x = 6 + i * 8;
      rect(x, 6, 6, 5, "#2f5fa8");
      rect(x, 6, 6, 2, "#ff3d52");
      rect(x + 1, 10, 4, 1, "#1b2436");
    }
    text("×" + player.lives, 6 + Math.min(4, player.lives) * 8 + 1, 5, "#cfe3f6", "left", 7);

    /* armour */
    text("HP", 58, 4, "#93a9bd", "left", 6);
    for (let i = 0; i < player.maxHp; i++) {
      const on = i < player.hp;
      rect(72 + i * 9, 5, 7, 5, on ? "#ff4b5d" : "#3a1e29");
      if (on) rect(73 + i * 9, 6, 5, 2, "#ff9c9c");
    }

    /* the gun you carry */
    const wp = WEAPONS[player.weapon] || WEAPONS.rifle;
    rect(6, 15, 12, 10, "#0d1a26");
    rect(7, 16, 10, 8, "#16303f");
    text(wp.key, 12, 17, "#8ff6ff", "center", 8);
    text(wp.name, 22, 16, "#dfeaf6", "left", 7);

    /* score and the best */
    text(String(player.score).padStart(7, "0"), W - 6, 5, "#ffcf5c", "right", 8);
    text("HI " + String(hiScore).padStart(7, "0"), W - 6, 13, "#7f95a8", "right", 6);

    /* the mission, on the far left of the floor line */
    text("M" + (mission + 1) + "/" + MISSION_TOTAL + " " + level.name, 4, H - 10, "rgba(210,228,244,0.55)", "left", 6);

    /* the pod you carry shows again as a chip when it is not the rifle */
    if (player.weapon !== "rifle") {
      text(wp.name, W - 6, H - 10, "#8ff6ff", "right", 6);
    }

    /* boss bar */
    const b = level.boss;
    if (level.bossActive && b.alive && banner <= 0) {
      ctx.globalAlpha = 0.9;
      rect(52, 31, 216, 17, "#05070c");
      ctx.globalAlpha = 1;
      rect(52, 31, 216, 1, "#5a2030");
      shadowText(b.name, 160, 32, "#ffd7dd", "center", 7);
      rect(60, 42, 200, 4, "#3a1220");
      rect(60, 42, 200 * clamp(b.hp / b.maxHp, 0, 1), 4, b.phase === 2 ? "#ff2f52" : "#ff6c8f");
      if (b.phase === 2) text("!!", 44, 32, "#ff3d52", "left", 7);
    }

    /* the notice chip */
    if (noticeTime > 0 && notice && banner <= 0) {
      const col = noticeKind === "bad" ? "#ff5b6e" : noticeKind === "good" ? "#79ffb0" : "#ffcf5c";
      ctx.globalAlpha = Math.min(1, noticeTime * 2.2);
      rect(70, 52, 180, 13, "rgba(5,10,16,0.9)");
      rect(70, 52, 3, 13, col);
      text(notice, 162, 55, col, "center", 6);
      ctx.globalAlpha = 1;
    }

    /* the mission banner */
    if (banner > 0 && level) {
      const a = Math.min(1, banner * 1.4);
      ctx.globalAlpha = a * 0.92;
      rect(20, 62, 280, 42, "#050a12");
      ctx.globalAlpha = a;
      rect(20, 62, 280, 2, "#5fe4ff");
      rect(20, 102, 280, 2, "#1d5266");
      shadowText("MISSION " + (mission + 1), 160, 67, "#5fe4ff", "center", 10);
      shadowText(level.name, 160, 80, "#ffffff", "center", 13);
      text(level.tag, 160, 95, "#93a9bd", "center", 6);
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- the screens ---------- */
  function panel(x, y, w, h, edge) {
    const e = edge || "#5fe4ff";
    rect(x, y, w, h, "rgba(5,9,14,0.94)");
    rect(x, y, w, 2, e);
    ctx.globalAlpha = 0.45;
    rect(x, y + h - 2, w, 2, e);
    rect(x, y, 2, h, e);
    rect(x + w - 2, y, 2, h, e);
    ctx.globalAlpha = 1;
  }

  function blink(rate) {
    return Math.floor(globalTime * (rate || 2)) % 2 === 0;
  }

  function drawTitle() {
    const t = THEME[MISSIONS[0].theme];
    const img = art[MISSIONS[0].theme];
    if (img) {
      ctx.drawImage(img, 0, 0, W, H + 2);
      ctx.fillStyle = "rgba(4,8,13,0.5)";
      ctx.fillRect(0, 0, W, H);
    } else {
      rect(0, 0, W, H, t.sky);
      for (let i = 0; i < 30; i++) {
        const x = (i * 67) % W;
        const y = 6 + ((i * 41) % 90);
        rect(x, y, i % 6 === 0 ? 2 : 1, i % 6 === 0 ? 2 : 1, i % 4 === 0 ? "#5fe4ff" : "#6f8398");
      }
    }

    /* the road, under the logo */
    for (let x = 0; x < W; x += 20) {
      rect(x, 150 + ((x / 20) % 2) * 2, 16, 30, "#0b1219");
      rect(x, 150, 16, 2, "#24384a");
    }

    /* the soldier stands on it */
    const px0 = 34;
    const py0 = 134;
    rect(px0 + 3, py0 + 4, 6, 5, "#f2c08a");
    rect(px0 + 3, py0 + 3, 6, 2, "#ff3d52");
    rect(px0 + 9, py0 + 4, 2, 2, "#ff3d52");
    rect(px0 + 3, py0 + 9, 7, 6, "#e6f1f7");
    rect(px0 + 4, py0 + 9, 1, 6, "#3f7a4a");
    rect(px0 + 10, py0 + 10, 12, 2, "#a8b6c6");
    rect(px0 + 3, py0 + 15, 3, 5, "#2f5fa8");
    rect(px0 + 7, py0 + 15, 3, 5, "#2f5fa8");

    /* and two of theirs waiting at the far end of it */
    const gx = 250;
    const gy = 136;
    rect(gx + 2, gy + 3, 7, 4, "#6b7f5a");
    rect(gx + 2, gy + 2, 7, 2, "#43503a");
    rect(gx + 4, gy + 4, 1, 1, "#ff3d52");
    rect(gx + 7, gy + 4, 1, 1, "#ff3d52");
    rect(gx + 2, gy + 8, 8, 7, "#2f4230");
    rect(gx + 2, gy + 9, 2, 4, "#7f9464");
    rect(gx + 10, gy + 9, 9, 2, "#8d9aa8");
    rect(gx + 2, gy + 15, 3, 5, "#1e2a1e");
    rect(gx + 7, gy + 15, 3, 5, "#1e2a1e");
    rect(gx + 22, gy + 6, 9, 8, "#4a4258");
    rect(gx + 24, gy + 8, 5, 3, "#ff3d52");
    rect(gx + 25, gy + 14, 3, 6, "#2b2636");

    text("COUNTER", W / 2 + 2, 28, "#8d1b2c", "center", 30);
    text("COUNTER", W / 2, 26, "#ffffff", "center", 30);
    text("THE LAST ROAD", W / 2, 58, "#5fe4ff", "center", 9);

    text("FOUR FRONTS · A BOSS AT EVERY END", W / 2, 74, "#9fb6c8", "center", 6);
    text("HI " + String(hiScore).padStart(7, "0"), W / 2, 86, "#ffcf5c", "center", 7);

    if (blink(1.8)) {
      text("PRESS FIRE  ·  TAP TO START", W / 2, 108, "#ffe072", "center", 9);
    }
    text("SPACE JUMP · F FIRE · W AIM UP · S PRONE · P PAUSE", W / 2, 122, "#7f93a6", "center", 5.5);
  }

  function drawPause() {
    ctx.fillStyle = "rgba(3,6,10,0.74)";
    ctx.fillRect(0, 0, W, H);
    panel(56, 56, 208, 66, "#5fe4ff");
    shadowText("PAUSED", 160, 66, "#ffffff", "center", 14);
    text("P OR TAP TO RESUME", 160, 88, "#8ff6ff", "center", 6);
    text("M FOR SOUND", 160, 100, "#7f95a8", "center", 6);
  }

  function drawClear() {
    const tally = clearTally || { score: 0, kills: 0, time: 0, bonus: 0, last: false };
    ctx.fillStyle = "rgba(3,8,10,0.78)";
    ctx.fillRect(0, 0, W, H);
    panel(38, 36, 244, 106, tally.last ? "#ffcf5c" : "#79ffb0");
    shadowText(tally.last ? "THE ROAD ENDS" : "MISSION CLEAR", 160, 44, tally.last ? "#ffcf5c" : "#79ffb0", "center", 13);
    text(level ? level.name : "", 160, 62, "#dfeaf6", "center", 7);

    const rows = [
      ["SCORE", String(tally.score).padStart(7, "0")],
      ["KILLS", String(tally.kills)],
      ["TIME", tally.time + "s"],
      ["TIME BONUS", "+" + tally.bonus]
    ];
    rows.forEach((r, i) => {
      text(r[0], 62, 76 + i * 10, "#93a9bd", "left", 6);
      text(r[1], 258, 76 + i * 10, "#ffffff", "right", 7);
    });

    if (blink(1.8)) {
      text(tally.last ? "PRESS FIRE FOR THE FINAL WORD" : "PRESS FIRE FOR MISSION " + (mission + 2),
        160, 126, "#ffe072", "center", 6.5);
    }
  }

  function drawOver() {
    ctx.fillStyle = "rgba(10,3,6,0.82)";
    ctx.fillRect(0, 0, W, H);
    panel(52, 48, 216, 84, "#ff5b6e");
    shadowText("GAME OVER", 160, 58, "#ff5b6e", "center", 16);
    text("SCORE " + String(player ? player.score : 0).padStart(7, "0"), 160, 82, "#ffffff", "center", 8);
    text("HI " + String(hiScore).padStart(7, "0"), 160, 96, "#ffcf5c", "center", 7);
    if (blink(1.8)) text("PRESS FIRE TO RUN IT AGAIN", 160, 112, "#ffe072", "center", 7);
  }

  function drawWin() {
    ctx.fillStyle = "rgba(3,8,10,0.84)";
    ctx.fillRect(0, 0, W, H);
    panel(30, 34, 260, 112, "#ffcf5c");
    shadowText("VICTORY", 160, 42, "#ffcf5c", "center", 20);
    text("THE LAST ROAD IS CLEARED", 160, 70, "#5fe4ff", "center", 7);
    text("FINAL SCORE " + String(player ? player.score : 0).padStart(7, "0"), 160, 84, "#ffffff", "center", 8);
    text("HI " + String(hiScore).padStart(7, "0"), 160, 96, "#ffcf5c", "center", 7);
    text(player ? "LIVES LEFT " + player.lives : "", 160, 108, "#93a9bd", "center", 6);
    if (blink(1.8)) text("PRESS FIRE FOR THE TITLE", 160, 124, "#ffe072", "center", 6.5);
  }

  let hudOff = false;    /* the cover art wants a clean frame; nobody else sets this */

  function render() {
    ctx.imageSmoothingEnabled = false;

    if (state === "title") {
      drawTitle();
      return;
    }
    if (!level || !player) {
      drawTitle();
      return;
    }

    const sx = shake > 0.3 ? rnd(-shake, shake) : 0;
    const sy = shake > 0.3 ? rnd(-shake, shake) : 0;

    ctx.save();
    ctx.translate(Math.round(sx), Math.round(sy));
    drawBackdrop(level.theme);
    drawHazard();
    drawPlatforms();
    drawGate();
    drawPickups();
    for (const e of level.enemies) drawEnemy(e);
    drawBoss();
    drawBullets();
    drawPlayer();
    drawParticles();
    ctx.restore();

    if (!hudOff) drawHUD();

    if (state === "pause") drawPause();
    else if (state === "clear") drawClear();
    else if (state === "over") drawOver();
    else if (state === "win") drawWin();
  }

  /* ================= the loop ================= */
  let lastTime = 0;
  let acc = 0;

  function frame(now) {
    if (!lastTime) lastTime = now;
    let dt = (now - lastTime) / 1000;
    lastTime = now;
    if (dt > 0.1) dt = 0.1;
    acc += dt;

    let stepped = false;
    while (acc >= STEP) {
      update(STEP);
      acc -= STEP;
      stepped = true;
    }
    if (stepped) pressed.clear();

    render();
    requestAnimationFrame(frame);
  }

  /* ================= the chrome ================= */
  const btnPause = document.getElementById("btnPause");
  const btnSound = document.getElementById("btnSound");

  if (btnPause) {
    btnPause.addEventListener("click", () => {
      if (state === "play") { state = "pause"; inputLock = 0.25; sound.stopMusic(); }
      else if (state === "pause") { state = "play"; inputLock = 0.2; if (level) sound.playMusic(level.theme); }
      else if (state === "title") { pressed.add("Enter"); }
      else { pressed.add("Enter"); }
    });
  }
  if (btnSound) btnSound.addEventListener("click", () => { sound.ensure(); toggleSound(); });

  const hiTag = document.getElementById("hiTag");
  if (hiTag) hiTag.textContent = "HI " + String(hiScore).padStart(7, "0");

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "play") { state = "pause"; sound.stopMusic(); }
  });

  /* ================= the handle the house tests hold =================
     Small, honest hooks: a test can start a mission, step the world, and
     read what happened without touching the private state. */
  window.KDL_COUNTER = {
    build: BUILD,
    missions: MISSION_TOTAL,
    missionNames: MISSIONS.map((m) => m.name),
    bossNames: MISSIONS.map((m) => m.boss.name),
    start(index) { startRun(index || 0); return state; },
    step(n) {
      const count = n === undefined ? 1 : n;
      for (let i = 0; i < count; i++) {
        update(STEP);
        pressed.clear();      /* exactly what the frame loop does after a step */
      }
      return state;
    },
    render,
    hideHud(v) { hudOff = !!v; },
    get state() { return state; },
    get mission() { return mission; },
    get score() { return player ? player.score : 0; },
    get hi() { return hiScore; },
    get lives() { return player ? player.lives : 0; },
    get hp() { return player ? player.hp : 0; },
    get weapon() { return player ? player.weapon : ""; },
    get bossHp() { return level && level.boss ? level.boss.hp : 0; },
    get bossActive() { return !!(level && level.bossActive); },
    get position() { return player ? { x: player.x, y: player.y } : null; },
    info() {
      if (!level || !player) return null;
      return {
        mission, name: level.name, theme: level.theme, width: level.width,
        bossStart: level.bossStart, bossActive: level.bossActive,
        bossHp: level.boss.hp, bossMax: level.boss.maxHp, bossAlive: level.boss.alive,
        bossX: level.boss.x, bossW: level.boss.w, bossY: level.boss.y,
        enemiesAlive: level.enemies.filter((e) => e.alive).length,
        platforms: level.platforms.length,
        pickups: level.pickups.filter((p) => !p.taken).length,
        bullets: bullets.length,
        score: player.score, hp: player.hp, lives: player.lives,
        weapon: player.weapon, x: player.x, y: player.y, dead: player.dead,
        art: !!art[level.theme]
      };
    },
    map() {
      if (!level) return null;
      return {
        platforms: level.platforms.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, floor: !!p.floor })),
        enemies: level.enemies.map((e) => ({ type: e.type, x: e.x, y: e.y, w: e.w, h: e.h })),
        pickups: level.pickups.map((p) => ({ kind: p.kind, x: p.x, y: p.y })),
        checkpoints: level.checkpoints.slice(),
        bossStart: level.bossStart,
        width: level.width
      };
    },
    press(code) { keys.add(code); pressed.add(code); return true; },
    release(code) { keys.delete(code); return true; },
    clearKeys() { keys.clear(); pressed.clear(); return true; },
    hurt(n) { return hurtPlayer(n === undefined ? 1 : n, (player ? player.x : 0) + 60); },
    kill() { if (player) { player.hp = 0; killPlayer(); } return state; },
    toBoss() { if (level && player) { player.x = level.bossStart + 130; return true; } return false; },
    hitBoss(n) { if (level && level.boss.alive) hurtBoss(n === undefined ? 1 : n); return level ? level.boss.hp : 0; },
    pause() { if (state === "play") { state = "pause"; sound.stopMusic(); } return state; },
    resume() { if (state === "pause") { state = "play"; } return state; },
    setWeapon(kind) { if (player && WEAPONS[kind]) player.weapon = kind; return player ? player.weapon : ""; },
    warp(x, y) {
      if (!player) return false;
      player.x = x;
      player.y = y === undefined ? GROUND - player.h : y;
      player.vx = 0;
      player.vy = 0;
      return { x: player.x, y: player.y };
    },
    setMuted(v) { return sound.setMuted(v); }
  };

  render();
  requestAnimationFrame(frame);
})();
