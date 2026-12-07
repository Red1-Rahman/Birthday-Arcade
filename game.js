'use strict';

/* ============================================================
   HAPPY BIRTHDAY: A Tiny Birthday Arcade
   A single-file canvas game. No dependencies.
   ============================================================ */

const VW = 600, VH = 960, TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const now = () => performance.now() / 1000;

const C = {
  ink: '#3b2340',
  inkSoft: '#6b4a72',
  cream: '#fff7fb',
  white: '#ffffff',
  pink: '#ff7eb6',
  pinkDeep: '#e8579a',
  pinkPale: '#ffd6e7',
  lilac: '#b79cff',
  lilacDeep: '#8a6bd6',
  sky: '#8fd3ff',
  skyDeep: '#4f9fd8',
  mint: '#8fe3c8',
  mintDeep: '#3aa88a',
  gold: '#ffd166',
  goldDeep: '#e0a52e',
  coral: '#ff9a8b',
  peach: '#ffc9a8',
  plum: '#4a2a5a',
  brown: '#a9744f',
  brownDeep: '#7d4f33',
  night: '#24142f',
  road: '#44304f',
  roadEdge: '#6b4f7a'
};

const FONT_SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const FONT_SERIF = 'Georgia, "Times New Roman", serif';
const EMOJI = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

/* ---------------- canvas ---------------- */
const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
let dpr = 1;

function resizeCanvas() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(VW * dpr);
  canvas.height = Math.round(VH * dpr);
  const s = Math.min(window.innerWidth / VW, window.innerHeight / VH);
  canvas.style.width = Math.round(VW * s) + 'px';
  canvas.style.height = Math.round(VH * s) + 'px';
}
window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 150));
resizeCanvas();

/* ---------------- tiny drawing helpers ---------------- */
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
function ell(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); }

function setFont(ctx, size, weight = 600, serif = false) {
  ctx.font = `${weight} ${size}px ${serif ? FONT_SERIF : FONT_SANS}`;
}
function txt(ctx, s, x, y, size = 20, color = C.ink, align = 'center', weight = 600, serif = false) {
  setFont(ctx, size, weight, serif);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function fitText(ctx, s, maxW, start, min = 10, weight = 600, serif = false) {
  let size = start;
  setFont(ctx, size, weight, serif);
  while (size > min && ctx.measureText(s).width > maxW) {
    size -= 1;
    setFont(ctx, size, weight, serif);
  }
  return size;
}
function wrapText(ctx, text, x, y, maxW, size, color, align = 'center', weight = 600, lineH = 1.35) {
  setFont(ctx, size, weight);
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const lh = size * lineH;
  lines.forEach((ln, i) => ctx.fillText(ln, x, y + (i - (lines.length - 1) / 2) * lh));
  return lines.length;
}
function shadowOn(ctx, color = 'rgba(70, 30, 80, .18)', blur = 16, ox = 0, oy = 8) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetX = ox;
  ctx.shadowOffsetY = oy;
}
function shadowOff(ctx) {
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}
function alpha(ctx, a) { ctx.globalAlpha = a; }

/* ---------------- input ---------------- */
const mouse = { x: VW / 2, y: VH / 2, down: false };
let clickables = [];
let hovered = null;

function inside(x, y, w, h) {
  return mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
}
function toVirtual(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) / r.width * VW,
    y: (e.clientY - r.top) / r.height * VH
  };
}

canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  Snd.unlock();
  const p = toVirtual(e);
  mouse.x = p.x; mouse.y = p.y; mouse.down = true;
  for (let i = clickables.length - 1; i >= 0; i--) {
    const c = clickables[i];
    if (p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) {
      Snd.sfx.click();
      c.onClick();
      return;
    }
  }
  screens[state]?.down?.(p.x, p.y, e);
});

canvas.addEventListener('pointermove', e => {
  const p = toVirtual(e);
  mouse.x = p.x; mouse.y = p.y;
  screens[state]?.move?.(p.x, p.y, e);
});

