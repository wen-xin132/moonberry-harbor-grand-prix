// Moonberry Harbor Grand Prix — the circuit itself.
// A closed Catmull-Rom spline through hand-placed control points gives the
// racing surface; everything the player sees that never moves (water, island,
// asphalt, curbs, the start gantry, lanterns, boats, the lighthouse) is
// painted once into an off-screen canvas at boot, so each frame is one blit.
'use strict';
window.MB = window.MB || {};

MB.WORLD_W = 2800;
MB.WORLD_H = 1900;
MB.TRACK_HALF = 92;          // half the asphalt width, world px
MB.LAPS = 3;

// Deterministic RNG so decorations and shot scenes are identical every load.
MB.rng = function (seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
MB.clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
MB.lerp = (a, b, t) => a + (b - a) * t;
MB.wrapAngle = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

// Control points, clockwise from the start straight on the south shore.
// The east side wiggles out to Lantern Point; the dirt cut across its base
// is the shortcut. The north-west sweeps past the lighthouse hairpin.
const CONTROL = [
  [760, 1520], [1330, 1545], [1880, 1500], [2260, 1310], [1940, 1030],
  [2460, 780], [2260, 460], [1860, 420], [1610, 680], [1260, 430],
  [860, 380], [560, 600], [430, 950], [500, 1300],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the spline densely, then resample evenly by arc length so that
// "sample index" is a fair measure of race progress for every kart.
function buildCenterline() {
  const dense = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < 60; s++) dense.push(catmull(p0, p1, p2, p3, s / 60));
  }
  const STEP = 14;
  const pts = [];
  let acc = 0, prev = dense[dense.length - 1];
  for (const p of dense) {
    acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    if (acc >= STEP) { pts.push(p); acc = 0; }
    prev = p;
  }
  const m = pts.length;
  const samples = pts.map((p, i) => {
    const a = pts[(i - 2 + m) % m], b = pts[(i + 2) % m];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    return { x: p[0], y: p[1], tx: dx / len, ty: dy / len, nx: -dy / len, ny: dx / len, curve: 0 };
  });
  for (let i = 0; i < m; i++) {
    const a = samples[(i - 6 + m) % m], b = samples[(i + 6) % m];
    samples[i].curve = Math.abs(MB.wrapAngle(Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx)));
  }
  return samples;
}

MB.samples = buildCenterline();
MB.N = MB.samples.length;
MB.at = function (frac, lateral) {
  const s = MB.samples[((Math.round(frac * MB.N) % MB.N) + MB.N) % MB.N];
  return { x: s.x + s.nx * (lateral || 0), y: s.y + s.ny * (lateral || 0), angle: Math.atan2(s.ty, s.tx), sample: s };
};
MB.nearest = function (x, y) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < MB.N; i++) {
    const s = MB.samples[i];
    const dx = x - s.x, dy = y - s.y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const s = MB.samples[best];
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny;
  return { index: best, dist: Math.sqrt(bestD), lateral };
};

// The Lantern Cut: a dirt chord across the base of the east wiggle.
// Slower surface, two boost pads, saves real distance if you commit.
const cutA = MB.nearest(2180, 1240), cutB = MB.nearest(2260, 460);
MB.cut = {
  from: cutA.index, to: cutB.index,
  ax: MB.samples[cutA.index].x, ay: MB.samples[cutA.index].y,
  bx: MB.samples[cutB.index].x, by: MB.samples[cutB.index].y,
  cx: 2060, cy: 830,
};
MB.cutPoint = function (t) {
  const c = MB.cut, u = 1 - t;
  return {
    x: u * u * c.ax + 2 * u * t * c.cx + t * t * c.bx,
    y: u * u * c.ay + 2 * u * t * c.cy + t * t * c.by,
  };
};
MB.cutDist = function (x, y) {
  let best = Infinity;
  for (let i = 0; i <= 24; i++) {
    const p = MB.cutPoint(i / 24);
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < best) best = d;
  }
  return best;
};

// Surface under a point: 'road' | 'cut' | 'grass' | 'sand' | 'water'.
MB.surfaceAt = function (x, y, near) {
  const d = near ? near.dist : MB.nearest(x, y).dist;
  if (d <= MB.TRACK_HALF) return 'road';
  if (MB.cutDist(x, y) <= 58) return 'cut';
  if (d <= 235) return 'grass';
  if (d <= 300) return 'sand';
  return 'water';
};

