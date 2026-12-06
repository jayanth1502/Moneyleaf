/*
 * Moneyleaf
 * Service worker: keeps the app working offline.
 * Bump CACHE when you change any file so phones pick up the new version.
 *
 * Copyright (c) 2026 SJ. All rights reserved.
 */

const CACHE = 'moneyleaf-v10';
const FILES = [
  './',
  'index.html',
  'app.js',
  'style.css',
  'jszip.min.js',
  'jspdf.min.js',
  'jspdf-autotable.min.js',
  'pdf-fonts.js',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok && new URL(e.request.url).origin === location.origin) {
          const cp = r.clone();
          caches.open(CACHE).then((c) => c.put(e.request, cp));
        }
        return r;
      })
      .catch(() =>
        caches
          .match(e.request, { ignoreSearch: true })
          .then((r) => r || caches.match('index.html')),
      ),
  );
});
