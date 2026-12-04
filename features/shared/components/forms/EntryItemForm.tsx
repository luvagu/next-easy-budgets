'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { Form } from '@/components/ui/form'
import { ENTRY_TYPES, CreateEntryItem, TABS } from '@/constants/types'
import { createExpense } from '@/features/budgets/actions/budgets'
import { getEntryItemSchema } from '@/features/shared/schemas/entries'
import { useRouter } from '@/i18n/navigation'
import type { LoanLike } from '@/lib/entryStatus'
import { EntryItemFields } from './EntryItemFields'
import { useScheduledPayment } from './useScheduledPayment'
import { EntryFormFrame } from './EntryFormFrame'
import { EntryFormSection } from './EntryFormSection'

type ItemFormValues = z.infer<ReturnType<typeof getEntryItemSchema>>

export function EntryItemForm({
	parentId,
	entryItem,
	remaining,
	loan,
}: CreateEntryItem & {
	/** Debt still to pay (loans) or quota still available (budgets). */
	remaining?: number
	loan?: LoanLike
}) {
	const t = useTranslations('forms')
	const router = useRouter()

	const isExpense = entryItem === ENTRY_TYPES.EXPENSE
	const entry = isExpense ? ENTRY_TYPES.BUDGET : ENTRY_TYPES.LOAN
	const itemsHref = `/dashboard/${entry}/${parentId}/edit?tab=${TABS.ITEMS}`

	const form = useForm<ItemFormValues>({
		resolver: zodResolver(
			getEntryItemSchema(t('required'), {
				nameOptional: entryItem === ENTRY_TYPES.INSTALLMENT,
			}),
		),
		mode: 'onTouched',
		defaultValues: { name: '', amount: 0 },
	})

	const [isRedirecting, setIsRedirecting] = useState(false)
	const { payMode, changePayMode, next, save, paidOn } = useScheduledPayment({
		loan,
		form,
	})

	const onSubmit = async (values: ItemFormValues) => {
		const action = isExpense ? createExpense : save
		const response = await action(values, parentId)

		if (response.error) {
			toast.error(response.message)
			return
		}

		toast.success(response.message)
		setIsRedirecting(true)
		router.push(itemsHref)
	}

	return (
		<Form {...form}>
			<EntryFormFrame
				onSubmit={form.handleSubmit(onSubmit)}
				submitLabel={
					next != null && payMode === 'scheduled'
						? t('label_mark_paid')
						: t(`label_create_${entryItem}`)
				}
				cancelHref={itemsHref}
				isPending={form.formState.isSubmitting || isRedirecting}
				showErrorSummary={
					form.formState.submitCount > 0 &&
					Object.keys(form.formState.errors).length > 0
				}
			>
				<EntryFormSection title={t(`form_${entryItem}_details_title`)}>
					<EntryItemFields
						form={form}
						entryItem={entryItem}
						remaining={remaining}
						loan={loan}
						payMode={payMode}
						onPayModeChange={changePayMode}
						paidOn={paidOn}
					/>
				</EntryFormSection>
			</EntryFormFrame>
		</Form>
	)
}
