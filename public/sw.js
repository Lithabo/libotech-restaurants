// Shows an alert this person asked for, even when the site is closed. It keeps nothing and never changes how pages load.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* an empty alert still has to show something */ }
  e.waitUntil(self.registration.showNotification(m.title || 'An update on your order', { body: m.body || '', icon: m.icon, tag: m.tag, renotify: !!m.tag, vibrate: [200, 100, 200], data: { url: m.url || '/' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data.url, self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) => {
    const open = all.find((c) => c.url.split('?')[0] === url.split('?')[0]);
    return open ? open.focus() : self.clients.openWindow(url);
  }));
});
