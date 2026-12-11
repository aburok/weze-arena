// 🚜 Mini-czołgi v2 — Upgraded 3D-feel Arcade Tank Battle!
// Features: 3 Battlefield Themes, Destructible Wooden Crates, Laser Ricochet Sight,
// Animated Rolling Treads & Track Marks, Barrel Recoil, 3 HP Hearts, 5 Power-ups, Smart Bot AI
import { sound } from './audio.js';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const controlsEl = document.getElementById('controls');
const scoreP1El = document.getElementById('score-p1');
const scoreP2El = document.getElementById('score-p2');
const hpP1El = document.getElementById('hp-p1');
const hpP2El = document.getElementById('hp-p2');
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

const WIN_ROUNDS = 3;
const MAX_HP = 3;
const ARENA_W = 1080;
const ARENA_H = 680;
const WALL_T = 26;
const TANK_R = 25;
const CRATE_SIZE = 46;

let gameMode = '2p';
let botDiff = 'easy';
let themeChoice = 'auto'; // 'auto' | 'desert' | 'forest' | 'snow'
let state = 'menu'; // 'menu' | 'playing' | 'roundover' | 'win'

let scores = [0, 0];
let mapIndex = 0;
let currentThemeKey = 'desert';
let roundTimer = 0;
let roundBanner = { text: '', sub: '', color: '#ffd93d' };
let screenShake = 0;

let walls = [];
let crates = [];
let tanks = [];
let bullets = [];
let particles = [];
let shockwaves = [];
let popups = [];
let treadMarks = [];
let scorchMarks = [];
let decals = [];
let powerups = [];
let puTimer = 6;

let view = { ox: 0, oy: 0, scale: 1 };

const THEMES = {
  desert: {
    name: '🏜️ Pustynna Forteca',
    outerBg: '#1b140d',
    floorA: '#d9b578',
    floorB: '#cfa767',
    decalColor: 'rgba(138, 97, 45, 0.22)',
    wallTop: '#8c6d46',
    wallSide: '#594228',
    wallStroke: '#b59264',
    treadColor: 'rgba(92, 66, 36, 0.22)',
  },
  forest: {
    name: '🌲 Leśna Baza',
    outerBg: '#0c1a12',
    floorA: '#4c8c4a',
    floorB: '#447f42',
    decalColor: 'rgba(28, 72, 32, 0.24)',
    wallTop: '#5b677d',
    wallSide: '#363f52',
    wallStroke: '#8594ad',
    treadColor: 'rgba(38, 64, 30, 0.25)',
  },
  snow: {
    name: '❄️ Lodowa Arena',
    outerBg: '#0c1626',
    floorA: '#d8ebf7',
    floorB: '#c8e0f0',
    decalColor: 'rgba(110, 158, 198, 0.24)',
    wallTop: '#5d8ab0',
    wallSide: '#355778',
    wallStroke: '#9ec5e6',
    treadColor: 'rgba(84, 128, 166, 0.24)',
  },
};
const THEME_KEYS = ['desert', 'forest', 'snow'];

// 4 rich symmetric maps with walls + destructible wooden crates!
const MAPS = [
  {
    walls: [
      { x: 270, y: 120, w: 38, h: 175 },
      { x: 270, y: 385, w: 38, h: 175 },
      { x: 772, y: 120, w: 38, h: 175 },
      { x: 772, y: 385, w: 38, h: 175 },
      { x: 478, y: 235, w: 124, h: 36 },
      { x: 478, y: 409, w: 124, h: 36 },
    ],
    crates: [
      { x: 540, y: 340 },
      { x: 390, y: 185 }, { x: 690, y: 495 },
      { x: 390, y: 495 }, { x: 690, y: 185 },
      { x: 540, y: 125 }, { x: 540, y: 555 },
    ],
  },
  {
    walls: [
      { x: 518, y: 118, w: 44, h: 148 },
      { x: 518, y: 414, w: 44, h: 148 },
      { x: 305, y: 318, w: 145, h: 44 },
      { x: 630, y: 318, w: 145, h: 44 },
      { x: 195, y: 145, w: 78, h: 36 },
      { x: 807, y: 499, w: 78, h: 36 },
    ],
    crates: [
      { x: 540, y: 340 },
      { x: 234, y: 510 }, { x: 846, y: 170 },
      { x: 385, y: 195 }, { x: 695, y: 485 },
      { x: 385, y: 485 }, { x: 695, y: 195 },
    ],
  },
  {
    walls: [
      { x: 235, y: 168, w: 132, h: 38 },
      { x: 713, y: 474, w: 132, h: 38 },
      { x: 235, y: 474, w: 132, h: 38 },
      { x: 713, y: 168, w: 132, h: 38 },
      { x: 510, y: 268, w: 60, h: 144 },
    ],
    crates: [
      { x: 430, y: 340 }, { x: 650, y: 340 },
      { x: 540, y: 155 }, { x: 540, y: 525 },
      { x: 230, y: 340 }, { x: 850, y: 340 },
    ],
  },
  {
    walls: [
      { x: 305, y: 165, w: 74, h: 74 },
      { x: 305, y: 441, w: 74, h: 74 },
      { x: 701, y: 165, w: 74, h: 74 },
      { x: 701, y: 441, w: 74, h: 74 },
    ],
    crates: [
      { x: 540, y: 340 },
      { x: 540, y: 265 }, { x: 540, y: 415 },
      { x: 465, y: 340 }, { x: 615, y: 340 },
      { x: 342, y: 340 }, { x: 738, y: 340 },
    ],
  },
];

