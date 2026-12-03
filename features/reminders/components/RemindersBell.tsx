'use client'

import { Suspense, useEffect } from 'react'
import { BellIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from '@/components/ui/popover'
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetTitle,
	SheetTrigger,
} from '@/components/ui/sheet'
import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'
import { RemindersPanel } from './RemindersPanel'
import { useReminderControls, useReminders } from './RemindersProvider'

const SESSION_FLAG = 'eb:reminders:announced'

/**
 * The bell in the dashboard header: a count of what needs attention (red when
 * something is overdue) and the panel behind it (a popover, or a bottom sheet
 * on phones). Renders nothing when signed out.
 */
export function RemindersBell() {
	const controls = useReminderControls()
	if (!controls) return null

	return (
		<Suspense fallback={<BellButton count={null} />}>
			<LoadedBell />
		</Suspense>
	)
}

function BellButton({
	count,
	overdue = false,
	...props
}: {
	count: number | null
	overdue?: boolean
} & React.ComponentProps<typeof Button>) {
	const t = useTranslations('reminders')

	return (
		<Button
			variant='ghost'
			size='icon'
			className='relative max-md:size-11'
			aria-label={
				count == null ? t('label_bell_loading') : t('label_bell', { count })
			}
			{...props}
		>
			<BellIcon aria-hidden className='size-[1.2rem]' />
			{count != null && count > 0 && (
				<span
					aria-hidden
					className={cn(
						'absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[11px] leading-none font-semibold tabular-nums ring-2 ring-background',
						overdue
							? 'bg-red-600 text-white dark:bg-red-400 dark:text-red-950'
							: 'bg-primary text-primary-foreground',
					)}
				>
					{count > 9 ? '9+' : count}
				</span>
			)}
		</Button>
	)
}

function LoadedBell() {
	const t = useTranslations('reminders')
	const controls = useReminderControls()
	const model = useReminders()
	const isMobile = useIsMobile()

	const ready = model?.ready === true
	const urgent = (model?.overdue ?? 0) + (model?.today ?? 0)
	const browserNotifications = controls?.state.settings.browserNotifications
	const firstTitles = model?.items
		.filter(item => item.group !== 'upcoming')
		.slice(0, 3)
		.map(item => item.title)
		.join(', ')

	// Forget hidden reminders whose item is gone or has a new due date (keeps the
	// synced copy small)
	const prune = controls?.prune
	const known = model?.known
	const loaded = model?.loaded
	useEffect(() => {
		if (!ready || !prune || !known || !loaded) return
		prune(known, loaded)
	}, [ready, prune, known, loaded])

	// Once per browser session: a toast for what is overdue or due today (and a
	// system notification when the user turned that on).
	useEffect(() => {
		if (!ready || urgent === 0) return
		try {
			if (window.sessionStorage.getItem(SESSION_FLAG)) return
			window.sessionStorage.setItem(SESSION_FLAG, '1')
		} catch {
			return
		}

		toast(t('toast_session', { count: urgent }), {
			id: 'reminders-session',
			action: {
				label: t('toast_view'),
				onClick: () => controls?.openPanel('all'),
			},
		})

		if (
			browserNotifications &&
			typeof Notification !== 'undefined' &&
			Notification.permission === 'granted'
		) {
			new Notification(t('toast_session', { count: urgent }), {
				body: firstTitles,
			})
		}
	}, [ready, urgent, browserNotifications, firstTitles, controls, t])

	if (!controls || !model) return null

	const trigger = (
		<BellButton
			count={ready ? model.total : null}
			overdue={model.overdue > 0}
			disabled={!ready}
		/>
	)
	const panel = (Title: React.ElementType, showClose: boolean) => (
		<RemindersPanel
			model={model}
			Title={Title}
			showClose={showClose}
			onClose={() => controls.setOpen(false)}
		/>
	)

	if (isMobile) {
		return (
			<Sheet open={controls.open} onOpenChange={controls.setOpen}>
				<SheetTrigger asChild>{trigger}</SheetTrigger>
				<SheetContent
					side='bottom'
					showCloseButton={false}
					className='gap-0 rounded-t-xl p-0'
				>
					<SheetDescription className='sr-only'>
						{t('description')}
					</SheetDescription>
					{panel(SheetTitle, true)}
				</SheetContent>
			</Sheet>
		)
	}

	return (
		<Popover open={controls.open} onOpenChange={controls.setOpen}>
			<PopoverTrigger asChild>{trigger}</PopoverTrigger>
			<PopoverContent
				align='end'
				className='w-[min(440px,calc(100vw-2rem))] overflow-hidden p-0'
				aria-label={t('title')}
			>
				{panel('h2', false)}
			</PopoverContent>
		</Popover>
	)
}
