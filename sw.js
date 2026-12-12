const CACHE_NAME = 'ai-secretary-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json'
];
const CDN_ASSETS = [
  'https://cdn.tailwindcss.com'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_ASSETS);
    for (const url of CDN_ASSETS) {
      try {
        const res = await fetch(url, { mode: 'no-cors' });
        await cache.put(url, res);
      } catch (e) {
        // ข้ามหากยังไม่มีเน็ตตอนติดตั้งรอบแรก
      }
    }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
    );
    self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  // ไม่แคชการเรียก Gemini API
  if (url.hostname.includes('generativelanguage.googleapis.com')) {
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(event.request, { ignoreSearch: true });
    if (cached) return cached;

    try {
      const networkRes = await fetch(event.request);
      if (networkRes && (networkRes.status === 200 || networkRes.type === 'opaque')) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(event.request, networkRes.clone());
      }
      return networkRes;
    } catch (err) {
      if (event.request.mode === 'navigate') {
        return caches.match('./index.html');
      }
      return new Response('', { status: 503, statusText: 'Offline' });
    }
  })());
});