'use client'

import { useRef, useState, type ReactNode } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import { FileUpIcon, Loader2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
	parseAmortization,
	summarizeSchedule,
	type AmortizationRow,
	type ScheduleSummary,
} from '@/lib/amortization'
import { parseDateString, todayDateString } from '@/lib/dates'
import { extractPdfText } from '@/lib/pdfText'
import { curencyFormatter } from '@/lib/utils'
import type { LoanScheduleValues } from './LoanScheduleFields'

const MAX_FILE_SIZE = 10 * 1024 * 1024

type ImportValues = LoanScheduleValues & { totalDebt: number }

/**
 * Fills the loan's total debt, pay off date and installment schedule from the
 * amortization table of a PDF (text PDFs only). The PDF is read in the browser
 * and nothing is saved until the form is submitted.
 */
export function AmortizationImport({
	form,
	onImport,
	actions,
}: {
	form: UseFormReturn<ImportValues & Record<string, unknown>>
	/** The rows of the table, to list them and save them with the loan. */
	onImport?: (rows: AmortizationRow[]) => void
	/** Other ways to fill the installment table, next to the upload button. */
	actions?: ReactNode
}) {
	const t = useTranslations('forms')
	const locale = useLocale()
	const format = useFormatter()
	const inputRef = useRef<HTMLInputElement>(null)
	const [isReading, setIsReading] = useState(false)
	const [summary, setSummary] = useState<ScheduleSummary | null>(null)

	const fail = (
		key:
			| 'error_amortization_not_pdf'
			| 'error_amortization_too_large'
			| 'error_amortization_no_text'
			| 'error_amortization_no_table'
			| 'error_amortization_finished'
			| 'error_amortization_read',
	) => {
		setSummary(null)
		toast.error(t(key))
	}

	const readFile = async (file: File) => {
		if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
			return fail('error_amortization_not_pdf')
		}

		if (file.size > MAX_FILE_SIZE) return fail('error_amortization_too_large')

		setIsReading(true)

		try {
			const items = await extractPdfText(file)
			const parsed = parseAmortization(items, locale)

			if (!parsed.ok) {
				return fail(
					parsed.reason === 'no_text'
						? 'error_amortization_no_text'
						: 'error_amortization_no_table',
				)
			}

			const result = summarizeSchedule(parsed.rows, todayDateString())

			if (result == null) return fail('error_amortization_no_table')

			if (result.settlementDate < todayDateString()) {
				return fail('error_amortization_finished')
			}

			const options = { shouldDirty: true, shouldValidate: true }

			form.setValue('totalDebt', result.totalDebt, options)
			form.setValue('settlementDate', result.settlementDate, options)
			form.setValue('scheduleType', result.scheduleType, options)
			form.setValue('scheduleValue', result.scheduleValue, options)

			if (result.dueDate) form.setValue('dueDate', result.dueDate, options)

			form.clearErrors(['scheduleValue', 'dueDate', 'settlementDate'])
			setSummary(result)
			onImport?.(parsed.rows)
		} catch {
			fail('error_amortization_read')
		} finally {
			setIsReading(false)
		}
	}

	const formatDate = (value: string) =>
		format.dateTime(parseDateString(value), {
			year: 'numeric',
			month: 'short',
			day: 'numeric',
		})

	return (
		<div className='grid gap-2 rounded-md border border-dashed p-3'>
			<div className='flex flex-wrap items-center gap-3'>
				<Button
					type='button'
					variant='outline'
					size='sm'
					disabled={isReading}
					onClick={() => inputRef.current?.click()}
				>
					{isReading ? (
						<Loader2Icon className='animate-spin' aria-hidden />
					) : (
						<FileUpIcon aria-hidden />
					)}
					{isReading
						? t('amortization_reading')
						: t('label_amortization_import')}
				</Button>
				{actions}
				<p className='text-muted-foreground text-sm'>
					{t('hint_amortization_import')}
				</p>
			</div>
			<input
				ref={inputRef}
				type='file'
				accept='application/pdf,.pdf'
				className='sr-only'
				tabIndex={-1}
				aria-hidden
				onChange={event => {
					const file = event.target.files?.[0]

					// Picking the same file again must run again
					event.target.value = ''

					if (file) void readFile(file)
				}}
			/>
			<div role='status' aria-live='polite'>
				{summary && (
					<>
						<p className='text-sm font-medium'>
							{t('amortization_summary', {
								count: summary.count,
								from: formatDate(summary.firstDate),
								to: formatDate(summary.settlementDate),
								total: curencyFormatter(summary.totalDebt, locale),
							})}
						</p>
						{summary.irregular && (
							<p className='text-sm text-amber-700 dark:text-[#ebbd57]'>
								{t('amortization_irregular')}
							</p>
						)}
					</>
				)}
			</div>
		</div>
	)
}
