// Snake skins & arena themes — all free, kid-friendly, vibrant

export const SKINS = [
  {
    id: 'rainbow',
    name: 'Tęcza',
    emoji: '🌈',
    type: 'rainbow',
    colors: ['#ff4f8b', '#ff914d', '#ffd93d', '#6bcb77', '#4d96ff', '#a66cff'],
    glow: '#ffd93d',
    eyeColor: '#ffffff',
    belly: 'rgba(255,255,255,0.28)',
  },
  {
    id: 'dragon',
    name: 'Smok',
    emoji: '🐉',
    type: 'scales',
    colors: ['#16c79a', '#11998e', '#0e7c7b', '#ffd166'],
    glow: '#16c79a',
    eyeColor: '#fff5b8',
    crest: '#ffd166',
  },
  {
    id: 'cosmos',
    name: 'Kosmos',
    emoji: '🚀',
    type: 'stars',
    colors: ['#5f27cd', '#341f97', '#00d2d3', '#a29bfe'],
    glow: '#00d2d3',
    eyeColor: '#e0ffff',
  },
  {
    id: 'bee',
    name: 'Pszczółka',
    emoji: '🐝',
    type: 'stripes',
    colors: ['#ffd93d', '#ffd93d', '#222639', '#222639'],
    glow: '#ffd93d',
    eyeColor: '#ffffff',
  },
  {
    id: 'unicorn',
    name: 'Jednorożec',
    emoji: '🦄',
    type: 'rainbow',
    colors: ['#ff9ff3', '#feca57', '#48dbfb', '#c8d6e5', '#ff9ff3'],
    glow: '#ff9ff3',
    eyeColor: '#ffffff',
    horn: '#ffd93d',
  },
  {
    id: 'watermelon',
    name: 'Arbuz',
    emoji: '🍉',
    type: 'dots',
    colors: ['#ff5e7e', '#ff3b6b', '#2ecc71'],
    dotColor: '#1b1e2e',
    glow: '#ff5e7e',
    eyeColor: '#ffffff',
  },
  {
    id: 'fire',
    name: 'Ogień',
    emoji: '🔥',
    type: 'gradient',
    colors: ['#ff2e63', '#ff6b35', '#ffd93d', '#ff6b35'],
    glow: '#ff6b35',
    eyeColor: '#fff6cc',
  },
  {
    id: 'ice',
    name: 'Lód',
    emoji: '❄️',
    type: 'gradient',
    colors: ['#74ebd5', '#48dbfb', '#dff9fb', '#0abde3'],
    glow: '#48dbfb',
    eyeColor: '#ffffff',
  },
  {
    id: 'tiger',
    name: 'Tygrys',
    emoji: '🐯',
    type: 'stripes',
    colors: ['#ff9f43', '#ff9f43', '#ff7f00', '#2c2c38'],
    glow: '#ff9f43',
    eyeColor: '#fff8d6',
  },
  {
    id: 'candy',
    name: 'Żelka',
    emoji: '🍬',
    type: 'stripes',
    colors: ['#ff6b9d', '#7bed9f', '#70a1ff', '#ffeaa7'],
    glow: '#ff6b9d',
    eyeColor: '#ffffff',
  },
  {
    id: 'dino',
    name: 'Dino',
    emoji: '🦖',
    type: 'dots',
    colors: ['#7bed9f', '#2ed573', '#26de81'],
    dotColor: '#1e8449',
    glow: '#2ed573',
    eyeColor: '#ffffff',
  },
  {
    id: 'robot',
    name: 'Robot',
    emoji: '🤖',
    type: 'stripes',
    colors: ['#00d2d3', '#576574', '#c8d6e5', '#576574'],
    glow: '#00d2d3',
    eyeColor: '#7ef9ff',
  },
];

export const THEMES = [
  {
    id: 'cosmos',
    name: 'Kosmos',
    emoji: '🌌',
    bg: '#0c1026',
    bgOuter: '#060814',
    grid: 'rgba(116, 143, 252, 0.09)',
    gridAccent: 'rgba(0, 210, 211, 0.14)',
    border: '#ff4f8b',
    borderGlow: 'rgba(255, 79, 139, 0.35)',
    stars: true,
  },
  {
    id: 'meadow',
    name: 'Łąka',
    emoji: '🌿',
    bg: '#132a1e',
    bgOuter: '#0a1811',
    grid: 'rgba(134, 239, 172, 0.09)',
    gridAccent: 'rgba(253, 224, 71, 0.12)',
    border: '#fbbf24',
    borderGlow: 'rgba(251, 191, 36, 0.35)',
    stars: false,
  },
  {
    id: 'neon',
    name: 'Neon',
    emoji: '⚡',
    bg: '#140c24',
    bgOuter: '#090412',
    grid: 'rgba(232, 121, 249, 0.10)',
    gridAccent: 'rgba(56, 189, 248, 0.14)',
    border: '#38bdf8',
    borderGlow: 'rgba(56, 189, 248, 0.38)',
    stars: true,
  },
];

export const BOT_NAMES = [
  'Smok', 'Błysk', 'Tęcza', 'Rakieta', 'Kropek', 'Dino',
  'Misia', 'Groszek', 'Tygrys', 'Żelka', 'Kosmos', 'Bąbel',
  'Ninja', 'Piorun', 'Kajtek', 'Zuzia', 'Leo', 'Fala',
  'Iskra', 'Maja', 'Kometka', 'Gacek', 'Lisek', 'Pimpek',
  'Bursztyn', 'Chmurka', 'Szyszka', 'Młotek', 'Cukierek', 'Sowa'
];

export function getSkinById(id) {
  return SKINS.find((s) => s.id === id) || SKINS[0];
}

export function getThemeById(id) {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function getSegmentColor(skin, segIndex, totalSegs, time = 0) {
  const cols = skin.colors;
  if (skin.type === 'rainbow' || skin.type === 'gradient') {
    const speed = skin.type === 'rainbow' ? 0.8 : 0.3;
    const pos = ((segIndex * 0.18 - time * speed) % cols.length + cols.length) % cols.length;
    const i1 = Math.floor(pos);
    const i2 = (i1 + 1) % cols.length;
    const f = pos - i1;
    const [r1, g1, b1] = hexToRgb(cols[i1]);
    const [r2, g2, b2] = hexToRgb(cols[i2]);
    const r = Math.round(r1 + (r2 - r1) * f);
    const g = Math.round(g1 + (g2 - g1) * f);
    const b = Math.round(b1 + (b2 - b1) * f);
    return `rgb(${r},${g},${b})`;
  }
  if (skin.type === 'stripes') {
    const idx = Math.floor(segIndex / 2) % cols.length;
    return cols[idx];
  }
  if (skin.type === 'watermelon' || skin.type === 'dots') {
    if (segIndex === 0) return cols[2] || cols[0];
    return cols[segIndex % 2];
  }
  if (skin.type === 'scales') {
    return cols[segIndex % 3];
  }
  // stars or default
  return cols[Math.floor(segIndex / 3) % cols.length];
}
