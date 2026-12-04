'use client'

import { useFormatter, useLocale, useTranslations } from 'next-intl'
import type { UseFormReturn } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import {
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ENTRY_TYPES, FormItemType } from '@/constants/types'
import { getLoanScheduleHints, type LoanLike } from '@/lib/entryStatus'
import {
	daysBetweenDateStrings,
	parseDateString,
	todayDateString,
} from '@/lib/dates'
import { curencyFormatter } from '@/lib/utils'
import { SegmentedControl } from '../SegmentedControl'
import { paidTiming } from '../paidTiming'
import { CurrencyField } from './CurrencyField'
import type { PayMode } from './useScheduledPayment'

export type ItemFieldsValues = { name: string; amount: number }

/** Name + amount fields of an installment / expense (create page and add sheet). */
export function EntryItemFields({
	form,
	entryItem,
	remaining,
	loan,
	payMode = 'extra',
	onPayModeChange,
	paidOn,
	autoFocus = true,
}: {
	form: UseFormReturn<ItemFieldsValues>
	entryItem: FormItemType
	/** Debt still to pay (loans) or quota still available (budgets). */
	remaining?: number
	/** The loan (installments only): its schedule gives a suggested amount and the next due date. */
	loan?: LoanLike
	/** Loans with an amortization table: paying the next scheduled row or an extra payment. */
	payMode?: PayMode
	onPayModeChange?: (mode: PayMode) => void
	/** The day a scheduled row was paid (only asked when paying one). */
	paidOn?: {
		value: string
		onChange: (value: string) => void
		error: string | null
	}
	autoFocus?: boolean
}) {
	const t = useTranslations('forms')
	const dashboard = useTranslations('dashboard')
	const locale = useLocale()
	const format = useFormatter()
	const amount = form.watch('amount')
	// Worked out here (client) because it depends on today's date
	const scheduleHints = loan ? getLoanScheduleHints(loan) : null

	const isInstallment = entryItem === ENTRY_TYPES.INSTALLMENT
	// A loan with an amortization table: its next unpaid row can be paid here
	const nextRow = loan?.scheduled?.next ?? null
	const hasTable = loan?.scheduled != null
	const isPayingRow = nextRow != null && payMode === 'scheduled'
	const showPayRemaining = isInstallment && remaining != null && remaining > 0

	const dateText = (value: string) =>
		format.dateTime(parseDateString(value), {
			year: 'numeric',
			month: 'short',
			day: 'numeric',
		})

	// The next due once this installment is saved: moves only when a scheduled
	// row is paid; an extra payment leaves the table as it is.
	const nextDueAfter = hasTable
		? isPayingRow
			? (scheduleHints?.nextDueAfter ?? null)
			: null
		: (scheduleHints?.nextDueAfter ?? null)

	return (
		<>
			{nextRow && onPayModeChange && (
				<div className='space-y-2'>
					<p className='text-sm leading-none font-medium'>
						{t('label_pay_what')}
					</p>
					<SegmentedControl
						label={t('label_pay_what')}
						value={payMode}
						onChange={onPayModeChange}
						options={[
							{ value: 'scheduled', label: t('label_pay_scheduled') },
							{ value: 'extra', label: t('label_pay_extra') },
						]}
						className='w-fit'
					/>
					{isPayingRow && (
						<p className='rounded-md border bg-muted px-3 py-2 text-sm'>
							{t('hint_scheduled_row', {
								n: nextRow.n,
								total: loan?.scheduled?.total ?? 0,
								date: dateText(nextRow.dueDate),
								amount: curencyFormatter(nextRow.amount, locale),
							})}
						</p>
					)}
				</div>
			)}
			<FormField
				control={form.control}
				name='name'
				render={({ field }) => (
					<FormItem>
						<FormLabel>
							{t(isInstallment ? 'label_name_optional' : 'label_name')}
						</FormLabel>
						<FormControl>
							<Input
								{...field}
								autoComplete='off'
								autoFocus={autoFocus}
								placeholder={
									isPayingRow
										? nextRow.name
										: isInstallment
											? t('placeholder_installment_name')
											: undefined
								}
							/>
						</FormControl>
						<FormDescription>
							{isPayingRow
								? t('hint_scheduled_name')
								: t(isInstallment ? 'hint_installment_name' : 'hint_name')}
						</FormDescription>
						<FormMessage />
					</FormItem>
				)}
			/>
			<FormField
				control={form.control}
				name='amount'
				render={({ field }) => (
					<FormItem>
						<FormLabel>{t(`label_${entryItem}_amount`)}</FormLabel>
						<FormControl>
							<CurrencyField
								value={field.value}
								onChange={field.onChange}
								onBlur={field.onBlur}
							/>
						</FormControl>
						{isPayingRow && nextRow && (
							<FormDescription>
								{t('hint_scheduled_amount', {
									amount: curencyFormatter(nextRow.amount, locale),
								})}
							</FormDescription>
						)}
						{hasTable && !isPayingRow && (
							<FormDescription>{t('hint_extra_payment')}</FormDescription>
						)}
						{!hasTable && scheduleHints?.suggestedAmount != null && (
							<FormDescription>
								{t('hint_suggested_installment', {
									amount: curencyFormatter(
										scheduleHints.suggestedAmount,
										locale,
									),
								})}
							</FormDescription>
						)}
						{remaining != null && (
							<FormDescription>
								{t(`hint_${entryItem}_remaining`, {
									amount: curencyFormatter(remaining, locale),
								})}
							</FormDescription>
						)}
						<FormMessage />
					</FormItem>
				)}
			/>
			{isPayingRow && nextRow && paidOn && (
				<div className='space-y-2'>
					<Label htmlFor='paid-on'>{t('label_paid_on')}</Label>
					<Input
						id='paid-on'
						type='date'
						max={todayDateString()}
						value={paidOn.value}
						onChange={event => paidOn.onChange(event.target.value)}
						aria-invalid={paidOn.error != null}
						aria-describedby='paid-on-hint'
						className='max-w-56'
						// Today's date differs between the server and the browser around midnight
						suppressHydrationWarning
					/>
					<div className='flex flex-wrap gap-2'>
						<Button
							type='button'
							variant='outline'
							size='sm'
							onClick={() => paidOn.onChange(todayDateString())}
						>
							{t('label_paid_today')}
						</Button>
						{nextRow.dueDate <= todayDateString() && (
							<Button
								type='button'
								variant='outline'
								size='sm'
								onClick={() => paidOn.onChange(nextRow.dueDate)}
							>
								{t('label_paid_on_due')}
							</Button>
						)}
					</div>
					<p
						id='paid-on-hint'
						className={
							paidOn.error
								? 'text-sm text-destructive'
								: 'text-sm text-muted-foreground'
						}
					>
						{paidOn.error ??
							(paidOn.value
								? paidTiming(
										daysBetweenDateStrings(paidOn.value, nextRow.dueDate),
										dashboard,
									)
								: t('hint_paid_on'))}
					</p>
				</div>
			)}
			{showPayRemaining && (
				<div className='flex flex-wrap gap-2'>
					{!hasTable && scheduleHints?.suggestedAmount != null && (
						<Button
							type='button'
							variant='outline'
							size='sm'
							onClick={() =>
								form.setValue('amount', scheduleHints.suggestedAmount!, {
									shouldDirty: true,
									shouldValidate: true,
								})
							}
						>
							{t('label_use_suggested')}
						</Button>
					)}
					<Button
						type='button'
						variant='outline'
						size='sm'
						onClick={() =>
							form.setValue('amount', remaining, {
								shouldDirty: true,
								shouldValidate: true,
							})
						}
					>
						{t('label_pay_remaining')}
					</Button>
				</div>
			)}
			{showPayRemaining && scheduleHints != null && amount > 0 && (
				<p className='rounded-md border border-dashed px-3 py-2 text-sm'>
					{amount >= (remaining ?? 0)
						? t('hint_paid_off_after_save')
						: nextDueAfter != null &&
							t('hint_next_due_after_save', {
								date: dateText(nextDueAfter),
							})}
				</p>
			)}
		</>
	)
}
