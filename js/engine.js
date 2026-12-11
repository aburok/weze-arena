// Węże Arena — 60/120fps Canvas Snake.io Game Engine
import { SKINS, BOT_NAMES, getSkinById, getThemeById, getSegmentColor } from './skins.js';
import { sound } from './audio.js';

export const ARENA_RADIUS = 2300;
const BASE_FOOD_COUNT = 520;
const MAX_FOOD_COUNT = 1200;
const POWERUP_MAX = 7;

const DIFFICULTIES = {
  easy: {
    botCount: 14,
    botSpeedMult: 0.84,
    botTurnMult: 0.82,
    botBoostChance: 0.14,
    botAvoidDist: 105,
    playerBaseSpeed: 215,
    playerBoostSpeed: 365,
  },
  normal: {
    botCount: 18,
    botSpeedMult: 0.96,
    botTurnMult: 0.96,
    botBoostChance: 0.28,
    botAvoidDist: 145,
    playerBaseSpeed: 225,
    playerBoostSpeed: 385,
  },
  hard: {
    botCount: 22,
    botSpeedMult: 1.04,
    botTurnMult: 1.12,
    botBoostChance: 0.45,
    botAvoidDist: 185,
    playerBaseSpeed: 232,
    playerBoostSpeed: 400,
  },
};

const ORB_COLORS = [
  '#ff5c8d', '#ff9f43', '#ffd93d', '#6bcb77',
  '#48dbfb', '#54a0ff', '#a29bfe', '#ff9ff3', '#00d2d3',
];

const POWERUP_TYPES = [
  { type: 'magnet', emoji: '🧲', label: 'Magnes!', color: '#48dbfb', duration: 9 },
  { type: 'double', emoji: '⭐', label: '2x Punkty!', color: '#ffd93d', duration: 9 },
  { type: 'shield', emoji: '🛡️', label: 'Tarcza!', color: '#6bcb77', duration: 7 },
];

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function randomPointInArena(margin = 220) {
  const angle = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * (ARENA_RADIUS - margin);
  return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
}

class Snake {
  constructor(opts) {
    this.id = opts.id;
    this.name = opts.name;
    this.isPlayer = Boolean(opts.isPlayer);
    this.skin = opts.skin;
    this.x = opts.x;
    this.y = opts.y;
    this.angle = opts.angle ?? Math.random() * Math.PI * 2;
    this.targetAngle = this.angle;
    this.mass = opts.mass ?? 26;
    this.kills = 0;
    this.alive = true;
    this.boosting = false;
    this.spawnShield = opts.spawnShield ?? 2.5;
    this.boostDropAcc = 0;

    // Powerup timers
    this.magnetTimer = 0;
    this.doubleTimer = 0;
    this.shieldTimer = 0;

    // AI state
    this.aiPersonality = Math.random();
    this.aiDecisionTimer = randRange(0.05, 0.3);
    this.aiWanderAngle = this.angle;
    this.aiWantBoost = false;

    // High-res spine trail (newest at index 0)
    this.trail = [];
    this.segments = [];
    this.initTrail();
  }

  get radius() {
    // Smoothly grows from ~14px to ~32px
    return clamp(13.5 + Math.pow(this.mass, 0.36) * 2.1, 14, 33);
  }

  get segmentSpacing() {
    return this.radius * 0.62;
  }

  get targetSegments() {
    // Visual segment count scales cleanly with mass
    return Math.min(260, Math.max(10, Math.floor(8 + Math.pow(this.mass, 0.72) * 1.45)));
  }

  get displayLength() {
    return Math.floor(this.mass * 2.5);
  }

  get hasShield() {
    return this.spawnShield > 0 || this.shieldTimer > 0;
  }

  initTrail() {
    const count = this.targetSegments;
    const step = this.segmentSpacing;
    this.trail = [];
    for (let i = 0; i < count * 2; i++) {
      this.trail.push({
        x: this.x - Math.cos(this.angle) * (i * step * 0.5),
        y: this.y - Math.sin(this.angle) * (i * step * 0.5),
      });
    }
    this.rebuildSegments();
  }

  rebuildSegments() {
    const targetCount = this.targetSegments;
    const spacing = this.segmentSpacing;
    const segs = [{ x: this.x, y: this.y }];
    let needed = spacing;
    let prev = this.trail[0] || { x: this.x, y: this.y };
    let lastUsedIndex = 0;

    for (let i = 1; i < this.trail.length && segs.length < targetCount; i++) {
      const curr = this.trail[i];
      let dx = curr.x - prev.x;
      let dy = curr.y - prev.y;
      let dist = Math.hypot(dx, dy);

      while (dist >= needed && segs.length < targetCount) {
        const t = needed / dist;
        const sx = prev.x + dx * t;
        const sy = prev.y + dy * t;
        segs.push({ x: sx, y: sy });
        prev = { x: sx, y: sy };
        dx = curr.x - prev.x;
        dy = curr.y - prev.y;
        dist = Math.hypot(dx, dy);
        needed = spacing;
      }
      needed -= dist;
      prev = curr;
      lastUsedIndex = i;
    }

    // Trim excess trail points so memory stays bounded
    if (this.trail.length > lastUsedIndex + 12) {
      this.trail.length = lastUsedIndex + 12;
    }

    this.segments = segs;
  }
}

