// 🚜 Mini-czołgi (Tank Battle) — Ricochet Physics, Power-ups, 2P Multi-touch & Bot AI
import { sound } from './audio.js';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const controlsEl = document.getElementById('controls');
const scoreP1El = document.getElementById('score-p1');
const scoreP2El = document.getElementById('score-p2');
const menuOverlay = document.getElementById('menu-overlay');
const winOverlay = document.getElementById('win-overlay');
const winnerBadge = document.getElementById('winner-badge');
const winScoreText = document.getElementById('win-score-text');
const botDiffGroup = document.getElementById('bot-diff-group');

const btnSound = document.getElementById('btn-sound');
const btnFullscreen = document.getElementById('btn-fullscreen');
const btnRestart = document.getElementById('btn-restart');
const btnStart = document.getElementById('btn-start');
const btnRematch = document.getElementById('btn-rematch');
const btnBackMenu = document.getElementById('btn-back-menu');

const WIN_SCORE = 5;
const ARENA_W = 1040;
const ARENA_H = 660;
const WALL_T = 22;
const TANK_R = 23;

let gameMode = '2p';
let botDiff = 'easy';
let state = 'menu'; // 'menu' | 'playing' | 'roundover' | 'win'
let scores = [0, 0];
let mapIndex = 0;
let roundTimer = 0;
let roundBanner = { text: '', color: '#ffd93d' };
let screenShake = 0;

let walls = [];
let tanks = [];
let bullets = [];
let particles = [];
let powerups = [];
let puTimer = 6;

let view = { ox: 0, oy: 0, scale: 1 };

// 4 fun symmetric maps
const MAPS = [
  // 0: Classic tactical pillars & center gate
  [
    { x: 260, y: 120, w: 32, h: 170 },
    { x: 260, y: 370, w: 32, h: 170 },
    { x: 748, y: 120, w: 32, h: 170 },
    { x: 748, y: 370, w: 32, h: 170 },
    { x: 465, y: 245, w: 110, h: 32 },
    { x: 465, y: 383, w: 110, h: 32 },
  ],
  // 1: Cross fortress
  [
    { x: 498, y: 120, w: 44, h: 150 },
    { x: 498, y: 390, w: 44, h: 150 },
    { x: 295, y: 308, w: 150, h: 44 },
    { x: 595, y: 308, w: 150, h: 44 },
    { x: 185, y: 150, w: 70, h: 32 },
    { x: 785, y: 478, w: 70, h: 32 },
  ],
  // 2: Diagonal bunkers
  [
    { x: 230, y: 170, w: 120, h: 34 },
    { x: 690, y: 456, w: 120, h: 34 },
    { x: 230, y: 456, w: 120, h: 34 },
    { x: 690, y: 170, w: 120, h: 34 },
    { x: 492, y: 265, w: 56, h: 130 },
  ],
  // 3: Open pillars (ricochet paradise!)
  [
    { x: 300, y: 170, w: 68, h: 68 },
    { x: 300, y: 422, w: 68, h: 68 },
    { x: 672, y: 170, w: 68, h: 68 },
    { x: 672, y: 422, w: 68, h: 68 },
    { x: 486, y: 296, w: 68, h: 68 },
  ],
];

const PU_DEFS = [
  { type: 'shield', emoji: '🛡️', color: '#2ed573' },
  { type: 'triple', emoji: '💥', color: '#ff9f43' },
  { type: 'speed', emoji: '⚡', color: '#ffd93d' },
];

// Controls state per player: { dx, dy }
const joyState = [
  { dx: 0, dy: 0, pointerId: null },
  { dx: 0, dy: 0, pointerId: null },
];

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Leave subtle side space for touch controls in 2P mode on wide tablets
  const sideMargin = w > 820 ? 156 : 16;
  const topMargin = 68;
  const botMargin = w > 820 ? 16 : 124;
  const availW = Math.max(240, w - sideMargin * 2);
  const availH = Math.max(200, h - topMargin - botMargin);
  const scale = Math.min(availW / ARENA_W, availH / ARENA_H);
  view = {
    scale,
    ox: (w - ARENA_W * scale) / 2,
    oy: topMargin + (availH - ARENA_H * scale) / 2,
  };
}
window.addEventListener('resize', resize);
resize();

