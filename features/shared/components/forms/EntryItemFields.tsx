'use client'

import { useLocale, useTranslations } from 'next-intl'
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
import { curencyFormatter } from '@/lib/utils'
import { CurrencyField } from './CurrencyField'

export type ItemFieldsValues = { name: string; amount: number }

/** Name + amount fields of an installment / expense (create page and add sheet). */
export function EntryItemFields({
	form,
	entryItem,
	remaining,
	autoFocus = true,
}: {
	form: UseFormReturn<ItemFieldsValues>
	entryItem: FormItemType
	/** Debt still to pay (loans) or quota still available (budgets). */
	remaining?: number
	autoFocus?: boolean
}) {
	const t = useTranslations('forms')
	const locale = useLocale()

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
				<div>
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
		</>
	)
}
