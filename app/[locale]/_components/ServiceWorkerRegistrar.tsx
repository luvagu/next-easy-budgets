'use client'

import { useEffect } from 'react'
import { startInstallListeners } from '@/lib/pwa'

/** Caches this app's service worker creates (see public/sw.js). */
const CACHE_PREFIX = 'eb-'

/**
 * Registers the service worker in production, and starts listening for the
 * browser's install prompt. In development it does the opposite: it removes
 * any worker (and its caches) left over from a production run on this origin,
 * so stale files never get in the way of hot reloading.
 */
export function ServiceWorkerRegistrar() {
	useEffect(() => {
		startInstallListeners()

		if (!('serviceWorker' in navigator)) return

		if (process.env.NODE_ENV !== 'production') {
			void navigator.serviceWorker
				.getRegistrations()
				.then(registrations =>
					Promise.all(registrations.map(r => r.unregister())),
				)
				.then(() => caches.keys())
				.then(keys =>
					Promise.all(
						keys
							.filter(k => k.startsWith(CACHE_PREFIX))
							.map(k => caches.delete(k)),
					),
				)
				.catch(() => {})

			return
		}

		// `updateViaCache: 'none'`: the browser always checks sw.js on the network
		navigator.serviceWorker
			.register('/sw.js', { scope: '/', updateViaCache: 'none' })
			.catch(() => {
				// The app works the same without it
			})
	}, [])

	return null
}
