#!/usr/bin/env node
/**
 * ARMSTRONG v2 — Zero-Dependency Comic-Ink Multi-Frame Sprite Sheet & Projectile Renderer.
 * Generates:
 *  - 28 Animated Tower 4-frame Sprite Sheets (512x128: idle0, idle1, aim/charge, shoot/recoil) + 128x128 icons
 *  - 18 Rendered Projectile PNGs (64x64, oriented +X for ballistic rotation) + 3 4-frame Impact Sheets
 *  - 4 Playable Hero 8-frame Sprite Sheets (2 Walking: Lord Armstrong, Lady Astra; 2 Flying: Ignis Dragon, Seraphina Valkyrie)
 *  - 9 Friendly Troop/Summon 8-frame Sprite Sheets (incl. Walking Paladin/Barbarian/Assassin/Skeleton/Elemental & Flying Owl Rider!)
 *  - 13 Monster & Boss 8-frame Sprite Sheets (8 Walking/Galloping/Scuttling + 5 Wing-Flapping Flyers!)
 *  - Kingdom Rush Radial UI Icons & Badges
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// --- PNG32 Encoder ---
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const t = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function encodePNG(w, h, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const stride = w * 4 + 1;
  const raw = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    raw[y * stride] = 0;
    rgba.copy(raw, y * stride + 1, y * w * 4, (y + 1) * w * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

function hex(str, alpha = 1) {
  let s = str.replace('#', '');
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  return [
    parseInt(s.slice(0, 2), 16),
    parseInt(s.slice(2, 4), 16),
    parseInt(s.slice(4, 6), 16),
    Math.round(alpha * 255)
  ];
}

function lerpColor(c1, c2, t) {
  const u = t < 0 ? 0 : t > 1 ? 1 : t;
  return [
    (c1[0] + (c2[0] - c1[0]) * u) | 0,
    (c1[1] + (c2[1] - c1[1]) * u) | 0,
    (c1[2] + (c2[2] - c1[2]) * u) | 0,
    (c1[3] + (c2[3] - c1[3]) * u) | 0
  ];
}

const INK = hex('#151922', 1);
const vgrad = (t, b, a = 1) => ({ type: 'vgrad', top: hex(t, a), bot: hex(b, a) });
const hgrad = (l, r, a = 1) => ({ type: 'hgrad', left: hex(l, a), right: hex(r, a) });
const rgrad = (cx, cy, r, i, o, ai = 1, ao = 1) => ({ type: 'rgrad', cx, cy, r, inner: hex(i, ai), outer: hex(o, ao) });

class Surface {
  constructor(w, h, ss = 2) {
    this.w = w; this.h = h; this.ss = ss;
    this.sw = w * ss; this.sh = h * ss;
    this.buf = new Uint8Array(this.sw * this.sh * 4);
  }

  blendPixel(sx, sy, r, g, b, a) {
    if (sx < 0 || sy < 0 || sx >= this.sw || sy >= this.sh || a <= 0) return;
    const idx = (sy * this.sw + sx) * 4;
    if (a >= 255) {
      this.buf[idx] = r; this.buf[idx + 1] = g; this.buf[idx + 2] = b; this.buf[idx + 3] = 255;
      return;
    }
    const sa = a / 255, da = this.buf[idx + 3] / 255;
    const outA = sa + da * (1 - sa);
    if (outA <= 0.0001) return;
    this.buf[idx] = ((r * sa + this.buf[idx] * da * (1 - sa)) / outA) | 0;
    this.buf[idx + 1] = ((g * sa + this.buf[idx + 1] * da * (1 - sa)) / outA) | 0;
    this.buf[idx + 2] = ((b * sa + this.buf[idx + 2] * da * (1 - sa)) / outA) | 0;
    this.buf[idx + 3] = Math.min(255, Math.round(outA * 255));
  }

  evalFill(fill, x, y, bx0, by0, bx1, by1) {
    if (Array.isArray(fill)) return fill;
    if (fill.type === 'vgrad') return lerpColor(fill.top, fill.bot, (y - by0) / Math.max(1, by1 - by0));
    if (fill.type === 'hgrad') return lerpColor(fill.left, fill.right, (x - bx0) / Math.max(1, bx1 - bx0));
    if (fill.type === 'rgrad') return lerpColor(fill.inner, fill.outer, Math.hypot(x - fill.cx, y - fill.cy) / Math.max(1, fill.r));
    return fill;
  }

  ellipse(cx, cy, rx, ry, fill, stroke = null, strokeW = 2.4) {
    const ss = this.ss, pad = stroke ? strokeW + 2 : 1;
    const x0 = Math.max(0, Math.floor((cx - rx - pad) * ss));
    const x1 = Math.min(this.sw - 1, Math.ceil((cx + rx + pad) * ss));
    const y0 = Math.max(0, Math.floor((cy - ry - pad) * ss));
    const y1 = Math.min(this.sh - 1, Math.ceil((cy + ry + pad) * ss));
    const irx = rx + (stroke ? strokeW * 0.5 : 0), iry = ry + (stroke ? strokeW * 0.5 : 0);
    const orx = Math.max(0.1, rx - (stroke ? strokeW * 0.5 : 0)), ory = Math.max(0.1, ry - (stroke ? strokeW * 0.5 : 0));
    for (let sy = y0; sy <= y1; sy++) {
      const y = (sy + 0.5) / ss, dy = y - cy;
      for (let sx = x0; sx <= x1; sx++) {
        const x = (sx + 0.5) / ss, dx = x - cx;
        if ((dx * dx) / (irx * irx) + (dy * dy) / (iry * iry) <= 1) {
          if (stroke) {
            const dIn = (dx * dx) / (orx * orx) + (dy * dy) / (ory * ory);
            if (dIn <= 1 && fill) {
              const c = this.evalFill(fill, x, y, cx - rx, cy - ry, cx + rx, cy + ry);
              this.blendPixel(sx, sy, c[0], c[1], c[2], c[3]);
            } else if (dIn > 1) this.blendPixel(sx, sy, stroke[0], stroke[1], stroke[2], stroke[3]);
          } else if (fill) {
            const c = this.evalFill(fill, x, y, cx - rx, cy - ry, cx + rx, cy + ry);
            this.blendPixel(sx, sy, c[0], c[1], c[2], c[3]);
          }
        }
      }
    }
  }

  circle(cx, cy, r, fill, stroke = INK, strokeW = 2.4) { this.ellipse(cx, cy, r, r, fill, stroke, strokeW); }

  rrect(x, y, w, h, rad, fill, stroke = INK, strokeW = 2.4) {
    const ss = this.ss, r = Math.min(rad, w * 0.5, h * 0.5), pad = stroke ? strokeW + 2 : 1;
    const x0 = Math.max(0, Math.floor((x - pad) * ss)), x1 = Math.min(this.sw - 1, Math.ceil((x + w + pad) * ss));
    const y0 = Math.max(0, Math.floor((y - pad) * ss)), y1 = Math.min(this.sh - 1, Math.ceil((y + h + pad) * ss));
    const cx0 = x + r, cx1 = x + w - r, cy0 = y + r, cy1 = y + h - r, hw = stroke ? strokeW * 0.5 : 0;
    for (let sy = y0; sy <= y1; sy++) {
      const py = (sy + 0.5) / ss;
      for (let sx = x0; sx <= x1; sx++) {
        const px = (sx + 0.5) / ss;
        const qx = px < cx0 ? cx0 - px : (px > cx1 ? px - cx1 : 0);
        const qy = py < cy0 ? cy0 - py : (py > cy1 ? py - cy1 : 0);
        const d = Math.hypot(qx, qy) - r;
        if (d <= hw) {
          if (stroke && d >= -hw) this.blendPixel(sx, sy, stroke[0], stroke[1], stroke[2], stroke[3]);
          else if (fill && d < (stroke ? -hw : 0.001)) {
            const c = this.evalFill(fill, px, py, x, y, x + w, y + h);
            this.blendPixel(sx, sy, c[0], c[1], c[2], c[3]);
          }
        }
      }
    }
  }

  capsule(ax, ay, bx, by, radius, fill, stroke = null, strokeW = 2.2) {
    const ss = this.ss, hw = stroke ? strokeW * 0.5 : 0, tot = radius + hw + 1;
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - tot) * ss)), x1 = Math.min(this.sw - 1, Math.ceil((Math.max(ax, bx) + tot) * ss));
    const y0 = Math.max(0, Math.floor((Math.min(ay, by) - tot) * ss)), y1 = Math.min(this.sh - 1, Math.ceil((Math.max(ay, by) + tot) * ss));
    const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
    for (let sy = y0; sy <= y1; sy++) {
      const py = (sy + 0.5) / ss;
      for (let sx = x0; sx <= x1; sx++) {
        const px = (sx + 0.5) / ss;
        let t = l2 > 0.0001 ? ((px - ax) * vx + (py - ay) * vy) / l2 : 0;
        if (t < 0) t = 0; else if (t > 1) t = 1;
        const d = Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
        if (d <= radius + hw) {
          if (stroke && d >= radius - hw) this.blendPixel(sx, sy, stroke[0], stroke[1], stroke[2], stroke[3]);
          else if (fill && d < (stroke ? radius - hw : radius)) {
            const c = this.evalFill(fill, px, py, Math.min(ax, bx) - radius, Math.min(ay, by) - radius, Math.max(ax, bx) + radius, Math.max(ay, by) + radius);
            this.blendPixel(sx, sy, c[0], c[1], c[2], c[3]);
          }
        }
      }
    }
  }

  poly(pts, fill, stroke = INK, strokeW = 2.4) {
    const ss = this.ss;
    let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
    for (const [x, y] of pts) {
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
      if (y < by0) by0 = y; if (y > by1) by1 = y;
    }
    const y0 = Math.max(0, Math.floor((by0 - 1) * ss)), y1 = Math.min(this.sh - 1, Math.ceil((by1 + 1) * ss));
    if (fill) {
      for (let sy = y0; sy <= y1; sy++) {
        const py = (sy + 0.5) / ss, xs = [];
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i], [xj, yj] = pts[j];
          if ((yi > py) !== (yj > py)) xs.push(xi + ((py - yi) * (xj - xi)) / (yj - yi));
        }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const sx0 = Math.max(0, Math.floor(xs[k] * ss)), sx1 = Math.min(this.sw - 1, Math.ceil(xs[k + 1] * ss));
          for (let sx = sx0; sx <= sx1; sx++) {
            const px = (sx + 0.5) / ss;
            if (px >= xs[k] && px <= xs[k + 1]) {
              const c = this.evalFill(fill, px, py, bx0, by0, bx1, by1);
              this.blendPixel(sx, sy, c[0], c[1], c[2], c[3]);
            }
          }
        }
      }
    }
    if (stroke && strokeW > 0) {
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        this.capsule(ax, ay, bx, by, strokeW * 0.5, stroke, null, 0);
      }
    }
  }

  downsample() {
    const out = Buffer.alloc(this.w * this.h * 4), ss = this.ss, inv = 1 / (ss * ss);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        let r = 0, g = 0, b = 0, a = 0;
        for (let dy = 0; dy < ss; dy++) {
          const row = ((y * ss + dy) * this.sw + x * ss) * 4;
          for (let dx = 0; dx < ss; dx++) {
            const idx = row + dx * 4, pa = this.buf[idx + 3];
            r += this.buf[idx] * pa; g += this.buf[idx + 1] * pa; b += this.buf[idx + 2] * pa; a += pa;
          }
        }
        const o = (y * this.w + x) * 4;
        if (a > 0) {
          out[o] = Math.min(255, Math.round(r / a));
          out[o + 1] = Math.min(255, Math.round(g / a));
          out[o + 2] = Math.min(255, Math.round(b / a));
          out[o + 3] = Math.min(255, Math.round(a * inv));
        }
      }
    }
    return out;
  }

  save(outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    const rgba = this.downsample();
    const png = encodePNG(this.w, this.h, rgba);
    fs.writeFileSync(outPath, png);
    return { width: this.w, height: this.h, bytes: png.length, rgba };
  }
}

// =========================================================================
// 1. RENDERED PROJECTILE SPRITES (64x64 RGBA, oriented pointing +X right!)
// =========================================================================
const PROJECTILES = {
  arrow(s) {
    // Fletched broadhead arrow pointing +X
    s.poly([[8, 25], [18, 30], [14, 32], [18, 34], [8, 39], [11, 32]], hex('#f8fafc'), INK, 1.6);
    s.capsule(12, 32, 48, 32, 2.2, vgrad('#d99b52', '#7c4a1e'), INK, 1.5);
    s.poly([[45, 25], [60, 32], [45, 39], [48, 32]], vgrad('#f1f5f9', '#64748b'), INK, 1.8);
  },
  poison_arrow(s) {
    s.circle(48, 32, 12, rgrad(48, 32, 12, '#a3e635', '#22c55e', 0.45, 0), null, 0);
    s.poly([[8, 25], [18, 30], [14, 32], [18, 34], [8, 39], [11, 32]], hex('#4ade80'), INK, 1.6);
    s.capsule(12, 32, 47, 32, 2.3, hex('#3f6212'), INK, 1.5);
    s.poly([[44, 24], [60, 32], [44, 40], [47, 32]], vgrad('#ecfccb', '#4d7c0f'), INK, 1.8);
    s.circle(38, 38, 2.6, hex('#84cc16'), INK, 1.0);
  },
  crossbow_bolt(s) {
    s.poly([[12, 26], [22, 31], [22, 33], [12, 38]], hex('#f59e0b'), INK, 1.5);
    s.capsule(16, 32, 46, 32, 2.8, hex('#78350f'), INK, 1.6);
    s.poly([[43, 24], [60, 32], [43, 40]], vgrad('#e2e8f0', '#475569'), INK, 1.9);
  },
  sniper_bullet(s) {
    // Supersonic brass rifle slug + shockwave cone
    s.poly([[6, 22], [38, 28], [38, 36], [6, 42]], hgrad('#fde047', '#f97316', 0.55), null, 0);
    s.rrect(28, 27, 18, 10, 3, vgrad('#fef08a', '#b45309'), INK, 1.8);
    s.poly([[44, 27], [60, 32], [44, 37]], vgrad('#ffffff', '#eab308'), INK, 1.8);
  },
  starlight_arrow(s) {
    s.circle(36, 32, 18, rgrad(36, 32, 18, '#a5f3fc', '#0284c7', 0.45, 0), null, 0);
    s.poly([[6, 25], [18, 31], [18, 33], [6, 39]], hex('#67e8f9'), INK, 1.4);
    s.capsule(12, 32, 48, 32, 2.4, hex('#e0f2fe'), INK, 1.4);
    s.poly([[43, 23], [61, 32], [43, 41], [47, 32]], rgrad(50, 32, 10, '#ffffff', '#06b6d4'), INK, 1.7);
  },
  dark_arrow(s) {
    s.poly([[10, 26], [19, 31], [19, 33], [10, 38]], hex('#a855f7'), INK, 1.4);
    s.capsule(14, 32, 47, 32, 2.1, hex('#1e1b4b'), INK, 1.4);
    s.poly([[44, 25], [59, 32], [44, 39]], hex('#f43f5e'), INK, 1.6);
  },
  throwing_axe(s) {
    s.capsule(18, 46, 46, 18, 3.2, hex('#92400e'), INK, 1.8);
    s.poly([[32, 12], [52, 14], [50, 34], [38, 26]], vgrad('#f8fafc', '#64748b'), INK, 2.0);
    s.poly([[26, 32], [14, 20], [28, 14], [34, 24]], vgrad('#f8fafc', '#64748b'), INK, 2.0);
  },
  lightning_spear(s) {
    s.capsule(6, 32, 46, 32, 3.0, hex('#fef08a'), INK, 1.6);
    s.poly([[40, 21], [62, 32], [40, 43], [45, 32]], vgrad('#ffffff', '#38bdf8'), INK, 1.9);
    s.capsule(16, 24, 30, 38, 1.8, hex('#7dd3fc'), null, 0);
  },
  mage_bolt(s) {
    s.poly([[6, 24], [40, 20], [40, 44], [6, 40]], hgrad('#6366f1', '#38bdf8', 0.45), null, 0);
    s.circle(42, 32, 13, rgrad(42, 32, 13, '#ffffff', '#6366f1'), INK, 2.0);
    s.circle(44, 30, 5, hex('#ffffff'), null, 0);
  },
  arcane_orb(s) {
    s.poly([[6, 22], [42, 18], [42, 46], [6, 42]], hgrad('#a855f7', '#f0abfc', 0.5), null, 0);
    s.poly([[28, 32], [42, 18], [58, 32], [42, 46]], rgrad(43, 32, 14, '#ffffff', '#c026d3'), INK, 2.1);
  },
  curse_skull(s) {
    s.poly([[8, 22], [38, 20], [38, 44], [8, 42]], hgrad('#9a3412', '#fb923c', 0.5), null, 0);
    s.circle(42, 32, 13, rgrad(42, 32, 13, '#fef08a', '#ea580c'), INK, 2.1);
    s.circle(45, 29, 2.6, hex('#1c1917'), null, 0);
    s.circle(45, 36, 2.6, hex('#1c1917'), null, 0);
  },
  necro_bolt(s) {
    s.poly([[8, 23], [38, 20], [38, 44], [8, 41]], hgrad('#065f46', '#34d399', 0.5), null, 0);
    s.circle(42, 32, 12, rgrad(42, 32, 12, '#ecfdf5', '#10b981'), INK, 2.0);
    s.circle(45, 29, 2.4, hex('#064e3b'), null, 0);
    s.circle(45, 35, 2.4, hex('#064e3b'), null, 0);
  },
  bomb_shell(s) {
    // Classic Kingdom Rush round black iron bomb with burning fuse spark!
    s.circle(32, 34, 15, rgrad(27, 28, 18, '#64748b', '#0f172a'), INK, 2.4);
    s.circle(26, 28, 4.5, hex('#cbd5e1', 0.65), null, 0);
    s.capsule(40, 22, 49, 13, 2.5, hex('#b45309'), INK, 1.5);
    s.circle(51, 11, 6.5, rgrad(51, 11, 6.5, '#ffffff', '#f97316'), null, 0);
  },
  bertha_shell(s) {
    // Heavy 500mm finned red-and-iron artillery shell
    s.poly([[8, 20], [22, 26], [22, 38], [8, 44]], hex('#ef4444'), INK, 1.9);
    s.rrect(18, 21, 26, 22, 6, vgrad('#71717a', '#18181b'), INK, 2.3);
    s.rrect(32, 21, 7, 22, 1, hex('#eab308'), INK, 1.5);
    s.poly([[42, 21], [59, 32], [42, 43]], vgrad('#ef4444', '#991b1b'), INK, 2.2);
  },
  dragonbreath_missile(s) {
    // Iconic painted green-and-gold Dragonbreath homing warhead + flame exhaust!
    s.circle(12, 32, 9, rgrad(12, 32, 9, '#ffffff', '#f97316'), null, 0);
    s.poly([[12, 21], [24, 26], [24, 38], [12, 43]], hex('#dc2626'), INK, 1.8);
    s.rrect(20, 22, 24, 20, 5, vgrad('#22c55e', '#14532d'), INK, 2.2);
    s.poly([[42, 19], [61, 32], [42, 45]], vgrad('#facc15', '#ca8a04'), INK, 2.2);
    s.circle(47, 28, 2.8, hex('#ef4444'), INK, 1.0);
  },
  wasp_rocket(s) {
    s.circle(13, 32, 7, rgrad(13, 32, 7, '#fef08a', '#ef4444'), null, 0);
    s.rrect(18, 25, 24, 14, 4, vgrad('#fbbf24', '#b45309'), INK, 1.9);
    s.rrect(27, 25, 6, 14, 1, hex('#18181b'), null, 0);
    s.poly([[40, 24], [57, 32], [40, 40]], hex('#ef4444'), INK, 1.9);
  },
  meteor(s) {
    s.poly([[4, 16], [38, 14], [38, 50], [4, 48]], hgrad('#dc2626', '#fde047', 0.65), null, 0);
    s.circle(38, 32, 18, rgrad(38, 32, 18, '#fef08a', '#b91c1c'), INK, 2.4);
    s.circle(34, 26, 4.5, hex('#451a03'), null, 0);
    s.circle(44, 37, 3.8, hex('#451a03'), null, 0);
  },
  fireball(s) {
    s.poly([[6, 20], [38, 16], [38, 48], [6, 44]], hgrad('#ea580c', '#fef08a', 0.6), null, 0);
    s.circle(40, 32, 15, rgrad(42, 32, 15, '#ffffff', '#ea580c'), INK, 2.0);
  }
};

// 4-frame Impact Explosion Sheet (256x64)
function renderImpactSheet(outPath, innerCol, outerCol) {
  const s = new Surface(256, 64, 2);
  for (let f = 0; f < 4; f++) {
    const cx = f * 64 + 32, cy = 32;
    const rad = [10, 20, 27, 29][f];
    const alpha = [1.0, 0.95, 0.72, 0.35][f];
    s.circle(cx, cy, rad, rgrad(cx, cy, rad, innerCol, outerCol, alpha, alpha * 0.3), f < 3 ? hex('#18181b', alpha * 0.7) : null, 2.0);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + f * 0.35;
      const d = rad * (0.75 + f * 0.16);
      s.circle(cx + Math.cos(a) * d, cy + Math.sin(a) * d, Math.max(2, 6 - f * 1.2), hex(innerCol, alpha), null, 0);
    }
  }
  return s.save(outPath);
}

// =========================================================================
// 2. ARTICULATED 8-FRAME WALKING & FLYING CHARACTERS / MONSTERS
//    Frames 0..3 = Walk / Gallop / Wing-Flap Cycle
//    Frames 4..5 = Idle / Hover
//    Frames 6..7 = Wind-Up & Attack / Shoot / Cast
// =========================================================================
function renderSheet8(frameSize, outPath, drawFrameFn) {
  const s = new Surface(frameSize * 8, frameSize, 2);
  for (let f = 0; f < 8; f++) drawFrameFn(s, f * frameSize, frameSize, f);
  return s.save(outPath);
}

function drawArticulatedWalker(s, ox, sz, f, cfg) {
  const sc = sz / 80;
  const cx = ox + sz * 0.5;
  const groundY = sz - 10 * sc;
  const isWalk = f < 4;
  const isIdle = f === 4 || f === 5;
  const isWindup = f === 6;
  const isStrike = f === 7;
  const phase = isWalk ? (f / 4) * Math.PI * 2 : 0;
  const stride = isWalk ? Math.sin(phase) * 9 * sc : (isStrike ? 5 * sc : 0);
  const bob = isWalk ? -Math.abs(Math.sin(phase)) * 3.2 * sc : (f === 5 ? -1.8 * sc : 0);
  const hipY = groundY - 15 * sc + bob;
  const torsoY = hipY - 18 * sc;
  const headY = torsoY - 11 * sc;

  // Ground shadow
  s.ellipse(cx, groundY + 3 * sc, 18 * sc, 5.5 * sc, hex('#060910', 0.34), null, 0);

  // Flowing Cape (ripples with walk phase!)
  if (cfg.cape) {
    const wave = isWalk ? Math.sin(phase - 0.9) * 5 * sc : (isStrike ? -6 * sc : 0);
    s.poly([
      [cx - 10 * sc, torsoY + 2 * sc],
      [cx + 6 * sc, torsoY + 2 * sc],
      [cx - 6 * sc + wave, groundY - 2 * sc],
      [cx - 21 * sc + wave, groundY - 4 * sc]
    ], vgrad(cfg.cape, cfg.capeDark || cfg.cape), INK, 2.0 * sc);
  }

  // Back Leg (articulated thigh + boot)
  const bFootX = cx - 4 * sc - stride, bFootY = groundY - (isWalk && stride < 0 ? Math.abs(stride) * 0.35 : 0);
  s.capsule(cx - 3 * sc, hipY, bFootX, bFootY - 3 * sc, 4.2 * sc, hex(cfg.legCol || '#334155'), INK, 1.9 * sc);
  s.rrect(bFootX - 4 * sc, bFootY - 5 * sc, 10 * sc, 6 * sc, 2.5 * sc, hex(cfg.bootCol || '#1e293b'), INK, 1.7 * sc);

  // Back Arm / Offhand Shield
  const offArmSwing = isWalk ? stride * 0.55 : 0;
  s.capsule(cx + 6 * sc, torsoY + 5 * sc, cx + 12 * sc + offArmSwing, torsoY + 15 * sc, 3.8 * sc, hex(cfg.armorBot), INK, 1.8 * sc);

  // Torso (tapered chestplate + tunic + belt)
  s.poly([
    [cx - 12 * sc, torsoY], [cx + 12 * sc, torsoY],
    [cx + 10 * sc, hipY + 3 * sc], [cx - 10 * sc, hipY + 3 * sc]
  ], vgrad(cfg.armorTop, cfg.armorBot), INK, 2.2 * sc);
  s.rrect(cx - 10.5 * sc, hipY - 3 * sc, 21 * sc, 4.5 * sc, 1.5 * sc, hex('#5c3415'), INK, 1.4 * sc);
  s.rrect(cx - 2 * sc, hipY - 3.5 * sc, 6 * sc, 5.5 * sc, 1.2 * sc, hex('#fbbf24'), INK, 1.1 * sc);

  // Front Leg
  const fFootX = cx + 4 * sc + stride, fFootY = groundY - (isWalk && stride > 0 ? stride * 0.35 : 0);
  s.capsule(cx + 2 * sc, hipY, fFootX, fFootY - 3 * sc, 4.4 * sc, hex(cfg.legCol || '#475569'), INK, 2.0 * sc);
  s.rrect(fFootX - 4 * sc, fFootY - 5 * sc, 10.5 * sc, 6 * sc, 2.5 * sc, hex(cfg.bootCol || '#1e293b'), INK, 1.8 * sc);

  // Head + Expressive Face (facing +X right!)
  s.circle(cx + 1 * sc, headY, 10 * sc, hex(cfg.skin || '#f3c79c'), INK, 2.2 * sc);
  if (cfg.ears === 'goblin') {
    s.poly([[cx - 7 * sc, headY - 2 * sc], [cx - 18 * sc, headY - 7 * sc], [cx - 8 * sc, headY + 3 * sc]], hex(cfg.skin), INK, 1.7 * sc);
  }
  // Eyes & Brows (looking +X)
  const eyeCol = cfg.eyes || '#0f172a';
  s.circle(cx + 5 * sc, headY - 1 * sc, 2.0 * sc, hex(eyeCol), null, 0);
  s.circle(cx + 0 * sc, headY - 1 * sc, 1.8 * sc, hex(eyeCol), null, 0);
  s.capsule(cx - 2 * sc, headY - 4.2 * sc, cx + 7.5 * sc, headY - 3.2 * sc, 1.1 * sc, INK, null, 0);
  if (cfg.tusks) {
    s.poly([[cx + 4 * sc, headY + 5 * sc], [cx + 7 * sc, headY + 1 * sc], [cx + 8 * sc, headY + 6 * sc]], hex('#fef3c7'), INK, 1.1 * sc);
  }
  if (cfg.beard) {
    s.poly([[cx - 4 * sc, headY + 3 * sc], [cx + 9 * sc, headY + 3 * sc], [cx + 4 * sc, headY + 11 * sc], [cx - 2 * sc, headY + 9 * sc]], hex(cfg.beard), INK, 1.6 * sc);
  }

  // Helmet / Hood / Horns / Plume
  if (cfg.helm) {
    s.poly([
      [cx - 11 * sc, headY - 2 * sc], [cx - 7 * sc, headY - 14 * sc],
      [cx + 6 * sc, headY - 14 * sc], [cx + 11 * sc, headY - 3 * sc]
    ], vgrad(cfg.helm, cfg.armorBot), INK, 2.1 * sc);
  }
  if (cfg.horns) {
    s.capsule(cx - 5 * sc, headY - 9 * sc, cx - 14 * sc, headY - 19 * sc, 2.5 * sc, hex('#fef3c7'), INK, 1.6 * sc);
    s.capsule(cx + 6 * sc, headY - 9 * sc, cx + 14 * sc, headY - 19 * sc, 2.5 * sc, hex('#fef3c7'), INK, 1.6 * sc);
  }
  if (cfg.wingsHelm) {
    s.poly([[cx - 5 * sc, headY - 8 * sc], [cx - 17 * sc, headY - 19 * sc], [cx - 8 * sc, headY - 15 * sc]], hex('#f8fafc'), INK, 1.5 * sc);
  }
  if (cfg.plume) {
    s.poly([[cx - 2 * sc, headY - 13 * sc], [cx - 13 * sc, headY - 20 * sc], [cx - 15 * sc, headY - 9 * sc]], hex(cfg.plume), INK, 1.7 * sc);
  }

  // Shoulder Pauldron
  s.circle(cx - 8 * sc, torsoY + 4 * sc, 5.5 * sc, hex(cfg.pauldron || cfg.armorTop), INK, 1.8 * sc);

  // Articulated Weapon Arm & Weapon (animates dramatically on frames 6 & 7!)
  const shX = cx - 6 * sc, shY = torsoY + 5 * sc;
  let handX = cx + 7 * sc - stride * 0.4, handY = torsoY + 13 * sc;
  if (isWindup) { handX = cx - 12 * sc; handY = torsoY - 6 * sc; }
  else if (isStrike) { handX = cx + 17 * sc; handY = torsoY + 8 * sc; }

  s.capsule(shX, shY, handX, handY, 3.8 * sc, hex(cfg.armorTop), INK, 1.8 * sc);

  if (cfg.weapon === 'hammer') {
    const hx = isWindup ? handX - 8 * sc : (isStrike ? handX + 12 * sc : handX + 8 * sc);
    const hy = isWindup ? handY - 18 * sc : (isStrike ? handY + 4 * sc : handY - 18 * sc);
    s.capsule(handX, handY + 4 * sc, hx, hy, 2.5 * sc, hex('#78350f'), INK, 1.6 * sc);
    s.rrect(hx - 9 * sc, hy - 6 * sc, 18 * sc, 11 * sc, 3 * sc, vgrad('#fef08a', '#d97706'), INK, 2.1 * sc);
    if (isStrike) s.poly([[cx + 12 * sc, headY - 10 * sc], [cx + 34 * sc, torsoY + 6 * sc], [cx + 22 * sc, hipY + 8 * sc]], hex('#fef08a', 0.55), null, 0);
  } else if (cfg.weapon === 'bow') {
    const bx = cx + 12 * sc, by = torsoY + 7 * sc;
    s.capsule(bx - 3 * sc, by - 16 * sc, bx + 5 * sc, by, 2.2 * sc, hex(cfg.bowCol || '#eab308'), INK, 1.5 * sc);
    s.capsule(bx + 5 * sc, by, bx - 3 * sc, by + 16 * sc, 2.2 * sc, hex(cfg.bowCol || '#eab308'), INK, 1.5 * sc);
    const pull = isWindup ? -9 * sc : 0;
    s.capsule(bx - 3 * sc, by - 15 * sc, bx - 3 * sc + pull, by, 1.0 * sc, hex('#f8fafc'), null, 0);
    s.capsule(bx - 3 * sc, by + 15 * sc, bx - 3 * sc + pull, by, 1.0 * sc, hex('#f8fafc'), null, 0);
    if (!isStrike) {
      s.capsule(bx - 3 * sc + pull, by, bx + 15 * sc + pull * 0.4, by, 1.6 * sc, hex('#67e8f9'), INK, 1.0 * sc);
    } else {
      s.circle(bx + 14 * sc, by, 6 * sc, rgrad(bx + 14 * sc, by, 6 * sc, '#ffffff', '#38bdf8'), null, 0);
    }
  } else if (cfg.weapon === 'staff') {
    const tx = isStrike ? handX + 8 * sc : handX + 4 * sc;
    const ty = isWindup ? handY - 22 * sc : handY - 20 * sc;
    s.capsule(handX, handY + 10 * sc, tx, ty, 2.4 * sc, hex('#5c3415'), INK, 1.6 * sc);
    s.circle(tx, ty - 3 * sc, (isStrike ? 8 : 5.5) * sc, rgrad(tx, ty - 3 * sc, 7 * sc, '#ffffff', cfg.orbCol || '#10b981'), INK, 1.7 * sc);
  } else if (cfg.weapon === 'axe' || cfg.weapon === 'club') {
    const tx = isWindup ? handX - 8 * sc : (isStrike ? handX + 14 * sc : handX + 9 * sc);
    const ty = isWindup ? handY - 18 * sc : (isStrike ? handY + 5 * sc : handY - 17 * sc);
    s.capsule(handX, handY + 4 * sc, tx, ty, (cfg.weapon === 'club' ? 4.8 : 2.6) * sc, hex('#78350f'), INK, 1.8 * sc);
    if (cfg.weapon === 'axe') {
      s.poly([[tx - 2 * sc, ty - 7 * sc], [tx + 12 * sc, ty - 2 * sc], [tx + 2 * sc, ty + 8 * sc]], vgrad('#f8fafc', '#64748b'), INK, 1.9 * sc);
    }
  } else {
    // Sword / Dagger
    const tx = isWindup ? handX - 10 * sc : (isStrike ? handX + 18 * sc : handX + 12 * sc);
    const ty = isWindup ? handY - 18 * sc : (isStrike ? handY + 2 * sc : handY - 18 * sc);
    s.capsule(handX, handY, tx, ty, 2.6 * sc, vgrad('#ffffff', '#94a3b8'), INK, 1.7 * sc);
    if (isStrike) s.poly([[cx + 12 * sc, torsoY - 8 * sc], [cx + 34 * sc, torsoY + 6 * sc], [cx + 18 * sc, hipY + 8 * sc]], hex('#ffffff', 0.45), null, 0);
  }

  // Front Shield (if shielded)
  if (cfg.shield && !isStrike) {
    const sx = cx + 10 * sc, sy = torsoY + 9 * sc;
    s.poly([
      [sx - 6 * sc, sy - 9 * sc], [sx + 7 * sc, sy - 9 * sc],
      [sx + 6 * sc, sy + 5 * sc], [sx + 0.5 * sc, sy + 12 * sc], [sx - 5 * sc, sy + 5 * sc]
    ], vgrad(cfg.shield, cfg.armorBot), INK, 2.0 * sc);
  }
}

// Wing-Flapping Flyer Renderer (8 frames: 0..3 full wingbeat, 4..5 glide, 6..7 aerial attack!)
function drawArticulatedFlyer(s, ox, sz, f, cfg) {
  const sc = sz / 96;
  const cx = ox + sz * 0.5;
  // Wingbeat lift & angle across frames 0..7
  const liftTable = [0, -4, -7, -2, -3, -5, -4, -2];
  const wingAngles = [-0.85, -0.15, 0.72, 0.08, -0.25, -0.10, -0.75, 0.55];
  const cy = sz * 0.52 + liftTable[f] * sc;
  const wAng = wingAngles[f];
  const isStrike = f === 7;

  // Helper to draw a dramatic wide-sweeping multi-rib Kingdom Rush wing!
  const drawWing = (sideOffset, scaleW, tint) => {
    const wx = cx + sideOffset * sc, wy = cy - 5 * sc;
    // Sweep dramatically from high overhead (wAng < 0) to deep below belly (wAng > 0)
    const tipX = wx - (18 + Math.cos(wAng) * 22) * scaleW * sc;
    const tipY = wy + Math.sin(wAng) * 38 * scaleW * sc;
    const elbowX = wx - 8 * scaleW * sc;
    const elbowY = wy + Math.sin(wAng - 0.35) * 26 * scaleW * sc;
    const trailX = (wx + tipX) * 0.55 - 8 * sc;
    const trailY = Math.max(wy + 8 * sc, tipY + 16 * scaleW * sc);
    s.poly([
      [wx, wy],
      [elbowX, elbowY],
      [tipX, tipY],
      [tipX + 11 * sc, tipY + 14 * sc],
      [trailX, trailY],
      [wx - 5 * sc, wy + 10 * sc]
    ], vgrad(cfg.wingTop, tint || cfg.wingBot), INK, 2.3 * sc);
    // Wing leading bone & inner finger ribs
    s.capsule(wx, wy, elbowX, elbowY, 2.3 * sc, hex(cfg.wingBone || '#fef3c7'), INK, 1.4 * sc);
    s.capsule(elbowX, elbowY, tipX, tipY, 2.1 * sc, hex(cfg.wingBone || '#fef3c7'), INK, 1.3 * sc);
    s.capsule(elbowX, elbowY, trailX, trailY - 2 * sc, 1.5 * sc, hex(cfg.wingBone || '#fef3c7', 0.85), null, 0);
  };

  if (cfg.kind === 'jetpack') {
    // Goblin Jetpack Rocketeer!
    const flameR = [9, 13, 8, 12, 9, 11, 10, 16][f] * sc;
    s.circle(cx - 24 * sc, cy + 4 * sc, flameR, rgrad(cx - 24 * sc, cy + 4 * sc, flameR, '#ffffff', '#f97316'), null, 0);
    s.poly([[cx - 24 * sc, cy - 8 * sc], [cx - 12 * sc, cy - 2 * sc], [cx - 24 * sc, cy + 14 * sc]], hex('#dc2626'), INK, 1.8 * sc);
    s.rrect(cx - 18 * sc, cy - 6 * sc, 36 * sc, 16 * sc, 7 * sc, vgrad('#ef4444', '#7f1d1d'), INK, 2.3 * sc);
    s.poly([[cx + 15 * sc, cy - 7 * sc], [cx + 31 * sc, cy + 2 * sc], [cx + 15 * sc, cy + 11 * sc]], hex('#facc15'), INK, 2.0 * sc);
    // Goblin pilot with goggles
    s.circle(cx + 2 * sc, cy - 12 * sc, 9.5 * sc, hex('#65a30d'), INK, 2.1 * sc);
    s.rrect(cx + 1 * sc, cy - 16 * sc, 10 * sc, 5 * sc, 2 * sc, hex('#38bdf8'), INK, 1.4 * sc);
    return;
  }

  // Far wing behind body
  drawWing(4, 0.85, cfg.wingBot);

  if (cfg.kind === 'dragon') {
    // Undulating spiked dragon tail + scaly body + horned head + jaw flame!
    const tailWave = Math.sin(f * 1.1) * 5 * sc;
    s.capsule(cx - 8 * sc, cy + 6 * sc, cx - 28 * sc, cy + 14 * sc + tailWave, 5.5 * sc, vgrad(cfg.bodyTop, cfg.bodyBot), INK, 2.1 * sc);
    s.poly([[cx - 28 * sc, cy + 14 * sc + tailWave], [cx - 37 * sc, cy + 9 * sc + tailWave], [cx - 34 * sc, cy + 20 * sc + tailWave]], hex('#facc15'), INK, 1.6 * sc);
    // Dragon torso & golden belly plates
    s.ellipse(cx + 2 * sc, cy + 3 * sc, 17 * sc, 13 * sc, vgrad(cfg.bodyTop, cfg.bodyBot), INK, 2.4 * sc);
    s.ellipse(cx + 5 * sc, cy + 6 * sc, 11 * sc, 8 * sc, vgrad('#fde047', '#ca8a04'), INK, 1.5 * sc);
    // Neck, horned dragon head & open fire-breathing jaws on frame 7!
    s.capsule(cx + 12 * sc, cy - 2 * sc, cx + 21 * sc, cy - 13 * sc, 7 * sc, hex(cfg.bodyTop), INK, 2.1 * sc);
    s.capsule(cx + 18 * sc, cy - 18 * sc, cx + 8 * sc, cy - 28 * sc, 2.8 * sc, hex('#fef3c7'), INK, 1.7 * sc);
    s.poly([[cx + 15 * sc, cy - 20 * sc], [cx + 35 * sc, cy - 15 * sc], [cx + 32 * sc, cy - 7 * sc], [cx + 16 * sc, cy - 8 * sc]], vgrad(cfg.bodyTop, cfg.bodyBot), INK, 2.2 * sc);
    s.circle(cx + 24 * sc, cy - 15 * sc, 2.4 * sc, hex('#fef08a'), null, 0);
    if (isStrike) {
      s.poly([[cx + 19 * sc, cy - 8 * sc], [cx + 33 * sc, cy - 2 * sc], [cx + 18 * sc, cy - 3 * sc]], hex(cfg.bodyBot), INK, 1.8 * sc);
      s.circle(cx + 37 * sc, cy - 8 * sc, 9 * sc, rgrad(cx + 37 * sc, cy - 8 * sc, 9 * sc, '#ffffff', cfg.breathCol || '#f97316'), null, 0);
    }
  } else {
    // Winged Humanoid / Valkyrie / Gargoyle / Harpy / Owl Rider!
    // Tucked legs + armored/feathered torso + head + weapon
    s.capsule(cx - 4 * sc, cy + 10 * sc, cx - 10 * sc, cy + 22 * sc, 4 * sc, hex(cfg.bodyBot), INK, 1.8 * sc);
    s.capsule(cx + 3 * sc, cy + 10 * sc, cx - 2 * sc, cy + 23 * sc, 4 * sc, hex(cfg.bodyBot), INK, 1.8 * sc);
    s.rrect(cx - 10 * sc, cy - 8 * sc, 21 * sc, 20 * sc, 6 * sc, vgrad(cfg.bodyTop, cfg.bodyBot), INK, 2.2 * sc);
    s.circle(cx + 3 * sc, cy - 16 * sc, 9 * sc, hex(cfg.skin || '#f3c79c'), INK, 2.1 * sc);
    s.circle(cx + 6 * sc, cy - 16 * sc, 2 * sc, hex(cfg.eyes || '#38bdf8'), null, 0);
    if (cfg.helm) {
      s.poly([[cx - 7 * sc, cy - 18 * sc], [cx + 3 * sc, cy - 29 * sc], [cx + 12 * sc, cy - 18 * sc]], hex(cfg.helm), INK, 1.9 * sc);
    } else {
      // Stone gargoyle horns & lunging claws!
      s.capsule(cx - 2 * sc, cy - 22 * sc, cx - 9 * sc, cy - 31 * sc, 2.2 * sc, hex('#cbd5e1'), INK, 1.5 * sc);
      s.capsule(cx + 5 * sc, cy - 22 * sc, cx + 1 * sc, cy - 32 * sc, 2.2 * sc, hex('#cbd5e1'), INK, 1.5 * sc);
      const clawX = isStrike ? cx + 22 * sc : cx + 14 * sc;
      s.capsule(cx + 6 * sc, cy - 2 * sc, clawX, cy + 2 * sc, 3 * sc, hex(cfg.bodyTop), INK, 1.7 * sc);
    }
    if (cfg.spear) {
      const sx2 = isStrike ? cx + 34 * sc : cx + 25 * sc;
      s.capsule(cx - 8 * sc, cy + 6 * sc, sx2, cy - 6 * sc, 2.4 * sc, hex('#fde047'), INK, 1.5 * sc);
      s.poly([[sx2 - 4 * sc, cy - 11 * sc], [sx2 + 9 * sc, cy - 6 * sc], [sx2 - 4 * sc, cy - 1 * sc]], hex('#ffffff'), INK, 1.6 * sc);
    }
  }

  // Near wing in foreground
  drawWing(-4, 1.05, cfg.wingBot);
}

// Quadruped (Worg / Demon Hound) & Spider 8-Frame Walkers
function drawQuadruped(s, ox, sz, f, cfg) {
  const sc = sz / 80, cx = ox + sz * 0.5, gy = sz - 10 * sc;
  const phase = f < 4 ? (f / 4) * Math.PI * 2 : 0;
  const bound = f < 4 ? Math.sin(phase) * 10 * sc : (f === 7 ? 8 * sc : 0);
  const bob = f < 4 ? -Math.abs(Math.cos(phase)) * 3.5 * sc : 0;
  s.ellipse(cx, gy + 2 * sc, 24 * sc, 6 * sc, hex('#060910', 0.34), null, 0);
  // 4 bounding legs
  s.capsule(cx - 12 * sc, gy - 14 * sc + bob, cx - 16 * sc - bound, gy, 3.6 * sc, hex(cfg.bodyBot), INK, 1.8 * sc);
  s.capsule(cx + 11 * sc, gy - 14 * sc + bob, cx + 15 * sc + bound, gy, 3.6 * sc, hex(cfg.bodyBot), INK, 1.8 * sc);
  s.ellipse(cx, gy - 17 * sc + bob, 20 * sc, 10 * sc, vgrad(cfg.bodyTop, cfg.bodyBot), INK, 2.3 * sc);
  s.capsule(cx - 10 * sc, gy - 13 * sc + bob, cx - 8 * sc + bound * 0.7, gy, 3.8 * sc, hex(cfg.bodyTop), INK, 1.8 * sc);
  s.capsule(cx + 12 * sc, gy - 13 * sc + bob, cx + 14 * sc - bound * 0.7, gy, 3.8 * sc, hex(cfg.bodyTop), INK, 1.8 * sc);
  // Fierce wolf/hound head
  s.poly([[cx + 12 * sc, gy - 27 * sc + bob], [cx + 31 * sc, gy - 21 * sc + bob], [cx + 27 * sc, gy - 12 * sc + bob], [cx + 13 * sc, gy - 14 * sc + bob]], vgrad(cfg.bodyTop, cfg.bodyBot), INK, 2.2 * sc);
  s.circle(cx + 22 * sc, gy - 21 * sc + bob, 2.2 * sc, hex(cfg.eyes || '#ef4444'), null, 0);
  if (cfg.rider) {
    s.rrect(cx - 6 * sc, gy - 33 * sc + bob, 13 * sc, 13 * sc, 4 * sc, hex('#854d0e'), INK, 1.8 * sc);
    s.circle(cx + 1 * sc, gy - 39 * sc + bob, 7.5 * sc, hex('#65a30d'), INK, 1.9 * sc);
    s.capsule(cx + 3 * sc, gy - 29 * sc + bob, cx + 26 * sc, gy - 35 * sc + bob, 2.1 * sc, hex('#e2e8f0'), INK, 1.4 * sc);
  }
}

function drawSpider(s, ox, sz, f) {
  const sc = sz / 80, cx = ox + sz * 0.5, gy = sz - 12 * sc;
  const wig = f < 4 ? Math.sin((f / 4) * Math.PI * 2) * 5 * sc : (f === 7 ? 6 * sc : 0);
  s.ellipse(cx, gy + 3 * sc, 25 * sc, 7 * sc, hex('#060910', 0.34), null, 0);
  for (let i = 0; i < 4; i++) {
    const dir = i % 2 === 0 ? wig : -wig;
    const lx = cx - 10 * sc + i * 7 * sc;
    s.capsule(lx, gy - 16 * sc, lx - 12 * sc + dir, gy - 26 * sc, 2.4 * sc, hex('#3b0764'), INK, 1.5 * sc);
    s.capsule(lx - 12 * sc + dir, gy - 26 * sc, lx - 16 * sc + dir, gy, 2.2 * sc, hex('#581c87'), INK, 1.5 * sc);
    s.capsule(lx, gy - 14 * sc, lx + 10 * sc - dir, gy, 2.4 * sc, hex('#4c1d95'), INK, 1.5 * sc);
  }
  s.ellipse(cx - 7 * sc, gy - 19 * sc, 15 * sc, 12 * sc, vgrad('#a855f7', '#3b0764'), INK, 2.3 * sc);
  s.circle(cx + 10 * sc, gy - 15 * sc, 9.5 * sc, hex('#1e1b4b'), INK, 2.2 * sc);
  s.circle(cx + 14 * sc, gy - 16 * sc, 2.3 * sc, hex('#ef4444'), null, 0);
  s.circle(cx + 14 * sc, gy - 12 * sc, 2.0 * sc, hex('#ef4444'), null, 0);
}

// =========================================================================
// 3. ANIMATED 4-FRAME TOWER SPRITE SHEETS (512x128: Idle0, Idle1, Aim, Shoot!)
//    + 128x128 Standalone Icons
// =========================================================================
function drawStoneKeep(s, ox, yBot, w, h, cTop, cBot) {
  const cx = ox + 64;
  s.ellipse(cx, yBot + 4, w * 0.56, 11, hex('#060910', 0.36), null, 0);
  s.poly([
    [cx - w * 0.52, yBot], [cx + w * 0.52, yBot],
    [cx + w * 0.43, yBot - h], [cx - w * 0.43, yBot - h]
  ], vgrad(cTop, cBot), INK, 2.7);
  for (let r = 1; r <= 2; r++) {
    const yy = yBot - (h * r) / 3;
    s.capsule(cx - w * 0.46, yy, cx + w * 0.46, yy, 0.9, hex('#1e293b', 0.55));
  }
}

function drawRooftopShooter(s, cx, cy, f, cloakCol, weaponKind) {
  // f=2 draws bow/raises staff; f=3 releases with flash!
  s.rrect(cx - 6, cy - 2, 12, 12, 3, hex(cloakCol), INK, 1.9);
  s.circle(cx, cy - 7, 5.5, hex('#f3c79c'), INK, 1.9);
  s.poly([[cx - 7, cy - 8], [cx, cy - 15], [cx + 7, cy - 8]], hex(cloakCol), INK, 1.8);
  if (weaponKind === 'bow') {
    const pull = f === 2 ? -4 : 0;
    s.capsule(cx + 7, cy - 12, cx + 11, cy - 2, 1.7, hex('#eab308'), INK, 1.2);
    s.capsule(cx + 11, cy - 2, cx + 7, cy + 8, 1.7, hex('#eab308'), INK, 1.2);
    if (f !== 3) s.capsule(cx + 5 + pull, cy - 2, cx + 16 + pull, cy - 3, 1.3, hex('#f8fafc'), INK, 0.9);
    else s.circle(cx + 15, cy - 3, 5, rgrad(cx + 15, cy - 3, 5, '#ffffff', '#fde047'), null, 0);
  } else if (weaponKind === 'rifle') {
    const rec = f === 3 ? -4 : 0;
    s.capsule(cx + 3 + rec, cy - 2, cx + 22 + rec, cy - 5, 2.5, hex('#334155'), INK, 1.6);
    if (f === 3) s.circle(cx + 26, cy - 6, 7, rgrad(cx + 26, cy - 6, 7, '#ffffff', '#f97316'), null, 0);
  } else if (weaponKind === 'staff') {
    const lift = f === 2 ? -5 : (f === 3 ? -2 : 0);
    s.capsule(cx + 8, cy + 8, cx + 11, cy - 14 + lift, 1.8, hex('#78350f'), INK, 1.3);
    s.circle(cx + 11, cy - 16 + lift, f === 3 ? 7 : 4.5, rgrad(cx + 11, cy - 16 + lift, 6, '#ffffff', '#c084fc'), INK, 1.4);
  }
}

function drawCannonTurret(s, cx, cy, f, barrelLen, barrelR, colTop, colBot, flashCol = '#f97316') {
  const recoil = f === 3 ? -7 : (f === 2 ? 2 : 0);
  const bx = cx + (barrelLen + recoil) * 0.72;
  const by = cy - (barrelLen + recoil) * 0.68;
  s.capsule(cx - 4, cy + 4, bx, by, barrelR, vgrad(colTop, colBot), INK, 2.7);
  s.circle(bx + 2, by - 2, barrelR * 0.68, hex('#090d16'), INK, 2.1);
  if (f === 2) {
    s.circle(cx - 8, cy - 4, 4.5, rgrad(cx - 8, cy - 4, 4.5, '#ffffff', '#fde047'), null, 0);
  } else if (f === 3) {
    s.circle(bx + 9, by - 9, barrelR * 1.15, rgrad(bx + 9, by - 9, barrelR * 1.15, '#ffffff', flashCol), null, 0);
  }
}

function drawBarracksFrame(s, ox, f, cfg) {
  const cx = ox + 64;
  drawStoneKeep(s, ox, 114, cfg.w || 78, cfg.h || 56, cfg.cTop, cfg.cBot);
  s.poly([[cx - 44, 114 - (cfg.h || 56) + 4], [cx, 20], [cx + 44, 114 - (cfg.h || 56) + 4]], vgrad(cfg.roofTop, cfg.roofBot), INK, 2.7);
  // Double barracks doors swing open on frames 2 & 3!
  s.rrect(cx - 13, 80, 26, 34, 10, hex('#140c06'), INK, 2.4);
  const open = f >= 2 ? 8 : 0;
  s.rrect(cx - 13 - open * 0.4, 82, 12 - open * 0.5, 32, 3, vgrad('#92400e', '#451a03'), INK, 1.9);
  s.rrect(cx + 1 + open * 0.9, 82, 12 - open * 0.5, 32, 3, vgrad('#92400e', '#451a03'), INK, 1.9);
  // Shield crest
  s.poly([[cx - 8, 44], [cx + 8, 44], [cx + 7, 57], [cx, 64], [cx - 7, 57]], vgrad(cfg.crest, cfg.roofBot), INK, 2.0);
}

const TOWER_DRAWERS = {
  archer_1(s, ox, f) {
    const cx = ox + 64;
    s.ellipse(cx, 115, 38, 10, hex('#060910', 0.35), null, 0);
    s.capsule(cx - 24, 112, cx - 16, 54, 4.5, hex('#7c4d25'), INK, 2.3);
    s.capsule(cx + 24, 112, cx + 16, 54, 4.5, hex('#7c4d25'), INK, 2.3);
    s.capsule(cx - 21, 100, cx + 19, 66, 2.8, hex('#9c6434'), INK, 1.9);
    s.capsule(cx + 21, 100, cx - 19, 66, 2.8, hex('#9c6434'), INK, 1.9);
    s.rrect(cx - 32, 48, 64, 15, 4, vgrad('#b87a42', '#70441e'), INK, 2.5);
    drawRooftopShooter(s, cx, 42, f, '#2f8f46', 'bow');
    s.poly([[cx - 36, 28], [cx, 9], [cx + 36, 28]], vgrad('#f2ca52', '#b47b1c'), INK, 2.6);
  },
  archer_2(s, ox, f) {
    const cx = ox + 64;
    drawStoneKeep(s, ox, 114, 68, 32, '#9aa8ba', '#5b6778');
    s.rrect(cx - 34, 48, 68, 15, 4, vgrad('#c58448', '#7d4d23'), INK, 2.5);
    drawRooftopShooter(s, cx - 12, 42, f, '#25793d', 'bow');
    drawRooftopShooter(s, cx + 12, 42, f, '#25793d', 'bow');
    s.poly([[cx - 38, 26], [cx, 7], [cx + 38, 26]], vgrad('#3c8d47', '#1e5226'), INK, 2.6);
  },
  archer_3(s, ox, f) {
    const cx = ox + 64;
    drawStoneKeep(s, ox, 114, 74, 52, '#cbd5e1', '#64748b');
    s.rrect(cx - 38, 56, 76, 12, 3, vgrad('#e2e8f0', '#7c8ba1'), INK, 2.4);
    drawRooftopShooter(s, cx - 14, 48, f, '#1d4ed8', 'bow');
    drawRooftopShooter(s, cx + 14, 48, f, '#1d4ed8', 'bow');
    s.rrect(cx - 9, 86, 18, 28, 8, hex('#3b2312'), INK, 2.2);
  },
  rangers_hideout(s, ox, f) {
    const cx = ox + 64;
    s.ellipse(cx, 115, 44, 11, hex('#060910', 0.36), null, 0);
    s.poly([[cx - 28, 114], [cx + 28, 114], [cx + 16, 54], [cx - 16, 54]], vgrad('#8d582c', '#4e2e14'), INK, 2.7);
    s.circle(cx - 24, 44, 21, vgrad('#4fd15b', '#166534'), INK, 2.5);
    s.circle(cx + 24, 44, 21, vgrad('#4fd15b', '#166534'), INK, 2.5);
    s.circle(cx, 28, 25, vgrad('#86efac', '#15803d'), INK, 2.6);
    s.rrect(cx - 30, 54, 60, 12, 4, vgrad('#b97b40', '#6c401c'), INK, 2.4);
    drawRooftopShooter(s, cx - 13, 47, f, '#14532d', 'bow');
    drawRooftopShooter(s, cx + 13, 47, f, '#14532d', 'bow');
  },
  musketeer_garrison(s, ox, f) {
    const cx = ox + 64;
    drawStoneKeep(s, ox, 114, 78, 56, '#cbd5e1', '#64748b');
    s.rrect(cx - 40, 52, 80, 12, 3, vgrad('#f1f5f9', '#7c8ba1'), INK, 2.4);
    drawRooftopShooter(s, cx - 12, 45, f, '#1e40af', 'rifle');
    drawRooftopShooter(s, cx + 12, 45, f, '#1e40af', 'rifle');
    s.rrect(cx - 10, 84, 20, 30, 8, hex('#451a03'), INK, 2.3);
  },
  crossbow_fort(s, ox, f) {
    const cx = ox + 64;
    drawStoneKeep(s, ox, 114, 80, 54, '#d6bc94', '#85623a');
    s.rrect(cx - 42, 54, 84, 13, 3, vgrad('#b45309', '#78350f'), INK, 2.4);
    // Heavy mounted ballista/repeating crossbow on roof + falcon!
    const rec = f === 3 ? -4 : 0;
    s.capsule(cx - 10 + rec, 44, cx + 22 + rec, 40, 4.5, hex('#78350f'), INK, 2.0);
    s.capsule(cx + 12 + rec, 28, cx + 12 + rec, 52, 2.5, hex('#facc15'), INK, 1.7);
    if (f === 3) s.circle(cx + 26, 39, 6, rgrad(cx + 26, 39, 6, '#ffffff', '#fde047'), null, 0);
    // Perched brown falcon
    s.circle(cx - 24, 42 - (f % 2) * 2, 6, hex('#92400e'), INK, 1.7);
  },
  golden_longbows(s, ox, f) {
    const cx = ox + 64;
    s.ellipse(cx, 115, 42, 11, hex('#060910', 0.35), null, 0);
    s.poly([[cx - 30, 114], [cx + 30, 114], [cx + 18, 66], [cx - 18, 66]], vgrad('#eab308', '#854d0e'), INK, 2.6);
    s.ellipse(cx, 46, 32, 32, null, hex('#facc15'), 5.5);
    s.poly([[cx, 6], [cx + 8, 17], [cx, 28], [cx - 8, 17]], rgrad(cx, 17, 10, '#ffffff', '#06b6d4'), INK, 2.0);
    drawRooftopShooter(s, cx, 56, f, '#ca8a04', 'bow');
  },

  barracks_1(s, ox, f) { drawBarracksFrame(s, ox, f, { cTop: '#b07946', cBot: '#6e4723', roofTop: '#3b82f6', roofBot: '#1d4ed8', crest: '#fbbf24' }); },
  barracks_2(s, ox, f) { drawBarracksFrame(s, ox, f, { cTop: '#cbd5e1', cBot: '#64748b', roofTop: '#2563eb', roofBot: '#1e3a8a', crest: '#38bdf8' }); },
  barracks_3(s, ox, f) { drawBarracksFrame(s, ox, f, { w: 84, h: 60, cTop: '#f1f5f9', cBot: '#64748b', roofTop: '#1d4ed8', roofBot: '#172554', crest: '#fde047' }); },
  holy_order(s, ox, f) { drawBarracksFrame(s, ox, f, { w: 86, h: 62, cTop: '#ffffff', cBot: '#94a3b8', roofTop: '#38bdf8', roofBot: '#0369a1', crest: '#fef08a' }); },
  barbarian_hall(s, ox, f) { drawBarracksFrame(s, ox, f, { w: 86, h: 56, cTop: '#9a5b2c', cBot: '#451a03', roofTop: '#eab308', roofBot: '#854d0e', crest: '#ef4444' }); },
  assassins_guild(s, ox, f) { drawBarracksFrame(s, ox, f, { w: 82, h: 58, cTop: '#d6bc94', cBot: '#785a32', roofTop: '#dc2626', roofBot: '#7f1d1d', crest: '#18181b' }); },
  owl_riders(s, ox, f) {
    const cx = ox + 64;
    drawStoneKeep(s, ox, 114, 74, 58, '#e2e8f0', '#64748b');
    // Snowy Owl Eyrie perch + flapping owl guardian!
    s.ellipse(cx, 54, 34, 11, vgrad('#b4743c', '#6c401c'), INK, 2.4);
    drawArticulatedFlyer(s, ox + 16, 96, f === 3 ? 7 : f, { wingTop: '#f8fafc', wingBot: '#94a3b8', bodyTop: '#38bdf8', bodyBot: '#1e3a8a', helm: '#facc15', spear: true });
  },

  mage_1(s, ox, f) {
    const cx = ox + 64;
    drawStoneKeep(s, ox, 114, 64, 58, '#94a3b8', '#475569');
    drawRooftopShooter(s, cx, 48, f, '#4f46e5', 'staff');
  },
  mage_2(s, ox, f) {
    const cx = ox + 64;
    drawStoneKeep(s, ox, 114, 68, 62, '#a5b4fc', '#4338ca');
    drawRooftopShooter(s, cx, 44, f, '#6d28d9', 'staff');
    s.circle(cx - 24, 34 - (f % 2) * 3, 5, hex('#67e8f9'), INK, 1.5);
    s.circle(cx + 24, 34 - ((f + 1) % 2) * 3, 5, hex('#67e8f9'), INK, 1.5);
  },
  mage_3(s, ox, f) {
    const cx = ox + 64;
    drawStoneKeep(s, ox, 114, 72, 64, '#cbd5e1', '#475569');
    drawRooftopShooter(s, cx, 42, f, '#7e22ce', 'staff');
    s.circle(cx, 16, f === 3 ? 11 : 8, rgrad(cx, 16, 10, '#ffffff', '#a855f7'), INK, 1.9);
  },
  arcane_wizard(s, ox, f) {
    const cx = ox + 64;
    drawStoneKeep(s, ox, 114, 74, 62, '#e2e8f0', '#475569');
    const bob = (f % 2) * 2;
    s.poly([[cx - 18, 52], [cx - 26, 22 - bob], [cx - 10, 18 - bob], [cx - 8, 52]], vgrad('#f0abfc', '#7e22ce'), INK, 2.2);
    s.poly([[cx + 8, 52], [cx + 10, 18 - bob], [cx + 26, 22 - bob], [cx + 18, 52]], vgrad('#f0abfc', '#7e22ce'), INK, 2.2);
    drawRooftopShooter(s, cx, 44, f, '#9333ea', 'staff');
    if (f >= 2) s.circle(cx, 16, f === 3 ? 16 : 10, rgrad(cx, 16, 15, '#ffffff', '#e879f9', 0.9, 0.1), null, 0);
  },
  sorcerer_mage(s, ox, f) {
    const cx = ox + 64;
    drawStoneKeep(s, ox, 114, 74, 60, '#78716c', '#292524');
    s.poly([[cx - 28, 52], [cx - 34, 18], [cx - 16, 46]], hex('#1c1917'), INK, 2.2);
    s.poly([[cx + 28, 52], [cx + 34, 18], [cx + 16, 46]], hex('#1c1917'), INK, 2.2);
    drawRooftopShooter(s, cx, 46, f, '#ea580c', 'staff');
    s.circle(cx, 20, f === 3 ? 13 : 9, rgrad(cx, 20, 12, '#fef08a', '#ea580c'), INK, 2.0);
  },
  necromancer_tower(s, ox, f) {
    const cx = ox + 64;
    drawStoneKeep(s, ox, 114, 74, 62, '#52525b', '#18181b');
    // Rib-bone prongs + green death aura + dark necromancer!
    s.poly([[cx - 28, 52], [cx - 32, 22], [cx - 18, 46]], hex('#e4e4e7'), INK, 2.0);
    s.poly([[cx + 28, 52], [cx + 32, 22], [cx + 18, 46]], hex('#e4e4e7'), INK, 2.0);
    drawRooftopShooter(s, cx, 45, f, '#065f46', 'staff');
    s.circle(cx, 18, f === 3 ? 14 : 9, rgrad(cx, 18, 13, '#ecfdf5', '#10b981'), INK, 2.0);
  },
  blazing_gem(s, ox, f) {
    const cx = ox + 64;
    drawStoneKeep(s, ox, 114, 72, 46, '#57534e', '#1c1917');
    s.poly([[cx - 28, 70], [cx - 34, 26], [cx - 16, 66]], hex('#292524'), INK, 2.3);
    s.poly([[cx + 28, 70], [cx + 34, 26], [cx + 16, 66]], hex('#292524'), INK, 2.3);
    const pulse = f === 3 ? 28 : 20;
    s.circle(cx, 34, pulse, rgrad(cx, 34, pulse, '#fef08a', '#dc2626', 0.7, 0), null, 0);
    s.poly([[cx, 10], [cx + 15, 34], [cx, 58], [cx - 15, 34]], vgrad('#fef08a', '#dc2626'), INK, 2.5);
  },

  artillery_1(s, ox, f) {
    drawStoneKeep(s, ox, 114, 76, 36, '#a8a29e', '#57534e');
    drawCannonTurret(s, ox + 56, 70, f, 28, 12, '#64748b', '#1e293b');
  },
  artillery_2(s, ox, f) {
    drawStoneKeep(s, ox, 114, 80, 40, '#cbd5e1', '#52525b');
    drawCannonTurret(s, ox + 54, 66, f, 34, 14, '#475569', '#0f172a');
  },
  artillery_3(s, ox, f) {
    drawStoneKeep(s, ox, 114, 84, 44, '#e2e8f0', '#475569');
    s.rrect(ox + 22, 66, 84, 10, 3, vgrad('#f59e0b', '#92400e'), INK, 2.2);
    drawCannonTurret(s, ox + 52, 62, f, 38, 16, '#64748b', '#18181b');
  },
  big_bertha(s, ox, f) {
    drawStoneKeep(s, ox, 114, 90, 44, '#71717a', '#27272a');
    s.rrect(ox + 20, 66, 88, 12, 4, vgrad('#f59e0b', '#b45309'), INK, 2.4);
    drawCannonTurret(s, ox + 52, 60, f, 40, 20, '#ef4444', '#18181b');
  },
  tesla_x104(s, ox, f) {
    const cx = ox + 64;
    drawStoneKeep(s, ox, 114, 78, 42, '#94a3b8', '#334155');
    s.rrect(cx - 26, 58, 52, 18, 5, vgrad('#d97706', '#7c2d12'), INK, 2.4);
    s.capsule(cx, 58, cx, 18, 5.5, hex('#64748b'), INK, 2.0);
    for (const [ry, rw] of [[50, 23], [40, 19], [30, 15]]) {
      s.ellipse(cx, ry, rw, 4.8, vgrad('#7dd3fc', '#0284c7'), INK, 2.0);
    }
    const r = f === 3 ? 22 : 12;
    s.circle(cx, 16, r, rgrad(cx, 16, r, '#ffffff', '#38bdf8', 0.9, 0.1), null, 0);
    s.circle(cx, 16, 9.5, rgrad(cx, 16, 9.5, '#ffffff', '#0284c7'), INK, 2.2);
    if (f >= 2) {
      s.capsule(cx - 10, 16, cx - 36, 36, 2.2, hex('#e0f2fe'), null, 0);
      s.capsule(cx + 10, 16, cx + 36, 36, 2.2, hex('#e0f2fe'), null, 0);
    }
  },
  dwaarp(s, ox, f) {
    const cx = ox + 64;
    drawStoneKeep(s, ox, 114, 86, 36, '#a8a29e', '#44403c');
    // Tectonic piston rig that slams down on frame 3 with lava shockwave!
    const slam = f === 3 ? 14 : (f === 2 ? -8 : 0);
    s.rrect(cx - 28, 34 + slam, 56, 36, 7, vgrad('#f97316', '#7c2d12'), INK, 2.6);
    s.poly([[cx - 18, 70 + slam], [cx + 18, 70 + slam], [cx, 96 + slam]], vgrad('#e2e8f0', '#475569'), INK, 2.4);
    if (f === 3) s.ellipse(cx, 110, 48, 12, hex('#fb923c', 0.65), null, 0);
  },
  battle_mecha(s, ox, f) {
    const cx = ox + 64;
    const step = (f % 2) * 4;
    s.ellipse(cx, 114, 42, 11, hex('#060910', 0.36), null, 0);
    s.rrect(cx - 26, 84 - step, 16, 24, 4, vgrad('#94a3b8', '#334155'), INK, 2.3);
    s.rrect(cx + 10, 84 + step, 16, 24, 4, vgrad('#94a3b8', '#334155'), INK, 2.3);
    s.rrect(cx - 30, 40, 60, 46, 11, vgrad('#fbbf24', '#b45309'), INK, 2.7);
    s.rrect(cx - 18, 48, 36, 15, 5, rgrad(cx, 55, 18, '#bae6fd', '#0369a1'), INK, 2.2);
    // Shoulder Wasp Rocket Pod + Arm Cannon recoil!
    s.rrect(cx + 12, 18, 24, 22, 4, vgrad('#64748b', '#1e293b'), INK, 2.3);
    for (const [mx, my] of [[cx + 19, 25], [cx + 29, 25], [cx + 19, 34], [cx + 29, 34]]) {
      s.circle(mx, my, 3.4, hex('#ef4444'), INK, 1.2);
    }
    drawCannonTurret(s, cx + 22, 64, f, 24, 9, '#475569', '#0f172a');
  }
};

// =========================================================================
// 4. UI ICONS (Radial Ring Buttons, Skull Wave Call, Spells)
// =========================================================================
const UI_ICONS = {
  crest(s) {
    s.poly([[12, 10], [84, 10], [80, 54], [48, 86], [16, 54]], vgrad('#2563eb', '#1e3a8a'), hex('#facc15'), 4.0);
    s.capsule(48, 68, 48, 26, 4, hex('#92400e'), INK, 2.0);
    s.rrect(30, 20, 36, 18, 4, vgrad('#fef08a', '#d97706'), INK, 2.4);
  },
  pad_ring(s) {
    s.ellipse(48, 52, 38, 22, vgrad('#d6d3d1', '#78716c', 0.72), INK, 2.6);
    s.ellipse(48, 50, 28, 15, vgrad('#eab308', '#a16207', 0.35), hex('#fef08a', 0.75), 1.8);
  },
  wave_skull(s) {
    s.circle(32, 32, 27, vgrad('#dc2626', '#7f1d1d'), hex('#fde047'), 3.2);
    s.circle(32, 28, 13, hex('#f8fafc'), INK, 2.2);
    s.rrect(25, 36, 14, 9, 2, hex('#f8fafc'), INK, 2.0);
    s.circle(27, 28, 3.2, hex('#18181b'), null, 0);
    s.circle(37, 28, 3.2, hex('#18181b'), null, 0);
  },
  spell_rain_of_fire(s) {
    s.rrect(5, 5, 54, 54, 12, vgrad('#7f1d1d', '#450a0a'), hex('#f59e0b'), 3.0);
    PROJECTILES.meteor(s);
  },
  spell_reinforcements(s) {
    s.rrect(5, 5, 54, 54, 12, vgrad('#1e3a8a', '#0f172a'), hex('#38bdf8'), 3.0);
    drawArticulatedWalker(s, -8, 64, 4, { armorTop: '#93c5fd', armorBot: '#1d4ed8', helm: '#e2e8f0', shield: '#facc15', weapon: 'sword' });
  },
  skill_hammerfall(s) {
    s.rrect(5, 5, 54, 54, 12, vgrad('#ca8a04', '#713f12'), hex('#fef08a'), 3.0);
    s.capsule(32, 50, 32, 22, 3.5, hex('#78350f'), INK, 1.8);
    s.rrect(16, 13, 32, 16, 4, vgrad('#ffffff', '#facc15'), INK, 2.2);
  },
  class_ranged(s) { s.circle(32, 32, 27, vgrad('#22c55e', '#14532d'), INK, 2.6); PROJECTILES.arrow(s); },
  class_melee(s) { s.circle(32, 32, 27, vgrad('#3b82f6', '#1e3a8a'), INK, 2.6); s.poly([[18, 16], [46, 16], [44, 36], [32, 48], [20, 36]], vgrad('#facc15', '#b45309'), INK, 2.2); },
  class_magic(s) { s.circle(32, 32, 27, vgrad('#a855f7', '#4c1d95'), INK, 2.6); PROJECTILES.mage_bolt(s); },
  class_artillery(s) { s.circle(32, 32, 27, vgrad('#f97316', '#7c2d12'), INK, 2.6); PROJECTILES.bomb_shell(s); },
  class_hybrid(s) { s.circle(32, 32, 27, vgrad('#14b8a6', '#134e4a'), INK, 2.6); PROJECTILES.starlight_arrow(s); }
};

// =========================================================================
// EXECUTE FULL BUILD & MANIFEST GENERATION
// =========================================================================
const root = path.join(__dirname, '..');
const manifest = {
  version: 'a2',
  game: 'Armstrong',
  maps: {
    world_map: 'images/maps/world_map.png',
    linirea_outskirts: 'images/maps/linirea_outskirts.png',
    hammerhold_dunes: 'images/maps/hammerhold_dunes.png',
    elven_arbor: 'images/maps/elven_arbor.png',
    darkforge_citadel: 'images/maps/darkforge_citadel.png',
    stormcloud_summit: 'images/maps/stormcloud_summit.png'
  },
  codex: {
    ranged_showcase: 'images/codex/ranged_showcase.png',
    melee_showcase: 'images/codex/melee_showcase.png',
    magic_showcase: 'images/codex/magic_showcase.png',
    artillery_showcase: 'images/codex/artillery_showcase.png'
  },
  portraits: {
    lord_armstrong: 'images/heroes/lord_armstrong_portrait.png',
    lady_astra: 'images/heroes/lady_astra_portrait.png',
    ignis_dragon: 'images/heroes/ignis_dragon_portrait.png',
    seraphina_valkyrie: 'images/heroes/seraphina_valkyrie_portrait.png'
  },
  towers: {},
  towerSheets: {},
  projectiles: {},
  impacts: {},
  heroSheets: {},
  troopSheets: {},
  monsterSheets: {},
  ui: {}
};

let totalRendered = 0;

// 1. Towers (4-frame animated sheet + icon)
for (const [k, fn] of Object.entries(TOWER_DRAWERS)) {
  const icon = new Surface(128, 128, 2);
  fn(icon, 0, 0);
  const relIcon = `images/towers/${k}.png`;
  icon.save(path.join(root, relIcon));
  manifest.towers[k] = relIcon;

  const sheet = new Surface(512, 128, 2);
  for (let f = 0; f < 4; f++) fn(sheet, f * 128, f);
  const relSheet = `images/towers/${k}_sheet.png`;
  sheet.save(path.join(root, relSheet));
  manifest.towerSheets[k] = relSheet;
  totalRendered += 2;
}

// 2. Projectiles & Impacts
for (const [k, fn] of Object.entries(PROJECTILES)) {
  const s = new Surface(64, 64, 2);
  fn(s);
  const rel = `images/projectiles/${k}.png`;
  s.save(path.join(root, rel));
  manifest.projectiles[k] = rel;
  totalRendered++;
}
for (const [k, c1, c2] of [
  ['explosion', '#fef08a', '#ea580c'],
  ['magic_burst', '#ffffff', '#c026d3'],
  ['poison_burst', '#ecfccb', '#16a34a']
]) {
  const rel = `images/projectiles/${k}_sheet.png`;
  renderImpactSheet(path.join(root, rel), c1, c2);
  manifest.impacts[k] = rel;
  totalRendered++;
}

// 3. Heroes (2 Walking + 2 Flying, 8 frames each!)
const HERO_CONFIGS = {
  lord_armstrong: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, {
    cape: '#1d4ed8', capeDark: '#1e3a8a', armorTop: '#60a5fa', armorBot: '#1e3a8a',
    pauldron: '#facc15', helm: '#e2e8f0', wingsHelm: true, plume: '#38bdf8',
    beard: '#5c3415', eyes: '#38bdf8', weapon: 'hammer', shield: '#facc15'
  }),
  lady_astra: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, {
    cape: '#15803d', capeDark: '#052e16', armorTop: '#34d399', armorBot: '#065f46',
    pauldron: '#facc15', helm: '#166534', plume: '#67e8f9', eyes: '#67e8f9',
    weapon: 'bow', bowCol: '#fde047'
  }),
  ignis_dragon: (s, ox, sz, f) => drawArticulatedFlyer(s, ox, sz, f, {
    kind: 'dragon', wingTop: '#fb923c', wingBot: '#991b1b', wingBone: '#fde047',
    bodyTop: '#ef4444', bodyBot: '#7f1d1d', breathCol: '#f97316'
  }),
  seraphina_valkyrie: (s, ox, sz, f) => drawArticulatedFlyer(s, ox, sz, f, {
    kind: 'winged', wingTop: '#ffffff', wingBot: '#bae6fd', wingBone: '#fde047',
    bodyTop: '#e0f2fe', bodyBot: '#0369a1', helm: '#facc15', eyes: '#38bdf8', spear: true
  })
};
for (const [k, fn] of Object.entries(HERO_CONFIGS)) {
  const sz = k === 'ignis_dragon' ? 112 : 96;
  const rel = `images/heroes/${k}_sheet.png`;
  renderSheet8(sz, path.join(root, rel), fn);
  manifest.heroSheets[k] = rel;
  totalRendered++;
}

// 4. Troops & Summons (8 Walking + 1 Flying Owl Rider!)
const TROOP_CONFIGS = {
  militia: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { armorTop: '#93c5fd', armorBot: '#2563eb', weapon: 'sword' }),
  footman: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { armorTop: '#cbd5e1', armorBot: '#475569', helm: '#94a3b8', weapon: 'sword', shield: '#2563eb' }),
  knight: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { cape: '#1d4ed8', armorTop: '#f8fafc', armorBot: '#64748b', helm: '#e2e8f0', plume: '#2563eb', weapon: 'sword', shield: '#3b82f6' }),
  paladin: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { cape: '#0284c7', armorTop: '#fef08a', armorBot: '#ca8a04', helm: '#fde047', wingsHelm: true, weapon: 'hammer', shield: '#38bdf8' }),
  barbarian: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { armorTop: '#b45309', armorBot: '#78350f', helm: '#cbd5e1', horns: true, beard: '#c2410c', weapon: 'axe' }),
  assassin: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { cape: '#991b1b', armorTop: '#334155', armorBot: '#0f172a', helm: '#1e293b', eyes: '#ef4444', weapon: 'sword' }),
  skeleton: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { skin: '#e4e4e7', armorTop: '#71717a', armorBot: '#27272a', eyes: '#10b981', weapon: 'sword', shield: '#52525b' }),
  earth_elemental: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { skin: '#a8a29e', armorTop: '#d6d3d1', armorBot: '#57534e', pauldron: '#78716c', eyes: '#fb923c', weapon: 'club' }),
  owl_rider_unit: (s, ox, sz, f) => drawArticulatedFlyer(s, ox, sz, f, { kind: 'winged', wingTop: '#f8fafc', wingBot: '#94a3b8', bodyTop: '#38bdf8', bodyBot: '#1e3a8a', helm: '#facc15', spear: true })
};
for (const [k, fn] of Object.entries(TROOP_CONFIGS)) {
  const rel = `images/troops/${k}_sheet.png`;
  renderSheet8(72, path.join(root, rel), fn);
  manifest.troopSheets[k] = rel;
  totalRendered++;
}

// 5. Monsters & Bosses (8 Walking/Galloping/Scuttling + 5 Wing-Flapping Flyers!)
const MONSTER_CONFIGS = {
  goblin: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { skin: '#65a30d', ears: 'goblin', armorTop: '#854d0e', armorBot: '#422006', eyes: '#facc15', weapon: 'sword', shield: '#a16207' }),
  orc_warrior: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { skin: '#4d7c0f', tusks: true, armorTop: '#991b1b', armorBot: '#450a0a', helm: '#52525b', eyes: '#ef4444', weapon: 'axe', shield: '#7f1d1d' }),
  worg_rider: (s, ox, sz, f) => drawQuadruped(s, ox, sz, f, { bodyTop: '#52525b', bodyBot: '#18181b', eyes: '#ef4444', rider: true }),
  shaman: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { skin: '#4d7c0f', tusks: true, cape: '#581c87', armorTop: '#9333ea', armorBot: '#3b0764', helm: '#fef3c7', horns: true, weapon: 'staff', orbCol: '#10b981' }),
  shadow_archer_foe: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { cape: '#312e81', armorTop: '#4c1d95', armorBot: '#1e1b4b', helm: '#312e81', eyes: '#f43f5e', weapon: 'bow', bowCol: '#a855f7' }),
  spider_matriarch: (s, ox, sz, f) => drawSpider(s, ox, sz, f),
  demon_hound: (s, ox, sz, f) => drawQuadruped(s, ox, sz, f, { bodyTop: '#ef4444', bodyBot: '#7f1d1d', eyes: '#fef08a', rider: false }),
  dark_knight: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { cape: '#991b1b', armorTop: '#52525b', armorBot: '#090d16', helm: '#27272a', horns: true, eyes: '#ef4444', weapon: 'sword', shield: '#18181b' }),
  ogre: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { skin: '#ca8a04', tusks: true, armorTop: '#92400e', armorBot: '#451a03', pauldron: '#78350f', eyes: '#ef4444', weapon: 'club' }),
  juggernaut_boss: (s, ox, sz, f) => drawArticulatedWalker(s, ox, sz, f, { skin: '#52525b', armorTop: '#71717a', armorBot: '#18181b', pauldron: '#f97316', helm: '#27272a', horns: true, eyes: '#fde047', weapon: 'hammer' }),

  // FLYING MONSTERS!
  gargoyle: (s, ox, sz, f) => drawArticulatedFlyer(s, ox, sz, f, { kind: 'winged', skin: '#94a3b8', wingTop: '#64748b', wingBot: '#334155', wingBone: '#cbd5e1', bodyTop: '#94a3b8', bodyBot: '#475569', eyes: '#f43f5e' }),
  harpy_queen: (s, ox, sz, f) => drawArticulatedFlyer(s, ox, sz, f, { kind: 'winged', skin: '#fbcfe8', wingTop: '#ec4899', wingBot: '#831843', wingBone: '#fbcfe8', bodyTop: '#a855f7', bodyBot: '#4c1d95', helm: '#facc15', eyes: '#fde047' }),
  rocketeer: (s, ox, sz, f) => drawArticulatedFlyer(s, ox, sz, f, { kind: 'jetpack' }),
  wyvern_rider: (s, ox, sz, f) => drawArticulatedFlyer(s, ox, sz, f, { kind: 'dragon', wingTop: '#84cc16', wingBot: '#365314', wingBone: '#ecfccb', bodyTop: '#65a30d', bodyBot: '#1a2e05', breathCol: '#a3e635' }),
  dragon_boss: (s, ox, sz, f) => drawArticulatedFlyer(s, ox, sz, f, { kind: 'dragon', wingTop: '#f97316', wingBot: '#7f1d1d', wingBone: '#fef08a', bodyTop: '#dc2626', bodyBot: '#450a0a', breathCol: '#fde047' })
};
for (const [k, fn] of Object.entries(MONSTER_CONFIGS)) {
  const sz = k.endsWith('_boss') ? 112 : 80;
  const rel = `images/monsters/${k}_sheet.png`;
  renderSheet8(sz, path.join(root, rel), fn);
  manifest.monsterSheets[k] = rel;
  totalRendered++;
}

// 6. UI Badges
for (const [k, fn] of Object.entries(UI_ICONS)) {
  const sz = (k === 'crest' || k === 'pad_ring') ? 96 : 64;
  const s = new Surface(sz, sz, 2);
  fn(s);
  const rel = `images/ui/${k}.png`;
  s.save(path.join(root, rel));
  manifest.ui[k] = rel;
  totalRendered++;
}

const manifestPath = path.join(root, 'resources', 'assets.json');
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(`Rendered ${totalRendered} multi-frame sprite sheets, projectiles & UI assets -> ${manifestPath}`);
