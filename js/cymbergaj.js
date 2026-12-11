// 🏒 Cymbergaj (Air Hockey) — 2-Player Multi-Touch & Bot AI
import { sound } from './audio.js';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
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

const WIN_GOALS = 7;

let gameMode = '2p'; // '2p' | 'bot'
let botDiff = 'easy'; // 'easy' | 'normal' | 'hard'
let bonusesEnabled = true;
let state = 'menu'; // 'menu' | 'playing' | 'goal' | 'win'

// Normalized logical table coordinates: 1200 x 720 (rendered rotated if portrait!)
const TABLE_W = 1200;
const TABLE_H = 720;
const GOAL_H = 236;
const GOAL_TOP = (TABLE_H - GOAL_H) / 2;
const GOAL_BOT = GOAL_TOP + GOAL_H;
const WALL_PAD = 24;
const BASE_MALLET_R = 46;
const PUCK_R = 27;

let scores = [0, 0];
let goalFreezeTimer = 0;
let goalBannerText = '';
let goalBannerColor = '#38bdf8';
let screenShake = 0;

let mallets = [];
let pucks = [];
let particles = [];
let bonusOrb = null;
let bonusSpawnTimer = 6;
let bonusBanner = { text: '', color: '#ffd93d', life: 0 };

// Active touch pointers mapped to player index (0 = left/blue, 1 = right/red)
const activePointers = new Map();

// View transform (maps screen <-> logical table)
let view = { ox: 0, oy: 0, scale: 1, portrait: false };

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const portrait = h > w * 1.08;
  const padX = 16;
  const padTop = portrait ? 68 : 66;
  const padBot = 16;
  const availW = w - padX * 2;
  const availH = h - padTop - padBot;

  if (!portrait) {
    const scale = Math.min(availW / TABLE_W, availH / TABLE_H);
    view = {
      portrait: false,
      scale,
      ox: (w - TABLE_W * scale) / 2,
      oy: padTop + (availH - TABLE_H * scale) / 2,
    };
  } else {
    // Rotate 90 deg so P1 is bottom, P2 is top
    const scale = Math.min(availW / TABLE_H, availH / TABLE_W);
    view = {
      portrait: true,
      scale,
      ox: (w - TABLE_H * scale) / 2,
      oy: padTop + (availH - TABLE_W * scale) / 2,
    };
  }
}
window.addEventListener('resize', resize);
resize();

function screenToTable(sx, sy) {
  if (!view.portrait) {
    return {
      x: (sx - view.ox) / view.scale,
      y: (sy - view.oy) / view.scale,
    };
  }
  // Portrait: table x maps from bottom -> top (P1 at bottom, P2 at top)
  const localX = (sx - view.ox) / view.scale;
  const localY = (sy - view.oy) / view.scale;
  return {
    x: TABLE_W - localY,
    y: localX,
  };
}

function createMallet(side) {
  return {
    side, // 0 = left blue, 1 = right red
    x: side === 0 ? 170 : TABLE_W - 170,
    y: TABLE_H / 2,
    tx: side === 0 ? 170 : TABLE_W - 170,
    ty: TABLE_H / 2,
    vx: 0,
    vy: 0,
    r: BASE_MALLET_R,
    bigTimer: 0,
    color: side === 0 ? '#38bdf8' : '#ff5c8d',
    glow: side === 0 ? 'rgba(56, 189, 248, 0.42)' : 'rgba(255, 92, 141, 0.42)',
  };
}

function createPuck(x, y, vx = 0, vy = 0, color = '#ffd93d') {
  return {
    x,
    y,
    vx,
    vy,
    r: PUCK_R,
    color,
    lastHitBy: -1,
    trail: [],
  };
}

function resetPositions(serveToSide = -1) {
  mallets = [createMallet(0), createMallet(1)];
  activePointers.clear();
  let px = TABLE_W / 2;
  if (serveToSide === 0) px = TABLE_W * 0.36;
  if (serveToSide === 1) px = TABLE_W * 0.64;
  pucks = [createPuck(px, TABLE_H / 2, 0, 0, '#ffd93d')];
  bonusOrb = null;
  bonusSpawnTimer = 5.5;
}

function startMatch() {
  scores = [0, 0];
  updateScoreUI();
  particles = [];
  bonusBanner.life = 0;
  resetPositions(-1);
  state = 'playing';
  menuOverlay.classList.add('hidden');
  winOverlay.classList.add('hidden');
  sound.playWhistle();
}

