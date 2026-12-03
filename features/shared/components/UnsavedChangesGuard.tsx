'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog'

/**
 * While `when` is true, closing the tab asks for confirmation and clicking an
 * in-app link opens a "leave without saving?" dialog first.
 */
export function UnsavedChangesGuard({ when }: { when: boolean }) {
	const t = useTranslations('alert_dialogs')
	const [pendingHref, setPendingHref] = useState<string | null>(null)
	const isLeaving = useRef(false)

	useEffect(() => {
		if (!when) return

		const onBeforeUnload = (event: BeforeUnloadEvent) => {
			// Already confirmed in our own dialog: do not ask a second time.
			if (isLeaving.current) return
			event.preventDefault()
		}

		const onClick = (event: MouseEvent) => {
			if (
				isLeaving.current ||
				event.defaultPrevented ||
				event.button !== 0 ||
				event.metaKey ||
				event.ctrlKey ||
				event.shiftKey ||
				event.altKey
			) {
				return
			}

			const anchor = (event.target as Element | null)?.closest('a[href]')

			if (
				!(anchor instanceof HTMLAnchorElement) ||
				anchor.target === '_blank' ||
				anchor.origin !== window.location.origin
			) {
				return
			}

			const next = anchor.pathname + anchor.search
			if (next === window.location.pathname + window.location.search) return

			event.preventDefault()
			event.stopPropagation()
			setPendingHref(next)
		}

		window.addEventListener('beforeunload', onBeforeUnload)
		// capture: runs before the router's own link handler
		document.addEventListener('click', onClick, true)

		return () => {
			window.removeEventListener('beforeunload', onBeforeUnload)
			document.removeEventListener('click', onClick, true)
		}
	}, [when])

	const leave = () => {
		if (pendingHref == null) return

		isLeaving.current = true
		// the href is already localized; go there as is
		window.location.assign(pendingHref)
	}

	return (
		<AlertDialog
			open={pendingHref != null}
			onOpenChange={open => {
				if (!open) setPendingHref(null)
			}}
		>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t('alert_unsaved_title')}</AlertDialogTitle>
					<AlertDialogDescription>
						{t('alert_unsaved_description')}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>{t('alert_unsaved_stay')}</AlertDialogCancel>
					<AlertDialogAction onClick={leave}>
						{t('alert_unsaved_leave')}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	)
}
