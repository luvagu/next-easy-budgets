'use client'

import { useId, useTransition } from 'react'
import { Link } from '@/i18n/navigation'
import { Card } from '@/components/ui/card'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { AlertDialog, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
	ArchiveIcon,
	CalendarClockIcon,
	EllipsisIcon,
	PlusIcon,
} from 'lucide-react'
import { useFormatter, useLocale, useNow, useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
	ENTRY_TYPES,
	FormEntryType,
	SharedEntryFields,
	TABS,
} from '@/constants/types'
import { cn, curencyFormatter, isLoanPaid } from '@/lib/utils'
import {
	CARD_ACCENT_COLORS,
	getBudgetStatus,
	getLoanStatus,
	getProgressPercent,
	STATUS_STYLES,
} from '@/lib/entryStatus'
import { archiveBudget } from '@/features/budgets/actions/budgets'
import { archiveLoan } from '@/features/loans/actions/loans'
import { DeleteEntryAlertDialog } from './DeleteEntryAlertDialog'
import { EntryStatusBadge } from './EntryStatusBadge'

export function EntryCard({
	type,
	entryData,
}: {
	type: FormEntryType
	entryData: SharedEntryFields
}) {
	const common = useTranslations('common')
	const t = useTranslations('dashboard')
	const format = useFormatter()
	const now = useNow()
	const locale = useLocale()
	const titleId = useId()

	const { id, name, bgColor, dueDate, isArchived } = entryData

	const isLoan = type === ENTRY_TYPES.LOAN
	const item = isLoan ? ENTRY_TYPES.INSTALLMENT : ENTRY_TYPES.EXPENSE
	const isPaid = isLoan && isLoanPaid(entryData)

	const status = isLoan ? getLoanStatus(entryData) : getBudgetStatus(entryData)
	const accent = CARD_ACCENT_COLORS[bgColor] ?? CARD_ACCENT_COLORS.white

	const total = (isLoan ? entryData.totalDebt : entryData.totalQuota) ?? 0
	const done =
		(isLoan ? entryData.installmensTotal : entryData.expensesTotal) ?? 0
	const remaining =
		(isLoan ? entryData.dueAmount : entryData.availableQuota) ?? 0
	const percent = getProgressPercent(done, total)

	const money = (value: number) => curencyFormatter(value, locale)

	// Budgets can always be archived; loans only once fully paid (the server
	// enforces the same rule).
	const canArchive = !isArchived && (!isLoan || isPaid)
	// Nothing to add to a settled or archived entry.
	const canQuickAdd = !isArchived && !isPaid

	const [isArchivePending, startArchiveTransition] = useTransition()

	const onToggleArchive = () => {
		const nextArchived = !isArchived

		startArchiveTransition(async () => {
			const response = isLoan
				? await archiveLoan(id, nextArchived)
				: await archiveBudget(id, nextArchived)

			if (response.error) {
				toast.error(response.message, { description: response.reason })
			} else {
				toast.success(response.message)
			}
		})
	}

	const dueDateText =
		isLoan && !isPaid && dueDate
			? t('label_loan_due_date', {
					date: format.dateTime(new Date(dueDate), {
						year: 'numeric',
						month: 'short',
						day: 'numeric',
					}),
				})
			: null

	const addLabel = t('label_add_entry_or_item', {
		entryOrItem: common(`label_${item}`, { count: 1 }),
	})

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

						<AlertDialog>
							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<Button
										variant='outline'
										className='relative z-10 size-8 shrink-0 p-0'
									>
										<span className='sr-only'>
											{t('label_card_actions', { name })}
										</span>
										<EllipsisIcon className='size-4' />
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent align='end'>
									<DropdownMenuItem asChild>
										<Link href={`/dashboard/${type}/${id}/edit`}>
											{t('label_edit')}
										</Link>
									</DropdownMenuItem>
									<DropdownMenuItem asChild>
										<Link
											href={`/dashboard/${type}/${id}/edit?tab=${TABS.ITEMS}`}
										>
											{t('label_view_items', {
												items: common(`label_${item}`, { count: 0 }),
											})}
										</Link>
									</DropdownMenuItem>
									<DropdownMenuItem asChild>
										<Link href={`/dashboard/${type}/${id}/${item}/new`}>
											{addLabel}
										</Link>
									</DropdownMenuItem>
									<DropdownMenuSeparator />
									{(canArchive || isArchived) && (
										<DropdownMenuItem
											disabled={isArchivePending}
											onSelect={onToggleArchive}
										>
											{isArchived ? t('label_unarchive') : t('label_archive')}
										</DropdownMenuItem>
									)}
									<AlertDialogTrigger asChild>
										<DropdownMenuItem variant='destructive'>
											{t('label_delete')}
										</DropdownMenuItem>
									</AlertDialogTrigger>
								</DropdownMenuContent>
							</DropdownMenu>
							<DeleteEntryAlertDialog type={type} id={id} />
						</AlertDialog>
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
						{dueDateText ? (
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
										{format.relativeTime(new Date(dueDate as Date), now)}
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
