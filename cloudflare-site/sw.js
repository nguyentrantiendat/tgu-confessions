// Service worker toàn trang: luôn lấy bản mới nhất từ web (network-first) → app tự cập nhật khi web cập nhật.
// Chỉ dùng bản lưu tạm khi mất mạng. Không đụng tới /api và /app (TGU Chat có service worker riêng).
const C = 'tgu-site-v2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k.indexOf('tgu-site') === 0).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/app')) return;
  e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { if (res.ok) { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r).then(x => x || (r.mode === 'navigate' ? caches.match('/') : Response.error()))));
});

// ===== Thông báo đẩy: máy chủ gửi tín hiệu rỗng → hỏi /api/push/moi để lấy nội dung rồi hiện thông báo =====
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let n = null;
    try {
      const sub = await self.registration.pushManager.getSubscription();
      const r = await fetch('/api/push/moi' + (sub ? '?ep=' + encodeURIComponent(sub.endpoint) : ''), { cache: 'no-store' });
      n = ((await r.json()).list || [])[0] || null;
    } catch (err) {}
    if (!n) n = { title: 'TGU Confessions', body: 'Có nội dung mới đang chờ bạn 👀', url: '/', id: Date.now(), topic: 'cfs' };
    const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    cl.forEach(c => c.postMessage({ type: 'tgu-tb', n }));
    await self.registration.showNotification(n.title, {
      body: n.body, icon: n.topic === 'tv' ? '/icons/icon-192.png' : '/icons/icon-192.png', badge: '/icons/favicon-48.png',
      tag: 'tb-' + n.id, renotify: true, data: { url: n.url || '/' }, lang: 'vi'
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil((async () => {
    const cl = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of cl) { if (new URL(c.url).origin === self.location.origin && 'focus' in c) { await c.focus(); if ('navigate' in c) try { await c.navigate(url); } catch (err) {} return; } }
    if (self.clients.openWindow) await self.clients.openWindow(url);
  })());
});
