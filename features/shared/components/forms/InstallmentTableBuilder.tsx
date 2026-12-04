'use client'

import { useId, useState } from 'react'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NumericInput } from '@/components/ui/numeric-input'
import { parseDateString, todayDateString } from '@/lib/dates'
import {
	planInstallments,
	type PlanBy,
	type PlanInterval,
	type PlanResult,
	type PlanRow,
	type PlanUnit,
} from '@/lib/installmentPlan'
import { curencyFormatter } from '@/lib/utils'
import { SegmentedControl } from '../SegmentedControl'
import { CurrencyField } from './CurrencyField'

/**
 * Works out the rows of a loan's installment table from its total debt: by
 * number of installments, by time period or by amount per installment, at a
 * weekly / fortnightly / monthly / every N days interval.
 */
export function InstallmentTableBuilder({
	debt,
	defaultPayoff,
	hasRows,
	onGenerate,
}: {
	/** The total debt that gets split. */
	debt: number
	/** The loan's Pay off by date, to offer "until Pay off by". */
	defaultPayoff: string | null
	/** Rows already exist: generating replaces them, after a confirmation. */
	hasRows: boolean
	onGenerate: (rows: PlanRow[], debt: number) => void
}) {
	const t = useTranslations('forms')
	const common = useTranslations('common')
	const locale = useLocale()
	const format = useFormatter()
	const id = useId()

	const [by, setBy] = useState<PlanBy>('count')
	const [count, setCount] = useState(12)
	const [amount, setAmount] = useState(0)
	const [periodValue, setPeriodValue] = useState(6)
	const [periodUnit, setPeriodUnit] = useState<PlanUnit>('months')
	const [payoffDate, setPayoffDate] = useState(defaultPayoff ?? '')
	const [interval, setInterval] = useState<PlanInterval>('monthly')
	const [everyDays, setEveryDays] = useState(30)
	const [firstDate, setFirstDate] = useState('')
	const [confirming, setConfirming] = useState<PlanResult | null>(null)

	const plan = planInstallments({
		debt,
		by,
		count,
		amount,
		periodValue,
		periodUnit,
		payoffDate: payoffDate || null,
		interval,
		everyDays,
		firstDate: firstDate || null,
		today: todayDateString(),
	})

	const dateText = (value: string) =>
		format.dateTime(parseDateString(value), {
			year: 'numeric',
			month: 'short',
			day: 'numeric',
		})
	const money = (value: number) => curencyFormatter(value, locale)

	const summary = plan.ok
		? plan.amount === plan.lastAmount || plan.rows.length === 1
			? t('plan_summary', {
					count: plan.rows.length,
					amount: money(plan.lastAmount),
					interval:
						plan.stepDays == null
							? 'monthly'
							: plan.stepDays === 7
								? 'week'
								: 'days',
					days: plan.stepDays ?? 0,
					from: dateText(plan.rows[0].date),
					to: dateText(plan.rows[plan.rows.length - 1].date),
				})
			: t('plan_summary_uneven', {
					count: plan.rows.length,
					before: plan.rows.length - 1,
					amount: money(plan.amount),
					last: money(plan.lastAmount),
					interval:
						plan.stepDays == null
							? 'monthly'
							: plan.stepDays === 7
								? 'week'
								: 'days',
					days: plan.stepDays ?? 0,
					from: dateText(plan.rows[0].date),
					to: dateText(plan.rows[plan.rows.length - 1].date),
				})
		: null

	const errorText = !plan.ok
		? t(`plan_error_${plan.error}`, {
				date: plan.firstDate ? dateText(plan.firstDate) : '',
			})
		: null

	const generate = (result: PlanResult) => {
		if (result.ok) onGenerate(result.rows, debt)
	}

	// What "first due date" is when left blank
	const defaultFirst = firstDate ? null : (plan.firstDate ?? null)

	return (
		<div className='space-y-4 rounded-md border bg-muted/30 p-4'>
			<p className='text-sm font-medium'>{t('title_table_builder')}</p>

			<div className='space-y-2'>
				<p className='text-sm leading-none font-medium'>
					{t('label_split_by')}
				</p>
				<SegmentedControl
					label={t('label_split_by')}
					value={by}
					onChange={setBy}
					options={[
						{ value: 'count', label: t('label_split_count') },
						{ value: 'period', label: t('label_split_period') },
						{ value: 'amount', label: t('label_split_amount') },
					]}
					className='h-auto w-fit flex-wrap'
				/>
			</div>

			<div className='grid gap-4 sm:grid-cols-2'>
				{by === 'count' && (
					<div className='space-y-2'>
						<Label htmlFor={`${id}-count`}>{t('label_split_count')}</Label>
						<NumericInput
							id={`${id}-count`}
							integer
							value={count}
							onChange={setCount}
						/>
					</div>
				)}
				{by === 'amount' && (
					<div className='space-y-2'>
						<Label htmlFor={`${id}-amount`}>{t('label_split_amount')}</Label>
						<CurrencyField
							id={`${id}-amount`}
							value={amount}
							onChange={setAmount}
						/>
					</div>
				)}
				{by === 'period' && (
					<div className='space-y-2'>
						<p className='text-sm leading-none font-medium'>
							{t('label_split_period')}
						</p>
						{periodUnit !== 'payoff' && (
							<NumericInput
								integer
								value={periodValue}
								onChange={setPeriodValue}
								aria-label={t('label_period_length')}
							/>
						)}
						<SegmentedControl
							label={t('label_split_period')}
							value={periodUnit}
							onChange={setPeriodUnit}
							options={[
								{ value: 'months', label: t('label_unit_months') },
								{ value: 'weeks', label: t('label_unit_weeks') },
								{ value: 'days', label: t('label_unit_days') },
								{ value: 'payoff', label: t('label_unit_payoff') },
							]}
							className='h-auto w-fit flex-wrap'
						/>
					</div>
				)}
				{by === 'period' && periodUnit === 'payoff' && (
					<div className='space-y-2'>
						<Label htmlFor={`${id}-payoff`}>{t('label_plan_payoff')}</Label>
						<Input
							id={`${id}-payoff`}
							type='date'
							value={payoffDate}
							onChange={event => setPayoffDate(event.target.value)}
							className='max-w-56'
						/>
						<p className='text-sm text-muted-foreground'>
							{t('hint_plan_payoff')}
						</p>
					</div>
				)}
				<div className='space-y-2'>
					<p className='text-sm leading-none font-medium'>
						{t('label_plan_every')}
					</p>
					<SegmentedControl
						label={t('label_plan_every')}
						value={interval}
						onChange={setInterval}
						options={[
							{ value: 'week', label: t('label_interval_week') },
							{ value: 'biweekly', label: t('label_interval_biweekly') },
							{ value: 'fifteen', label: t('label_interval_fifteen') },
							{ value: 'monthly', label: t('label_interval_monthly') },
							{ value: 'custom', label: t('label_interval_custom') },
						]}
						className='h-auto w-fit flex-wrap'
					/>
					{interval === 'custom' && (
						<NumericInput
							integer
							value={everyDays}
							onChange={setEveryDays}
							aria-label={t('label_interval_days')}
							className='max-w-32'
						/>
					)}
				</div>
				<div className='space-y-2'>
					<Label htmlFor={`${id}-first`}>{t('label_plan_first_due')}</Label>
					<Input
						id={`${id}-first`}
						type='date'
						value={firstDate}
						onChange={event => setFirstDate(event.target.value)}
						className='max-w-56'
					/>
					{defaultFirst && (
						<p className='text-sm text-muted-foreground'>
							{t('hint_plan_first_due_default', {
								date: dateText(defaultFirst),
							})}
						</p>
					)}
				</div>
			</div>

			<div role='status' aria-live='polite' className='text-sm'>
				{summary && (
					<p className='rounded-md border bg-background px-3 py-2 font-medium'>
						{summary}
					</p>
				)}
				{errorText && <p className='text-destructive'>{errorText}</p>}
			</div>

			<div className='flex flex-wrap items-center gap-3'>
				<Button
					type='button'
					size='sm'
					disabled={!plan.ok}
					onClick={() => (hasRows ? setConfirming(plan) : generate(plan))}
				>
					{t(hasRows ? 'label_regenerate_rows' : 'label_generate_rows')}
				</Button>
				<p className='text-sm text-muted-foreground'>{t('hint_plan_note')}</p>
			</div>

			<AlertDialog
				open={confirming != null}
				onOpenChange={open => {
					if (!open) setConfirming(null)
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('title_regenerate_rows')}</AlertDialogTitle>
						<AlertDialogDescription>
							{t('description_regenerate_rows')}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>{common('label_cancel')}</AlertDialogCancel>
						<AlertDialogAction
							onClick={() => {
								if (confirming) generate(confirming)
								setConfirming(null)
							}}
						>
							{t('label_replace_rows')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	)
}