function createTank(side) {
  return {
    side,
    x: side === 0 ? 105 : ARENA_W - 105,
    y: ARENA_H / 2,
    angle: side === 0 ? 0 : Math.PI,
    alive: true,
    cooldown: 0,
    shield: false,
    tripleTimer: 0,
    speedTimer: 0,
    color: side === 0 ? '#38bdf8' : '#ff5c8d',
    dark: side === 0 ? '#0369a1' : '#be123c',
    botWanderAngle: Math.PI,
    botTimer: 0,
  };
}

function loadRound() {
  const inner = MAPS[mapIndex % MAPS.length];
  walls = [
    { x: 0, y: 0, w: ARENA_W, h: WALL_T },
    { x: 0, y: ARENA_H - WALL_T, w: ARENA_W, h: WALL_T },
    { x: 0, y: 0, w: WALL_T, h: ARENA_H },
    { x: ARENA_W - WALL_T, y: 0, w: WALL_T, h: ARENA_H },
    ...inner,
  ];
  tanks = [createTank(0), createTank(1)];
  bullets = [];
  powerups = [];
  puTimer = 5;
  state = 'playing';
}

function startMatch() {
  scores = [0, 0];
  mapIndex = Math.floor(Math.random() * MAPS.length);
  updateScoreUI();
  particles = [];
  document.body.classList.toggle('mode-2p', gameMode === '2p');
  document.body.classList.toggle('mode-bot', gameMode === 'bot');
  resize();
  loadRound();
  menuOverlay.classList.add('hidden');
  winOverlay.classList.add('hidden');
  controlsEl.classList.remove('hidden');
  sound.playWhistle();
}

function updateScoreUI() {
  scoreP1El.textContent = scores[0];
  scoreP2El.textContent = scores[1];
}

function spawnParticles(x, y, color, count = 14, speed = 220) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.3 + Math.random() * 0.8);
    particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: 3 + Math.random() * 5,
      color,
      life: 0.3 + Math.random() * 0.45,
      maxLife: 0.75,
    });
  }
}

function circleRectResolve(cx, cy, r, rect) {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= r * r) return null;
  const dist = Math.sqrt(distSq);
  if (dist > 0.001) {
    const overlap = r - dist;
    return { nx: dx / dist, ny: dy / dist, overlap };
  }
  // Inside rect center fallback
  const left = cx - rect.x;
  const right = rect.x + rect.w - cx;
  const top = cy - rect.y;
  const bot = rect.y + rect.h - cy;
  const m = Math.min(left, right, top, bot);
  if (m === left) return { nx: -1, ny: 0, overlap: left + r };
  if (m === right) return { nx: 1, ny: 0, overlap: right + r };
  if (m === top) return { nx: 0, ny: -1, overlap: top + r };
  return { nx: 0, ny: 1, overlap: bot + r };
}

function fireTank(tank) {
  if (!tank.alive || state !== 'playing' || tank.cooldown > 0) return;
  const ownBullets = bullets.filter((b) => b.owner === tank.side).length;
  if (ownBullets >= (tank.tripleTimer > 0 ? 6 : 3)) return;

  tank.cooldown = 0.42;
  sound.playShoot();

  const angles = tank.tripleTimer > 0
    ? [tank.angle - 0.18, tank.angle, tank.angle + 0.18]
    : [tank.angle];

  for (const ang of angles) {
    const bx = tank.x + Math.cos(ang) * (TANK_R + 12);
    const by = tank.y + Math.sin(ang) * (TANK_R + 12);
    bullets.push({
      x: bx,
      y: by,
      vx: Math.cos(ang) * 440,
      vy: Math.sin(ang) * 440,
      r: 7,
      owner: tank.side,
      color: tank.side === 0 ? '#7dd3fc' : '#fda4af',
      bounces: 4,
      age: 0,
    });
  }
  spawnParticles(tank.x + Math.cos(tank.angle) * (TANK_R + 8), tank.y + Math.sin(tank.angle) * (TANK_R + 8), '#ffd93d', 6, 130);
}

