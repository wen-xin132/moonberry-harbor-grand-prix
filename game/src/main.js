// Moonberry Harbor Grand Prix — game shell: states (title → countdown →
// racing → results), keyboard/mouse input, the chase camera, event
// feedback (banners, toasts, sounds) and the staged ?shot= photo scenes.
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const worldCanvas = MB.paintWorld();
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const race = {
  state: 'title', karts: [], player: null, boxes: [], pads: [],
  slicks: [], orbs: [], particles: [], events: [],
  time: 0, wallTime: 0, countT: 0, countStage: 4, finishT: 0,
  banner: '', bannerSub: '', bannerColor: '#ffd166', bannerUntil: 0,
  toast: '', toastUntil: 0, camX: 760, camY: 1520, zoom: 1,
};

function resetRace() {
  race.karts = MB.makeGrid();
  race.player = race.karts.find(k => k.isPlayer);
  const items = MB.makeItems();
  race.boxes = items.boxes; race.pads = items.pads;
  race.slicks = []; race.orbs = []; race.particles = []; race.events = [];
  race.time = 0; race.finishT = 0;
  race.banner = ''; race.toast = '';
  MB.rankKarts(race);
  race.camX = race.player.x; race.camY = race.player.y;
}
resetRace();

function showBanner(main, sub, color, secs) {
  race.banner = main; race.bannerSub = sub || '';
  race.bannerColor = color || '#ffd166';
  race.bannerUntil = race.wallTime + (secs || 2.2);
}
function showToast(msg, secs) {
  race.toast = msg; race.toastUntil = race.wallTime + (secs || 2.4);
}

function startCountdown() {
  resetRace();
  race.state = 'countdown';
  race.countT = 3.6; race.countStage = 4;
  MB.audio.init();
}

// ---------- input ----------
const keys = {};
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys[k] = true;
  MB.audio.init();
  if (k === 'm') { MB.audio.muted = !MB.audio.muted; showToast(MB.audio.muted ? 'Sound off' : 'Sound on'); }
  if (k === 'r' && race.state !== 'title') startCountdown();
  if ((k === 'enter' || k === ' ') && race.state === 'title') startCountdown();
  else if (k === ' ' && race.state === 'racing') MB.useItem(race, race.player);
  if ((k === 'p' || k === 'escape')) {
    if (race.state === 'racing') race.state = 'paused';
    else if (race.state === 'paused') race.state = 'racing';
  }
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('pointerdown', (e) => {
  MB.audio.init();
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (W / rect.width);
  const y = (e.clientY - rect.top) * (H / rect.height);
  for (const b of MB.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      startCountdown();
      return;
    }
  }
  if (race.state === 'racing') MB.useItem(race, race.player);
});

function playerInput() {
  const up = keys['arrowup'] || keys['w'];
  const down = keys['arrowdown'] || keys['s'];
  const left = keys['arrowleft'] || keys['a'];
  const right = keys['arrowright'] || keys['d'];
  return {
    throttle: up ? 1 : down ? -1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    drift: !!(keys['shift'] || keys['x']),
  };
}

// ---------- events → feedback ----------
function drainEvents() {
  for (const ev of race.events) {
    const p = race.player;
    if (ev.type === 'pickup' && ev.kart === p) {
      MB.audio.pickup();
      showToast(`Got ${MB.ITEMS[ev.item].label}!  Press SPACE to use it`);
    } else if (ev.type === 'useitem') {
      if (ev.kart === p) MB.audio.useItem();
      if (ev.item === 'fizz' && ev.kart === p) MB.audio.boost();
    } else if (ev.type === 'pad' && ev.kart === p) {
      MB.audio.pad();
    } else if (ev.type === 'miniturbo' && ev.kart === p) {
      MB.audio.boost(); showToast('Mini-turbo!');
    } else if (ev.type === 'bump') {
      MB.audio.bump();
    } else if (ev.type === 'spin') {
      if (ev.kart === p) { MB.audio.spin(); showToast('Spun out!'); }
      else if (ev.by === p) showToast(`You spun ${ev.kart.def.name}!`);
    } else if (ev.type === 'shieldblock' && ev.kart === p) {
      MB.audio.shieldBlock(); showToast('Lantern Shield blocked it!');
    } else if (ev.type === 'lap') {
      MB.audio.lap();
      if (ev.lap === MB.LAPS) showBanner('FINAL LAP!', 'Bring it home, Pip!', '#ff8fab', 2.6);
      else showBanner(`LAP ${ev.lap}`, `Lap time ${MB.fmtTime(p.lapTimes[p.lapTimes.length - 1])}`, '#8ecae6');
    } else if (ev.type === 'finish') {
      if (ev.kart === p) {
        MB.audio.fanfare();
        race.state = 'finished'; race.finishT = 0;
        showBanner('FINISH!', '', '#ffd166', 2.4);
        for (let i = 0; i < 90; i++) race.particles.push(MB.confetti(p.x, p.y));
      } else if (race.state === 'racing') {
        showToast(`${ev.kart.def.name} finished ${['1st', '2nd', '3rd'][ev.kart.place - 1] || ''}`);
      }
    }
  }
  race.events = [];
}

