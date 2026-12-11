// Main entry point: connects GameEngine, Tablet Multitouch Controls, UI, Skin Preview & PWA
import { GameEngine } from './engine.js';
import { SKINS, getSegmentColor } from './skins.js';
import { sound } from './audio.js';

const canvas = document.getElementById('game-canvas');
const minimapCanvas = document.getElementById('minimap-canvas');
const previewCanvas = document.getElementById('skin-preview');
const pctx = previewCanvas.getContext('2d');

const hud = document.getElementById('hud');
const menuOverlay = document.getElementById('menu-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');

const hudLength = document.getElementById('hud-length');
const hudKills = document.getElementById('hud-kills');
const hudBest = document.getElementById('hud-best');
const hudPowerups = document.getElementById('hud-powerups');
const lbList = document.getElementById('lb-list');
const lbPlayerRank = document.getElementById('lb-player-rank');
const menuBestBadge = document.getElementById('menu-best-badge');
const steerHint = document.getElementById('steer-hint');

const btnSound = document.getElementById('btn-sound');
const btnFullscreen = document.getElementById('btn-fullscreen');
const btnPause = document.getElementById('btn-pause');
const btnBoost = document.getElementById('btn-boost');
const btnPlay = document.getElementById('btn-play');
const btnInstall = document.getElementById('btn-install');
const btnResume = document.getElementById('btn-resume');
const btnPauseMenu = document.getElementById('btn-pause-menu');
const btnRetry = document.getElementById('btn-retry');
const btnGoMenu = document.getElementById('btn-go-menu');

const playerNameInput = document.getElementById('player-name');
const skinsGrid = document.getElementById('skins-grid');
const previewSkinName = document.getElementById('preview-skin-name');

const joystickBase = document.getElementById('joystick-base');
const joystickKnob = document.getElementById('joystick-knob');

let previousBestBeforeRun = 0;
let controlMode = localStorage.getItem('weze_control') || 'joystick'; // 'joystick' | 'follow'

// Resize main canvas with crisp devicePixelRatio (capped at 2 for blazing 120fps on Tab S11 AMOLED)
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  canvas.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Initialize Game Engine
const engine = new GameEngine(canvas, minimapCanvas, {
  onHud: updateHud,
  onGameOver: showGameOver,
});

// Sync initial menu state
playerNameInput.value = engine.playerName;
menuBestBadge.textContent = `🏆 Rekord: ${engine.bestScore}`;
btnSound.textContent = sound.muted ? '🔇' : '🔊';

// Build Skins Grid
function buildSkinsGrid() {
  skinsGrid.innerHTML = '';
  for (const skin of SKINS) {
    const btn = document.createElement('button');
    btn.className = 'skin-btn' + (skin.id === engine.playerSkin.id ? ' selected' : '');
    btn.type = 'button';
    btn.dataset.skinId = skin.id;

    const swatch = document.createElement('div');
    swatch.className = 'skin-swatch';
    swatch.style.background = `linear-gradient(90deg, ${skin.colors.join(', ')})`;

    const lbl = document.createElement('span');
    lbl.className = 'skin-btn-label';
    lbl.textContent = `${skin.emoji} ${skin.name}`;

    btn.append(swatch, lbl);
    btn.addEventListener('click', () => {
      sound.playTap();
      engine.setPlayerSkin(skin.id);
      previewSkinName.textContent = `${skin.emoji} ${skin.name}`;
      document.querySelectorAll('.skin-btn').forEach((el) => {
        el.classList.toggle('selected', el.dataset.skinId === skin.id);
      });
    });
    skinsGrid.appendChild(btn);
  }
  previewSkinName.textContent = `${engine.playerSkin.emoji} ${engine.playerSkin.name}`;
}
buildSkinsGrid();

// Difficulty, Arena & Tablet Control pills
function syncPills() {
  document.querySelectorAll('#diff-picker .pill').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.diff === engine.difficultyKey);
  });
  document.querySelectorAll('#theme-picker .pill').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.theme === engine.theme.id);
  });
  document.querySelectorAll('#control-picker .pill').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.control === controlMode);
  });
}
syncPills();

document.querySelectorAll('#diff-picker .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playTap();
    engine.setDifficulty(btn.dataset.diff);
    syncPills();
  });
});

document.querySelectorAll('#theme-picker .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playTap();
    engine.setTheme(btn.dataset.theme);
    syncPills();
  });
});

