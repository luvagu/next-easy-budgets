'use client'

import {
	AlertTriangleIcon,
	CalendarClockIcon,
	ClockIcon,
	HandCoinsIcon,
	ListChecksIcon,
	ReceiptTextIcon,
	type LucideIcon,
} from 'lucide-react'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Link } from '@/i18n/navigation'
import { parseDateString } from '@/lib/dates'
import { cn, curencyFormatter } from '@/lib/utils'
import type { ClassifiedReminder } from '../lib/reminders'
import type { ReminderSource } from '../types'
import { useReminderControls } from './RemindersProvider'

export const SOURCE_ICON: Record<ReminderSource, LucideIcon> = {
	loan: HandCoinsIcon,
	todo: ListChecksIcon,
	invoice: ReceiptTextIcon,
}

const ACTION_CLASS = 'max-md:h-11 md:h-8'

/**
 * One reminder: what it is, when it is due (icon + text, never colour alone),
 * and the three actions: open it, snooze it until tomorrow, dismiss it.
 */
export function ReminderItemRow({
	reminder,
	onOpen,
}: {
	reminder: ClassifiedReminder
	onOpen: () => void
}) {
	const t = useTranslations('reminders')
	const format = useFormatter()
	const locale = useLocale()
	const controls = useReminderControls()
	const Icon = SOURCE_ICON[reminder.source]

	const status =
		reminder.group === 'overdue'
			? {
					Icon: AlertTriangleIcon,
					label: t('due_overdue', { days: Math.abs(reminder.days) }),
					className:
						'bg-red-500/10 text-red-700 dark:bg-red-400/15 dark:text-red-300',
				}
			: reminder.group === 'today'
				? {
						Icon: ClockIcon,
						label: t('due_today'),
						className:
							'bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300',
					}
				: {
						Icon: CalendarClockIcon,
						label:
							reminder.days === 1
								? t('due_tomorrow')
								: t('due_in', { days: reminder.days }),
						className: 'bg-muted text-foreground',
					}

	const context =
		reminder.source === 'loan'
			? t(reminder.isAgainst ? 'kind_payable' : 'kind_receivable')
			: reminder.source === 'invoice'
				? reminder.customer
				: reminder.priority === 'high'
					? t('priority_high')
					: null

	const hide = (kind: 'snooze' | 'dismiss') => {
		if (!controls) return
		if (kind === 'snooze') controls.snooze(reminder.key, reminder.dueDate)
		else controls.dismiss(reminder.key, reminder.dueDate)

		toast(t(kind === 'snooze' ? 'toast_snoozed' : 'toast_dismissed'), {
			action: {
				label: t('action_undo'),
				onClick: () => controls.undo(reminder.key),
			},
		})
	}

	return (
		<li className='flex gap-3 px-4 py-3'>
			<span
				aria-hidden
				className='mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground'
			>
				<Icon className='size-4' />
			</span>
			<div className='min-w-0 flex-1'>
				<div className='flex items-start justify-between gap-3'>
					<p className='min-w-0 break-words text-sm font-medium'>
						{reminder.title}
					</p>
					{reminder.amount != null && (
						<p className='shrink-0 text-sm font-medium tabular-nums'>
							{curencyFormatter(reminder.amount, locale)}
						</p>
					)}
				</div>
				<p className='mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground'>
					{context && <span>{context}</span>}
					<span>
						{format.dateTime(parseDateString(reminder.dueDate), {
							dateStyle: 'medium',
						})}
					</span>
					<span
						className={cn(
							'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium',
							status.className,
						)}
					>
						<status.Icon aria-hidden className='size-3' />
						{status.label}
					</span>
				</p>
				<div className='mt-2 flex flex-wrap items-center gap-1 -ml-2'>
					<Button variant='ghost' size='sm' className={ACTION_CLASS} asChild>
						<Link href={reminder.href} onClick={onOpen}>
							{t('action_open')}
							<span className='sr-only'>: {reminder.title}</span>
						</Link>
					</Button>
					<Button
						variant='ghost'
						size='sm'
						className={ACTION_CLASS}
						onClick={() => hide('snooze')}
					>
						{t('action_snooze')}
						<span className='sr-only'>: {reminder.title}</span>
					</Button>
					<Button
						variant='ghost'
						size='sm'
						className={cn(ACTION_CLASS, 'text-muted-foreground')}
						onClick={() => hide('dismiss')}
					>
						{t('action_dismiss')}
						<span className='sr-only'>: {reminder.title}</span>
					</Button>
				</div>
			</div>
		</li>
	)
}
