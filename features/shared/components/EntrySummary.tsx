'use client'

import { parseDateString, relativeDayText } from '@/lib/dates'
import { useFormatter, useLocale, useNow, useTranslations } from 'next-intl'
import { CalendarClockIcon, FlagIcon } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import {
	ENTRY_TYPES,
	FormEntryType,
	SharedEntryFields,
} from '@/constants/types'
import {
	CARD_ACCENT_COLORS,
	getEntryStatus,
	getLoanAttentionDate,
	getProgressPercent,
	getSuggestedInstallment,
	STATUS_STYLES,
} from '@/lib/entryStatus'
import { cn, curencyFormatter, isLoanPaid } from '@/lib/utils'

export function EntrySummary({
	type,
	entryData,
}: {
	type: FormEntryType
	entryData: SharedEntryFields
}) {
	const t = useTranslations('dashboard')
	const format = useFormatter()
	const locale = useLocale()
	const now = useNow()

	const isLoan = type === ENTRY_TYPES.LOAN
	const status = getEntryStatus(type, entryData)
	const accent =
		CARD_ACCENT_COLORS[entryData.bgColor] ?? CARD_ACCENT_COLORS.white

	const total = (isLoan ? entryData.totalDebt : entryData.totalQuota) ?? 0
	const done =
		(isLoan ? entryData.installmensTotal : entryData.expensesTotal) ?? 0
	const remaining =
		(isLoan ? entryData.dueAmount : entryData.availableQuota) ?? 0
	const percent = getProgressPercent(done, total)

	const money = (value: number) => curencyFormatter(value, locale)

	const isOpenLoan = isLoan && !isLoanPaid(entryData)
	const isScheduled =
		(entryData.scheduleType != null && entryData.scheduleType !== 'none') ||
		entryData.scheduled != null
	// Next installment due (scheduled loans) and the pay off date
	const nextDue = isOpenLoan && isScheduled ? entryData.dueDate : null
	const settlementDate = isOpenLoan
		? (entryData.settlementDate ?? (isScheduled ? null : entryData.dueDate))
		: null
	const attentionDate = getLoanAttentionDate(entryData)
	const suggested = isOpenLoan ? getSuggestedInstallment(entryData) : null

	const dateText = (value: string) =>
		format.dateTime(parseDateString(value), {
			year: 'numeric',
			month: 'short',
			day: 'numeric',
		})

	const dateLines = [
		nextDue && {
			key: 'next',
			icon: CalendarClockIcon,
			text: t('label_loan_due_date', { date: dateText(nextDue) }),
			date: nextDue,
		},
		settlementDate && {
			key: 'settlement',
			icon: FlagIcon,
			text: t('label_loan_settlement_date', {
				date: dateText(settlementDate),
			}),
			date: settlementDate,
		},
	].filter(line => !!line)

	const isUrgent = status === 'overdue' || status === 'dueSoon'

	const stats = [
		{
			label: t(isLoan ? 'label_kpi_total_debt' : 'label_kpi_total_quota'),
			value: money(total),
		},
		{
			label: t(isLoan ? 'label_kpi_paid' : 'label_kpi_used'),
			value: money(done),
		},
		{
			label: t(isLoan ? 'label_kpi_remaining' : 'label_kpi_available'),
			value: money(remaining),
			emphasis: true,
		},
	]

	return (
		<Card
			className={cn(
				'gap-4 rounded-md border-t-[3px] px-5 py-5 shadow-none',
				accent.border,
			)}
		>
			<dl className='grid grid-cols-1 gap-4 sm:grid-cols-3'>
				{stats.map(stat => (
					<div key={stat.label} className='space-y-1'>
						<dt className='text-sm text-muted-foreground'>{stat.label}</dt>
						<dd
							className={cn(
								'text-2xl font-semibold tabular-nums',
								stat.emphasis && remaining < 0 && STATUS_STYLES.over.text,
							)}
						>
							{stat.value}
						</dd>
					</div>
				))}
			</dl>

			<div className='space-y-1.5'>
				<Progress
					value={percent}
					aria-label={t('label_progress', { name: entryData.name })}
					className='h-2'
					indicatorClassName={cn(
						STATUS_STYLES[status].bar,
						'motion-reduce:transition-none',
					)}
				/>
				<div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm'>
					{dateLines.length > 0 ? (
						<ul className='space-y-1'>
							{dateLines.map(line => (
								<li
									key={line.key}
									className={cn(
										'flex items-center gap-1.5',
										isUrgent && line.date === attentionDate
											? STATUS_STYLES[status].text
											: 'text-muted-foreground',
									)}
								>
									<line.icon className='size-4 shrink-0' aria-hidden />
									<span>
										{line.text}
										<span className='text-muted-foreground'>
											{' · '}
											{relativeDayText(line.date, locale) ??
												format.relativeTime(parseDateString(line.date), now)}
										</span>
									</span>
								</li>
							))}
						</ul>
					) : (
						<span />
					)}
					<span className='text-muted-foreground tabular-nums'>
						{Math.round(percent)}%
					</span>
				</div>
			</div>
			{suggested && (
				<p className='rounded-md bg-muted px-3 py-2 text-sm'>
					{t('label_loan_suggested', {
						amount: money(suggested.amount),
						count: suggested.count,
					})}
				</p>
			)}
		</Card>
	)
}
