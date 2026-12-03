'use client'

import { useEffect, useRef } from 'react'
import { WifiOff } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'

const SAVE_FAILED_TOAST = 'eb-save-failed'
const NETWORK_ERROR =
	/failed to fetch|load failed|networkerror|network request failed/i

/**
 * Connectivity feedback. While the browser reports no network it shows a
 * banner (what is on screen may be out of date, nothing can be saved). Nothing
 * is queued or replayed: when the connection returns the user decides whether
 * to refresh, and a change that failed offline has to be made again.
 */
export function OfflineBanner() {
	const t = useTranslations('pwa')
	const router = useRouter()
	const online = useOnlineStatus()
	const wasOffline = useRef(false)

	useEffect(() => {
		if (!online) {
			wasOffline.current = true
			return
		}
		if (!wasOffline.current) return

		wasOffline.current = false
		toast.dismiss(SAVE_FAILED_TOAST)
		toast(t('back_online'), {
			action: { label: t('action_refresh'), onClick: () => router.refresh() },
		})
	}, [online, router, t])

	// A change that fails because the network is down says so. The rejection is
	// not handled here (error reporting stays as it was), and never retried.
	useEffect(() => {
		if (online) return

		const onRejection = (event: PromiseRejectionEvent) => {
			const message =
				event.reason instanceof Error
					? event.reason.message
					: String(event.reason)
			if (NETWORK_ERROR.test(message)) {
				toast.error(t('save_failed'), { id: SAVE_FAILED_TOAST })
			}
		}

		window.addEventListener('unhandledrejection', onRejection)

		return () => window.removeEventListener('unhandledrejection', onRejection)
	}, [online, t])

	return (
		<div role='status'>
			{!online && (
				<div className='relative z-50 flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950 dark:text-amber-100'>
					<WifiOff className='mt-0.5 size-4 shrink-0' aria-hidden />
					<span>{t('offline_banner')}</span>
				</div>
			)}
		</div>
	)
}
