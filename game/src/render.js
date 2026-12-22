// Moonberry Harbor Grand Prix — dynamic rendering: karts with drivers and
// spoilers, spinning item boxes, boost pads, jelly slicks, spark orbs and
// every particle (drift sparks, boost flames, spray, confetti).
'use strict';

// ---------- particles ----------
function particle(x, y, vx, vy, life, size, color, grav) {
  return { x, y, vx, vy, life, maxLife: life, size, color, grav: grav || 0 };
}
MB.flameParticle = (k) => {
  const bx = k.x - Math.cos(k.angle) * 34, by = k.y - Math.sin(k.angle) * 34;
  return particle(bx + (Math.random() - 0.5) * 12, by + (Math.random() - 0.5) * 12,
    -Math.cos(k.angle) * 160 + (Math.random() - 0.5) * 60,
    -Math.sin(k.angle) * 160 + (Math.random() - 0.5) * 60,
    0.32 + Math.random() * 0.2, 5 + Math.random() * 6,
    ['#ffd166', '#f4842c', '#e63950', '#8ecae6'][Math.floor(Math.random() * 4)]);
};
MB.driftSpark = (k) => {
  const side = k.driftDir || 1;
  const wx = k.x - Math.cos(k.angle) * 20 - Math.sin(k.angle) * 18 * side;
  const wy = k.y - Math.sin(k.angle) * 20 + Math.cos(k.angle) * 18 * side;
  const charge = k.driftCharge > 1.25 ? '#ff8fab' : k.driftCharge > 0.55 ? '#8ecae6' : '#ffe66d';
  return particle(wx, wy, (Math.random() - 0.5) * 130, (Math.random() - 0.5) * 130,
    0.35, 3.5 + Math.random() * 3, charge);
};
MB.sprayParticle = (k, surface) => particle(
  k.x - Math.cos(k.angle) * 26 + (Math.random() - 0.5) * 20,
  k.y - Math.sin(k.angle) * 26 + (Math.random() - 0.5) * 20,
  -k.vx * 0.25 + (Math.random() - 0.5) * 70, -k.vy * 0.25 + (Math.random() - 0.5) * 70,
  0.5, 4 + Math.random() * 5,
  surface === 'water' ? '#bdefff' : surface === 'sand' ? '#e8cf9a' : '#7bc96f');
MB.starParticle = (k) => particle(
  k.x + (Math.random() - 0.5) * 50, k.y + (Math.random() - 0.5) * 50,
  (Math.random() - 0.5) * 40, -30 - Math.random() * 40,
  0.6, 4 + Math.random() * 4, ['#ffd166', '#fff3b0', '#ff8fab'][Math.floor(Math.random() * 3)]);
MB.hitStar = (k) => particle(k.x, k.y - 10,
  (Math.random() - 0.5) * 220, -60 - Math.random() * 120,
  0.7, 5, '#ffe66d', 300);
MB.pickupSpark = (box) => particle(box.x, box.y,
  (Math.random() - 0.5) * 200, (Math.random() - 0.5) * 200,
  0.45, 4, ['#ffd166', '#ff8fab', '#8ecae6', '#ffffff'][Math.floor(Math.random() * 4)]);
MB.orbTrail = (orb) => particle(orb.x, orb.y,
  (Math.random() - 0.5) * 50, (Math.random() - 0.5) * 50, 0.4, 5, '#c39bff');
MB.confetti = (x, y) => particle(x + (Math.random() - 0.5) * 500, y - 260 - Math.random() * 160,
  (Math.random() - 0.5) * 90, 60 + Math.random() * 90,
  2.6, 5 + Math.random() * 4,
  ['#e63950', '#ffd166', '#3a86ff', '#57cc4f', '#ff8fab', '#ffffff'][Math.floor(Math.random() * 6)], 55);

MB.stepParticles = function (race, dt) {
  for (const p of race.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += p.grav * dt;
    p.vx *= Math.exp(-1.4 * dt); p.vy *= Math.exp(-0.4 * dt);
  }
  race.particles = race.particles.filter(p => p.life > 0);
};

// ---------- karts ----------
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
MB.roundRect = roundRect;

