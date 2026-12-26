// Canvas drawing helpers shared by all templates.
import { W, H } from './util.js';

export function shade(hex, f) {
  // f > 0 lightens towards white, f < 0 darkens towards black.
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)));
  return `rgb(${ch[0]},${ch[1]},${ch[2]})`;
}

export function drawBackground(ctx, bg, scroll = 0) {
  if (bg.type === 'gradient') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, bg.color1);
    g.addColorStop(1, bg.color2);
    ctx.fillStyle = g;
  } else ctx.fillStyle = bg.color1;
  ctx.fillRect(0, 0, W, H);
  if (bg.type === 'stars') {
    ctx.fillStyle = bg.color2;
    for (let i = 0; i < 56; i++) {
      const layer = 1 + (i % 3);
      let x = ((i * 137) % W) - scroll * 0.04 * layer;
      x = ((x % W) + W) % W;
      const y = ((i * 71 + i * i * 3) % H + H) % H;
      ctx.globalAlpha = 0.35 + layer * 0.2;
      ctx.fillRect(x, y, layer, layer);
    }
    ctx.globalAlpha = 1;
  } else if (bg.type === 'grid') {
    ctx.strokeStyle = bg.color2;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    const off = -((scroll * 0.5) % 32);
    ctx.beginPath();
    for (let x = off; x < W; x += 32) { ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, H); }
    for (let y = 0; y < H; y += 32) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

export function drawCharacter(ctx, ch, x, y, w, h, facing = 1) {
  ctx.save();
  ctx.fillStyle = ch.color;
  ctx.beginPath();
  if (ch.shape === 'round') ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (ch.shape === 'triangle') { ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); }
  else if (ch.shape === 'ghost') {
    ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo(x + w, y + h);
    const n = 3, sw = w / n;
    for (let i = 0; i < n; i++) { ctx.lineTo(x + w - sw * (i + 0.5), y + h - h * 0.14); ctx.lineTo(x + w - sw * (i + 1), y + h); }
    ctx.closePath();
  } else if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.22);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  if (ch.eyes) {
    const r = Math.max(2, Math.min(w, h) * 0.13);
    const ey = y + h * (ch.shape === 'triangle' ? 0.62 : 0.38);
    for (const fx of [0.3, 0.7]) {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x + w * fx, ey, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.arc(x + w * fx + facing * r * 0.4, ey, r * 0.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

export function drawText(ctx, str, x, y, o = {}) {
  ctx.save();
  ctx.font = `${o.weight || 700} ${o.size || 16}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.fillStyle = o.color || '#fff';
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = o.baseline || 'alphabetic';
  if (o.shadow) { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 4; }
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function wrapText(ctx, str, maxW, font) {
  ctx.save();
  if (font) ctx.font = font;
  const out = [];
  for (const para of String(str).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) { out.push(line); line = word; } else line = test;
    }
    out.push(line);
  }
  ctx.restore();
  return out;
}

export function drawCoin(ctx, x, y, color, t = 0) {
  const sx = Math.abs(Math.cos(t * 3 + x * 0.05)) * 0.6 + 0.4;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, 7 * sx, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = shade(color, -0.35); ctx.lineWidth = 2; ctx.stroke();
}
