// ⚽ Piłkarzyki na kapsle (Finger Soccer) — Slingshot Physics, 2P & Bot AI
import { sound } from './audio.js';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const scoreP1El = document.getElementById('score-p1');
const scoreP2El = document.getElementById('score-p2');
const turnPill = document.getElementById('turn-pill');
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

const WIN_GOALS = 5;
const FIELD_W = 1160;
const FIELD_H = 680;
const PAD_X = 56; // space for deep goal nets left & right
const PAD_Y = 26;
const PITCH_L = PAD_X;
const PITCH_R = FIELD_W - PAD_X;
const PITCH_T = PAD_Y;
const PITCH_B = FIELD_H - PAD_Y;
const GOAL_H = 224;
const GOAL_TOP = (FIELD_H - GOAL_H) / 2;
const GOAL_BOT = GOAL_TOP + GOAL_H;

const CAP_R = 34;
const BALL_R = 21;
const MAX_PULL = 155;
const MAX_SHOT_SPEED = 1180;

let gameMode = '2p';
let botDiff = 'easy';
let state = 'menu'; // 'menu' | 'aim' | 'rolling' | 'goal' | 'win'
let turn = 0; // 0 = blue, 1 = red
let scores = [0, 0];
let goalTimer = 0;
let goalBanner = { text: '', color: '#ffd93d' };
let botThinkTimer = 0;
let screenShake = 0;

let bodies = []; // 6 caps + 1 ball
let ball = null;
let particles = [];

// Slingshot drag state
let drag = {
  active: false,
  pointerId: null,
  cap: null,
  curX: 0,
  curY: 0,
};

let view = { ox: 0, oy: 0, scale: 1 };

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const topPad = 64;
  const botPad = 56;
  const sidePad = 14;
  const availW = w - sidePad * 2;
  const availH = h - topPad - botPad;
  const scale = Math.min(availW / FIELD_W, availH / FIELD_H);
  view = {
    scale,
    ox: (w - FIELD_W * scale) / 2,
    oy: topPad + (availH - FIELD_H * scale) / 2,
  };
}
window.addEventListener('resize', resize);
resize();

function screenToField(sx, sy) {
  return {
    x: (sx - view.ox) / view.scale,
    y: (sy - view.oy) / view.scale,
  };
}

function setupFormation(kickoffTurn = 0) {
  const cy = FIELD_H / 2;
  const p1Caps = [
    { x: PITCH_L + 110, y: cy, num: '1' },
    { x: PITCH_L + 310, y: cy - 135, num: '7' },
    { x: PITCH_L + 310, y: cy + 135, num: '9' },
  ].map((c) => ({
    kind: 'cap',
    team: 0,
    num: c.num,
    x: c.x, y: c.y,
    vx: 0, vy: 0,
    r: CAP_R,
    mass: 2.2,
    color: '#38bdf8',
    dark: '#0369a1',
  }));

  const p2Caps = [
    { x: PITCH_R - 110, y: cy, num: '1' },
    { x: PITCH_R - 310, y: cy - 135, num: '7' },
    { x: PITCH_R - 310, y: cy + 135, num: '9' },
  ].map((c) => ({
    kind: 'cap',
    team: 1,
    num: c.num,
    x: c.x, y: c.y,
    vx: 0, vy: 0,
    r: CAP_R,
    mass: 2.2,
    color: '#ff5c8d',
    dark: '#be123c',
  }));

  ball = {
    kind: 'ball',
    team: -1,
    x: FIELD_W / 2,
    y: cy,
    vx: 0, vy: 0,
    r: BALL_R,
    mass: 0.9,
  };

  bodies = [...p1Caps, ...p2Caps, ball];
  turn = kickoffTurn;
  drag.active = false;
  drag.cap = null;
  state = 'aim';
  botThinkTimer = 0.7;
  updateTurnUI();
}