MB.drawKart = function (ctx, k, time) {
  const d = k.def;
  ctx.save();
  ctx.translate(k.x, k.y);
  // ground shadow + player ring
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(5, 9, 36, 24, 0, 0, 7); ctx.fill();
  if (k.isPlayer) {
    ctx.strokeStyle = `rgba(255,209,102,${0.65 + Math.sin(time * 5) * 0.3})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, 2, 46, 34, 0, 0, 7); ctx.stroke();
  }
  ctx.rotate(k.angle);
  const squash = 1 + Math.max(0, k.squash) * 0.10;
  ctx.scale(2 - squash > 1.1 ? 1 : 1 / squash, squash);
  // wheels (front pair steers visually with drift)
  ctx.fillStyle = '#191b26';
  const wheel = (x, y, steer) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(steer || 0);
    roundRect(ctx, -11, -7, 22, 14, 6); ctx.fill();
    ctx.fillStyle = '#3c4457'; roundRect(ctx, -11, -7, 22, 5, 3); ctx.fill();
    ctx.fillStyle = '#191b26';
    ctx.restore();
  };
  const steerVis = k.drifting ? k.driftDir * 0.5 : 0;
  wheel(22, -21, steerVis); wheel(22, 21, steerVis);
  wheel(-22, -22); wheel(-22, 22);
  // rear spoiler
  ctx.fillStyle = d.trim;
  roundRect(ctx, -38, -26, 10, 52, 4); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-38, -26, 4, 52);
  // body: nose cone, side pods, main shell
  ctx.fillStyle = d.body;
  ctx.beginPath();
  ctx.moveTo(40, 0); ctx.quadraticCurveTo(34, -17, 12, -19);
  ctx.lineTo(-26, -21); ctx.quadraticCurveTo(-36, -12, -36, 0);
  ctx.quadraticCurveTo(-36, 12, -26, 21); ctx.lineTo(12, 19);
  ctx.quadraticCurveTo(34, 17, 40, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2.5; ctx.stroke();
  // glossy highlight + racing stripe
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath(); ctx.ellipse(14, -8, 20, 6, -0.15, 0, 7); ctx.fill();
  ctx.fillStyle = d.trim;
  ctx.fillRect(-30, -4.5, 62, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(26, 0, 8.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#2b2d42';
  ctx.font = '900 11px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(k.place || ''), 26, 0.5);
  // seat + driver
  ctx.fillStyle = '#2b2d42';
  roundRect(ctx, -24, -13, 26, 26, 8); ctx.fill();
  ctx.fillStyle = d.body;                       // suit shoulders
  ctx.beginPath(); ctx.ellipse(-8, 0, 13, 14, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = d.trim; ctx.lineWidth = 4;   // arms to the wheel
  ctx.beginPath(); ctx.moveTo(-8, -11); ctx.lineTo(6, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, 11); ctx.lineTo(6, 8); ctx.stroke();
  ctx.strokeStyle = '#191b26'; ctx.lineWidth = 4; // steering wheel
  ctx.beginPath(); ctx.ellipse(8, 0, 5, 10, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = d.helmet;                      // helmet with stripe + visor
  ctx.beginPath(); ctx.arc(-9, 0, 11.5, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = d.body; ctx.fillRect(-20, -3.5, 22, 7);
  ctx.fillStyle = '#22304a';
  ctx.beginPath(); ctx.ellipse(0, 0, 4.5, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.arc(-13, -5, 3.4, 0, 7); ctx.fill();
  // exhausts
  ctx.fillStyle = '#9aa5b1';
  ctx.fillRect(-40, -13, 7, 6); ctx.fillRect(-40, 7, 7, 6);
  ctx.restore();

  // shield bubble + star aura + spin stars (unrotated, above the kart)
  if (k.shieldT > 0) {
    const pulse = 1 + Math.sin(time * 6) * 0.05;
    const g = ctx.createRadialGradient(k.x, k.y, 18, k.x, k.y, 52 * pulse);
    g.addColorStop(0, 'rgba(255,196,86,0.05)');
    g.addColorStop(0.8, 'rgba(255,179,71,0.20)');
    g.addColorStop(1, 'rgba(255,150,50,0.55)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(k.x, k.y, 52 * pulse, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(k.x, k.y, 52 * pulse, 0, 7); ctx.stroke();
  }
  if (k.starT > 0) {
    ctx.strokeStyle = `hsla(${(time * 320) % 360},95%,68%,0.9)`;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(k.x, k.y, 48 + Math.sin(time * 9) * 4, 0, 7); ctx.stroke();
  }
  if (k.spinT > 0) {
    ctx.fillStyle = '#ffe66d';
    ctx.font = '900 19px Arial, sans-serif'; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 7 + i * 2.09;
      ctx.fillText('★', k.x + Math.cos(a) * 30, k.y - 26 + Math.sin(a) * 8);
    }
  }
  // name tag
  ctx.font = '800 15px Arial, sans-serif'; ctx.textAlign = 'center';
  const label = k.isPlayer ? '▼ YOU' : k.def.name;
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,14,30,0.75)';
  ctx.strokeText(label, k.x, k.y - 44);
  ctx.fillStyle = k.isPlayer ? '#ffd166' : '#ffffff';
  ctx.fillText(label, k.x, k.y - 44);
};

// ---------- items on the track ----------
MB.drawItems = function (ctx, race, time) {
  for (const pad of race.pads) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    const glow = 0.55 + Math.sin(time * 6) * 0.25;
    ctx.fillStyle = `rgba(64,224,255,${glow * 0.35})`;
    roundRect(ctx, -40, -34, 80, 68, 14); ctx.fill();
    ctx.strokeStyle = `rgba(140,240,255,${glow})`; ctx.lineWidth = 3;
    roundRect(ctx, -40, -34, 80, 68, 14); ctx.stroke();
    ctx.fillStyle = '#e8fbff';
    for (const off of [-24, 4]) {
      ctx.beginPath();
      ctx.moveTo(off, -24); ctx.lineTo(off + 24, 0); ctx.lineTo(off, 24);
      ctx.lineTo(off + 10, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  for (const slick of race.slicks) {
    const w = 1 + Math.sin(slick.wobble) * 0.08;
    ctx.fillStyle = 'rgba(58,134,255,0.85)';
    ctx.beginPath(); ctx.ellipse(slick.x, slick.y + 3, 30 * w, 22 * w, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(140,200,255,0.9)';
    ctx.beginPath(); ctx.ellipse(slick.x - 7, slick.y - 4, 15 * w, 9 * w, -0.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(slick.x + 9, slick.y - 8, 4.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(slick.x - 13, slick.y + 7, 3.2, 0, 7); ctx.fill();
  }
  for (const box of race.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(time * 3.2 + box.spin) * 5;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(box.x + 4, box.y + 16, 24, 11, 0, 0, 7); ctx.fill();
    const glow = ctx.createRadialGradient(box.x, box.y + bob, 4, box.x, box.y + bob, 52);
    glow.addColorStop(0, 'rgba(255,209,102,0.55)');
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(box.x, box.y + bob, 52, 0, 7); ctx.fill();
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(Math.sin(box.spin) * 0.18);
    const g = ctx.createLinearGradient(-22, -22, 22, 22);
    g.addColorStop(0, '#ff8fab'); g.addColorStop(0.5, '#c9184a'); g.addColorStop(1, '#7b2d8b');
    ctx.fillStyle = g;
    roundRect(ctx, -21, -21, 42, 42, 10); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.5;
    roundRect(ctx, -21, -21, 42, 42, 10); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    roundRect(ctx, -21, -21, 42, 15, 10); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px "Arial Rounded MT Bold", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
  for (const orb of race.orbs) {
    const glow = ctx.createRadialGradient(orb.x, orb.y, 2, orb.x, orb.y, 44);
    glow.addColorStop(0, 'rgba(230,210,255,0.95)');
    glow.addColorStop(0.4, 'rgba(160,110,255,0.55)');
    glow.addColorStop(1, 'rgba(123,94,167,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(orb.x, orb.y, 44, 0, 7); ctx.fill();
    ctx.fillStyle = '#f3e8ff';
    ctx.beginPath(); ctx.arc(orb.x, orb.y, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#7b5ea7';
    ctx.font = '900 17px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('✦', orb.x, orb.y + 1);
  }
};

MB.drawParticles = function (ctx, race) {
  for (const p of race.particles) {
    ctx.globalAlpha = MB.clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * (p.life / p.maxLife)), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
};
