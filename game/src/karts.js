// Moonberry Harbor Grand Prix — the eight racers, arcade kart physics and
// the rival drivers. A kart is a heading plus a velocity vector: grip kills
// sideways slide, holding drift loosens it and charges a mini-turbo.
'use strict';

MB.RACERS = [
  { name: 'Pip',    title: 'You',          body: '#e63950', trim: '#ffd166', helmet: '#fff6e8', skill: 1.00 },
  { name: 'Marlo',  title: 'Harbor ace',   body: '#3a86ff', trim: '#ffffff', helmet: '#ffd166', skill: 0.985 },
  { name: 'Juniper',title: 'Lantern kid',  body: '#2a9d8f', trim: '#ffe66d', helmet: '#e63950', skill: 0.972 },
  { name: 'Basil',  title: 'Berry farmer', body: '#57cc4f', trim: '#2b2d42', helmet: '#fff6e8', skill: 0.960 },
  { name: 'Odette', title: 'Night fisher', body: '#7b5ea7', trim: '#ff8fab', helmet: '#8ecae6', skill: 0.950 },
  { name: 'Tomas',  title: 'Dock runner',  body: '#f4842c', trim: '#2b2d42', helmet: '#ffffff', skill: 0.940 },
  { name: 'Wren',   title: 'Kite maker',   body: '#ff8fab', trim: '#7b2d8b', helmet: '#ffd166', skill: 0.928 },
  { name: 'Silas',  title: 'Old ferryman', body: '#8ecae6', trim: '#155e8a', helmet: '#e63950', skill: 0.915 },
];

MB.makeKart = function (def, gridSlot) {
  const back = 70 + Math.floor(gridSlot / 2) * 78;
  const lat = gridSlot % 2 ? 44 : -44;
  const idx = ((MB.N - Math.round(back / 14)) % MB.N + MB.N) % MB.N;
  const s = MB.samples[idx];
  return {
    def, isPlayer: gridSlot === 3,           // player starts 4th on the grid
    x: s.x + s.nx * lat, y: s.y + s.ny * lat,
    angle: Math.atan2(s.ty, s.tx), vx: 0, vy: 0,
    idx, progress: idx - MB.N, lap: 1, lapStart: 0, lapTimes: [],
    item: null, itemCount: 0, boostT: 0, shieldT: 0, starT: 0, spinT: 0,
    driftCharge: 0, drifting: false, driftDir: 0, offroad: false,
    finished: false, finishTime: 0, place: gridSlot + 1,
    aiPhase: gridSlot * 1.7, aiLat: lat, aiItemT: 2 + gridSlot,
    wheelSpin: 0, squash: 0, wrongWay: false,
    speed: 0, fSpeed: 0, rubber: 1, surface: 'road', lateral: lat,
  };
};

// Grid order: rivals fill every slot except the player's 4th.
MB.makeGrid = function () {
  const order = [1, 2, 3, 0, 4, 5, 6, 7];
  return order.map((defIdx, slot) => MB.makeKart(MB.RACERS[defIdx], slot));
};

const SURFACE = {
  road:  { grip: 9.5, drag: 0.32, top: 1.00 },
  cut:   { grip: 7.0, drag: 0.85, top: 0.86 },
  grass: { grip: 5.5, drag: 1.65, top: 0.58 },
  sand:  { grip: 4.5, drag: 2.30, top: 0.46 },
  water: { grip: 3.2, drag: 3.40, top: 0.34 },
};