function updateTurnUI() {
  if (state === 'menu' || state === 'win') {
    turnPill.classList.add('hidden');
    return;
  }
  turnPill.classList.remove('hidden');
  turnPill.classList.toggle('p2', turn === 1);
  if (turn === 0) {
    turnPill.textContent = '🔵 Ruch: NIEBIESKI — naciągnij kapsel!';
  } else {
    turnPill.textContent = gameMode === 'bot'
      ? '🤖 Ruch: BOT mierzy strzał...'
      : '🔴 Ruch: CZERWONY — naciągnij kapsel!';
  }
}

function startMatch() {
  scores = [0, 0];
  updateScoreUI();
  particles = [];
  menuOverlay.classList.add('hidden');
  winOverlay.classList.add('hidden');
  setupFormation(0);
  sound.playWhistle();
}

function updateScoreUI() {
  scoreP1El.textContent = scores[0];
  scoreP2El.textContent = scores[1];
}

function spawnParticles(x, y, color, count = 16, speed = 260) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.3 + Math.random() * 0.8);
    particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: 3 + Math.random() * 4.5,
      color,
      life: 0.35 + Math.random() * 0.45,
      maxLife: 0.8,
    });
  }
}

function performBotShot() {
  const botCaps = bodies.filter((b) => b.kind === 'cap' && b.team === 1);
  const goalX = PITCH_L;
  const goalY = FIELD_H / 2 + (Math.random() - 0.5) * 90;

  // Direction from ball to player's goal
  const gdx = goalX - ball.x;
  const gdy = goalY - ball.y;
  const gLen = Math.hypot(gdx, gdy) || 1;
  const gnx = gdx / gLen;
  const gny = gdy / gLen;

  // Ideal "ghost ball" contact spot behind the ball
  const hitX = ball.x - gnx * (CAP_R + BALL_R - 4);
  const hitY = ball.y - gny * (CAP_R + BALL_R - 4);

  // Pick best cap (prefers caps positioned behind the ball and close to hit spot)
  let bestCap = botCaps[0];
  let bestScore = Infinity;
  for (const c of botCaps) {
    const d = Math.hypot(hitX - c.x, hitY - c.y);
    const wrongSidePenalty = c.x < ball.x - 10 ? 320 : 0;
    const sc = d + wrongSidePenalty;
    if (sc < bestScore) {
      bestScore = sc;
      bestCap = c;
    }
  }

  let ang = Math.atan2(hitY - bestCap.y, hitX - bestCap.x);
  const jitter = { easy: 0.24, normal: 0.11, hard: 0.03 }[botDiff];
  ang += (Math.random() - 0.5) * jitter;

  const dist = Math.hypot(hitX - bestCap.x, hitY - bestCap.y);
  const power = Math.min(1, Math.max(0.55, dist / 340 + 0.32));
  const spd = MAX_SHOT_SPEED * power * (botDiff === 'easy' ? 0.82 : 0.94);

  bestCap.vx = Math.cos(ang) * spd;
  bestCap.vy = Math.sin(ang) * spd;
  sound.playHit(power);
  spawnParticles(bestCap.x, bestCap.y, bestCap.color, 10, 180);
  state = 'rolling';
}

