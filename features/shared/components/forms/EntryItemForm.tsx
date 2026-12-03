'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
	Form,
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { ENTRY_TYPES, CreateEntryItem, TABS } from '@/constants/types'
import { createExpense } from '@/features/budgets/actions/budgets'
import { createInstallment } from '@/features/loans/actions/loans'
import { getEntryItemSchema } from '@/features/shared/schemas/entries'
import { useRouter } from '@/i18n/navigation'
import { curencyFormatter } from '@/lib/utils'
import { CurrencyField } from './CurrencyField'
import { EntryFormFrame } from './EntryFormFrame'
import { EntryFormSection } from './EntryFormSection'

type ItemFormValues = z.infer<ReturnType<typeof getEntryItemSchema>>

export function EntryItemForm({
	parentId,
	entryItem,
	remaining,
}: CreateEntryItem & {
	/** Debt still to pay (loans) or quota still available (budgets). */
	remaining?: number
}) {
	const t = useTranslations('forms')
	const locale = useLocale()
	const router = useRouter()

	const isExpense = entryItem === ENTRY_TYPES.EXPENSE
	const entry = isExpense ? ENTRY_TYPES.BUDGET : ENTRY_TYPES.LOAN
	const itemsHref = `/dashboard/${entry}/${parentId}/edit?tab=${TABS.ITEMS}`

	const form = useForm<ItemFormValues>({
		resolver: zodResolver(getEntryItemSchema(t('required'))),
		mode: 'onTouched',
		defaultValues: { name: '', amount: 0 },
	})

	const [isRedirecting, setIsRedirecting] = useState(false)

	const onSubmit = async (values: ItemFormValues) => {
		const action = isExpense ? createExpense : createInstallment
		const response = await action(values, parentId)

		if (response.error) {
			toast.error(response.message)
			return
		}

		toast.success(response.message)
		setIsRedirecting(true)
		router.push(itemsHref)
	}

	const showPayRemaining = !isExpense && remaining != null && remaining > 0

	return (
		<Form {...form}>
			<EntryFormFrame
				onSubmit={form.handleSubmit(onSubmit)}
				submitLabel={t(`label_create_${entryItem}`)}
				cancelHref={itemsHref}
				isPending={form.formState.isSubmitting || isRedirecting}
				showErrorSummary={
					form.formState.submitCount > 0 &&
					Object.keys(form.formState.errors).length > 0
				}
			>
				<EntryFormSection title={t(`form_${entryItem}_details_title`)}>
					<FormField
						control={form.control}
						name='name'
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t('label_name')}</FormLabel>
								<FormControl>
									<Input {...field} autoComplete='off' autoFocus />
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
				</EntryFormSection>
			</EntryFormFrame>
		</Form>
	)
}