// One physics step. input = { throttle:-1..1, steer:-1..1, drift:bool }
MB.stepKart = function (k, input, dt, race) {
  const near = MB.nearest(k.x, k.y);
  const surface = MB.surfaceAt(k.x, k.y, near);
  const surf = SURFACE[surface];
  k.surface = surface;
  k.offroad = surface !== 'road' && surface !== 'cut';

  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  let fSpeed = k.vx * fx + k.vy * fy;
  const latX = k.vx - fx * fSpeed, latY = k.vy - fy * fSpeed;

  const boosting = k.boostT > 0 || k.starT > 0;
  const topSpeed = 452 * surf.top * (k.isPlayer ? 1 : k.def.skill) *
    (boosting ? 1.34 : 1) * (k.rubber || 1);

  if (k.spinT > 0) {
    k.spinT -= dt;
    k.angle += dt * 11 * (k.spinDir || 1);
    k.vx *= Math.exp(-2.6 * dt); k.vy *= Math.exp(-2.6 * dt);
  } else {
    // steering bites harder at speed, and much harder while drifting
    const speedFrac = MB.clamp(Math.abs(fSpeed) / 300, 0, 1);
    const steerRate = (1.55 + 1.5 * speedFrac) * (input.drift && fSpeed > 150 ? 1.45 : 1);
    const dir = fSpeed < -8 ? -1 : 1;
    k.angle += input.steer * steerRate * dir * dt * (fSpeed === 0 ? 0 : 1);

    const engine = input.throttle > 0 ? 560 : input.throttle < 0 ? -330 : 0;
    if (engine > 0 && fSpeed < topSpeed) { k.vx += fx * engine * dt; k.vy += fy * engine * dt; }
    if (engine < 0 && fSpeed > -150) { k.vx += fx * engine * dt; k.vy += fy * engine * dt; }
    if (boosting) { k.vx += fx * 640 * dt; k.vy += fy * 640 * dt; }
  }

  // grip: bleed sideways velocity; drifting keeps the slide alive
  const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && fSpeed > 170 && k.spinT <= 0;
  if (wantDrift && !k.drifting) { k.drifting = true; k.driftDir = Math.sign(input.steer); k.driftCharge = 0; }
  if (k.drifting) {
    if (!input.drift || fSpeed < 130) {
      if (k.driftCharge > 0.55) {           // release: mini-turbo
        k.boostT = Math.max(k.boostT, k.driftCharge > 1.25 ? 1.15 : 0.65);
        race.events.push({ type: 'miniturbo', kart: k });
      }
      k.drifting = false; k.driftCharge = 0;
    } else {
      k.driftCharge = Math.min(1.6, k.driftCharge + dt);
      if (Math.random() < 0.75) race.particles.push(MB.driftSpark(k));
    }
  }
  const grip = k.drifting ? 2.1 : surf.grip;
  const bleed = Math.exp(-grip * dt);
  const curF = k.vx * fx + k.vy * fy;      // forward speed after engine/boost
  const curLatX = k.vx - fx * curF, curLatY = k.vy - fy * curF;
  k.vx = fx * curF + curLatX * bleed;
  k.vy = fy * curF + curLatY * bleed;

  // drag + soft top-speed cap
  const dragK = Math.exp(-surf.drag * dt * (Math.abs(fSpeed) > topSpeed ? 2.4 : 0.55));
  k.vx *= dragK; k.vy *= dragK;

  k.x += k.vx * dt; k.y += k.vy * dt;
  k.x = MB.clamp(k.x, 40, MB.WORLD_W - 40);
  k.y = MB.clamp(k.y, 40, MB.WORLD_H - 40);
  k.wheelSpin += fSpeed * dt * 0.06;
  k.speed = Math.hypot(k.vx, k.vy);
  k.fSpeed = fSpeed;
  if (k.boostT > 0) k.boostT -= dt;
  if (k.shieldT > 0) k.shieldT -= dt;
  if (k.starT > 0) k.starT -= dt;
  if (k.squash > 0) k.squash -= dt * 4;

  // exhaust + surface spray
  if (boosting && Math.random() < 0.9) race.particles.push(MB.flameParticle(k));
  if (k.offroad && k.speed > 140 && Math.random() < 0.6) race.particles.push(MB.sprayParticle(k, surface));
  if (k.starT > 0 && Math.random() < 0.8) race.particles.push(MB.starParticle(k));

  // progress: unwrap the centerline index; a jump too big to drive (cutting
  // across the whole infield) earns no progress, the Lantern Cut does.
  const delta0 = near.index - k.idx;
  let delta = delta0;
  if (delta > MB.N / 2) delta -= MB.N;
  if (delta < -MB.N / 2) delta += MB.N;
  if (Math.abs(delta) <= 90) k.progress += delta;
  k.idx = near.index;
  k.lateral = near.lateral;
  const newLap = MB.clamp(Math.floor(k.progress / MB.N) + 1, 1, MB.LAPS + 1);
  if (newLap > k.lap && !k.finished && race.state === 'racing') {
    k.lapTimes.push(race.time - k.lapStart);
    k.lapStart = race.time;
    if (newLap > MB.LAPS && !k.finished) {
      k.finished = true; k.finishTime = race.time;
      race.events.push({ type: 'finish', kart: k });
    } else if (k.isPlayer) {
      race.events.push({ type: 'lap', kart: k, lap: newLap });
    }
  }
  k.lap = Math.min(newLap, MB.LAPS);
  k.wrongWay = race.state === 'racing' && fSpeed > 90 &&
    (fx * nearSample(k).tx + fy * nearSample(k).ty) < -0.55;
};
function nearSample(k) { return MB.samples[k.idx]; }

