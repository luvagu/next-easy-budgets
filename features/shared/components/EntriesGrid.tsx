'use client'

import { Link } from '@/i18n/navigation'
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { AlertDialog, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import {
	ArchiveIcon,
	BanknoteArrowDown,
	BanknoteXIcon,
	CalendarClockIcon,
	CircleCheckBigIcon,
	EllipsisIcon,
	HandCoinsIcon,
} from 'lucide-react'
import {
	calculateProgressValue,
	curencyFormatter,
	getCardClassNameBgColors,
	getBudgetsSummary,
	getDueDateStatus,
	getLoansSummary,
	getOverdueLoansCount,
	getPaidLoansCount,
	isLoanPaid,
} from '@/lib/utils'
import {
	BudgetEntryFields,
	ENTRY_TYPES,
	FormEntryType,
	SharedEntryFields,
	GridEntriesArray,
	LoanEntryFields,
	TABS,
	LoanTypeTabs,
} from '@/constants/types'
import { DeleteEntryAlertDialog } from './DeleteEntryAlertDialog'
import { EntryProgress } from './EntryProgress'
import { Progress } from '@/components/ui/progress'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useState, useTransition } from 'react'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { archiveBudget } from '@/features/budgets/actions/budgets'
import { archiveLoan } from '@/features/loans/actions/loans'
import {
	Empty,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from '@/components/ui/empty'

export function EntriesGrid({
	type,
	entriesData,
	selectedLoanTypeTab,
	handleSelectedLoanTypeTab,
}: {
	type: FormEntryType
	entriesData: GridEntriesArray
	selectedLoanTypeTab?: LoanTypeTabs
	handleSelectedLoanTypeTab?: (selectedTab: string) => void
}) {
	const t = useTranslations('dashboard')
	const common = useTranslations('common')
	const locale = useLocale()

	const [showArchived, setShowArchived] = useState(false)

	const [loanType, setLoanType] = useState<LoanTypeTabs>(
		selectedLoanTypeTab ?? TABS.FOR,
	)

	const handleLoanTypeChange = (selectedTab: string) => {
		setLoanType(selectedTab as LoanTypeTabs)
		if (handleSelectedLoanTypeTab) handleSelectedLoanTypeTab(selectedTab)
	}

	const isBudget = type === ENTRY_TYPES.BUDGET
	const isLoan = type === ENTRY_TYPES.LOAN

	const archivedCount = entriesData.filter(entry => entry.isArchived).length
	const activeCount = entriesData.length - archivedCount

	// Unarchiving the last archived card must not strand the user on an empty
	// archived view, so the view falls back to Active once nothing is archived.
	const isArchivedView = showArchived && archivedCount > 0

	// Everything below (summary, counts, cards) follows the current view, so
	// archived entries never count toward the active grand totals.
	const viewEntries = entriesData.filter(
		entry => !!entry.isArchived === isArchivedView,
	)

	const budgetsSummary = isBudget
		? getBudgetsSummary(viewEntries as BudgetEntryFields[])
		: null
	const loansSummary = isLoan
		? getLoansSummary(viewEntries as LoanEntryFields[])
		: null

	const filteredEntries = isLoan
		? loanType === TABS.AGAINST
			? viewEntries.filter(entry => entry.isAgainst)
			: viewEntries.filter(entry => !entry.isAgainst)
		: viewEntries

	const loansForCount = (
		isLoan ? viewEntries.filter(entry => !entry.isAgainst) : []
	).length
	const loansAgainstCount = (
		isLoan ? viewEntries.filter(entry => entry.isAgainst) : []
	).length

	const overdueLoansCount = isLoan ? getOverdueLoansCount(filteredEntries) : 0
	const paidLoansCount = isLoan ? getPaidLoansCount(filteredEntries) : 0

	const progressValue = calculateProgressValue(
		isLoan
			? (loansSummary?.[loanType]?.grandLoansInstallemtsTotal ?? 0)
			: (budgetsSummary?.grandBudgetsExpensesTotal ?? 0),
		isLoan
			? (loansSummary?.[loanType]?.grandLoansTotalDebt ?? 0)
			: (budgetsSummary?.grandBudgetsTotalQuota ?? 0),
	)

	return (
		<div className='flex flex-col gap-4'>
			{(archivedCount > 0 || isArchivedView) && (
				<Tabs
					value={isArchivedView ? 'archived' : 'active'}
					onValueChange={value => setShowArchived(value === 'archived')}
					className='self-end'
				>
					<TabsList>
						<TabsTrigger value='active'>
							{t('label_active')}
							<Badge
								variant={'outline'}
								className='h-5 min-w-5 rounded-full px-1 font-mono tabular-nums'
							>
								{activeCount}
							</Badge>
						</TabsTrigger>
						<TabsTrigger value='archived'>
							<ArchiveIcon />
							{t('label_archived')}
							<Badge
								variant={'outline'}
								className='h-5 min-w-5 rounded-full px-1 font-mono tabular-nums'
							>
								{archivedCount}
							</Badge>
						</TabsTrigger>
					</TabsList>
				</Tabs>
			)}

			{isLoan && (
				<Tabs defaultValue={loanType} onValueChange={handleLoanTypeChange}>
					<Card className='relative overflow-hidden py-4 px-5 shadow-none rounded-md'>
						<TabsList className='absolute right-0 -top-[1px] p-0 border shadow-none rounded-md rounded-tl-none rounded-br-none border-t-0 border-r-0 overflow-hidden flex-col sm:flex-row h-auto sm:h-9 *:w-full sm:*:w-fit *:shadow-none *:px-3 *:rounded-none *:data-[state=inactive]:inset-shadow-sm *:text-xs sm:*:text-sm'>
							<TabsTrigger value={TABS.FOR}>
								<HandCoinsIcon />
								{t('label_loan_tab_for')}
								<Badge
									variant={'outline'}
									className='h-5 min-w-5 rounded-full px-1 font-mono tabular-nums'
								>
									{loansForCount}
								</Badge>
							</TabsTrigger>
							<TabsTrigger value={TABS.AGAINST}>
								<BanknoteArrowDown />
								{t('label_loan_tab_against')}
								<Badge
									variant={'outline'}
									className='h-5 min-w-5 rounded-full px-1 font-mono tabular-nums'
								>
									{loansAgainstCount}
								</Badge>
							</TabsTrigger>
						</TabsList>
						<TabsContent value={loanType} className='space-y-4'>
							<CardHeader className='p-0'>
								<CardDescription>
									{t('label_loan_grand_total')}
									{isArchivedView && ` (${t('label_archived').toLowerCase()})`}
								</CardDescription>
								<CardTitle className='text-lg font-semibold tabular-nums sm:text-xl'>
									{curencyFormatter(
										loansSummary?.[loanType].grandLoansTotalDebt as number,
										locale,
									)}
								</CardTitle>
								{(overdueLoansCount > 0 || paidLoansCount > 0) && (
									<div className='flex items-center gap-2'>
										{overdueLoansCount > 0 && (
											<Badge
												variant='destructive'
												className='text-[10px] px-1.5 py-0'
											>
												<BanknoteXIcon className='h-3 w-3' />
												{t('label_loans_overdue', {
													count: overdueLoansCount,
												})}
											</Badge>
										)}
										{paidLoansCount > 0 && (
											<Badge
												variant='outline'
												className='text-[10px] px-1.5 py-0 border-green-600 text-green-600'
											>
												<CircleCheckBigIcon className='h-3 w-3' />
												{t('label_loans_paid', {
													count: paidLoansCount,
												})}
											</Badge>
										)}
									</div>
								)}
							</CardHeader>
							<CardContent className='p-0 space-y-4'>
								<div className='grid grid-cols-2 gap-4'>
									<div className='flex items-center gap-2 text-sm'>
										<span className='text-sm'>
											{t('label_loan_total_paid')}
										</span>
										<div className='bg-muted rounded-md px-2 py-1 text-center text-sm'>
											{curencyFormatter(
												loansSummary?.[loanType]
													.grandLoansInstallemtsTotal as number,
												locale,
											)}
										</div>
									</div>
									<div className='flex items-center justify-end gap-2 text-sm'>
										<span className='text-sm'>{t('label_loan_total_due')}</span>
										<div className='bg-muted rounded-md px-2 py-1 text-center text-sm'>
											{curencyFormatter(
												loansSummary?.[loanType]
													.grandLoansDueAmoutTotal as number,
												locale,
											)}
										</div>
									</div>
								</div>
								<Progress
									value={progressValue}
									className={`h-3`}
									indicatorClassName='bg-lime-400'
								/>
							</CardContent>
						</TabsContent>
					</Card>
				</Tabs>
			)}

			{isBudget && (
				<Card className='py-4 px-5 gap-4 shadow-none rounded-md'>
					<CardHeader className='p-0'>
						<CardDescription>
							{t('label_budget_grand_total')}
							{isArchivedView && ` (${t('label_archived').toLowerCase()})`}
						</CardDescription>
						<CardTitle className='text-lg font-semibold tabular-nums sm:text-xl'>
							{curencyFormatter(
								budgetsSummary?.grandBudgetsTotalQuota ?? 0,
								locale,
							)}
						</CardTitle>
					</CardHeader>
					<CardContent className='p-0 space-y-4'>
						<div className='grid grid-cols-2 gap-4'>
							<div className='flex items-center gap-2 text-sm'>
								<span className='text-sm'>{t('label_budget_total_used')}</span>
								<div className='bg-muted rounded-md px-2 py-1 text-center text-sm'>
									{curencyFormatter(
										budgetsSummary?.grandBudgetsExpensesTotal ?? 0,
										locale,
									)}
								</div>
							</div>
							<div className='flex items-center justify-end gap-2 text-sm'>
								<span className='text-sm'>
									{t('label_budget_total_available')}
								</span>
								<div className='bg-muted rounded-md px-2 py-1 text-center text-sm'>
									{curencyFormatter(
										budgetsSummary?.grandBudgetsAvailableQuota ?? 0,
										locale,
									)}
								</div>
							</div>
						</div>
						<Progress
							value={progressValue}
							className={`h-3`}
							indicatorClassName='bg-lime-400'
						/>
					</CardContent>
				</Card>
			)}

			<div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'>
				{filteredEntries.map(entry => (
					<EntryCard key={entry.id} type={type} entryData={entry} />
				))}
			</div>

			{viewEntries.length === 0 && (
				<Empty>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<ArchiveIcon />
						</EmptyMedia>
						<EmptyTitle>
							{t(
								isArchivedView
									? 'title_no_archived_entries'
									: 'title_no_active_entries',
								{
									entries: common(`label_${type}`, { count: 0 }).toLowerCase(),
								},
							)}
						</EmptyTitle>
						{isArchivedView && (
							<EmptyDescription>{t('label_archived_hint')}</EmptyDescription>
						)}
					</EmptyHeader>
				</Empty>
			)}
		</div>
	)
}

function EntryCard({
	type,
	entryData,
}: {
	type: FormEntryType
	entryData: SharedEntryFields
}) {
	const common = useTranslations('common')
	const t = useTranslations('dashboard')
	const format = useFormatter()

	const { id, name, bgColor, dueDate, isArchived } = entryData

	const isLoan = type === ENTRY_TYPES.LOAN
	const item = isLoan ? ENTRY_TYPES.INSTALLMENT : ENTRY_TYPES.EXPENSE
	const isPaid = isLoan && isLoanPaid(entryData)

	const { isOverdue, isDueToday } = getDueDateStatus(dueDate)

	// Budgets can always be archived; loans only once fully paid (the server
	// enforces the same rule).
	const canArchive = !isArchived && (!isLoan || isPaid)

	const [isArchivePending, startArchiveTransition] = useTransition()

	const onToggleArchive = () => {
		const nextArchived = !isArchived

		startArchiveTransition(async () => {
			const response = isLoan
				? await archiveLoan(id, nextArchived)
				: await archiveBudget(id, nextArchived)

			if (response.error) {
				toast.error(response.message, {
					description: response.reason,
				})
			} else {
				toast.success(response.message)
			}
		})
	}

	return (
		<Card
			className={`${getCardClassNameBgColors(bgColor)} py-4 gap-3 shadow-none rounded-md`}
		>
			<CardHeader className='px-5'>
				<div className='flex gap-2 justify-between items-center'>
					<CardTitle>
						<Link href={`/dashboard/${type}/${id}/edit`}>{name}</Link>
					</CardTitle>
					<AlertDialog>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button variant='outline' className='size-8 p-0'>
									<div className='sr-only'>Action Menu</div>
									<EllipsisIcon className='size-4' />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent>
								<DropdownMenuItem>
									<Link
										href={`/dashboard/${type}/${id}/edit`}
										className='inline-flex w-full h-full'
									>
										{t('label_edit')}
									</Link>
								</DropdownMenuItem>
								<DropdownMenuItem>
									<Link
										href={`/dashboard/${type}/${id}/edit?tab=${TABS.ITEMS}`}
										className='inline-flex w-full h-full'
									>
										{t('label_view_items', {
											items: common(`label_${item}`, {
												count: 0,
											}),
										})}
									</Link>
								</DropdownMenuItem>
								<DropdownMenuItem>
									<Link
										href={`/dashboard/${type}/${id}/${item}/new`}
										className='inline-flex w-full h-full'
									>
										{t('label_add_entry_or_item', {
											entryOrItem: common(`label_${item}`, {
												count: 1,
											}),
										})}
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
				{(isArchived || (isLoan && isPaid)) && (
					<CardDescription className='flex items-center gap-1.5'>
						{isArchived && (
							<Badge variant='secondary' className='text-[10px] px-1.5 py-0'>
								<ArchiveIcon className='h-3 w-3' />
								{t('label_archived')}
							</Badge>
						)}
						{isLoan && isPaid && (
							<Badge
								variant='outline'
								className='text-[10px] px-1.5 py-0 border-green-600 text-green-600'
							>
								<CircleCheckBigIcon className='h-3 w-3' />
								{t('label_loan_paid')}
							</Badge>
						)}
					</CardDescription>
				)}
				{isLoan && !isPaid && dueDate && (
					<CardDescription
						className={`flex items-center gap-1.5 ${
							isOverdue
								? 'text-destructive'
								: isDueToday
									? 'text-amber-600 dark:text-amber-500'
									: 'text-secondary-foreground'
						}`}
					>
						<CalendarClockIcon className='h-4 w-4' />
						<span>
							{t('label_loan_due_date', {
								date: format.dateTime(new Date(dueDate), {
									year: 'numeric',
									month: 'short',
									day: 'numeric',
								}),
							})}
						</span>
						{isOverdue && (
							<Badge variant='destructive' className='text-[10px] px-1.5 py-0'>
								{t('label_loan_overdue')}
							</Badge>
						)}
					</CardDescription>
				)}
			</CardHeader>
			<EntryProgress type={type} entryData={entryData} />
		</Card>
	)
}
