const CACHE_NAME = 'sokol-fitpro-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './logo.svg'
];

// Установка SW: кэширование статических ресурсов
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Service Worker] Caching app shell');
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

// Активация SW: очистка старых кэшей
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            console.log('[Service Worker] Clearing old cache', cache);
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Стратегия перехвата запросов Cache-First с сетевым фолбэком для шрифтов и иконок
self.addEventListener('fetch', (event) => {
  // Пропускаем запросы к API polza.ai и некорректные схемы (например, chrome-extension)
  if (!event.request.url.startsWith(self.location.origin) && !event.request.url.includes('fonts.googleapis.com') && !event.request.url.includes('fonts.gstatic.com')) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        // Делаем асинхронный фоновый запрос для обновления кэша (Stale-While-Revalidate)
        fetch(event.request).then((networkResponse) => {
          if (networkResponse.status === 200) {
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, networkResponse);
            });
          }
        }).catch(() => {/* Игнорируем сетевые ошибки в фоне */});
        
        return cachedResponse;
      }

      return fetch(event.request).then((networkResponse) => {
        // Кэшируем успешные ответы для шрифтов Google
        if (networkResponse.status === 200 && (event.request.url.includes('fonts.googleapis.com') || event.request.url.includes('fonts.gstatic.com'))) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      });
    })
  );
});
