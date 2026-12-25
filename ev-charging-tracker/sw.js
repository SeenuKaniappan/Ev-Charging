// Service Worker for EV Charging Tracker
// Provides offline functionality and caching

const CACHE_NAME = 'ev-charging-tracker-v5';
const coreAssets = [
    './',
    'index.html',
    'styles.css?v=5',
    'script.js?v=5',
    'manifest.webmanifest',
    'icons/icon.svg'
];

// Icons are optional; cache them if present
const optionalAssets = [];

// Install event - cache resources
self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        // Cache core assets (fail install if these fail)
        await cache.addAll(coreAssets);
        // Try to cache optional assets but don't fail the install
        await Promise.allSettled(optionalAssets.map(async (url) => {
            try {
                await cache.add(url);
            } catch (e) {
                // ignore missing icon errors
            }
        }));
    })());
    self.skipWaiting();
});

// Fetch event
// - Network-first for navigations/HTML (so updated UI loads)
// - Cache-first for static assets
self.addEventListener('fetch', (event) => {
    const req = event.request;
    const isHTML = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');

    if (isHTML) {
        event.respondWith((async () => {
            try {
                const networkResp = await fetch(req);
                // Update cache in background
                const cache = await caches.open(CACHE_NAME);
                cache.put('./', networkResp.clone());
                cache.put('index.html', networkResp.clone());
                return networkResp;
            } catch (e) {
                const cached = await caches.match('index.html');
                return cached || new Response('Offline', { status: 503, statusText: 'Offline' });
            }
        })());
        return;
    }

    // Cache-first for other requests
    event.respondWith(
        caches.match(req).then((cached) => cached || fetch(req))
    );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        console.log('Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
    self.clients.claim();
});
