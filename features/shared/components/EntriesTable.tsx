'use client'

import { parseDateString } from '@/lib/dates'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import { ArchiveIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import {
	ENTRY_TYPES,
	FormEntryType,
	SharedEntryFields,
} from '@/constants/types'
import { Link } from '@/i18n/navigation'
import {
	CARD_ACCENT_COLORS,
	getEntryStatus,
	getLoanDisplayDate,
	getProgressPercent,
	STATUS_STYLES,
} from '@/lib/entryStatus'
import { cn, curencyFormatter, isLoanPaid } from '@/lib/utils'
import { EntryActionsMenu } from './EntryActionsMenu'
import { EntryStatusBadge } from './EntryStatusBadge'

/** List view of the same entries the card grid shows. */
export function EntriesTable({
	type,
	entries,
}: {
	type: FormEntryType
	entries: SharedEntryFields[]
}) {
	const t = useTranslations('dashboard')
	const common = useTranslations('common')
	const format = useFormatter()
	const locale = useLocale()

	const isLoan = type === ENTRY_TYPES.LOAN
	const money = (value: number) => curencyFormatter(value, locale)

	return (
		<Card className='overflow-hidden rounded-md p-0 shadow-none'>
			<Table>
				<caption className='sr-only'>
					{common(`label_${type}`, { count: 2 })}
				</caption>
				<TableHeader>
					<TableRow>
						<TableHead>{t('col_name')}</TableHead>
						<TableHead className='hidden sm:table-cell'>
							{t('col_status')}
						</TableHead>
						<TableHead className='text-right'>
							{t(isLoan ? 'label_remaining' : 'label_kpi_available')}
						</TableHead>
						<TableHead className='hidden text-right lg:table-cell'>
							{t('col_total')}
						</TableHead>
						<TableHead className='hidden md:table-cell'>
							{t('col_progress')}
						</TableHead>
						{isLoan && (
							<TableHead className='hidden lg:table-cell'>
								{t('col_due')}
							</TableHead>
						)}
						<TableHead className='w-12'>
							<span className='sr-only'>{t('col_actions')}</span>
						</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{entries.map(entry => {
						const status = getEntryStatus(type, entry)
						const accent =
							CARD_ACCENT_COLORS[entry.bgColor] ?? CARD_ACCENT_COLORS.white
						const total = (isLoan ? entry.totalDebt : entry.totalQuota) ?? 0
						const done =
							(isLoan ? entry.installmensTotal : entry.expensesTotal) ?? 0
						const remaining =
							(isLoan ? entry.dueAmount : entry.availableQuota) ?? 0
						const percent = getProgressPercent(done, total)
						const displayDate =
							isLoan && !isLoanPaid(entry) ? getLoanDisplayDate(entry) : null
						const showDue = displayDate != null

						return (
							<TableRow key={entry.id}>
								<TableCell className='max-w-56 sm:max-w-72'>
									<div className='flex items-center gap-2'>
										<span
											aria-hidden
											className={cn(
												'size-2.5 shrink-0 rounded-full',
												accent.dot,
											)}
										/>
										<Link
											href={`/dashboard/${type}/${entry.id}/edit`}
											className='truncate font-medium underline-offset-4 outline-none hover:underline focus-visible:underline focus-visible:ring-[3px] focus-visible:ring-ring/50'
										>
											{entry.name}
										</Link>
										{entry.isArchived && (
											<Badge
												variant='secondary'
												className='hidden gap-1 px-2 py-0.5 text-xs md:inline-flex'
											>
												<ArchiveIcon aria-hidden />
												{t('label_archived')}
											</Badge>
										)}
									</div>
									<div className='mt-1.5 sm:hidden'>
										<EntryStatusBadge status={status} />
									</div>
								</TableCell>
								<TableCell className='hidden sm:table-cell'>
									<EntryStatusBadge status={status} />
								</TableCell>
								<TableCell
									className={cn(
										'text-right font-medium tabular-nums',
										remaining < 0 && STATUS_STYLES.over.text,
									)}
								>
									{money(remaining)}
								</TableCell>
								<TableCell className='hidden text-right text-muted-foreground tabular-nums lg:table-cell'>
									{money(total)}
								</TableCell>
								<TableCell className='hidden md:table-cell'>
									<div className='flex items-center gap-2'>
										<Progress
											value={percent}
											aria-label={t('label_progress', { name: entry.name })}
											className='h-1.5 w-24'
											indicatorClassName={cn(
												STATUS_STYLES[status].bar,
												'motion-reduce:transition-none',
											)}
										/>
										<span className='w-9 text-right text-sm text-muted-foreground tabular-nums'>
											{Math.round(percent)}%
										</span>
									</div>
								</TableCell>
								{isLoan && (
									<TableCell
										className={cn(
											'hidden whitespace-nowrap lg:table-cell',
											showDue && (status === 'overdue' || status === 'dueSoon')
												? STATUS_STYLES[status].text
												: 'text-muted-foreground',
										)}
									>
										{displayDate
											? format.dateTime(parseDateString(displayDate.date), {
													year: 'numeric',
													month: 'short',
													day: 'numeric',
												})
											: '—'}
									</TableCell>
								)}
								<TableCell>
									<EntryActionsMenu type={type} entryData={entry} />
								</TableCell>
							</TableRow>
						)
					})}
				</TableBody>
			</Table>
		</Card>
	)
}
