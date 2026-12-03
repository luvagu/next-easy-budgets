'use client'

import type { UseFormReturn } from 'react-hook-form'
import { useFormatter, useLocale, useNow, useTranslations } from 'next-intl'
import { CalendarClockIcon } from 'lucide-react'
import {
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import type { UpdateLoanEntry } from '@/constants/types'
import {
	addDaysToToday,
	initialDueDate,
	parseDateString,
	relativeDayText,
	todayDateString,
	type ScheduleType,
} from '@/lib/dates'
import { SegmentedControl } from '../SegmentedControl'
import { DueDateField } from './DueDateField'

export type LoanScheduleValues = {
	dueDate: string | null
	settlementDate: string | null
	scheduleType: ScheduleType
	scheduleValue: number | null
}

/**
 * The date the loan card will show as "next due": the stored one while the
 * schedule is unchanged (an installment may have moved it), otherwise the
 * first date the new schedule gives.
 */
export function resolveNextDue(
	values: Partial<LoanScheduleValues>,
	loan?: UpdateLoanEntry['loan'],
) {
	const schedule = {
		scheduleType: values.scheduleType ?? 'none',
		scheduleValue: values.scheduleValue ?? null,
	}
	const settlementDate = values.settlementDate ?? null

	if (schedule.scheduleType === 'none') return settlementDate

	if (
		loan != null &&
		loan.scheduleType === schedule.scheduleType &&
		loan.scheduleValue === schedule.scheduleValue &&
		(schedule.scheduleType !== 'interval' || loan.dueDate === values.dueDate)
	) {
		return loan.dueDate
	}

	if (
		schedule.scheduleType === 'monthly' &&
		(schedule.scheduleValue == null ||
			schedule.scheduleValue < 1 ||
			schedule.scheduleValue > 31)
	) {
		return null
	}

	return initialDueDate(schedule, {
		firstDue: values.dueDate,
		settlementDate,
	})
}

/** Schedule section of the loan form: pay off date + installment schedule. */
export function LoanScheduleFields({
	form,
	isEdit,
	nextDue,
}: {
	form: UseFormReturn<LoanScheduleValues & Record<string, unknown>>
	isEdit: boolean
	nextDue: string | null
}) {
	const t = useTranslations('forms')
	const format = useFormatter()
	const now = useNow()
	const locale = useLocale()

	const scheduleType = form.watch('scheduleType')

	const changeType = (type: ScheduleType) => {
		form.setValue('scheduleType', type, { shouldDirty: true })

		if (type === 'monthly') {
			form.setValue('scheduleValue', new Date().getDate(), {
				shouldDirty: true,
			})
		}

		if (type === 'interval') {
			form.setValue('scheduleValue', 30, { shouldDirty: true })
			form.setValue('dueDate', addDaysToToday(30), { shouldDirty: true })
		}

		if (type === 'none') {
			form.setValue('scheduleValue', null, { shouldDirty: true })
		}

		form.clearErrors(['scheduleValue', 'dueDate'])
	}

	const numberField = (
		name: 'scheduleValue',
		min: number,
		max: number,
		label: string,
	) => (
		<FormField
			control={form.control}
			name={name}
			render={({ field }) => (
				<FormItem>
					<div className='flex items-center gap-2 text-sm'>
						<FormLabel>{t('label_every')}</FormLabel>
						<FormControl>
							<Input
								type='number'
								inputMode='numeric'
								min={min}
								max={max}
								step={1}
								className='w-20'
								value={(field.value as number | null) ?? ''}
								onChange={event =>
									field.onChange(
										event.target.value === ''
											? null
											: Number(event.target.value),
									)
								}
								onBlur={field.onBlur}
							/>
						</FormControl>
						<span>{label}</span>
					</div>
					<FormMessage />
				</FormItem>
			)}
		/>
	)

	return (
		<>
			<FormField
				control={form.control}
				name='settlementDate'
				render={({ field }) => (
					<FormItem>
						<FormLabel>{t('label_settlement_date')}</FormLabel>
						<FormControl>
							<DueDateField
								value={field.value}
								onChange={field.onChange}
								onBlur={field.onBlur}
								min={isEdit ? undefined : todayDateString()}
							/>
						</FormControl>
						<FormDescription>{t('hint_settlement_date')}</FormDescription>
						<FormMessage />
					</FormItem>
				)}
			/>

			<FormField
				control={form.control}
				name='scheduleType'
				render={({ field }) => (
					<FormItem>
						<FormLabel id='loan-schedule-label'>
							{t('label_schedule_type')}
						</FormLabel>
						<SegmentedControl
							label={t('label_schedule_type')}
							value={field.value}
							onChange={changeType}
							options={[
								{ value: 'none', label: t('schedule_none') },
								{ value: 'monthly', label: t('schedule_monthly') },
								{ value: 'interval', label: t('schedule_interval') },
							]}
							className='w-fit'
						/>
						{scheduleType === 'none' && (
							<FormDescription>{t('hint_schedule_none')}</FormDescription>
						)}
					</FormItem>
				)}
			/>

			{scheduleType === 'monthly' && (
				<div className='space-y-2'>
					{numberField('scheduleValue', 1, 31, t('label_of_each_month'))}
					<p className='text-sm text-muted-foreground'>
						{t('hint_monthly_clamp')}
					</p>
				</div>
			)}

			{scheduleType === 'interval' && (
				<div className='space-y-5'>
					{numberField('scheduleValue', 1, 365, t('label_days_unit'))}
					<FormField
						control={form.control}
						name='dueDate'
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t('label_first_due')}</FormLabel>
								<FormControl>
									<DueDateField
										value={field.value}
										onChange={field.onChange}
										onBlur={field.onBlur}
										min={isEdit ? undefined : todayDateString()}
									/>
								</FormControl>
								<FormDescription>{t('hint_first_due')}</FormDescription>
								<FormMessage />
							</FormItem>
						)}
					/>
				</div>
			)}

			{scheduleType !== 'none' && nextDue != null && (
				<p
					role='status'
					className='flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-dashed px-3 py-2 text-sm'
				>
					<CalendarClockIcon className='size-4 shrink-0' aria-hidden />
					<span>
						<span className='font-medium'>{t('label_next_due_preview')}:</span>{' '}
						{format.dateTime(parseDateString(nextDue), {
							year: 'numeric',
							month: 'short',
							day: 'numeric',
						})}
						<span className='text-muted-foreground'>
							{' · '}
							{relativeDayText(nextDue, locale) ??
								format.relativeTime(parseDateString(nextDue), now)}
						</span>
					</span>
					<span className='ml-auto text-xs text-muted-foreground'>
						{t('label_computed')}
					</span>
				</p>
			)}
		</>
	)
}
