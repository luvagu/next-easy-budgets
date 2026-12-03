'use client'

import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useLocale, useTranslations } from 'next-intl'
import { HandCoinsIcon, BanknoteArrowDown } from 'lucide-react'
import { toast } from 'sonner'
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
	UpdateLoanEntry,
} from '@/constants/types'
import { createLoan, updateLoan } from '@/features/loans/actions/loans'
import {
	getCreateLoanEntrySchema,
	getLoanEntrySchema,
} from '@/features/shared/schemas/entries'
import { useRouter } from '@/i18n/navigation'
import { SegmentedControl } from '../SegmentedControl'
import { ColorSwatchGroup } from './ColorSwatchGroup'
import { CurrencyField } from './CurrencyField'
import { LoanScheduleFields, resolveNextDue } from './LoanScheduleFields'
import { EntryFormFrame } from './EntryFormFrame'
import { EntryFormPreview } from './EntryFormPreview'
import { EntryFormSection } from './EntryFormSection'

type LoanFormValues = z.infer<ReturnType<typeof getLoanEntrySchema>>

export function LoanEntryForm({
	loan,
	context,
}: UpdateLoanEntry & {
	/** Create flow only: active loans already in the section. */
	context?: { count: number; amount: number }
}) {
	const t = useTranslations('forms')
	const locale = useLocale()
	const router = useRouter()

	const isEdit = loan != null
	const message = t('required')

	const schema = isEdit
		? getLoanEntrySchema(message, t('error_due_after_settlement'))
		: getCreateLoanEntrySchema(
				message,
				t('error_past_date'),
				t('error_due_after_settlement'),
			)

	const defaults: LoanFormValues = {
		name: loan?.name ?? '',
		totalDebt: loan?.totalDebt ?? 0,
		bgColor: loan?.bgColor ?? 'sky',
		isAgainst: loan?.isAgainst ?? false,
		dueDate: loan?.dueDate ?? null,
		settlementDate: loan?.settlementDate ?? null,
		scheduleType: loan?.scheduleType ?? 'none',
		scheduleValue: loan?.scheduleValue ?? null,
	}

	const form = useForm<LoanFormValues>({
		resolver: zodResolver(schema),
		mode: 'onTouched',
		defaultValues: defaults,
	})

	// True from a successful create until the next page shows up.
	const [isRedirecting, setIsRedirecting] = useState(false)

	const onSubmit = async (values: LoanFormValues) => {
		if (isEdit) {
			const response = await updateLoan(loan.id, values)

			if (response?.error) {
				toast.error(response.message, { description: response.reason })
			} else {
				toast.success(response?.message)
			}

			return
		}

		const response = await createLoan(values)

		if (response.error) {
			toast.error(response.message, { description: response.reason })
			return
		}

		toast.success(response.message)
		setIsRedirecting(true)
		router.push(`/dashboard/loan/${response.id}/edit?tab=${TABS.ITEMS}`)
	}

	useEffect(() => {
		if (loan) {
			form.reset({
				name: loan.name ?? '',
				totalDebt: loan.totalDebt ?? 0,
				bgColor: loan.bgColor ?? 'sky',
				isAgainst: loan.isAgainst ?? false,
				dueDate: loan.dueDate ?? null,
				settlementDate: loan.settlementDate ?? null,
				scheduleType: loan.scheduleType ?? 'none',
				scheduleValue: loan.scheduleValue ?? null,
			})
		}
	}, [form, loan])

	useEffect(() => {
		if (!isEdit) form.setFocus('name')
	}, [form, isEdit])

	const values = useWatch({ control: form.control })
	const nextDue = resolveNextDue(values, loan)

	const preview: SharedEntryFields = {
		id: 'preview',
		name: values.name?.trim() || t('preview_untitled_loan'),
		bgColor: values.bgColor ?? 'sky',
		totalDebt: values.totalDebt ?? 0,
		isAgainst: values.isAgainst ?? false,
		dueDate: nextDue,
		settlementDate: values.settlementDate ?? null,
		scheduleType: values.scheduleType ?? 'none',
		scheduleValue: values.scheduleValue ?? null,
		installmensTotal: 0,
		dueAmount: values.totalDebt ?? 0,
		isArchived: false,
	}

	return (
		<Form {...form}>
			<EntryFormFrame
				onSubmit={form.handleSubmit(onSubmit)}
				submitLabel={isEdit ? t('label_save_changes') : t('label_create_loan')}
				cancelHref={isEdit ? undefined : '/dashboard/loans'}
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
							type={ENTRY_TYPES.LOAN}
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
					<FormField
						control={form.control}
						name='totalDebt'
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t('label_loan_amount')}</FormLabel>
								<FormControl>
									<CurrencyField
										value={field.value}
										onChange={field.onChange}
										onBlur={field.onBlur}
									/>
								</FormControl>
								<FormDescription>{t('hint_loan_amount')}</FormDescription>
								<FormMessage />
							</FormItem>
						)}
					/>
					<FormField
						control={form.control}
						name='isAgainst'
						render={({ field }) => (
							<FormItem>
								<FormLabel id='loan-type-label'>
									{t('label_loan_type')}
								</FormLabel>
								<SegmentedControl
									label={t('label_loan_type')}
									value={field.value ? 'against' : 'for'}
									onChange={value => field.onChange(value === 'against')}
									options={[
										{
											value: 'for',
											label: t('label_loan_for'),
											icon: <HandCoinsIcon aria-hidden />,
										},
										{
											value: 'against',
											label: t('label_loan_against'),
											icon: <BanknoteArrowDown aria-hidden />,
										},
									]}
									className='w-fit'
								/>
								<FormDescription>
									{t(field.value ? 'hint_loan_against' : 'hint_loan_for')}
								</FormDescription>
								<FormMessage />
							</FormItem>
						)}
					/>
				</EntryFormSection>

				<EntryFormSection title={t('section_schedule')}>
					<LoanScheduleFields
						form={form as never}
						isEdit={isEdit}
						nextDue={nextDue}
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
