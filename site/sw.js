// Lets browsers install the site as an app and shows alerts from the picks service. Nothing is cached: pages come from the network.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

// An alert from the service. If the app is open and in view, its own on-screen notice already covers it.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      if (!data.force && windows.some((w) => w.visibilityState === 'visible')) return;
      return self.registration.showNotification(data.title || 'Lucky Cousins', {
        body: data.body || 'Something new happened.',
        icon: 'icons/icon-192.png',
        badge: 'icons/icon-192.png',
        tag: data.tag || 'lucky-cousins',
        renotify: true,
        data: { game: data.game },
      });
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows[0];
      if (open) return open.focus();
      return self.clients.openWindow('./');
    }),
  );
});
