// sw.js — Service Worker (Cache-First, offline support)
"use strict";

const CACHE_VERSION = "kp-v10";
const CACHE_FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/styl.css",
  "./js/db.js",
  "./js/ikony.js",
  "./js/linki.js",
  "./js/gpx.js",
  "./js/widok-dzis.js",
  "./js/widok-rezerwacje.js",
  "./js/widok-pamietaj.js",
  "./js/widok-trasy.js",
  "./js/app.js",
  "./ikony/icon-192.png",
  "./ikony/icon-512.png"
];

// Install — zapisz pliki do cache
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => {
      return cache.addAll(CACHE_FILES);
    })
  );
  self.skipWaiting();
});

// Activate — wyczyść stare wersje cache
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_VERSION) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch — strategia Cache-First
self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request).then((response) => {
        // Zapisz nowe odpowiedzi do cache (tylko GET)
        if (event.request.method === "GET" && response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_VERSION).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return response;
      });
    })
  );
});