document.querySelectorAll('#control-picker .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playTap();
    controlMode = btn.dataset.control === 'follow' ? 'follow' : 'joystick';
    localStorage.setItem('weze_control', controlMode);
    syncPills();
  });
});

playerNameInput.addEventListener('input', () => {
  engine.setPlayerName(playerNameInput.value);
});

// Live Skin Preview Animation in Menu
function renderSkinPreview(time) {
  if (menuOverlay.classList.contains('hidden')) return;
  const w = previewCanvas.width;
  const h = previewCanvas.height;
  pctx.clearRect(0, 0, w, h);

  const skin = engine.playerSkin;
  const count = 18;
  const baseR = 16;

  for (let i = count - 1; i >= 0; i--) {
    const t = i / (count - 1);
    const x = 250 - t * 192;
    const y = h / 2 + Math.sin(time * 3.8 - i * 0.45) * 14;
    const taper = i > count - 5 ? 0.52 + 0.48 * ((count - i) / 5) : 1;
    const r = i === 0 ? baseR * 1.12 : baseR * taper;

    pctx.fillStyle = 'rgba(0,0,0,0.28)';
    pctx.beginPath();
    pctx.arc(x, y + 4, r, 0, Math.PI * 2);
    pctx.fill();

    pctx.fillStyle = getSegmentColor(skin, i, count, time);
    pctx.beginPath();
    pctx.arc(x, y, r, 0, Math.PI * 2);
    pctx.fill();

    pctx.fillStyle = 'rgba(255,255,255,0.22)';
    pctx.beginPath();
    pctx.arc(x - r * 0.25, y - r * 0.3, r * 0.4, 0, Math.PI * 2);
    pctx.fill();
  }

  // Head eyes facing right
  const hx = 250;
  const hy = h / 2 + Math.sin(time * 3.8) * 14;
  const hr = baseR * 1.12;
  for (const side of [-1, 1]) {
    const ex = hx + hr * 0.35;
    const ey = hy + side * hr * 0.44;
    pctx.fillStyle = skin.eyeColor || '#fff';
    pctx.beginPath();
    pctx.arc(ex, ey, hr * 0.32, 0, Math.PI * 2);
    pctx.fill();
    pctx.fillStyle = '#121528';
    pctx.beginPath();
    pctx.arc(ex + 2.2, ey, hr * 0.17, 0, Math.PI * 2);
    pctx.fill();
  }
}

