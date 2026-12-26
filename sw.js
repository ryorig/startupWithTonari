const CACHE_NAME = 'tonari-pwa-v84';

const APP_SHELL = [
  './',
  './index.html',
  './company.html',
  './projects.html',
  './news.html',
  './news.css?v=20261225',
  './news.js?v=20261225',
  './guide.html',
  './faq.html',
  './about.html',
  './lp.css?v=20261226',
  './fonts.css?v=20261225',
  './lp.js?v=20261225',
  './deck.css?v=1',
  './deck.js?v=1',
  './arrow3d.js?v=20261226',
  './assets/lp/fonts/noto-sans-jp-800-arrow-labels.woff',
  './portfolio-kidssafe.html',
  './portfolio-paravellum.html',
  './portfolio-sora-no-tokei.html',
  './privacy.html',
  './styles.css?v=20261225',
  './manifest.webmanifest',
  './assets/lp/fonts/tonari-jp-0.woff2',
  './assets/lp/header-logo.webp',
  './assets/favicon.png',
  './assets/favicon-192.png',
  './assets/favicon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match(request).then(cached => cached || caches.match('./index.html')))
    );
    return;
  }

  // ニュースの記事データは、常に新しいものを優先する
  if (url.pathname.startsWith('/news/')) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  event.respondWith(
    caches.match(request)
      .then(cached => cached || fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }))
  );
});
