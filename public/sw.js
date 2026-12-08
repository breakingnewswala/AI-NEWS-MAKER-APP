// Service Worker for Progressive Web App (PWA) & Web Push Notifications
const CACHE_NAME = 'news-graphic-studio-v2026-12-08-v5';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Bypass cross-origin, API, and dynamic upload requests
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/')) return;

  // Cache-first for immutable hashed Vite bundles under /assets/
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const networkResp = await fetch(req);
          if (networkResp && networkResp.ok) {
            cache.put(req, networkResp.clone()).catch(() => {});
          }
          return networkResp;
        } catch {
          return Response.error();
        }
      })
    );
    return;
  }

  // Network-first with cache fallback for HTML / same-origin static files
  event.respondWith(
    fetch(req)
      .then((networkResp) => {
        if (networkResp && networkResp.ok && req.mode !== 'navigate') {
          const copy = networkResp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return networkResp;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        return cached || Response.error();
      })
  );
});

// Web Push Notification Event Handler (Background & PWA)
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    payload = {
      title: 'AI News Maker',
      message: event.data ? event.data.text() : 'नया समाचार अपडेट उपलब्ध है।'
    };
  }

  const incomingTitle = String(payload.title || '📰 ताज़ा खबर').trim();
  const isBreakingNotif = incomingTitle.includes('ब्रेकिंग');
  const strippedHeadline = incomingTitle.replace(/^(?:🚨|📰)?\s*(?:ब्रेकिंग\s*न्यूज़|ताज़ा\s*खबर)\s*[:\-–]\s*/u, '').trim();
  const rawTitle = strippedHeadline
    ? (isBreakingNotif ? '🚨 ब्रेकिंग न्यूज़' : '📰 ताज़ा खबर')
    : incomingTitle;
  const newsImage = payload.image || payload.imageUrl || payload.thumbnailUrl || '';
  const rawBody = String(payload.subHeadline || payload.message || payload.body || strippedHeadline || '').trim();
  const bodyText = rawBody || strippedHeadline;
  const options = {
    body: bodyText,
    icon: newsImage || payload.icon || '/assets/ai_news_maker_logo.png',
    badge: payload.badge || '/notification-badge.png',
    ...(newsImage ? { image: newsImage } : {}),
    actions: [{ action: 'share', title: '📲 शेयर करें' }],
    tag: payload.id || `notif_${Date.now()}`,
    data: {
      url: payload.url || (payload.newsId || payload.postId ? `/?newsId=${payload.newsId || payload.postId}` : (payload.linkTab ? `/?tab=${payload.linkTab}` : '/')),
      newsId: payload.newsId || payload.postId,
      linkTab: payload.linkTab || 'home',
      title: rawTitle,
    },
    renotify: true,
    vibrate: [200, 100, 200],
  };

  event.waitUntil(self.registration.showNotification(rawTitle, options));
});

// Notification Click Routing
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const notifData = event.notification.data || {};
  const targetUrl = notifData.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url && 'focus' in client) {
          client.postMessage({
            type: 'notification_clicked',
            data: notifData,
          });
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