const PU_DEFS = [
  { type: 'shield', emoji: '🛡️', label: 'TARCZA!', color: '#2ed573' },
  { type: 'triple', emoji: '💥', label: 'POTRÓJNY STRZAŁ!', color: '#ff9f43' },
  { type: 'speed', emoji: '⚡', label: 'TURBO!', color: '#ffd93d' },
  { type: 'rocket', emoji: '🚀', label: 'RAKIETA!', color: '#ff4757' },
  { type: 'heal', emoji: '❤️', label: '+1 SERDUSZKO!', color: '#ff5c8d' },
];

const joyState = [
  { dx: 0, dy: 0, pointerId: null },
  { dx: 0, dy: 0, pointerId: null },
];
const fireHeld = [false, false];

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const sideMargin = w > 840 ? 158 : 14;
  const topMargin = 66;
  const botMargin = w > 840 ? 16 : 128;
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
    x: side === 0 ? 108 : ARENA_W - 108,
    y: ARENA_H / 2,
    vx: 0,
    vy: 0,
    angle: side === 0 ? 0 : Math.PI,
    turretAngle: side === 0 ? 0 : Math.PI,
    hp: MAX_HP,
    alive: true,
    cooldown: 0,
    recoil: 0,
    muzzleFlash: 0,
    hitFlash: 0,
    invulnTimer: 0,
    treadOffset: 0,
    treadDropAcc: 0,
    smokeAcc: 0,
    shield: false,
    tripleTimer: 0,
    speedTimer: 0,
    rocketAmmo: 0,
    // Palette
    hullLight: side === 0 ? '#38bdf8' : '#ff5c8d',
    hullMid: side === 0 ? '#0284c7' : '#e11d48',
    hullDark: side === 0 ? '#075985' : '#9f1239',
    accent: side === 0 ? '#bae6fd' : '#fbcfe8',
    // Bot AI state
    botWanderAngle: Math.PI,
    botTimer: 0,
  };
}

function generateDecals() {
  decals = [];
  for (let i = 0; i < 42; i++) {
    decals.push({
      x: WALL_T + 30 + Math.random() * (ARENA_W - WALL_T * 2 - 60),
      y: WALL_T + 30 + Math.random() * (ARENA_H - WALL_T * 2 - 60),
      r: 4 + Math.random() * 14,
      rot: Math.random() * Math.PI,
    });
  }
}

function loadRound() {
  currentThemeKey = themeChoice === 'auto'
    ? THEME_KEYS[mapIndex % THEME_KEYS.length]
    : themeChoice;

  const mapDef = MAPS[mapIndex % MAPS.length];
  walls = [
    { x: 0, y: 0, w: ARENA_W, h: WALL_T },
    { x: 0, y: ARENA_H - WALL_T, w: ARENA_W, h: WALL_T },
    { x: 0, y: 0, w: WALL_T, h: ARENA_H },
    { x: ARENA_W - WALL_T, y: 0, w: WALL_T, h: ARENA_H },
    ...mapDef.walls,
  ];
  crates = mapDef.crates.map((c) => ({
    x: c.x - CRATE_SIZE / 2,
    y: c.y - CRATE_SIZE / 2,
    w: CRATE_SIZE,
    h: CRATE_SIZE,
    hp: 2,
    hitFlash: 0,
  }));

  tanks = [createTank(0), createTank(1)];
  bullets = [];
  powerups = [];
  shockwaves = [];
  popups = [];
  treadMarks = [];
  scorchMarks = [];
  generateDecals();
  puTimer = 5.5;
  state = 'playing';
  updateHud();
}

function startMatch() {
  scores = [0, 0];
  mapIndex = Math.floor(Math.random() * MAPS.length);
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

function updateHud() {
  scoreP1El.textContent = scores[0];
  scoreP2El.textContent = scores[1];
  const hearts = (hp) => '❤️'.repeat(Math.max(0, hp)) + '🖤'.repeat(Math.max(0, MAX_HP - hp));
  hpP1El.textContent = tanks[0] ? hearts(tanks[0].hp) : '❤️❤️❤️';
  hpP2El.textContent = tanks[1] ? hearts(tanks[1].hp) : '❤️❤️❤️';
}

function spawnParticles(x, y, color, count = 14, speed = 240, sizeMin = 3, sizeMax = 7) {
  for (let i = 0; i < count; i++) {
    if (particles.length > 320) break;
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.28 + Math.random() * 0.85);
    particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: sizeMin + Math.random() * (sizeMax - sizeMin),
      color,
      life: 0.3 + Math.random() * 0.48,
      maxLife: 0.78,
    });
  }
}

function spawnShockwave(x, y, color, maxR = 72) {
  shockwaves.push({ x, y, r: 8, maxR, color, life: 0.32, maxLife: 0.32 });
}

