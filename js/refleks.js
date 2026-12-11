// ⚡ Pojedynek Refleksu (Reflex Battle) — 4 Mini-Challenges, 2P Multi-touch & Bot AI
import { sound } from './audio.js';

const scoreP1El = document.getElementById('score-p1');
const scoreP2El = document.getElementById('score-p2');
const zscoreP1El = document.getElementById('zscore-p1');
const zscoreP2El = document.getElementById('zscore-p2');
const zmsgP1El = document.getElementById('zmsg-p1');
const zmsgP2El = document.getElementById('zmsg-p2');
const zoneP1 = document.getElementById('zone-p1');
const zoneP2 = document.getElementById('zone-p2');
const labelP2 = document.getElementById('label-p2');
const hintP2 = document.getElementById('hint-p2');

const stage = document.getElementById('center-stage');
const stageRule = document.getElementById('stage-rule');
const stageVisual = document.getElementById('stage-visual');
const stageSub = document.getElementById('stage-sub');

const menuOverlay = document.getElementById('menu-overlay');
const winOverlay = document.getElementById('win-overlay');
const winnerBadge = document.getElementById('winner-badge');
const winScoreText = document.getElementById('win-score-text');
const winBestMs = document.getElementById('win-best-ms');
const botDiffGroup = document.getElementById('bot-diff-group');

const btnSound = document.getElementById('btn-sound');
const btnFullscreen = document.getElementById('btn-fullscreen');
const btnRestart = document.getElementById('btn-restart');
const btnStart = document.getElementById('btn-start');
const btnRematch = document.getElementById('btn-rematch');
const btnBackMenu = document.getElementById('btn-back-menu');

const WIN_POINTS = 7;
const EMOJIS = ['🦖', '🦊', '🐼', '🦄', '🍕', '🍉', '🚀', '⚽', '🐶', '🐙', '🍓', '🐸'];

let gameMode = '2p';
let botDiff = 'easy';
let challengeKind = 'mix'; // 'mix' | 'green'

let scores = [0, 0];
let fastestMs = Infinity;
let state = 'menu'; // 'menu' | 'waiting' | 'go' | 'between' | 'win'
let goTimestamp = 0;
let roundType = 'green';
let targetEmoji = '🍕';
let stepTimeout = null;
let botTimeout = null;

function clearTimers() {
  clearTimeout(stepTimeout);
  clearTimeout(botTimeout);
}

function updateScores() {
  scoreP1El.textContent = scores[0];
  scoreP2El.textContent = scores[1];
  zscoreP1El.textContent = scores[0];
  zscoreP2El.textContent = scores[1];
}

function clearFlashes() {
  zoneP1.classList.remove('flash-win', 'flash-fail');
  zoneP2.classList.remove('flash-win', 'flash-fail');
  zmsgP1El.textContent = '';
  zmsgP2El.textContent = '';
  stage.classList.remove('go', 'trap');
}

function startMatch() {
  clearTimers();
  scores = [0, 0];
  fastestMs = Infinity;
  updateScores();
  clearFlashes();

  labelP2.textContent = gameMode === 'bot' ? '🤖 BOT' : 'CZERWONY';
  hintP2.textContent = gameMode === 'bot' ? 'Bot czuwa...' : '👆 Klepnij swoją połowę!';

  menuOverlay.classList.add('hidden');
  winOverlay.classList.add('hidden');
  sound.playWhistle();
  scheduleNextRound(650);
}

function scheduleNextRound(delayMs) {
  clearTimers();
  state = 'between';
  stepTimeout = setTimeout(() => startRound(), delayMs);
}

function scheduleBotReaction() {
  if (gameMode !== 'bot') return;
  const ranges = {
    easy: [520, 820],
    normal: [340, 560],
    hard: [220, 380],
  }[botDiff];
  const ms = ranges[0] + Math.random() * (ranges[1] - ranges[0]);
  botTimeout = setTimeout(() => {
    if (state === 'go') handleTap(1);
  }, ms);
}