function updateScoreUI() {
  scoreP1El.textContent = scores[0];
  scoreP2El.textContent = scores[1];
}

function spawnParticles(x, y, color, count = 14, speed = 260) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.3 + Math.random() * 0.8);
    particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: 3 + Math.random() * 4.5,
      color,
      life: 0.35 + Math.random() * 0.4,
      maxLife: 0.75,
    });
  }
}

function clampMalletPos(m, x, y) {
  const minY = WALL_PAD + m.r;
  const maxY = TABLE_H - WALL_PAD - m.r;
  let minX, maxX;
  if (m.side === 0) {
    minX = WALL_PAD + m.r;
    maxX = TABLE_W / 2 - m.r - 4;
  } else {
    minX = TABLE_W / 2 + m.r + 4;
    maxX = TABLE_W - WALL_PAD - m.r;
  }
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
  };
}

function updateBot(dt) {
  const bot = mallets[1];
  const params = {
    easy: { maxSpeed: 420, reactX: TABLE_W * 0.56, wobble: 38 },
    normal: { maxSpeed: 640, reactX: TABLE_W * 0.46, wobble: 18 },
    hard: { maxSpeed: 880, reactX: TABLE_W * 0.35, wobble: 5 },
  }[botDiff];

  // Pick most threatening puck
  let targetPuck = pucks[0];
  for (const p of pucks) {
    if (p.x > targetPuck.x || (p.vx > 0 && targetPuck.vx <= 0)) {
      targetPuck = p;
    }
  }
  if (!targetPuck) return;

  let aimX = TABLE_W - 145;
  let aimY = TABLE_H / 2;

  if (targetPuck.x > params.reactX) {
    if (targetPuck.x > bot.x - 10) {
      // Puck behind bot -> slide around it toward goal line
      aimX = Math.min(TABLE_W - WALL_PAD - bot.r - 8, targetPuck.x + 55);
      aimY = targetPuck.y < TABLE_H / 2 ? targetPuck.y + 75 : targetPuck.y - 75;
    } else {
      // Attack puck directly toward player goal
      aimX = targetPuck.x - 12;
      aimY = targetPuck.y + Math.sin(performance.now() / 420) * params.wobble;
    }
  } else {
    // Track puck Y in front of goal
    aimX = TABLE_W - 155;
    aimY = TABLE_H / 2 + (targetPuck.y - TABLE_H / 2) * 0.65;
  }

  const clamped = clampMalletPos(bot, aimX, aimY);
  const dx = clamped.x - bot.x;
  const dy = clamped.y - bot.y;
  const dist = Math.hypot(dx, dy);
  const step = params.maxSpeed * dt;
  if (dist > step && dist > 0.1) {
    bot.tx = bot.x + (dx / dist) * step;
    bot.ty = bot.y + (dy / dist) * step;
  } else {
    bot.tx = clamped.x;
    bot.ty = clamped.y;
  }
}

function spawnBonus() {
  const types = [
    { type: 'multiball', emoji: '🏒', label: '2 KRĄŻKI!', color: '#ffd93d' },
    { type: 'big', emoji: '⭕', label: 'WIELKA PALETKA!', color: '#2ed573' },
    { type: 'turbo', emoji: '⚡', label: 'SUPER STRZAŁ!', color: '#a78bfa' },
  ];
  const pick = types[Math.floor(Math.random() * types.length)];
  bonusOrb = {
    ...pick,
    x: TABLE_W / 2 + (Math.random() - 0.5) * 260,
    y: 120 + Math.random() * (TABLE_H - 240),
    r: 28,
    phase: Math.random() * Math.PI * 2,
  };
}