function hasLineOfSight(x1, y1, x2, y2) {
  const steps = 22;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    for (const w of walls) {
      if (px >= w.x && px <= w.x + w.w && py >= w.y && py <= w.y + w.h) {
        return false;
      }
    }
  }
  return true;
}

function updateBot(bot, dt) {
  const target = tanks[0];
  if (!bot.alive || !target.alive) return;

  const cfg = {
    easy: { speed: 0.68, shootProb: 0.025, aimJitter: 0.25 },
    normal: { speed: 0.85, shootProb: 0.055, aimJitter: 0.12 },
    hard: { speed: 1.0, shootProb: 0.11, aimJitter: 0.04 },
  }[botDiff];

  bot.botTimer -= dt;
  const dx = target.x - bot.x;
  const dy = target.y - bot.y;
  const dist = Math.hypot(dx, dy);
  const los = hasLineOfSight(bot.x, bot.y, target.x, target.y);

  if (los) {
    const desired = Math.atan2(dy, dx) + (Math.random() - 0.5) * cfg.aimJitter;
    let diff = desired - bot.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    bot.angle += Math.max(-4.2 * dt, Math.min(4.2 * dt, diff));

    // Strafe or close in slightly
    const moveAng = dist > 260 ? desired : desired + Math.PI * 0.45;
    joyState[1].dx = Math.cos(moveAng) * cfg.speed;
    joyState[1].dy = Math.sin(moveAng) * cfg.speed;

    if (Math.abs(diff) < 0.28 && Math.random() < cfg.shootProb) {
      fireTank(bot);
    }
  } else {
    // Steer toward center or powerup while navigating around walls
    if (bot.botTimer <= 0) {
      bot.botTimer = 0.6 + Math.random() * 0.7;
      const goalX = powerups[0] ? powerups[0].x : target.x;
      const goalY = powerups[0] ? powerups[0].y : target.y;
      bot.botWanderAngle = Math.atan2(goalY - bot.y, goalX - bot.x) + (Math.random() - 0.5) * 1.1;
    }
    // Check ahead for wall collision and deflect
    const aheadX = bot.x + Math.cos(bot.botWanderAngle) * 52;
    const aheadY = bot.y + Math.sin(bot.botWanderAngle) * 52;
    for (const w of walls) {
      if (circleRectResolve(aheadX, aheadY, TANK_R + 4, w)) {
        bot.botWanderAngle += Math.PI * 0.62;
        break;
      }
    }
    joyState[1].dx = Math.cos(bot.botWanderAngle) * cfg.speed;
    joyState[1].dy = Math.sin(bot.botWanderAngle) * cfg.speed;
  }
}

function spawnPowerup() {
  if (powerups.length >= 2) return;
  for (let tries = 0; tries < 20; tries++) {
    const x = 140 + Math.random() * (ARENA_W - 280);
    const y = 90 + Math.random() * (ARENA_H - 180);
    let blocked = false;
    for (const w of walls) {
      if (circleRectResolve(x, y, 30, w)) { blocked = true; break; }
    }
    if (!blocked) {
      const def = PU_DEFS[Math.floor(Math.random() * PU_DEFS.length)];
      powerups.push({ ...def, x, y, r: 22, phase: Math.random() * Math.PI * 2 });
      return;
    }
  }
}