// HUD Updates
function updateHud(data) {
  hudLength.textContent = data.length;
  hudKills.textContent = data.kills;
  hudBest.textContent = data.best;

  // Active power-ups chips
  const chips = [];
  if (data.powerups.magnet > 0) chips.push(`<span class="pu-chip">🧲 ${Math.ceil(data.powerups.magnet)}s</span>`);
  if (data.powerups.double > 0) chips.push(`<span class="pu-chip">⭐ 2x ${Math.ceil(data.powerups.double)}s</span>`);
  if (data.powerups.shield > 0) chips.push(`<span class="pu-chip">🛡️ ${Math.ceil(data.powerups.shield)}s</span>`);
  hudPowerups.innerHTML = chips.join('');

  // Top 5 leaderboard
  lbList.innerHTML = data.top5
    .map((row) => {
      const medal = row.rank === 1 ? '👑' : `${row.rank}.`;
      return `<li class="lb-item${row.isPlayer ? ' me' : ''}">
        <span class="lb-name">${medal} ${escapeHtml(row.name)}</span>
        <span class="lb-score">${row.length}</span>
      </li>`;
    })
    .join('');

  if (data.rank) {
    lbPlayerRank.textContent = `Twoje miejsce: #${data.rank} / ${data.total}`;
  } else {
    lbPlayerRank.textContent = '';
  }
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// Start / Pause / Game Over flow
let steerHintTimer = null;

function beginPlay() {
  sound.playTap();
  engine.setPlayerName(playerNameInput.value);
  previousBestBeforeRun = engine.bestScore;

  menuOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');
  hud.classList.remove('hidden');
  btnPause.classList.remove('hidden');

  steerHint.textContent = controlMode === 'follow'
    ? '👆 Przytrzymaj palec lub rysik, wąż podąży za nim'
    : '🕹️ Przesuń lewym kciukiem, aby sterować';
  steerHint.classList.remove('fade');
  clearTimeout(steerHintTimer);
  steerHintTimer = setTimeout(() => steerHint.classList.add('fade'), 4500);

  engine.startGame();
  resetJoystickIdle();
}

function showGameOver(stats) {
  hud.classList.add('hidden');
  btnPause.classList.add('hidden');
  hideJoystick();
  setBoost(false);

  document.getElementById('go-score').textContent = stats.score;
  document.getElementById('go-kills').textContent = stats.kills;
  document.getElementById('go-best').textContent = stats.best;
  document.getElementById('go-reason').textContent = `Zatrzymał Cię: ${stats.killerName}`;

  const isNewBest = stats.score > previousBestBeforeRun && stats.score > 0;
  document.getElementById('go-new-best').classList.toggle('hidden', !isNewBest);
  menuBestBadge.textContent = `🏆 Rekord: ${stats.best}`;

  gameoverOverlay.classList.remove('hidden');
}

function openMenu() {
  sound.playTap();
  hud.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');
  btnPause.classList.add('hidden');
  hideJoystick();
  setBoost(false);
  menuBestBadge.textContent = `🏆 Rekord: ${engine.bestScore}`;
  menuOverlay.classList.remove('hidden');
  engine.returnToMenu();
}

btnPlay.addEventListener('click', beginPlay);
btnRetry.addEventListener('click', beginPlay);
btnGoMenu.addEventListener('click', openMenu);
btnPauseMenu.addEventListener('click', openMenu);

btnPause.addEventListener('click', () => {
  sound.playTap();
  if (engine.mode === 'playing') {
    engine.pause();
    pauseOverlay.classList.remove('hidden');
    hideJoystick();
    setBoost(false);
  } else if (engine.mode === 'paused') {
    engine.resume();
    pauseOverlay.classList.add('hidden');
  }
});

btnResume.addEventListener('click', () => {
  sound.playTap();
  pauseOverlay.classList.add('hidden');
  engine.resume();
  resetJoystickIdle();
});

btnSound.addEventListener('click', () => {
  const muted = sound.toggleMute();
  btnSound.textContent = muted ? '🔇' : '🔊';
});

btnFullscreen.addEventListener('click', () => {
  sound.playTap();
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
});

// Auto-pause if app goes to background (tablet screen lock / app switch)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && engine.mode === 'playing') {
    engine.pause();
    pauseOverlay.classList.remove('hidden');
    hideJoystick();
    setBoost(false);
  }
});

// =========================================================================
// TABLET MULTITOUCH & S PEN CONTROLS (Dynamic Joystick / Follow-Finger + Boost)
// =========================================================================
let steerPointerId = null;
let joyOriginX = 0;
let joyOriginY = 0;
const JOY_MAX_R = 50;

// Prevent long-press context menu on Android tablets
window.addEventListener('contextmenu', (e) => e.preventDefault());

function getRestingJoystickPos() {
  const margin = window.innerWidth < 720 ? 86 : 104;
  return {
    x: margin,
    y: window.innerHeight - margin,
  };
}

function resetJoystickIdle() {
  steerPointerId = null;
  if (engine.mode === 'playing' && controlMode === 'joystick') {
    const rest = getRestingJoystickPos();
    joyOriginX = rest.x;
    joyOriginY = rest.y;
    joystickBase.style.left = `${rest.x}px`;
    joystickBase.style.top = `${rest.y}px`;
    joystickKnob.style.transform = 'translate(0px, 0px)';
    joystickBase.classList.remove('hidden', 'active');
    joystickBase.classList.add('idle');
  } else {
    joystickBase.classList.add('hidden');
    joystickBase.classList.remove('active', 'idle');
  }
}

function showJoystickActive(x, y) {
  joyOriginX = x;
  joyOriginY = y;
  joystickBase.style.left = `${x}px`;
  joystickBase.style.top = `${y}px`;
  joystickKnob.style.transform = 'translate(0px, 0px)';
  joystickBase.classList.remove('hidden', 'idle');
  joystickBase.classList.add('active');
  steerHint.classList.add('fade');
}