function update(dt) {
  if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 28);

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
    goalTimer -= dt;
    if (goalTimer <= 0) {
      if (scores[0] >= WIN_GOALS || scores[1] >= WIN_GOALS) {
        finishMatch();
      } else {
        const concededBy = goalBanner.color === '#38bdf8' ? 1 : 0;
        setupFormation(concededBy);
      }
    }
    return;
  }

  if (state === 'aim') {
    if (gameMode === 'bot' && turn === 1) {
      botThinkTimer -= dt;
      if (botThinkTimer <= 0) {
        performBotShot();
      }
    }
    return;
  }

  if (state !== 'rolling') return;

  const SUBS = 4;
  const subDt = dt / SUBS;

  for (let s = 0; s < SUBS; s++) {
    for (const b of bodies) {
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;

      // Grass friction
      const friction = b.kind === 'ball' ? 0.985 : 0.976;
      const damp = Math.pow(friction, subDt * 60);
      b.vx *= damp;
      b.vy *= damp;

      // Top & bottom pitch walls
      if (b.y - b.r < PITCH_T) {
        b.y = PITCH_T + b.r;
        b.vy = Math.abs(b.vy) * 0.82;
        if (s === 0 && Math.abs(b.vy) > 40) sound.playWallBounce(Math.abs(b.vy) / 500);
      } else if (b.y + b.r > PITCH_B) {
        b.y = PITCH_B - b.r;
        b.vy = -Math.abs(b.vy) * 0.82;
        if (s === 0 && Math.abs(b.vy) > 40) sound.playWallBounce(Math.abs(b.vy) / 500);
      }

      const inGoal = b.y > GOAL_TOP + b.r * 0.25 && b.y < GOAL_BOT - b.r * 0.25;

      // Left & right walls / goal mouths
      if (b.kind === 'ball' && inGoal) {
        if (b.x + b.r < PITCH_L) {
          scoreGoal(1, b.y);
          return;
        }
        if (b.x - b.r > PITCH_R) {
          scoreGoal(0, b.y);
          return;
        }
      } else {
        if (b.x - b.r < PITCH_L) {
          b.x = PITCH_L + b.r;
          b.vx = Math.abs(b.vx) * 0.82;
          if (s === 0 && Math.abs(b.vx) > 40) sound.playWallBounce(Math.abs(b.vx) / 500);
        } else if (b.x + b.r > PITCH_R) {
          b.x = PITCH_R - b.r;
          b.vx = -Math.abs(b.vx) * 0.82;
          if (s === 0 && Math.abs(b.vx) > 40) sound.playWallBounce(Math.abs(b.vx) / 500);
        }
      }

      // Goalpost pegs
      const posts = [
        { x: PITCH_L, y: GOAL_TOP },
        { x: PITCH_L, y: GOAL_BOT },
        { x: PITCH_R, y: GOAL_TOP },
        { x: PITCH_R, y: GOAL_BOT },
      ];
      for (const post of posts) {
        const dx = b.x - post.x;
        const dy = b.y - post.y;
        const dist = Math.hypot(dx, dy);
        const minD = b.r + 8;
        if (dist < minD && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          b.x = post.x + nx * minD;
          b.y = post.y + ny * minD;
          const dot = b.vx * nx + b.vy * ny;
          if (dot < 0) {
            b.vx -= 1.85 * dot * nx;
            b.vy -= 1.85 * dot * ny;
            if (s === 0) sound.playWallBounce(0.95);
          }
        }
      }
    }

    // Circle-to-circle elastic collisions (caps & ball)
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minD = a.r + b.r;
        if (dist < minD && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minD - dist;
          const totalInv = 1 / a.mass + 1 / b.mass;
          a.x -= nx * overlap * ((1 / a.mass) / totalInv);
          a.y -= ny * overlap * ((1 / a.mass) / totalInv);
          b.x += nx * overlap * ((1 / b.mass) / totalInv);
          b.y += ny * overlap * ((1 / b.mass) / totalInv);

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velNormal = rvx * nx + rvy * ny;
          if (velNormal < 0) {
            const restitution = (a.kind === 'ball' || b.kind === 'ball') ? 0.94 : 0.85;
            const imp = (-(1 + restitution) * velNormal) / totalInv;
            a.vx -= (imp / a.mass) * nx;
            a.vy -= (imp / a.mass) * ny;
            b.vx += (imp / b.mass) * nx;
            b.vy += (imp / b.mass) * ny;
            if (s === 0 && Math.abs(velNormal) > 35) {
              sound.playHit(Math.abs(velNormal) / 550);
              spawnParticles((a.x + b.x) / 2, (a.y + b.y) / 2, '#ffffff', 6, 150);
            }
          }
        }
      }
    }
  }

  // Check if all bodies stopped moving
  let anyMoving = false;
  for (const b of bodies) {
    const spd = Math.hypot(b.vx, b.vy);
    if (spd < 14) {
      b.vx = 0;
      b.vy = 0;
    } else {
      anyMoving = true;
    }
  }

  if (!anyMoving) {
    turn = turn === 0 ? 1 : 0;
    state = 'aim';
    botThinkTimer = 0.65;
    updateTurnUI();
  }
}

