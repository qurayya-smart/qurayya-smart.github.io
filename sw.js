const CACHE_NAME = 'qurayya-smart-v1.0.1-secure';
const FONT_CACHE = 'qurayya-fonts-v1';
const FIREBASE_DB_URL = 'https://qurayya-smart-default-rtdb.firebaseio.com';
const VAPID_PUBLIC_KEY = 'BBsnO09I20YqCX8HvgkLBmP8cb3d6ygsxaWkEmIEQ4deXWCRQKkrrtt50Y7QP4Ucu_e1hckLGKP7qHEZCFAAKa8';
const ASSETS = ['./', './index.html', './tailwind.min.css?v=1.0.1', './styles.css?v=1.0.1', './app.js?v=1.0.1', './manifest.json', './icon-192.png?v=1.0.1', './icon-192.png', './icon-512.png', './icon-192-maskable.png', './icon-512-maskable.png', './favicon.png?v=1.0.1', './apple-touch-icon.png?v=1.0.1'];

function urlBase64ToUint8ArraySW(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const out = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) out[i] = rawData.charCodeAt(i);
  return out;
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then((c) => Promise.all(ASSETS.map((url) => c.add(url).catch(() => {})))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME && k !== FONT_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = e.request.url;
  if (e.request.method !== 'GET' || url.includes('firebaseio.com') || url.includes('identitytoolkit') || url.includes('securetoken') || url.includes('workers.dev') || url.includes('open-meteo.com') || url.includes('wttr.in')) return;
  if (!url.startsWith(self.location.origin) && !url.includes('fonts.googleapis.com') && !url.includes('fonts.gstatic.com')) return;
  if (url.includes('fonts.googleapis.com') || url.includes('fonts.gstatic.com')) {
    e.respondWith(caches.open(FONT_CACHE).then((cache) => cache.match(e.request).then((cached) => cached || fetch(e.request).then((res) => { cache.put(e.request, res.clone()).catch(() => {}); return res; }))));
    return;
  }
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r && r.ok && r.status === 200) {
          const cp = r.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, cp)).catch(() => {});
        }
        return r;
      })
      .catch(() => caches.match(e.request).then((r) => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : new Response('', { status: 503 }))))
  );
});

self.addEventListener('push', (e) => {
  let data = { title: 'القريّا الذكي', body: 'لديك تنبيه جديد', isEmergency: false, imageUrl: '', url: './' };
  try {
    if (e.data) data = Object.assign(data, e.data.json());
  } catch (err) {
    if (e.data) data.body = e.data.text();
  }
  const targetUrl = (typeof data.url === 'string' && (data.url.startsWith('https://qurayya-smart.github.io/') || data.url.startsWith('./'))) ? data.url : './';
  const opts = {
    body: data.body || '',
    icon: './icon-192.png',
    badge: './icon-192.png',
    dir: 'rtl',
    lang: 'ar',
    silent: false,
    requireInteraction: Boolean(data.isEmergency),
    timestamp: Date.now(),
    vibrate: data.isEmergency ? [300, 100, 300, 100, 300] : [200, 80, 200],
    tag: 'qurayya-push-' + Date.now(),
    renotify: true,
    data: { url: targetUrl }
  };
  if (typeof data.imageUrl === 'string' && data.imageUrl.startsWith('https://')) {
    opts.image = data.imageUrl;
  }
  e.waitUntil(self.registration.showNotification(data.title || 'القريّا الذكي', opts));
});

self.addEventListener('pushsubscriptionchange', (e) => {
  e.waitUntil((async () => {
    try {
      const sub = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8ArraySW(VAPID_PUBLIC_KEY)
      });
      const subJson = sub ? sub.toJSON() : null;
      if (subJson && subJson.endpoint && subJson.keys) {
        const devKey = 'dev_' + subJson.endpoint.slice(-24).replace(/[^a-zA-Z0-9_-]/g, '');
        await fetch(`${FIREBASE_DB_URL}/qurayya_v4/push_subs/${devKey}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: subJson.endpoint, keys: subJson.keys, updatedAt: Date.now() })
        });
      }
    } catch (err) {}
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const targetUrl = (e.notification.data && e.notification.data.url) ? e.notification.data.url : './';
  e.waitUntil((async () => {
    const list = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) {
      if (c.url.includes('qurayya-smart') && 'focus' in c) {
        try {
          if ('navigate' in c && targetUrl && targetUrl !== './') await c.navigate(targetUrl);
        } catch (err) {}
        return c.focus();
      }
    }
    if (clients.openWindow) return clients.openWindow(targetUrl || './');
  })());
});
