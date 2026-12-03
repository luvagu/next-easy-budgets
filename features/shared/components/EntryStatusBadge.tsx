'use client'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { EntryStatus, STATUS_STYLES } from '@/lib/entryStatus'
import {
	CircleCheckBigIcon,
	CircleDashedIcon,
	CircleDotIcon,
	ClockIcon,
	TriangleAlertIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

const STATUS_ICONS: Record<EntryStatus, typeof ClockIcon> = {
	paid: CircleCheckBigIcon,
	healthy: CircleCheckBigIcon,
	overdue: TriangleAlertIcon,
	over: TriangleAlertIcon,
	dueSoon: ClockIcon,
	warning: ClockIcon,
	inProgress: CircleDotIcon,
	notStarted: CircleDashedIcon,
}

const STATUS_LABEL_KEYS = {
	paid: 'status_paid',
	healthy: 'status_healthy',
	overdue: 'status_overdue',
	over: 'status_over',
	dueSoon: 'status_due_soon',
	warning: 'status_warning',
	inProgress: 'status_in_progress',
	notStarted: 'status_not_started',
} as const

/** Status is conveyed by icon + text + color, never color alone. */
export function EntryStatusBadge({
	status,
	className,
}: {
	status: EntryStatus
	className?: string
}) {
	const t = useTranslations('dashboard')
	const Icon = STATUS_ICONS[status]

	return (
		<Badge
			variant='outline'
			className={cn(
				'gap-1 px-2 py-0.5 text-xs',
				STATUS_STYLES[status].badge,
				className,
			)}
		>
			<Icon aria-hidden />
			{t(STATUS_LABEL_KEYS[status])}
		</Badge>
	)
}