function scoreGoal(scoringTeam, goalY) {
  scores[scoringTeam] += 1;
  updateScoreUI();
  sound.playGoal();
  screenShake = 14;
  const gx = scoringTeam === 0 ? PITCH_R : PITCH_L;
  const col = scoringTeam === 0 ? '#38bdf8' : '#ff5c8d';
  spawnParticles(gx, goalY, col, 38, 380);
  spawnParticles(gx, goalY, '#ffd93d', 22, 280);

  const name = scoringTeam === 0 ? 'NIEBIESKI' : (gameMode === 'bot' ? 'BOT' : 'CZERWONY');
  goalBanner = { text: `⚽ GOL! ${name}!`, color: col };
  goalTimer = 1.4;
  state = 'goal';
}

function finishMatch() {
  state = 'win';
  turnPill.classList.add('hidden');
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
  ctx.fillStyle = '#091512';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  const sx = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
  const sy = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
  ctx.translate(view.ox + sx, view.oy + sy);
  ctx.scale(view.scale, view.scale);

  // Striped grass pitch
  const pitchW = PITCH_R - PITCH_L;
  const pitchH = PITCH_B - PITCH_T;
  const stripes = 10;
  const sw = pitchW / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1d7a46' : '#186c3d';
    ctx.fillRect(PITCH_L + i * sw, PITCH_T, sw + 1, pitchH);
  }

  // White pitch markings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 4;
  ctx.strokeRect(PITCH_L, PITCH_T, pitchW, pitchH);

  // Center line & circle
  ctx.beginPath();
  ctx.moveTo(FIELD_W / 2, PITCH_T);
  ctx.lineTo(FIELD_W / 2, PITCH_B);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(FIELD_W / 2, FIELD_H / 2, 86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(FIELD_W / 2, FIELD_H / 2, 7, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas
  ctx.strokeRect(PITCH_L, FIELD_H / 2 - 165, 130, 330);
  ctx.strokeRect(PITCH_R - 130, FIELD_H / 2 - 165, 130, 330);

  // Left & Right Goal Nets
  drawGoalNet(8, GOAL_TOP, PITCH_L - 8, GOAL_H, '#38bdf8');
  drawGoalNet(PITCH_R, GOAL_TOP, FIELD_W - PITCH_R - 8, GOAL_H, '#ff5c8d');

  // Goal posts
  const posts = [
    { x: PITCH_L, y: GOAL_TOP },
    { x: PITCH_L, y: GOAL_BOT },
    { x: PITCH_R, y: GOAL_TOP },
    { x: PITCH_R, y: GOAL_BOT },
  ];
  for (const p of posts) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Slingshot aim arrow (drawn beneath active cap)
  if (drag.active && drag.cap) {
    const cap = drag.cap;
    const dx = cap.x - drag.curX;
    const dy = cap.y - drag.curY;
    const dist = Math.min(MAX_PULL, Math.hypot(dx, dy));
    if (dist > 10) {
      const ang = Math.atan2(dy, dx);
      const frac = dist / MAX_PULL;
      const aimLen = 45 + frac * 170;
      const powerCol = frac < 0.45 ? '#2ed573' : frac < 0.78 ? '#ffd93d' : '#ff5e57';

      // Power ring around cap
      ctx.save();
      ctx.strokeStyle = powerCol;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cap.x, cap.y, CAP_R + 8 + frac * 10, 0, Math.PI * 2);
      ctx.stroke();

      // Forward dotted aim line
      ctx.strokeStyle = powerCol;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(cap.x, cap.y);
      ctx.lineTo(cap.x + Math.cos(ang) * aimLen, cap.y + Math.sin(ang) * aimLen);
      ctx.stroke();
      ctx.setLineDash([]);

      // Arrowhead
      const tipX = cap.x + Math.cos(ang) * aimLen;
      const tipY = cap.y + Math.sin(ang) * aimLen;
      ctx.fillStyle = powerCol;
      ctx.beginPath();
      ctx.moveTo(tipX + Math.cos(ang) * 14, tipY + Math.sin(ang) * 14);
      ctx.lineTo(tipX + Math.cos(ang + 2.4) * 15, tipY + Math.sin(ang + 2.4) * 15);
      ctx.lineTo(tipX + Math.cos(ang - 2.4) * 15, tipY + Math.sin(ang - 2.4) * 15);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Draw caps & ball
  const tSec = performance.now() / 1000;
  for (const b of bodies) {
    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.arc(b.x, b.y + 6, b.r, 0, Math.PI * 2);
    ctx.fill();

    if (b.kind === 'cap') {
      // Pulse highlight for active turn team
      const isSelectable = state === 'aim' && b.team === turn && !(gameMode === 'bot' && turn === 1);
      if (isSelectable) {
        const pulse = 5 + Math.sin(tSec * 6) * 3;
        ctx.strokeStyle = 'rgba(255, 217, 61, 0.85)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Outer bottle-cap rim
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Inner disc
      ctx.fillStyle = b.dark;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.68, 0, Math.PI * 2);
      ctx.fill();

      // Jersey number
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 22px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.num, b.x, b.y + 1);
    } else {
      // Classic soccer ball
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#1e293b';
      ctx.stroke();

      // Pentagon spots
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      for (let k = 0; k < 5; k++) {
        const a = (k * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(a) * b.r * 0.78, b.y + Math.sin(a) * b.r * 0.78, b.r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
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

  // Goal banner
  if (state === 'goal') {
    ctx.font = '900 54px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(8, 12, 28, 0.9)';
    ctx.strokeText(goalBanner.text, FIELD_W / 2, FIELD_H / 2);
    ctx.fillStyle = goalBanner.color;
    ctx.fillText(goalBanner.text, FIELD_W / 2, FIELD_H / 2);
  }

  ctx.restore();
}

function drawGoalNet(x, y, w, h, color) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 30, 0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  for (let gx = x; gx <= x + w; gx += 14) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  for (let gy = y; gy <= y + h; gy += 14) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
    ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

// =========================================================================
// TOUCH / S PEN SLINGSHOT CONTROLS
// =========================================================================
window.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  if (state !== 'aim') return;
  if (gameMode === 'bot' && turn === 1) return;
  e.preventDefault();
  const pt = screenToField(e.clientX, e.clientY);

  // Generous touch grab radius (CAP_R + 24px) for easy tablet aiming
  let grabbed = null;
  let bestD = CAP_R + 24;
  for (const b of bodies) {
    if (b.kind !== 'cap' || b.team !== turn) continue;
    const d = Math.hypot(pt.x - b.x, pt.y - b.y);
    if (d < bestD) {
      bestD = d;
      grabbed = b;
    }
  }
  if (!grabbed) return;

  drag.active = true;
  drag.pointerId = e.pointerId;
  drag.cap = grabbed;
  drag.curX = pt.x;
  drag.curY = pt.y;
  canvas.setPointerCapture?.(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (!drag.active || e.pointerId !== drag.pointerId) return;
  const pt = screenToField(e.clientX, e.clientY);
  drag.curX = pt.x;
  drag.curY = pt.y;
});

const releaseDrag = (e) => {
  if (!drag.active || e.pointerId !== drag.pointerId) return;
  const cap = drag.cap;
  const dx = cap.x - drag.curX;
  const dy = cap.y - drag.curY;
  const dist = Math.min(MAX_PULL, Math.hypot(dx, dy));

  drag.active = false;
  drag.pointerId = null;
  drag.cap = null;

  if (dist > 12) {
    const ang = Math.atan2(dy, dx);
    const power = dist / MAX_PULL;
    cap.vx = Math.cos(ang) * MAX_SHOT_SPEED * power;
    cap.vy = Math.sin(ang) * MAX_SHOT_SPEED * power;
    sound.playHit(power);
    spawnParticles(cap.x, cap.y, cap.color, 10, 180);
    state = 'rolling';
  }
};
canvas.addEventListener('pointerup', releaseDrag);
canvas.addEventListener('pointercancel', releaseDrag);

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
  turnPill.classList.add('hidden');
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
  turnPill.classList.add('hidden');
  state = 'menu';
});

// Background pitch preview
setupFormation(0);
state = 'menu';
turnPill.classList.add('hidden');

let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.04, (ts - lastTs) / 1000);
  lastTs = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
