/*
 * Easy Budgets service worker.
 *
 * SECURITY BOUNDARY: this app handles private financial data, so this worker
 * never stores pages, RSC payloads, API or Server Action responses, or
 * anything from Clerk. Offline access to financial data is out of scope.
 * It stores only:
 *   - the offline page, icons and manifests (public files, fetched at install)
 *   - versioned build output under /_next/static/ (JS, CSS, fonts: public,
 *     content-hashed, identical for every user)
 * Everything else is left to the browser (no `respondWith`), except page
 * navigations, which go to the network and show /offline.html only if the
 * network fails. No IndexedDB, Background Sync, Periodic Sync or push.
 *
 * Changing this file: bump VERSION. Old caches are deleted on activation.
 *
 * KILL SWITCH: to remove this worker from every device, deploy a sw.js that
 * only does `self.addEventListener('install', () => self.skipWaiting())` and,
 * on `activate`, deletes all caches, calls `self.registration.unregister()`
 * and reloads the open windows.
 */
const VERSION = 'v1'
const STATIC_CACHE = `eb-static-${VERSION}`
const PRECACHE = `eb-precache-${VERSION}`
const CURRENT_CACHES = [STATIC_CACHE, PRECACHE]

const OFFLINE_URL = '/offline.html'
const PRECACHE_URLS = [
	OFFLINE_URL,
	'/manifest-en.webmanifest',
	'/manifest-es.webmanifest',
	'/icons/icon-192.png',
	'/icons/icon-512.png',
	'/icons/icon-maskable-192.png',
	'/icons/icon-maskable-512.png',
	'/icons/shortcut-budgets.png',
	'/icons/shortcut-loans.png',
	'/icons/shortcut-todos.png',
	'/icons/shortcut-inventory.png',
]

const STATIC_PREFIX = '/_next/static/'
const STATIC_EXTENSIONS = /\.(?:js|css|woff2?|png|jpe?g|webp|svg|ico)$/i
const STATIC_CACHE_LIMIT = 150

self.addEventListener('install', event => {
	event.waitUntil(
		caches
			.open(PRECACHE)
			// `reload`: skip the HTTP cache so the files are the current ones
			.then(cache =>
				cache.addAll(
					PRECACHE_URLS.map(url => new Request(url, { cache: 'reload' })),
				),
			)
			.then(() => self.skipWaiting()),
	)
})

self.addEventListener('activate', event => {
	event.waitUntil(
		(async () => {
			const names = await caches.keys()
			await Promise.all(
				names
					.filter(name => !CURRENT_CACHES.includes(name))
					.map(name => caches.delete(name)),
			)
			// Lets navigations start while the worker boots
			if (self.registration.navigationPreload) {
				await self.registration.navigationPreload.enable()
			}
			await self.clients.claim()
		})(),
	)
})

/** Only plain, public, successful same-origin responses are ever stored. */
function isStorable(response) {
	if (!response || response.status !== 200 || response.type !== 'basic') {
		return false
	}
	const cacheControl = response.headers.get('Cache-Control') || ''

	return !/no-store|private/i.test(cacheControl)
}

async function trim(cache, limit) {
	const keys = await cache.keys()
	// Oldest first (insertion order)
	await Promise.all(
		keys.slice(0, Math.max(0, keys.length - limit)).map(k => cache.delete(k)),
	)
}

/** Page navigations: always the network. The offline page only on failure. */
async function handleNavigation(event) {
	try {
		const preloaded = await event.preloadResponse
		if (preloaded) return preloaded

		return await fetch(event.request)
	} catch {
		const cache = await caches.open(PRECACHE)
		const offline = await cache.match(OFFLINE_URL)

		return (
			offline ||
			new Response('Offline', {
				status: 503,
				headers: { 'Content-Type': 'text/plain; charset=utf-8' },
			})
		)
	}
}

/** Versioned build files: cache first (their URLs change when content does). */
async function handleStatic(request) {
	const cache = await caches.open(STATIC_CACHE)
	const cached = await cache.match(request)
	if (cached) return cached

	const response = await fetch(request)
	if (isStorable(response)) {
		await cache.put(request, response.clone())
		await trim(cache, STATIC_CACHE_LIMIT)
	}

	return response
}

/** Offline page, icons and manifests: from the install-time cache. */
async function handlePrecached(request) {
	const cache = await caches.open(PRECACHE)

	return (await cache.match(request)) || fetch(request)
}

self.addEventListener('fetch', event => {
	const { request } = event

	// Not intercepted: Server Actions and other mutations (POST...), Clerk's
	// own API (another origin), partial-content requests
	if (request.method !== 'GET' || request.headers.has('range')) return

	const url = new URL(request.url)
	if (url.origin !== self.location.origin) return

	if (request.mode === 'navigate') {
		event.respondWith(handleNavigation(event))
		return
	}

	if (
		url.pathname.startsWith(STATIC_PREFIX) &&
		STATIC_EXTENSIONS.test(url.pathname)
	) {
		event.respondWith(handleStatic(request))
		return
	}

	if (PRECACHE_URLS.includes(url.pathname)) {
		event.respondWith(handlePrecached(request))
	}

	// Anything else (RSC and prefetch requests, /api, data, images...) is left
	// to the browser: not stored, not touched.
})
