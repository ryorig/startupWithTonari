// 以前のサイトが端末に登録した Service Worker を片付けるためのファイル。
// 今のページは登録していない。古い保存データが残った端末で前のページが出続けないよう、
// 保存データを消して、自分の登録も外す。ファイルを消すと片付けが届かないので残しておく。
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('tonari-pwa-')) await caches.delete(key);
    }
    await self.registration.unregister();
  })());
});
