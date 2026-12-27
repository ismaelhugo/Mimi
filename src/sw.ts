import { precacheAndRoute } from 'workbox-precaching';

interface SwPushEvent extends Event {
  data: {
    json: () => unknown;
    text: () => string;
  } | null;
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SwNotificationClickEvent extends Event {
  notification: {
    close: () => void;
    data?: { url?: string };
  };
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SwClient {
  url: string;
  focus: () => Promise<SwClient>;
  navigate?: (url: string) => Promise<SwClient | null>;
}

interface SwScope {
  __WB_MANIFEST: Array<string | { url: string; revision: string | null }>;
  location: Location;
  skipWaiting: () => Promise<void>;
  clients: {
    claim: () => Promise<void>;
    matchAll: (options?: { type?: string; includeUncontrolled?: boolean }) => Promise<SwClient[]>;
    openWindow: (url: string) => Promise<SwClient | null>;
  };
  registration: {
    showNotification: (
      title: string,
      options?: NotificationOptions & { renotify?: boolean },
    ) => Promise<void>;
  };
  addEventListener: (type: string, listener: (event: Event) => void) => void;
}

declare const self: SwScope;

precacheAndRoute(self.__WB_MANIFEST);

const sw = self;

sw.addEventListener('install', () => {
  void sw.skipWaiting();
});

sw.addEventListener('activate', (event) => {
  const extend = event as Event & { waitUntil?: (promise: Promise<unknown>) => void };
  extend.waitUntil?.(sw.clients.claim());
});

sw.addEventListener('push', (rawEvent) => {
  const event = rawEvent as SwPushEvent;
  let title = 'Mimi · Bebê inquieto';
  let body = 'Ruído contínuo detectado no quarto';
  let roomCode = '';

  if (event.data) {
    try {
      const data = event.data.json() as {
        title?: string;
        body?: string;
        roomCode?: string;
      };
      if (data.title) title = data.title;
      if (data.body) body = data.body;
      if (data.roomCode) roomCode = data.roomCode.replace(/\D/g, '').slice(0, 6);
    } catch {
      const text = event.data.text();
      if (text) body = text;
    }
  }

  const targetUrl = roomCode ? `/app?room=${roomCode}` : '/app';

  event.waitUntil(
    sw.registration.showNotification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: roomCode ? `mimi-alert-${roomCode}` : 'mimi-alert',
      renotify: true,
      data: { url: targetUrl },
    }),
  );
});

sw.addEventListener('notificationclick', (rawEvent) => {
  const event = rawEvent as SwNotificationClickEvent;
  event.notification.close();

  const relativeUrl = event.notification.data?.url ?? '/app';
  const absoluteUrl = new URL(relativeUrl, sw.location.origin).href;

  event.waitUntil(
    (async () => {
      const clientList = await sw.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of clientList) {
        if (client.url.startsWith(sw.location.origin)) {
          await client.focus();
          if (typeof client.navigate === 'function') {
            await client.navigate(absoluteUrl);
          }
          return;
        }
      }

      await sw.clients.openWindow(absoluteUrl);
    })(),
  );
});