function spawnPopup(x, y, text, color = '#ffd93d') {
  popups.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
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
    return { nx: dx / dist, ny: dy / dist, overlap: r - dist };
  }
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

function getAllObstacles() {
  return [...walls, ...crates];
}

function fireTank(tank) {
  if (!tank || !tank.alive || state !== 'playing' || tank.cooldown > 0) return;
  const maxActive = tank.tripleTimer > 0 ? 6 : 3;
  const ownBullets = bullets.filter((b) => b.owner === tank.side).length;
  if (ownBullets >= maxActive) return;

  const isRocket = tank.rocketAmmo > 0;
  if (isRocket) tank.rocketAmmo -= 1;

  tank.cooldown = tank.speedTimer > 0 ? 0.32 : 0.44;
  tank.recoil = 10;
  tank.muzzleFlash = 0.1;

  // Kickback impulse on tank
  tank.vx -= Math.cos(tank.angle) * (isRocket ? 140 : 65);
  tank.vy -= Math.sin(tank.angle) * (isRocket ? 140 : 65);

  sound.playShoot();

  const angles = (!isRocket && tank.tripleTimer > 0)
    ? [tank.angle - 0.19, tank.angle, tank.angle + 0.19]
    : [tank.angle];

  for (const ang of angles) {
    const bx = tank.x + Math.cos(ang) * (TANK_R + 16);
    const by = tank.y + Math.sin(ang) * (TANK_R + 16);
    const spd = isRocket ? 590 : 470;
    bullets.push({
      x: bx,
      y: by,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      r: isRocket ? 10 : 7.5,
      damage: isRocket ? 2 : 1,
      isRocket,
      owner: tank.side,
      color: isRocket ? '#ff4757' : (tank.side === 0 ? '#38bdf8' : '#ff5c8d'),
      bounces: isRocket ? 2 : 3,
      age: 0,
      trail: [],
    });
  }

  const tipX = tank.x + Math.cos(tank.angle) * (TANK_R + 14);
  const tipY = tank.y + Math.sin(tank.angle) * (TANK_R + 14);
  spawnParticles(tipX, tipY, '#ffd93d', 8, 170, 2.5, 5);
  spawnParticles(tipX, tipY, 'rgba(255,255,255,0.85)', 5, 110, 3, 6);
}

// Raycast for laser ricochet preview (1st bounce!)
function traceLaserSight(ox, oy, angle, maxLen = 280) {
  const pts = [{ x: ox, y: oy }];
  let x = ox;
  let y = oy;
  let dx = Math.cos(angle);
  let dy = Math.sin(angle);
  const obs = getAllObstacles();
  let remaining = maxLen;
  let bounced = false;
  const step = 6;

  while (remaining > 0) {
    const nx = x + dx * step;
    const ny = y + dy * step;
    let hit = null;
    for (const r of obs) {
      if (nx >= r.x && nx <= r.x + r.w && ny >= r.y && ny <= r.y + r.h) {
        hit = r;
        break;
      }
    }
    if (hit) {
      pts.push({ x, y });
      if (bounced) break;
      bounced = true;
      // Reflect off horizontal or vertical face
      const prevInX = x >= hit.x && x <= hit.x + hit.w;
      if (prevInX) dy = -dy;
      else dx = -dx;
      remaining = Math.min(remaining, 130);
    } else {
      x = nx;
      y = ny;
      remaining -= step;
    }
  }
  pts.push({ x, y });
  return pts;
}

function hasLineOfSight(x1, y1, x2, y2) {
  const obs = getAllObstacles();
  const steps = 22;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    for (const w of obs) {
      if (px >= w.x && px <= w.x + w.w && py >= w.y && py <= w.y + w.h) return false;
    }
  }
  return true;
}

