'use client'

import { parseDateString, relativeDayText } from '@/lib/dates'
import { useId } from 'react'
import { Link } from '@/i18n/navigation'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { ArchiveIcon, CalendarClockIcon, PlusIcon } from 'lucide-react'
import { useFormatter, useLocale, useNow, useTranslations } from 'next-intl'
import {
	ENTRY_TYPES,
	FormEntryType,
	SharedEntryFields,
} from '@/constants/types'
import { cn, curencyFormatter, isLoanPaid } from '@/lib/utils'
import {
	CARD_ACCENT_COLORS,
	getEntryStatus,
	getLoanDisplayDate,
	getProgressPercent,
	STATUS_STYLES,
} from '@/lib/entryStatus'
import { EntryActionsMenu } from './EntryActionsMenu'
import { EntryStatusBadge } from './EntryStatusBadge'

export function EntryCard({
	type,
	entryData,
}: {
	type: FormEntryType
	entryData: SharedEntryFields
}) {
	const t = useTranslations('dashboard')
	const forms = useTranslations('forms')
	const format = useFormatter()
	const now = useNow()
	const locale = useLocale()
	const titleId = useId()

	const { id, name, bgColor, isArchived } = entryData

	const isLoan = type === ENTRY_TYPES.LOAN
	const item = isLoan ? ENTRY_TYPES.INSTALLMENT : ENTRY_TYPES.EXPENSE
	const isPaid = isLoan && isLoanPaid(entryData)

	const status = getEntryStatus(type, entryData)
	const accent = CARD_ACCENT_COLORS[bgColor] ?? CARD_ACCENT_COLORS.white

	const total = (isLoan ? entryData.totalDebt : entryData.totalQuota) ?? 0
	const done =
		(isLoan ? entryData.installmensTotal : entryData.expensesTotal) ?? 0
	const remaining =
		(isLoan ? entryData.dueAmount : entryData.availableQuota) ?? 0
	const percent = getProgressPercent(done, total)

	const money = (value: number) => curencyFormatter(value, locale)

	// Nothing to add to a settled or archived entry.
	const canQuickAdd = !isArchived && !isPaid

	const displayDate = isLoan && !isPaid ? getLoanDisplayDate(entryData) : null
	const dueDateText = displayDate
		? t(
				displayDate.kind === 'next'
					? 'label_loan_due_date'
					: 'label_loan_settlement_date',
				{
					date: format.dateTime(parseDateString(displayDate.date), {
						year: 'numeric',
						month: 'short',
						day: 'numeric',
					}),
				},
			)
		: null

	const addLabel = forms(`label_add_${type}_item`)

	return (
		<article aria-labelledby={titleId} className='h-full'>
			<Card
				className={cn(
					'relative h-full justify-between gap-4 rounded-md border-t-[3px] py-4 shadow-none transition-colors motion-reduce:transition-none hover:border-foreground/25',
					accent.border,
					isArchived && 'opacity-90',
				)}
			>
				<div className='space-y-4 px-5'>
					<div className='flex items-start justify-between gap-2'>
						<div className='min-w-0 space-y-2'>
							<h2
								id={titleId}
								className='flex items-center gap-2 text-base leading-tight font-semibold'
							>
								<span
									aria-hidden
									className={cn('size-2.5 shrink-0 rounded-full', accent.dot)}
								/>
								{/* Stretched link: the whole card opens the entry. */}
								<Link
									href={`/dashboard/${type}/${id}/edit`}
									className="min-w-0 truncate outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-md focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
								>
									{name}
								</Link>
							</h2>
							<div className='flex flex-wrap items-center gap-1.5'>
								<EntryStatusBadge status={status} />
								{isArchived && (
									<Badge
										variant='secondary'
										className='gap-1 px-2 py-0.5 text-xs'
									>
										<ArchiveIcon aria-hidden />
										{t('label_archived')}
									</Badge>
								)}
							</div>
						</div>

						<EntryActionsMenu
							type={type}
							entryData={entryData}
							className='relative z-10'
						/>
					</div>

					<div>
						<p className='text-sm text-muted-foreground'>
							{t(isLoan ? 'label_remaining' : 'label_kpi_available')}
						</p>
						<p className='flex flex-wrap items-baseline gap-x-2 tabular-nums'>
							<span
								className={cn(
									'text-2xl font-semibold',
									remaining < 0 && STATUS_STYLES.over.text,
								)}
							>
								{money(remaining)}
							</span>
							<span className='text-sm text-muted-foreground'>
								{t('label_of_total', { total: money(total) })}
							</span>
						</p>
					</div>

					<div className='space-y-1.5'>
						<Progress
							value={percent}
							aria-label={t('label_progress', { name })}
							className='h-2'
							indicatorClassName={cn(
								STATUS_STYLES[status].bar,
								'motion-reduce:transition-none',
							)}
						/>
						<div className='flex justify-between text-sm tabular-nums'>
							<span className='text-muted-foreground'>
								{t(
									isLoan ? 'label_loan_total_paid' : 'label_budget_total_used',
								)}{' '}
								<span className='text-foreground'>{money(done)}</span>
							</span>
							<span className='text-muted-foreground'>
								{Math.round(percent)}%
							</span>
						</div>
					</div>
				</div>

				{(dueDateText || canQuickAdd) && (
					<div className='flex flex-wrap items-center justify-between gap-2 border-t px-5 pt-3'>
						{dueDateText && displayDate ? (
							<p
								className={cn(
									'flex items-center gap-1.5 text-sm',
									status === 'overdue' || status === 'dueSoon'
										? STATUS_STYLES[status].text
										: 'text-muted-foreground',
								)}
							>
								<CalendarClockIcon className='size-4 shrink-0' aria-hidden />
								<span>
									{dueDateText}
									<span className='text-muted-foreground'>
										{' · '}
										{relativeDayText(displayDate.date, locale) ??
											format.relativeTime(
												parseDateString(displayDate.date),
												now,
											)}
									</span>
								</span>
							</p>
						) : (
							<span />
						)}
						{canQuickAdd && (
							<Button
								asChild
								variant='outline'
								size='sm'
								className='relative z-10'
							>
								<Link href={`/dashboard/${type}/${id}/${item}/new`}>
									<PlusIcon aria-hidden />
									{addLabel}
								</Link>
							</Button>
						)}
					</div>
				)}
			</Card>
		</article>
	)
}
