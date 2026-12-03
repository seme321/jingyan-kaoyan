const CACHE_NAME = 'jingyan-multi-v48';
const PRECACHE_URLS = [
  './',
  './index.html',
  './icon.svg',
  './manifest.webmanifest',
  './data/courses.json',
  './data/announcements.json',
  './data/guestbook.json',
  './data/workshop.json',
  './mascot/hero.webp',
  './mascot/think.webp',
  './mascot/cheer.webp',
  './mascot/study.webp',
  './mascot/gemini.webp',
];

async function precacheCourseBundles(cache) {
  try {
    let coursesResp = await cache.match('./data/courses.json');
    if (!coursesResp) {
      coursesResp = await fetch('./data/courses.json');
      if (coursesResp && coursesResp.ok) {
        await cache.put('./data/courses.json', coursesResp.clone());
      }
    }
    if (!coursesResp || !coursesResp.ok) return;
    const catalog = await coursesResp.json();
    const readyCourses = Array.isArray(catalog?.courses)
      ? catalog.courses.filter((c) => c && c.status === 'ready' && typeof c.id === 'string')
      : [];
    await Promise.allSettled(
      readyCourses.map(async (course) => {
        const bootstrapUrl = `./data/${course.id}/bootstrap.json`;
        const resp = await fetch(bootstrapUrl);
        if (resp && resp.ok) {
          await cache.put(bootstrapUrl, resp);
        }
      })
    );
  } catch {
    // Ignore bundle precache failures (e.g. dev mode without bundle.json)
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(PRECACHE_URLS);
      await precacheCourseBundles(cache);
      if (!self.registration || !self.registration.active) {
        await self.skipWaiting();
      }
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.pathname.startsWith('/api/')) return;

  // Network-first for HTML document navigations so new deployments apply immediately
  if (
    event.request.mode === 'navigate' ||
    reqUrl.pathname.endsWith('/index.html') ||
    reqUrl.pathname === '/'
  ) {
    event.respondWith(
      fetch(event.request)
        .then((networkResp) => {
          if (networkResp && networkResp.status === 200 && networkResp.type === 'basic') {
            const copy = networkResp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkResp;
        })
        .catch(() =>
          caches
            .match(event.request)
            .then((c) => c || caches.match('./index.html'))
            .then((c) => c || Response.error())
        )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((networkResp) => {
          if (networkResp && networkResp.status === 200 && networkResp.type === 'basic') {
            const copy = networkResp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkResp;
        })
        .catch(() => cached || Response.error());
      return cached || fetchPromise;
    })
  );
});