function updateBot(bot, dt) {
  const target = tanks[0];
  if (!bot.alive || !target.alive) return;

  const cfg = {
    easy: { speed: 0.66, shootProb: 0.032, aimJitter: 0.24, dodge: false },
    normal: { speed: 0.84, shootProb: 0.06, aimJitter: 0.11, dodge: true },
    hard: { speed: 1.0, shootProb: 0.11, aimJitter: 0.03, dodge: true },
  }[botDiff];

  bot.botTimer -= dt;

  // 1. Dodge close incoming player bullets on Normal/Hard
  if (cfg.dodge) {
    for (const b of bullets) {
      if (b.owner === bot.side) continue;
      const dist = Math.hypot(b.x - bot.x, b.y - bot.y);
      if (dist < 175) {
        const towardDot = (bot.x - b.x) * b.vx + (bot.y - b.y) * b.vy;
        if (towardDot > 0) {
          const perpAng = Math.atan2(b.vy, b.vx) + Math.PI / 2;
          joyState[1].dx = Math.cos(perpAng) * cfg.speed;
          joyState[1].dy = Math.sin(perpAng) * cfg.speed;
          return;
        }
      }
    }
  }

  const dx = target.x - bot.x;
  const dy = target.y - bot.y;
  const dist = Math.hypot(dx, dy);
  const los = hasLineOfSight(bot.x, bot.y, target.x, target.y);

  if (los) {
    const desired = Math.atan2(dy, dx) + (Math.random() - 0.5) * cfg.aimJitter;
    let diff = desired - bot.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    bot.angle += Math.max(-5.2 * dt, Math.min(5.2 * dt, diff));

    const moveAng = dist > 280 ? desired : desired + Math.PI * 0.48;
    joyState[1].dx = Math.cos(moveAng) * cfg.speed;
    joyState[1].dy = Math.sin(moveAng) * cfg.speed;

    if (Math.abs(diff) < 0.26 && Math.random() < cfg.shootProb) {
      fireTank(bot);
    }
    return;
  }

  // Seek nearby powerup or navigate around obstacles toward player
  if (bot.botTimer <= 0) {
    bot.botTimer = 0.55 + Math.random() * 0.65;
    const goal = powerups[0] || target;
    bot.botWanderAngle = Math.atan2(goal.y - bot.y, goal.x - bot.x) + (Math.random() - 0.5) * 0.95;
  }

  const aheadX = bot.x + Math.cos(bot.botWanderAngle) * 56;
  const aheadY = bot.y + Math.sin(bot.botWanderAngle) * 56;
  for (const w of walls) {
    if (circleRectResolve(aheadX, aheadY, TANK_R + 5, w)) {
      bot.botWanderAngle += Math.PI * 0.58;
      break;
    }
  }
  // Blast wooden crates blocking path!
  for (const c of crates) {
    if (circleRectResolve(aheadX, aheadY, TANK_R + 18, c)) {
      const angToCrate = Math.atan2(c.y + c.h / 2 - bot.y, c.x + c.w / 2 - bot.x);
      let d = angToCrate - bot.angle;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      if (Math.abs(d) < 0.4) fireTank(bot);
      break;
    }
  }

  joyState[1].dx = Math.cos(bot.botWanderAngle) * cfg.speed;
  joyState[1].dy = Math.sin(bot.botWanderAngle) * cfg.speed;
}

function spawnPowerupAt(x, y) {
  if (powerups.length >= 3) return;
  const def = PU_DEFS[Math.floor(Math.random() * PU_DEFS.length)];
  powerups.push({ ...def, x, y, r: 22, phase: Math.random() * Math.PI * 2 });
}

function spawnRandomPowerup() {
  if (powerups.length >= 2) return;
  const obs = getAllObstacles();
  for (let tries = 0; tries < 20; tries++) {
    const x = 150 + Math.random() * (ARENA_W - 300);
    const y = 95 + Math.random() * (ARENA_H - 190);
    if (!obs.some((o) => circleRectResolve(x, y, 30, o))) {
      spawnPowerupAt(x, y);
      return;
    }
  }
}

