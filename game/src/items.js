// Moonberry Harbor Grand Prix — item boxes, boost pads and the five things
// you can pull from them: Berry Fizz (boost), Lantern Shield, Spark Orb
// (homing), Jelly Slick (dropped behind) and the Moonberry Surge.
'use strict';

MB.ITEMS = {
  fizz:      { label: 'Berry Fizz',     icon: '🍓', color: '#e63950' },
  shield:    { label: 'Lantern Shield', icon: '🏮', color: '#ffb347' },
  orb:       { label: 'Spark Orb',      icon: '🔮', color: '#7b5ea7' },
  jelly:     { label: 'Jelly Slick',    icon: '🫐', color: '#3a86ff' },
  moonberry: { label: 'Moonberry Surge',icon: '🌙', color: '#ffd166' },
};

const BOX_ROWS = [0.055, 0.20, 0.475, 0.63, 0.82];
const PAD_SPOTS = [0.135, 0.545, 0.735, 0.93];

MB.makeItems = function () {
  const boxes = [];
  for (const frac of BOX_ROWS) {
    for (const lat of [-58, -20, 20, 58]) {
      const p = MB.at(frac, lat);
      boxes.push({ x: p.x, y: p.y, active: true, respawnT: 0, spin: Math.random() * 6.28 });
    }
  }
  const pads = PAD_SPOTS.map(frac => {
    const p = MB.at(frac, 0);
    return { x: p.x, y: p.y, angle: p.angle };
  });
  // two pads reward committing to the Lantern Cut
  for (const t of [0.34, 0.68]) {
    const p = MB.cutPoint(t), q = MB.cutPoint(t + 0.03);
    pads.push({ x: p.x, y: p.y, angle: Math.atan2(q.y - p.y, q.x - p.x) });
  }
  return { boxes, pads };
};

// Comeback-weighted draw: leaders get defence, the back of the pack gets speed.
MB.rollItem = function (kart, fieldSize) {
  const r = Math.random();
  const backness = (kart.place - 1) / Math.max(1, fieldSize - 1); // 0 leader … 1 last
  if (backness > 0.62 && r < 0.16) return 'moonberry';
  if (r < 0.30 + backness * 0.22) return 'fizz';
  if (r < 0.52) return 'orb';
  if (r < 0.72) return 'shield';
  if (r < 0.90) return 'jelly';
  return 'fizz';
};

MB.useItem = function (race, kart) {
  if (!kart.item || kart.spinT > 0) return;
  const item = kart.item;
  kart.item = null;
  if (item === 'fizz') {
    kart.boostT = Math.max(kart.boostT, 1.5);
    for (let i = 0; i < 14; i++) race.particles.push(MB.flameParticle(kart));
  } else if (item === 'shield') {
    kart.shieldT = 9;
  } else if (item === 'moonberry') {
    kart.starT = 6.5;
    kart.boostT = Math.max(kart.boostT, 2.2);
  } else if (item === 'jelly') {
    const bx = kart.x - Math.cos(kart.angle) * 44, by = kart.y - Math.sin(kart.angle) * 44;
    race.slicks.push({ x: bx, y: by, age: 0, owner: kart, wobble: Math.random() * 6.28 });
    if (race.slicks.length > 24) race.slicks.shift();
  } else if (item === 'orb') {
    // lock onto the kart directly ahead in the standings
    const targets = race.karts.filter(o => o !== kart && !o.finished && o.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress);
    race.orbs.push({
      x: kart.x + Math.cos(kart.angle) * 40, y: kart.y + Math.sin(kart.angle) * 40,
      angle: kart.angle, speed: 560, target: targets[0] || null, owner: kart, age: 0,
    });
  }
  race.events.push({ type: 'useitem', kart, item });
};

MB.stepItems = function (race, dt) {
  for (const box of race.boxes) {
    box.spin += dt * 2.6;
    if (!box.active) {
      box.respawnT -= dt;
      if (box.respawnT <= 0) box.active = true;
      continue;
    }
    for (const kart of race.karts) {
      if (kart.item || kart.finished) continue;
      const dx = kart.x - box.x, dy = kart.y - box.y;
      if (dx * dx + dy * dy < 42 * 42) {
        box.active = false; box.respawnT = 6;
        kart.item = MB.rollItem(kart, race.karts.length);
        kart.itemCount++;
        for (let i = 0; i < 12; i++) race.particles.push(MB.pickupSpark(box));
        race.events.push({ type: 'pickup', kart, item: kart.item });
        break;
      }
    }
  }
  for (const pad of race.pads) {
    for (const kart of race.karts) {
      const dx = kart.x - pad.x, dy = kart.y - pad.y;
      if (dx * dx + dy * dy < 52 * 52 && kart.boostT < 0.55) {
        kart.boostT = Math.max(kart.boostT, 0.95);
        race.events.push({ type: 'pad', kart });
      }
    }
  }
  // jelly slicks: spin anyone who slides through (owner is safe briefly)
  for (const slick of race.slicks) {
    slick.age += dt; slick.wobble += dt * 5;
    for (const kart of race.karts) {
      if (kart === slick.owner && slick.age < 1.6) continue;
      if (kart.spinT > 0 || kart.starT > 0) continue;
      const dx = kart.x - slick.x, dy = kart.y - slick.y;
      if (dx * dx + dy * dy < 34 * 34) {
        MB.spinKart(race, kart, slick.owner);
        slick.age = 999;
      }
    }
  }
  race.slicks = race.slicks.filter(s => s.age < 26);
  // spark orbs home in, wobbling, and pop on contact
  for (const orb of race.orbs) {
    orb.age += dt;
    if (orb.target && !orb.target.finished) {
      const want = Math.atan2(orb.target.y - orb.y, orb.target.x - orb.x);
      orb.angle += MB.clamp(MB.wrapAngle(want - orb.angle), -3.4 * dt, 3.4 * dt);
    }
    orb.x += Math.cos(orb.angle) * orb.speed * dt;
    orb.y += Math.sin(orb.angle) * orb.speed * dt;
    if (Math.random() < 0.85) race.particles.push(MB.orbTrail(orb));
    for (const kart of race.karts) {
      if (kart === orb.owner && orb.age < 0.5) continue;
      const dx = kart.x - orb.x, dy = kart.y - orb.y;
      if (dx * dx + dy * dy < 40 * 40) {
        MB.spinKart(race, kart, orb.owner);
        orb.age = 999;
        break;
      }
    }
  }
  race.orbs = race.orbs.filter(o => o.age < 7);
};
