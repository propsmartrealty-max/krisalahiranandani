const CACHE_NAME = 'krisala-hiranandani-v23';
const OFFLINE_URL = '/offline.html';

const CORE_ASSETS = [
 '/',
 '/style.min.css?v=20261221_exp1',
 '/app.min.js?v=20261217_pad1',
 '/style.css',
 '/app.js',
 '/offline.html',
 '/manifest.json',
 '/public/krisala-hiranandani-logo.webp',
 '/public/krisala-hiranandani-logo.png',
 '/public/logo.svg',
 '/public/maharera_logo.svg'
];

const SILO_ASSETS = [
 '/hiranandani-pune',
 '/della-racecourse',
 '/pune-real-estate',
 '/hinjewadi-real-estate',
 '/pune-stamp-duty-registration-calculator',
 '/pune-property-rates-2026',
 '/pune-metro-line-3-stations-route-map',
 '/pmrda-ring-road-villages-map',
 '/hinjewadi-it-park-companies-directory',
 '/maharera-project-verification-guide',
 '/colosseum',
 '/everland',
 '/everlyn',
 '/arcadia',
 '/icon',
 '/della',
 '/della-equestrian-precinct',
 '/krisala-hiranandani-township-hinjewadi-north',
 '/krisala-developers-hiranandani-communities',
 '/faqs',
 '/township-research-dossier',
 '/hinjewadi-phase-4',
 '/colosseum-hinjewadi-investment-returns-2026',
 '/racecourse',
 '/amenities',
 '/pricing',
 '/hiranandani-price-list-2026',
 '/floor-plans',
 '/construction-status',
 '/reviews',
 '/site-address',
 '/gallery',
 '/masterplan',
 '/connectivity',
 '/nri',
 '/nri/dubai-uae',
 '/nri/usa-silicon-valley',
 '/knowledge-hub',
 '/compare',
 '/neighborhood',
 '/blog',
 '/explore',
 '/404.html'
];

// Install: Cache core assets + offline page
self.addEventListener('install', (event) => {
 event.waitUntil(
 caches.open(CACHE_NAME).then((cache) => {
 return cache.addAll([...CORE_ASSETS, ...SILO_ASSETS]);
 })
 );
 self.skipWaiting();
});

// Activate: Clean old caches
self.addEventListener('activate', (event) => {
 event.waitUntil(
 caches.keys().then((keys) => {
 return Promise.all(
 keys
 .filter((key) => key !== CACHE_NAME)
 .map((key) => caches.delete(key))
 );
 })
 );
 self.clients.claim();
});

// Fetch: Network-first for HTML, Cache-first for assets
self.addEventListener('fetch', (event) => {
 const { request } = event;

 // Skip non-GET requests
 if (request.method !== 'GET') return;

 // HTML pages: Network-first with offline fallback
 if (request.headers.get('accept')?.includes('text/html')) {
 event.respondWith(
 fetch(request)
 .then((response) => {
 // Cache the latest HTML
 const clone = response.clone();
 caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
 return response;
 })
 .catch(() => {
 // Try cache, then offline page
 return caches.match(request).then((cached) => {
 return cached || caches.match(OFFLINE_URL);
 });
 })
 );
 return;
 }

 // Static assets: Cache-first with network fallback
 event.respondWith(
 caches.match(request).then((cached) => {
 if (cached) return cached;

 return fetch(request).then((response) => {
 // Cache successful responses
 if (response.ok) {
 const clone = response.clone();
 caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
 }
 return response;
 });
 })
 );
});