function update(dt) {
  if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 34);

  // Particles, shockwaves, popups, tread marks fade
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.life -= dt;
    sw.r = sw.maxR * (1 - sw.life / sw.maxLife);
    if (sw.life <= 0) shockwaves.splice(i, 1);
  }
  for (let i = popups.length - 1; i >= 0; i--) {
    const pop = popups[i];
    pop.y -= 34 * dt;
    pop.life -= dt;
    if (pop.life <= 0) popups.splice(i, 1);
  }
  for (let i = treadMarks.length - 1; i >= 0; i--) {
    treadMarks[i].life -= dt;
    if (treadMarks[i].life <= 0) treadMarks.splice(i, 1);
  }
  for (const c of crates) {
    if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);
  }

  if (state === 'roundover') {
    roundTimer -= dt;
    if (roundTimer <= 0) {
      if (scores[0] >= WIN_ROUNDS || scores[1] >= WIN_ROUNDS) {
        finishMatch();
      } else {
        mapIndex += 1;
        loadRound();
      }
    }
    return;
  }

  if (state !== 'playing') return;

  // Periodic bonus drop
  puTimer -= dt;
  if (puTimer <= 0) {
    spawnRandomPowerup();
    puTimer = 8.5;
  }

  if (gameMode === 'bot') {
    updateBot(tanks[1], dt);
  }

  // Hold-to-fire support
  for (let side = 0; side < 2; side++) {
    if (fireHeld[side] && !(gameMode === 'bot' && side === 1)) {
      fireTank(tanks[side]);
    }
  }

  const obs = getAllObstacles();

  // Update tanks
  for (const t of tanks) {
    if (!t.alive) continue;
    if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);
    if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 42);
    if (t.muzzleFlash > 0) t.muzzleFlash = Math.max(0, t.muzzleFlash - dt);
    if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt);
    if (t.invulnTimer > 0) t.invulnTimer = Math.max(0, t.invulnTimer - dt);
    if (t.tripleTimer > 0) t.tripleTimer = Math.max(0, t.tripleTimer - dt);
    if (t.speedTimer > 0) t.speedTimer = Math.max(0, t.speedTimer - dt);

    // Low-HP damage smoke puffs
    if (t.hp === 1) {
      t.smokeAcc += dt;
      if (t.smokeAcc > 0.14) {
        t.smokeAcc = 0;
        spawnParticles(t.x, t.y, 'rgba(70, 75, 92, 0.7)', 1, 45, 5, 9);
      }
    }

    const js = joyState[t.side];
    const mag = Math.hypot(js.dx, js.dy);
    const prevX = t.x;
    const prevY = t.y;

    if (mag > 0.1) {
      const desired = Math.atan2(js.dy, js.dx);
      let diff = desired - t.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      t.angle += Math.max(-9.0 * dt, Math.min(9.0 * dt, diff));

      const spd = (t.speedTimer > 0 ? 290 : 210) * Math.min(1, mag);
      t.x += Math.cos(desired) * spd * dt;
      t.y += Math.sin(desired) * spd * dt;

      if (t.speedTimer > 0 && Math.random() < dt * 16) {
        spawnParticles(t.x - Math.cos(t.angle) * 20, t.y - Math.sin(t.angle) * 20, '#ffd93d', 1, 60, 2.5, 4.5);
      }
    }

    // Apply recoil/knockback velocity & decay
    t.x += t.vx * dt;
    t.y += t.vy * dt;
    const damp = Math.pow(0.84, dt * 60);
    t.vx *= damp;
    t.vy *= damp;

    // Resolve tank vs walls & crates (smooth corner sliding!)
    for (const o of obs) {
      const hit = circleRectResolve(t.x, t.y, TANK_R, o);
      if (hit) {
        t.x += hit.nx * hit.overlap;
        t.y += hit.ny * hit.overlap;
      }
    }

    // Animate treads & drop fading track marks
    const moved = Math.hypot(t.x - prevX, t.y - prevY);
    if (moved > 0.4) {
      t.treadOffset = (t.treadOffset + moved) % 10;
      t.treadDropAcc += moved;
      if (t.treadDropAcc >= 14) {
        t.treadDropAcc = 0;
        treadMarks.push({ x: t.x, y: t.y, angle: t.angle, life: 3.2, maxLife: 3.2 });
        if (treadMarks.length > 90) treadMarks.shift();
      }
    }

    // Pick up powerups
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      if (Math.hypot(t.x - p.x, t.y - p.y) < TANK_R + p.r) {
        sound.playPowerup();
        spawnParticles(p.x, p.y, p.color, 18, 220);
        spawnShockwave(p.x, p.y, p.color, 55);
        spawnPopup(t.x, t.y - 36, `${p.emoji} ${p.label}`, p.color);
        if (p.type === 'shield') t.shield = true;
        if (p.type === 'triple') t.tripleTimer = 9;
        if (p.type === 'speed') t.speedTimer = 8;
        if (p.type === 'rocket') t.rocketAmmo = Math.min(4, t.rocketAmmo + 2);
        if (p.type === 'heal') {
          t.hp = Math.min(MAX_HP, t.hp + 1);
          updateHud();
        }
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

  // Update bullets with ricochet + crate destruction + damage!
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.age += dt;
    b.trail.unshift({ x: b.x, y: b.y });
    if (b.trail.length > (b.isRocket ? 12 : 8)) b.trail.pop();

    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // 1. Check destructible crates first!
    let hitCrate = false;
    for (let ci = crates.length - 1; ci >= 0; ci--) {
      const c = crates[ci];
      const hit = circleRectResolve(b.x, b.y, b.r, c);
      if (hit) {
        hitCrate = true;
        c.hp -= b.damage;
        c.hitFlash = 0.14;
        const cx = c.x + c.w / 2;
        const cy = c.y + c.h / 2;
        spawnParticles(b.x, b.y, '#d99b52', 10, 210, 3, 6);
        sound.playHit(0.8);

        if (c.hp <= 0) {
          crates.splice(ci, 1);
          sound.playExplosion();
          spawnParticles(cx, cy, '#c68239', 18, 250, 4, 8);
          spawnParticles(cx, cy, '#ffd93d', 8, 170, 3, 5);
          spawnShockwave(cx, cy, '#f59e0b', 54);
          if (Math.random() < 0.58) {
            spawnPowerupAt(cx, cy);
          }
        }
        bullets.splice(i, 1);
        break;
      }
    }
    if (hitCrate) continue;

    // 2. Solid walls ricochet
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
      sound.playWallBounce(0.75);
      spawnParticles(b.x, b.y, '#ffd93d', 7, 160, 2, 4.5);
      if (b.bounces < 0) {
        spawnParticles(b.x, b.y, b.color, 8, 140);
        bullets.splice(i, 1);
        continue;
      }
    }

    // 3. Check hit on tanks
    for (const t of tanks) {
      if (!t.alive) continue;
      if (b.owner === t.side && b.age < 0.36) continue;
      if (Math.hypot(b.x - t.x, b.y - t.y) < TANK_R + b.r - 2) {
        bullets.splice(i, 1);
        applyBulletHit(t, b);
        break;
      }
    }
  }
}

