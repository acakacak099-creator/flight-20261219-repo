// render.js — painted canvas rendering: chase view over the archipelago,
// lit instruments, harbour-chart campaign screens, career log.

import { AIRFIELDS, FEATS, ISLANDS, PARTS, REFITS, SORTIES, bearingDeg, distKm, fieldById } from './world.js';

export const W = 1280, H = 720;
const INK = '#21303a', PAPER = '#f3e9d2', GOLD = '#e8b34b', TEAL = '#1d6f77', RED = '#c0452f';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function text(ctx, s, x, y, size = 20, color = PAPER, align = 'left', font = 'Georgia') {
  ctx.fillStyle = color; ctx.font = `${size}px ${font}, serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function button(ctx, clickables, id, x, y, w, h, label, opts = {}) {
  const hot = opts.hot, dim = opts.dim;
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = dim ? 'rgba(60,70,76,.75)' : hot ? GOLD : 'rgba(20,52,66,.88)';
  ctx.fill();
  ctx.strokeStyle = hot ? '#fff2cf' : 'rgba(243,233,210,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2, opts.size || 19, dim ? '#9fb2ba' : hot ? INK : PAPER, 'center');
  if (!dim) clickables.push({ id, x, y, w, h });
}

// ---------- chase view ----------

function project(s, wx, wy, altFt) {
  const h = s.heading * Math.PI / 180;
  const dx = wx - s.x, dy = wy - s.y;
  const fwd = dx * Math.sin(h) + dy * Math.cos(h);
  const right = dx * Math.cos(h) - dy * Math.sin(h);
  if (fwd < 0.25) return null;
  const F = 640;
  return {
    x: W / 2 + right / fwd * F - s.bank * 60,
    y: 318 - (altFt - s.alt) / (fwd * 3280) * F + s.pitch * 46,
    fwd, scale: F / fwd,
  };
}

function drawIsland(ctx, s, isl) {
  const base = project(s, isl.x, isl.y, 0);
  if (!base || base.fwd > 130) return;
  const w = isl.r * base.scale * 0.58;
  const peakH = Math.max(12, isl.peak * 6.5 / (base.fwd * 3280) * 640);
  // sand rim + lagoon
  ctx.fillStyle = 'rgba(120,205,200,.5)';
  ctx.beginPath(); ctx.ellipse(base.x, base.y, w * 1.18, w * 0.16, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e6cf9a';
  ctx.beginPath(); ctx.ellipse(base.x, base.y, w, w * 0.13, 0, 0, 7); ctx.fill();
  // green cone with a lit shoulder
  const grad = ctx.createLinearGradient(base.x - w, base.y, base.x + w, base.y);
  grad.addColorStop(0, '#2c6e4e'); grad.addColorStop(0.55, '#3f9264'); grad.addColorStop(1, '#20513a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(base.x - w, base.y);
  ctx.quadraticCurveTo(base.x - w * 0.35, base.y - peakH * 0.75, base.x, base.y - peakH);
  ctx.quadraticCurveTo(base.x + w * 0.4, base.y - peakH * 0.7, base.x + w, base.y);
  ctx.closePath(); ctx.fill();
  if (isl.peak > 1400) {
    ctx.fillStyle = 'rgba(255,244,214,.85)';
    ctx.beginPath();
    ctx.moveTo(base.x - w * 0.13, base.y - peakH * 0.82);
    ctx.lineTo(base.x, base.y - peakH); ctx.lineTo(base.x + w * 0.13, base.y - peakH * 0.82);
    ctx.closePath(); ctx.fill();
  }
  if (base.fwd < 55) text(ctx, isl.name, base.x, base.y + 16, 15, 'rgba(243,233,210,.9)', 'center');
}

function drawRunway(ctx, s, f, t) {
  const rad = f.rwy * Math.PI / 180;
  const L = 1.15, Wd = 0.14;
  const corners = [[-L, -Wd], [L, -Wd], [L, Wd], [-L, Wd]].map(([a, b]) => {
    const wx = f.x + Math.sin(rad) * a + Math.cos(rad) * b;
    const wy = f.y + Math.cos(rad) * a - Math.sin(rad) * b;
    return project(s, wx, wy, f.elev);
  });
  if (corners.some(c => !c)) return;
  ctx.fillStyle = '#5a5148';
  ctx.beginPath();
  corners.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.max(1, corners[0].scale * 0.02);
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  const c1 = project(s, f.x - Math.sin(rad) * L, f.y - Math.cos(rad) * L, f.elev);
  const c2 = project(s, f.x + Math.sin(rad) * L, f.y + Math.cos(rad) * L, f.elev);
  if (c1 && c2) { ctx.moveTo(c1.x, c1.y); ctx.lineTo(c2.x, c2.y); }
  ctx.stroke(); ctx.setLineDash([]);
  // beacon + windsock pole
  const bp = project(s, f.x, f.y, f.elev + 260);
  if (bp) {
    const blink = Math.sin(t * 4) > 0;
    ctx.fillStyle = blink ? '#ffd76a' : 'rgba(255,215,106,.35)';
    ctx.beginPath(); ctx.arc(bp.x, bp.y, Math.max(2.5, bp.scale * 0.05), 0, 7); ctx.fill();
    text(ctx, f.name + (s.fieldClosed(f) ? '  ✕ CLOSED' : ''), bp.x, bp.y - 20, 16,
      s.fieldClosed(f) ? '#ff9a7a' : PAPER, 'center');
  }
}

function drawRing(ctx, s, r, t, next) {
  const p = project(s, r.x, r.y, r.alt);
  if (!p || p.fwd > 90) return;
  const rad = Math.max(7, Math.min(150, p.scale * 0.42));
  ctx.strokeStyle = next ? GOLD : 'rgba(243,233,210,.65)';
  ctx.lineWidth = next ? 7 : 4;
  ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, 7); ctx.stroke();
  ctx.strokeStyle = 'rgba(192,69,47,.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(p.x, p.y, rad, t % 6.28, t % 6.28 + 1.1); ctx.stroke();
  if (next) text(ctx, '▼', p.x, p.y - rad - 18 + Math.sin(t * 3) * 4, 22, GOLD, 'center');
}

function drawPlane(ctx, s, t) {
  const cx = W / 2, cy = 432 - s.pitch * 34;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.84, 0.84);
  ctx.rotate(s.bank * 0.62);
  const bob = Math.sin(t * 9) * (s.throttle > 0.1 ? 1.6 : 0.4);
  ctx.translate(0, bob);
  // shadow of spray / slipstream
  // wings
  const wingGrad = ctx.createLinearGradient(-260, 0, 260, 0);
  wingGrad.addColorStop(0, '#b8432f'); wingGrad.addColorStop(0.5, '#e0664a'); wingGrad.addColorStop(1, '#b8432f');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-268, 26); ctx.quadraticCurveTo(-120, -6, -34, -2);
  ctx.lineTo(34, -2); ctx.quadraticCurveTo(120, -6, 268, 26);
  ctx.lineTo(252, 44); ctx.quadraticCurveTo(0, 16, -252, 44);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f3e9d2';
  ctx.fillRect(-268, 24, 44, 12); ctx.fillRect(224, 24, 44, 12);
  // tail
  ctx.fillStyle = '#c24c35';
  ctx.beginPath();
  ctx.moveTo(-86, 66); ctx.lineTo(86, 66); ctx.lineTo(70, 84); ctx.lineTo(-70, 84);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8b34b';
  ctx.beginPath();
  ctx.moveTo(-8, 84); ctx.lineTo(0, 30); ctx.lineTo(10, 84); ctx.closePath(); ctx.fill();
  // fuselage
  const fus = ctx.createLinearGradient(0, -46, 0, 92);
  fus.addColorStop(0, '#f6ecd4'); fus.addColorStop(0.55, '#e3d3ac'); fus.addColorStop(1, '#b8a276');
  ctx.fillStyle = fus;
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.quadraticCurveTo(34, -30, 30, 30);
  ctx.quadraticCurveTo(24, 78, 0, 92);
  ctx.quadraticCurveTo(-24, 78, -30, 30);
  ctx.quadraticCurveTo(-34, -30, 0, -52);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(33,48,58,.35)'; ctx.lineWidth = 2; ctx.stroke();
  // cockpit + pilot scarf
  ctx.fillStyle = '#274b5c';
  ctx.beginPath(); ctx.ellipse(0, 6, 17, 26, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8b34b';
  ctx.beginPath(); ctx.arc(0, -2, 9, 0, 7); ctx.fill();
  ctx.strokeStyle = RED; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(6, 4);
  ctx.quadraticCurveTo(34, 14 + Math.sin(t * 11) * 5, 58, 26 + Math.sin(t * 13) * 7);
  ctx.stroke();
  // mailbag stripe + registration
  ctx.fillStyle = TEAL; ctx.fillRect(-29, 38, 58, 10);
  text(ctx, 'SP-9', 0, 62, 15, INK, 'center');
  // prop blur
  if (s.throttle > 0.03) {
    ctx.strokeStyle = `rgba(240,240,230,${0.16 + s.throttle * 0.2})`;
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.ellipse(0, -52, 74, 13, 0, 0, 7); ctx.stroke();
  }
  ctx.restore();
}

function gauge(ctx, x, y, r, label, value, frac, unit) {
  ctx.fillStyle = 'rgba(16,30,38,.92)';
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.strokeStyle = 'rgba(243,233,210,.7)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = GOLD; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * (r - 13), y + Math.sin(a) * (r - 13)); ctx.stroke();
  text(ctx, value, x, y + r * 0.42, 17, PAPER, 'center');
  text(ctx, label + (unit ? ' ' + unit : ''), x, y - r - 12, 13, '#cfe3ea', 'center');
}

function drawInstruments(ctx, s, career) {
  // panel
  const grad = ctx.createLinearGradient(0, 578, 0, 720);
  grad.addColorStop(0, 'rgba(24,38,46,.88)'); grad.addColorStop(1, 'rgba(10,20,27,.96)');
  ctx.fillStyle = grad; ctx.fillRect(0, 582, W, 138);
  ctx.fillStyle = '#c9a86a'; ctx.fillRect(0, 582, W, 3);
  gauge(ctx, 120, 656, 46, 'SPEED', String(Math.round(s.speed)), s.speed / 180, 'kt');
  gauge(ctx, 252, 656, 46, 'ALT', String(Math.round(s.alt)), (s.alt % 5000) / 5000, 'ft');
  gauge(ctx, 384, 656, 46, 'CLIMB', String(Math.round(s.vsi)), 0.5 + s.vsi / 2600, 'fpm');
  gauge(ctx, 896, 656, 46, 'FUEL', String(Math.round(s.fuel)), s.fuel / s.fuelCap, '');
  // throttle quadrant
  text(ctx, 'THROTTLE', 520, 612, 13, '#cfe3ea', 'center');
  rr(ctx, 492, 626, 56, 76, 8); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
  ctx.fillStyle = GOLD;
  const th = s.throttle * 68;
  ctx.fillRect(500, 626 + 72 - th, 40, th);
  text(ctx, Math.round(s.throttle * 100) + '%', 520, 714, 14, PAPER, 'center');
  // flaps / brake / gear state
  text(ctx, `FLAPS ${s.flaps ? 'DOWN' : 'UP'}`, 640, 626, 16, s.flaps ? GOLD : '#9fb2ba', 'center');
  text(ctx, s.onGround ? 'ON GROUND' : 'AIRBORNE', 640, 656, 16, s.onGround ? '#9fd8a8' : GOLD, 'center');
  text(ctx, `WIND ${String(Math.round(s.windDir)).padStart(3, '0')}°/${s.windKt}kt`, 640, 686, 15, '#cfe3ea', 'center');
  // damage board
  text(ctx, 'AIRFRAME', 1064, 606, 13, '#cfe3ea', 'center');
  PARTS.forEach((p, i) => {
    const x = 988 + (i % 3) * 76, y = 628 + Math.floor(i / 3) * 42;
    const d = s.damage[p];
    text(ctx, p.toUpperCase(), x + 30, y, 12, '#cfe3ea', 'center');
    rr(ctx, x, y + 10, 60, 9, 4); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
    ctx.fillStyle = d > 55 ? RED : d > 25 ? GOLD : '#7fc98a';
    if (d > 0) { rr(ctx, x, y + 10, 60 * Math.min(1, d / 100), 9, 4); ctx.fill(); }
  });
  // compass strip
  rr(ctx, 470, 14, 340, 40, 8); ctx.fillStyle = 'rgba(16,30,38,.82)'; ctx.fill();
  ctx.strokeStyle = '#c9a86a'; ctx.stroke();
  for (let d = -60; d <= 60; d += 15) {
    const hdg = ((Math.round(s.heading) + d) % 360 + 360) % 360;
    const x = 640 + d * 2.6;
    const label = hdg === 0 ? 'N' : hdg === 90 ? 'E' : hdg === 180 ? 'S' : hdg === 270 ? 'W' : String(Math.round(hdg / 10)).padStart(2, '0');
    text(ctx, label, x, 34, hdg % 90 === 0 ? 19 : 14, hdg % 90 === 0 ? GOLD : PAPER, 'center');
  }
  ctx.fillStyle = RED;
  ctx.beginPath(); ctx.moveTo(640, 56); ctx.lineTo(632, 44); ctx.lineTo(648, 44); ctx.closePath(); ctx.fill();
  text(ctx, String(Math.round(s.heading)).padStart(3, '0') + '°', 640, 74, 16, PAPER, 'center');
}

function drawMinimap(ctx, s, career) {
  const x0 = 1036, y0 = 86, w = 224, h = 190;
  rr(ctx, x0, y0, w, h, 10);
  ctx.fillStyle = 'rgba(18,44,58,.86)'; ctx.fill();
  ctx.strokeStyle = 'rgba(201,168,106,.8)'; ctx.lineWidth = 2; ctx.stroke();
  const mx = wx => x0 + (wx + 95) / 230 * w;
  const my = wy => y0 + h - (wy + 95) / 185 * h;
  for (const isl of ISLANDS) {
    ctx.fillStyle = 'rgba(63,146,100,.85)';
    ctx.beginPath(); ctx.ellipse(mx(isl.x), my(isl.y), isl.r * 0.95, isl.r * 0.8, 0, 0, 7); ctx.fill();
  }
  if (s.front && (career.refits.radar || s.rainHere() > 0.05 || distKm(s, s.front) < 55)) {
    ctx.fillStyle = 'rgba(52,64,84,.78)';
    ctx.beginPath(); ctx.ellipse(mx(s.front.x), my(s.front.y), s.front.r * 0.95, s.front.r * 0.8, 0, 0, 7); ctx.fill();
    text(ctx, 'FRONT', mx(s.front.x), my(s.front.y), 13, '#cfe3ea', 'center');
  }
  for (const f of AIRFIELDS) {
    ctx.fillStyle = s.fieldClosed(f) ? RED : GOLD;
    ctx.beginPath(); ctx.arc(mx(f.x), my(f.y), 4.5, 0, 7); ctx.fill();
  }
  for (const r of s.rings) if (!r.hit) {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mx(r.x), my(r.y), 5, 0, 7); ctx.stroke();
  }
  // plane arrow
  ctx.save();
  ctx.translate(mx(s.x), my(s.y));
  ctx.rotate(s.heading * Math.PI / 180);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, 'CHART', x0 + w / 2, y0 + 14, 12, '#cfe3ea', 'center');
}

export function drawFlight(ctx, s, career, t) {
  const rain = s.rainHere();
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, 420);
  if (s.night) { sky.addColorStop(0, '#0a1626'); sky.addColorStop(1, '#274b63'); }
  else if (rain > 0.3) { sky.addColorStop(0, '#4a5a68'); sky.addColorStop(1, '#93a7ad'); }
  else { sky.addColorStop(0, '#7ec3dd'); sky.addColorStop(0.7, '#cdeaf0'); sky.addColorStop(1, '#f7e3b0'); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 430);
  // sun / moon
  ctx.fillStyle = s.night ? '#f3e9d2' : 'rgba(255,226,150,.95)';
  ctx.beginPath(); ctx.arc(1090, 92, s.night ? 30 : 44, 0, 7); ctx.fill();
  if (s.night) for (let i = 0; i < 70; i++) {
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.fillRect((i * 173) % W, (i * 97) % 300, 2, 2);
  }
  // sea
  const sea = ctx.createLinearGradient(0, 318, 0, 600);
  sea.addColorStop(0, s.night ? '#123a4d' : '#2e8fa3');
  sea.addColorStop(1, s.night ? '#0a2434' : '#17617a');
  ctx.fillStyle = sea; ctx.fillRect(0, 318, W, 282);
  ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = 336 + i * 10 + Math.sin(t * 1.4 + i) * 2;
    const off = (i * 137 + t * 26) % 320;
    ctx.beginPath(); ctx.moveTo(off - 160, y); ctx.lineTo(off - 60, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(off + 480, y); ctx.lineTo(off + 600, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(off + 980, y); ctx.lineTo(off + 1080, y); ctx.stroke();
  }
  // storm wall
  if (s.front) {
    const p = project(s, s.front.x, s.front.y, 5200);
    if (p && p.fwd < 130) {
      const w = s.front.r * p.scale * 1.5, hgt = Math.min(430, 5200 / (p.fwd * 3280) * 640);
      const g = ctx.createLinearGradient(0, p.y - hgt, 0, p.y + 60);
      g.addColorStop(0, 'rgba(38,48,64,.92)'); g.addColorStop(1, 'rgba(70,86,100,.55)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(p.x, p.y - hgt / 2 + 40, w, hgt / 2 + 50, 0, 0, 7); ctx.fill();
      if (Math.sin(t * 2.7) > 0.93) {
        ctx.strokeStyle = 'rgba(255,240,170,.95)'; ctx.lineWidth = 4;
        ctx.beginPath();
        let lx = p.x + Math.sin(t * 40) * w * 0.4, ly = p.y - hgt;
        ctx.moveTo(lx, ly);
        for (let i = 0; i < 5; i++) { lx += Math.sin(t * 31 + i * 7) * 26; ly += hgt / 5; ctx.lineTo(lx, ly); }
        ctx.stroke();
      }
    }
  }
  // islands far to near, runways, rings
  const sorted = [...ISLANDS].sort((a, b) => distKm(s, b) - distKm(s, a));
  for (const isl of sorted) drawIsland(ctx, s, isl);
  for (const f of AIRFIELDS) drawRunway(ctx, s, f, t);
  const next = s.rings.find(r => !r.hit);
  for (const r of s.rings) if (!r.hit) drawRing(ctx, s, r, t, r === next);
  // clouds
  ctx.fillStyle = s.night ? 'rgba(30,48,66,.8)' : 'rgba(255,255,255,.82)';
  for (let i = 0; i < 14; i++) {
    const wx = ((i * 53) % 240) - 110, wy = ((i * 37) % 190) - 95;
    const p = project(s, wx, wy, 4200 + (i % 4) * 700);
    if (!p || p.fwd > 110) continue;
    const w = Math.min(190, p.scale * 4.5);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, w, w * 0.24, 0, 0, 7);
    ctx.ellipse(p.x - w * 0.4, p.y + 6, w * 0.55, w * 0.18, 0, 0, 7);
    ctx.ellipse(p.x + w * 0.42, p.y + 5, w * 0.6, w * 0.2, 0, 0, 7);
    ctx.fill();
  }
  drawPlane(ctx, s, t);
  if (rain > 0.04) {
    ctx.fillStyle = `rgba(40,54,70,${rain * 0.28})`; ctx.fillRect(0, 0, W, 600);
    ctx.strokeStyle = 'rgba(220,238,248,.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 90 * rain; i++) {
      const x = (i * 149 + t * 620) % W, y = (i * 211 + t * 980) % 600;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 30); ctx.stroke();
    }
  }
  if (s.night) { ctx.fillStyle = 'rgba(4,10,22,.34)'; ctx.fillRect(0, 0, W, 582); }

  // objective panel
  rr(ctx, 18, 16, 392, 128, 12);
  ctx.fillStyle = 'rgba(16,30,38,.86)'; ctx.fill();
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2; ctx.stroke();
  const tgt = s.target();
  const dKm = distKm(s, tgt);
  text(ctx, `SORTIE ${s.def.id} — ${s.def.name.toUpperCase()}`, 36, 42, 19, GOLD);
  const goalName = tgt === s.dest || tgt === s.home
    ? (s.phase === 'return' ? s.home.name : s.dest.name) : 'next ring';
  text(ctx, `→ ${goalName}  ${dKm.toFixed(0)} km  brg ${String(Math.round(bearingDeg(s, tgt))).padStart(3, '0')}°`, 36, 72, 18, PAPER);
  text(ctx, `Rings ${s.ringsHit}/${s.rings.length}` +
    (s.def.kind === 'drop' ? (s.dropped ? ' · cargo away ✓' : ' · SPACE to drop') : '') +
    (s.def.kind === 'rescue' ? (s.pickedUp ? ' · patient aboard' : ' · land to pick up') : ''), 36, 100, 16, '#cfe3ea');
  text(ctx, s.fuel < 15 ? '⚠ FUEL LOW' : `Fuel ${Math.round(s.fuel)} · ${s.onGround ? 'roll & rotate' : 'fly the rings'}`, 36, 126, 16,
    s.fuel < 15 ? '#ff9a7a' : '#9fd8a8');

  drawMinimap(ctx, s, career);
  drawInstruments(ctx, s, career);

  if (s.messageT > 0 && s.message) {
    rr(ctx, 290, 516, 700, 46, 10);
    ctx.fillStyle = 'rgba(16,30,38,.9)'; ctx.fill();
    ctx.strokeStyle = GOLD; ctx.stroke();
    text(ctx, s.message, W / 2, 540, 19, PAPER, 'center');
  }
  if (s.decision) {
    rr(ctx, 340, 168, 600, 196, 14);
    ctx.fillStyle = 'rgba(20,32,42,.96)'; ctx.fill();
    ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, s.decision.kind === 'closed' ? '⚠ DESTINATION CLOSING' : '⚠ FUEL DECISION', W / 2, 202, 26, '#ff9a7a', 'center');
    text(ctx, s.decision.kind === 'closed'
      ? `The front is over ${s.decision.field.name}. Push through the weather,`
      : `Fuel is thin and ${s.decision.field.name} is far. Push on,`,
      W / 2, 242, 19, PAPER, 'center');
    text(ctx, 'or divert to the nearest open field and finish the leg after?', W / 2, 272, 19, PAPER, 'center');
    text(ctx, 'Press 1 — PUSH ON        Press 2 — DIVERT', W / 2, 322, 21, GOLD, 'center');
  }
  text(ctx, 'W/S throttle · ↑/↓ pitch · ←/→ bank · Q/E rudder · F flaps · B brake · SPACE drop · R repair · M mute · P pause',
    W / 2, 570, 14, 'rgba(243,233,210,.85)', 'center');
}

// ---------- screens ----------

function chartBackground(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#f7ecd2'); g.addColorStop(1, '#ecd9ae');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(120,96,58,.18)'; ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
}

export function drawTitle(ctx, career, t) {
  const clickables = [];
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#2b6a8a'); sky.addColorStop(0.55, '#79b5c9'); sky.addColorStop(0.72, '#f7d98f'); sky.addColorStop(1, '#1d6f77');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,226,150,.95)';
  ctx.beginPath(); ctx.arc(1020, 150, 62, 0, 7); ctx.fill();
  // island silhouettes
  for (const [x, y, w, hgt, c] of [[180, 520, 420, 150, '#2c6e4e'], [1050, 545, 520, 190, '#20513a'], [620, 560, 300, 90, '#3f9264']]) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.quadraticCurveTo(x - w * 0.2, y - hgt, x, y - hgt);
    ctx.quadraticCurveTo(x + w * 0.25, y - hgt * 0.7, x + w / 2, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e6cf9a';
    ctx.beginPath(); ctx.ellipse(x, y + 4, w / 2, 14, 0, 0, 7); ctx.fill();
  }
  // sea sparkle
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 30; i++) {
    const y = 545 + i * 6, off = (i * 173 + t * 30) % 420;
    ctx.beginPath(); ctx.moveTo(off, y); ctx.lineTo(off + 70, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(off + 700, y); ctx.lineTo(off + 790, y); ctx.stroke();
  }
  // hero mailplane, side view, banking gently
  ctx.save();
  ctx.translate(640, 330 + Math.sin(t * 1.3) * 10);
  ctx.rotate(Math.sin(t * 0.9) * 0.05);
  ctx.fillStyle = '#e0664a';
  ctx.beginPath(); // lower wing
  ctx.moveTo(-40, 34); ctx.lineTo(150, 74); ctx.lineTo(168, 58); ctx.lineTo(6, 18); ctx.closePath(); ctx.fill();
  const fus = ctx.createLinearGradient(0, -40, 0, 60);
  fus.addColorStop(0, '#f6ecd4'); fus.addColorStop(1, '#c9b183');
  ctx.fillStyle = fus;
  ctx.beginPath();
  ctx.moveTo(-300, 6); ctx.quadraticCurveTo(-120, -34, 120, -26);
  ctx.quadraticCurveTo(268, -18, 292, 8); ctx.quadraticCurveTo(268, 40, 90, 46);
  ctx.quadraticCurveTo(-160, 48, -300, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = TEAL; ctx.fillRect(-120, 22, 330, 12);
  ctx.fillStyle = '#274b5c';
  ctx.beginPath(); ctx.ellipse(96, -22, 52, 20, -0.12, 0, 7); ctx.fill();
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(112, -30, 13, 0, 7); ctx.fill();
  ctx.strokeStyle = RED; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(100, -18);
  ctx.quadraticCurveTo(40, -6 + Math.sin(t * 9) * 6, -28, 8 + Math.sin(t * 11) * 8); ctx.stroke();
  ctx.fillStyle = '#c24c35'; // tail + upper wing
  ctx.beginPath(); ctx.moveTo(-300, 4); ctx.lineTo(-356, -66); ctx.lineTo(-306, -70); ctx.lineTo(-262, -8); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-30, -30); ctx.lineTo(150, -84); ctx.lineTo(172, -66); ctx.lineTo(20, -14); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(33,48,58,.6)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(30, -22); ctx.lineTo(96, -70); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(120, -24); ctx.lineTo(150, -72); ctx.stroke();
  // prop
  ctx.strokeStyle = 'rgba(240,240,230,.75)'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.ellipse(298, 6, 12, 86, 0, 0, 7); ctx.stroke();
  text(ctx, 'SULU POST', -40, 2, 30, INK, 'center');
  ctx.restore();

  text(ctx, 'SULU POST', W / 2, 92, 92, PAPER, 'center');
  text(ctx, 'Monsoon Mail over the Sulu Archipelago', W / 2, 152, 30, '#fff2cf', 'center');
  text(ctx, '9 sorties · 6 airfields · 12 refits · 3 monsoon fronts · 16 feats', W / 2, 192, 21, PAPER, 'center');
  const done = Object.keys(career.done).length;
  button(ctx, clickables, 'campaign', 490, 470, 300, 58, done ? `CONTINUE — SORTIE ${Math.min(9, career.unlocked)}` : 'START THE SEASON', { hot: true, size: 21 });
  button(ctx, clickables, 'hangar', 490, 542, 146, 50, 'HANGAR');
  button(ctx, clickables, 'log', 644, 542, 146, 50, 'CAREER LOG');
  button(ctx, clickables, 'help', 490, 604, 300, 50, 'HOW TO FLY');
  text(ctx, `Credits ${career.credits} · sorties done ${done}/9 · landings ${career.landings}`, W / 2, 686, 17, PAPER, 'center');
  return clickables;
}

export function drawCampaign(ctx, career, selected, t) {
  const clickables = [];
  chartBackground(ctx, t);
  text(ctx, 'THE SEASON CHART', 56, 52, 40, INK);
  text(ctx, `Credits ${career.credits} · choose a sortie, plan fuel, mind the fronts`, 56, 92, 19, '#5a4a30');
  // map right
  const x0 = 700, y0 = 120, w = 524, h = 430;
  rr(ctx, x0, y0, w, h, 14);
  ctx.fillStyle = '#bfe0e2'; ctx.fill();
  ctx.strokeStyle = '#8a6f42'; ctx.lineWidth = 3; ctx.stroke();
  const mx = wx => x0 + (wx + 95) / 230 * w;
  const my = wy => y0 + h - (wy + 95) / 185 * h;
  for (const isl of ISLANDS) {
    ctx.fillStyle = '#7fae7a';
    ctx.beginPath(); ctx.ellipse(mx(isl.x), my(isl.y), isl.r * 2.1, isl.r * 1.8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e6cf9a';
    ctx.beginPath(); ctx.ellipse(mx(isl.x), my(isl.y), isl.r * 1.5, isl.r * 1.25, 0, 0, 7); ctx.fill();
  }
  const sel = SORTIES[selected];
  if (sel) {
    const a = fieldById(sel.from), b = fieldById(sel.to);
    ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(mx(a.x), my(a.y));
    ctx.quadraticCurveTo(mx((a.x + b.x) / 2), my((a.y + b.y) / 2) - 40, mx(b.x), my(b.y));
    ctx.stroke(); ctx.setLineDash([]);
    for (const r of []) void r;
  }
  for (const f of AIRFIELDS) {
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(mx(f.x), my(f.y), 6, 0, 7); ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(mx(f.x), my(f.y), 3.5, 0, 7); ctx.fill();
    text(ctx, f.name, mx(f.x) + 12, my(f.y), 16, INK);
  }
  text(ctx, 'SULU SEA', x0 + w / 2, y0 + 30, 20, 'rgba(29,111,119,.65)', 'center');
  // sortie list left
  SORTIES.forEach((so, i) => {
    const y = 122 + i * 56;
    const locked = so.id > career.unlocked;
    const doneGrade = career.done[so.id];
    rr(ctx, 48, y, 612, 48, 10);
    ctx.fillStyle = i === selected ? '#21303a' : 'rgba(255,252,240,.85)';
    ctx.fill();
    ctx.strokeStyle = i === selected ? GOLD : 'rgba(120,96,58,.5)'; ctx.lineWidth = 2; ctx.stroke();
    const c = i === selected ? PAPER : INK;
    text(ctx, `${so.id}. ${so.name}`, 70, y + 24, 20, locked ? '#9a8a6a' : c);
    text(ctx, `${fieldById(so.from).name} → ${fieldById(so.to).name}`, 330, y + 24, 16, locked ? '#9a8a6a' : c);
    text(ctx, locked ? '🔒' : doneGrade ? `✓ ${doneGrade}` : `${so.pay} cr`, 636, y + 24, 17, doneGrade ? TEAL : c, 'right');
    if (!locked) clickables.push({ id: 'sortie:' + i, x: 48, y, w: 612, h: 48 });
  });
  if (sel) {
    rr(ctx, 700, 566, 524, 96, 12);
    ctx.fillStyle = 'rgba(33,48,58,.92)'; ctx.fill();
    text(ctx, sel.brief, 724, 596, 17, PAPER);
    text(ctx, `${sel.rings} rings · ${sel.kind} · pay ${sel.pay} cr${sel.night ? ' · night' : ''}${sel.storm ? ' · front ' + sel.storm : ''}`,
      724, 634, 16, GOLD);
  }
  button(ctx, clickables, 'brief', 48, 640, 240, 54, 'BRIEF & FUEL →', { hot: true });
  button(ctx, clickables, 'hangar', 304, 640, 170, 54, 'HANGAR');
  button(ctx, clickables, 'title', 490, 640, 170, 54, 'TITLE');
  return clickables;
}

export function drawBrief(ctx, career, sortie, fuelLoad, t) {
  const clickables = [];
  chartBackground(ctx, t);
  const a = fieldById(sortie.from), b = fieldById(sortie.to);
  const d = distKm(a, b);
  text(ctx, `SORTIE ${sortie.id} — ${sortie.name.toUpperCase()}`, 70, 70, 42, INK);
  text(ctx, `${a.name} → ${b.name} · ${d.toFixed(0)} km · bearing ${String(Math.round(bearingDeg(a, b))).padStart(3, '0')}° · ${sortie.rings} rings · pay ${sortie.pay} cr`,
    70, 118, 21, '#5a4a30');
  rr(ctx, 70, 150, 1140, 120, 14);
  ctx.fillStyle = 'rgba(33,48,58,.93)'; ctx.fill();
  text(ctx, sortie.brief, 100, 196, 22, PAPER);
  text(ctx, sortie.kind === 'drop' ? 'Drop with SPACE inside the window, then land at the destination.'
    : sortie.kind === 'rescue' ? 'Land at the destination, then fly home with the patient.'
    : 'Thread the rings on the way; land aligned and gentle for an A.',
    100, 236, 19, GOLD);
  // fuel planner
  text(ctx, 'FUEL PLANNER', 70, 330, 28, INK);
  text(ctx, 'More fuel is safer and heavier to land; less fuel pays a miser bonus if you make it.',
    70, 366, 18, '#5a4a30');
  const cap = career.refits.tanks ? 145 : 100;
  rr(ctx, 70, 400, 760, 44, 10);
  ctx.fillStyle = 'rgba(33,48,58,.25)'; ctx.fill();
  rr(ctx, 70, 400, 760 * fuelLoad / cap, 44, 10);
  ctx.fillStyle = fuelLoad < d * 0.55 ? RED : TEAL; ctx.fill();
  text(ctx, `${fuelLoad} / ${cap}`, 450, 422, 22, PAPER, 'center');
  const need = Math.round(d * 0.72);
  text(ctx, `Harbourmaster reckons ${need} for the leg${sortie.storm ? ' plus front reserve' : ''}.`,
    70, 472, 18, fuelLoad < need ? RED : '#5a4a30');
  button(ctx, clickables, 'fuel-', 860, 396, 80, 52, '− 10');
  button(ctx, clickables, 'fuel+', 956, 396, 80, 52, '+ 10');
  button(ctx, clickables, 'fuelmax', 1052, 396, 158, 52, 'FULL');
  // weather card
  rr(ctx, 70, 510, 1140, 92, 14);
  ctx.fillStyle = sortie.storm || sortie.kind === 'stormrun' ? 'rgba(70,86,100,.95)' : 'rgba(29,111,119,.9)';
  ctx.fill();
  text(ctx, sortie.storm || sortie.kind === 'stormrun'
    ? '☁ MONSOON FRONT crossing the route — it can close fields. When warned: 1 push on, 2 divert.'
    : '☀ Trade winds, scattered showers. Gulls near the strips below 2,600 ft.',
    100, 556, 20, PAPER);
  button(ctx, clickables, 'launch', 70, 626, 300, 60, '✈ TAKE OFF', { hot: true, size: 23 });
  button(ctx, clickables, 'campaign', 390, 626, 220, 60, '← CHART');
  return clickables;
}

export function drawHangar(ctx, career, t) {
  const clickables = [];
  chartBackground(ctx, t);
  text(ctx, 'THE HANGAR — REFITS', 56, 54, 40, INK);
  text(ctx, `Credits ${career.credits} · refits are permanent for the season`, 56, 94, 19, '#5a4a30');
  REFITS.forEach((r, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 48 + col * 404, y = 128 + row * 118;
    const owned = career.refits[r.id];
    const locked = r.needs && !career.refits[r.needs];
    rr(ctx, x, y, 388, 104, 12);
    ctx.fillStyle = owned ? 'rgba(29,111,119,.92)' : 'rgba(255,252,240,.9)';
    ctx.fill();
    ctx.strokeStyle = owned ? GOLD : 'rgba(120,96,58,.55)'; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, r.name, x + 20, y + 28, 21, owned ? PAPER : INK);
    text(ctx, r.desc, x + 20, y + 58, 15, owned ? '#d8efe8' : '#5a4a30');
    text(ctx, owned ? '✓ FITTED' : locked ? 'needs rebuilt radial' : `${r.cost} cr`,
      x + 368, y + 84, 17, owned ? GOLD : career.credits >= r.cost && !locked ? TEAL : RED, 'right');
    if (!owned && !locked && career.credits >= r.cost) clickables.push({ id: 'buy:' + r.id, x, y, w: 388, h: 104 });
  });
  button(ctx, clickables, 'campaign', 48, 622, 240, 56, '← SEASON CHART', { hot: true });
  button(ctx, clickables, 'title', 304, 622, 170, 56, 'TITLE');
  return clickables;
}

export function drawLog(ctx, career, t) {
  const clickables = [];
  chartBackground(ctx, t);
  text(ctx, 'CAREER LOG — PILOT OF THE SULU POST', 56, 54, 38, INK);
  const done = Object.keys(career.done).length;
  text(ctx, `Sorties done ${done}/9 · landings ${career.landings} · rings ${career.ringsTotal} · hours ${career.hours.toFixed(1)} · credits ${career.credits}`,
    56, 96, 19, '#5a4a30');
  // feats grid
  FEATS.forEach((f, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 48 + col * 304, y = 128 + row * 74;
    const got = career.feats[f];
    rr(ctx, x, y, 290, 62, 10);
    ctx.fillStyle = got ? 'rgba(232,179,75,.92)' : 'rgba(255,252,240,.75)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,96,58,.5)'; ctx.stroke();
    text(ctx, (got ? '★ ' : '☆ ') + f, x + 16, y + 31, 16, got ? INK : '#8a7a5c');
  });
  rr(ctx, 48, 440, 1184, 168, 12);
  ctx.fillStyle = 'rgba(33,48,58,.93)'; ctx.fill();
  const lines = career.log.slice(-6);
  if (!lines.length) text(ctx, 'No entries yet. The mail is waiting, pilot.', 76, 478, 19, PAPER);
  lines.forEach((l, i) => text(ctx, l, 76, 472 + i * 24, 17, PAPER));
  button(ctx, clickables, 'campaign', 48, 626, 240, 56, '← SEASON CHART', { hot: true });
  button(ctx, clickables, 'title', 304, 626, 170, 56, 'TITLE');
  button(ctx, clickables, 'reset', 1040, 626, 192, 56, 'NEW SEASON');
  return clickables;
}

export function drawHelp(ctx, t) {
  const clickables = [];
  chartBackground(ctx, t);
  text(ctx, 'HOW TO FLY THE MAIL', 56, 60, 42, INK);
  const rows = [
    ['W / S', 'Throttle up / down — she answers slowly, plan ahead'],
    ['↑ / ↓', 'Pitch: climb and descend (rotate at ~60 kt)'],
    ['← / → or A / D', 'Bank to turn · Q / E rudder for crosswind'],
    ['F', 'Flaps for slow, steep approaches'],
    ['B', 'Wheel brake on the ground'],
    ['SPACE', 'Drop cargo over the smoke (drop sorties)'],
    ['1 / 2', 'When warned: push through the front, or divert'],
    ['R', 'Field repair with the spares crate (once per sortie)'],
    ['M / P', 'Mute · Pause'],
    ['Mouse', 'Click menus; drag in flight to bank and pitch'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 124 + i * 46;
    rr(ctx, 70, y - 19, 230, 38, 8);
    ctx.fillStyle = INK; ctx.fill();
    text(ctx, k, 185, y, 18, GOLD, 'center');
    text(ctx, v, 330, y, 19, INK);
  });
  text(ctx, 'Land aligned with the strip, sink under 200 fpm for an A. Fuel, damage and weather',
    70, 612, 18, '#5a4a30');
  text(ctx, 'turn every leg into a decision — that is the job. The mail must go through.',
    70, 640, 18, '#5a4a30');
  button(ctx, clickables, 'title', 1010, 620, 200, 56, '← TITLE', { hot: true });
  return clickables;
}

export function drawDebrief(ctx, sortie, result, career, t) {
  const clickables = [];
  chartBackground(ctx, t);
  text(ctx, sortie.phase === 'crashed' ? 'DOWN — BUT THE MAIL SURVIVES' : 'DELIVERED', 70, 78, 44, INK);
  text(ctx, `Sortie ${sortie.def.id} ${sortie.def.name} · rings ${sortie.ringsHit}/${sortie.rings.length} · fuel left ${Math.round(sortie.fuel)}`,
    70, 126, 20, '#5a4a30');
  // grade stamp
  ctx.save();
  ctx.translate(1060, 210); ctx.rotate(-0.16);
  ctx.strokeStyle = sortie.grade === 'A' ? TEAL : RED; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, 86, 0, 7); ctx.stroke();
  text(ctx, sortie.grade || '—', 0, -8, 84, sortie.grade === 'A' ? TEAL : RED, 'center');
  text(ctx, 'LANDING', 0, 52, 17, sortie.grade === 'A' ? TEAL : RED, 'center');
  ctx.restore();
  const rows = [
    ['Contract pay', result.base], ['Rings', result.ringBonus], ['Landing grade', result.gradeBonus],
    ['Fuel saved', result.fuelBonus], ['Divert bonus', result.divertBonus], ['Pushed through', result.pushBonus],
    ['Repairs', -result.damageCost],
  ];
  rows.forEach(([k, v], i) => {
    if (!v && k !== 'Contract pay') return;
    const y = 196 + i * 44;
    text(ctx, k, 110, y, 21, INK);
    text(ctx, (v >= 0 ? '+' : '') + v + ' cr', 620, y, 21, v >= 0 ? TEAL : RED, 'right');
  });
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(110, 520); ctx.lineTo(620, 520); ctx.stroke();
  text(ctx, 'TOTAL', 110, 552, 26, INK);
  text(ctx, result.total + ' cr', 620, 552, 30, TEAL, 'right');
  text(ctx, `Balance ${career.credits} cr · next sortie ${Math.min(9, career.unlocked)} unlocked`,
    110, 600, 18, '#5a4a30');
  button(ctx, clickables, 'campaign', 70, 632, 280, 58, 'SEASON CHART', { hot: true });
  button(ctx, clickables, 'hangar', 370, 632, 220, 58, 'HANGAR');
  button(ctx, clickables, 'retry', 610, 632, 220, 58, 'FLY AGAIN');
  return clickables;
}