canvas.addEventListener('pointerup', e => {
  const p = toVirtual(e);
  mouse.x = p.x; mouse.y = p.y; mouse.down = false;
  screens[state]?.up?.(p.x, p.y, e);
});
canvas.addEventListener('pointercancel', () => { mouse.down = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());

window.addEventListener('keydown', e => {
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
  if (congratsOpen) {
    if (e.key === 'Escape') hideCongrats();
    return;
  }
  if (e.key === 'Escape') {
    if (state !== 'hub' && state !== 'name') go('hub');
    return;
  }
  if (e.key === 'm' || e.key === 'M') {
    Snd.toggleMute();
    return;
  }
  if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();
  screens[state]?.key?.(e);
});

/* ---------------- particles / juice ---------------- */
const fx = {
  parts: [],
  rings: [],
  shake: 0,
  flash: 0,
  toast: '',
  toastT: 0,
  toastColor: C.ink,

  burst(x, y, n = 16, colors = [C.pink, C.gold, C.lilac, C.sky], opts = {}) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU);
      const sp = rnd(opts.min ?? 40, opts.max ?? 250);
      this.parts.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (opts.lift ?? 70),
        ttl: rnd(.45, opts.life ?? 1.05),
        max: 1.05,
        size: rnd(3, opts.size ?? 7),
        color: pick(colors),
        rot: rnd(0, TAU),
        vr: rnd(-9, 9),
        shape: opts.shape || (Math.random() < .35 ? 'circle' : 'rect'),
        grav: opts.grav ?? 560,
        drag: opts.drag ?? .995
      });
    }
    this.cap();
  },

  confetti(n = 90) {
    for (let i = 0; i < n; i++) {
      this.parts.push({
        x: rnd(0, VW),
        y: rnd(-VH * .35, 0),
        vx: rnd(-45, 45),
        vy: rnd(70, 190),
        ttl: rnd(3, 5.5),
        max: 5.5,
        size: rnd(5, 11),
        color: pick([C.pink, C.gold, C.lilac, C.sky, C.mint, C.coral, '#ffffff']),
        rot: rnd(0, TAU),
        vr: rnd(-7, 7),
        shape: Math.random() < .3 ? 'circle' : 'rect',
        grav: 30,
        drag: .999
      });
    }
    this.cap();
  },

  firework(x, y) {
    const colors = pick([
      [C.pink, C.pinkPale, C.white],
      [C.gold, '#fff3c4', C.white],
      [C.sky, C.mint, C.white],
      [C.lilac, C.pinkPale, C.white]
    ]);
    this.burst(x, y, 34, colors, { min: 60, max: 330, lift: 0, life: 1.4, size: 5, grav: 240 });
    this.rings.push({ x, y, r: 6, max: 70, ttl: .55, maxTtl: .55, color: colors[0] });
    this.shake = Math.max(this.shake, 3);
  },

  ring(x, y, color = C.white) {
    this.rings.push({ x, y, r: 6, max: 54, ttl: .4, maxTtl: .4, color });
  },

  say(msg, color = C.ink) {
    this.toast = msg;
    this.toastT = 2.1;
    this.toastColor = color;
  },

  cap() {
    if (this.parts.length > 520) this.parts.splice(0, this.parts.length - 520);
  },

  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 55);
    this.flash = Math.max(0, this.flash - dt * 2.4);
    this.toastT = Math.max(0, this.toastT - dt);

    for (const p of this.parts) {
      p.ttl -= dt;
      p.vy += p.grav * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.shape === 'confetti') p.vx += Math.sin((p.y + p.x) * .02) * 12 * dt;
    }
    this.parts = this.parts.filter(p => p.ttl > 0 && p.y < VH + 80);

    for (const r of this.rings) {
      r.ttl -= dt;
      r.r = lerp(r.r, r.max, Math.min(1, dt * 9));
    }
    this.rings = this.rings.filter(r => r.ttl > 0);
  },

  draw(ctx) {
    for (const r of this.rings) {
      const a = Math.max(0, r.ttl / r.maxTtl);
      ctx.globalAlpha = a * .65;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      circ(ctx, r.x, r.y, r.r);
      ctx.stroke();
    }
    for (const p of this.parts) {
      const a = Math.max(0, Math.min(1, p.ttl / .35));
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.shape === 'circle') {
        circ(ctx, p.x, p.y, p.size * .55);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * .62);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;

    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.flash * .42})`;
      ctx.fillRect(0, 0, VW, VH);
    }

    if (this.toastT > 0 && this.toast) {
      const a = Math.min(1, this.toastT / .35);
      const w = Math.min(VW - 80, Math.max(160, (() => { setFont(ctx, 16, 700); return ctx.measureText(this.toast).width + 54; })()));
      const x = (VW - w) / 2, y = 124;
      ctx.globalAlpha = a;
      shadowOn(ctx, 'rgba(50,20,60,.18)', 12, 0, 5);
      rr(ctx, x, y, w, 42, 21);
      ctx.fillStyle = 'rgba(255,255,255,.93)';
      ctx.fill();
      shadowOff(ctx);
      txt(ctx, this.toast, VW / 2, y + 21, 15, this.toastColor, 'center', 700);
      ctx.globalAlpha = 1;
    }
  }
};

/* ---------------- audio: MIDI music + procedural sfx ---------------- */
const MIDI_B64 = `
TVRoZAAAAAYAAQAEAeBNVHJrAAAACwD/UQMIGh0A/y8ATVRyawAAAccA/wMGTWVsb2R5AMAAgXyQPl+DbZBAeEqAPgCDBJA+YIETgEAAglCQQ3
E/gD4AgyWQQnh+gEMAhkeQPmEVgEIAgy+QQG+BaIA+AIMjgEAAglCQRVmDbpBDcoEdgEUAhhSQPlcqgEMAgzmQSmOCEYA+AIFSkEd4KoBKAIMl
kEN4VIBHAIIwgEMAAJBDYX6QQniBKIBDAIJvkEB4P4BCAId8kEh4CoBAAIJagEgAdJBDToN4gEMAAJBDeINukEVZgROAQwCCepBDaoFSgEUAh2
aQPnSCUIBDAIEokEB0g0OAPgALkD5nfoBAAIJ5kENuKoA+AIMQkEJ0P4BDAIcRkD5kg2OAQgAMkEBogm+APgBpkD5oaYBAAIMEkEVdgz2APgAA
kENfgUiARQCGH4BDAIM4kEBig26AQACDWZBDcIJlkENmFYBDAGmQQmxUgEMAg2OQQHg0gEIAh3GQSHYVgEAAgmWASAAAkEhngT2ASACDBJBDeI
RCkDwpgXKAQwCCRZA7S36APACCHJBDQXOAOwCDOZBIeEmAQwCCHZBIawqASACBcoBIAIJlkENrhCGQRV1fgEMAhA6QQ2SBUoBFAIkCgEMAAP8v
AE1UcmsAAASiAP8DDUFjY29tcGFuaW1lbnQAwQCBfJE3bACROzCDbZE5LwCRPCULgTsAg0OBNwAAkTdlNIE5AACBPAALkTs4gySRQGtUkT0tgj
yBNwBUkT5UFYFAABWBPQB+gTsAhh2BPgAAkTwkgw+BPAA1kTwhg2SRPm1ogTwAgw+RQDZpkTwogwWRN2MAkTs2P4E8AAqBQACGXoE+AACBOwAK
kTkuNYE3AIMukUA8NYE5AACRNyGDLpE+R3OBNwAAkTcegXOBQABpkTluAJFARwCRPEMfgTcAVIE+AIMPkTdeAJE+WiqBQAA/kToyFYE8AAuBOQ
CLH4E3AACBPgAKgToAIJE/eACRRUSCWoE/AAqBRQAAkT94AJFFNQCRSHd0kT5iAJFHdmmBRQAfgUgASoE/AIFnkTsgAJFAKHOBRwCCe5E+eCCB
PgAfkTwmSoE7AINDkTdmVIE8AEmBQACBE5E7MIZ+gTcAAIE7AAqRN2EAkTtSAJFHRgCRSmsLgT4AgwSBSgAAkUpfSYFHACCRPCUAkUxyAJE5Lw
qBSgAVgTsAgy+BNwAAkTdqAJE7RgCRSmMKgTkAFYE8ACCBTACDDpFAZwCRT3gqkT1BAJFJMQuBSgCCe4E3AAqBSQAqkTlEAJE+awCRTmwVgT0A
KoFAACCBTwBpgTsAhX6BOQAKgT4AAJE5YwCRSnIVgU4AgjuBOQAqkTlZAJFKaAuBSgBqkUxzAJE8IhWBSgCBPZE3J4F8gTkAAJE5PwqBNwAVkU
pqAJFCJQuBTAA/gTwAgm+BOQAfkV05AJFRdQCROUIggUoACpE8L4IggUIAc5E3SACRPlwAkTswAJFPcSCBPAAVgVEAVIFdAAqBOQCGCoE7ACCR
PGkAkTlAAJE+WgCRSmcKgT4AAIFPAH6BNwCBXYE8AACRPHMAkUpgKoFKAFOBOQAAkTtAAJFDLwCRVngAkTcvgROBPgCBE4E8AIE9gTsAC5E7XA
CRQFsAkUduAJE+NgCRU10VgUoAgSiBVgCCEoFAAAqROWgAkUBNAJE8PgCRT2YLgUMACoFHAACBPgALgTsACoFTADWBNwCBfIFAAAqBOQAAkTlj
AJFAWQCRT2wVgU8AaZE3UQCRPmMAkU5mH4FAAEqBOQAVgTwAKoFPAIMPkTpMAJFMcDSBTgCFDIE+AIFdgUwAfYE6AAuROWAAkTxDAJFUYBWBNw
CDWJE3OACRPkEAkUM5AJFHdQCRU01KgVQAgR2BOQAAgTwAgWeROzwAkU94IIFDAFOBPgAqgVMASoE3AIIcgUcAP5FINl+BOwAAgU8AgwSRRzt0
gUgAgnqRNyKBUYFHAIJbkTxVAJE/agCROTwAkVRWH4E3AII8gT8AC5E/dgCRVE8VgVQAaZE+ZACRNzkAkUM+AJFHZwCRU09egVQAC4E5AD+BPA
AKgT8AgjGBPgAAkT5xAJE7JgCRT3QUgUMAgROBUwBUgTcAghGBPgAVgUcAAJE5VgCRPngAkVFjKoE7AAuBTwCBR5E8M4JxgT4AAJE3SQCROzcA
kT5oAJFPdx+BPAAggVEAKoE5AIlrgTcAAIE7AACBPgAAgU8AAP8vAE1UcmsAAAH5AP8DBEJhc3MAwgCNGpI0eINkkjJ4gXyCNACFP4IyAAqSMn
R+kjY0ghGCNgCEGYIyAACSMnRekjYkgxmCMgAAkjJhaYI2AIc9gjIAgnmSNXiCW4I1AACSNXWBCJI0aYFIgjUAghCCNAALkjRshjSCNACYbpIy
eIkDgjIAhQGSK1FUkjIngjCCMgB0kjAhg2OCMABJkjIlgm+SKCwAkjRoNYIyAIEUgisAghuSJkQAkjJpgTOCKAAfgjQAhXSCMgAKkjJeAJIwJA
CSNimCeoImAACCNgAAkiYxFYIwAGCSLTMAkjAqgTKCLQCBfIIyABWSMlwqkjY0g1iSNCUggjAAJII2AIJ5kitNaYI0AIE9giYAhReSKUcAkjVw
CoIrAF+CMgAAkjIwgXyCNQAAkjVnfZIoNACSNFsqgjUAaYIyAFSCKQCFYJItdYEegigAgUeCNAAAgi0AAJItZACSNDd+kis7foI0ACqCLQCLPo
IrAIcxkjQ7hEKSMCw/kiQmgQmCNACCb5IvMgCSIzQggjAACoIkAINOkisySYIvAIEJgiMAgXySMEoAkjN0KoIrAGqCMACBUoIzAACSM25+kjJz
gjCCMwCBM4IyAACSMnEAkjQshCGCMgAAkiYrAJIycIRtgjQAAJIrW4IbgiYAiDmCMgAAgisAAP8vAA==
`.replace(/\s+/g, '');

function base64Bytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function parseMidi(bytes) {
  let p = 0;
  const u16 = () => (bytes[p++] << 8) | bytes[p++];
  const u32 = () => ((bytes[p++] << 24) | (bytes[p++] << 16) | (bytes[p++] << 8) | bytes[p++]) >>> 0;
  const str4 = () => String.fromCharCode(bytes[p++], bytes[p++], bytes[p++], bytes[p++]);

  if (str4() !== 'MThd') throw new Error('Not a MIDI file');
  const headerLen = u32();
  const format = u16();
  const nTracks = u16();
  const division = u16() || 480;
  p += Math.max(0, headerLen - 6);

  const tempos = [];
  const raw = [];

  for (let ti = 0; ti < nTracks; ti++) {
    if (p + 8 > bytes.length) break;
    const id = str4();
    const len = u32();
    const end = p + len;
    if (id !== 'MTrk') { p = end; continue; }

    let tick = 0;
    let running = 0;
    const open = new Map();

    while (p < end) {
      let delta = 0, b;
      do {
        b = bytes[p++];
        delta = (delta << 7) | (b & 0x7f);
      } while (b & 0x80);
      tick += delta;

      let status = bytes[p];
      if (status & 0x80) p++;
      else status = running;

      if (!status) break;

      if (status === 0xff) {
        const type = bytes[p++];
        let l = 0;
        do {
          b = bytes[p++];
          l = (l << 7) | (b & 0x7f);
        } while (b & 0x80);
        if (type === 0x51 && l === 3) {
          tempos.push({ tick, us: (bytes[p] << 16) | (bytes[p + 1] << 8) | bytes[p + 2] });
        }
        p += l;
        continue;
      }
      if (status === 0xf0 || status === 0xf7) {
        let l = 0;
        do {
          b = bytes[p++];
          l = (l << 7) | (b & 0x7f);
        } while (b & 0x80);
        p += l;
        continue;
      }

      running = status;
      const hi = status & 0xf0;
      const ch = status & 0x0f;

      if (hi === 0x90 || hi === 0x80) {
        const pitch = bytes[p++];
        const vel = bytes[p++];
        const key = ch + ':' + pitch;
        if (hi === 0x90 && vel > 0) {
          if (!open.has(key)) open.set(key, []);
          open.get(key).push({ tick, pitch, vel, ch, track: ti });
        } else {
          const arr = open.get(key);
          if (arr && arr.length) {
            const n = arr.shift();
            raw.push({ ...n, dur: Math.max(1, tick - n.tick) });
          }
        }
      } else if (hi === 0xa0 || hi === 0xb0 || hi === 0xe0) {
        p += 2;
      } else if (hi === 0xc0 || hi === 0xd0) {
        p += 1;
      } else {
        p += 1;
      }
    }

    for (const arr of open.values()) {
      for (const n of arr) raw.push({ ...n, dur: Math.max(1, tick - n.tick) });
    }
    p = end;
  }

  tempos.sort((a, b) => a.tick - b.tick);
  if (!tempos.length || tempos[0].tick > 0) tempos.unshift({ tick: 0, us: 500000 });

  function secAt(tick) {
    let sec = 0, lastTick = 0, us = tempos[0].us;
    for (const tm of tempos) {
      if (tm.tick > tick) break;
      sec += (tm.tick - lastTick) / division * (us / 1e6);
      lastTick = tm.tick;
      us = tm.us;
    }
    sec += (tick - lastTick) / division * (us / 1e6);
    return sec;
  }

  const notes = raw.map(n => ({
    time: secAt(n.tick),
    dur: Math.max(0.05, secAt(n.tick + n.dur) - secAt(n.tick)),
    pitch: n.pitch,
    vel: n.vel,
    track: n.track
  })).sort((a, b) => a.time - b.time);

  const endTick = raw.reduce((m, n) => Math.max(m, n.tick + n.dur), 0);
  return { notes, length: secAt(endTick) + 0.25, format, division };
}

const Snd = (() => {
  let ctx = null;
  let master, musicGain, sfxGain, reverb, wet;
  let midi = null;
  let timer = null;
  let playing = false;
  let muted = false;
  let nextNote = 0;
  let loopStart = 0;
  let notePlays = 0;
  // Buffer through brief gameplay stalls without queuing an entire loop.
  const LOOKAHEAD = 2.5;
  const TICK_MS = 60;

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
    } catch (e) {
      return false;
    }

    master = ctx.createGain();
    master.gain.value = .9;

    // Gentle limiter: lots of overlapping triangle waves + reverb can clip,
    // and clipping is exactly what a "glitch" sounds like.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -16;
    limiter.knee.value = 18;
    limiter.ratio.value = 5;
    limiter.attack.value = .004;
    limiter.release.value = .22;
    master.connect(limiter);
    limiter.connect(ctx.destination);

    musicGain = ctx.createGain();
    musicGain.gain.value = .5;
    musicGain.connect(master);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = .85;
    sfxGain.connect(master);

    // dreamy little reverb
    reverb = ctx.createConvolver();
    reverb.buffer = makeImpulse(1.9, 2.6);
    wet = ctx.createGain();
    wet.gain.value = .18;
    reverb.connect(wet);
    wet.connect(musicGain);

    try {
      midi = parseMidi(base64Bytes(MIDI_B64));
    } catch (e) {
      console.warn('Could not read HBD.mid', e);
      midi = null;
    }

    try { muted = localStorage.getItem('bd_muted') === '1'; } catch (e) { }
    if (muted) master.gain.value = 0;

    // Catch up immediately after the browser pauses/resumes audio or the tab.
    ctx.addEventListener('statechange', () => {
      if (ctx.state === 'running' && playing) scheduleAhead();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && playing) scheduleAhead();
    });
    return true;
  }

  function makeImpulse(seconds, decay) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  function unlock() {
    if (!init()) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => { });
  }

  function scheduleAhead() {
    if (!playing || !ctx || !midi) return;
    // Never queue notes while the context is suspended. Otherwise a blocked
    // autoplay resume can pile up several loops and dump them all at once.
    if (ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const horizon = now + LOOKAHEAD;
    let guard = 0;
    while (guard++ < 8) {
      while (nextNote < midi.notes.length) {
        const n = midi.notes[nextNote];
        const t = loopStart + n.time;
        if (t > horizon) return;
        if (t >= now - .04) playNote(n, t);
        nextNote++;
      }
      loopStart += midi.length;
      nextNote = 0;
      if (loopStart > horizon) return;
    }
  }

  function playNote(n, t) {
    if (!ctx) return;
    notePlays++;
    const isMel = n.track === 1;
    const isAcc = n.track === 2;
    const isBass = n.track === 3;
    if (!isMel && !isAcc && !isBass) return;

    const dur = Math.max(.07, Math.min(2.6, n.dur * .96));
    const vel = n.vel / 127;
    const vol = (isMel ? .125 : isBass ? .085 : .042) * vel;
    const freq = 440 * Math.pow(2, (n.pitch - 69) / 12);

    const env = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = isBass ? 620 : isMel ? 3400 : 1700;
    filter.Q.value = .4;

    env.gain.setValueAtTime(.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.max(.0002, vol), t + .014);
    env.gain.exponentialRampToValueAtTime(Math.max(.0002, vol * .68), t + dur * .55);
    env.gain.exponentialRampToValueAtTime(.0001, t + dur);

    const o1 = ctx.createOscillator();
    o1.type = isBass ? 'sine' : 'triangle';
    o1.frequency.value = freq;

    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq * 2;
    o2.detune.value = isMel ? 5 : 0;

    const o2g = ctx.createGain();
    o2g.gain.value = isMel ? .22 : .08;

    o1.connect(filter);
    o2.connect(o2g);
    o2g.connect(filter);
    filter.connect(env);
    env.connect(musicGain);
    env.connect(reverb);

    // Release the node graph once the voice is done so long sessions don't
    // accumulate thousands of connected oscillators.
    o1.onended = () => {
      try {
        o1.disconnect();
        o2.disconnect();
        o2g.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch (e) { }
    };

    o1.start(t);
    o1.stop(t + dur + .06);
    o2.start(t);
    o2.stop(t + dur + .06);
  }

  function startMusic() {
    unlock();
    if (!ctx || !midi || playing) return;
    playing = true;
    nextNote = 0;
    loopStart = ctx.currentTime + .18;
    scheduleAhead();
    timer = setInterval(scheduleAhead, TICK_MS);
  }

  function stopMusic() {
    playing = false;
    if (timer) clearInterval(timer);
    timer = null;
    nextNote = 0;
  }

  function toggleMute() {
    muted = !muted;
    if (ctx) master.gain.setTargetAtTime(muted ? 0 : .9, ctx.currentTime, .04);
    try { localStorage.setItem('bd_muted', muted ? '1' : '0'); } catch (e) { }
    return muted;
  }

  function tone(freq, dur, type = 'sine', vol = .05, slide = 0, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const e = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    e.gain.setValueAtTime(.0001, t);
    e.gain.exponentialRampToValueAtTime(Math.max(.0002, vol), t + .008);
    e.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(e);
    e.connect(sfxGain);
    o.start(t);
    o.stop(t + dur + .03);
  }

  function noise(dur = .2, vol = .04, freq = 1200) {
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = .7;
    const e = ctx.createGain();
    e.gain.setValueAtTime(vol, ctx.currentTime);
    e.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + dur);
    src.connect(f); f.connect(e); e.connect(sfxGain);
    src.start();
  }

  const sfx = {
    click: () => tone(640, .04, 'sine', .018, 900),
    pop: () => tone(330, .09, 'triangle', .045, 780),
    coin: () => { tone(880, .08, 'sine', .045); tone(1320, .12, 'sine', .035, 0, .055); },
    star: () => { tone(1047, .08, 'sine', .04); tone(1319, .09, 'sine', .035, 0, .06); tone(1568, .14, 'sine', .03, 0, .12); },
    bad: () => { tone(170, .22, 'triangle', .055, 80); noise(.16, .03, 300); },
    win: () => {
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .32, 'triangle', .055, 0, i * .11));
      setTimeout(() => { tone(1568, .5, 'sine', .04); tone(2093, .5, 'sine', .025, 0, .05); }, 560);
    },
    flap: () => { tone(360, .07, 'triangle', .03, 620); noise(.06, .012, 900); },
    whoosh: () => noise(.22, .035, 700),
    engine: () => tone(90, .18, 'sawtooth', .018, 120),
    heartbeat: () => { tone(120, .12, 'sine', .05, 80); tone(100, .16, 'sine', .04, 70, .14); }
  };

  return {
    unlock,
    startMusic,
    stopMusic,
    toggleMute,
    sfx,
    get playing() { return playing; },
    get muted() { return muted; },
    get ready() { return !!ctx; },
    get debug() {
      return {
        state: ctx ? ctx.state : 'none',
        now: ctx ? ctx.currentTime : 0,
        playing,
        nextNote,
        loopStart,
        notePlays,
        lookahead: LOOKAHEAD
      };
    },
    get midiInfo() { return midi ? { notes: midi.notes.length, length: midi.length } : null; }
  };
})();

/* ---------------- art: backgrounds & mascots ---------------- */
const clouds = Array.from({ length: 7 }, (_, i) => ({
  x: rnd(0, VW),
  y: 80 + i * 118,
  s: rnd(.55, 1.15),
  v: rnd(7, 17),
  a: rnd(.28, .62)
}));
const twinkles = Array.from({ length: 22 }, () => ({
  x: rnd(0, VW), y: rnd(0, VH), r: rnd(1.2, 3.4), p: rnd(0, TAU), s: rnd(.8, 2.2)
}));
let artT = 0;

function updateArt(dt) {
  artT += dt;
  for (const c of clouds) {
    c.x += c.v * dt;
    if (c.x > VW + 110) { c.x = -110; c.y = rnd(60, VH - 120); c.s = rnd(.55, 1.15); }
  }
}

function drawCloud(ctx, x, y, s = 1, a = .55, color = '255,255,255') {
  ctx.fillStyle = `rgba(${color},${a})`;
  circ(ctx, x, y, 20 * s); ctx.fill();
  circ(ctx, x + 23 * s, y - 8 * s, 27 * s); ctx.fill();
  circ(ctx, x + 52 * s, y, 20 * s); ctx.fill();
  ctx.fillRect(x - 2 * s, y - 2 * s, 56 * s, 20 * s);
}

function drawSparkle(ctx, x, y, r, color = C.white, a = 1) {
  ctx.globalAlpha = a;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * .16, y - r * .16, x + r, y);
  ctx.quadraticCurveTo(x + r * .16, y + r * .16, x, y + r);
  ctx.quadraticCurveTo(x - r * .16, y + r * .16, x - r, y);
  ctx.quadraticCurveTo(x - r * .16, y - r * .16, x, y - r);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawDreamBG(ctx, top = '#ffd6e8', mid = '#d9c6ff', bot = '#a9dcff', options = {}) {
  const grd = ctx.createLinearGradient(0, 0, 0, VH);
  grd.addColorStop(0, top);
  grd.addColorStop(.56, mid);
  grd.addColorStop(1, bot);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, VW, VH);

  const glow = ctx.createRadialGradient(VW * .22, 120, 0, VW * .22, 120, 320);
  glow.addColorStop(0, 'rgba(255,255,255,.5)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VW, VH);

  for (const t of twinkles) {
    const a = .2 + .5 * (0.5 + 0.5 * Math.sin(artT * t.s + t.p));
    drawSparkle(ctx, t.x, t.y, t.r * 2.2, '#fff', a * .7);
  }

  if (options.clouds !== false) {
    for (const c of clouds) drawCloud(ctx, c.x, c.y, c.s, c.a);
  }
}

function drawBunting(ctx, y = 0, colors = [C.pink, C.gold, C.lilac, C.sky, C.mint, C.coral]) {
  ctx.strokeStyle = 'rgba(255,255,255,.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, y + 12);
  ctx.quadraticCurveTo(VW / 2, y + 34, VW + 10, y + 10);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const x = -10 + t * (VW + 20);
    const yy = y + 12 + Math.sin(t * Math.PI) * 20;
    ctx.fillStyle = colors[i % colors.length];
    ctx.globalAlpha = .9;
    ctx.beginPath();
    ctx.moveTo(x - 13, yy);
    ctx.lineTo(x + 13, yy);
    ctx.lineTo(x, yy + 26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHeart(ctx, x, y, s = 1, color = C.pink) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + 4 * s);
  ctx.bezierCurveTo(x - 10 * s, y - 4 * s, x - 8 * s, y - 12 * s, x, y - 6 * s);
  ctx.bezierCurveTo(x + 8 * s, y - 12 * s, x + 10 * s, y - 4 * s, x, y + 4 * s);
  ctx.fill();
}

function drawStarShape(ctx, x, y, r, points = 5, inner = .45) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rr = i % 2 ? r * inner : r;
    const a = -Math.PI / 2 + i * Math.PI / points;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawStar(ctx, x, y, r, filled = true, color = C.gold) {
  drawStarShape(ctx, x, y, r);
  if (filled) {
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.65)';
    ctx.lineWidth = Math.max(1, r * .12);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

/* ---------- mascots ---------- */
function drawCinnamoroll(ctx, x, y, s = 1, blink = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // tail
  ctx.fillStyle = '#ffffff';
  circ(ctx, 18, 12, 8); ctx.fill();

  // ears
  ctx.save();
  ctx.translate(-22, -6); ctx.rotate(-.48);
  ctx.fillStyle = '#ffffff'; ell(ctx, 0, 0, 9, 23); ctx.fill();
  ctx.fillStyle = '#f4d8e6'; ell(ctx, 0, 3, 4.5, 14); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(22, -6); ctx.rotate(.48);
  ctx.fillStyle = '#ffffff'; ell(ctx, 0, 0, 9, 23); ctx.fill();
  ctx.fillStyle = '#f4d8e6'; ell(ctx, 0, 3, 4.5, 14); ctx.fill();
  ctx.restore();

  // body
  ctx.fillStyle = '#ffffff'; ell(ctx, 0, 17, 20, 15); ctx.fill();

  // head
  ctx.fillStyle = '#ffffff'; circ(ctx, 0, 0, 25); ctx.fill();
  ctx.strokeStyle = 'rgba(180,150,190,.22)'; ctx.lineWidth = 1.5;
  circ(ctx, 0, 0, 25); ctx.stroke();

  // cheeks
  ctx.fillStyle = '#ffc0d8';
  ell(ctx, -15, 6, 6, 4); ctx.fill();
  ell(ctx, 15, 6, 6, 4); ctx.fill();

  // eyes
  ctx.fillStyle = '#4a6fa5';
  if (blink) {
    ctx.strokeStyle = '#4a6fa5'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, -3); ctx.lineTo(-6, -3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -3); ctx.lineTo(12, -3); ctx.stroke();
  } else {
    circ(ctx, -9, -3, 2.8); ctx.fill();
    circ(ctx, 9, -3, 2.8); ctx.fill();
    ctx.fillStyle = '#fff';
    circ(ctx, -8.2, -4, .9); ctx.fill();
    circ(ctx, 9.8, -4, .9); ctx.fill();
  }

  // nose + mouth
  ctx.fillStyle = '#e88aa8';
  ell(ctx, 0, 4, 2.2, 1.6); ctx.fill();
  ctx.strokeStyle = '#c97695'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-2.5, 6, 2.5, .1, Math.PI - .1); ctx.stroke();
  ctx.beginPath(); ctx.arc(2.5, 6, 2.5, .1, Math.PI - .1); ctx.stroke();

  ctx.restore();
}

function drawSnoopy(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // ear
  ctx.fillStyle = '#2f2530';
  ctx.save();
  ctx.translate(17, 4); ctx.rotate(.18);
  ell(ctx, 0, 0, 9, 24); ctx.fill();
  ctx.restore();

  // head
  ctx.fillStyle = '#ffffff';
  ell(ctx, 0, 0, 27, 24); ctx.fill();
  ctx.strokeStyle = 'rgba(80,60,90,.18)'; ctx.lineWidth = 1.5;
  ell(ctx, 0, 0, 27, 24); ctx.stroke();

  // snout
  ctx.fillStyle = '#ffffff';
  ell(ctx, -5, 9, 17, 11); ctx.fill();

  // nose
  ctx.fillStyle = '#2f2530';
  ell(ctx, -6, 4, 5.5, 4); ctx.fill();

  // eye
  ctx.fillStyle = '#2f2530';
  circ(ctx, 6, -5, 2.6); ctx.fill();
  ctx.fillStyle = '#fff';
  circ(ctx, 6.8, -5.8, .8); ctx.fill();

  // smile
  ctx.strokeStyle = '#2f2530'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-2, 9, 7, .15, Math.PI - .2); ctx.stroke();

  // collar
  ctx.fillStyle = '#e8579a';
  rr(ctx, -18, 18, 36, 8, 4); ctx.fill();
  ctx.fillStyle = C.gold;
  circ(ctx, 0, 25, 3.5); ctx.fill();

  ctx.restore();
}

function drawCapybara(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // ears
  ctx.fillStyle = '#8a5a3a';
  circ(ctx, -18, -17, 8); ctx.fill();
  circ(ctx, 18, -17, 8); ctx.fill();
  ctx.fillStyle = '#c98e63';
  circ(ctx, -18, -17, 4); ctx.fill();
  circ(ctx, 18, -17, 4); ctx.fill();

  // head
  ctx.fillStyle = '#a9744f';
  ell(ctx, 0, 2, 31, 27); ctx.fill();
  ctx.strokeStyle = 'rgba(80,45,25,.2)'; ctx.lineWidth = 1.5;
  ell(ctx, 0, 2, 31, 27); ctx.stroke();

  // snout
  ctx.fillStyle = '#c08a61';
  ell(ctx, 0, 13, 20, 13); ctx.fill();

  // eyes
  ctx.fillStyle = '#3a2518';
  circ(ctx, -10, -4, 3); ctx.fill();
  circ(ctx, 10, -4, 3); ctx.fill();
  ctx.fillStyle = '#fff';
  circ(ctx, -9, -5, .9); ctx.fill();
  circ(ctx, 11, -5, .9); ctx.fill();

  // nose
  ctx.fillStyle = '#5b3a26';
  ell(ctx, 0, 11, 4.5, 3); ctx.fill();

  // mouth
  ctx.strokeStyle = '#6b442c'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-4, 16, 4, .2, Math.PI - .2); ctx.stroke();
  ctx.beginPath(); ctx.arc(4, 16, 4, .2, Math.PI - .2); ctx.stroke();

  // little tuft
  ctx.strokeStyle = '#7d4f33'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -25); ctx.lineTo(-2, -31); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(3, -25); ctx.lineTo(6, -30); ctx.stroke();

  ctx.restore();
}

function drawTarantula(ctx, x, y, s = 1, wiggle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  const legColor = '#3b2340';
  ctx.strokeStyle = legColor;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 4; i++) {
      const yy = -8 + i * 7;
      const bend = Math.sin(artT * 5 + i + (side > 0 ? 1 : 0)) * 3 + wiggle;
      ctx.beginPath();
      ctx.moveTo(side * 10, yy);
      ctx.lineTo(side * (26 + i * 2), yy - 12 + i * 4 + bend);
      ctx.lineTo(side * (38 + i * 2), yy + 2 + i * 5 + bend);
      ctx.stroke();
    }
  }

  // abdomen
  ctx.fillStyle = '#4a2a5a';
  ell(ctx, 0, 9, 16, 18); ctx.fill();
  ctx.fillStyle = '#6b4a72';
  ell(ctx, 0, 4, 8, 7); ctx.fill();

  // head
  ctx.fillStyle = '#3b2340';
  circ(ctx, 0, -10, 11); ctx.fill();

  // eyes
  ctx.fillStyle = '#ffd166';
  circ(ctx, -4.5, -13, 2.2); ctx.fill();
  circ(ctx, 4.5, -13, 2.2); ctx.fill();
  ctx.fillStyle = '#fff';
  circ(ctx, -4, -13.8, .7); ctx.fill();
  circ(ctx, 5, -13.8, .7); ctx.fill();

  // cute bow
  ctx.fillStyle = '#ff7eb6';
  ctx.beginPath();
  ctx.moveTo(-4, -22); ctx.lineTo(-13, -27); ctx.lineTo(-13, -17); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(4, -22); ctx.lineTo(13, -27); ctx.lineTo(13, -17); ctx.closePath(); ctx.fill();
  circ(ctx, 0, -22, 2.8); ctx.fill();

  ctx.restore();
}

function drawCake(ctx, x, baseY, layers = 3, s = 1, withCandles = true) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);

  // stand
  ctx.fillStyle = 'rgba(90,50,90,.18)';
  ell(ctx, 0, 2, 72, 9); ctx.fill();
  ctx.fillStyle = '#f2dfe9';
  ell(ctx, 0, -2, 70, 8); ctx.fill();
  ctx.fillStyle = '#d9bfd0';
  rr(ctx, -5, -22, 10, 22, 4); ctx.fill();
  ctx.fillStyle = '#f2dfe9';
  ell(ctx, 0, 20, 26, 6); ctx.fill();

  const colors = ['#ffd6e7', '#fff3c4', '#d9c2ff', '#c8f0ff', '#ffc2c2', '#ffe3a3', '#e8d0ff'];
  for (let i = 0; i < layers; i++) {
    const w = 124 - i * 6;
    const h = 19;
    const y = -28 - (i + 1) * h;
    ctx.fillStyle = colors[i % colors.length];
    rr(ctx, -w / 2, y, w, h, 7); ctx.fill();
    // frosting
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    rr(ctx, -w / 2 + 5, y, w - 10, 5, 2.5); ctx.fill();
    // drips
    for (let d = 0; d < 3; d++) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      circ(ctx, -w / 2 + 18 + d * (w - 36) / 2, y + 5, 4); ctx.fill();
    }
    // sprinkles
    const sc = [C.pink, C.gold, C.sky, C.mint];
    for (let d = 0; d < 4; d++) {
      ctx.fillStyle = sc[(i + d) % sc.length];
      ctx.save();
      ctx.translate(-w / 2 + 16 + d * (w - 32) / 3, y + 12);
      ctx.rotate(d * .8 + i);
      ctx.fillRect(-2, -1, 4, 2);
      ctx.restore();
    }
  }

  if (withCandles) {
    const top = -28 - layers * 19;
    for (let i = -1; i <= 1; i++) {
      const cx = i * 28;
      ctx.fillStyle = i === 0 ? '#ff7eb6' : i < 0 ? '#b79cff' : '#8fd3ff';
      rr(ctx, cx - 3, top - 20, 6, 20, 3); ctx.fill();
      // stripe
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.fillRect(cx - 3, top - 13, 6, 3);
      // flame
      const fl = Math.sin(artT * 9 + i) * 2;
      ctx.fillStyle = '#ffd166';
      ell(ctx, cx, top - 26 + fl * .3, 4, 7 + fl * .2); ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ell(ctx, cx, top - 26 + fl * .3, 2, 4); ctx.fill();
    }
  }

  ctx.restore();
}

function drawChocolateCheesecake(ctx, x, baseY, s = 1, bites = 0) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(s, s);

  ctx.fillStyle = 'rgba(20,10,30,.18)';
  ell(ctx, 0, 3, 54, 7); ctx.fill();
  ctx.fillStyle = '#f2dfe9';
  ell(ctx, 0, 0, 52, 6); ctx.fill();

  const width = 92 * Math.max(0, 1 - bites / 4);
  if (width > 0) {
    const left = -46;
    const radius = Math.min(8, width / 2);
    ctx.fillStyle = '#6b3525';
    rr(ctx, left, -30, width, 26, Math.min(7, radius)); ctx.fill();
    ctx.fillStyle = '#f2dfb6';
    rr(ctx, left, -52, width, 28, radius); ctx.fill();
    ctx.fillStyle = '#4a211b';
    rr(ctx, left - 2, -57, width + 4, 11, Math.min(6, radius)); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const dx = left + width * (i + .5) / 5;
      ctx.beginPath();
      ctx.moveTo(dx - 3, -50);
      ctx.lineTo(dx + 3, -50);
      ctx.lineTo(dx + 1, -43 - (i % 2) * 4);
      ctx.quadraticCurveTo(dx, -40 - (i % 2) * 4, dx - 1, -43 - (i % 2) * 4);
      ctx.closePath();
      ctx.fill();
    }

    const candles = 3 - bites;
    for (let i = 0; i < candles; i++) {
      const cx = left + width * (i + 1) / (candles + 1);
      ctx.fillStyle = ['#ffd166', '#ff7eb6', '#b79cff'][i];
      rr(ctx, cx - 2.5, -76, 5, 20, 2.5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.fillRect(cx - 2.5, -69, 5, 3);
      const flicker = Math.sin(artT * 9 + i) * 1.5;
      ctx.fillStyle = '#ffd166';
      ell(ctx, cx, -81 + flicker, 3.5, 5.5); ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ell(ctx, cx, -81 + flicker, 1.5, 3); ctx.fill();
    }
  }

  ctx.restore();
}

function drawAffogato(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // saucer
  ctx.fillStyle = 'rgba(90,50,90,.16)';
  ell(ctx, 0, 23, 27, 6); ctx.fill();
  ctx.fillStyle = '#f2dfe9';
  ell(ctx, 0, 20, 25, 5); ctx.fill();

  // glass
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.beginPath();
  ctx.moveTo(-17, -2);
  ctx.lineTo(17, -2);
  ctx.lineTo(12, 20);
  ctx.lineTo(-12, 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,90,130,.35)'; ctx.lineWidth = 1.6; ctx.stroke();

  // coffee
  ctx.fillStyle = '#6b4226';
  ctx.beginPath();
  ctx.moveTo(-14, 5);
  ctx.lineTo(14, 5);
  ctx.lineTo(11, 18);
  ctx.lineTo(-11, 18);
  ctx.closePath();
  ctx.fill();

  // scoop
  ctx.fillStyle = '#fff3e2';
  circ(ctx, 0, -8, 16); ctx.fill();
  ctx.fillStyle = '#e8cba8';
  circ(ctx, -6, -10, 7); ctx.fill();
  // drizzle
  ctx.strokeStyle = '#8b5a3c'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-9, -16); ctx.quadraticCurveTo(0, -22, 9, -15);
  ctx.stroke();
  // cherry
  ctx.fillStyle = '#e8579a';
  circ(ctx, 4, -22, 3.5); ctx.fill();

  ctx.restore();
}

function drawPotato(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  ctx.fillStyle = '#c08a61';
  ell(ctx, 0, 0, 24, 18, -.18); ctx.fill();
  ctx.strokeStyle = 'rgba(100,60,30,.28)'; ctx.lineWidth = 1.6;
  ell(ctx, 0, 0, 24, 18, -.18); ctx.stroke();

  // spots
  ctx.fillStyle = 'rgba(120,75,40,.45)';
  circ(ctx, -10, -5, 2); ctx.fill();
  circ(ctx, 9, 4, 1.7); ctx.fill();
  circ(ctx, -3, 9, 1.5); ctx.fill();

  // face
  ctx.fillStyle = '#4a2a18';
  circ(ctx, -7, -2, 2.2); ctx.fill();
  circ(ctx, 7, -2, 2.2); ctx.fill();
  ctx.strokeStyle = '#6b442c'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 4, 5, .2, Math.PI - .2); ctx.stroke();

  // little leaf
  ctx.fillStyle = '#7fbf7a';
  ctx.save();
  ctx.translate(14, -15); ctx.rotate(.5);
  ell(ctx, 0, 0, 6, 3); ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawDress(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // dupatta (flowing scarf)
  ctx.strokeStyle = 'rgba(255,209,102,.85)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2, -34);
  ctx.quadraticCurveTo(34, -28, 26, 12);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // skirt / lehenga
  const grd = ctx.createLinearGradient(0, -6, 0, 30);
  grd.addColorStop(0, '#e8579a');
  grd.addColorStop(1, '#a83272');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.moveTo(-11, -6);
  ctx.lineTo(11, -6);
  ctx.lineTo(26, 28);
  ctx.lineTo(-26, 28);
  ctx.closePath();
  ctx.fill();

  // gold hem
  ctx.strokeStyle = C.gold; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-25, 26); ctx.lineTo(25, 26); ctx.stroke();
  // pattern
  ctx.fillStyle = 'rgba(255,209,102,.75)';
  for (let i = -2; i <= 2; i++) {
    circ(ctx, i * 8, 14 + Math.abs(i) * 2, 2); ctx.fill();
  }

  // blouse
  ctx.fillStyle = '#ffd6e7';
  rr(ctx, -10, -26, 20, 22, 7); ctx.fill();
  ctx.strokeStyle = C.gold; ctx.lineWidth = 2;
  rr(ctx, -10, -26, 20, 22, 7); ctx.stroke();

  // necklace
  ctx.strokeStyle = C.gold; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, -24, 6, .2, Math.PI - .2); ctx.stroke();
  ctx.fillStyle = C.gold;
  circ(ctx, 0, -18, 2); ctx.fill();

  ctx.restore();
}

function drawLambo(ctx, x, y, s = 1, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(s, s);

  // shadow
  ctx.fillStyle = 'rgba(60,30,60,.18)';
  ell(ctx, 0, 15, 44, 8); ctx.fill();

  // body
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(-44, 6);
  ctx.lineTo(-36, -7);
  ctx.lineTo(-6, -12);
  ctx.lineTo(12, -9);
  ctx.lineTo(34, -5);
  ctx.lineTo(46, 3);
  ctx.lineTo(40, 10);
  ctx.lineTo(-40, 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,100,20,.35)'; ctx.lineWidth = 1.5; ctx.stroke();

  // windshield
  ctx.fillStyle = '#5b7fa8';
  ctx.beginPath();
  ctx.moveTo(-12, -9);
  ctx.lineTo(4, -8);
  ctx.lineTo(12, -3);
  ctx.lineTo(-14, -3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath();
  ctx.moveTo(-10, -8);
  ctx.lineTo(-2, -8);
  ctx.lineTo(-6, -4);
  ctx.closePath();
  ctx.fill();

  // side vent
  ctx.strokeStyle = 'rgba(120,80,20,.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(16, 1); ctx.lineTo(26, 1); ctx.stroke();

  // wheels
  ctx.fillStyle = '#2f2530';
  circ(ctx, -26, 10, 8); ctx.fill();
  circ(ctx, 26, 10, 8); ctx.fill();
  ctx.fillStyle = '#b8b0c0';
  circ(ctx, -26, 10, 3.5); ctx.fill();
  circ(ctx, 26, 10, 3.5); ctx.fill();

  // headlight
  ctx.fillStyle = '#fff3c4';
  ell(ctx, 42, 2, 4, 3); ctx.fill();

  ctx.restore();
}

function drawLamboTop(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // shadow
  ctx.fillStyle = 'rgba(20,10,30,.3)';
  ell(ctx, 0, 4, 31, 46); ctx.fill();

  // wheels
  ctx.fillStyle = '#1d1522';
  rr(ctx, -34, -30, 8, 18, 4); ctx.fill();
  rr(ctx, 26, -30, 8, 18, 4); ctx.fill();
  rr(ctx, -34, 14, 8, 18, 4); ctx.fill();
  rr(ctx, 26, 14, 8, 18, 4); ctx.fill();

  // body
  const grd = ctx.createLinearGradient(-28, 0, 28, 0);
  grd.addColorStop(0, '#f2b93e');
  grd.addColorStop(.5, '#ffe08a');
  grd.addColorStop(1, '#e0a52e');
  ctx.fillStyle = grd;
  rr(ctx, -27, -42, 54, 84, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,20,.4)'; ctx.lineWidth = 1.5;
  rr(ctx, -27, -42, 54, 84, 18); ctx.stroke();

  // windshield / cockpit
  ctx.fillStyle = '#4a6fa5';
  rr(ctx, -20, -30, 40, 26, 10); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  rr(ctx, -16, -27, 14, 9, 4); ctx.fill();

  // Snoopy at the wheel (top-down: floppy ears, white head, red collar)
  ctx.fillStyle = '#2f2530';
  ctx.save();
  ctx.translate(-9, -17); ctx.rotate(-.35);
  ell(ctx, 0, 0, 4.5, 9); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(9, -17); ctx.rotate(.35);
  ell(ctx, 0, 0, 4.5, 9); ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ell(ctx, 0, -17, 10, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(80,60,90,.28)'; ctx.lineWidth = 1.2;
  ell(ctx, 0, -17, 10, 11); ctx.stroke();

  // muzzle + nose
  ctx.fillStyle = '#ffffff';
  ell(ctx, 0, -22, 6.5, 5.5); ctx.fill();
  ctx.fillStyle = '#2f2530';
  ell(ctx, 0, -25.5, 2.8, 2.2); ctx.fill();

  // eyes
  circ(ctx, -4, -21, 1.7); ctx.fill();
  circ(ctx, 4, -21, 1.7); ctx.fill();
  ctx.fillStyle = '#ffffff';
  circ(ctx, -3.4, -21.6, .5); ctx.fill();
  circ(ctx, 4.6, -21.6, .5); ctx.fill();

  // collar
  ctx.fillStyle = '#e8579a';
  rr(ctx, -8, -9, 16, 4.5, 2.2); ctx.fill();
  ctx.fillStyle = C.gold;
  circ(ctx, 0, -7, 1.8); ctx.fill();

  // rear window
  ctx.fillStyle = '#3d5c85';
  rr(ctx, -17, 24, 34, 12, 6); ctx.fill();

  // spoiler
  ctx.fillStyle = '#2f2530';
  rr(ctx, -32, 34, 64, 7, 3); ctx.fill();
  ctx.fillRect(-24, 30, 5, 7);
  ctx.fillRect(19, 30, 5, 7);

  // headlights
  ctx.fillStyle = '#fff3c4';
  ell(ctx, -16, -38, 5, 3); ctx.fill();
  ell(ctx, 16, -38, 5, 3); ctx.fill();

  ctx.restore();
}

function drawSnoopyPlane(ctx, x, y, s = 1, tilt = 0, inv = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(s, s);
  if (inv) ctx.globalAlpha = .55 + .35 * Math.sin(artT * 22);

  // shadow
  ctx.fillStyle = 'rgba(50,30,70,.12)';
  ell(ctx, 0, 26, 46, 8); ctx.fill();

  // lower wing
  ctx.fillStyle = '#e0a52e';
  rr(ctx, -16, 8, 52, 11, 5); ctx.fill();
  // upper wing
  ctx.fillStyle = '#ffd166';
  rr(ctx, -12, -28, 46, 11, 5); ctx.fill();
  ctx.fillStyle = 'rgba(120,80,20,.4)';
  ctx.fillRect(-10, -26, 42, 2);

  // body
  ctx.fillStyle = '#ffd166';
  ell(ctx, 0, -2, 43, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,20,.4)'; ctx.lineWidth = 1.5;
  ell(ctx, 0, -2, 43, 14); ctx.stroke();

  // tail
  ctx.fillStyle = '#e0a52e';
  ctx.beginPath();
  ctx.moveTo(-34, -6);
  ctx.lineTo(-52, -20);
  ctx.lineTo(-46, -2);
  ctx.closePath();
  ctx.fill();

  // propeller
  const spin = Math.sin(artT * 38) * 12;
  ctx.strokeStyle = 'rgba(80,50,20,.65)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(44, -8 + spin);
  ctx.lineTo(44, 8 - spin);
  ctx.stroke();
  ctx.fillStyle = '#6b4a72';
  circ(ctx, 44, 0, 3); ctx.fill();

  // Snoopy head
  ctx.save();
  ctx.translate(-8, -20);
  // aviator cap
  ctx.fillStyle = '#7d4f33';
  ctx.beginPath();
  ctx.arc(0, 0, 16, Math.PI, TAU);
  ctx.closePath();
  ctx.fill();
  // ear
  ctx.fillStyle = '#2f2530';
  ctx.save(); ctx.translate(12, 2); ctx.rotate(.2); ell(ctx, 0, 0, 5, 14); ctx.fill(); ctx.restore();
  // face
  ctx.fillStyle = '#fff';
  circ(ctx, 0, 0, 14); ctx.fill();
  ctx.fillStyle = '#2f2530';
  ell(ctx, -4, 3, 4, 3); ctx.fill();
  circ(ctx, 4, -2, 2); ctx.fill();
  // goggles
  ctx.strokeStyle = '#3b2340'; ctx.lineWidth = 2;
  circ(ctx, 4, -2, 4.5); ctx.stroke();
  ctx.fillStyle = 'rgba(143,211,255,.55)';
  circ(ctx, 4, -2, 3.6); ctx.fill();
  // scarf
  ctx.fillStyle = '#e8579a';
  ctx.beginPath();
  ctx.moveTo(-8, 13); ctx.lineTo(8, 13); ctx.lineTo(2, 19); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#e8579a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, 14);
  ctx.quadraticCurveTo(-22, 18, -30, 8 + Math.sin(artT * 8) * 3);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawCinnamorollRoll(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 34);
  glow.addColorStop(0, 'rgba(255,255,255,.7)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  circ(ctx, 0, 0, 34); ctx.fill();
  drawCinnamoroll(ctx, 0, 0, .62);
  ctx.restore();
}

/* ---------- items ---------- */
const ITEM_TYPES = ['cake', 'affogato', 'potato', 'dress', 'lambo', 'heart', 'tarantula'];

function drawItem(ctx, type, x, y, s = 1, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  switch (type) {
    case 'cake': {
      // a single cake layer / slice
      ctx.fillStyle = 'rgba(80,40,80,.12)';
      ell(ctx, 0, 15, 22, 5); ctx.fill();
      ctx.fillStyle = '#ffd6e7';
      rr(ctx, -22, -10, 44, 22, 8); ctx.fill();
      ctx.fillStyle = '#fff';
      rr(ctx, -22, -10, 44, 7, 4); ctx.fill();
      ctx.fillStyle = '#fff';
      circ(ctx, -14, 1, 3.5); ctx.fill();
      circ(ctx, -2, 4, 3); ctx.fill();
      circ(ctx, 11, 1, 3.2); ctx.fill();
      ctx.fillStyle = '#e8579a';
      circ(ctx, 0, -13, 4); ctx.fill();
      ctx.strokeStyle = '#5b8a4a'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(3, -21); ctx.stroke();
      break;
    }
    case 'affogato': drawAffogato(ctx, 0, 0, .78); break;
    case 'potato': drawPotato(ctx, 0, 0, .82); break;
    case 'dress': drawDress(ctx, 0, 0, .78); break;
    case 'lambo': drawLambo(ctx, 0, 0, .55); break;
    case 'heart': {
      drawHeart(ctx, 0, 0, 2.2, C.pink);
      drawHeart(ctx, 0, 0, 1.3, '#ffd6e7');
      break;
    }
    case 'tarantula': drawTarantula(ctx, 0, 0, .78); break;
  }
  ctx.restore();
}

/* ---------------- save data & screens ---------------- */
const screens = {};
let state = 'name';
let fade = 0;
let playerName = 'Birthday Star';
let introFromHub = false;
let congratsOpen = false;
let congratsShown = false;

const stars = { cake: false, ttt: false, fly: false, race: false };
const GAME_KEYS = ['cake', 'ttt', 'fly', 'race'];

function loadSave() {
  try {
    const rawStars = JSON.parse(localStorage.getItem('bd_stars') || '{}');
    for (const k of GAME_KEYS) stars[k] = !!rawStars[k];
    const n = localStorage.getItem('bd_name');
    if (n) playerName = n;
  } catch (e) { }
}
function saveStars() {
  try { localStorage.setItem('bd_stars', JSON.stringify(stars)); } catch (e) { }
}
function starCount() { return GAME_KEYS.filter(k => stars[k]).length; }
function award(key) {
  if (!stars[key]) {
    stars[key] = true;
    saveStars();
    fx.flash = .7;
    if (starCount() === 4 && !congratsShown) {
      // Let the game's own win burst land before the popup slides in.
      setTimeout(() => {
        if (starCount() === 4 && !congratsShown) showCongrats();
      }, 700);
    }
  }
}
function resetProgress() {
  for (const k of GAME_KEYS) stars[k] = false;
  saveStars();
  congratsShown = false;
  hideCongrats();
}

function go(next) {
  if (state === next) return;
  screens[state]?.exit?.();
  state = next;
  clickables.length = 0;
  fx.toastT = 0;
  fade = 1;
  screens[next]?.enter?.();
}

/* ---------------- UI helpers ---------------- */
function panel(ctx, x, y, w, h, fill = C.cream, r = 28) {
  shadowOn(ctx, 'rgba(40,15,50,.32)', 30, 0, 16);
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  shadowOff(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, r);
  ctx.stroke();
}

function dimScreen(ctx, a = .58) {
  ctx.fillStyle = `rgba(43,26,61,${a})`;
  ctx.fillRect(0, 0, VW, VH);
}

function button(ctx, o) {
  const x = o.x, y = o.y, w = o.w, h = o.h;
  const disabled = !!o.disabled;
  const hov = !disabled && inside(x, y, w, h);
  const color = o.color || C.pinkDeep;
  const textColor = o.textColor || '#fff';
  const size = o.size || 18;
  const r = o.r ?? Math.min(h / 2, 18);

  ctx.save();
  ctx.translate(0, hov ? -2 : 0);
  shadowOn(ctx, disabled ? 'transparent' : 'rgba(70,25,70,.26)', hov ? 18 : 11, 0, hov ? 9 : 6);
  rr(ctx, x, y, w, h, r);
  if (o.gradient) {
    const gg = ctx.createLinearGradient(x, y, x + w, y + h);
    o.gradient.forEach((col, i) => gg.addColorStop(i / Math.max(1, o.gradient.length - 1), col));
    ctx.fillStyle = gg;
  } else {
    ctx.fillStyle = disabled ? '#d9c9df' : color;
  }
  ctx.fill();
  shadowOff(ctx);

  if (!disabled) {
    const gl = ctx.createLinearGradient(x, y, x, y + h);
    gl.addColorStop(0, 'rgba(255,255,255,.22)');
    gl.addColorStop(.55, 'rgba(255,255,255,0)');
    gl.addColorStop(1, 'rgba(0,0,0,.07)');
    rr(ctx, x, y, w, h, r);
    ctx.fillStyle = gl;
    ctx.fill();
  }
  if (hov) {
    rr(ctx, x, y, w, h, r);
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    ctx.fill();
  }

  if (o.icon) {
    o.icon(ctx, x + 28, y + h / 2, h * .42, textColor);
    txt(ctx, o.label, x + w / 2 + 10, y + h / 2 + .5, size, textColor, 'center', 800);
  } else {
    txt(ctx, o.label, x + w / 2, y + h / 2 + .5, size, textColor, 'center', 800);
  }

  if (o.sub) txt(ctx, o.sub, x + w / 2, y + h - 10, 11, 'rgba(255,255,255,.75)', 'center', 600);
  ctx.restore();

  if (!disabled) clickables.push({ x, y, w, h, onClick: o.onClick });
}

function iconButton(ctx, o) {
  const r = o.r || 20;
  const hov = inside(o.x - r, o.y - r, r * 2, r * 2);
  ctx.save();
  ctx.translate(0, hov ? -1 : 0);
  shadowOn(ctx, 'rgba(60,25,70,.2)', 10, 0, 4);
  circ(ctx, o.x, o.y, r);
  ctx.fillStyle = o.bg || 'rgba(255,255,255,.72)';
  ctx.fill();
  shadowOff(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,.8)';
  ctx.lineWidth = 1.5;
  circ(ctx, o.x, o.y, r);
  ctx.stroke();
  drawIcon(ctx, o.icon, o.x, o.y, r * .95, o.color || C.ink);
  ctx.restore();
  clickables.push({ x: o.x - r, y: o.y - r, w: r * 2, h: r * 2, onClick: o.onClick });
}

function drawIcon(ctx, name, x, y, size, color = C.ink) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, size * .12);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (name === 'back') {
    ctx.beginPath();
    ctx.moveTo(size * .22, 0);
    ctx.lineTo(-size * .28, 0);
    ctx.moveTo(-size * .08, -size * .26);
    ctx.lineTo(-size * .34, 0);
    ctx.lineTo(-size * .08, size * .26);
    ctx.stroke();
  } else if (name === 'sound' || name === 'mute') {
    ctx.beginPath();
    ctx.moveTo(-size * .32, -size * .12);
    ctx.lineTo(-size * .14, -size * .12);
    ctx.lineTo(size * .04, -size * .3);
    ctx.lineTo(size * .04, size * .3);
    ctx.lineTo(-size * .14, size * .12);
    ctx.lineTo(-size * .32, size * .12);
    ctx.closePath();
    ctx.fill();
    if (name === 'sound') {
      ctx.beginPath();
      ctx.arc(size * .06, 0, size * .2, -.8, .8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(size * .06, 0, size * .36, -.8, .8);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(size * .2, -size * .22);
      ctx.lineTo(size * .48, size * .22);
      ctx.moveTo(size * .48, -size * .22);
      ctx.lineTo(size * .2, size * .22);
      ctx.stroke();
    }
  } else if (name === 'pencil') {
    ctx.save();
    ctx.rotate(-.7);
    ctx.fillRect(-size * .1, -size * .32, size * .2, size * .48);
    ctx.beginPath();
    ctx.moveTo(-size * .1, size * .16);
    ctx.lineTo(size * .1, size * .16);
    ctx.lineTo(0, size * .36);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (name === 'play') {
    ctx.beginPath();
    ctx.moveTo(-size * .16, -size * .26);
    ctx.lineTo(size * .28, 0);
    ctx.lineTo(-size * .16, size * .26);
    ctx.closePath();
    ctx.fill();
  } else if (name === 'home') {
    ctx.beginPath();
    ctx.moveTo(-size * .3, 0);
    ctx.lineTo(0, -size * .3);
    ctx.lineTo(size * .3, 0);
    ctx.stroke();
    ctx.strokeRect(-size * .2, 0, size * .4, size * .28);
  }
  ctx.restore();
}

function progressBar(ctx, x, y, w, h, pct, color = C.pink, bg = 'rgba(255,255,255,.45)') {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  const p = clamp(pct, 0, 1);
  if (p > .001) {
    rr(ctx, x, y, Math.max(h, w * p), h, h / 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
}

function resultModal(ctx, o) {
  dimScreen(ctx);
  const x = o.x ?? 50, y = o.y ?? 215, w = o.w ?? 500, h = o.h ?? 500;
  panel(ctx, x, y, w, h);

  let cy = y + 54;
  if (o.icon) {
    o.icon(ctx, VW / 2, y + 72);
    cy = y + 142;
  } else if (o.star) {
    drawStar(ctx, VW / 2, y + 66, 28, true, C.gold);
    drawSparkle(ctx, VW / 2 - 44, y + 50, 8, C.pink, .8);
    drawSparkle(ctx, VW / 2 + 46, y + 76, 6, C.lilac, .8);
    cy = y + 130;
  }

  txt(ctx, o.title, VW / 2, cy, o.titleSize || 27, o.titleColor || C.ink, 'center', 800, true);
  if (o.sub) {
    txt(ctx, o.sub, VW / 2, cy + 34, 15, C.inkSoft, 'center', 600);
    cy += 34;
  }

  let ly = cy + 44;
  for (const line of (o.lines || [])) {
    if (typeof line === 'string') {
      txt(ctx, line, VW / 2, ly, 15, C.inkSoft, 'center', 600);
      ly += 24;
    } else {
      line(ctx, VW / 2, ly);
      ly += 34;
    }
  }

  const btns = o.buttons || [];
  const bh = 48, gap = 10;
  let by = y + h - 22 - btns.length * (bh + gap) + gap;
  for (const b of btns) {
    button(ctx, { ...b, x: x + 40, y: by, w: w - 80, h: bh, size: b.size || 17 });
    by += bh + gap;
  }
}

/* ---------------- name screen ---------------- */
const intro = document.getElementById('intro');
const nameInput = document.getElementById('name-input');
const nameForm = document.getElementById('name-form');
const introBack = document.getElementById('intro-back');

function openIntro() {
  introFromHub = state !== 'name';
  intro.classList.remove('hidden');
  introBack.classList.toggle('visible', introFromHub);
  nameInput.value = playerName === 'Birthday Star' ? '' : playerName;
  setTimeout(() => {
    if (window.matchMedia && window.matchMedia('(pointer:fine)').matches) nameInput.focus();
  }, 60);
}
function hideIntro() {
  intro.classList.add('hidden');
  if (document.activeElement) document.activeElement.blur();
}

/* ---------------- all-stars congratulations ---------------- */
const congrats = document.getElementById('congrats');
const congratsName = document.getElementById('congrats-name');
const congratsFinale = document.getElementById('congrats-finale');
const congratsClose = document.getElementById('congrats-close');

function showCongrats() {
  if (congratsOpen) return;
  congratsShown = true;
  congratsOpen = true;
  congratsName.textContent = playerName;
  congrats.classList.remove('hidden');
  fx.confetti(90);
  fx.flash = .35;
  setTimeout(() => congratsFinale.focus(), 90);
}

function hideCongrats() {
  if (!congratsOpen) return;
  congratsOpen = false;
  congrats.classList.add('hidden');
  if (document.activeElement) document.activeElement.blur();
}

congratsFinale.addEventListener('click', () => {
  hideCongrats();
  go('finale');
});

congratsClose.addEventListener('click', () => {
  hideCongrats();
});

nameForm.addEventListener('submit', e => {
  e.preventDefault();
  const raw = nameInput.value.trim().replace(/[<>&]/g, '').slice(0, 20);
  playerName = raw || 'Birthday Star';
  try { localStorage.setItem('bd_name', playerName); } catch (err) { }
  hideIntro();
  Snd.unlock();
  Snd.startMusic();
  if (state === 'name') go('hub');
  else clickables.length = 0;
});

introBack.addEventListener('click', () => {
  if (!introFromHub) return;
  hideIntro();
  clickables.length = 0;
});

screens.name = {
  draw(ctx) {
    drawDreamBG(ctx, '#ffd6e8', '#d9c6ff', '#9fd4ff');
    drawBunting(ctx, 20);

    // little cast around the edges
    drawCinnamoroll(ctx, 62, 792, .9);
    drawSnoopy(ctx, 538, 798, .9);
    drawCapybara(ctx, 104, 900, .72);
    drawTarantula(ctx, 502, 902, .62);
    drawCake(ctx, VW / 2, 930, 3, .95, true);

    for (let i = 0; i < 4; i++) {
      const x = 50 + i * 168;
      const a = .45 + .35 * Math.sin(artT * 1.6 + i * 1.3);
      drawSparkle(ctx, x, 330 + (i % 2) * 310, 8, '#fff', a);
    }

  }
};

/* ---------------- hub ---------------- */
const HUB_CARDS = [
  {
    key: 'cake',
    x: 24, y: 278, w: 268, h: 298,
    title: 'Cake Tower',
    sub: 'Catch 7 layers',
    tag: 'birthday cake',
    accent: '#e8579a',
    bg: ['#ffe4ef', '#ffb7d6'],
    icon(ctx, x, y) {
      drawCake(ctx, x, y + 58, 3, .86, true);
      drawSparkle(ctx, x - 54, y - 20, 5, '#fff', .8);
      drawSparkle(ctx, x + 52, y + 8, 4, '#fff', .6);
    }
  },
  {
    key: 'ttt',
    x: 308, y: 278, w: 268, h: 298,
    title: 'Tarantula vs Capybara',
    sub: 'Tic-tac-toe showdown',
    tag: '3 in a row',
    accent: '#3aa88a',
    bg: ['#e0fbf1', '#a8e7d2'],
    icon(ctx, x, y) {
      drawCapybara(ctx, x - 38, y + 16, .82);
      drawTarantula(ctx, x + 40, y + 18, .74);
      // mini board
      ctx.strokeStyle = 'rgba(58,168,138,.55)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 20, y - 36); ctx.lineTo(x + 20, y - 36);
      ctx.moveTo(x, y - 36); ctx.lineTo(x, y + 2);
      ctx.moveTo(x - 20, y - 36); ctx.lineTo(x - 20, y + 2);
      ctx.moveTo(x + 20, y - 36); ctx.lineTo(x + 20, y + 2);
      ctx.moveTo(x - 20, y + 2); ctx.lineTo(x + 20, y + 2);
      ctx.stroke();
      ctx.strokeStyle = '#3aa88a';
      ctx.beginPath(); ctx.moveTo(x - 14, y - 30); ctx.lineTo(x - 6, y - 22); ctx.moveTo(x - 6, y - 30); ctx.lineTo(x - 14, y - 22); ctx.stroke();
      ctx.strokeStyle = '#e8579a';
      ctx.beginPath(); ctx.arc(x + 14, y - 8, 4, 0, TAU); ctx.stroke();
    }
  },
  {
    key: 'fly',
    x: 24, y: 592, w: 268, h: 298,
    title: 'Flying Ace',
    sub: 'Collect 8 Cinnamorolls',
    tag: 'Snoopy & Cinnamoroll',
    accent: '#4f9fd8',
    bg: ['#e2f4ff', '#a9d8ff'],
    icon(ctx, x, y) {
      drawSnoopyPlane(ctx, x, y + 8, 1.02, -.06);
      drawCinnamorollRoll(ctx, x + 56, y - 48, .72);
      drawCloud(ctx, x - 62, y + 54, .8, .7);
    }
  },
  {
    key: 'race',
    x: 308, y: 592, w: 268, h: 298,
    title: 'Potato Grand Prix',
    sub: 'Dodge tarantulas, sip affogato',
    tag: 'vroom vroom',
    accent: '#c98a1e',
    bg: ['#fff3dc', '#ffd08a'],
    icon(ctx, x, y) {
      drawLambo(ctx, x - 8, y + 18, .92, -.08);
      drawSnoopy(ctx, x + 54, y - 40, .72);
      drawAffogato(ctx, x - 62, y - 44, .6);
    }
  }
];

function drawHubCard(ctx, card) {
  const done = stars[card.key];
  const hov = inside(card.x, card.y, card.w, card.h);
  const bob = Math.sin(artT * 1.7 + card.x * .01) * 2.5;

  ctx.save();
  ctx.translate(0, bob + (hov ? -5 : 0));

  shadowOn(ctx, 'rgba(70,30,80,.2)', hov ? 28 : 18, 0, hov ? 14 : 10);
  const grd = ctx.createLinearGradient(card.x, card.y, card.x + card.w, card.y + card.h);
  grd.addColorStop(0, card.bg[0]);
  grd.addColorStop(1, card.bg[1]);
  rr(ctx, card.x, card.y, card.w, card.h, 28);
  ctx.fillStyle = grd;
  ctx.fill();
  shadowOff(ctx);

  // soft decoration
  ctx.save();
  rr(ctx, card.x, card.y, card.w, card.h, 28);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.24)';
  circ(ctx, card.x + card.w - 10, card.y + 30, 78);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.15)';
  circ(ctx, card.x + 16, card.y + card.h - 14, 60);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = hov ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.7)';
  ctx.lineWidth = hov ? 3 : 2;
  rr(ctx, card.x, card.y, card.w, card.h, 28);
  ctx.stroke();

  card.icon(ctx, card.x + card.w / 2, card.y + 96);

  // title
  const ts = fitText(ctx, card.title, card.w - 28, 24, 15, 800, true);
  txt(ctx, card.title, card.x + card.w / 2, card.y + 192, ts, C.ink, 'center', 800, true);
  txt(ctx, card.sub, card.x + card.w / 2, card.y + 220, 13, 'rgba(59,35,64,.68)', 'center', 600);

  // tag
  const tw = Math.min(card.w - 34, (() => { setFont(ctx, 11, 700); return ctx.measureText(card.tag).width + 30; })());
  rr(ctx, card.x + (card.w - tw) / 2, card.y + 240, tw, 24, 12);
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.fill();
  txt(ctx, card.tag, card.x + card.w / 2, card.y + 252, 11, card.accent, 'center', 800);

  // play pill
  const pillY = card.y + card.h - 34;
  rr(ctx, card.x + 52, pillY, card.w - 104, 28, 14);
  ctx.fillStyle = done ? 'rgba(255,209,102,.95)' : 'rgba(255,255,255,.82)';
  ctx.fill();
  txt(ctx, done ? 'Star earned' : 'Play', card.x + card.w / 2, pillY + 14, 12, done ? '#6b4a1a' : card.accent, 'center', 800);

  if (done) {
    drawStar(ctx, card.x + card.w - 28, card.y + 28, 15, true, C.gold);
  }

  ctx.restore();
  clickables.push({
    x: card.x, y: card.y, w: card.w, h: card.h,
    onClick: () => go(card.key)
  });
}

screens.hub = {
  draw(ctx) {
    drawDreamBG(ctx, '#ffd9ea', '#d8c6ff', '#a9dcff');
    drawBunting(ctx, -26);

    // mascot row
    drawCinnamoroll(ctx, 70, 78, .72, Math.sin(artT * 1.2) > .985);
    drawSnoopy(ctx, 530, 80, .72);
    drawCake(ctx, VW / 2, 100, 2, .42, true);

    drawSparkle(ctx, 40, 132, 6, '#fff', .7);
    drawSparkle(ctx, 560, 130, 5, '#fff', .55);

    txt(ctx, 'Happy Birthday,', VW / 2, 122, 25, C.inkSoft, 'center', 600, true);
    const nameSize = fitText(ctx, playerName, 500, 46, 24, 800, true);
    txt(ctx, playerName + '!', VW / 2, 174, nameSize, C.pinkDeep, 'center', 800, true);

    txt(ctx, "Go shawty, it's your birthday", VW / 2, 216, 14.5, 'rgba(59,35,64,.68)', 'center', 700);

    // progress
    const startX = 212;
    for (let i = 0; i < 4; i++) {
      drawStar(ctx, startX + i * 32, 250, 12, stars[GAME_KEYS[i]], stars[GAME_KEYS[i]] ? C.gold : '#fff');
    }
    txt(ctx, starCount() === 4 ? 'all four!' : `${starCount()} of 4 stars`, 334, 250, 12, 'rgba(59,35,64,.62)', 'left', 700);

    for (const card of HUB_CARDS) drawHubCard(ctx, card);

    // footer
    if (starCount() === 4) {
      button(ctx, {
        x: 24, y: 902, w: 460, h: 48,
        label: 'Grand finale',
        gradient: ['#ff8cc1', '#e8579a'],
        size: 17,
        onClick: () => go('finale')
      });
    } else {
      txt(ctx, 'made with love', 26, 926, 11, 'rgba(59,35,64,.5)', 'left', 600);
    }

    iconButton(ctx, {
      x: 528, y: 926, r: 18,
      icon: Snd.muted ? 'mute' : 'sound',
      onClick: () => Snd.toggleMute()
    });
    iconButton(ctx, {
      x: 570, y: 926, r: 18,
      icon: 'pencil',
      onClick: () => openIntro()
    });
  }
};

/* ---------------- shared game chrome ---------------- */
function gameTopBar(ctx, title) {
  rr(ctx, 72, 14, 456, 46, 23);
  ctx.fillStyle = 'rgba(255,255,255,.76)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  txt(ctx, title, VW / 2, 38, 19, C.ink, 'center', 800, true);

  iconButton(ctx, {
    x: 34, y: 38, r: 21, icon: 'back',
    onClick: () => go('hub')
  });
  iconButton(ctx, {
    x: 566, y: 38, r: 21,
    icon: Snd.muted ? 'mute' : 'sound',
    onClick: () => Snd.toggleMute()
  });
}

function drawHearts(ctx, x, y, lives, max = 3) {
  for (let i = 0; i < max; i++) {
    drawHeart(ctx, x + i * 34, y, 1.55, i < lives ? C.pinkDeep : 'rgba(255,255,255,.45)');
  }
}

/* ============================================================
   GAME 1: CAKE TOWER
   ============================================================ */
const cakeGame = {
  phase: 'ready',
  layers: 0,
  lives: 3,
  score: 0,
  combo: 0,
  bestCombo: 0,
  cakeStreak: 0,
  magnet: 0,
  items: [],
  plateX: VW / 2,
  targetX: VW / 2,
  spawnT: 0,
  time: 0,
  winFx: 0,

  enter() { this.reset(); },
  exit() { this.items = []; },

  reset() {
    this.phase = 'ready';
    this.layers = 0;
    this.lives = 3;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.cakeStreak = 0;
    this.magnet = 0;
    this.items = [];
    this.plateX = VW / 2;
    this.targetX = VW / 2;
    this.spawnT = .4;
    this.time = 0;
    this.winFx = 0;
  },

  start() {
    this.reset();
    this.phase = 'play';
    fx.say('Catch the cake layers!', C.pinkDeep);
    Snd.sfx.pop();
  },

  spawn() {
    const table = [
      { t: 'cake', w: 38, good: true },
      { t: 'affogato', w: 13, good: true },
      { t: 'potato', w: 11, good: true },
      { t: 'dress', w: 8, good: true },
      { t: 'lambo', w: 5, good: true },
      { t: 'heart', w: 5, good: true },
      { t: 'tarantula', w: 20, good: false }
    ];
    const choices = this.cakeStreak >= 2 ? table.filter(row => row.t !== 'cake') : table;
    const totalWeight = choices.reduce((sum, row) => sum + row.w, 0);
    let r = Math.random() * totalWeight;
    let chosen = choices[0];
    for (const row of choices) {
      if ((r -= row.w) < 0) { chosen = row; break; }
    }
    this.cakeStreak = chosen.t === 'cake' ? this.cakeStreak + 1 : 0;
    this.items.push({
      type: chosen.t,
      good: chosen.good,
      x: rnd(64, VW - 64),
      y: -48,
      rot: rnd(-.35, .35),
      vr: rnd(-1.8, 1.8),
      dead: false
    });
  },

  catchItem(it) {
    const x = it.x, y = it.y;
    const mult = Math.max(1, this.combo);
    if (it.type === 'cake') {
      this.layers++;
      this.score += 10 * mult;
      this.combo = Math.min(9, this.combo + 1);
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      Snd.sfx.coin();
      fx.burst(x, y, 12, [C.pink, C.white, C.gold]);
      fx.ring(x, y, C.pinkPale);
      if (this.layers >= 7) {
        this.winGame();
      } else {
        fx.say(`Layer ${this.layers} / 7`, C.pinkDeep);
      }
    } else if (it.type === 'affogato') {
      this.score += 25 * mult;
      this.combo = Math.min(9, this.combo + 1);
      Snd.sfx.pop();
      fx.burst(x, y, 12, ['#8b5a3c', '#ffe3a3', C.white]);
      fx.say(`Affogato! +${25 * mult}`, '#8b5a3c');
    } else if (it.type === 'potato') {
      this.score += 15 * mult;
      this.combo = Math.min(9, this.combo + 1);
      Snd.sfx.pop();
      fx.burst(x, y, 10, [C.brown, C.peach, C.white]);
      fx.say(`Potato power! +${15 * mult}`, '#7d4f33');
    } else if (it.type === 'dress') {
      this.score += 50 * mult;
      this.combo = Math.min(9, this.combo + 1);
      Snd.sfx.star();
      fx.burst(x, y, 18, [C.gold, C.pink, C.lilac, C.white]);
      fx.say(`Silk & jamawar! +${50 * mult}`, C.pinkDeep);
    } else if (it.type === 'lambo') {
      this.magnet = 7;
      this.score += 5;
      Snd.sfx.whoosh();
      fx.burst(x, y, 16, [C.gold, C.white, C.sky]);
      fx.say('Lamborghini magnet!', C.goldDeep);
    } else if (it.type === 'heart') {
      this.lives = Math.min(3, this.lives + 1);
      Snd.sfx.star();
      fx.burst(x, y, 14, [C.pink, C.pinkPale, C.white]);
      fx.say('A little love +1 heart', C.pinkDeep);
    } else if (it.type === 'tarantula') {
      this.lives--;
      this.combo = 0;
      fx.shake = 13;
      Snd.sfx.bad();
      fx.burst(x, y, 12, [C.plum, C.lilac, C.white]);
      fx.say('Tarantula! Eek!', C.plum);
      if (this.lives <= 0) this.loseGame();
    }
  },

  winGame() {
    this.phase = 'win';
    this.winFx = 1;
    award('cake');
    Snd.sfx.win();
    fx.confetti(140);
    fx.flash = .8;
  },

  loseGame() {
    this.phase = 'lose';
    Snd.sfx.bad();
    fx.shake = 16;
  },

  update(dt) {
    if (this.phase !== 'play') return;
    this.time += dt;
    this.magnet = Math.max(0, this.magnet - dt);
    this.targetX = clamp(this.targetX, 64, VW - 64);
    this.plateX = lerp(this.plateX, this.targetX, Math.min(1, dt * 13));

    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawn();
      this.spawnT = Math.max(.42, .9 - this.layers * .06);
    }

    const catchY = 820 - this.layers * 19;
    const speed = 176 + this.layers * 15 + Math.min(70, this.time * 2.2);

    for (const it of this.items) {
      it.y += speed * dt;
      it.rot += it.vr * dt;
      if (this.magnet > 0 && it.good) {
        it.x += (this.plateX - it.x) * Math.min(1, dt * 3.4);
      }
      if (it.y > catchY - 34 && it.y < catchY + 34 && Math.abs(it.x - this.plateX) < 68) {
        it.dead = true;
        this.catchItem(it);
        if (this.phase !== 'play') break;
      } else if (it.y > VH + 50) {
        it.dead = true;
        if (it.good) this.combo = 0;
      }
    }
    this.items = this.items.filter(i => !i.dead);
  },

  down(x, y) {
    if (this.phase === 'ready') { this.start(); return; }
    if (this.phase === 'play') this.targetX = x;
  },
  move(x) {
    if (this.phase === 'play') this.targetX = x;
  },
  key(e) {
    if (this.phase === 'ready' && (e.key === ' ' || e.key === 'Enter')) { this.start(); return; }
    if (this.phase !== 'play') return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.targetX -= 62;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.targetX += 62;
  },

  draw(ctx) {
    drawDreamBG(ctx, '#ffe2ef', '#e3ccff', '#b7e4ff');
    drawBunting(ctx, -8);

    // table
    ctx.fillStyle = 'rgba(255,247,251,.78)';
    rr(ctx, -24, 878, VW + 48, 110, 30);
    ctx.fill();
    ctx.fillStyle = 'rgba(232,87,154,.07)';
    for (let x = -10; x < VW + 40; x += 44) ctx.fillRect(x, 878, 20, 110);

    // cake stack
    drawCake(ctx, this.plateX, 860, this.layers, 1, this.layers >= 7);

    // falling items
    for (const it of this.items) {
      drawItem(ctx, it.type, it.x, it.y, 1.15, it.rot);
      if (it.type === 'lambo' || it.type === 'dress') {
        const a = .25 + .2 * Math.sin(artT * 6 + it.y * .02);
        ctx.globalAlpha = a;
        ctx.strokeStyle = it.type === 'lambo' ? C.gold : C.pink;
        ctx.lineWidth = 3;
        circ(ctx, it.x, it.y, 30);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // combo
    if (this.combo > 1 && this.phase === 'play') {
      const pulse = 1 + Math.sin(artT * 8) * .04;
      ctx.save();
      ctx.translate(this.plateX, 800 - this.layers * 19);
      ctx.scale(pulse, pulse);
      txt(ctx, `×${this.combo} combo`, 0, 0, 16, C.pinkDeep, 'center', 800);
      ctx.restore();
    }

    // cute sidekick
    drawCinnamoroll(ctx, 48, 806, .42, Math.sin(artT * 1.4) > .97);

    gameTopBar(ctx, 'Cake Tower');

    // HUD
    txt(ctx, 'Score', 24, 70, 12, 'rgba(59,35,64,.6)', 'left', 700);
    txt(ctx, String(this.score), 24, 92, 24, C.ink, 'left', 800);
    drawHearts(ctx, 474, 90, this.lives, 3);

    txt(ctx, `Layers ${this.layers} / 7`, 150, 68, 12, 'rgba(59,35,64,.6)', 'left', 700);
    progressBar(ctx, 150, 80, 300, 10, this.layers / 7, C.pinkDeep, 'rgba(255,255,255,.55)');

    if (this.magnet > 0) {
      rr(ctx, 214, 176, 172, 26, 13);
      ctx.fillStyle = 'rgba(255,209,102,.9)';
      ctx.fill();
      drawLambo(ctx, 232, 189, .22, 0);
      txt(ctx, `magnet ${Math.ceil(this.magnet)}s`, 310, 189, 12, '#6b4a1a', 'center', 800);
    }

    if (this.phase === 'ready') {
      resultModal(ctx, {
        icon: (c, x, y) => drawItem(c, 'cake', x, y, 1.8),
        title: 'Cake Tower',
        sub: 'Catch the falling birthday layers',
        lines: [
          'Move the plate with your finger or ← →',
          'Catch 7 cake layers to finish the cake',
          'Tarantulas steal a heart, so dodge them!',
          'Silk, affogato & potato = bonus points',
          'Lamborghini = cake magnet'
        ],
        buttons: [
          { label: 'Start stacking', color: C.pinkDeep, onClick: () => this.start() },
          { label: 'Back to hub', color: '#eadcf0', textColor: C.ink, onClick: () => go('hub') }
        ]
      });
    } else if (this.phase === 'win') {
      const all = starCount() === 4;
      resultModal(ctx, {
        star: true,
        title: 'Cake complete!',
        sub: 'Seven layers of birthday love',
        lines: [
          `Score ${this.score}, best combo ×${this.bestCombo}`,
          all ? 'All four stars are shining!' : 'One birthday star earned'
        ],
        buttons: [
          ...(all ? [{ label: 'Grand finale', gradient: ['#ff8cc1', '#e8579a'], onClick: () => go('finale') }] : []),
          { label: 'Play again', color: C.pinkDeep, onClick: () => this.start() },
          { label: 'Back to hub', color: '#eadcf0', textColor: C.ink, onClick: () => go('hub') }
        ]
      });
    } else if (this.phase === 'lose') {
      resultModal(ctx, {
        icon: (c, x, y) => drawTarantula(c, x, y, 1.7),
        title: 'The tarantula got it!',
        sub: 'But the cake can be rebuilt',
        lines: [`Score ${this.score}`, 'Take a breath. Try once more?'],
        buttons: [
          { label: 'Try again', color: C.pinkDeep, onClick: () => this.start() },
          { label: 'Back to hub', color: '#eadcf0', textColor: C.ink, onClick: () => go('hub') }
        ]
      });
    }
  }
};
screens.cake = cakeGame;

/* ============================================================
   GAME 2: TARANTULA VS CAPYBARA (tic-tac-toe)
   ============================================================ */
const TTT_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

function tttWinner(board) {
  for (const l of TTT_LINES) {
    if (board[l[0]] && board[l[0]] === board[l[1]] && board[l[1]] === board[l[2]]) {
      return { winner: board[l[0]], line: l };
    }
  }
  if (board.every(Boolean)) return { draw: true };
  return null;
}

function tttMinimax(board, turn, ai, human, depth) {
  const r = tttWinner(board);
  if (r) {
    if (r.winner === ai) return 10 - depth;
    if (r.winner === human) return depth - 10;
    return 0;
  }
  let best = turn === ai ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (board[i]) continue;
    board[i] = turn;
    const s = tttMinimax(board, turn === ai ? human : ai, ai, human, depth + 1);
    board[i] = null;
    best = turn === ai ? Math.max(best, s) : Math.min(best, s);
  }
  return best;
}

function tttBestMove(board, ai, human) {
  const moves = [];
  for (let i = 0; i < 9; i++) {
    if (board[i]) continue;
    board[i] = ai;
    const s = tttMinimax(board, human, ai, human, 1);
    board[i] = null;
    moves.push({ i, s });
  }
  const best = Math.max(...moves.map(m => m.s));
  const choices = moves.filter(m => m.s === best);
  return pick(choices).i;
}

const TTT_BX = 82, TTT_BY = 232, TTT_CELL = 140, TTT_GAP = 8;

function tttCellRect(i) {
  const col = i % 3, row = (i / 3) | 0;
  return {
    x: TTT_BX + col * (TTT_CELL + TTT_GAP),
    y: TTT_BY + row * (TTT_CELL + TTT_GAP),
    w: TTT_CELL,
    h: TTT_CELL
  };
}
function tttCenter(i) {
  const r = tttCellRect(i);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

const tttGame = {
  phase: 'choose',
  board: Array(9).fill(null),
  player: 'X',
  ai: 'O',
  turn: 'X',
  winner: null,
  winLine: null,
  isDraw: false,
  aiT: 0,
  diff: 'chill',
  moveCount: 0,

  enter() {
    this.phase = 'choose';
    this.board = Array(9).fill(null);
    this.winner = null;
    this.winLine = null;
    this.isDraw = false;
    this.aiT = 0;
    this.moveCount = 0;
  },
  exit() { this.aiT = 0; },

  choose(sym) {
    this.player = sym;
    this.ai = sym === 'X' ? 'O' : 'X';
    this.startRound();
  },

  startRound() {
    this.board = Array(9).fill(null);
    this.turn = 'X';
    this.winner = null;
    this.winLine = null;
    this.isDraw = false;
    this.moveCount = 0;
    this.phase = 'play';
    this.aiT = this.ai === 'X' ? .55 : 0;
    fx.say(this.player === 'X' ? 'You go first!' : 'Capybara goes first!', C.inkSoft);
  },

  place(i, sym) {
    if (this.phase !== 'play' || this.board[i]) return;
    this.board[i] = sym;
    this.moveCount++;
    const p = tttCenter(i);
    Snd.sfx.pop();
    fx.ring(p.x, p.y, sym === 'X' ? C.mintDeep : C.lilacDeep);
    fx.burst(p.x, p.y, 8, sym === 'X' ? [C.mint, C.white] : [C.lilac, C.plum], { max: 130, grav: 280 });

    const r = tttWinner(this.board);
    if (r) {
      this.finish(r);
      return;
    }
    this.turn = sym === this.player ? this.ai : this.player;
    if (this.turn === this.ai) this.aiT = .5;
  },

  finish(r) {
    this.phase = 'over';
    this.aiT = 0;
    if (r.winner) {
      this.winner = r.winner;
      this.winLine = r.line;
      if (r.winner === this.player) {
        award('ttt');
        Snd.sfx.win();
        fx.confetti(130);
        fx.flash = .7;
      } else {
        Snd.sfx.bad();
        fx.shake = 10;
      }
    } else {
      this.isDraw = true;
      Snd.sfx.bad();
    }
  },

  aiMove() {
    if (this.phase !== 'play' || this.turn !== this.ai) return;
    const empty = [];
    for (let i = 0; i < 9; i++) if (!this.board[i]) empty.push(i);
    if (!empty.length) return;
    let move;
    if (this.diff === 'chill' && Math.random() < .38) {
      move = pick(empty);
    } else {
      move = tttBestMove(this.board, this.ai, this.player);
    }
    this.place(move, this.ai);
  },

  update(dt) {
    if (this.phase === 'play' && this.turn === this.ai && this.aiT > 0) {
      this.aiT -= dt;
      if (this.aiT <= 0) this.aiMove();
    }
  },

  key(e) {
    if (e.key === 'Enter' && this.phase === 'over') this.startRound();
    if (e.key === 'Enter' && this.phase === 'choose') this.choose('X');
  },

  drawFighterCard(ctx, o) {
    const hov = inside(o.x, o.y, o.w, o.h);
    ctx.save();
    ctx.translate(0, hov ? -4 : 0);
    shadowOn(ctx, 'rgba(60,30,70,.2)', hov ? 26 : 16, 0, hov ? 12 : 8);
    const grd = ctx.createLinearGradient(o.x, o.y, o.x + o.w, o.y + o.h);
    grd.addColorStop(0, o.bg[0]);
    grd.addColorStop(1, o.bg[1]);
    rr(ctx, o.x, o.y, o.w, o.h, 26);
    ctx.fillStyle = grd;
    ctx.fill();
    shadowOff(ctx);
    ctx.strokeStyle = hov ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.65)';
    ctx.lineWidth = hov ? 3 : 2;
    rr(ctx, o.x, o.y, o.w, o.h, 26);
    ctx.stroke();

    drawSparkle(ctx, o.x + 28, o.y + 32, 5, '#fff', .7);
    drawSparkle(ctx, o.x + o.w - 34, o.y + 48, 4, '#fff', .55);

    o.draw(ctx, o.x + o.w / 2, o.y + 100, 1.35);

    txt(ctx, o.name, o.x + o.w / 2, o.y + 192, 24, C.ink, 'center', 800, true);
    txt(ctx, o.sub, o.x + o.w / 2, o.y + 220, 12.5, 'rgba(59,35,64,.65)', 'center', 600);

    rr(ctx, o.x + 58, o.y + o.h - 42, o.w - 116, 26, 13);
    ctx.fillStyle = 'rgba(255,255,255,.72)';
    ctx.fill();
    txt(ctx, o.badge, o.x + o.w / 2, o.y + o.h - 29, 11, o.accent, 'center', 800);

    ctx.restore();
    clickables.push({ x: o.x, y: o.y, w: o.w, h: o.h, onClick: o.onClick });
  },

  draw(ctx) {
    drawDreamBG(ctx, '#e6fbf4', '#d8ecff', '#b9d8ff');
    drawBunting(ctx, -8, [C.mint, C.pink, C.gold, C.sky, C.lilac, C.mint]);
    gameTopBar(ctx, 'Tarantula vs Capybara');

    if (this.phase === 'choose') {
      txt(ctx, 'Pick your fighter', VW / 2, 130, 30, C.ink, 'center', 800, true);
      txt(ctx, 'Three in a row earns a birthday star.', VW / 2, 166, 14, C.inkSoft, 'center', 600);

      this.drawFighterCard(ctx, {
        x: 50, y: 194, w: 240, h: 276,
        name: 'Capybara', sub: 'Plays X, goes first', badge: 'chill vibes',
        accent: C.mintDeep, bg: ['#e9fff8', '#a8e7d2'],
        draw: (c, x, y, s) => drawCapybara(c, x, y, s),
        onClick: () => this.choose('X')
      });
      this.drawFighterCard(ctx, {
        x: 310, y: 194, w: 240, h: 276,
        name: 'Tarantula', sub: 'Plays O, goes second', badge: 'eight legs, zero chill',
        accent: C.lilacDeep, bg: ['#f3eaff', '#c9b1ff'],
        draw: (c, x, y, s) => drawTarantula(c, x, y, s * .88),
        onClick: () => this.choose('O')
      });

      txt(ctx, 'AI mood', VW / 2, 508, 12, 'rgba(59,35,64,.6)', 'center', 700);
      button(ctx, {
        x: 142, y: 526, w: 150, h: 42,
        label: 'Chill',
        color: this.diff === 'chill' ? C.mintDeep : '#eadcf0',
        textColor: this.diff === 'chill' ? '#fff' : C.ink,
        size: 15,
        onClick: () => { this.diff = 'chill'; Snd.sfx.click(); }
      });
      button(ctx, {
        x: 308, y: 526, w: 150, h: 42,
        label: 'Spicy',
        color: this.diff === 'spicy' ? C.lilacDeep : '#eadcf0',
        textColor: this.diff === 'spicy' ? '#fff' : C.ink,
        size: 15,
        onClick: () => { this.diff = 'spicy'; Snd.sfx.click(); }
      });

      txt(ctx, this.diff === 'chill' ? 'Chill AI makes happy little mistakes.' : 'Spicy AI is a tiny eight-legged genius.',
        VW / 2, 592, 12.5, C.inkSoft, 'center', 600);

      drawCinnamoroll(ctx, 74, 690, .55);
      drawSnoopy(ctx, 526, 690, .55);
      return;
    }

    // play / over
    const status = this.phase === 'over'
      ? (this.winner ? (this.winner === this.player ? 'You won!' : 'The AI won this round') : 'A draw!')
      : (this.turn === this.player ? `Your turn: place a ${this.player === 'X' ? 'capybara' : 'tarantula'}` : 'Thinking…');
    txt(ctx, status, VW / 2, 170, 16, this.turn === this.ai && this.phase === 'play' ? C.lilacDeep : C.ink, 'center', 700);

    // board panel
    panel(ctx, 70, 220, 460, 460, 'rgba(255,255,255,.6)', 30);

    // winning line glow
    if (this.winLine) {
      const a = tttCenter(this.winLine[0]);
      const b = tttCenter(this.winLine[2]);
      ctx.strokeStyle = 'rgba(255,209,102,.75)';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.6)';
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    for (let i = 0; i < 9; i++) {
      const r = tttCellRect(i);
      const hov = this.phase === 'play' && this.turn === this.player && !this.board[i] && inside(r.x, r.y, r.w, r.h);
      rr(ctx, r.x, r.y, r.w, r.h, 20);
      ctx.fillStyle = hov ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.5)';
      ctx.fill();
      ctx.strokeStyle = hov ? 'rgba(232,87,154,.45)' : 'rgba(255,255,255,.55)';
      ctx.lineWidth = hov ? 2.5 : 1.5;
      rr(ctx, r.x, r.y, r.w, r.h, 20);
      ctx.stroke();

      if (this.board[i]) {
        const c = tttCenter(i);
        if (this.board[i] === 'X') drawCapybara(ctx, c.x, c.y, 1.25);
        else drawTarantula(ctx, c.x, c.y, 1.12);
      } else if (hov) {
        const c = tttCenter(i);
        ctx.globalAlpha = .16;
        if (this.player === 'X') drawCapybara(ctx, c.x, c.y, 1.25);
        else drawTarantula(ctx, c.x, c.y, 1.12);
        ctx.globalAlpha = 1;
      }

      if (this.phase === 'play' && this.turn === this.player && !this.board[i]) {
        clickables.push({
          x: r.x, y: r.y, w: r.w, h: r.h,
          onClick: () => this.place(i, this.player)
        });
      }
    }

    // fighter labels
    const activeX = this.turn === 'X';
    const activeO = this.turn === 'O';
    rr(ctx, 90, 706, 200, 42, 21);
    ctx.fillStyle = activeX ? 'rgba(58,168,138,.9)' : 'rgba(255,255,255,.55)';
    ctx.fill();
    drawCapybara(ctx, 116, 727, .38);
    txt(ctx, 'Capybara', 200, 727, 14, activeX ? '#fff' : C.ink, 'center', 700);
    rr(ctx, 310, 706, 200, 42, 21);
    ctx.fillStyle = activeO ? 'rgba(138,107,214,.9)' : 'rgba(255,255,255,.55)';
    ctx.fill();
    drawTarantula(ctx, 336, 727, .34);
    txt(ctx, 'Tarantula', 420, 727, 14, activeO ? '#fff' : C.ink, 'center', 700);

    button(ctx, {
      x: 70, y: 776, w: 210, h: 46,
      label: 'Rematch',
      color: C.mintDeep,
      size: 15,
      onClick: () => this.startRound()
    });
    button(ctx, {
      x: 320, y: 776, w: 210, h: 46,
      label: 'Change fighter',
      color: '#eadcf0', textColor: C.ink,
      size: 15,
      onClick: () => { this.phase = 'choose'; }
    });

    txt(ctx, this.player === 'X' ? 'You are the capybara' : 'You are the tarantula',
      VW / 2, 850, 12.5, 'rgba(59,35,64,.55)', 'center', 600);

    if (this.phase === 'over') {
      const all = starCount() === 4;
      const playerWon = this.winner === this.player;
      const aiName = this.ai === 'X' ? 'Capybara' : 'Tarantula';
      resultModal(ctx, {
        star: playerWon,
        icon: playerWon ? null : (c, x, y) => {
          if (this.isDraw) {
            drawCapybara(c, x - 38, y, 1.12);
            drawTarantula(c, x + 40, y, 1.02);
          } else {
            drawTarantula(c, x, y, 1.5);
          }
        },
        title: playerWon ? 'You win!' : this.isDraw ? 'A truce!' : `${aiName} wins!`,
        sub: playerWon
          ? 'Three in a row, birthday royalty'
          : this.isDraw
            ? 'Nobody won, so everybody gets cake'
            : 'Eight legs of strategy. Rematch?',
        lines: playerWon
          ? ['A birthday star is yours', all ? 'All four stars are shining!' : 'One down, three to go']
          : this.isDraw
            ? ['The capybara and tarantula shake hands', 'Try again for the star']
            : ['The capybara is already planning revenge', 'Try again?'],
        buttons: [
          ...(playerWon && all ? [{ label: 'Grand finale', gradient: ['#ff8cc1', '#e8579a'], onClick: () => go('finale') }] : []),
          { label: 'Rematch', color: C.mintDeep, onClick: () => this.startRound() },
          { label: 'Change fighter', color: '#eadcf0', textColor: C.ink, onClick: () => { this.phase = 'choose'; } },
          { label: 'Back to hub', color: '#eadcf0', textColor: C.ink, onClick: () => go('hub') }
        ]
      });
    }
  }
};
screens.ttt = tttGame;

/* ============================================================
   GAME 3: FLYING ACE (Snoopy + Cinnamoroll)
   ============================================================ */
function circleRect(cx, cy, r, rx, ry, rw, rh) {
  const nx = clamp(cx, rx, rx + rw);
  const ny = clamp(cy, ry, ry + rh);
  const dx = cx - nx, dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

function drawWebColumn(ctx, x, y, w, h, top) {
  ctx.fillStyle = 'rgba(76,44,94,.82)';
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.16)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let yy = y + 22; yy < y + h - 6; yy += 26) {
    ctx.moveTo(x + 6, yy);
    ctx.lineTo(x + w - 6, yy);
    ctx.moveTo(x + 6, yy);
    ctx.lineTo(x + w - 6, yy + 20);
    ctx.moveTo(x + w - 6, yy);
    ctx.lineTo(x + 6, yy + 20);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.35)';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 18);
  ctx.stroke();

  // the resident tarantula
  drawTarantula(ctx, x + w / 2, top ? y + h - 14 : y + 14, .42);
}

const flyGame = {
  phase: 'ready',
  y: 460,
  vy: 0,
  pipes: [],
  lives: 3,
  cinn: 0,
  score: 0,
  inv: 0,
  spawnT: 0,
  time: 0,
  passed: 0,
  PX: 152,
  GAP: 196,
  PW: 86,

  enter() { this.reset(); },
  exit() { this.pipes = []; },

  reset() {
    this.phase = 'ready';
    this.y = 460;
    this.vy = 0;
    this.pipes = [];
    this.lives = 3;
    this.cinn = 0;
    this.score = 0;
    this.inv = 0;
    this.spawnT = 1.1;
    this.time = 0;
    this.passed = 0;
  },

  start() {
    this.reset();
    this.phase = 'play';
    this.vy = -260;
    fx.say('Tap to flap!', C.skyDeep);
    Snd.sfx.flap();
  },

  spawnPipe() {
    const gapY = rnd(270, 650);
    this.pipes.push({
      x: VW + 60,
      gapY,
      gap: this.GAP,
      coin: true,
      taken: false,
      passed: false
    });
  },

  flap() {
    if (this.phase === 'ready') { this.start(); return; }
    if (this.phase !== 'play') return;
    this.vy = -435;
    Snd.sfx.flap();
    fx.burst(this.PX - 34, this.y + 8, 5, [C.white, C.sky], { max: 80, grav: 60, lift: 20, life: .4 });
  },

  hit() {
    if (this.inv > 0 || this.phase !== 'play') return;
    this.lives--;
    this.inv = 1.8;
    this.vy = -300;
    fx.shake = 14;
    Snd.sfx.bad();
    fx.say('Tangled in a web!', C.plum);
    if (this.lives <= 0) {
      this.phase = 'lose';
      fx.shake = 18;
    }
  },

  winGame() {
    this.phase = 'win';
    award('fly');
    Snd.sfx.win();
    fx.confetti(150);
    fx.flash = .8;
  },

  update(dt) {
    if (this.phase !== 'play') return;
    this.time += dt;
    this.inv = Math.max(0, this.inv - dt);

    this.vy = clamp(this.vy + 1500 * dt, -540, 720);
    this.y += this.vy * dt;

    if (this.y < 54) {
      this.y = 54;
      this.vy = Math.max(0, this.vy);
    }
    if (this.y > VH - 58) {
      this.y = VH - 58;
      this.vy = -320;
      this.hit();
    }

    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnPipe();
      this.spawnT = Math.max(1.65, 2.05 - this.cinn * .035);
    }

    const speed = 172 + this.cinn * 2.2 + Math.min(50, this.time * 1.5);
    for (const p of this.pipes) {
      p.x -= speed * dt;

      const topH = p.gapY - p.gap / 2;
      const botY = p.gapY + p.gap / 2;

      if (this.inv <= 0 && (
        circleRect(this.PX, this.y, 19, p.x, -20, this.PW, topH + 20) ||
        circleRect(this.PX, this.y, 19, p.x, botY, this.PW, VH - botY)
      )) {
        this.hit();
      }

      if (!p.taken && p.coin) {
        const cx = p.x + this.PW / 2;
        if (Math.abs(cx - this.PX) < 34 && Math.abs(p.gapY - this.y) < 36) {
          p.taken = true;
          this.cinn++;
          this.score += 10;
          Snd.sfx.star();
          fx.burst(cx, p.gapY, 18, [C.white, C.sky, C.pinkPale], { max: 200 });
          fx.ring(cx, p.gapY, C.white);
          fx.say(`Cinnamoroll ${this.cinn} / 8`, C.skyDeep);
          if (this.cinn >= 8) {
            this.winGame();
            return;
          }
        }
      }

      if (!p.passed && p.x + this.PW < this.PX) {
        p.passed = true;
        this.passed++;
        this.score += 2;
      }
    }
    this.pipes = this.pipes.filter(p => p.x > -120);
  },

  down() { this.flap(); },
  key(e) {
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') this.flap();
  },

  draw(ctx) {
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, VH);
    sky.addColorStop(0, '#8fd3ff');
    sky.addColorStop(.5, '#d9efff');
    sky.addColorStop(1, '#ffe4ef');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VW, VH);

    // sun
    const sun = ctx.createRadialGradient(500, 120, 10, 500, 120, 120);
    sun.addColorStop(0, 'rgba(255,243,196,.95)');
    sun.addColorStop(.35, 'rgba(255,243,196,.5)');
    sun.addColorStop(1, 'rgba(255,243,196,0)');
    ctx.fillStyle = sun;
    circ(ctx, 500, 120, 120);
    ctx.fill();

    for (const c of clouds) drawCloud(ctx, c.x, c.y, c.s * 1.1, .55);
    drawCloud(ctx, 120, 210, .8, .35);
    drawCloud(ctx, 430, 300, 1.1, .3);

    // distant hills
    ctx.fillStyle = 'rgba(143,227,200,.4)';
    ctx.beginPath();
    ctx.moveTo(-20, 860);
    ctx.quadraticCurveTo(120, 760, 260, 840);
    ctx.quadraticCurveTo(390, 910, 620, 810);
    ctx.lineTo(620, 980);
    ctx.lineTo(-20, 980);
    ctx.closePath();
    ctx.fill();

    // pipes
    for (const p of this.pipes) {
      const topH = p.gapY - p.gap / 2;
      const botY = p.gapY + p.gap / 2;
      drawWebColumn(ctx, p.x, -20, this.PW, topH + 20, true);
      drawWebColumn(ctx, p.x, botY, this.PW, VH - botY + 20, false);

      if (p.coin && !p.taken) {
        const bob = Math.sin(artT * 4 + p.x * .02) * 5;
        drawCinnamorollRoll(ctx, p.x + this.PW / 2, p.gapY + bob, .86);
      }
    }

    // player
    if (this.phase !== 'lose') {
      const tilt = clamp(this.vy / 1000, -.42, .5);
      // speed puffs
      if (this.phase === 'play') {
        ctx.globalAlpha = .5;
        drawCloud(ctx, this.PX - 74 + Math.sin(artT * 8) * 4, this.y + 18, .32, .5);
        ctx.globalAlpha = 1;
      }
      drawSnoopyPlane(ctx, this.PX, this.y, 1.08, tilt, this.inv > 0);
    }

    gameTopBar(ctx, 'Flying Ace');

    // HUD
    drawHearts(ctx, 28, 92, this.lives, 3);
    txt(ctx, 'Cinnamorolls', 160, 68, 12, 'rgba(59,35,64,.6)', 'left', 700);
    progressBar(ctx, 160, 80, 280, 10, this.cinn / 8, C.skyDeep, 'rgba(255,255,255,.5)');
    txt(ctx, `${this.cinn} / 8`, 450, 92, 16, C.ink, 'left', 800);
    txt(ctx, String(this.score), 574, 92, 24, C.ink, 'right', 800);

    if (this.inv > 0 && this.phase === 'play') {
      txt(ctx, `safe ${this.inv.toFixed(1)}s`, VW / 2, 184, 12, 'rgba(59,35,64,.6)', 'center', 700);
    }

    if (this.phase === 'ready') {
      resultModal(ctx, {
        icon: (c, x, y) => drawSnoopyPlane(c, x, y, .9, 0),
        title: 'Flying Ace',
        sub: 'Snoopy & Cinnamoroll take the sky',
        lines: [
          'Tap the screen or press space to flap',
          'Collect 8 flying Cinnamorolls',
          'Dodge the tarantula webs',
          'Three hearts, so fly gently'
        ],
        buttons: [
          { label: 'Take off', color: C.skyDeep, onClick: () => this.start() },
          { label: 'Back to hub', color: '#eadcf0', textColor: C.ink, onClick: () => go('hub') }
        ]
      });
    } else if (this.phase === 'win') {
      const all = starCount() === 4;
      resultModal(ctx, {
        star: true,
        title: 'Sky full of Cinnamorolls!',
        sub: 'Snoopy salutes you',
        lines: [
          `Score ${this.score}, ${this.passed} webs passed`,
          all ? 'All four stars are shining!' : 'One birthday star earned'
        ],
        buttons: [
          ...(all ? [{ label: 'Grand finale', gradient: ['#ff8cc1', '#e8579a'], onClick: () => go('finale') }] : []),
          { label: 'Fly again', color: C.skyDeep, onClick: () => this.start() },
          { label: 'Back to hub', color: '#eadcf0', textColor: C.ink, onClick: () => go('hub') }
        ]
      });
    } else if (this.phase === 'lose') {
      resultModal(ctx, {
        icon: (c, x, y) => drawTarantula(c, x, y, 1.6),
        title: 'Tangled in a web!',
        sub: 'The tarantulas send their regards',
        lines: [`You collected ${this.cinn} Cinnamorolls`, 'The sky is still yours. Try again?'],
        buttons: [
          { label: 'Try again', color: C.skyDeep, onClick: () => this.start() },
          { label: 'Back to hub', color: '#eadcf0', textColor: C.ink, onClick: () => go('hub') }
        ]
      });
    }
  }
};
screens.fly = flyGame;

/* ============================================================
   GAME 4: POTATO GRAND PRIX
   ============================================================ */
const RACE_LANES = [150, 300, 450];
const RACE_ROAD_L = 78, RACE_ROAD_R = 522;
const RACE_ROAD_TOP = 380;

const raceGame = {
  phase: 'ready',
  lane: 1,
  x: 300,
  targetX: 300,
  lives: 3,
  aff: 0,
  score: 0,
  items: [],
  spawnT: .8,
  speed: 300,
  inv: 0,
  time: 0,
  boost: 0,

  enter() { this.reset(); },
  exit() { this.items = []; },

  reset() {
    this.phase = 'ready';
    this.lane = 1;
    this.x = 300;
    this.targetX = 300;
    this.lives = 3;
    this.aff = 0;
    this.score = 0;
    this.items = [];
    this.spawnT = .8;
    this.speed = 300;
    this.inv = 0;
    this.time = 0;
    this.boost = 0;
    this.roadOff = 0;
  },

  start() {
    this.reset();
    this.phase = 'play';
    fx.say('Vroom! Tap left / right to switch lanes', C.goldDeep);
    Snd.sfx.engine();
  },

  spawn() {
    const table = [
      { t: 'tarantula', w: 42 },
      { t: 'affogato', w: 30 },
      { t: 'potato', w: 13 },
      { t: 'dress', w: 10 },
      { t: 'cake', w: 5 }
    ];
    let r = Math.random() * 100;
    let type = table[0].t;
    for (const row of table) {
      if ((r -= row.w) < 0) { type = row.t; break; }
    }
    const lane = (Math.random() * 3) | 0;
    this.items.push({
      type,
      lane,
      x: RACE_LANES[lane],
      y: -60,
      rot: rnd(-.2, .2),
      dead: false
    });
  },

  moveLane(dir) {
    if (this.phase !== 'play') return;
    const next = clamp(this.lane + dir, 0, 2);
    if (next !== this.lane) {
      this.lane = next;
      this.targetX = RACE_LANES[next];
      Snd.sfx.whoosh();
      fx.burst(this.x, 830, 6, [C.white, C.gold], { max: 90, grav: 80, lift: 10, life: .35 });
    }
  },

  collect(it) {
    if (it.type === 'affogato') {
      this.aff++;
      this.score += 25;
      this.boost = .8;
      Snd.sfx.coin();
      fx.burst(it.x, it.y, 16, ['#8b5a3c', '#ffe3a3', C.white]);
      fx.ring(it.x, it.y, C.gold);
      fx.say(`Affogato ${this.aff} / 8`, '#8b5a3c');
      if (this.aff >= 8) this.winGame();
    } else if (it.type === 'dress') {
      this.score += 50;
      Snd.sfx.star();
      fx.burst(it.x, it.y, 18, [C.gold, C.pink, C.lilac, C.white]);
      fx.say('Jamawar silk! +50', C.pinkDeep);
    } else if (it.type === 'potato') {
      this.score += 15;
      Snd.sfx.pop();
      fx.burst(it.x, it.y, 10, [C.brown, C.peach, C.white]);
      fx.say('Potato power! +15', '#7d4f33');
    } else if (it.type === 'cake') {
      this.lives = Math.min(3, this.lives + 1);
      Snd.sfx.star();
      fx.burst(it.x, it.y, 14, [C.pink, C.pinkPale, C.white]);
      fx.say('Birthday cake +1 heart', C.pinkDeep);
    }
  },

  crash(it) {
    if (this.inv > 0) return;
    this.lives--;
    this.inv = 1.5;
    this.speed = Math.max(220, this.speed - 40);
    fx.shake = 15;
    Snd.sfx.bad();
    fx.burst(it.x, it.y, 14, [C.plum, C.lilac, C.white]);
    fx.say('Tarantula roadblock!', C.plum);
    if (this.lives <= 0) {
      this.phase = 'lose';
      fx.shake = 20;
    }
  },

  winGame() {
    this.phase = 'win';
    award('race');
    Snd.sfx.win();
    fx.confetti(150);
    fx.flash = .8;
  },

  update(dt) {
    if (this.phase !== 'play') return;
    this.time += dt;
    this.inv = Math.max(0, this.inv - dt);
    this.boost = Math.max(0, this.boost - dt);
    this.speed = 300 + this.aff * 22 + Math.min(70, this.time * 3);
    this.roadOff = ((this.roadOff || 0) + this.speed * .9 * dt) % 130;
    this.x = lerp(this.x, this.targetX, Math.min(1, dt * 11));

    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawn();
      this.spawnT = Math.max(.42, .88 - this.aff * .035);
    }

    const move = this.speed * dt;
    for (const it of this.items) {
      it.y += move;
      it.rot += dt * .8;
      if (it.y > 724 && it.y < 858 && Math.abs(it.x - this.x) < 54) {
        it.dead = true;
        if (it.type === 'tarantula') this.crash(it);
        else this.collect(it);
        if (this.phase !== 'play') break;
      } else if (it.y > VH + 70) {
        it.dead = true;
      }
    }
    this.items = this.items.filter(i => !i.dead);
  },

  down(x) {
    if (this.phase === 'ready') { this.start(); return; }
    if (this.phase !== 'play') return;
    this.moveLane(x < VW / 2 ? -1 : 1);
  },
  key(e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.moveLane(-1);
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.moveLane(1);
    if (e.key === ' ' && this.phase === 'ready') this.start();
  },

  draw(ctx) {
    // sunset sky
    const sky = ctx.createLinearGradient(0, 0, 0, 420);
    sky.addColorStop(0, '#ffb3c1');
    sky.addColorStop(.55, '#ffd0a8');
    sky.addColorStop(1, '#ffe9c9');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VW, 420);

    const sun = ctx.createRadialGradient(470, 160, 10, 470, 160, 140);
    sun.addColorStop(0, 'rgba(255,243,196,.95)');
    sun.addColorStop(.35, 'rgba(255,200,120,.55)');
    sun.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = sun;
    circ(ctx, 470, 160, 140);
    ctx.fill();

    for (const c of clouds) drawCloud(ctx, c.x, Math.min(c.y, 380), c.s * .9, .3, '255,240,230');

    // grass
    const grass = ctx.createLinearGradient(0, 380, 0, VH);
    grass.addColorStop(0, '#9fe3c9');
    grass.addColorStop(1, '#6fc9ad');
    ctx.fillStyle = grass;
    ctx.fillRect(0, 380, VW, VH - 380);

    // hills
    ctx.fillStyle = 'rgba(143,211,255,.35)';
    ctx.beginPath();
    ctx.moveTo(-20, 400);
    ctx.quadraticCurveTo(120, 320, 270, 396);
    ctx.quadraticCurveTo(430, 470, 620, 360);
    ctx.lineTo(620, 520);
    ctx.lineTo(-20, 520);
    ctx.closePath();
    ctx.fill();

    // road
    ctx.fillStyle = C.road;
    ctx.fillRect(RACE_ROAD_L, RACE_ROAD_TOP, RACE_ROAD_R - RACE_ROAD_L, VH - RACE_ROAD_TOP);
    ctx.fillStyle = C.roadEdge;
    ctx.fillRect(RACE_ROAD_L, RACE_ROAD_TOP, 6, VH - RACE_ROAD_TOP);
    ctx.fillRect(RACE_ROAD_R - 6, RACE_ROAD_TOP, 6, VH - RACE_ROAD_TOP);

    // lane dashes
    const off = this.roadOff || 0;
    ctx.fillStyle = 'rgba(255,247,251,.5)';
    for (let y = RACE_ROAD_TOP - 130 + off; y < VH + 60; y += 130) {
      ctx.fillRect(222.5, y, 5, 64);
      ctx.fillRect(372.5, y, 5, 64);
    }

    // roadside flowers / palms
    for (let i = 0; i < 5; i++) {
      const yy = 360 + i * 128 + Math.sin(artT * .8 + i) * 4;
      drawPalm(ctx, 38, yy, .8 + i * .03, i % 2 ? 1 : -1);
      drawPalm(ctx, 562, yy + 40, .8 + i * .03, i % 2 ? -1 : 1);
    }
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = [C.pink, C.gold, C.white][i % 3];
      circ(ctx, 56 + (i % 2) * 20, 420 + i * 80, 3); ctx.fill();
      circ(ctx, 530 + (i % 2) * 18, 450 + i * 76, 3); ctx.fill();
    }

    // items
    for (const it of this.items) {
      if (it.type === 'tarantula') {
        drawTarantula(ctx, it.x, it.y, 1.18, Math.sin(artT * 9 + it.y * .02) * 4);
      } else {
        drawItem(ctx, it.type, it.x, it.y, 1.3, it.rot);
      }
      ctx.globalAlpha = .2;
      ctx.fillStyle = '#000';
      ell(ctx, it.x, it.y + 26, 20, 6); ctx.fill();
      ctx.globalAlpha = 1;
    }

    // car
    const blink = this.inv > 0 && Math.sin(artT * 22) > 0;
    ctx.globalAlpha = blink ? .45 : 1;
    // headlight beams: warm, soft cones fading into the night
    const beams = ctx.createLinearGradient(0, 768, 0, 592);
    beams.addColorStop(0, 'rgba(255,240,188,.30)');
    beams.addColorStop(.55, 'rgba(255,234,170,.12)');
    beams.addColorStop(1, 'rgba(255,234,170,0)');
    ctx.fillStyle = beams;
    ctx.beginPath();
    ctx.moveTo(this.x - 16, 768);
    ctx.lineTo(this.x - 58, 592);
    ctx.lineTo(this.x - 14, 592);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(this.x + 16, 768);
    ctx.lineTo(this.x + 58, 592);
    ctx.lineTo(this.x + 14, 592);
    ctx.closePath();
    ctx.fill();
    drawLamboTop(ctx, this.x, 800, 1.08);
    if (this.boost > 0) {
      ctx.globalAlpha = .7;
      ctx.fillStyle = C.gold;
      circ(ctx, this.x - 12, 858, 5 + Math.random() * 4); ctx.fill();
      circ(ctx, this.x + 12, 858, 5 + Math.random() * 4); ctx.fill();
    }
    ctx.globalAlpha = 1;

    gameTopBar(ctx, 'Potato Grand Prix');

    // HUD
    drawHearts(ctx, 28, 92, this.lives, 3);
    txt(ctx, 'Affogatos', 160, 68, 12, 'rgba(59,35,64,.6)', 'left', 700);
    progressBar(ctx, 160, 80, 280, 10, this.aff / 8, '#8b5a3c', 'rgba(255,255,255,.5)');
    txt(ctx, `${this.aff} / 8`, 450, 92, 16, C.ink, 'left', 800);
    txt(ctx, String(this.score), 574, 92, 24, C.ink, 'right', 800);

    // speedometer: centered, with lane hints in the free corners
    const kmh = Math.round(80 + this.speed * .3);
    rr(ctx, 235, 900, 130, 40, 20);
    ctx.fillStyle = 'rgba(36,20,47,.45)';
    ctx.fill();
    txt(ctx, `${kmh} km/h`, 300, 920, 15, '#fff', 'center', 800);
    txt(ctx, '◀', 40, 920, 22, 'rgba(255,255,255,.55)', 'center', 800);
    txt(ctx, '▶', 560, 920, 22, 'rgba(255,255,255,.55)', 'center', 800);

    if (this.phase === 'ready') {
      resultModal(ctx, {
        icon: (c, x, y) => {
          drawLambo(c, x - 6, y + 24, .82, -.08);
          drawSnoopy(c, x + 50, y + 14, .48);
        },
        title: 'Potato Grand Prix',
        sub: 'Snoopy takes the wheel of a Lamborghini',
        lines: [
          'Tap the left / right side to change lanes',
          'Collect 8 affogatos to win',
          'Dodge the tarantula roadblocks',
          'Silk, potato & birthday cake = bonus'
        ],
        buttons: [
          { label: 'Start the engine', color: C.goldDeep, onClick: () => this.start() },
          { label: 'Back to hub', color: '#eadcf0', textColor: C.ink, onClick: () => go('hub') }
        ]
      });
    } else if (this.phase === 'win') {
      const all = starCount() === 4;
      resultModal(ctx, {
        star: true,
        title: 'Affogato champion!',
        sub: 'Snoopy has excellent taste',
        lines: [
          `Score ${this.score}, ${this.aff} affogatos`,
          all ? 'All four stars are shining!' : 'One birthday star earned'
        ],
        buttons: [
          ...(all ? [{ label: 'Grand finale', gradient: ['#ff8cc1', '#e8579a'], onClick: () => go('finale') }] : []),
          { label: 'Race again', color: C.goldDeep, onClick: () => this.start() },
          { label: 'Back to hub', color: '#eadcf0', textColor: C.ink, onClick: () => go('hub') }
        ]
      });
    } else if (this.phase === 'lose') {
      resultModal(ctx, {
        icon: (c, x, y) => drawTarantula(c, x, y, 1.6),
        title: 'Tarantula roadblock!',
        sub: 'The Lamborghini needs a pit stop',
        lines: [`You collected ${this.aff} affogatos`, 'The road is waiting. Try again?'],
        buttons: [
          { label: 'Try again', color: C.goldDeep, onClick: () => this.start() },
          { label: 'Back to hub', color: '#eadcf0', textColor: C.ink, onClick: () => go('hub') }
        ]
      });
    }
  }
};
screens.race = raceGame;

function drawPalm(ctx, x, y, s, dir) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = '#7d4f33';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 40);
  ctx.quadraticCurveTo(dir * 5, 10, dir * 10, -26);
  ctx.stroke();
  ctx.fillStyle = '#3aa88a';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * .5;
    ctx.save();
    ctx.translate(dir * 10, -26);
    ctx.rotate(a);
    ell(ctx, 0, 0, 18, 5); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/* ============================================================
   THE FINALE
   ============================================================ */
const finale = {
  t: 0,
  shown: 0,
  burstT: 0,
  letter: [],
  cakeBites: 0,
  cakePopupOpen: false,

  enter() {
    this.t = 0;
    this.shown = 0;
    this.burstT = .4;
    this.cakeBites = 0;
    this.cakePopupOpen = false;
    this.letter = [
      `Dear ${playerName},`,
      'You are the sprinkles on the cake,',
      'the sparkle in the sky,',
      'and the reason this little world',
      'is worth celebrating.',
      '',
      'May your day be as sweet as affogato,',
      'as soft as a Cinnamoroll cloud,',
      'as fast as a Lamborghini,',
      'and as fancy as silk jamawar.',
      '',
      "And here's a chocolate cheesecake birthday cake!",
      "Go shawty, it's your birthday!"
    ];
    Snd.startMusic();
    Snd.sfx.win();
    fx.confetti(180);
    fx.flash = .5;
  },

  eatCake() {
    if (this.cakePopupOpen || this.cakeBites >= 4) return;
    this.cakeBites++;
    Snd.sfx.pop();
    if (this.cakeBites === 4) this.cakePopupOpen = true;
  },

  update(dt) {
    this.t += dt;
    this.shown = Math.min(400, this.shown + dt * 52);
    this.burstT -= dt;
    if (this.burstT <= 0) {
      fx.firework(rnd(70, VW - 70), rnd(90, 300));
      Snd.sfx.pop();
      this.burstT = rnd(.8, 1.7);
    }
    if (Math.random() < dt * .9) fx.confetti(12);
  },

  draw(ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, VH);
    bg.addColorStop(0, '#2b1a3d');
    bg.addColorStop(.45, '#5a2a5a');
    bg.addColorStop(1, '#a83a72');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, VW, VH);

    // stars
    for (let i = 0; i < 60; i++) {
      const x = (i * 137.5) % VW;
      const y = (i * 83.7) % 430;
      const a = .25 + .55 * (0.5 + 0.5 * Math.sin(this.t * 2 + i));
      drawSparkle(ctx, x, y, 1.5 + (i % 3), '#fff', a);
    }

    // glow
    const glow = ctx.createRadialGradient(VW / 2, 180, 20, VW / 2, 180, 320);
    glow.addColorStop(0, 'rgba(255,209,102,.22)');
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VW, 520);

    // bunting
    drawBunting(ctx, -10, [C.gold, C.pink, C.lilac, C.sky, C.mint, C.coral]);

    // floating little icons: tucked into the side gutters, clear of the letter
    const floatY = Math.sin(this.t * 1.6) * 5;
    ctx.globalAlpha = .9;
    drawCapybara(ctx, 26, 352 + floatY, .38);
    drawTarantula(ctx, 574, 392 - floatY, .34);
    drawCinnamoroll(ctx, 26, 690 - floatY, .38);
    drawSnoopy(ctx, 574, 704 + floatY, .38);
    ctx.globalAlpha = 1;

    // title
    txt(ctx, 'Happy Birthday', VW / 2, 132, 31, '#ffe6f2', 'center', 700, true);
    const nameStr = playerName + '!!';
    const nameSize = fitText(ctx, nameStr, 520, 58, 26, 800, true);
    const grd = ctx.createLinearGradient(140, 0, 460, 0);
    grd.addColorStop(0, '#ffd166');
    grd.addColorStop(.45, '#ff9ecb');
    grd.addColorStop(1, '#fff3c4');
    txt(ctx, nameStr, VW / 2, 202, nameSize, grd, 'center', 800, true);

    drawSparkle(ctx, 72, 170, 12, C.gold, .8);
    drawSparkle(ctx, 528, 190, 9, C.pink, .8);
    drawSparkle(ctx, 96, 222, 6, C.white, .6);
    drawSparkle(ctx, 506, 150, 6, C.white, .6);

    txt(ctx, "Go shawty, it's your birthday", VW / 2, 256, 15, 'rgba(255,247,251,.8)', 'center', 700);

    for (let i = 0; i < 4; i++) drawStar(ctx, 270 + i * 20, 288, 8, true, C.gold);

    // letter card
    panel(ctx, 50, 318, 500, 474, '#fff7fb', 30);
    ctx.save();
    rr(ctx, 50, 318, 500, 474, 30);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,126,182,.06)';
    circ(ctx, 70, 350, 90); ctx.fill();
    circ(ctx, 530, 760, 110); ctx.fill();
    ctx.restore();

    const lines = this.letter;
    let remaining = Math.floor(this.shown);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const take = Math.min(line.length, Math.max(0, remaining));
      if (take > 0) {
        const isTitle = i === 0;
        const y = 362 + i * 28;
        txt(
          ctx,
          line.slice(0, take),
          isTitle ? VW / 2 : 84,
          y,
          isTitle ? 19 : 15.5,
          isTitle ? C.pinkDeep : C.inkSoft,
          isTitle ? 'center' : 'left',
          isTitle ? 800 : 600,
          isTitle
        );
      }
      remaining -= line.length;
      if (remaining <= 0) break;
    }

    if (this.shown >= 330) {
      txt(ctx, 'with all my love ♥', VW / 2, 750, 13, 'rgba(59,35,64,.55)', 'center', 700, true);
    }

    if (this.cakeBites < 4) {
      clickables.push({
        x: 410, y: 686, w: 116, h: 104,
        onClick: () => this.eatCake()
      });
    }
    drawChocolateCheesecake(ctx, 468, 779, .9, this.cakeBites);
    if (this.cakeBites < 4) {
      txt(ctx, 'Chocolate cheesecake!', 468, 687, 10, '#6b3525', 'center', 700);
    }

    // buttons
    button(ctx, {
      x: 50, y: 818, w: 235, h: 52,
      label: 'Back to hub',
      color: '#eadcf0', textColor: C.ink,
      size: 16,
      onClick: () => go('hub')
    });
    button(ctx, {
      x: 315, y: 818, w: 235, h: 52,
      label: 'Play again',
      gradient: ['#ff8cc1', '#e8579a'],
      size: 16,
      onClick: () => {
        resetProgress();
        go('hub');
        fx.confetti(120);
      }
    });

    txt(ctx, 'made with cake, confetti & love', VW / 2, 926, 12, 'rgba(255,247,251,.55)', 'center', 600);

    if (this.cakePopupOpen) {
      clickables.length = 0;
      dimScreen(ctx, .62);
      panel(ctx, 70, 382, 460, 196, '#fff7fb', 28);
      txt(ctx, 'Did you eat the whole cake', VW / 2, 436, 20, C.ink, 'center', 800);
      txt(ctx, 'without sharing? 🥺', VW / 2, 468, 20, C.pinkDeep, 'center', 800);
      button(ctx, {
        x: 155, y: 503, w: 290, h: 48,
        label: "I'll share next time",
        color: C.pinkDeep,
        size: 15,
        onClick: () => { this.cakePopupOpen = false; }
      });
    }
  }
};
screens.finale = finale;

/* ============================================================
   BOOT
   ============================================================ */
loadSave();
// Don't re-congratulate on every reload once the four stars are already saved.
congratsShown = starCount() === 4;
nameInput.value = playerName === 'Birthday Star' ? '' : playerName;
introBack.classList.remove('visible');

// intro state is the canvas background behind the HTML card
if (window.matchMedia && window.matchMedia('(pointer:fine)').matches) {
  setTimeout(() => { if (state === 'name') nameInput.focus(); }, 450);
}

let lastFrame = performance.now();
function frame(ts) {
  const dt = Math.min(.05, (ts - lastFrame) / 1000);
  lastFrame = ts;

  updateArt(dt);
  fx.update(dt);
  screens[state]?.update?.(dt);

  clickables.length = 0;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, VW, VH);

  g.save();
  if (fx.shake > 0) {
    g.translate((Math.random() - .5) * fx.shake, (Math.random() - .5) * fx.shake);
  }
  screens[state]?.draw?.(g);
  g.restore();

  fx.draw(g);

  if (fade > 0) {
    g.fillStyle = `rgba(255,247,251,${fade})`;
    g.fillRect(0, 0, VW, VH);
    fade = Math.max(0, fade - dt * 3.4);
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* debug / tinkering hatch (also handy for GitHub Pages demos) */
window.__bd = {
  get state() { return state; },
  get name() { return playerName; },
  get stars() { return { ...stars }; },
  get midi() { return Snd.midiInfo; },
  go,
  award,
  resetProgress,
  showCongrats,
  hideCongrats,
  games: { cake: cakeGame, ttt: tttGame, fly: flyGame, race: raceGame },
  finale,
  screens,
  sound: Snd,
  fx,
  allStars() {
    for (const k of GAME_KEYS) stars[k] = true;
    saveStars();
  }
};