function startRound() {
  clearTimers();
  clearFlashes();
  state = 'waiting';

  const types = challengeKind === 'green'
    ? ['green']
    : ['green', 'pair', 'find', 'math'];
  roundType = types[Math.floor(Math.random() * types.length)];

  if (roundType === 'green') {
    stageRule.textContent = '🟢 ZIELONE ŚWIATŁO';
    stageVisual.textContent = '🔴';
    stageSub.textContent = 'Czekaj na zielone...';
    runGreenSequence(0);
  } else if (roundType === 'pair') {
    stageRule.textContent = '🐾 TAKA SAMA PARA!';
    stageVisual.textContent = '❓  ❓';
    stageSub.textContent = 'Kliknij TYLKO gdy oba są takie same!';
    stepTimeout = setTimeout(() => runPairStep(0), 1100);
  } else if (roundType === 'find') {
    targetEmoji = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
    stageRule.textContent = `🎯 ZŁAP ${targetEmoji}!`;
    stageVisual.textContent = '👀';
    stageSub.textContent = `Kliknij TYLKO gdy zobaczysz ${targetEmoji}`;
    stepTimeout = setTimeout(() => runFindStep(0), 1150);
  } else if (roundType === 'math') {
    stageRule.textContent = '🧮 SZYBKA PRAWDA!';
    stageVisual.textContent = '🤔';
    stageSub.textContent = 'Kliknij TYLKO gdy wynik jest DOBRY!';
    stepTimeout = setTimeout(() => runMathStep(0), 1150);
  }
}

function runGreenSequence(trapsShown) {
  const waitMs = 1100 + Math.random() * 1900;
  stepTimeout = setTimeout(() => {
    // Occasional funny trap (bomb or yellow light) to keep kids alert!
    if (trapsShown === 0 && Math.random() < 0.32) {
      stage.classList.add('trap');
      stageVisual.textContent = Math.random() < 0.5 ? '💣' : '🟡';
      stageSub.textContent = 'PUŁAPKA! NIE KLIKAJ!';
      sound.playTap();
      stepTimeout = setTimeout(() => {
        stage.classList.remove('trap');
        stageVisual.textContent = '🔴';
        stageSub.textContent = 'Czekaj na zielone...';
        runGreenSequence(1);
      }, 900);
      return;
    }

    // GO!
    state = 'go';
    goTimestamp = performance.now();
    stage.classList.add('go');
    stageVisual.textContent = '🟢';
    stageSub.textContent = 'TERAZ!! KLIKAJ!';
    sound.playPowerup();
    scheduleBotReaction();
  }, waitMs);
}

function runPairStep(attempt) {
  const isMatch = attempt >= 3 || (attempt >= 1 && Math.random() < 0.45);
  const a = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
  let b = a;
  if (!isMatch) {
    while (b === a) b = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
  }

  stageVisual.textContent = `${a}   ${b}`;
  if (isMatch) {
    state = 'go';
    goTimestamp = performance.now();
    stage.classList.add('go');
    stageSub.textContent = 'PARA!! KLIKAJ!';
    sound.playTap();
    scheduleBotReaction();
  } else {
    state = 'waiting';
    stage.classList.remove('go');
    stageSub.textContent = 'Różne — nie klikaj!';
    sound.playTap();
    stepTimeout = setTimeout(() => runPairStep(attempt + 1), 1050 + Math.random() * 350);
  }
}

function runFindStep(attempt) {
  const isTarget = attempt >= 3 || (attempt >= 1 && Math.random() < 0.42);
  let shown = targetEmoji;
  if (!isTarget) {
    while (shown === targetEmoji) shown = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
  }
  stageVisual.textContent = shown;
  if (isTarget) {
    state = 'go';
    goTimestamp = performance.now();
    stage.classList.add('go');
    stageSub.textContent = `JEST ${targetEmoji}!! KLIKAJ!`;
    sound.playTap();
    scheduleBotReaction();
  } else {
    state = 'waiting';
    stageSub.textContent = `To nie ${targetEmoji} — czekaj!`;
    sound.playTap();
    stepTimeout = setTimeout(() => runFindStep(attempt + 1), 950 + Math.random() * 350);
  }
}