export class GameEngine {
  constructor(canvas, minimapCanvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimap = minimapCanvas;
    this.mctx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    this.callbacks = callbacks;

    this.mode = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
    this.difficultyKey = localStorage.getItem('weze_diff') || 'easy';
    this.theme = getThemeById(localStorage.getItem('weze_theme') || 'cosmos');
    this.playerSkin = getSkinById(localStorage.getItem('weze_skin') || 'rainbow');
    this.playerName = localStorage.getItem('weze_name') || 'Mistrz';
    this.bestScore = parseInt(localStorage.getItem('weze_best') || '0', 10) || 0;

    this.time = 0;
    this.snakes = [];
    this.player = null;
    this.orbs = [];
    this.powerups = [];
    this.particles = [];
    this.popups = [];
    this.stars = [];
    this.leaderId = null;
    this.wasPlayerKing = false;
    this.nextId = 1;

    // Camera
    this.camX = 0;
    this.camY = 0;
    this.camZoom = 1;

    // Input state
    this.inputAngle = null;
    this.inputBoost = false;

    // HUD throttling
    this.hudTimer = 0;

    // Starfield background decoration
    for (let i = 0; i < 160; i++) {
      this.stars.push({
        x: randRange(-ARENA_RADIUS * 1.15, ARENA_RADIUS * 1.15),
        y: randRange(-ARENA_RADIUS * 1.15, ARENA_RADIUS * 1.15),
        r: randRange(1, 2.7),
        alpha: randRange(0.18, 0.72),
        twinkle: randRange(1, 3.5),
      });
    }

    this.initDemoWorld();
  }

  setDifficulty(key) {
    if (DIFFICULTIES[key]) {
      this.difficultyKey = key;
      localStorage.setItem('weze_diff', key);
    }
  }

  setTheme(id) {
    this.theme = getThemeById(id);
    localStorage.setItem('weze_theme', this.theme.id);
  }

  setPlayerSkin(id) {
    this.playerSkin = getSkinById(id);
    localStorage.setItem('weze_skin', this.playerSkin.id);
  }

  setPlayerName(name) {
    const trimmed = (name || '').trim().slice(0, 14) || 'Gracz';
    this.playerName = trimmed;
    localStorage.setItem('weze_name', trimmed);
  }

  initDemoWorld() {
    this.snakes = [];
    this.orbs = [];
    this.powerups = [];
    this.particles = [];
    this.popups = [];
    this.player = null;
    this.leaderId = null;
    this.wasPlayerKing = false;

    for (let i = 0; i < BASE_FOOD_COUNT; i++) {
      this.spawnRandomOrb();
    }
    for (let i = 0; i < 4; i++) {
      this.spawnPowerup();
    }
    for (let i = 0; i < 12; i++) {
      this.spawnBot(true);
    }
    this.camX = 0;
    this.camY = 0;
    this.camZoom = 0.82;
  }

  startGame() {
    this.snakes = [];
    this.orbs = [];
    this.powerups = [];
    this.particles = [];
    this.popups = [];
    this.leaderId = null;
    this.wasPlayerKing = false;
    this.inputAngle = null;
    this.inputBoost = false;

    const diff = DIFFICULTIES[this.difficultyKey] || DIFFICULTIES.easy;

    for (let i = 0; i < BASE_FOOD_COUNT; i++) {
      this.spawnRandomOrb();
    }
    for (let i = 0; i < 5; i++) {
      this.spawnPowerup();
    }

    // Spawn player near center with safe bubble
    const pStart = randomPointInArena(ARENA_RADIUS * 0.65);
    this.player = new Snake({
      id: this.nextId++,
      name: this.playerName,
      isPlayer: true,
      skin: this.playerSkin,
      x: pStart.x,
      y: pStart.y,
      mass: 26,
      spawnShield: 2.8,
    });
    this.snakes.push(this.player);

    for (let i = 0; i < diff.botCount; i++) {
      this.spawnBot(true);
    }

    this.camX = this.player.x;
    this.camY = this.player.y;
    this.camZoom = 1;
    this.mode = 'playing';
    this.pushHudUpdate();
  }

  pause() {
    if (this.mode === 'playing') this.mode = 'paused';
  }

  resume() {
    if (this.mode === 'paused') this.mode = 'playing';
  }

  returnToMenu() {
    this.mode = 'menu';
    this.initDemoWorld();
  }