// ---------- simulation ----------
function step(dt) {
  race.wallTime += dt;
  if (race.state === 'countdown') {
    race.countT -= dt;
    const stage = race.countT > 2.6 ? 3 : race.countT > 1.6 ? 2 : race.countT > 0.6 ? 1 : 0;
    if (stage !== race.countStage) {
      race.countStage = stage;
      MB.audio.countBeep(stage === 0);
      if (stage === 0) {
        race.state = 'racing';
        showBanner('GO!', '', '#57cc4f', 1.1);
      }
    }
    MB.stepParticles(race, dt);
    return;
  }
  if (race.state !== 'racing' && race.state !== 'finished') return;
  race.time += dt;
  if (race.state === 'finished') {
    race.finishT += dt;
    if (Math.random() < 0.35) race.particles.push(MB.confetti(race.player.x, race.player.y));
  }
  const sub = 2, sdt = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const kart of race.karts) {
      const input = kart.isPlayer && race.state === 'racing'
        ? playerInput() : MB.aiInput(kart, race, sdt);
      MB.stepKart(kart, input, sdt, race);
    }
    MB.collideKarts(race);
    MB.stepItems(race, sdt);
  }
  MB.rankKarts(race);
  MB.stepParticles(race, dt);
  drainEvents();
  const p = race.player;
  MB.audio.engineUpdate(MB.clamp(p.speed / 560, 0, 1), p.boostT > 0,
    race.state === 'racing' || race.state === 'finished');
}

// ---------- drawing ----------
function draw() {
  const p = race.player;
  if (!SHOT) {
    const lookX = p.x + p.vx * 0.32, lookY = p.y + p.vy * 0.32;
    race.camX += (lookX - race.camX) * 0.085;
    race.camY += (lookY - race.camY) * 0.085;
    const targetZoom = race.state === 'title' ? 0.92 : 1.02 - MB.clamp(p.speed / 620, 0, 1) * 0.14;
    race.zoom += (targetZoom - race.zoom) * 0.04;
  }
  const halfW = W / 2 / race.zoom, halfH = H / 2 / race.zoom;
  const camX = MB.clamp(race.camX, halfW - 120, MB.WORLD_W - halfW + 120);
  const camY = MB.clamp(race.camY, halfH - 120, MB.WORLD_H - halfH + 120);

  ctx.fillStyle = '#123a6e';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(race.zoom, race.zoom);
  ctx.translate(-camX, -camY);
  ctx.drawImage(worldCanvas, 0, 0);
  MB.drawItems(ctx, race, race.wallTime);
  MB.drawParticles(ctx, race);
  const byY = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of byY) MB.drawKart(ctx, kart, race.wallTime);
  MB.drawGantryBanner(ctx);
  ctx.restore();

  // twilight vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(24,16,64,0)');
  vg.addColorStop(1, 'rgba(24,16,64,0.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

  MB.buttons = [];
  if (race.state === 'title') {
    MB.drawTitle(ctx, race, W, H);
  } else if (race.state === 'finished' && race.finishT > 1.5) {
    MB.drawResults(ctx, race, W, H);
  } else {
    MB.drawHUD(ctx, race, W, H);
    if (race.state === 'countdown') MB.drawCountdown(ctx, race, W, H);
    if (race.state === 'paused') MB.drawPaused(ctx, W, H);
  }
}

