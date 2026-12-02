"use strict";
/* =====================================================================
   COUNTER — the last road
   A four mission run and gun. Everything is drawn from code on a 320x180
   canvas except the four painted backdrops, which ride inside this file as
   data URIs so the game looks the same offline, in a blob, or from main.
   ===================================================================== */
(function () {
  const BUILD = "c1";
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d", { alpha: false });
  const W = canvas.width;
  const H = canvas.height;
  const STEP = 1 / 60;
  const GROUND = 158;          /* the top of the floor in every mission */
  const MISSION_TOTAL = 4;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mod = (v, d) => ((v % d) + d) % d;
  const approach = (v, t, a) => (v < t ? Math.min(v + a, t) : v > t ? Math.max(v - a, t) : t);
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

  /* ================= input ================= */
  const keys = new Set();
  const pressed = new Set();

  function take(...codes) {
    for (const c of codes) {
      if (pressed.has(c)) { pressed.delete(c); return true; }
    }
    return false;
  }

  const BLOCK = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "KeyP", "KeyZ"]);
  window.addEventListener("keydown", (e) => {
    if (BLOCK.has(e.code)) e.preventDefault();
    sound.ensure();
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
    if (e.code === "KeyM") toggleSound();
    if (state === "title" && (e.code === "Enter" || e.code === "Space")) { e.preventDefault(); }
  }, { passive: false });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => { keys.clear(); pressed.clear(); });

  document.querySelectorAll("#pad .k").forEach((btn) => {
    const code = btn.dataset.code;
    const down = (ev) => {
      ev.preventDefault();
      sound.ensure();
      if (!keys.has(code)) pressed.add(code);
      keys.add(code);
      btn.classList.add("on");
      try { btn.setPointerCapture(ev.pointerId); } catch (_) {}
    };
    const up = (ev) => {
      ev.preventDefault();
      keys.delete(code);
      btn.classList.remove("on");
    };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("pointerleave", up);
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
  });

  let touchFire = false;
  canvas.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    sound.ensure();
    try { canvas.focus(); } catch (_) {}
    if (state === "play") {
      keys.add("KeyX");
      touchFire = true;
    } else if (state === "title" || state === "clear" || state === "over" || state === "win") {
      pressed.add("Enter");
    }
  });
  const dropTouchFire = () => { if (touchFire) { keys.delete("KeyX"); touchFire = false; } };
  canvas.addEventListener("pointerup", dropTouchFire);
  canvas.addEventListener("pointercancel", dropTouchFire);
  canvas.addEventListener("pointerleave", dropTouchFire);

  /* ================= sound ================= */
  const sound = (function () {
    let ac = null;
    let muted = false;
    let clock = null;
    let nextAt = 0;
    let index = 0;
    let tune = null;
    let tuneTheme = "";

    function ensure() {
      if (ac) {
        if (ac.state === "suspended") { try { ac.resume(); } catch (_) {} }
        return ac;
      }
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { ac = new C(); } catch (_) { ac = null; }
      return ac;
    }

    function beepAt(f1, f2, dur, type, vol, at) {
      if (!ac || muted) return;
      try {
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = type || "square";
        o.frequency.setValueAtTime(Math.max(20, f1), at);
        if (f2 && f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), at + dur);
        g.gain.setValueAtTime(Math.max(0.0001, vol), at);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        o.connect(g); g.connect(ac.destination);
        o.start(at); o.stop(at + dur + 0.03);
      } catch (_) {}
    }

    function beep(f1, f2, dur, type, vol, delay) {
      if (!ac) return;
      beepAt(f1, f2, dur, type, vol, ac.currentTime + (delay || 0));
    }

    function hissAt(dur, vol, at, cutoff) {
      if (!ac || muted) return;
      try {
        const len = Math.max(1, Math.floor(ac.sampleRate * dur));
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = ac.createBufferSource();
        const filt = ac.createBiquadFilter();
        const g = ac.createGain();
        src.buffer = buf;
        filt.type = "lowpass";
        filt.frequency.setValueAtTime(cutoff || 1800, at);
        g.gain.setValueAtTime(Math.max(0.0001, vol), at);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        src.connect(filt); filt.connect(g); g.connect(ac.destination);
        src.start(at);
      } catch (_) {}
    }

    function hiss(dur, vol, delay, cutoff) {
      if (!ac) return;
      hissAt(dur, vol, ac.currentTime + (delay || 0), cutoff);
    }

    function sfx(name) {
      if (!ac || muted) return;
      switch (name) {
        case "shoot": beep(720, 210, 0.05, "square", 0.028); break;
        case "spread": beep(520, 160, 0.07, "sawtooth", 0.03); hiss(0.05, 0.02); break;
        case "laser": beep(1200, 320, 0.09, "sawtooth", 0.03); break;
        case "enemyShoot": beep(200, 80, 0.07, "sawtooth", 0.014); break;
        case "jump": beep(180, 380, 0.09, "square", 0.03); break;
        case "land": hiss(0.05, 0.02, 0, 900); break;
        case "tick": beep(880, 420, 0.03, "square", 0.012); break;
        case "hurt":
          beep(260, 70, 0.16, "square", 0.05); hiss(0.09, 0.03);
          break;
        case "death":
          beep(320, 40, 0.5, "sawtooth", 0.06); hiss(0.3, 0.05);
          break;
        case "explosion":
          beep(110, 32, 0.2, "sawtooth", 0.045); hiss(0.22, 0.055);
          break;
        case "bigBoom":
          beep(80, 24, 0.5, "sawtooth", 0.08); hiss(0.5, 0.09);
          beep(140, 30, 0.3, "square", 0.04, 0.16);
          break;
        case "pickup":
          beep(420, 780, 0.1, "square", 0.035);
          beep(700, 1100, 0.09, "square", 0.022, 0.08);
          break;
        case "checkpoint":
          beep(300, 600, 0.1, "square", 0.03);
          beep(600, 900, 0.12, "square", 0.026, 0.1);
          break;
        case "alarm":
          beep(220, 110, 0.18, "sawtooth", 0.045);
          beep(260, 130, 0.18, "sawtooth", 0.045, 0.24);
          beep(300, 150, 0.2, "sawtooth", 0.045, 0.48);
          break;
        case "clear":
          [523, 659, 784, 1046].forEach((f, i) => beep(f, f, 0.16, "square", 0.04, i * 0.12));
          break;
        case "over":
          [392, 330, 262, 196].forEach((f, i) => beep(f, f * 0.94, 0.24, "triangle", 0.05, i * 0.16));
          break;
        case "win":
          [523, 659, 784, 1046, 1318].forEach((f, i) => beep(f, f, 0.22, "square", 0.045, i * 0.15));
          break;
        default: break;
      }
    }

    /* --- the runner's tune: a small chip loop, one per front --- */
    const TUNES = {
      shore: {
        bpm: 136,
        bass: [33, 33, -1, 33, 36, 36, -1, 36, 38, 38, -1, 38, 31, 31, -1, 31],
        lead: [69, 72, 76, 72, 69, 72, 76, 79, 69, 72, 76, 72, 67, 71, 74, 71],
        hat: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1]
      },
      foundry: {
        bpm: 124,
        bass: [28, 28, -1, 28, 31, 31, -1, 31, 33, 33, -1, 33, 26, 26, -1, 26],
        lead: [64, 67, 71, 74, 64, 67, 71, 76, 64, 67, 71, 74, 62, 65, 69, 72],
        hat: [1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1]
      },
      ruins: {
        bpm: 144,
        bass: [31, 31, 31, -1, 34, 34, 34, -1, 36, 36, 36, -1, 29, 29, 29, -1],
        lead: [67, 71, 74, 79, 67, 71, 74, 81, 67, 71, 74, 79, 65, 69, 72, 77],
        hat: [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1]
      },
      citadel: {
        bpm: 152,
        bass: [29, 29, -1, 29, 29, -1, 29, 29, 31, 31, -1, 31, 27, 27, -1, 27],
        lead: [65, 68, 72, 75, 65, 68, 72, 77, 65, 68, 72, 75, 63, 66, 70, 74],
        hat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
      }
    };

    function tick() {
      if (!ac || muted || !tune) return;
      const spb = 60 / tune.bpm / 4;
      if (nextAt < ac.currentTime) nextAt = ac.currentTime + 0.02;
      while (nextAt < ac.currentTime + 0.2) {
        const s = index % 16;
        const b = tune.bass[s];
        if (b >= 0) beepAt(midi(b), midi(b), spb * 1.7, "triangle", 0.075, nextAt);
        if (s % 2 === 0) {
          const l = tune.lead[(index >> 1) % 16];
          if (l >= 0) beepAt(midi(l), midi(l), spb * 1.25, "square", 0.03, nextAt);
        }
        if (tune.hat[s]) hissAt(spb * 0.5, 0.014, nextAt, 5200);
        nextAt += spb;
        index++;
      }
    }

    function playMusic(theme) {
      if (!ac) return;
      if (tune && tuneTheme === theme && clock) return;   /* already running this front */
      stopMusic();
      tuneTheme = theme;
      tune = TUNES[theme] || TUNES.shore;
      index = 0;
      nextAt = ac.currentTime + 0.08;
      clock = setInterval(tick, 45);
    }

    function stopMusic() {
      if (clock) { clearInterval(clock); clock = null; }
      tune = null;
      tuneTheme = "";
    }

    function setMuted(v) {
      muted = !!v;
      if (muted) stopMusic();
      return muted;
    }

    return {
      ensure, sfx, playMusic, stopMusic, setMuted,
      get muted() { return muted; },
      get ready() { return !!ac; }
    };
  })();

  function toggleSound() {
    const nowMuted = sound.setMuted(!sound.muted);
    const btn = document.getElementById("btnSound");
    if (btn) {
      btn.textContent = nowMuted ? "♪ OFF" : "♪ ON";
      btn.classList.toggle("on", !nowMuted);
    }
    if (!nowMuted && state === "play" && level) sound.playMusic(level.theme);
    return nowMuted;
  }

  /* ================= painted backdrops =================
     Four plates, one per front. They ride in the file so a phone with no
     signal still sees them; if one fails to decode the game falls back to
     the drawn sky it always had. */
  const ART = {
    shore: "",
    foundry: "",
    ruins: "",
    citadel: ""
  };
  const art = { shore: null, foundry: null, ruins: null, citadel: null };
  let artLoaded = 0;

  (function loadArt() {
    Object.keys(ART).forEach((key) => {
      const src = ART[key];
      if (!src) return;
      const img = new Image();
      img.onload = () => { art[key] = img; artLoaded++; };
      img.onerror = () => { artLoaded++; };
      img.src = src;
    });
  })();