// ---------- static painting ----------
function strokePath(ctx, width, style, dash) {
  ctx.beginPath();
  MB.samples.forEach((s, i) => i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y));
  ctx.closePath();
  ctx.lineWidth = width; ctx.strokeStyle = style;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function paintWater(ctx, rand) {
  const g = ctx.createLinearGradient(0, 0, MB.WORLD_W, MB.WORLD_H);
  g.addColorStop(0, '#123a6e'); g.addColorStop(0.45, '#155e8a');
  g.addColorStop(0.75, '#1b7f9e'); g.addColorStop(1, '#2a9db4');
  ctx.fillStyle = g; ctx.fillRect(0, 0, MB.WORLD_W, MB.WORLD_H);
  // moon glitter + wave strokes
  for (let i = 0; i < 900; i++) {
    const x = rand() * MB.WORLD_W, y = rand() * MB.WORLD_H;
    ctx.strokeStyle = `rgba(190,235,255,${0.05 + rand() * 0.16})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14 + rand() * 30, y); ctx.stroke();
  }
  for (let i = 0; i < 260; i++) {
    const x = rand() * MB.WORLD_W, y = rand() * MB.WORLD_H;
    ctx.fillStyle = `rgba(255,240,190,${0.10 + rand() * 0.25})`;
    ctx.beginPath(); ctx.arc(x, y, 1.6 + rand() * 2.2, 0, 7); ctx.fill();
  }
}

function paintIsland(ctx, rand) {
  strokePath(ctx, 640, '#e8cf9a');                    // sand shore
  strokePath(ctx, 560, '#d9bd7f');
  strokePath(ctx, 500, '#3f9e57');                    // grass
  strokePath(ctx, 470, '#47ab60');
  // mowing bands + flower speckles on the grass
  for (let i = 0; i < MB.N; i += 10) {
    const s = MB.samples[i];
    ctx.fillStyle = (i / 10) % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,60,20,0.05)';
    ctx.beginPath(); ctx.arc(s.x, s.y, 238, 0, 7); ctx.fill();
  }
  const petals = ['#ffd166', '#ff8fab', '#ffffff', '#c39bff'];
  for (let i = 0; i < 700; i++) {
    const s = MB.samples[Math.floor(rand() * MB.N)];
    const lat = (rand() < 0.5 ? -1 : 1) * (120 + rand() * 110);
    ctx.fillStyle = petals[Math.floor(rand() * petals.length)];
    ctx.beginPath(); ctx.arc(s.x + s.nx * lat, s.y + s.ny * lat, 2.4, 0, 7); ctx.fill();
  }
}

function paintRoad(ctx, rand) {
  // curbs: alternating berry-red / cream blocks just outside the asphalt
  for (let i = 0; i < MB.N; i++) {
    const s = MB.samples[i], t = MB.samples[(i + 1) % MB.N];
    ctx.strokeStyle = Math.floor(i / 3) % 2 ? '#e63950' : '#fff3e0';
    ctx.lineWidth = MB.TRACK_HALF * 2 + 22;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(t.x, t.y); ctx.stroke();
  }
  strokePath(ctx, MB.TRACK_HALF * 2, '#3c4457');
  strokePath(ctx, MB.TRACK_HALF * 2 - 26, '#454f66');
  // asphalt speckle + worn racing line
  for (let i = 0; i < 2600; i++) {
    const s = MB.samples[Math.floor(rand() * MB.N)];
    const lat = (rand() - 0.5) * (MB.TRACK_HALF * 2 - 16);
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.10)';
    ctx.fillRect(s.x + s.nx * lat, s.y + s.ny * lat, 3, 3);
  }
  strokePath(ctx, 5, 'rgba(255,255,255,0.55)', [34, 30]);   // centre dashes
  // edge lines
  for (const side of [-1, 1]) {
    ctx.beginPath();
    MB.samples.forEach((s, i) => {
      const x = s.x + s.nx * side * (MB.TRACK_HALF - 7), y = s.y + s.ny * side * (MB.TRACK_HALF - 7);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.closePath(); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,244,214,0.85)'; ctx.stroke();
  }
  // the dirt cut
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) { const p = MB.cutPoint(i / 40); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
  ctx.lineWidth = 112; ctx.strokeStyle = '#b98a56'; ctx.lineCap = 'round'; ctx.stroke();
  ctx.lineWidth = 92; ctx.strokeStyle = '#c99a63'; ctx.stroke();
  for (let i = 0; i < 300; i++) {
    const p = MB.cutPoint(rand());
    ctx.fillStyle = 'rgba(90,60,30,0.25)';
    ctx.fillRect(p.x + (rand() - 0.5) * 80, p.y + (rand() - 0.5) * 80, 4, 4);
  }
}

function paintStartLine(ctx) {
  const s = MB.samples[0];
  const rows = 3, cols = 12, w = (MB.TRACK_HALF * 2) / cols, h = 15;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#14161f' : '#ffffff';
    const lat = -MB.TRACK_HALF + c * w, along = (r - 1) * h;
    const x = s.x + s.nx * lat + s.tx * along, y = s.y + s.ny * lat + s.ty * along;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.fillRect(0, 0, h, w); ctx.restore();
  }
  // grid slots behind the line, two columns
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const back = 70 + Math.floor(i / 2) * 78, lat = i % 2 ? 44 : -44;
    const idx = ((MB.N - Math.round(back / 14)) % MB.N + MB.N) % MB.N;
    const g = MB.samples[idx];
    ctx.save();
    ctx.translate(g.x + g.nx * lat, g.y + g.ny * lat);
    ctx.rotate(Math.atan2(g.ty, g.tx));
    ctx.strokeRect(-30, -24, 60, 48);
    ctx.restore();
  }
}

function tree(ctx, x, y, r, rand) {
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ctx.beginPath(); ctx.ellipse(x + 8, y + 10, r, r * 0.8, 0, 0, 7); ctx.fill();
  const greens = ['#1e7a3c', '#27934a', '#2fae57', '#37c265'];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = greens[Math.floor(rand() * greens.length)];
    ctx.beginPath();
    ctx.arc(x + (rand() - 0.5) * r, y + (rand() - 0.5) * r, r * (0.55 + rand() * 0.3), 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#ff5d8f';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.arc(x + (rand() - 0.5) * r * 1.5, y + (rand() - 0.5) * r * 1.5, 3.4, 0, 7); ctx.fill();
  }
}

function lanternPost(ctx, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x + 4, y + 6, 12, 8, 0, 0, 7); ctx.fill();
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 46);
  glow.addColorStop(0, 'rgba(255,196,86,0.85)');
  glow.addColorStop(0.35, 'rgba(255,160,60,0.35)');
  glow.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 46, 0, 7); ctx.fill();
  ctx.fillStyle = '#5b3a29'; ctx.fillRect(x - 3, y - 3, 6, 14);
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.ellipse(x, y - 8, 10, 13, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#d97b2f'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(x, y - 8, 10, 13, 0, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 10, y - 8); ctx.lineTo(x + 10, y - 8); ctx.stroke();
}

function tent(ctx, x, y, color, rand) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rand() * 6.28);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(6, 8, 46, 34, 0, 0, 7); ctx.fill();
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#fff6e8' : color;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.arc(0, 0, 44, (i / 8) * 6.283, ((i + 1) / 8) * 6.283);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill();
  ctx.restore();
}

function boat(ctx, x, y, angle, hull) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.ellipse(-52, 0, 44, 13, 0, 0, 7); ctx.fill();
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(46, 0); ctx.quadraticCurveTo(20, 20, -38, 15);
  ctx.lineTo(-44, 0); ctx.lineTo(-38, -15); ctx.quadraticCurveTo(20, -20, 46, 0);
  ctx.fill();
  ctx.fillStyle = '#fff6e8'; ctx.fillRect(-26, -9, 34, 18);
  ctx.fillStyle = '#e63950'; ctx.fillRect(2, -9, 6, 18);
  ctx.strokeStyle = '#7a4a2b'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-6, -34); ctx.stroke();
  ctx.fillStyle = 'rgba(255,246,232,0.92)';
  ctx.beginPath(); ctx.moveTo(-6, -34); ctx.lineTo(-6, -4); ctx.lineTo(20, -4); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function paintDecor(ctx, rand) {
  // trees + lanterns ringing the circuit, kept clear of the asphalt
  for (let i = 0; i < MB.N; i += 4) {
    const s = MB.samples[i];
    for (const side of [-1, 1]) {
      const r = rand();
      const lat = side * (150 + rand() * 80);
      const x = s.x + s.nx * lat, y = s.y + s.ny * lat;
      if (MB.nearest(x, y).dist < 128 || MB.cutDist(x, y) < 100) continue;
      if (r < 0.34) tree(ctx, x, y, 24 + rand() * 18, rand);
      else if (r < 0.46) lanternPost(ctx, x, y);
    }
  }
  // festival tents on the infield
  const tentSpots = [[1400, 950], [1050, 820], [1750, 980], [900, 1150], [1500, 720]];
  const tentColors = ['#e63950', '#7b5ea7', '#2a9d8f', '#f4842c', '#3a86ff'];
  tentSpots.forEach((p, i) => { if (MB.nearest(p[0], p[1]).dist > 190) tent(ctx, p[0], p[1], tentColors[i], rand); });
  // crowd dots behind the start straight + grandstand roof
  const s0 = MB.samples[0];
  for (let i = 0; i < 260; i++) {
    const along = -260 + rand() * 620, lat = 150 + rand() * 70;
    const x = s0.x + s0.tx * along + s0.nx * lat, y = s0.y + s0.ty * along + s0.ny * lat;
    ctx.fillStyle = ['#ffd166', '#ff8fab', '#8ecae6', '#ffffff', '#95d5b2'][Math.floor(rand() * 5)];
    ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.fill();
  }
  ctx.save();
  ctx.translate(s0.x + s0.nx * 205, s0.y + s0.ny * 205);
  ctx.rotate(Math.atan2(s0.ty, s0.tx));
  ctx.fillStyle = '#7b5ea7'; ctx.fillRect(-215, -26, 430, 20);
  ctx.fillStyle = '#ffd166'; ctx.fillRect(-215, -6, 430, 6);
  ctx.restore();
  // lighthouse on the north-west point
  const lh = { x: 330, y: 330 };
  const beam = ctx.createRadialGradient(lh.x, lh.y, 10, lh.x, lh.y, 300);
  beam.addColorStop(0, 'rgba(255,230,150,0.5)'); beam.addColorStop(1, 'rgba(255,230,150,0)');
  ctx.fillStyle = beam; ctx.beginPath(); ctx.arc(lh.x, lh.y, 300, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(lh.x + 14, lh.y + 18, 58, 40, 0, 0, 7); ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#e63950' : '#fff6e8';
    ctx.beginPath(); ctx.arc(lh.x, lh.y, 52 - i * 10, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#2b2d42'; ctx.beginPath(); ctx.arc(lh.x, lh.y, 17, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(lh.x, lh.y, 10, 0, 7); ctx.fill();
  // boats + buoys in the harbor
  boat(ctx, 250, 1560, 0.5, '#e63950'); boat(ctx, 2620, 1500, -2.4, '#3a86ff');
  boat(ctx, 2500, 240, 2.8, '#f4842c'); boat(ctx, 300, 760, 1.4, '#2a9d8f');
  boat(ctx, 1500, 1780, 0.1, '#7b5ea7');
  for (let i = 0; i < 26; i++) {
    const x = rand() * MB.WORLD_W, y = rand() * MB.WORLD_H;
    if (MB.nearest(x, y).dist < 380) continue;
    ctx.fillStyle = i % 2 ? '#e63950' : '#ffd166';
    ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
  }
  // start gantry: two towers + banner the karts drive under
  for (const side of [-1, 1]) {
    const x = s0.x + s0.nx * side * (MB.TRACK_HALF + 34), y = s0.y + s0.ny * side * (MB.TRACK_HALF + 34);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(x + 8, y + 10, 30, 22, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#2b2d42'; ctx.fillRect(x - 16, y - 16, 32, 32);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 16, y - 16, 32, 8);
    lanternPost(ctx, x, y - 26);
  }
}

MB.paintWorld = function () {
  const c = document.createElement('canvas');
  c.width = MB.WORLD_W; c.height = MB.WORLD_H;
  const ctx = c.getContext('2d');
  const rand = MB.rng(20261223);
  paintWater(ctx, rand);
  paintIsland(ctx, rand);
  paintRoad(ctx, rand);
  paintStartLine(ctx);
  paintDecor(ctx, rand);
  return c;
};

// Banner drawn live (above karts) so the grid drives under it.
MB.drawGantryBanner = function (ctx) {
  const s = MB.samples[0];
  const ox = s.tx * 62, oy = s.ty * 62;   // just past the checker line
  const ax = s.x + ox - s.nx * (MB.TRACK_HALF + 34), ay = s.y + oy - s.ny * (MB.TRACK_HALF + 34);
  const bx = s.x + ox + s.nx * (MB.TRACK_HALF + 34), by = s.y + oy + s.ny * (MB.TRACK_HALF + 34);
  ctx.save();
  ctx.translate((ax + bx) / 2, (ay + by) / 2);
  ctx.rotate(Math.atan2(by - ay, bx - ax));
  const w = MB.TRACK_HALF * 2 + 68;
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(-w / 2 + 6, -16, w, 40);
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, '#7b2d8b'); g.addColorStop(0.5, '#c9184a'); g.addColorStop(1, '#f4842c');
  ctx.fillStyle = g; ctx.fillRect(-w / 2, -22, w, 40);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.strokeRect(-w / 2, -22, w, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 25px "Arial Rounded MT Bold", Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ MOONBERRY HARBOR ★', 0, -2);
  // bunting triangles under the banner
  const cols = ['#ffd166', '#ff8fab', '#8ecae6', '#95d5b2', '#ffffff'];
  for (let i = 0; i < 14; i++) {
    const x = -w / 2 + (i + 0.5) * (w / 14);
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath(); ctx.moveTo(x - 11, 18); ctx.lineTo(x + 11, 18); ctx.lineTo(x, 38); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
};
