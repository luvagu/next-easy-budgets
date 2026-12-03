'use client'

import { useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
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
import {
	ENTRY_TYPES,
	SharedEntryFields,
	TABS,
	UpdateBudgetEntry,
} from '@/constants/types'
import { createBudget, updateBudget } from '@/features/budgets/actions/budgets'
import { getBudgetEntrySchema } from '@/features/shared/schemas/entries'
import { useRouter } from '@/i18n/navigation'
import { ColorSwatchGroup } from './ColorSwatchGroup'
import { CurrencyField } from './CurrencyField'
import { EntryFormFrame } from './EntryFormFrame'
import { EntryFormPreview } from './EntryFormPreview'
import { EntryFormSection } from './EntryFormSection'

type BudgetFormValues = z.infer<ReturnType<typeof getBudgetEntrySchema>>

export function BudgetEntryForm({
	budget,
	context,
}: UpdateBudgetEntry & {
	/** Create flow only: active budgets already in the section. */
	context?: { count: number; amount: number }
}) {
	const t = useTranslations('forms')
	const locale = useLocale()
	const format = useFormatter()
	const router = useRouter()

	const isEdit = budget != null
	const schema = getBudgetEntrySchema(t('required'))

	const form = useForm<BudgetFormValues>({
		resolver: zodResolver(schema),
		mode: 'onTouched',
		defaultValues: {
			name: budget?.name ?? '',
			totalQuota: budget?.totalQuota ?? 0,
			bgColor: budget?.bgColor ?? 'white',
		},
	})

	const [isRedirecting, setIsRedirecting] = useState(false)

	const onSubmit = async (values: BudgetFormValues) => {
		if (isEdit) {
			const response = await updateBudget(budget.id, values)

			if (response?.error) {
				toast.error(response.message, { description: response.reason })
			} else {
				toast.success(response?.message)
			}

			return
		}

		const response = await createBudget(values)

		if (response.error) {
			toast.error(response.message, { description: response.reason })
			return
		}

		toast.success(response.message)
		setIsRedirecting(true)
		router.push(`/dashboard/budget/${response.id}/edit?tab=${TABS.ITEMS}`)
	}

	useEffect(() => {
		if (budget) {
			form.reset({
				name: budget.name ?? '',
				totalQuota: budget.totalQuota ?? 0,
				bgColor: budget.bgColor ?? 'white',
			})
		}
	}, [form, budget])

	useEffect(() => {
		if (!isEdit) form.setFocus('name')
	}, [form, isEdit])

	// This month and the next one, as ready-made names ("December 2026").
	const nameSuggestions = useMemo(() => {
		const now = new Date()

		return [0, 1].map(offset =>
			format.dateTime(new Date(now.getFullYear(), now.getMonth() + offset, 1), {
				month: 'long',
				year: 'numeric',
			}),
		)
	}, [format])

	const values = useWatch({ control: form.control })

	const preview: SharedEntryFields = {
		id: 'preview',
		name: values.name?.trim() || t('preview_untitled_budget'),
		bgColor: values.bgColor ?? 'white',
		totalQuota: values.totalQuota ?? 0,
		expensesTotal: 0,
		availableQuota: values.totalQuota ?? 0,
		isArchived: false,
	}

	return (
		<Form {...form}>
			<EntryFormFrame
				onSubmit={form.handleSubmit(onSubmit)}
				submitLabel={
					isEdit ? t('label_save_changes') : t('label_create_budget')
				}
				cancelHref={isEdit ? undefined : '/dashboard/budgets'}
				isPending={form.formState.isSubmitting || isRedirecting}
				editState={
					isEdit
						? {
								isDirty: form.formState.isDirty,
								onDiscard: () => form.reset(),
							}
						: undefined
				}
				showErrorSummary={
					form.formState.submitCount > 0 &&
					Object.keys(form.formState.errors).length > 0
				}
				aside={
					isEdit ? undefined : (
						<EntryFormPreview
							type={ENTRY_TYPES.BUDGET}
							entry={preview}
							locale={locale}
							context={context ?? { count: 0, amount: 0 }}
						/>
					)
				}
			>
				<EntryFormSection title={t('section_basics')}>
					<FormField
						control={form.control}
						name='name'
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t('label_name')}</FormLabel>
								<FormControl>
									<Input {...field} autoComplete='off' />
								</FormControl>
								<FormDescription>{t('hint_name')}</FormDescription>
								<FormMessage />
							</FormItem>
						)}
					/>
					{!isEdit && (
						<div className='flex flex-wrap items-center gap-2'>
							<span className='text-sm text-muted-foreground'>
								{t('label_name_suggestions')}
							</span>
							{nameSuggestions.map(suggestion => (
								<Button
									key={suggestion}
									type='button'
									variant='outline'
									size='sm'
									onClick={() =>
										form.setValue('name', suggestion, {
											shouldDirty: true,
											shouldValidate: true,
										})
									}
								>
									{suggestion}
								</Button>
							))}
						</div>
					)}
					<FormField
						control={form.control}
						name='totalQuota'
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t('label_budget_amount')}</FormLabel>
								<FormControl>
									<CurrencyField
										value={field.value}
										onChange={field.onChange}
										onBlur={field.onBlur}
									/>
								</FormControl>
								<FormDescription>{t('hint_budget_amount')}</FormDescription>
								<FormMessage />
							</FormItem>
						)}
					/>
				</EntryFormSection>

				<EntryFormSection title={t('section_appearance')}>
					<FormField
						control={form.control}
						name='bgColor'
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t('label_card_bg_color')}</FormLabel>
								<FormControl>
									<ColorSwatchGroup
										value={field.value}
										onChange={field.onChange}
										onBlur={field.onBlur}
									/>
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>
				</EntryFormSection>
			</EntryFormFrame>
		</Form>
	)
}
