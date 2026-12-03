'use client'

import { useSyncExternalStore } from 'react'

function subscribe(callback: () => void) {
	window.addEventListener('online', callback)
	window.addEventListener('offline', callback)

	return () => {
		window.removeEventListener('online', callback)
		window.removeEventListener('offline', callback)
	}
}

/**
 * Whether the browser reports a network connection. Server and first client
 * render say "online" so they agree. It is a hint only (a device on Wi-Fi
 * with no upstream still reports online), so failed requests must still be
 * handled where they happen.
 */
export function useOnlineStatus() {
	return useSyncExternalStore(
		subscribe,
		() => window.navigator.onLine,
		() => true,
	)
}
