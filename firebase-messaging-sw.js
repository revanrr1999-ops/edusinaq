// ---------- Offline keş ----------
const CACHE = 'edusinaq-v1';
const LIBS = [
  'https://cdn.tailwindcss.com',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js'
];
const LIB_HOSTS = ['www.gstatic.com', 'cdn.tailwindcss.com'];

const save = (req, res) => caches.open(CACHE).then(c => c.put(req, res)).catch(() => {});

self.addEventListener('install', e => {
  self.skipWaiting();
  // hər faylı ayrıca yükləyirik ki, biri alınmasa qalanları saxlansın
  e.waitUntil(Promise.all(['./', ...LIBS].map(url => {
    const req = new Request(url, url.startsWith('http') ? { mode: 'no-cors' } : {});
    return fetch(req).then(res => (res.ok || res.type === 'opaque') && save(req, res)).catch(() => {});
  })));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  const own = url.origin === self.location.origin;
  if (!own && !LIB_HOSTS.includes(url.hostname)) return; // Firestore, Supabase və s. toxunulmur
  const net = fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') e.waitUntil(save(req, res.clone()));
    return res;
  });
  if (own) {
    // öz fayllarımız: əvvəl internet (yenilik dərhal görünsün), olmasa keş
    e.respondWith(net.catch(async () =>
      (await caches.match(req, { ignoreSearch: true })) ||
      (req.mode === 'navigate' && await caches.match('./')) || Response.error()));
  } else {
    // kitabxanalar: keşdən dərhal, arxada yenilənir
    e.waitUntil(net.catch(() => {}));
    e.respondWith(caches.match(req).then(hit => hit || net));
  }
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', event => {
  let d = {};
  try { d = event.data.json().data || {}; } catch {}
  event.waitUntil(self.registration.showNotification(d.title || 'EduSınaq', {
    body: d.body || '',
    vibrate: [200, 100, 200]
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url.startsWith(self.registration.scope));
    return open ? open.focus() : self.clients.openWindow(self.registration.scope);
  }));
});
