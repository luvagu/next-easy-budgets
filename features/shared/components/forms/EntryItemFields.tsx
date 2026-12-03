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
import { ENTRY_TYPES, FormItemType } from '@/constants/types'
import { getLoanScheduleHints, type LoanLike } from '@/lib/entryStatus'
import { parseDateString } from '@/lib/dates'
import { curencyFormatter } from '@/lib/utils'
import { CurrencyField } from './CurrencyField'

export type ItemFieldsValues = { name: string; amount: number }

/** Name + amount fields of an installment / expense (create page and add sheet). */
export function EntryItemFields({
	form,
	entryItem,
	remaining,
	loan,
	autoFocus = true,
}: {
	form: UseFormReturn<ItemFieldsValues>
	entryItem: FormItemType
	/** Debt still to pay (loans) or quota still available (budgets). */
	remaining?: number
	/** The loan (installments only): its schedule gives a suggested amount and the next due date. */
	loan?: LoanLike
	autoFocus?: boolean
}) {
	const t = useTranslations('forms')
	const locale = useLocale()
	const format = useFormatter()
	const amount = form.watch('amount')
	// Worked out here (client) because it depends on today's date
	const scheduleHints = loan ? getLoanScheduleHints(loan) : null

	const showPayRemaining =
		entryItem === ENTRY_TYPES.INSTALLMENT && remaining != null && remaining > 0

	return (
		<>
			<FormField
				control={form.control}
				name='name'
				render={({ field }) => (
					<FormItem>
						<FormLabel>{t('label_name')}</FormLabel>
						<FormControl>
							<Input {...field} autoComplete='off' autoFocus={autoFocus} />
						</FormControl>
						<FormDescription>{t('hint_name')}</FormDescription>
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
						{scheduleHints?.suggestedAmount != null && (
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
			{showPayRemaining && (
				<div className='flex flex-wrap gap-2'>
					{scheduleHints?.suggestedAmount != null && (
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
						: scheduleHints.nextDueAfter != null &&
							t('hint_next_due_after_save', {
								date: format.dateTime(
									parseDateString(scheduleHints.nextDueAfter),
									{ year: 'numeric', month: 'short', day: 'numeric' },
								),
							})}
				</p>
			)}
		</>
	)
}