  spawnBot(initialSpread = false) {
    // Pick a spot not too close to player
    let pos = randomPointInArena(280);
    if (this.player && this.player.alive) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const candidate = randomPointInArena(260);
        if (Math.hypot(candidate.x - this.player.x, candidate.y - this.player.y) > 520) {
          pos = candidate;
          break;
        }
      }
    }
    const usedNames = new Set(this.snakes.map((s) => s.name));
    const available = BOT_NAMES.filter((n) => !usedNames.has(n));
    const name = available.length
      ? available[Math.floor(Math.random() * available.length)]
      : BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
    const skin = SKINS[Math.floor(Math.random() * SKINS.length)];
    const mass = initialSpread
      ? randRange(18, 120)
      : randRange(18, 52);

    const bot = new Snake({
      id: this.nextId++,
      name,
      isPlayer: false,
      skin,
      x: pos.x,
      y: pos.y,
      mass,
      spawnShield: 2.0,
    });
    this.snakes.push(bot);
    return bot;
  }

  spawnRandomOrb() {
    const pos = randomPointInArena(100);
    const big = Math.random() < 0.14;
    this.orbs.push({
      x: pos.x,
      y: pos.y,
      r: big ? randRange(8.5, 11.5) : randRange(4.8, 7.2),
      value: big ? 3.2 : 1.3,
      color: ORB_COLORS[Math.floor(Math.random() * ORB_COLORS.length)],
      phase: Math.random() * Math.PI * 2,
      fromSnake: false,
    });
  }

  spawnLootOrb(x, y, color, value = 4.2) {
    if (this.orbs.length >= MAX_FOOD_COUNT) return;
    this.orbs.push({
      x: x + randRange(-14, 14),
      y: y + randRange(-14, 14),
      r: clamp(7 + value * 0.9, 7.5, 13.5),
      value,
      color,
      phase: Math.random() * Math.PI * 2,
      fromSnake: true,
    });
  }

  spawnPowerup() {
    if (this.powerups.length >= POWERUP_MAX) return;
    const pos = randomPointInArena(360);
    const def = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    this.powerups.push({
      ...def,
      x: pos.x,
      y: pos.y,
      r: 22,
      phase: Math.random() * Math.PI * 2,
    });
  }

  spawnParticles(x, y, color, count = 10, speed = 130) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 260) break;
      const a = Math.random() * Math.PI * 2;
      const sp = randRange(speed * 0.35, speed);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: randRange(2.5, 6),
        color,
        life: randRange(0.35, 0.75),
        maxLife: 0.75,
      });
    }
  }

  spawnPopup(x, y, text, color = '#ffd93d', size = 20) {
    this.popups.push({
      x,
      y,
      text,
      color,
      size,
      life: 1.15,
      maxLife: 1.15,
    });
  }

  update(dt) {
    if (this.mode === 'paused') return;
    const safeDt = Math.min(dt, 0.05);
    this.time += safeDt;

    const diff = DIFFICULTIES[this.difficultyKey] || DIFFICULTIES.easy;

    // Maintain food and powerups
    while (this.orbs.length < BASE_FOOD_COUNT) {
      this.spawnRandomOrb();
    }
    if (this.powerups.length < POWERUP_MAX && Math.random() < safeDt * 0.32) {
      this.spawnPowerup();
    }

    // Maintain bot population
    const desiredBots = this.mode === 'menu' ? 12 : diff.botCount;
    const aliveBots = this.snakes.filter((s) => !s.isPlayer && s.alive).length;
    if (aliveBots < desiredBots) {
      this.spawnBot(false);
    }

    // Update snakes movement & AI
    for (const s of this.snakes) {
      if (!s.alive) continue;

      if (s.spawnShield > 0) s.spawnShield = Math.max(0, s.spawnShield - safeDt);
      if (s.magnetTimer > 0) s.magnetTimer = Math.max(0, s.magnetTimer - safeDt);
      if (s.doubleTimer > 0) s.doubleTimer = Math.max(0, s.doubleTimer - safeDt);
      if (s.shieldTimer > 0) s.shieldTimer = Math.max(0, s.shieldTimer - safeDt);

      if (s.isPlayer) {
        if (this.inputAngle !== null) {
          s.targetAngle = this.inputAngle;
        }
        s.boosting = this.inputBoost && s.mass > 18;
      } else {
        this.updateBotAI(s, safeDt, diff);
      }

      // Smooth angular turn
      const baseTurn = s.isPlayer ? 5.2 : 4.7 * diff.botTurnMult;
      const turnRate = clamp(baseTurn - (s.radius - 14) * 0.055, 3.0, 5.6);
      const angleDiff = normalizeAngle(s.targetAngle - s.angle);
      const maxStep = turnRate * safeDt;
      s.angle += clamp(angleDiff, -maxStep, maxStep);

      // Speed
      let speed = s.isPlayer ? diff.playerBaseSpeed : diff.playerBaseSpeed * diff.botSpeedMult;
      if (s.boosting) {
        speed = s.isPlayer ? diff.playerBoostSpeed : diff.playerBoostSpeed * diff.botSpeedMult;
        // Shed a little mass as glowing trail drops
        const loss = 6.2 * safeDt;
        s.mass = Math.max(16, s.mass - loss);
        s.boostDropAcc += loss;
        if (s.boostDropAcc >= 2.2) {
          s.boostDropAcc -= 2.2;
          const tail = s.segments[s.segments.length - 1] || { x: s.x, y: s.y };
          this.spawnLootOrb(tail.x, tail.y, s.skin.glow || '#ffd93d', 1.4);
        }
        // Sparkle particle while boosting
        if (Math.random() < safeDt * 18) {
          const tail = s.segments[Math.min(3, s.segments.length - 1)] || { x: s.x, y: s.y };
          this.spawnParticles(tail.x, tail.y, s.skin.glow || '#ffffff', 1, 55);
        }
      }

      s.x += Math.cos(s.angle) * speed * safeDt;
      s.y += Math.sin(s.angle) * speed * safeDt;

      // Record trail head
      const prev = s.trail[0];
      if (!prev || Math.hypot(s.x - prev.x, s.y - prev.y) >= 3) {
        s.trail.unshift({ x: s.x, y: s.y });
      } else {
        prev.x = s.x;
        prev.y = s.y;
      }
      s.rebuildSegments();
    }

    // Eat orbs & powerups
    this.handleEating(safeDt);

    // Collisions (wall & snake-to-snake)
    this.handleCollisions();

    // Remove dead snakes
    this.snakes = this.snakes.filter((s) => s.alive);

    // Update leader (King Crown)
    let bestSnake = null;
    for (const s of this.snakes) {
      if (!bestSnake || s.mass > bestSnake.mass) bestSnake = s;
    }
    this.leaderId = bestSnake ? bestSnake.id : null;
    if (this.player && this.player.alive) {
      const isKingNow = this.leaderId === this.player.id && this.snakes.length > 2;
      if (isKingNow && !this.wasPlayerKing) {
        this.wasPlayerKing = true;
        sound.playKing();
        this.spawnPopup(this.player.x, this.player.y - 44, '👑 Jesteś KRÓLEM!', '#ffd93d', 24);
      } else if (!isKingNow) {
        this.wasPlayerKing = false;
      }

      // Track personal best
      if (this.player.displayLength > this.bestScore) {
        this.bestScore = this.player.displayLength;
        localStorage.setItem('weze_best', String(this.bestScore));
      }
    }

    // Update particles & floating popups
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= safeDt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y -= 36 * safeDt;
      pop.life -= safeDt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }

    // Smooth camera follow
    this.updateCamera(safeDt);

    // Throttled HUD updates (~6 times/sec)
    this.hudTimer += safeDt;
    if (this.hudTimer >= 0.16) {
      this.hudTimer = 0;
      this.pushHudUpdate();
    }
  }

  updateBotAI(bot, dt, diff) {
    bot.aiDecisionTimer -= dt;

    // 1. Urgent arena wall avoidance
    const distFromCenter = Math.hypot(bot.x, bot.y);
    if (distFromCenter > ARENA_RADIUS - 280) {
      bot.targetAngle = Math.atan2(-bot.y, -bot.x) + randRange(-0.25, 0.25);
      bot.boosting = false;
      return;
    }

    // 2. Danger lookahead against other snakes
    let dangerX = 0;
    let dangerY = 0;
    let dangerCount = 0;
    const lookDist = diff.botAvoidDist + bot.radius * 2;
    const lookDistSq = lookDist * lookDist;

    for (const other of this.snakes) {
      if (other.id === bot.id || !other.alive) continue;
      // Quick coarse check with head/mid/tail
      const step = Math.max(1, Math.floor(other.segments.length / 24));
      for (let i = 0; i < other.segments.length; i += step) {
        const seg = other.segments[i];
        const dx = seg.x - bot.x;
        const dy = seg.y - bot.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < lookDistSq && dSq > 1) {
          const angToSeg = Math.atan2(dy, dx);
          const rel = Math.abs(normalizeAngle(angToSeg - bot.angle));
          if (rel < 1.35) {
            const w = 1 / Math.sqrt(dSq);
            dangerX -= dx * w;
            dangerY -= dy * w;
            dangerCount++;
          }
        }
      }
    }

    if (dangerCount > 0) {
      bot.targetAngle = Math.atan2(dangerY, dangerX);
      bot.boosting = bot.mass > 32 && Math.random() < diff.botBoostChance * 0.4;
      return;
    }

    if (bot.aiDecisionTimer > 0) {
      bot.boosting = bot.aiWantBoost && bot.mass > 34;
      return;
    }

    bot.aiDecisionTimer = randRange(0.22, 0.55);

    // 3. Seek best nearby orb (especially shiny dead-snake loot!)
    let bestOrb = null;
    let bestScore = -Infinity;
    const searchRadius = 420;
    const searchSq = searchRadius * searchRadius;

    // Sample a slice of orbs for O(1) fast AI
    const total = this.orbs.length;
    const stride = total > 140 ? Math.floor(total / 100) : 1;
    const offset = Math.floor(Math.random() * stride);
    for (let i = offset; i < total; i += stride) {
      const o = this.orbs[i];
      const dx = o.x - bot.x;
      const dy = o.y - bot.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < searchSq) {
        const score = (o.value * (o.fromSnake ? 3.2 : 1)) / (Math.sqrt(dSq) + 45);
        if (score > bestScore) {
          bestScore = score;
          bestOrb = o;
        }
      }
    }

    if (bestOrb) {
      bot.targetAngle = Math.atan2(bestOrb.y - bot.y, bestOrb.x - bot.x);
      bot.aiWantBoost = bestOrb.fromSnake && Math.random() < diff.botBoostChance;
    } else {
      bot.aiWanderAngle += randRange(-0.8, 0.8);
      bot.targetAngle = bot.aiWanderAngle;
      bot.aiWantBoost = false;
    }
    bot.boosting = bot.aiWantBoost && bot.mass > 34;
  }

  handleEating(dt) {
    for (const s of this.snakes) {
      if (!s.alive) continue;
      const eatRadius = s.radius + 14;
      const pullRadius = s.magnetTimer > 0 ? s.radius + 175 : s.radius + 54;
      const pullSq = pullRadius * pullRadius;
      const eatSq = eatRadius * eatRadius;

      // Orbs
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i];
        const dx = s.x - o.x;
        const dy = s.y - o.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < pullSq) {
          if (dSq < eatSq) {
            const mult = s.doubleTimer > 0 ? 2 : 1;
            s.mass += o.value * mult;
            if (s.isPlayer) {
              sound.playEat(o.fromSnake || o.value >= 3);
            }
            this.orbs.splice(i, 1);
          } else {
            // Smooth magnetic pull into snake mouth
            const d = Math.sqrt(dSq);
            const pullSpeed = s.magnetTimer > 0 ? 480 : 250;
            o.x += (dx / d) * pullSpeed * dt;
            o.y += (dy / d) * pullSpeed * dt;
          }
        }
      }

      // Powerups
      for (let i = this.powerups.length - 1; i >= 0; i--) {
        const p = this.powerups[i];
        const d = Math.hypot(s.x - p.x, s.y - p.y);
        if (d < s.radius + p.r) {
          if (p.type === 'magnet') s.magnetTimer = p.duration;
          if (p.type === 'double') s.doubleTimer = p.duration;
          if (p.type === 'shield') s.shieldTimer = p.duration;
          this.spawnParticles(p.x, p.y, p.color, 18, 180);
          if (s.isPlayer) {
            sound.playPowerup();
            this.spawnPopup(s.x, s.y - 36, `${p.emoji} ${p.label}`, p.color, 22);
          }
          this.powerups.splice(i, 1);
        }
      }
    }
  }

  handleCollisions() {
    for (const s of this.snakes) {
      if (!s.alive) continue;

      // 1. Arena boundary wall
      const distCenter = Math.hypot(s.x, s.y);
      if (distCenter + s.radius * 0.6 >= ARENA_RADIUS) {
        if (s.hasShield) {
          // Bounce gently inward if shielded!
          const angIn = Math.atan2(-s.y, -s.x);
          s.angle = angIn;
          s.targetAngle = angIn;
          const clampedR = ARENA_RADIUS - s.radius - 4;
          s.x = (s.x / distCenter) * clampedR;
          s.y = (s.y / distCenter) * clampedR;
        } else {
          this.killSnake(s, null);
          continue;
        }
      }

      if (s.hasShield) continue;

      // 2. Collision of snake head against OTHER snakes' bodies
      for (const other of this.snakes) {
        if (other.id === s.id || !other.alive) continue;

        // Broadphase bounding box check around other's head/max length
        const hitRad = s.radius * 0.72 + other.radius * 0.78;
        const hitSq = hitRad * hitRad;

        for (let i = 0; i < other.segments.length; i++) {
          const seg = other.segments[i];
          const dx = s.x - seg.x;
          const dy = s.y - seg.y;
          if (dx * dx + dy * dy < hitSq) {
            // Head-to-head tie-breaker: bigger snake survives unless both close
            if (i === 0 && !other.hasShield && s.mass > other.mass * 1.15) {
              continue;
            }
            this.killSnake(s, other);
            break;
          }
        }
        if (!s.alive) break;
      }
    }
  }

  killSnake(victim, killer) {
    victim.alive = false;

    // Burst into glowing loot orbs along the body!
    const totalOrbs = Math.min(48, Math.max(8, Math.floor(victim.segments.length * 0.75)));
    const step = Math.max(1, Math.floor(victim.segments.length / totalOrbs));
    const orbVal = clamp((victim.mass * 0.62) / totalOrbs, 2.2, 8.5);
    for (let i = 0; i < victim.segments.length; i += step) {
      const seg = victim.segments[i];
      const col = getSegmentColor(victim.skin, i, victim.segments.length, this.time);
      this.spawnLootOrb(seg.x, seg.y, col, orbVal);
    }
    this.spawnParticles(victim.x, victim.y, victim.skin.glow || '#ffd93d', 26, 220);

    if (killer && killer.alive) {
      killer.kills += 1;
      if (killer.isPlayer) {
        sound.playKill();
        this.spawnPopup(victim.x, victim.y - 22, `💥 Pokonany ${victim.name}!`, '#6bcb77', 22);
      }
    }

    if (victim.isPlayer) {
      sound.playGameOver();
      this.mode = 'gameover';
      if (this.callbacks.onGameOver) {
        this.callbacks.onGameOver({
          score: victim.displayLength,
          best: this.bestScore,
          kills: victim.kills,
          killerName: killer ? killer.name : 'Granica areny',
        });
      }
    }
  }

  updateCamera(dt) {
    let targetX = this.camX;
    let targetY = this.camY;
    let targetZoom = 0.85;

    if (this.player && this.player.alive) {
      // Slight look-ahead in movement direction
      targetX = this.player.x + Math.cos(this.player.angle) * 32;
      targetY = this.player.y + Math.sin(this.player.angle) * 32;
      // Zoom out smoothly as the snake gets bigger
      targetZoom = clamp(1.08 - (this.player.radius - 14) * 0.022, 0.62, 1.05);
    } else if (this.snakes.length > 0) {
      // Follow leader in menu demo or after death
      const focus = this.snakes.find((s) => s.id === this.leaderId) || this.snakes[0];
      targetX = focus.x;
      targetY = focus.y;
      targetZoom = 0.78;
    }

    const smooth = 1 - Math.exp(-dt * 7.5);
    this.camX += (targetX - this.camX) * smooth;
    this.camY += (targetY - this.camY) * smooth;
    this.camZoom += (targetZoom - this.camZoom) * (1 - Math.exp(-dt * 3));
  }

  pushHudUpdate() {
    if (!this.callbacks.onHud) return;
    const sorted = [...this.snakes].sort((a, b) => b.mass - a.mass);
    const top5 = sorted.slice(0, 5).map((s, idx) => ({
      rank: idx + 1,
      id: s.id,
      name: s.name,
      length: s.displayLength,
      isPlayer: s.isPlayer,
      emoji: s.skin.emoji,
    }));

    let playerRank = null;
    if (this.player && this.player.alive) {
      playerRank = sorted.findIndex((s) => s.id === this.player.id) + 1;
    }

    this.callbacks.onHud({
      length: this.player ? this.player.displayLength : 0,
      best: this.bestScore,
      kills: this.player ? this.player.kills : 0,
      rank: playerRank,
      total: sorted.length,
      top5,
      powerups: this.player
        ? {
            magnet: this.player.magnetTimer,
            double: this.player.doubleTimer,
            shield: this.player.shieldTimer,
          }
        : { magnet: 0, double: 0, shield: 0 },
    });
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;

    const theme = this.theme;
    // Scale zoom gently to tablet/phone viewport so big screens see crisp proportions
    const screenScale = clamp(Math.min(w, h) / 740, 0.72, 1.28);
    const zoom = this.camZoom * screenScale;

    // Background fill
    ctx.fillStyle = theme.bgOuter;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-this.camX, -this.camY);

    // Arena interior circle
    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = theme.bg;
    ctx.fill();

    // Visible world bounds for culling
    const halfW = w / (2 * zoom) + 140;
    const halfH = h / (2 * zoom) + 140;
    const minX = this.camX - halfW;
    const maxX = this.camX + halfW;
    const minY = this.camY - halfH;
    const maxY = this.camY + halfH;

    // Subtle hex/honeycomb grid clipped inside arena
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS, 0, Math.PI * 2);
    ctx.clip();
    this.drawHexGrid(ctx, minX, maxX, minY, maxY, theme);
    if (theme.stars) {
      this.drawStars(ctx, minX, maxX, minY, maxY);
    }
    ctx.restore();

    // Glowing arena boundary wall
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = theme.borderGlow;
    ctx.lineWidth = 26;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();

    // Draw orbs
    this.drawOrbs(ctx, minX, maxX, minY, maxY);

    // Draw powerups
    this.drawPowerups(ctx, minX, maxX, minY, maxY);

    // Draw particles
    for (const p of this.particles) {
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Draw snakes (player drawn last so player stays visually crisp on top)
    for (const s of this.snakes) {
      if (!s.isPlayer) this.drawSnake(ctx, s, minX, maxX, minY, maxY);
    }
    if (this.player && this.player.alive) {
      this.drawSnake(ctx, this.player, minX, maxX, minY, maxY);
    }

    // Floating popups
    for (const pop of this.popups) {
      ctx.save();
      ctx.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
      ctx.font = `800 ${pop.size}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(8, 10, 24, 0.85)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    ctx.restore();

    // Draw minimap when playing
    if (this.mctx && (this.mode === 'playing' || this.mode === 'paused')) {
      this.drawMinimap();
    }
  }

  drawHexGrid(ctx, minX, maxX, minY, maxY, theme) {
    const size = 68;
    const dx = size * 1.5;
    const dy = size * Math.sqrt(3);
    const colStart = Math.floor(minX / dx) - 1;
    const colEnd = Math.ceil(maxX / dx) + 1;
    const rowStart = Math.floor(minY / dy) - 1;
    const rowEnd = Math.ceil(maxY / dy) + 1;

    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1.5;
    ctx.beginPath();

    for (let col = colStart; col <= colEnd; col++) {
      const cx = col * dx;
      const offsetY = (col & 1) ? dy * 0.5 : 0;
      for (let row = rowStart; row <= rowEnd; row++) {
        const cy = row * dy + offsetY;
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k;
          const px = cx + Math.cos(a) * size * 0.86;
          const py = cy + Math.sin(a) * size * 0.86;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      }
    }
    ctx.stroke();
  }

  drawStars(ctx, minX, maxX, minY, maxY) {
    for (const st of this.stars) {
      if (st.x < minX || st.x > maxX || st.y < minY || st.y > maxY) continue;
      const pulse = 0.55 + 0.45 * Math.sin(this.time * st.twinkle + st.x);
      ctx.fillStyle = `rgba(255, 255, 255, ${(st.alpha * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawOrbs(ctx, minX, maxX, minY, maxY) {
    for (const o of this.orbs) {
      if (o.x < minX || o.x > maxX || o.y < minY || o.y > maxY) continue;
      const pulse = 1 + Math.sin(this.time * 4.5 + o.phase) * 0.14;
      const r = o.r * pulse;

      // Soft outer halo (cheap semi-transparent circle — super fast at 120fps!)
      ctx.globalAlpha = o.fromSnake ? 0.34 : 0.22;
      ctx.fillStyle = o.color;
      ctx.beginPath();
      ctx.arc(o.x, o.y, r * 2.05, 0, Math.PI * 2);
      ctx.fill();

      // Core orb
      ctx.globalAlpha = 1;
      ctx.fillStyle = o.color;
      ctx.beginPath();
      ctx.arc(o.x, o.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Glossy highlight dot
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(o.x - r * 0.28, o.y - r * 0.28, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawPowerups(ctx, minX, maxX, minY, maxY) {
    for (const p of this.powerups) {
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
      const bob = Math.sin(this.time * 4 + p.phase) * 5;
      const py = p.y + bob;

      // Pulsing ring
      const ringR = p.r + 7 + Math.sin(this.time * 5 + p.phase) * 4;
      ctx.beginPath();
      ctx.arc(p.x, py, ringR, 0, Math.PI * 2);
      ctx.fillStyle = p.color + '33';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = p.color;
      ctx.stroke();

      // Inner badge
      ctx.beginPath();
      ctx.arc(p.x, py, p.r * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = '#151934';
      ctx.fill();

      ctx.font = '22px system-ui, Apple Color Emoji, Segoe UI Emoji, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.emoji, p.x, py + 1);
    }
  }

  drawSnake(ctx, s, minX, maxX, minY, maxY) {
    const segs = s.segments;
    const n = segs.length;
    if (n === 0) return;

    const baseR = s.radius;

    // Quick visibility check
    let anyVisible = false;
    const pad = baseR * 2.5;
    for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 12))) {
      const p = segs[i];
      if (p.x > minX - pad && p.x < maxX + pad && p.y > minY - pad && p.y < maxY + pad) {
        anyVisible = true;
        break;
      }
    }
    if (!anyVisible) return;

    // Boost aura
    if (s.boosting) {
      ctx.save();
      ctx.globalAlpha = 0.22 + 0.08 * Math.sin(this.time * 18);
      ctx.fillStyle = s.skin.glow || '#ffd93d';
      for (let i = n - 1; i >= 0; i -= 2) {
        const seg = segs[i];
        const taper = i > n - 6 ? (n - i) / 6 : 1;
        ctx.beginPath();
        ctx.arc(seg.x, seg.y, baseR * (1.35 * (0.55 + 0.45 * taper)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw segments from tail to head
    for (let i = n - 1; i >= 0; i--) {
      const seg = segs[i];
      if (seg.x < minX - pad || seg.x > maxX + pad || seg.y < minY - pad || seg.y > maxY + pad) {
        continue;
      }
      const taper = i > n - 7 ? 0.48 + 0.52 * ((n - i) / 7) : 1;
      const r = i === 0 ? baseR * 1.07 : baseR * taper;
      const color = getSegmentColor(s.skin, i, n, this.time);

      // Subtle shadow underneath
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.arc(seg.x, seg.y + r * 0.22, r, 0, Math.PI * 2);
      ctx.fill();

      // Main segment circle
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(seg.x, seg.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Pattern details (dots / stars)
      if (s.skin.type === 'dots' && i > 0 && i % 2 === 0) {
        ctx.fillStyle = s.skin.dotColor || 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.arc(seg.x + r * 0.25, seg.y - r * 0.15, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.skin.type === 'stars' && i % 3 === 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(seg.x + Math.sin(i) * r * 0.35, seg.y + Math.cos(i) * r * 0.35, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glossy top-left sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
      ctx.beginPath();
      ctx.arc(seg.x - r * 0.25, seg.y - r * 0.32, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head details
    const head = segs[0];
    const hr = baseR * 1.08;
    const cosA = Math.cos(s.angle);
    const sinA = Math.sin(s.angle);
    const perpX = -sinA;
    const perpY = cosA;

    // Cute periodic forked tongue
    const tongueCycle = (this.time * 1.6 + s.id * 1.3) % 4.5;
    if (tongueCycle < 0.45) {
      const ext = Math.sin((tongueCycle / 0.45) * Math.PI) * hr * 0.85;
      const baseX = head.x + cosA * hr * 0.85;
      const baseY = head.y + sinA * hr * 0.85;
      const tipX = baseX + cosA * ext;
      const tipY = baseY + sinA * ext;
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = Math.max(2, hr * 0.14);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(tipX, tipY);
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX + (cosA * 0.5 + perpX * 0.5) * hr * 0.32, tipY + (sinA * 0.5 + perpY * 0.5) * hr * 0.32);
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX + (cosA * 0.5 - perpX * 0.5) * hr * 0.32, tipY + (sinA * 0.5 - perpY * 0.5) * hr * 0.32);
      ctx.stroke();
    }

    // Unicorn horn
    if (s.skin.horn) {
      ctx.fillStyle = s.skin.horn;
      ctx.beginPath();
      ctx.moveTo(head.x + cosA * hr * 1.55, head.y + sinA * hr * 1.55);
      ctx.lineTo(head.x + cosA * hr * 0.6 + perpX * hr * 0.25, head.y + sinA * hr * 0.6 + perpY * hr * 0.25);
      ctx.lineTo(head.x + cosA * hr * 0.6 - perpX * hr * 0.25, head.y + sinA * hr * 0.6 - perpY * hr * 0.25);
      ctx.closePath();
      ctx.fill();
    }

    // Expressive Cartoon Eyes
    const eyeForward = hr * 0.36;
    const eyeSpread = hr * 0.48;
    const eyeR = hr * (s.boosting ? 0.36 : 0.31);
    const pupilR = eyeR * 0.54;
    const lookAngle = s.targetAngle;
    const lookDx = Math.cos(lookAngle) * eyeR * 0.32;
    const lookDy = Math.sin(lookAngle) * eyeR * 0.32;

    for (const side of [-1, 1]) {
      const ex = head.x + cosA * eyeForward + perpX * eyeSpread * side;
      const ey = head.y + sinA * eyeForward + perpY * eyeSpread * side;
      ctx.fillStyle = s.skin.eyeColor || '#ffffff';
      ctx.beginPath();
      ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#121528';
      ctx.beginPath();
      ctx.arc(ex + lookDx, ey + lookDy, pupilR, 0, Math.PI * 2);
      ctx.fill();

      // Tiny eye sparkle
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + lookDx - pupilR * 0.3, ey + lookDy - pupilR * 0.3, pupilR * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Magnet aura ring around head
    if (s.magnetTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(72, 219, 251, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(head.x, head.y, hr + 28 + Math.sin(this.time * 8) * 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Shield shimmer bubble
    if (s.hasShield) {
      const alpha = s.spawnShield > 0 && s.shieldTimer <= 0
        ? 0.35 + 0.25 * Math.sin(this.time * 14)
        : 0.55;
      ctx.save();
      ctx.strokeStyle = `rgba(107, 203, 119, ${alpha})`;
      ctx.fillStyle = `rgba(107, 203, 119, ${alpha * 0.22})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(head.x, head.y, hr + 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Golden Crown for #1 King!
    if (s.id === this.leaderId) {
      const bob = Math.sin(this.time * 6) * 2.5;
      const cy = head.y - hr - 15 + bob;
      ctx.save();
      ctx.translate(head.x, cy);
      ctx.fillStyle = '#ffd43b';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, 8);
      ctx.lineTo(-14, -6);
      ctx.lineTo(-5, 0);
      ctx.lineTo(0, -10);
      ctx.lineTo(5, 0);
      ctx.lineTo(14, -6);
      ctx.lineTo(12, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Name tag under head
    ctx.save();
    ctx.font = `700 ${s.isPlayer ? 15 : 13}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(8, 10, 24, 0.8)';
    const labelY = head.y + hr + 8;
    ctx.strokeText(s.name, head.x, labelY);
    ctx.fillStyle = s.isPlayer ? '#ffd93d' : 'rgba(255, 255, 255, 0.9)';
    ctx.fillText(s.name, head.x, labelY);
    ctx.restore();
  }

  drawMinimap() {
    const mctx = this.mctx;
    const size = this.minimap.width;
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 6;

    mctx.clearRect(0, 0, size, size);

    // Arena disc
    mctx.beginPath();
    mctx.arc(cx, cy, r, 0, Math.PI * 2);
    mctx.fillStyle = 'rgba(10, 14, 34, 0.72)';
    mctx.fill();
    mctx.lineWidth = 2;
    mctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    mctx.stroke();

    const scale = r / ARENA_RADIUS;

    // Powerups on minimap
    for (const p of this.powerups) {
      mctx.fillStyle = p.color;
      mctx.beginPath();
      mctx.arc(cx + p.x * scale, cy + p.y * scale, 2.6, 0, Math.PI * 2);
      mctx.fill();
    }

    // Bots
    for (const s of this.snakes) {
      if (!s.alive || s.isPlayer) continue;
      const mx = cx + s.x * scale;
      const my = cy + s.y * scale;
      const isKing = s.id === this.leaderId;
      mctx.fillStyle = isKing ? '#ffd43b' : 'rgba(255, 255, 255, 0.45)';
      mctx.beginPath();
      mctx.arc(mx, my, isKing ? 3.8 : 2.1, 0, Math.PI * 2);
      mctx.fill();
    }

    // Player dot (pulsing cyan/yellow)
    if (this.player && this.player.alive) {
      const px = cx + this.player.x * scale;
      const py = cy + this.player.y * scale;
      mctx.fillStyle = '#48dbfb';
      mctx.beginPath();
      mctx.arc(px, py, 4.5, 0, Math.PI * 2);
      mctx.fill();
      mctx.strokeStyle = '#ffffff';
      mctx.lineWidth = 1.8;
      mctx.stroke();
    }
  }
}