function runMathStep(attempt) {
  const isTrue = attempt >= 2 || Math.random() < 0.5;
  const a = 2 + Math.floor(Math.random() * 9);
  const b = 2 + Math.floor(Math.random() * 9);
  const real = a + b;
  const shown = isTrue ? real : real + (Math.random() < 0.5 ? 1 : -1);

  stageVisual.textContent = `${a} + ${b} = ${shown}`;
  if (isTrue) {
    state = 'go';
    goTimestamp = performance.now();
    stage.classList.add('go');
    stageSub.textContent = 'PRAWDA! KLIKAJ!';
    sound.playTap();
    scheduleBotReaction();
  } else {
    state = 'waiting';
    stageSub.textContent = 'Fałsz — nie klikaj!';
    sound.playTap();
    stepTimeout = setTimeout(() => runMathStep(attempt + 1), 1600);
  }
}

function handleTap(side) {
  if (state !== 'waiting' && state !== 'go') return;
  if (gameMode === 'bot' && side === 1 && state === 'waiting') return;
  clearTimers();

  const other = side === 0 ? 1 : 0;
  const myZone = side === 0 ? zoneP1 : zoneP2;
  const otherZone = side === 0 ? zoneP2 : zoneP1;
  const myMsg = side === 0 ? zmsgP1El : zmsgP2El;
  const otherMsg = side === 0 ? zmsgP2El : zmsgP1El;

  if (state === 'go') {
    const ms = Math.round(performance.now() - goTimestamp);
    if (side === 0 || gameMode === '2p') {
      fastestMs = Math.min(fastestMs, ms);
    }
    scores[side] += 1;
    updateScores();
    sound.playGoal();
    myZone.classList.add('flash-win');
    myMsg.textContent = `⚡ +1 PUNKT (${ms} ms!)`;
    otherMsg.textContent = 'Za wolno!';
    stageSub.textContent = `${side === 0 ? 'Niebieski' : (gameMode === 'bot' ? 'Bot' : 'Czerwony')} szybszy: ${ms} ms!`;
  } else {
    // Falstart!
    scores[other] += 1;
    updateScores();
    sound.playBuzz();
    myZone.classList.add('flash-fail');
    otherZone.classList.add('flash-win');
    myMsg.textContent = '❌ FALSTART!';
    otherMsg.textContent = '🎁 +1 PUNKT!';
    stage.classList.add('trap');
    stageSub.textContent = 'Za wcześnie! Punkt dla przeciwnika!';
  }

  state = 'between';
  if (scores[0] >= WIN_POINTS || scores[1] >= WIN_POINTS) {
    stepTimeout = setTimeout(finishMatch, 1100);
  } else {
    scheduleNextRound(1450);
  }
}

function finishMatch() {
  clearTimers();
  state = 'win';
  sound.playWinFanfare();
  const p1Won = scores[0] > scores[1];
  winnerBadge.className = 'winner-banner ' + (p1Won ? 'winner-p1' : 'winner-p2');
  winnerBadge.textContent = p1Won
    ? '🏆 Wygrywa Niebieski!'
    : (gameMode === 'bot' ? '🤖 Wygrywa Bot!' : '🏆 Wygrywa Czerwony!');
  winScoreText.textContent = `${scores[0]} : ${scores[1]}`;
  winBestMs.textContent = Number.isFinite(fastestMs)
    ? `⚡ Najszybsza reakcja w meczu: ${fastestMs} ms!`
    : 'Błyskawiczny refleks!';
  winOverlay.classList.remove('hidden');
}

// Instant pointerdown response (0ms touch latency!)
window.addEventListener('contextmenu', (e) => e.preventDefault());

zoneP1.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  handleTap(0);
});

zoneP2.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (gameMode === 'bot') return;
  handleTap(1);
});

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
  clearTimers();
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

document.querySelectorAll('#kind-pills .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playTap();
    challengeKind = btn.dataset.kind;
    document.querySelectorAll('#kind-pills .pill').forEach((b) => b.classList.toggle('selected', b === btn));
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