// ---------- staged photo scenes (?shot=…) ----------
function placeKart(kart, frac, lat, speed, lap) {
  const p = MB.at(frac, lat);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = Math.cos(p.angle) * speed; kart.vy = Math.sin(p.angle) * speed;
  kart.speed = speed;
  kart.idx = MB.nearest(p.x, p.y).index;
  kart.progress = (lap - 1) * MB.N + kart.idx;
  kart.lap = lap;
}
function stageShot(name) {
  const byName = Object.fromEntries(race.karts.map(k => [k.def.name, k]));
  const p = race.player;
  race.wallTime = 12.4;
  if (name === 'grid') {
    race.state = 'countdown'; race.countT = 0.3;
    race.time = 0;
    for (const k of race.karts) { k.speed = 0; }
    p.item = null;
    race.camX = p.x + 175; race.camY = p.y + 42;
  } else if (name === 'race') {
    race.state = 'racing'; race.time = 19.4;
    placeKart(byName.Marlo, 0.442, -30, 430, 2);
    placeKart(p, 0.431, 26, 468, 2);
    placeKart(byName.Juniper, 0.423, -44, 445, 2);
    placeKart(byName.Basil, 0.415, 40, 438, 2);
    placeKart(byName.Odette, 0.407, -8, 430, 2);
    placeKart(byName.Tomas, 0.399, 52, 420, 2);
    placeKart(byName.Wren, 0.391, -52, 412, 2);
    placeKart(byName.Silas, 0.383, 12, 405, 2);
    p.drifting = true; p.driftDir = 1; p.driftCharge = 0.95;
    p.boostT = 0.8; p.item = 'orb';
    p.lapTimes = [12.9];
    for (let i = 0; i < 26; i++) race.particles.push(MB.flameParticle(p));
    for (let i = 0; i < 18; i++) race.particles.push(MB.driftSpark(p));
    race.camX = p.x; race.camY = p.y;
    showToast('Drift charged — release SHIFT for a mini-turbo!', 99);
  } else if (name === 'items') {
    race.state = 'racing'; race.time = 31.8;
    placeKart(byName.Marlo, 0.838, -24, 425, 3);
    placeKart(p, 0.826, 18, 462, 3);
    placeKart(byName.Juniper, 0.817, -46, 440, 3);
    placeKart(byName.Basil, 0.809, 44, 432, 3);
    placeKart(byName.Odette, 0.801, -10, 424, 3);
    placeKart(byName.Tomas, 0.793, 54, 415, 3);
    placeKart(byName.Wren, 0.785, -54, 408, 3);
    placeKart(byName.Silas, 0.777, 8, 400, 3);
    p.shieldT = 6; p.item = 'moonberry'; p.boostT = 0.7;
    p.lapTimes = [13.1, 12.8];
    const leader = byName.Marlo;
    race.orbs.push({
      x: (p.x + leader.x) / 2, y: (p.y + leader.y) / 2 - 14,
      angle: Math.atan2(leader.y - p.y, leader.x - p.x),
      speed: 560, target: leader, owner: p, age: 0.6,
    });
    const bx = p.x - Math.cos(p.angle) * 92, by = p.y - Math.sin(p.angle) * 92;
    race.slicks.push({ x: bx, y: by, age: 2, owner: p, wobble: 1.2 });
    for (let i = 0; i < 20; i++) race.particles.push(MB.flameParticle(p));
    race.camX = p.x + 30; race.camY = p.y - 185;
    showBanner('FINAL LAP!', 'Spark Orb away — catch Marlo!', '#ff8fab', 99);
  } else if (name === 'finish') {
    race.state = 'finished'; race.finishT = 3; race.time = 38.6;
    const order = ['Pip', 'Marlo', 'Juniper', 'Basil', 'Odette', 'Tomas', 'Wren', 'Silas'];
    order.forEach((n, i) => {
      const k = byName[n];
      placeKart(k, 0.012 - i * 0.004, i % 2 ? 40 : -40, 300 - i * 14, 3);
      k.progress = 3 * MB.N - i * 6;
      k.finished = i < 5;
      k.finishTime = 38.6 + i * 0.9;
    });
    p.lapTimes = [13.1, 12.8, 12.7];
    race.camX = p.x + 90; race.camY = p.y;
    for (let i = 0; i < 130; i++) {
      const c = MB.confetti(p.x + 120, p.y);
      c.y = p.y - 320 + Math.random() * 480;
      c.life = c.maxLife = 2.6;
      race.particles.push(c);
    }
  } else if (name === 'title') {
    race.state = 'title';
    race.camX = p.x + 150; race.camY = p.y - 20;
  }
  MB.rankKarts(race);
  race.zoom = name === 'grid' ? 0.86 : name === 'title' ? 0.94 : name === 'items' ? 0.95 : 1.0;
}
if (SHOT) stageShot(SHOT);

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT) step(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