function update(dt) {
  if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 32);

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.93;
    p.vy *= 0.93;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  if (state === 'roundover') {
    roundTimer -= dt;
    if (roundTimer <= 0) {
      if (scores[0] >= WIN_SCORE || scores[1] >= WIN_SCORE) {
        finishMatch();
      } else {
        mapIndex += 1;
        loadRound();
      }
    }
    return;
  }

  if (state !== 'playing') return;

  // Powerups
  puTimer -= dt;
  if (puTimer <= 0) {
    spawnPowerup();
    puTimer = 7.5;
  }

  if (gameMode === 'bot') {
    updateBot(tanks[1], dt);
  }

  // Update tanks
  for (const t of tanks) {
    if (!t.alive) continue;
    if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);
    if (t.tripleTimer > 0) t.tripleTimer = Math.max(0, t.tripleTimer - dt);
    if (t.speedTimer > 0) t.speedTimer = Math.max(0, t.speedTimer - dt);

    const js = joyState[t.side];
    const mag = Math.hypot(js.dx, js.dy);
    if (mag > 0.12) {
      const desired = Math.atan2(js.dy, js.dx);
      let diff = desired - t.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      t.angle += Math.max(-7.5 * dt, Math.min(7.5 * dt, diff));

      const spd = (t.speedTimer > 0 ? 275 : 195) * Math.min(1, mag);
      t.x += Math.cos(desired) * spd * dt;
      t.y += Math.sin(desired) * spd * dt;
    }

    // Resolve tank vs walls
    for (const w of walls) {
      const hit = circleRectResolve(t.x, t.y, TANK_R, w);
      if (hit) {
        t.x += hit.nx * hit.overlap;
        t.y += hit.ny * hit.overlap;
      }
    }

    // Pick up powerups
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      if (Math.hypot(t.x - p.x, t.y - p.y) < TANK_R + p.r) {
        sound.playPowerup();
        spawnParticles(p.x, p.y, p.color, 18, 220);
        if (p.type === 'shield') t.shield = true;
        if (p.type === 'triple') t.tripleTimer = 8;
        if (p.type === 'speed') t.speedTimer = 7;
        powerups.splice(i, 1);
      }
    }
  }

  // Tank-vs-tank separation
  if (tanks[0].alive && tanks[1].alive) {
    const dx = tanks[1].x - tanks[0].x;
    const dy = tanks[1].y - tanks[0].y;
    const dist = Math.hypot(dx, dy);
    const minD = TANK_R * 2;
    if (dist < minD && dist > 0.001) {
      const ov = (minD - dist) * 0.5;
      tanks[0].x -= (dx / dist) * ov;
      tanks[0].y -= (dy / dist) * ov;
      tanks[1].x += (dx / dist) * ov;
      tanks[1].y += (dy / dist) * ov;
    }
  }

  // Update bullets with ricochet
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.age += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    let bounced = false;
    for (const w of walls) {
      const hit = circleRectResolve(b.x, b.y, b.r, w);
      if (hit) {
        b.x += hit.nx * (hit.overlap + 0.5);
        b.y += hit.ny * (hit.overlap + 0.5);
        const dot = b.vx * hit.nx + b.vy * hit.ny;
        if (dot < 0) {
          b.vx -= 2 * dot * hit.nx;
          b.vy -= 2 * dot * hit.ny;
          bounced = true;
        }
      }
    }

    if (bounced) {
      b.bounces -= 1;
      sound.playWallBounce(0.65);
      spawnParticles(b.x, b.y, '#ffd93d', 5, 130);
      if (b.bounces < 0) {
        bullets.splice(i, 1);
        continue;
      }
    }

    // Check hit on tanks
    for (const t of tanks) {
      if (!t.alive) continue;
      // Don't self-hit immediately at barrel exit
      if (b.owner === t.side && b.age < 0.32) continue;
      if (Math.hypot(b.x - t.x, b.y - t.y) < TANK_R + b.r - 2) {
        bullets.splice(i, 1);
        if (t.shield) {
          t.shield = false;
          sound.playWallBounce(1.1);
          spawnParticles(t.x, t.y, '#2ed573', 20, 240);
        } else {
          destroyTank(t);
        }
        break;
      }
    }
  }
}

