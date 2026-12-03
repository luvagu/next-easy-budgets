// Install-prompt APIs that are not in TypeScript's DOM types yet.
interface BeforeInstallPromptEvent extends Event {
	readonly platforms: string[]
	readonly userChoice: Promise<{
		outcome: 'accepted' | 'dismissed'
		platform: string
	}>
	prompt(): Promise<void>
}

interface WindowEventMap {
	beforeinstallprompt: BeforeInstallPromptEvent
}

interface Navigator {
	/** iOS Safari only: true when launched from the home screen. */
	readonly standalone?: boolean
}