function updatePhysics(dt) {
  if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 28);
  if (bonusBanner.life > 0) bonusBanner.life = Math.max(0, bonusBanner.life - dt);

  // Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  if (state === 'goal') {
    goalFreezeTimer -= dt;
    if (goalFreezeTimer <= 0) {
      if (scores[0] >= WIN_GOALS || scores[1] >= WIN_GOALS) {
        finishMatch();
      } else {
        const concededBy = goalBannerColor === '#38bdf8' ? 1 : 0;
        resetPositions(concededBy);
        state = 'playing';
      }
    }
    return;
  }

  if (state !== 'playing') return;

  // Power-up timers on mallets
  for (const m of mallets) {
    if (m.bigTimer > 0) {
      m.bigTimer = Math.max(0, m.bigTimer - dt);
      m.r = BASE_MALLET_R * 1.38;
    } else {
      m.r = BASE_MALLET_R;
    }
  }

  // Bot movement
  if (gameMode === 'bot') {
    updateBot(dt);
  }

  // Bonus spawning
  if (bonusesEnabled && !bonusOrb) {
    bonusSpawnTimer -= dt;
    if (bonusSpawnTimer <= 0) {
      spawnBonus();
      bonusSpawnTimer = 9;
    }
  }

  // Sub-stepped collision loop (4 substeps = zero tunneling!)
  const SUBS = 4;
  const subDt = dt / SUBS;

  for (let step = 0; step < SUBS; step++) {
    // Smooth mallet follow & compute velocity
    for (const m of mallets) {
      const clamped = clampMalletPos(m, m.tx, m.ty);
      const prevX = m.x;
      const prevY = m.y;
      const alpha = Math.min(1, subDt * 42);
      m.x += (clamped.x - m.x) * alpha;
      m.y += (clamped.y - m.y) * alpha;
      m.vx = (m.x - prevX) / subDt;
      m.vy = (m.y - prevY) / subDt;
    }

    for (let pi = pucks.length - 1; pi >= 0; pi--) {
      const puck = pucks[pi];
      puck.x += puck.vx * subDt;
      puck.y += puck.vy * subDt;

      // Very gentle ice friction
      const drag = Math.pow(0.996, subDt * 60);
      puck.vx *= drag;
      puck.vy *= drag;

      // Speed cap
      const maxSpd = 1480;
      const spd = Math.hypot(puck.vx, puck.vy);
      if (spd > maxSpd) {
        puck.vx = (puck.vx / spd) * maxSpd;
        puck.vy = (puck.vy / spd) * maxSpd;
      }

      // Top / bottom wall bounce
      if (puck.y - puck.r < WALL_PAD) {
        puck.y = WALL_PAD + puck.r;
        puck.vy = Math.abs(puck.vy) * 0.94;
        if (step === 0) sound.playWallBounce(spd / 700);
        spawnParticles(puck.x, WALL_PAD, '#38bdf8', 4, 140);
      } else if (puck.y + puck.r > TABLE_H - WALL_PAD) {
        puck.y = TABLE_H - WALL_PAD - puck.r;
        puck.vy = -Math.abs(puck.vy) * 0.94;
        if (step === 0) sound.playWallBounce(spd / 700);
        spawnParticles(puck.x, TABLE_H - WALL_PAD, '#ff5c8d', 4, 140);
      }

      const inGoalMouth = puck.y > GOAL_TOP + puck.r * 0.3 && puck.y < GOAL_BOT - puck.r * 0.3;

      // Left / right walls & goals
      if (puck.x - puck.r < WALL_PAD) {
        if (inGoalMouth) {
          if (puck.x + puck.r < WALL_PAD - 8) {
            scoreGoal(1, puck.y);
            return;
          }
        } else {
          puck.x = WALL_PAD + puck.r;
          puck.vx = Math.abs(puck.vx) * 0.94;
          if (step === 0) sound.playWallBounce(spd / 700);
          spawnParticles(WALL_PAD, puck.y, '#38bdf8', 5, 150);
        }
      } else if (puck.x + puck.r > TABLE_W - WALL_PAD) {
        if (inGoalMouth) {
          if (puck.x - puck.r > TABLE_W - WALL_PAD + 8) {
            scoreGoal(0, puck.y);
            return;
          }
        } else {
          puck.x = TABLE_W - WALL_PAD - puck.r;
          puck.vx = -Math.abs(puck.vx) * 0.94;
          if (step === 0) sound.playWallBounce(spd / 700);
          spawnParticles(TABLE_W - WALL_PAD, puck.y, '#ff5c8d', 5, 150);
        }
      }

      // Goal post circular pegs (so pucks ricochet realistically off posts!)
      const posts = [
        { x: WALL_PAD, y: GOAL_TOP },
        { x: WALL_PAD, y: GOAL_BOT },
        { x: TABLE_W - WALL_PAD, y: GOAL_TOP },
        { x: TABLE_W - WALL_PAD, y: GOAL_BOT },
      ];
      for (const post of posts) {
        const dx = puck.x - post.x;
        const dy = puck.y - post.y;
        const dist = Math.hypot(dx, dy);
        const minD = puck.r + 10;
        if (dist < minD && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          puck.x = post.x + nx * minD;
          puck.y = post.y + ny * minD;
          const dot = puck.vx * nx + puck.vy * ny;
          if (dot < 0) {
            puck.vx -= 1.9 * dot * nx;
            puck.vy -= 1.9 * dot * ny;
            sound.playWallBounce(0.9);
          }
        }
      }

      // Mallet-puck collision
      for (const m of mallets) {
        const dx = puck.x - m.x;
        const dy = puck.y - m.y;
        const dist = Math.hypot(dx, dy);
        const minD = puck.r + m.r;
        if (dist < minD && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          // Push puck cleanly out of mallet
          puck.x = m.x + nx * (minD + 1);
          puck.y = m.y + ny * (minD + 1);

          const rvx = puck.vx - m.vx;
          const rvy = puck.vy - m.vy;
          const relNormal = rvx * nx + rvy * ny;

          if (relNormal < 0) {
            const restitution = 1.04;
            const impulse = -(1 + restitution) * relNormal;
            puck.vx += impulse * nx + m.vx * 0.25;
            puck.vy += impulse * ny + m.vy * 0.25;
          } else {
            // Gentle nudge if mallet pushed into slow puck
            puck.vx += nx * 180 + m.vx * 0.5;
            puck.vy += ny * 180 + m.vy * 0.5;
          }

          puck.lastHitBy = m.side;
          const hitSpd = Math.hypot(puck.vx, puck.vy);
          sound.playHit(hitSpd / 650);
          spawnParticles(m.x + nx * m.r, m.y + ny * m.r, m.color, 9, 220);
        }
      }

      // Bonus orb pickup
      if (bonusOrb && Math.hypot(puck.x - bonusOrb.x, puck.y - bonusOrb.y) < puck.r + bonusOrb.r) {
        applyBonus(bonusOrb, puck);
        bonusOrb = null;
      }
    }

    // Puck-to-puck collision if multiball active
    if (pucks.length >= 2) {
      for (let i = 0; i < pucks.length; i++) {
        for (let j = i + 1; j < pucks.length; j++) {
          const a = pucks[i];
          const b = pucks[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minD = a.r + b.r;
          if (dist < minD && dist > 0.001) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = (minD - dist) * 0.5;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;
            const dvx = b.vx - a.vx;
            const dvy = b.vy - a.vy;
            const dot = dvx * nx + dvy * ny;
            if (dot < 0) {
              a.vx += dot * nx;
              a.vy += dot * ny;
              b.vx -= dot * nx;
              b.vy -= dot * ny;
              sound.playHit(0.6);
            }
          }
        }
      }
    }
  }

  // Record glowing trail for pucks
  for (const p of pucks) {
    p.trail.unshift({ x: p.x, y: p.y });
    if (p.trail.length > 10) p.trail.length = 10;
  }
}

