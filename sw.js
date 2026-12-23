/* 가족 시간표 Service Worker — 오프라인/PWA 지원 */
const CACHE = 'family-timetable-v2';
const PRECACHE = [
  './',
  './index.html',
  './kids-plan-share.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './privacy.html'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  // GET 요청만 처리 (Firestore 쓰기 PATCH 등은 그대로 통과)
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 같은 출처(우리 사이트)만 처리.
  // Firebase/Firestore(firestore.googleapis.com), Google Fonts 등 외부 요청은 가로채지도, 캐시하지도 않음.
  if (url.origin !== self.location.origin) return;

  // 페이지 이동(HTML): 네트워크 우선, 오프라인이면 캐시로 대체
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req, { ignoreSearch: true });
          if (cached) return cached;
          return (await caches.match('./index.html')) || (await caches.match('./')) ||
            new Response('<!DOCTYPE html><meta charset="utf-8"><title>오프라인</title><p>인터넷에 연결되어 있지 않고 저장된 페이지도 없습니다.</p>', {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' }
            });
        })
    );
    return;
  }

  // 그 외 같은 출처 리소스(HTML/JS/CSS/이미지/매니페스트): 네트워크 우선, 실패 시 캐시
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req, { ignoreSearch: true });
        if (cached) return cached;
        return new Response('', { status: 504, statusText: 'Offline' });
      })
  );
});
