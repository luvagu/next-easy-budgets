/**
 * Install-prompt state for the PWA (client only). Holds nothing but the
 * browser's `beforeinstallprompt` event in memory: nothing is persisted.
 *
 * `getInstallMode` is a string so that `useSyncExternalStore` sees a stable
 * snapshot: 'prompt' (the browser can show its own install dialog), 'ios'
 * (Safari: show the Share-menu steps) or 'hidden' (installed, running
 * standalone, or not installable here).
 */
export type InstallMode = 'hidden' | 'prompt' | 'ios'

let deferredPrompt: BeforeInstallPromptEvent | null = null
let installed = false
let started = false
const listeners = new Set<() => void>()

function notify() {
	listeners.forEach(listener => listener())
}

export function isStandalone() {
	return (
		window.matchMedia('(display-mode: standalone)').matches ||
		window.navigator.standalone === true
	)
}

/** iPhone / iPad (iPadOS reports itself as a Mac with a touch screen). */
function isIos() {
	const { userAgent, platform, maxTouchPoints } = window.navigator

	return (
		/iPad|iPhone|iPod/.test(userAgent) ||
		(platform === 'MacIntel' && maxTouchPoints > 1)
	)
}

/** Safari proper: other browsers' user agents also say "Safari". */
function isSafari() {
	return (
		/Safari\//.test(window.navigator.userAgent) &&
		!/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg\/|OPR\/|Android/.test(
			window.navigator.userAgent,
		)
	)
}

/** Starts listening (once). Safe to call from several components. */
export function startInstallListeners() {
	if (started || typeof window === 'undefined') return
	started = true

	window.addEventListener('beforeinstallprompt', event => {
		// Keep the event so our own button can show the dialog later
		event.preventDefault()
		deferredPrompt = event
		notify()
	})

	window.addEventListener('appinstalled', () => {
		installed = true
		deferredPrompt = null
		notify()
	})

	window
		.matchMedia('(display-mode: standalone)')
		.addEventListener('change', notify)
}

export function subscribeInstall(listener: () => void) {
	startInstallListeners()
	listeners.add(listener)

	return () => {
		listeners.delete(listener)
	}
}

export function getInstallMode(): InstallMode {
	if (installed || isStandalone()) return 'hidden'
	if (deferredPrompt != null) return 'prompt'
	if (isSafari() && (isIos() || window.navigator.platform === 'MacIntel')) {
		return 'ios'
	}

	return 'hidden'
}

export function getServerInstallMode(): InstallMode {
	return 'hidden'
}

/** Shows the browser's install dialog. Returns whether the user accepted. */
export async function promptInstall() {
	const prompt = deferredPrompt
	if (prompt == null) return false

	// The browser allows one prompt per event: drop it either way
	deferredPrompt = null
	notify()

	await prompt.prompt()
	const { outcome } = await prompt.userChoice

	return outcome === 'accepted'
}
