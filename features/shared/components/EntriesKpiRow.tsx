'use client'

import { useTranslations } from 'next-intl'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export type Kpi = {
	key: string
	label: string
	value: string
	hint?: string
	/** Colors the value (e.g. overdue = danger). Never the only signal: hint text explains it. */
	tone?: 'default' | 'success' | 'warning' | 'danger'
}

const TONE_CLASSES: Record<NonNullable<Kpi['tone']>, string> = {
	default: '',
	success: 'text-green-700 dark:text-[#6dd48d]',
	warning: 'text-amber-700 dark:text-[#ebbd57]',
	danger: 'text-red-700 dark:text-[#f88684]',
}

export function EntriesKpiRow({ items }: { items: Kpi[] }) {
	const t = useTranslations('dashboard')

	// On phones the cards scroll sideways (snapping) instead of using two rows.
	return (
		<div
			role='region'
			aria-label={t('label_kpis')}
			tabIndex={0}
			className='-mx-4 overflow-x-auto px-4 pb-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:mx-0 sm:overflow-visible sm:px-0 sm:pb-0'
		>
			<dl className='flex snap-x snap-mandatory gap-3 sm:grid sm:grid-cols-2 lg:grid-cols-4'>
				{items.map(item => (
					<Card
						key={item.key}
						className='min-w-44 shrink-0 snap-start gap-1 rounded-md px-4 py-4 shadow-none sm:min-w-0'
					>
						<dt className='text-sm text-muted-foreground'>{item.label}</dt>
						<dd
							className={cn(
								'text-xl font-semibold tabular-nums sm:text-2xl',
								TONE_CLASSES[item.tone ?? 'default'],
							)}
						>
							{item.value}
						</dd>
						{item.hint && (
							<dd className='text-xs text-muted-foreground'>{item.hint}</dd>
						)}
					</Card>
				))}
			</dl>
		</div>
	)
}
