// Moonberry Harbor Grand Prix — heads-up display and screens: standings,
// lap counter, race clock, minimap, item slot, speedometer, the title
// screen, countdown lights and the results board.
'use strict';

const FONT = '"Arial Rounded MT Bold", "Trebuchet MS", Arial, sans-serif';
MB.buttons = [];

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(16,20,42,${alpha == null ? 0.78 : alpha})`;
  MB.roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2;
  MB.roundRect(ctx, x, y, w, h, 16); ctx.stroke();
}
function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = `${weight || 900} ${size}px ${FONT}`;
  ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = 'rgba(10,14,30,0.8)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color || '#ffffff';
  ctx.fillText(str, x, y);
}
MB.hudText = text;
MB.fmtTime = function (t) {
  if (!isFinite(t) || t == null) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
};
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

// Hand-drawn item icons (no emoji font dependency).
MB.drawItemIcon = function (ctx, item, x, y, r) {
  ctx.save(); ctx.translate(x, y);
  if (item === 'fizz') {
    ctx.fillStyle = '#e63950';
    ctx.beginPath(); ctx.moveTo(0, r); ctx.quadraticCurveTo(-r, r * 0.1, -r * 0.72, -r * 0.55);
    ctx.quadraticCurveTo(0, -r * 0.95, r * 0.72, -r * 0.55);
    ctx.quadraticCurveTo(r, r * 0.1, 0, r); ctx.fill();
    ctx.fillStyle = '#57cc4f';
    for (const a of [-0.7, 0, 0.7]) {
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.ellipse(0, -r * 0.85, r * 0.22, r * 0.42, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#ffe66d';
    for (const [sx, sy] of [[-0.35, -0.1], [0.3, 0.05], [0, 0.45], [-0.15, 0.2]])
      { ctx.beginPath(); ctx.arc(sx * r, sy * r, r * 0.09, 0, 7); ctx.fill(); }
  } else if (item === 'shield') {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.25);
    glow.addColorStop(0, 'rgba(255,196,86,0.8)'); glow.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 1.25, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.68, r * 0.88, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#d97b2f'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.68, r * 0.88, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.68, 0); ctx.lineTo(r * 0.68, 0); ctx.stroke();
    ctx.fillStyle = '#5b3a29'; ctx.fillRect(-r * 0.3, -r * 1.02, r * 0.6, r * 0.18);
    ctx.fillRect(-r * 0.3, r * 0.84, r * 0.6, r * 0.18);
  } else if (item === 'orb') {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
    g.addColorStop(0, '#f3e8ff'); g.addColorStop(0.55, '#a06eff'); g.addColorStop(1, '#5e3a96');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${r * 1.1}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('✦', 0, 1);
  } else if (item === 'jelly') {
    ctx.fillStyle = '#3a86ff';
    ctx.beginPath(); ctx.ellipse(0, r * 0.18, r * 0.95, r * 0.68, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#8cc8ff';
    ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.12, r * 0.48, r * 0.3, -0.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(r * 0.34, -r * 0.3, r * 0.16, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(-r * 0.45, r * 0.35, r * 0.11, 0, 7); ctx.fill();
  } else if (item === 'moonberry') {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(r * 0.48, -r * 0.28, r * 0.78, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${r * 0.8}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★', r * 0.55, r * 0.45);
  }
  ctx.restore();
};

function drawMinimap(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h, 0.72);
  const sx = (w - 24) / MB.WORLD_W, sy = (h - 40) / MB.WORLD_H;
  const px = (wx) => x + 12 + wx * sx, py = (wy) => y + 12 + wy * sy;
  ctx.beginPath();
  MB.samples.forEach((s, i) => i ? ctx.lineTo(px(s.x), py(s.y)) : ctx.moveTo(px(s.x), py(s.y)));
  ctx.closePath();
  ctx.strokeStyle = '#e8cf9a'; ctx.lineWidth = 11; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#454f66'; ctx.lineWidth = 7; ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  const s0 = MB.samples[0];
  ctx.beginPath();
  ctx.moveTo(px(s0.x - s0.nx * 90), py(s0.y - s0.ny * 90));
  ctx.lineTo(px(s0.x + s0.nx * 90), py(s0.y + s0.ny * 90));
  ctx.stroke();
  for (const k of race.karts) {
    ctx.fillStyle = k.def.body;
    ctx.strokeStyle = k.isPlayer ? '#ffd166' : '#ffffff';
    ctx.lineWidth = k.isPlayer ? 3 : 1.6;
    ctx.beginPath(); ctx.arc(px(k.x), py(k.y), k.isPlayer ? 7 : 5.5, 0, 7);
    ctx.fill(); ctx.stroke();
  }
  text(ctx, 'HARBOR CIRCUIT', x + w / 2, y + h - 13, 11, 'rgba(255,255,255,0.75)');
}

MB.drawHUD = function (ctx, race, W, H) {
  const player = race.player;
  const standings = MB.rankKarts(race);
  // standings, top-left
  panel(ctx, 16, 16, 196, 34 + standings.length * 27);
  text(ctx, '★ STANDINGS', 114, 36, 16, '#ffd166');
  standings.forEach((k, i) => {
    const y = 64 + i * 27;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(255,209,102,0.22)';
      MB.roundRect(ctx, 24, y - 12, 180, 24, 8); ctx.fill();
    }
    text(ctx, String(i + 1), 42, y, 16, k.isPlayer ? '#ffd166' : '#ffffff');
    ctx.fillStyle = k.def.body;
    MB.roundRect(ctx, 58, y - 8, 22, 16, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
    MB.roundRect(ctx, 58, y - 8, 22, 16, 5); ctx.stroke();
    text(ctx, k.isPlayer ? 'YOU · Pip' : k.def.name, 90, y, 15, '#ffffff', 'left', 800);
    if (k.finished) text(ctx, 'FIN', 188, y, 12, '#ffd166');
  });
  // lap + clock, top-centre
  panel(ctx, W / 2 - 168, 16, 336, 62);
  text(ctx, `LAP ${player.lap}/${MB.LAPS}`, W / 2 - 84, 48, 31,
    player.lap === MB.LAPS ? '#ff8fab' : '#ffffff');
  text(ctx, MB.fmtTime(race.time), W / 2 + 88, 48, 27, '#8ecae6');
  if (player.lapTimes.length) {
    const best = Math.min(...player.lapTimes);
    text(ctx, `best lap ${MB.fmtTime(best)}`, W / 2, 94, 14, 'rgba(255,255,255,0.85)');
  }
  drawMinimap(ctx, race, W - 272, 16, 256, 182);
  // item slot, bottom-left
  panel(ctx, 16, H - 132, 116, 116, 0.82);
  if (player.item) {
    const pulse = 1 + Math.sin(race.wallTime * 5) * 0.05;
    MB.drawItemIcon(ctx, player.item, 74, H - 82, 34 * pulse);
    text(ctx, MB.ITEMS[player.item].label, 74, H - 30, 13.5, '#ffd166');
  } else {
    text(ctx, '?', 74, H - 82, 44, 'rgba(255,255,255,0.35)');
    text(ctx, 'no item', 74, H - 30, 13.5, 'rgba(255,255,255,0.6)');
  }
  text(ctx, 'SPACE / CLICK', 74, H - 146, 12.5, 'rgba(255,255,255,0.8)');
  // position + speed, bottom-right
  text(ctx, ORD[player.place - 1], W - 108, H - 104, 64,
    player.place === 1 ? '#ffd166' : '#ffffff');
  text(ctx, `of ${race.karts.length}`, W - 108, H - 66, 17, 'rgba(255,255,255,0.85)');
  const kmh = Math.round(player.speed * 0.24);
  text(ctx, `${kmh}`, W - 150, H - 30, 34, player.boostT > 0 ? '#8ecae6' : '#ffffff', 'right');
  text(ctx, 'km/h', W - 138, H - 28, 15, 'rgba(255,255,255,0.8)', 'left');
  // drift charge bar under the kart's HUD corner
  if (player.drifting || player.driftCharge > 0) {
    panel(ctx, W / 2 - 110, H - 52, 220, 26, 0.7);
    const frac = MB.clamp(player.driftCharge / 1.25, 0, 1);
    ctx.fillStyle = player.driftCharge > 1.25 ? '#ff8fab' : player.driftCharge > 0.55 ? '#8ecae6' : '#ffe66d';
    MB.roundRect(ctx, W / 2 - 102, H - 45, 204 * frac, 12, 6); ctx.fill();
    text(ctx, 'DRIFT', W / 2, H - 66, 13, '#ffffff');
  }
  if (player.wrongWay && race.state === 'racing') {
    text(ctx, '! WRONG WAY !', W / 2, 150, 40, '#ff5d5d');
  }
  if (race.banner && race.wallTime < race.bannerUntil) {
    const remain = race.bannerUntil - race.wallTime;
    ctx.globalAlpha = MB.clamp(remain / 0.4, 0, 1);
    text(ctx, race.banner, W / 2, 168, 54, race.bannerColor || '#ffd166');
    if (race.bannerSub) text(ctx, race.bannerSub, W / 2, 212, 22, '#ffffff');
    ctx.globalAlpha = 1;
  }
  if (race.toast && race.wallTime < race.toastUntil) {
    panel(ctx, W / 2 - 190, H - 108, 380, 38, 0.75);
    text(ctx, race.toast, W / 2, H - 89, 17, '#ffffff');
  }
};

MB.drawCountdown = function (ctx, race, W, H) {
  const t = race.countT;                       // 3.6 → 0
  const stage = t > 2.6 ? 3 : t > 1.6 ? 2 : t > 0.6 ? 1 : 0;
  panel(ctx, W / 2 - 190, 86, 380, 118, 0.8);
  for (let i = 0; i < 3; i++) {
    const lit = stage === 0 ? true : (3 - stage) > i;
    ctx.fillStyle = stage === 0 ? '#57cc4f' : lit ? '#e63950' : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(W / 2 - 70 + i * 70, 126, 24, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(W / 2 - 70 + i * 70, 126, 24, 0, 7); ctx.stroke();
  }
  text(ctx, stage === 0 ? 'GO!' : String(stage), W / 2, 182, 52,
    stage === 0 ? '#57cc4f' : '#ffd166');
  text(ctx, 'Hold UP / W to launch · drift corners with SHIFT', W / 2, 228, 16, '#ffffff');
};

MB.drawTitle = function (ctx, race, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(20,16,64,0.62)');
  g.addColorStop(0.55, 'rgba(20,16,64,0.18)');
  g.addColorStop(1, 'rgba(20,16,64,0.66)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  MB.drawItemIcon(ctx, 'moonberry', W / 2 - 252, 86, 20);
  MB.drawItemIcon(ctx, 'moonberry', W / 2 + 252, 86, 20);
  text(ctx, 'MOONBERRY HARBOR', W / 2, 86, 30, '#ffd166');
  text(ctx, 'GRAND PRIX', W / 2, 152, 92, '#ffffff');
  text(ctx, 'Eight karts · three laps · one lantern-lit harbor circuit', W / 2, 212, 21, '#ffe9f3');
  // item legend
  const items = Object.keys(MB.ITEMS);
  panel(ctx, W / 2 - 430, H - 196, 860, 86, 0.78);
  items.forEach((item, i) => {
    const x = W / 2 - 344 + i * 172;
    MB.drawItemIcon(ctx, item, x, H - 162, 24);
    text(ctx, MB.ITEMS[item].label, x, H - 124, 13.5, '#ffffff');
  });
  // start button
  const bw = 340, bh = 68, bx = W / 2 - bw / 2, by = H - 96;
  const pulse = 1 + Math.sin(race.wallTime * 4) * 0.02;
  ctx.save(); ctx.translate(W / 2, by + bh / 2); ctx.scale(pulse, pulse); ctx.translate(-W / 2, -(by + bh / 2));
  const bg = ctx.createLinearGradient(bx, by, bx + bw, by);
  bg.addColorStop(0, '#c9184a'); bg.addColorStop(1, '#f4842c');
  ctx.fillStyle = bg; MB.roundRect(ctx, bx, by, bw, bh, 20); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.5; MB.roundRect(ctx, bx, by, bw, bh, 20); ctx.stroke();
  text(ctx, 'START RACE', W / 2, by + bh / 2 + 1, 31, '#ffffff');
  ctx.restore();
  MB.buttons = [{ id: 'start', x: bx, y: by, w: bw, h: bh }];
  text(ctx, 'ARROWS / WASD drive · SHIFT drift · SPACE use item · P pause · M mute · R restart',
    W / 2, H - 14, 15, 'rgba(255,255,255,0.92)');
};

MB.drawResults = function (ctx, race, W, H) {
  ctx.fillStyle = 'rgba(14,12,44,0.55)';
  ctx.fillRect(0, 0, W, H);
  const standings = MB.rankKarts(race);
  const player = race.player;
  panel(ctx, W / 2 - 330, 58, 660, 520, 0.92);
  text(ctx, player.place === 1 ? '★ YOU WIN! ★' : `${ORD[player.place - 1]} PLACE`,
    W / 2, 108, 52, player.place === 1 ? '#ffd166' : '#ffffff');
  text(ctx, player.place === 1
    ? 'First across the line under the lanterns — harbor champion!'
    : `The lanterns applaud anyway. Best lap ${MB.fmtTime(Math.min(...player.lapTimes))}.`,
    W / 2, 148, 17, '#ffe9f3');
  standings.forEach((k, i) => {
    const y = 196 + i * 40;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(255,209,102,0.20)';
      MB.roundRect(ctx, W / 2 - 300, y - 17, 600, 34, 10); ctx.fill();
    }
    text(ctx, ORD[i], W / 2 - 258, y, 20, i === 0 ? '#ffd166' : '#ffffff');
    ctx.fillStyle = k.def.body;
    MB.roundRect(ctx, W / 2 - 216, y - 11, 34, 22, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
    MB.roundRect(ctx, W / 2 - 216, y - 11, 34, 22, 6); ctx.stroke();
    text(ctx, k.isPlayer ? 'YOU · Pip' : `${k.def.name} — ${k.def.title}`,
      W / 2 - 168, y, 18, '#ffffff', 'left', 800);
    const timeStr = k.finished ? MB.fmtTime(k.finishTime)
      : `+${Math.max(0, Math.round((standings[0].progress - k.progress) * 14 / 380))}s`;
    text(ctx, timeStr, W / 2 + 272, y, 18, '#8ecae6', 'right');
  });
  const bw = 300, bh = 58, bx = W / 2 - bw / 2, by = H - 108;
  const bg = ctx.createLinearGradient(bx, by, bx + bw, by);
  bg.addColorStop(0, '#2a9d8f'); bg.addColorStop(1, '#3a86ff');
  ctx.fillStyle = bg; MB.roundRect(ctx, bx, by, bw, bh, 18); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; MB.roundRect(ctx, bx, by, bw, bh, 18); ctx.stroke();
  text(ctx, '↻  RACE AGAIN (R)', W / 2, by + bh / 2 + 1, 24, '#ffffff');
  MB.buttons = [{ id: 'restart', x: bx, y: by, w: bw, h: bh }];
};

MB.drawPaused = function (ctx, W, H) {
  ctx.fillStyle = 'rgba(14,12,44,0.6)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, H / 2 - 30, 56, '#ffffff');
  text(ctx, 'P or ESC to resume · R to restart', W / 2, H / 2 + 24, 20, '#ffe9f3');
};
