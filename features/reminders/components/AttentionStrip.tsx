'use client'

import { Suspense } from 'react'
import { AlertTriangleIcon, ClockIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { ReminderSource } from '../types'
import { useReminderControls, useReminders } from './RemindersProvider'

/**
 * A one-line heads-up at the top of a section page ("2 loans are overdue") with
 * a button that opens the reminders panel on that section's tab.
 */
export function AttentionStrip({ source }: { source: ReminderSource }) {
	if (useReminderControls() == null) return null

	return (
		<Suspense fallback={null}>
			<Strip source={source} />
		</Suspense>
	)
}

function Strip({ source }: { source: ReminderSource }) {
	const t = useTranslations('reminders')
	const controls = useReminderControls()
	const model = useReminders()

	if (!controls || !model?.ready) return null
	const { total, overdue } = model.bySource[source]
	if (total === 0) return null

	const isOverdue = overdue > 0
	const Icon = isOverdue ? AlertTriangleIcon : ClockIcon

	return (
		<div
			role='status'
			className={cn(
				'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border px-3 py-2 text-sm',
				isOverdue
					? 'border-red-500/40 bg-red-500/10 text-red-800 dark:border-red-400/40 dark:bg-red-400/10 dark:text-red-200'
					: 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:border-amber-400/40 dark:bg-amber-400/10 dark:text-amber-200',
			)}
		>
			<Icon aria-hidden className='size-4 shrink-0' />
			<span className='min-w-0 flex-1 font-medium'>
				{isOverdue
					? t(`strip_${source}_overdue`, { count: overdue })
					: t(`strip_${source}_soon`, { count: total })}
			</span>
			<Button
				variant='outline'
				size='sm'
				className='bg-background/60 max-md:h-11'
				onClick={() => controls.openPanel(source)}
			>
				{t('strip_review')}
			</Button>
		</div>
	)
}