function applyBonus(orb, puck) {
  sound.playPowerup();
  spawnParticles(orb.x, orb.y, orb.color, 22, 300);
  bonusBanner = { text: `${orb.emoji} ${orb.label}`, color: orb.color, life: 1.6 };

  if (orb.type === 'multiball' && pucks.length < 2) {
    const ang = Math.atan2(puck.vy, puck.vx) + Math.PI * 0.65;
    pucks.push(createPuck(orb.x, orb.y, Math.cos(ang) * 440, Math.sin(ang) * 440, '#2ed573'));
  } else if (orb.type === 'big') {
    const side = puck.lastHitBy >= 0 ? puck.lastHitBy : (puck.x < TABLE_W / 2 ? 0 : 1);
    mallets[side].bigTimer = 8;
  } else if (orb.type === 'turbo') {
    puck.vx *= 1.55;
    puck.vy *= 1.55;
  }
}

function scoreGoal(scoringSide, goalY) {
  scores[scoringSide] += 1;
  updateScoreUI();
  sound.playGoal();
  screenShake = 14;
  const gx = scoringSide === 0 ? TABLE_W - WALL_PAD : WALL_PAD;
  const col = scoringSide === 0 ? '#38bdf8' : '#ff5c8d';
  spawnParticles(gx, goalY, col, 38, 420);
  spawnParticles(gx, goalY, '#ffd93d', 20, 320);

  goalBannerColor = col;
  const name = scoringSide === 0 ? 'NIEBIESKI' : (gameMode === 'bot' ? 'BOT' : 'CZERWONY');
  goalBannerText = `GOL! ${name}!`;
  goalFreezeTimer = 1.25;
  state = 'goal';
}

