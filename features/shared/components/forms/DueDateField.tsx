'use client'

import { XIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
	addDaysToToday,
	endOfMonthDateString,
	todayDateString,
} from '@/lib/dates'

/** Date input (`YYYY-MM-DD`) with quick picks; empty means no due date. */
export function DueDateField({
	value,
	onChange,
	onBlur,
	id,
	min,
	'aria-describedby': describedBy,
	'aria-invalid': invalid,
}: {
	value: string | null
	onChange: (value: string | null) => void
	onBlur?: () => void
	id?: string
	/** Earliest selectable date (create: today). */
	min?: string
	'aria-describedby'?: string
	'aria-invalid'?: boolean | 'true' | 'false'
}) {
	const t = useTranslations('forms')

	const quickPicks = [
		...[30, 60, 90].map(days => ({
			key: String(days),
			label: t('label_due_in_days', { days }),
			date: addDaysToToday(days),
		})),
		{
			key: 'eom',
			label: t('label_end_of_month'),
			date: endOfMonthDateString(),
		},
	].filter(pick => pick.date >= (min ?? todayDateString()))

	return (
		<div className='space-y-2'>
			<div className='flex gap-2'>
				<Input
					id={id}
					type='date'
					min={min}
					value={value ?? ''}
					onChange={event => onChange(event.target.value || null)}
					onBlur={onBlur}
					aria-describedby={describedBy}
					aria-invalid={invalid}
					className='max-w-56'
				/>
				{value && (
					<Button
						type='button'
						variant='ghost'
						size='icon'
						onClick={() => onChange(null)}
					>
						<XIcon aria-hidden />
						<span className='sr-only'>{t('label_clear_date')}</span>
					</Button>
				)}
			</div>
			<div className='flex flex-wrap gap-2'>
				{quickPicks.map(pick => (
					<Button
						key={pick.key}
						type='button'
						variant='outline'
						size='sm'
						aria-pressed={value === pick.date}
						className='aria-pressed:border-foreground aria-pressed:bg-accent'
						onClick={() => onChange(pick.date)}
					>
						{pick.label}
					</Button>
				))}
			</div>
		</div>
	)
}
