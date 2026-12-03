'use client'

import { Suspense } from 'react'
import { cn } from '@/lib/utils'
import type { ReminderSource } from '../types'
import { useReminderControls, useReminders } from './RemindersProvider'

/**
 * A small dot on a sidebar icon: red when something in that section is overdue,
 * amber when something is due soon. Decorative (the bell and the section's own
 * strip say it in words).
 */
export function ReminderDot({ source }: { source: ReminderSource }) {
	if (useReminderControls() == null) return null

	return (
		<Suspense fallback={null}>
			<Dot source={source} />
		</Suspense>
	)
}

function Dot({ source }: { source: ReminderSource }) {
	const model = useReminders()
	if (!model?.ready) return null
	const { total, overdue } = model.bySource[source]
	if (total === 0) return null

	return (
		<span
			aria-hidden
			className={cn(
				'pointer-events-none absolute bottom-1.5 left-[1.4rem] size-2 rounded-full ring-2 ring-sidebar',
				overdue > 0
					? 'bg-red-500 dark:bg-red-400'
					: 'bg-amber-500 dark:bg-amber-400',
			)}
		/>
	)
}