function finishMatch() {
  state = 'win';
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
  const shakeX = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
  const shakeY = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;

  if (!view.portrait) {
    ctx.translate(view.ox + shakeX, view.oy + shakeY);
    ctx.scale(view.scale, view.scale);
  } else {
    ctx.translate(view.ox + shakeX, view.oy + TABLE_W * view.scale + shakeY);
    ctx.rotate(-Math.PI / 2);
    ctx.scale(view.scale, view.scale);
  }

  // Rink ice surface
  const grad = ctx.createLinearGradient(0, 0, TABLE_W, 0);
  grad.addColorStop(0, '#0c1a38');
  grad.addColorStop(0.5, '#0f172f');
  grad.addColorStop(1, '#26102b');
  ctx.fillStyle = grad;
  roundRect(ctx, WALL_PAD, WALL_PAD, TABLE_W - WALL_PAD * 2, TABLE_H - WALL_PAD * 2, 26);
  ctx.fill();

  // Center line & circles
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(TABLE_W / 2, WALL_PAD);
  ctx.lineTo(TABLE_W / 2, TABLE_H - WALL_PAD);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(TABLE_W / 2, TABLE_H / 2, 92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.arc(TABLE_W / 2, TABLE_H / 2, 10, 0, Math.PI * 2);
  ctx.fill();

  // Goal creases
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.beginPath();
  ctx.arc(WALL_PAD, TABLE_H / 2, GOAL_H * 0.58, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 92, 141, 0.35)';
  ctx.beginPath();
  ctx.arc(TABLE_W - WALL_PAD, TABLE_H / 2, GOAL_H * 0.58, Math.PI / 2, Math.PI * 1.5);
  ctx.stroke();

  // Neon outer walls (leaving goal mouths open!)
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';

  // Top & bottom neon rails
  ctx.strokeStyle = '#60a5fa';
  ctx.beginPath();
  ctx.moveTo(WALL_PAD, WALL_PAD);
  ctx.lineTo(TABLE_W / 2, WALL_PAD);
  ctx.moveTo(WALL_PAD, TABLE_H - WALL_PAD);
  ctx.lineTo(TABLE_W / 2, TABLE_H - WALL_PAD);
  ctx.stroke();

  ctx.strokeStyle = '#f472b6';
  ctx.beginPath();
  ctx.moveTo(TABLE_W / 2, WALL_PAD);
  ctx.lineTo(TABLE_W - WALL_PAD, WALL_PAD);
  ctx.moveTo(TABLE_W / 2, TABLE_H - WALL_PAD);
  ctx.lineTo(TABLE_W - WALL_PAD, TABLE_H - WALL_PAD);
  ctx.stroke();

  // Left walls around goal
  ctx.strokeStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(WALL_PAD, WALL_PAD);
  ctx.lineTo(WALL_PAD, GOAL_TOP);
  ctx.moveTo(WALL_PAD, GOAL_BOT);
  ctx.lineTo(WALL_PAD, TABLE_H - WALL_PAD);
  ctx.stroke();

  // Right walls around goal
  ctx.strokeStyle = '#ff5c8d';
  ctx.beginPath();
  ctx.moveTo(TABLE_W - WALL_PAD, WALL_PAD);
  ctx.lineTo(TABLE_W - WALL_PAD, GOAL_TOP);
  ctx.moveTo(TABLE_W - WALL_PAD, GOAL_BOT);
  ctx.lineTo(TABLE_W - WALL_PAD, TABLE_H - WALL_PAD);
  ctx.stroke();

  // Goal pockets
  ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.fillRect(0, GOAL_TOP, WALL_PAD, GOAL_H);
  ctx.fillStyle = 'rgba(255, 92, 141, 0.22)';
  ctx.fillRect(TABLE_W - WALL_PAD, GOAL_TOP, WALL_PAD, GOAL_H);

  // Goal posts
  const posts = [
    { x: WALL_PAD, y: GOAL_TOP, c: '#38bdf8' },
    { x: WALL_PAD, y: GOAL_BOT, c: '#38bdf8' },
    { x: TABLE_W - WALL_PAD, y: GOAL_TOP, c: '#ff5c8d' },
    { x: TABLE_W - WALL_PAD, y: GOAL_BOT, c: '#ff5c8d' },
  ];
  for (const pt of posts) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pt.c;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Bonus orb
  if (bonusOrb) {
    const t = performance.now() / 1000;
    const pulse = 1 + Math.sin(t * 5 + bonusOrb.phase) * 0.12;
    ctx.save();
    ctx.fillStyle = bonusOrb.color + '33';
    ctx.beginPath();
    ctx.arc(bonusOrb.x, bonusOrb.y, bonusOrb.r * 1.45 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = bonusOrb.color;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = '#141933';
    ctx.beginPath();
    ctx.arc(bonusOrb.x, bonusOrb.y, bonusOrb.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '26px system-ui, Apple Color Emoji, Segoe UI Emoji, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bonusOrb.emoji, bonusOrb.x, bonusOrb.y + 1);
    ctx.restore();
  }

  // Pucks + neon trails
  for (const p of pucks) {
    for (let i = p.trail.length - 1; i >= 0; i--) {
      const tp = p.trail[i];
      const frac = 1 - i / p.trail.length;
      ctx.globalAlpha = frac * 0.25;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, p.r * (0.45 + frac * 0.55), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Glow
    ctx.fillStyle = p.color + '44';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 1.38, 0, Math.PI * 2);
    ctx.fill();

    // Core
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 0.65, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Mallets (strikers)
  for (const m of mallets) {
    ctx.fillStyle = m.glow;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r * 1.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = m.color;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Inner handle knob
    ctx.fillStyle = 'rgba(10, 14, 34, 0.45)';
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r * 0.52, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r * 0.24, 0, Math.PI * 2);
    ctx.fill();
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

  // Goal or bonus banner in center
  if (state === 'goal') {
    drawBanner(goalBannerText, goalBannerColor, 54);
  } else if (bonusBanner.life > 0) {
    ctx.globalAlpha = Math.min(1, bonusBanner.life);
    drawBanner(bonusBanner.text, bonusBanner.color, 40);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawBanner(text, color, size) {
  ctx.save();
  ctx.font = `900 ${size}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(8, 12, 28, 0.9)';
  ctx.strokeText(text, TABLE_W / 2, TABLE_H / 2);
  ctx.fillStyle = color;
  ctx.fillText(text, TABLE_W / 2, TABLE_H / 2);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// =========================================================================
// MULTI-TOUCH POINTER HANDLING (Simultaneous 2-player control!)
// =========================================================================
window.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  if (state !== 'playing') return;
  e.preventDefault();
  const pt = screenToTable(e.clientX, e.clientY);
  let side = pt.x < TABLE_W / 2 ? 0 : 1;
  if (gameMode === 'bot') side = 0;

  // Avoid stealing already-held side pointer
  for (const s of activePointers.values()) {
    if (s === side) return;
  }

  activePointers.set(e.pointerId, side);
  canvas.setPointerCapture?.(e.pointerId);
  const clamped = clampMalletPos(mallets[side], pt.x, pt.y);
  mallets[side].tx = clamped.x;
  mallets[side].ty = clamped.y;
});

canvas.addEventListener('pointermove', (e) => {
  if (state !== 'playing') return;
  if (!activePointers.has(e.pointerId)) return;
  const side = activePointers.get(e.pointerId);
  const pt = screenToTable(e.clientX, e.clientY);
  const clamped = clampMalletPos(mallets[side], pt.x, pt.y);
  mallets[side].tx = clamped.x;
  mallets[side].ty = clamped.y;
});

const releasePtr = (e) => {
  activePointers.delete(e.pointerId);
};
canvas.addEventListener('pointerup', releasePtr);
canvas.addEventListener('pointercancel', releasePtr);

// UI bindings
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

document.querySelectorAll('#bonus-pills .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playTap();
    bonusesEnabled = btn.dataset.bonus === 'on';
    document.querySelectorAll('#bonus-pills .pill').forEach((b) => b.classList.toggle('selected', b === btn));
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

// Initialize background preview table
resetPositions(-1);

let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.04, (ts - lastTs) / 1000);
  lastTs = ts;
  updatePhysics(dt);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