function updateJoystick(x, y) {
  let dx = x - joyOriginX;
  let dy = y - joyOriginY;
  const dist = Math.hypot(dx, dy);

  if (dist > 5) {
    const angle = Math.atan2(dy, dx);
    engine.inputAngle = angle;

    // Dynamic follow: if thumb slides past outer ring, pull the joystick base along
    // so reversing direction is instant without dragging back across the screen!
    if (dist > JOY_MAX_R) {
      joyOriginX = x - Math.cos(angle) * JOY_MAX_R;
      joyOriginY = y - Math.sin(angle) * JOY_MAX_R;
      joystickBase.style.left = `${joyOriginX}px`;
      joystickBase.style.top = `${joyOriginY}px`;
      dx = x - joyOriginX;
      dy = y - joyOriginY;
    }

    const clamped = Math.min(Math.hypot(dx, dy), JOY_MAX_R);
    joystickKnob.style.transform = `translate(${Math.cos(angle) * clamped}px, ${Math.sin(angle) * clamped}px)`;
  } else {
    joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
}

function updateFollowFinger(x, y) {
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  const dx = x - cx;
  const dy = y - cy;
  if (Math.hypot(dx, dy) > 10) {
    engine.inputAngle = Math.atan2(dy, dx);
  }
  steerHint.classList.add('fade');
}

function hideJoystick() {
  steerPointerId = null;
  joystickBase.classList.add('hidden');
  joystickBase.classList.remove('active', 'idle');
}

function setBoost(active) {
  engine.inputBoost = Boolean(active);
  btnBoost.classList.toggle('active', Boolean(active));
}

window.addEventListener('resize', () => {
  if (steerPointerId === null && engine.mode === 'playing') {
    resetJoystickIdle();
  }
});

// Boost button multitouch pointer handling (works independently of steering thumb)
let boostPointerId = null;
btnBoost.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  boostPointerId = e.pointerId;
  btnBoost.setPointerCapture?.(e.pointerId);
  setBoost(true);
});

const endBoostPointer = (e) => {
  if (e.pointerId === boostPointerId) {
    boostPointerId = null;
    setBoost(false);
  }
};
btnBoost.addEventListener('pointerup', endBoostPointer);
btnBoost.addEventListener('pointercancel', endBoostPointer);

// Canvas pointer handling — unified touch / S Pen / drag steering (no mouse-hover steering!)
canvas.addEventListener('pointerdown', (e) => {
  if (engine.mode !== 'playing') return;
  if (steerPointerId !== null) return;
  e.preventDefault();
  steerPointerId = e.pointerId;
  canvas.setPointerCapture?.(e.pointerId);

  if (controlMode === 'follow') {
    updateFollowFinger(e.clientX, e.clientY);
  } else {
    showJoystickActive(e.clientX, e.clientY);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (engine.mode !== 'playing') return;
  if (e.pointerId !== steerPointerId) return;

  if (controlMode === 'follow') {
    updateFollowFinger(e.clientX, e.clientY);
  } else {
    updateJoystick(e.clientX, e.clientY);
  }
});

const endCanvasPointer = (e) => {
  if (e.pointerId === steerPointerId) {
    resetJoystickIdle();
  }
};
canvas.addEventListener('pointerup', endCanvasPointer);
canvas.addEventListener('pointercancel', endCanvasPointer);

// Keyboard support (PC / Bluetooth keyboard on tablet)
const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (document.activeElement === playerNameInput) return;
  keys.add(e.code);
  if (e.code === 'Space' && engine.mode === 'playing') {
    e.preventDefault();
    setBoost(true);
  }
  if (e.code === 'Escape' && (engine.mode === 'playing' || engine.mode === 'paused')) {
    btnPause.click();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'Space') setBoost(false);
});

function pollKeyboardSteering() {
  if (engine.mode !== 'playing') return;
  let kx = 0;
  let ky = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) kx -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) kx += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) ky -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) ky += 1;
  if (kx !== 0 || ky !== 0) {
    engine.inputAngle = Math.atan2(ky, kx);
  }
}

// =========================================================================
// PWA INSTALL PROMPT & SERVICE WORKER
// =========================================================================
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  btnInstall.classList.remove('hidden');
});

btnInstall.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  sound.playTap();
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  btnInstall.classList.add('hidden');
});

window.addEventListener('appinstalled', () => {
  btnInstall.classList.add('hidden');
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// =========================================================================
// MAIN ANIMATION LOOP (Delta-time for smooth 60Hz & 120Hz Tab S11 screens)
// =========================================================================
let lastTs = performance.now();
function loop(ts) {
  const dt = (ts - lastTs) / 1000;
  lastTs = ts;

  pollKeyboardSteering();
  engine.update(dt);
  engine.render();
  renderSkinPreview(ts / 1000);

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