// Soft kart-on-kart contact: push apart, trade a little speed, star power wins.
MB.collideKarts = function (race) {
  const ks = race.karts;
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = ks[i], b = ks[j];
    const dx = b.x - a.x, dy = b.y - a.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > 46 * 46 || d2 === 0) continue;
    const d = Math.sqrt(d2), push = (46 - d) / 2, ux = dx / d, uy = dy / d;
    a.x -= ux * push; a.y -= uy * push;
    b.x += ux * push; b.y += uy * push;
    const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
    if (rel < 0) {
      a.vx += ux * rel * 0.42; a.vy += uy * rel * 0.42;
      b.vx -= ux * rel * 0.42; b.vy -= uy * rel * 0.42;
      a.squash = b.squash = 1;
      if (a.isPlayer || b.isPlayer) race.events.push({ type: 'bump', kart: a.isPlayer ? a : b });
    }
    if (a.starT > 0 && b.spinT <= 0 && b.shieldT <= 0) MB.spinKart(race, b, a);
    if (b.starT > 0 && a.spinT <= 0 && a.shieldT <= 0) MB.spinKart(race, a, b);
  }
};

MB.spinKart = function (race, victim, attacker) {
  if (victim.shieldT > 0) {
    victim.shieldT = 0;
    race.events.push({ type: 'shieldblock', kart: victim });
    return;
  }
  if (victim.starT > 0 || victim.spinT > 0) return;
  victim.spinT = 1.15;
  victim.spinDir = Math.random() < 0.5 ? -1 : 1;
  victim.drifting = false; victim.driftCharge = 0;
  for (let i = 0; i < 10; i++) race.particles.push(MB.hitStar(victim));
  race.events.push({ type: 'spin', kart: victim, by: attacker || null });
};

// Rival brain: chase a point up the centerline, wander the racing line,
// brake for curvature, dodge slicks late, spend items like they mean it.
MB.aiInput = function (k, race, dt) {
  const look = Math.round(9 + k.speed * 0.055);
  const targetIdx = (k.idx + look) % MB.N;
  const s = MB.samples[targetIdx];
  // racing line: swing wide, cut the apex, vary by driver
  const sway = Math.sin(race.time * 0.35 + k.aiPhase) * 34;
  const apex = -Math.sign(MB.wrapAngle(
    Math.atan2(MB.samples[(k.idx + 16) % MB.N].ty, MB.samples[(k.idx + 16) % MB.N].tx) -
    Math.atan2(MB.samples[k.idx].ty, MB.samples[k.idx].tx))) * 30;
  k.aiLat = MB.lerp(k.aiLat, MB.clamp(sway + apex, -58, 58), dt * 0.8);
  let tx = s.x + s.nx * k.aiLat, ty = s.y + s.ny * k.aiLat;
  // late dodge around jelly slicks
  for (const slick of race.slicks) {
    const dx = slick.x - k.x, dy = slick.y - k.y;
    if (dx * dx + dy * dy < 150 * 150) { tx += -dy * 0.5; ty += dx * 0.5; }
  }
  const want = Math.atan2(ty - k.y, tx - k.x);
  const diff = MB.wrapAngle(want - k.angle);
  const curveAhead = Math.max(
    MB.samples[(k.idx + 10) % MB.N].curve,
    MB.samples[(k.idx + 20) % MB.N].curve);
  // mild rubber-banding keeps the pack honest but catchable
  const gap = race.player.progress - k.progress;
  k.rubber = MB.clamp(1 + gap * 0.00045, 0.94, 1.07);
  const brake = curveAhead > 0.85 && k.speed > 330;
  const input = {
    throttle: brake ? 0.15 : 1,
    steer: MB.clamp(diff * 2.4, -1, 1),
    drift: Math.abs(diff) > 0.62 && k.speed > 280,
  };
  if (k.finished) input.throttle = 0.55;
  // items: boost on straights, orb when someone is in range ahead, slick when chased
  k.aiItemT -= dt;
  if (k.item && k.aiItemT <= 0 && race.state === 'racing') {
    const ahead = race.karts.some(o => o !== k && o.progress > k.progress && o.progress - k.progress < 26);
    const behind = race.karts.some(o => o !== k && o.progress < k.progress && k.progress - o.progress < 14);
    if ((k.item === 'fizz' && curveAhead < 0.5) || (k.item === 'orb' && ahead) ||
        (k.item === 'jelly' && behind) || k.item === 'shield' || k.item === 'moonberry' ||
        k.aiItemT < -6) {
      MB.useItem(race, k);
      k.aiItemT = 2.5 + Math.random() * 3;
    }
  }
  return input;
};

// Standings: finished karts by time, then everyone by progress.
MB.rankKarts = function (race) {
  const sorted = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((k, i) => { k.place = i + 1; });
  return sorted;
};
