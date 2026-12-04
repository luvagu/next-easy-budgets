'use client'

import { useRef } from 'react'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import { PlusIcon, XIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
	Table,
	TableBody,
	TableCell,
	TableFooter,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import { addMonthsToDate, parseDateString, todayDateString } from '@/lib/dates'
import { STATUS_STYLES } from '@/lib/entryStatus'
import { cn, curencyFormatter } from '@/lib/utils'
import { CurrencyField } from './CurrencyField'

/** A row of an installment table, before the loan is saved. */
export type TableRowDraft = {
	/** Only to key the row while it is edited. */
	id: string
	/** `YYYY-MM-DD`; empty while the row is new. */
	date: string
	amount: number
	paid: boolean
}

export const newRowId = () => crypto.randomUUID()

export const isRowValid = (row: TableRowDraft) =>
	row.date !== '' && row.amount > 0

/** Oldest first; rows still without a date go last. */
const sortByDate = (rows: TableRowDraft[]) =>
	[...rows].sort((a, b) =>
		a.date === b.date
			? 0
			: a.date === ''
				? 1
				: b.date === ''
					? -1
					: a.date.localeCompare(b.date),
	)

/**
 * The rows of an installment table (generated, typed or read from a PDF):
 * change any date or amount, add or delete rows, and tick the ones already
 * paid. Only paid rows count toward the loan's paid total; the rest stay
 * scheduled.
 */
export function InstallmentTableEditor({
	rows,
	onChange,
	showErrors,
}: {
	rows: TableRowDraft[]
	onChange: (rows: TableRowDraft[]) => void
	/** Highlight rows with a missing date or amount (after a save attempt). */
	showErrors: boolean
}) {
	const t = useTranslations('forms')
	const dashboard = useTranslations('dashboard')
	const format = useFormatter()
	const locale = useLocale()
	const today = todayDateString()
	const addRef = useRef<HTMLButtonElement>(null)

	const update = (id: string, patch: Partial<TableRowDraft>) =>
		onChange(rows.map(row => (row.id === id ? { ...row, ...patch } : row)))

	const addRow = () => {
		const last = sortByDate(rows).findLast(row => row.date !== '')

		onChange([
			...rows,
			{
				id: newRowId(),
				date: last ? addMonthsToDate(last.date, 1) : '',
				amount: last?.amount ?? 0,
				paid: false,
			},
		])
	}

	const dateText = (value: string) =>
		format.dateTime(parseDateString(value), {
			year: 'numeric',
			month: 'short',
			day: 'numeric',
		})

	const total = rows.reduce((sum, row) => sum + Math.max(row.amount, 0), 0)

	return (
		<div className='space-y-3'>
			<p className='text-sm text-muted-foreground'>
				{t('hint_table_installments')}
			</p>
			<div className='flex flex-wrap gap-2'>
				<Button
					type='button'
					variant='outline'
					size='sm'
					onClick={() =>
						onChange(
							rows.map(row => ({
								...row,
								paid: row.date !== '' && row.date < today,
							})),
						)
					}
				>
					{t('label_mark_past_paid')}
				</Button>
				<Button
					type='button'
					variant='outline'
					size='sm'
					onClick={() => onChange(rows.map(row => ({ ...row, paid: false })))}
				>
					{t('label_clear_paid')}
				</Button>
				<Button
					ref={addRef}
					type='button'
					variant='outline'
					size='sm'
					onClick={addRow}
				>
					<PlusIcon aria-hidden />
					{t('label_add_row')}
				</Button>
			</div>
			<div className='max-h-96 overflow-auto rounded-md border'>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead className='w-12'>{dashboard('col_paid')}</TableHead>
							<TableHead className='w-10'>{t('col_row_number')}</TableHead>
							<TableHead>{dashboard('col_due_date')}</TableHead>
							<TableHead className='text-right'>
								{dashboard('col_amount')}
							</TableHead>
							<TableHead>{dashboard('col_status')}</TableHead>
							<TableHead className='w-12'>
								<span className='sr-only'>{dashboard('col_actions')}</span>
							</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{rows.map((row, index) => {
							const n = index + 1
							const dateInvalid = showErrors && row.date === ''
							const amountInvalid = showErrors && !(row.amount > 0)
							const status = row.paid
								? ({
										key: 'paid',
										label: dashboard('status_row_paid'),
									} as const)
								: row.date !== '' && row.date < today
									? ({
											key: 'overdue',
											label: dashboard('status_row_overdue'),
										} as const)
									: ({
											key: 'inProgress',
											label: dashboard('status_scheduled'),
										} as const)

							return (
								<TableRow key={row.id}>
									<TableCell>
										<Checkbox
											checked={row.paid}
											onCheckedChange={checked =>
												update(row.id, { paid: checked === true })
											}
											aria-label={t('label_table_row_paid', {
												n,
												date: row.date ? dateText(row.date) : '—',
											})}
										/>
									</TableCell>
									<TableCell className='text-muted-foreground'>{n}</TableCell>
									<TableCell className='min-w-40 align-top'>
										<Input
											type='date'
											value={row.date}
											onChange={event =>
												update(row.id, { date: event.target.value })
											}
											// Rows fall into place once the date is set
											onBlur={() => onChange(sortByDate(rows))}
											aria-label={t('label_row_date', { n })}
											aria-invalid={dateInvalid}
											aria-describedby={
												dateInvalid ? `row-${row.id}-date-error` : undefined
											}
										/>
										{dateInvalid && (
											<p
												id={`row-${row.id}-date-error`}
												className='mt-1 text-xs text-destructive'
											>
												{t('error_row_date')}
											</p>
										)}
									</TableCell>
									<TableCell className='min-w-36 align-top'>
										<CurrencyField
											value={row.amount}
											onChange={amount => update(row.id, { amount })}
											aria-label={t('label_row_amount', { n })}
											aria-invalid={amountInvalid}
											aria-describedby={
												amountInvalid ? `row-${row.id}-amount-error` : undefined
											}
										/>
										{amountInvalid && (
											<p
												id={`row-${row.id}-amount-error`}
												className='mt-1 text-xs text-destructive'
											>
												{t('error_row_amount')}
											</p>
										)}
									</TableCell>
									<TableCell>
										<Badge
											variant='outline'
											className={cn(
												'px-2 py-0.5 text-xs',
												STATUS_STYLES[status.key].badge,
											)}
										>
											{status.label}
										</Badge>
									</TableCell>
									<TableCell>
										<Button
											type='button'
											variant='ghost'
											size='icon'
											className='size-8 text-destructive hover:text-destructive'
											onClick={() => {
												onChange(rows.filter(other => other.id !== row.id))
												// The deleted row had the focus
												requestAnimationFrame(() => addRef.current?.focus())
											}}
										>
											<XIcon aria-hidden />
											<span className='sr-only'>
												{t('label_delete_installment_row', { n })}
											</span>
										</Button>
									</TableCell>
								</TableRow>
							)
						})}
					</TableBody>
					<TableFooter>
						<TableRow>
							<TableCell colSpan={3}>{t('label_table_total')}</TableCell>
							<TableCell className='text-right tabular-nums'>
								{curencyFormatter(total, locale)}
							</TableCell>
							<TableCell colSpan={2} />
						</TableRow>
					</TableFooter>
				</Table>
			</div>
		</div>
	)
}