function applyBulletHit(victim, bullet) {
  if (victim.invulnTimer > 0) return;

  if (victim.shield) {
    victim.shield = false;
    victim.invulnTimer = 0.4;
    sound.playWallBounce(1.2);
    spawnParticles(victim.x, victim.y, '#2ed573', 22, 260);
    spawnShockwave(victim.x, victim.y, '#2ed573', 68);
    spawnPopup(victim.x, victim.y - 34, '🛡️ ZABLOKOWANO!', '#2ed573');
    return;
  }

  victim.hp = Math.max(0, victim.hp - bullet.damage);
  victim.hitFlash = 0.22;
  victim.invulnTimer = 0.35;
  // Knockback
  const spd = Math.hypot(bullet.vx, bullet.vy) || 1;
  victim.vx += (bullet.vx / spd) * 240;
  victim.vy += (bullet.vy / spd) * 240;
  updateHud();

  if (victim.hp > 0) {
    sound.playExplosion();
    screenShake = 11;
    spawnParticles(victim.x, victim.y, '#ffd93d', 16, 250, 3, 6.5);
    spawnParticles(victim.x, victim.y, victim.hullLight, 10, 200);
    spawnShockwave(victim.x, victim.y, '#ff9f43', 58);
    spawnPopup(victim.x, victim.y - 36, `-${bullet.damage} ❤️`, '#ff4757');
  } else {
    destroyTank(victim);
  }
}

