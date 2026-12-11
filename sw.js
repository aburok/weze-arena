// Offline Service Worker for Domowa Konsolka PWA (all 5 games cached offline, network-first)
const CACHE_NAME = 'gry-arena-v4';
const ASSETS = [
  './',
  './index.html',
  './weze.html',
  './cymbergaj.html',
  './czolgi.html',
  './refleks.html',
  './pilkarzyki.html',
  './styles.css',
  './arcade.css',
  './manifest.json',
  './js/app.js',
  './js/engine.js',
  './js/skins.js',
  './js/audio.js',
  './js/cymbergaj.js',
  './js/czolgi.js',
  './js/refleks.js',
  './js/pilkarzyki.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((resp) => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return resp;
      })
      .catch(() => caches.match(event.request).then((c) => c || caches.match('./index.html')))
  );
});