function destroyTank(victim) {
  victim.alive = false;
  sound.playExplosion();
  screenShake = 18;
  spawnParticles(victim.x, victim.y, victim.color, 34, 340);
  spawnParticles(victim.x, victim.y, '#ffd93d', 24, 280);

  const winnerSide = victim.side === 0 ? 1 : 0;
  scores[winnerSide] += 1;
  updateScoreUI();

  const winnerName = winnerSide === 0 ? 'NIEBIESKI' : (gameMode === 'bot' ? 'BOT' : 'CZERWONY');
  roundBanner = {
    text: `💥 PUNKT DLA: ${winnerName}!`,
    color: winnerSide === 0 ? '#38bdf8' : '#ff5c8d',
  };
  roundTimer = 1.4;
  state = 'roundover';
}

function finishMatch() {
  state = 'win';
  controlsEl.classList.add('hidden');
  sound.playWinFanfare();
  const p1Won = scores[0] > scores[1];
  winnerBadge.className = 'winner-banner ' + (p1Won ? 'winner-p1' : 'winner-p2');
  winnerBadge.textContent = p1Won
    ? '🏆 Wygrywa Niebieski!'
    : (gameMode === 'bot' ? '🤖 Wygrywa Bot!' : '🏆 Wygrywa Czerwony!');
  winScoreText.textContent = `${scores[0]} : ${scores[1]}`;
  winOverlay.classList.remove('hidden');
}

function draw() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  ctx.fillStyle = '#070b1a';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  const sx = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
  const sy = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
  ctx.translate(view.ox + sx, view.oy + sy);
  ctx.scale(view.scale, view.scale);

  // Arena floor with subtle grid
  ctx.fillStyle = '#131a33';
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1.5;
  for (let gx = 40; gx < ARENA_W; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, ARENA_H);
    ctx.stroke();
  }
  for (let gy = 40; gy < ARENA_H; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(ARENA_W, gy);
    ctx.stroke();
  }

  // Walls
  for (const wall of walls) {
    ctx.fillStyle = '#263259';
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
    ctx.strokeStyle = '#475a94';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(wall.x + 1, wall.y + 1, wall.w - 2, wall.h - 2);
  }

  // Powerups
  const nowSec = performance.now() / 1000;
  for (const p of powerups) {
    const pulse = 1 + Math.sin(nowSec * 5 + p.phase) * 0.1;
    ctx.fillStyle = p.color + '33';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 1.4 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#141a35';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '22px system-ui, Apple Color Emoji, Segoe UI Emoji, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.emoji, p.x, p.y + 1);
  }

  // Bullets
  for (const b of bullets) {
    ctx.fillStyle = b.color + '55';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tanks
  for (const t of tanks) {
    if (!t.alive) continue;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.angle);

    // Tracks
    ctx.fillStyle = '#0c1020';
    ctx.fillRect(-22, -23, 44, 10);
    ctx.fillRect(-22, 13, 44, 10);

    // Hull
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.roundRect(-20, -16, 40, 32, 8);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Barrel
    ctx.fillStyle = t.dark;
    ctx.fillRect(6, -5, 24, 10);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, -5, 24, 10);

    // Turret cap
    ctx.fillStyle = t.dark;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Active shield bubble
    if (t.shield) {
      ctx.strokeStyle = '#2ed573';
      ctx.fillStyle = 'rgba(46, 213, 115, 0.16)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(t.x, t.y, TANK_R + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Particles
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Round over banner
  if (state === 'roundover') {
    ctx.font = '900 42px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(8, 12, 28, 0.9)';
    ctx.strokeText(roundBanner.text, ARENA_W / 2, ARENA_H / 2);
    ctx.fillStyle = roundBanner.color;
    ctx.fillText(roundBanner.text, ARENA_W / 2, ARENA_H / 2);
  }

  ctx.restore();
}