function destroyTank(victim) {
  victim.alive = false;
  sound.playExplosion();
  screenShake = 22;
  scorchMarks.push({ x: victim.x, y: victim.y, r: 44 });
  spawnShockwave(victim.x, victim.y, '#ffd93d', 110);
  spawnShockwave(victim.x, victim.y, victim.hullLight, 82);
  spawnParticles(victim.x, victim.y, victim.hullLight, 36, 360, 4, 9);
  spawnParticles(victim.x, victim.y, '#ffd93d', 28, 300, 3, 8);
  spawnParticles(victim.x, victim.y, '#ff5e57', 22, 260, 4, 8);

  const winnerSide = victim.side === 0 ? 1 : 0;
  scores[winnerSide] += 1;
  updateHud();

  const winnerName = winnerSide === 0 ? 'NIEBIESKI' : (gameMode === 'bot' ? 'BOT' : 'CZERWONY');
  roundBanner = {
    text: `💥 RUNDA DLA: ${winnerName}!`,
    sub: `${scores[0]} : ${scores[1]}`,
    color: winnerSide === 0 ? '#38bdf8' : '#ff5c8d',
  };
  roundTimer = 1.6;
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
  const theme = THEMES[currentThemeKey] || THEMES.desert;

  ctx.fillStyle = theme.outerBg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  const sx = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
  const sy = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
  ctx.translate(view.ox + sx, view.oy + sy);
  ctx.scale(view.scale, view.scale);

  // 1. Checkered battlefield ground tiles
  const tile = 68;
  for (let gx = 0; gx < ARENA_W; gx += tile) {
    for (let gy = 0; gy < ARENA_H; gy += tile) {
      const even = ((Math.floor(gx / tile) + Math.floor(gy / tile)) & 1) === 0;
      ctx.fillStyle = even ? theme.floorA : theme.floorB;
      ctx.fillRect(gx, gy, Math.min(tile, ARENA_W - gx), Math.min(tile, ARENA_H - gy));
    }
  }

  // Subtle ambient terrain decals (pebbles / grass / snow drifts)
  ctx.fillStyle = theme.decalColor;
  for (const d of decals) {
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.r, d.r * 0.62, d.rot, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Fading tank tread marks on ground
  for (const tm of treadMarks) {
    ctx.save();
    ctx.globalAlpha = (tm.life / tm.maxLife) * 0.75;
    ctx.translate(tm.x, tm.y);
    ctx.rotate(tm.angle);
    ctx.fillStyle = theme.treadColor;
    ctx.fillRect(-5, -22, 10, 7);
    ctx.fillRect(-5, 15, 10, 7);
    ctx.restore();
  }

  // Blast crater scorch marks
  for (const sc of scorchMarks) {
    const g = ctx.createRadialGradient(sc.x, sc.y, 4, sc.x, sc.y, sc.r);
    g.addColorStop(0, 'rgba(15, 15, 20, 0.72)');
    g.addColorStop(0.6, 'rgba(30, 26, 22, 0.35)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, sc.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Soft ground drop shadows for walls & crates
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  for (const wall of walls) {
    if (wall.x > 0 && wall.y > 0 && wall.x + wall.w < ARENA_W && wall.y + wall.h < ARENA_H) {
      ctx.fillRect(wall.x + 8, wall.y + 12, wall.w, wall.h);
    }
  }
  for (const c of crates) {
    ctx.fillRect(c.x + 6, c.y + 9, c.w, c.h);
  }

  // 4. 3D Extruded Walls (bevel + top cap + rivets)
  const bevel = 9;
  for (const wall of walls) {
    // Darker 3D south side
    ctx.fillStyle = theme.wallSide;
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
    // Raised top face
    const topH = Math.max(8, wall.h - bevel);
    ctx.fillStyle = theme.wallTop;
    ctx.fillRect(wall.x, wall.y, wall.w, topH);
    // Crisp top bevel highlight
    ctx.strokeStyle = theme.wallStroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(wall.x + 1, wall.y + 1, wall.w - 2, topH - 2);
  }

  // 5. Destructible Wooden Crates 📦
  for (const c of crates) {
    ctx.save();
    ctx.fillStyle = c.hitFlash > 0 ? '#fff5cc' : '#8a5220';
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.fillStyle = c.hitFlash > 0 ? '#ffffff' : '#c68239';
    ctx.fillRect(c.x + 2, c.y + 2, c.w - 4, c.h - 8);

    // Cross wooden planks
    ctx.strokeStyle = '#6e3f17';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 8);
    ctx.beginPath();
    ctx.moveTo(c.x + 5, c.y + 5);
    ctx.lineTo(c.x + c.w - 5, c.y + c.h - 9);
    ctx.moveTo(c.x + c.w - 5, c.y + 5);
    ctx.lineTo(c.x + 5, c.y + c.h - 9);
    ctx.stroke();

    // Crack line if damaged
    if (c.hp === 1) {
      ctx.strokeStyle = '#2b1506';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.x + 12, c.y + 6);
      ctx.lineTo(c.x + 24, c.y + 20);
      ctx.lineTo(c.x + 19, c.y + 34);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Power-ups
  const nowSec = performance.now() / 1000;
  for (const p of powerups) {
    const bob = Math.sin(nowSec * 4.5 + p.phase) * 3;
    const pulse = 1 + Math.sin(nowSec * 5 + p.phase) * 0.12;
    ctx.fillStyle = p.color + '38';
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, p.r * 1.48 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = '#141a35';
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '24px system-ui, Apple Color Emoji, Segoe UI Emoji, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.emoji, p.x, p.y + bob + 1);
  }

  // 7. Laser Ricochet Sight for human player(s)
  if (state === 'playing') {
    for (const t of tanks) {
      if (!t.alive) continue;
      if (gameMode === 'bot' && t.side === 1) continue;
      const ox = t.x + Math.cos(t.angle) * (TANK_R + 12);
      const oy = t.y + Math.sin(t.angle) * (TANK_R + 12);
      const pts = traceLaserSight(ox, oy, t.angle, 310);
      ctx.save();
      ctx.strokeStyle = t.side === 0 ? 'rgba(56, 189, 248, 0.45)' : 'rgba(255, 92, 141, 0.45)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
      ctx.stroke();
      ctx.setLineDash([]);
      // Little bounce dot
      if (pts.length >= 3) {
        ctx.fillStyle = '#ffd93d';
        ctx.beginPath();
        ctx.arc(pts[1].x, pts[1].y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // 8. Bullets + glowing comet trails
  for (const b of bullets) {
    for (let k = b.trail.length - 1; k >= 0; k--) {
      const tp = b.trail[k];
      const frac = 1 - k / b.trail.length;
      ctx.globalAlpha = frac * 0.45;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, b.r * (0.4 + frac * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = b.color + '66';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = b.isRocket ? '#ffd93d' : '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // 9. Detailed Arcade Tanks!
  for (const t of tanks) {
    if (!t.alive) continue;
    drawTank(t, nowSec);
  }

  // 10. Shockwaves & Particles
  for (const sw of shockwaves) {
    ctx.save();
    ctx.globalAlpha = sw.life / sw.maxLife;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 11. Floating popups
  for (const pop of popups) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, pop.life / pop.maxLife * 1.4);
    ctx.font = '900 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(8, 12, 28, 0.9)';
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }

  // 12. Round-over banner
  if (state === 'roundover') {
    ctx.save();
    ctx.font = '900 46px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(8, 12, 28, 0.92)';
    ctx.strokeText(roundBanner.text, ARENA_W / 2, ARENA_H / 2 - 16);
    ctx.fillStyle = roundBanner.color;
    ctx.fillText(roundBanner.text, ARENA_W / 2, ARENA_H / 2 - 16);

    ctx.font = '900 32px system-ui, -apple-system, sans-serif';
    ctx.strokeText(roundBanner.sub, ARENA_W / 2, ARENA_H / 2 + 34);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(roundBanner.sub, ARENA_W / 2, ARENA_H / 2 + 34);
    ctx.restore();
  }

  ctx.restore();
}

function drawTank(t, nowSec) {
  ctx.save();
  ctx.translate(t.x, t.y);

  // Ground drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(4, 7, 29, 25, t.angle, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(t.angle);

  // Rolling rubber/steel treads (left & right)
  for (const ty of [-25, 14]) {
    ctx.fillStyle = '#1e2433';
    ctx.beginPath();
    ctx.roundRect(-25, ty, 50, 11, 4);
    ctx.fill();
    ctx.strokeStyle = '#0c0f18';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Animated tread links
    ctx.fillStyle = '#475569';
    for (let lx = -22 + (t.treadOffset % 10); lx < 22; lx += 10) {
      ctx.fillRect(lx, ty + 1.5, 4, 8);
    }
  }

  // Armored beveled hull
  const flash = t.hitFlash > 0;
  ctx.fillStyle = flash ? '#ffffff' : t.hullDark;
  ctx.beginPath();
  ctx.roundRect(-23, -18, 46, 36, 9);
  ctx.fill();

  ctx.fillStyle = flash ? '#ffffff' : t.hullMid;
  ctx.beginPath();
  ctx.roundRect(-21, -16, 42, 30, 8);
  ctx.fill();

  // Top armor plate highlight
  ctx.fillStyle = flash ? '#ffffff' : t.hullLight;
  ctx.beginPath();
  ctx.roundRect(-16, -12, 32, 22, 6);
  ctx.fill();

  // Rear engine vent grill
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-19, -8, 6, 16);
  ctx.fillStyle = '#475569';
  ctx.fillRect(-18, -6, 4, 3);
  ctx.fillRect(-18, -1, 4, 3);
  ctx.fillRect(-18, 4, 4, 3);

  // Cannon barrel (with recoil kick!)
  const rx = -t.recoil;
  const barrelLen = t.rocketAmmo > 0 ? 30 : 27;
  const barrelH = t.rocketAmmo > 0 ? 13 : 10;

  // Barrel shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(6 + rx, -barrelH / 2 + 3, barrelLen, barrelH);

  // Barrel body
  ctx.fillStyle = t.rocketAmmo > 0 ? '#ef4444' : t.hullDark;
  ctx.beginPath();
  ctx.roundRect(6 + rx, -barrelH / 2, barrelLen, barrelH, 3);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Muzzle tip ring
  ctx.fillStyle = t.tripleTimer > 0 ? '#ffd93d' : '#1e293b';
  ctx.fillRect(6 + rx + barrelLen - 5, -barrelH / 2 - 2, 7, barrelH + 4);

  // Bright muzzle flash starburst!
  if (t.muzzleFlash > 0) {
    ctx.fillStyle = '#fff59d';
    ctx.beginPath();
    ctx.arc(6 + rx + barrelLen + 8, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9f43';
    ctx.beginPath();
    ctx.arc(6 + rx + barrelLen + 5, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Round cupola turret with specular shine
  ctx.fillStyle = flash ? '#ffffff' : t.hullDark;
  ctx.beginPath();
  ctx.arc(rx * 0.35, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = flash ? '#ffffff' : t.hullLight;
  ctx.beginPath();
  ctx.arc(rx * 0.35 - 2, -2, 8.5, 0, Math.PI * 2);
  ctx.fill();

  // Cute hatch dot
  ctx.fillStyle = t.accent;
  ctx.beginPath();
  ctx.arc(rx * 0.35 - 4, -4, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Active shield bubble
  if (t.shield) {
    const pulse = 1 + Math.sin(nowSec * 8) * 0.06;
    ctx.save();
    ctx.strokeStyle = '#2ed573';
    ctx.fillStyle = 'rgba(46, 213, 115, 0.18)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(t.x, t.y, (TANK_R + 12) * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Floating mini HP bar + powerup icons above tank
  const barW = 44;
  const barH = 7;
  const bx = t.x - barW / 2;
  const by = t.y - TANK_R - 18;
  ctx.fillStyle = 'rgba(10, 14, 28, 0.78)';
  ctx.beginPath();
  ctx.roundRect(bx - 2, by - 2, barW + 4, barH + 4, 4);
  ctx.fill();

  const segW = (barW - 4) / MAX_HP;
  for (let i = 0; i < MAX_HP; i++) {
    ctx.fillStyle = i < t.hp ? (t.hp === 1 ? '#ff4757' : '#2ed573') : 'rgba(255,255,255,0.16)';
    ctx.fillRect(bx + i * (segW + 2), by, segW, barH);
  }

  // Powerup badges next to HP bar
  let badgeText = '';
  if (t.rocketAmmo > 0) badgeText += '🚀';
  if (t.tripleTimer > 0) badgeText += '💥';
  if (t.speedTimer > 0) badgeText += '⚡';
  if (badgeText) {
    ctx.font = '15px system-ui, Apple Color Emoji, Segoe UI Emoji, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, t.x, by - 10);
  }
}

// =========================================================================
// INDEPENDENT 4-FINGER MULTI-TOUCH CONTROLS (With Hold-to-Fire!)
// =========================================================================
window.addEventListener('contextmenu', (e) => e.preventDefault());

function bindPad(padId, knobId, side) {
  const pad = document.getElementById(padId);
  const knob = document.getElementById(knobId);
  const maxR = 42;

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
  let ptrId = null;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ptrId = e.pointerId;
    btn.setPointerCapture?.(e.pointerId);
    btn.classList.add('active');
    fireHeld[side] = true;
    fireTank(tanks[side]);
  });
  const end = (e) => {
    if (ptrId !== null && e.pointerId !== ptrId) return;
    ptrId = null;
    btn.classList.remove('active');
    fireHeld[side] = false;
  };
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
}

bindPad('pad-p1', 'knob-p1', 0);
bindPad('pad-p2', 'knob-p2', 1);
bindFire('fire-p1', 0);
bindFire('fire-p2', 1);

// Keyboard fallback for desktop preview
const keys = new Set();
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space') fireHeld[0] = true;
  if (e.code === 'Enter') fireHeld[1] = true;
});
window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'Space') fireHeld[0] = false;
  if (e.code === 'Enter') fireHeld[1] = false;
});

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
  fireHeld[0] = false;
  fireHeld[1] = false;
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

document.querySelectorAll('#theme-pills .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playTap();
    themeChoice = btn.dataset.theme;
    document.querySelectorAll('#theme-pills .pill').forEach((b) => b.classList.toggle('selected', b === btn));
    if (themeChoice !== 'auto') currentThemeKey = themeChoice;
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
