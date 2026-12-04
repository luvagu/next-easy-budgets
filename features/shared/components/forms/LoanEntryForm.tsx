'use client'

import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import { HandCoinsIcon, BanknoteArrowDown, TableIcon } from 'lucide-react'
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
import { summarizeSchedule } from '@/lib/amortization'
import { parseDateString, todayDateString } from '@/lib/dates'
import { curencyFormatter } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { SegmentedControl } from '../SegmentedControl'
import { ColorSwatchGroup } from './ColorSwatchGroup'
import { CurrencyField } from './CurrencyField'
import {
	InstallmentTableEditor,
	isRowValid,
	newRowId,
	type TableRowDraft,
} from './InstallmentTableEditor'
import { InstallmentTableBuilder } from './InstallmentTableBuilder'
import { AmortizationImport } from './AmortizationImport'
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
	const format = useFormatter()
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

	// The installment table (built here or read from a PDF): its rows become the
	// loan's scheduled installments when it is saved. Only offered while the loan
	// has no installments of its own.
	const [table, setTable] = useState<TableRowDraft[]>([])
	const [builderOpen, setBuilderOpen] = useState(false)
	// The total debt the rows were generated from (regenerating splits it again)
	const [planDebt, setPlanDebt] = useState<number | null>(null)
	// A save was tried: show what is wrong with the rows
	const [tableChecked, setTableChecked] = useState(false)
	const canImport = !isEdit || (loan?.loanInstallments?.length ?? 0) === 0
	const hasTable = table.length > 0
	const scheduledRows = hasTable
		? table.map(row => ({
				dueDate: row.date,
				amount: row.amount,
				isPaid: row.paid,
			}))
		: undefined

	const withIds = (rows: { date: string; amount: number }[]): TableRowDraft[] =>
		rows.map(row => ({ id: newRowId(), ...row, paid: false }))

	const clearTable = () => {
		setTable([])
		setBuilderOpen(false)
		setPlanDebt(null)
		setTableChecked(false)
	}

	const validRows = table.filter(isRowValid)
	const lastDate = validRows.reduce(
		(last, row) => (row.date > last ? row.date : last),
		'',
	)
	const tableError = !hasTable
		? null
		: validRows.length < table.length
			? 'error_table_rows'
			: !isEdit && lastDate < todayDateString()
				? 'error_table_last_past'
				: null

	const onSubmit = async (values: LoanFormValues) => {
		if (tableError) {
			setTableChecked(true)
			return
		}

		if (isEdit) {
			const response = await updateLoan(loan.id, values, scheduledRows)

			if (response?.error) {
				toast.error(response.message, { description: response.reason })
			} else {
				toast.success(response?.message)
				// The rows are installments of the loan from now on
				clearTable()
			}

			return
		}

		const response = await createLoan(values, scheduledRows)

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

	const tablePaid = validRows.reduce(
		(sum, row) => sum + (row.paid ? row.amount : 0),
		0,
	)
	const tableNext =
		validRows
			.filter(row => !row.paid)
			.map(row => row.date)
			.sort()[0] ?? null
	const tableSummary = hasTable
		? summarizeSchedule(
				validRows
					.map(row => ({ date: row.date, amount: row.amount }))
					.sort((a, b) => a.date.localeCompare(b.date)),
				todayDateString(),
			)
		: null

	// With a table the loan follows it: total debt, pay off date and schedule
	// come from its rows, whatever way they were filled or changed.
	const followedTotal = tableSummary?.totalDebt
	const followedSettlement = tableSummary?.settlementDate
	const followedType = tableSummary?.scheduleType
	const followedValue = tableSummary?.scheduleValue
	const followedDue = tableSummary?.dueDate ?? null

	useEffect(() => {
		if (
			followedTotal == null ||
			followedSettlement == null ||
			followedType == null ||
			followedValue == null
		) {
			return
		}

		const options = { shouldDirty: true, shouldValidate: true }

		form.setValue('totalDebt', followedTotal, options)
		form.setValue('settlementDate', followedSettlement, options)
		form.setValue('scheduleType', followedType, options)
		form.setValue('scheduleValue', followedValue, options)
		form.setValue('dueDate', followedDue, options)
		form.clearErrors(['scheduleValue', 'dueDate'])
	}, [
		form,
		followedTotal,
		followedSettlement,
		followedType,
		followedValue,
		followedDue,
	])

	const dateText = (value: string) =>
		format.dateTime(parseDateString(value), {
			year: 'numeric',
			month: 'short',
			day: 'numeric',
		})

	const preview: SharedEntryFields = {
		id: 'preview',
		name: values.name?.trim() || t('preview_untitled_loan'),
		bgColor: values.bgColor ?? 'sky',
		totalDebt: values.totalDebt ?? 0,
		isAgainst: values.isAgainst ?? false,
		dueDate: hasTable ? tableNext : nextDue,
		settlementDate: values.settlementDate ?? null,
		scheduleType: values.scheduleType ?? 'none',
		scheduleValue: values.scheduleValue ?? null,
		installmensTotal: tablePaid,
		dueAmount: (values.totalDebt ?? 0) - tablePaid,
		isArchived: false,
	}

	return (
		<Form {...form}>
			<EntryFormFrame
				onSubmit={form.handleSubmit(onSubmit, () => setTableChecked(true))}
				submitLabel={isEdit ? t('label_save_changes') : t('label_create_loan')}
				cancelHref={isEdit ? undefined : '/dashboard/loans'}
				isPending={form.formState.isSubmitting || isRedirecting}
				editState={
					isEdit
						? {
								isDirty: form.formState.isDirty || hasTable,
								onDiscard: () => {
									form.reset()
									clearTable()
								},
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
					{canImport && (
						<AmortizationImport
							form={form as never}
							onImport={rows => {
								setTable(withIds(rows))
								setPlanDebt(null)
								setTableChecked(false)
							}}
							actions={
								!builderOpen && (
									<Button
										type='button'
										variant='outline'
										size='sm'
										onClick={() => setBuilderOpen(true)}
									>
										<TableIcon aria-hidden />
										{t('label_build_table')}
									</Button>
								)
							}
						/>
					)}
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
									{hasTable ? (
										<Input
											readOnly
											value={curencyFormatter(field.value ?? 0, locale)}
										/>
									) : (
										<CurrencyField
											value={field.value}
											onChange={field.onChange}
											onBlur={field.onBlur}
										/>
									)}
								</FormControl>
								<FormDescription>
									{hasTable
										? t('hint_total_follows_table')
										: t('hint_loan_amount')}
								</FormDescription>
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
					{hasTable ? (
						<div className='grid gap-3'>
							<p className='text-sm font-medium'>
								{t('label_schedule_from_table')}
							</p>
							<p className='text-sm text-muted-foreground'>
								{t('hint_schedule_from_table')}
							</p>
							{tableSummary && (
								<div role='status' aria-live='polite'>
									<p className='text-sm font-medium'>
										{t('amortization_summary', {
											count: tableSummary.count,
											from: dateText(tableSummary.firstDate),
											to: dateText(tableSummary.settlementDate),
											total: curencyFormatter(tableSummary.totalDebt, locale),
										})}
									</p>
									{tableSummary.irregular && (
										<p className='text-sm text-amber-700 dark:text-[#ebbd57]'>
											{t('amortization_irregular')}
										</p>
									)}
								</div>
							)}
							<Button
								type='button'
								variant='outline'
								size='sm'
								className='w-fit'
								onClick={clearTable}
							>
								{t('label_schedule_detach')}
							</Button>
						</div>
					) : (
						<LoanScheduleFields
							form={form as never}
							isEdit={isEdit}
							nextDue={nextDue}
						/>
					)}
				</EntryFormSection>

				{(hasTable || builderOpen) && (
					<EntryFormSection title={t('title_table_installments')}>
						{builderOpen && (
							<InstallmentTableBuilder
								debt={
									hasTable
										? (planDebt ?? values.totalDebt ?? 0)
										: (values.totalDebt ?? 0)
								}
								defaultPayoff={values.settlementDate ?? null}
								hasRows={hasTable}
								onGenerate={(rows, debt) => {
									setTable(withIds(rows))
									setPlanDebt(debt)
									setTableChecked(false)
								}}
							/>
						)}
						{hasTable && (
							<InstallmentTableEditor
								rows={table}
								onChange={setTable}
								showErrors={tableChecked}
							/>
						)}
						{tableChecked && tableError && (
							<p role='alert' className='text-sm text-destructive'>
								{t(tableError)}
							</p>
						)}
					</EntryFormSection>
				)}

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