// =========================================================================
// INDEPENDENT 4-FINGER MULTI-TOUCH CONTROLS
// =========================================================================
window.addEventListener('contextmenu', (e) => e.preventDefault());

function bindPad(padId, knobId, side) {
  const pad = document.getElementById(padId);
  const knob = document.getElementById(knobId);
  const maxR = 38;

  function updateFromEvent(e) {
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const ang = Math.atan2(dy, dx);
    const kx = dist > 1 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 1 ? Math.sin(ang) * clamped : 0;
    knob.style.transform = `translate(${kx}px, ${ky}px)`;
    joyState[side].dx = kx / maxR;
    joyState[side].dy = ky / maxR;
  }

  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    joyState[side].pointerId = e.pointerId;
    pad.setPointerCapture?.(e.pointerId);
    updateFromEvent(e);
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyState[side].pointerId) return;
    updateFromEvent(e);
  });
  const end = (e) => {
    if (e.pointerId !== joyState[side].pointerId) return;
    joyState[side].pointerId = null;
    joyState[side].dx = 0;
    joyState[side].dy = 0;
    knob.style.transform = 'translate(0px, 0px)';
  };
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);
}

function bindFire(btnId, side) {
  const btn = document.getElementById(btnId);
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    btn.classList.add('active');
    fireTank(tanks[side]);
  });
  const end = () => btn.classList.remove('active');
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
}

bindPad('pad-p1', 'knob-p1', 0);
bindPad('pad-p2', 'knob-p2', 1);
bindFire('fire-p1', 0);
bindFire('fire-p2', 1);

// Optional keyboard for quick PC testing
const keys = new Set();
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space') fireTank(tanks[0]);
  if (e.code === 'Enter') fireTank(tanks[1]);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

function pollKeyboard() {
  if (joyState[0].pointerId === null) {
    let x = 0, y = 0;
    if (keys.has('KeyA')) x -= 1;
    if (keys.has('KeyD')) x += 1;
    if (keys.has('KeyW')) y -= 1;
    if (keys.has('KeyS')) y += 1;
    joyState[0].dx = x;
    joyState[0].dy = y;
  }
  if (gameMode === '2p' && joyState[1].pointerId === null) {
    let x = 0, y = 0;
    if (keys.has('ArrowLeft')) x -= 1;
    if (keys.has('ArrowRight')) x += 1;
    if (keys.has('ArrowUp')) y -= 1;
    if (keys.has('ArrowDown')) y += 1;
    joyState[1].dx = x;
    joyState[1].dy = y;
  }
}

// UI hooks
btnSound.textContent = sound.muted ? '🔇' : '🔊';
btnSound.addEventListener('click', () => {
  btnSound.textContent = sound.toggleMute() ? '🔇' : '🔊';
});
btnFullscreen.addEventListener('click', () => {
  sound.playTap();
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
});
btnRestart.addEventListener('click', () => {
  sound.playTap();
  state = 'menu';
  controlsEl.classList.add('hidden');
  winOverlay.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
});

document.querySelectorAll('#mode-pills .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playTap();
    gameMode = btn.dataset.mode;
    document.querySelectorAll('#mode-pills .pill').forEach((b) => b.classList.toggle('selected', b === btn));
    botDiffGroup.classList.toggle('hidden', gameMode !== 'bot');
  });
});

document.querySelectorAll('#diff-pills .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playTap();
    botDiff = btn.dataset.diff;
    document.querySelectorAll('#diff-pills .pill').forEach((b) => b.classList.toggle('selected', b === btn));
  });
});

btnStart.addEventListener('click', () => { sound.playTap(); startMatch(); });
btnRematch.addEventListener('click', () => { sound.playTap(); startMatch(); });
btnBackMenu.addEventListener('click', () => {
  sound.playTap();
  winOverlay.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
  state = 'menu';
});

// Background demo arena
loadRound();
state = 'menu';

let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.04, (ts - lastTs) / 1000);
  lastTs = ts;
  if (state === 'playing') pollKeyboard();
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
